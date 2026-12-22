import { onCall, HttpsError } from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import { Timestamp } from "firebase-admin/firestore";
import { db } from "./admin";
import { PAYSTACK_SECRET_KEY, SITE_URL } from "./secrets";
import { parseGiftInput, GiftInput } from "./givingInput";
import { OfferingDoc } from "./types";

/**
 * Online giving through Paystack's hosted checkout.
 *
 * The browser never sees a Paystack key: this function asks Paystack for a
 * checkout page and returns its URL, and the giver is redirected there. The
 * offering is written as `pending` first and only ever flipped to `paid` by
 * the server after Paystack confirms it (webhook / verify), never on the
 * client's word.
 */

const PAYSTACK_API = "https://api.paystack.co";

interface InitializeResponse {
  status: boolean;
  message: string;
  data?: { authorization_url: string; access_code: string; reference: string };
}

export const startGiving = onCall<GiftInput>({ secrets: [PAYSTACK_SECRET_KEY] }, async (request) => {
  const parsed = parseGiftInput(request.data);
  if (!parsed.ok) {
    throw new HttpsError("invalid-argument", parsed.message);
  }
  const gift = parsed.fields;

  // The doc id doubles as the Paystack reference, so a webhook maps straight back to it.
  const ref = db.collection("offerings").doc();
  const offering: OfferingDoc = {
    ...gift,
    currency: "GHS",
    status: "pending",
    createdAt: Timestamp.now(),
    paidAt: null,
  };
  await ref.set(offering);

  const siteUrl = SITE_URL.value();
  let body: InitializeResponse;
  try {
    const res = await fetch(`${PAYSTACK_API}/transaction/initialize`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${PAYSTACK_SECRET_KEY.value()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: gift.email,
        amount: gift.amountPesewas,
        currency: "GHS",
        reference: ref.id,
        // Unset SITE_URL falls back to the callback URL in the Paystack dashboard.
        ...(siteUrl ? { callback_url: `${siteUrl}/give/thanks` } : {}),
        metadata: { fund: gift.fund, name: gift.name, phone: gift.phone },
      }),
    });
    body = (await res.json()) as InitializeResponse;
  } catch (err) {
    body = { status: false, message: String(err) };
  }

  if (!body.status || !body.data?.authorization_url) {
    logger.error("Paystack initialize failed", { offeringId: ref.id, message: body.message });
    // Nothing was charged, so a pending row would only be noise on the staff list.
    await ref.delete();
    throw new HttpsError("unavailable", "We couldn't reach the payment provider. Please try again.");
  }

  return { reference: ref.id, authorizationUrl: body.data.authorization_url };
});
