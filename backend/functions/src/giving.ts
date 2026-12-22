import { onCall, onRequest, HttpsError } from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import { Timestamp } from "firebase-admin/firestore";
import { db } from "./admin";
import { PAYSTACK_SECRET_KEY, SITE_URL } from "./secrets";
import { parseGiftInput, GiftInput } from "./givingInput";
import { OfferingDoc } from "./types";
import { GIVING_FUNDS, GivingFund } from "./givingInput";
import { requireStaff } from "./checkin";
import { chargeSettles, giverFacingStatus, isValidPaystackSignature, PaystackTransaction } from "./paystackCheck";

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

/**
 * Flips an offering to `paid` if Paystack's transaction settles it. Shared by
 * the webhook and confirmGiving, whichever arrives first; the transaction
 * makes the second one a no-op.
 */
async function markPaid(tx: PaystackTransaction): Promise<void> {
  if (!tx.reference) return;
  const ref = db.collection("offerings").doc(tx.reference);
  await db.runTransaction(async (t) => {
    const snap = await t.get(ref);
    if (!snap.exists) {
      logger.warn("Paystack charge for an unknown offering", { reference: tx.reference });
      return;
    }
    const offering = snap.data() as OfferingDoc;
    if (offering.status === "paid") return;
    if (!chargeSettles(tx, offering.amountPesewas)) {
      logger.warn("Paystack charge does not settle offering", {
        reference: tx.reference,
        status: tx.status,
        amount: tx.amount,
        expected: offering.amountPesewas,
        currency: tx.currency,
      });
      return;
    }
    t.update(ref, { status: "paid", paidAt: Timestamp.now(), channel: tx.channel ?? "" });
  });
}

/**
 * Paystack's server-to-server notice. Its URL goes in the Paystack dashboard
 * (Settings → API Keys & Webhooks). This is what records a gift when the giver
 * closes the tab before reaching /give/thanks.
 */
export const paystackWebhook = onRequest({ secrets: [PAYSTACK_SECRET_KEY] }, async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).send("Method not allowed");
    return;
  }
  if (!isValidPaystackSignature(req.rawBody, req.headers["x-paystack-signature"], PAYSTACK_SECRET_KEY.value())) {
    logger.warn("Rejected Paystack webhook with a bad signature");
    res.status(401).send("Bad signature");
    return;
  }
  const event = req.body as { event?: string; data?: PaystackTransaction };
  if (event.event === "charge.success" && event.data?.reference) {
    // Paystack's charge.success sample doesn't document `requested_amount`, and
    // without it a gift whose giver paid the fee can't be matched. Ask the
    // Verify API, which does carry it; if that fails, the payload still settles
    // every gift where the fee wasn't passed on.
    const tx =
      event.data.requested_amount === undefined
        ? (await verifyTransaction(event.data.reference)) ?? event.data
        : event.data;
    await markPaid(tx);
  }
  // 200 for every signed event, or Paystack keeps retrying ones we ignore.
  res.sendStatus(200);
});

interface VerifyResponse {
  status: boolean;
  message: string;
  data?: PaystackTransaction;
}

/** Paystack's own record of a transaction, or null if it can't be had right now. */
async function verifyTransaction(reference: string): Promise<PaystackTransaction | null> {
  let body: VerifyResponse;
  try {
    const res = await fetch(`${PAYSTACK_API}/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${PAYSTACK_SECRET_KEY.value()}` },
    });
    body = (await res.json()) as VerifyResponse;
  } catch (err) {
    body = { status: false, message: String(err) };
  }
  if (!body.status || !body.data) {
    logger.warn("Paystack verify failed", { reference, message: body.message });
    return null;
  }
  return body.data;
}

/**
 * Called by /give/thanks with the `?reference=` Paystack appends, so the page
 * can say "thank you" without waiting on the webhook. Asks Paystack directly;
 * the client's word is never taken.
 */
export const confirmGiving = onCall<{ reference?: unknown }>({ secrets: [PAYSTACK_SECRET_KEY] }, async (request) => {
  const reference = typeof request.data?.reference === "string" ? request.data.reference : "";
  // Firestore auto-ids: 20 alphanumerics. Also keeps the value safe in a URL path.
  if (!/^[A-Za-z0-9]{20}$/.test(reference)) {
    throw new HttpsError("invalid-argument", "That payment reference isn't valid.");
  }
  const snap = await db.collection("offerings").doc(reference).get();
  if (!snap.exists) {
    throw new HttpsError("not-found", "We couldn't find that gift.");
  }
  const offering = snap.data() as OfferingDoc;
  const summary = { amountPesewas: offering.amountPesewas, fund: offering.fund };
  if (offering.status === "paid") {
    return { status: "paid" as const, ...summary };
  }

  const tx = await verifyTransaction(reference);
  if (!tx) {
    // Paystack unreachable or doesn't know it yet: let the page say "still confirming".
    return { status: "pending" as const, ...summary };
  }

  await markPaid(tx);
  return { status: giverFacingStatus(tx, offering.amountPesewas), ...summary };
});

/** How many individual gifts the staff page lists; totals still count every one. */
const RECENT_GIFTS = 100;

/**
 * Staff-only view of what has come in: all-time totals per fund plus the
 * latest paid gifts. Pending rows are left out, since they are only checkouts
 * someone opened.
 */
export const getGivingSummary = onCall(async (request) => {
  requireStaff(request);
  // shortcut: reads every paid gift to total them, fine into the low thousands; switch to Firestore sum() aggregates past that.
  const snap = await db.collection("offerings").where("status", "==", "paid").orderBy("paidAt", "desc").get();

  const byFund = Object.fromEntries(GIVING_FUNDS.map((f) => [f, 0])) as Record<GivingFund, number>;
  let totalPesewas = 0;
  for (const doc of snap.docs) {
    const o = doc.data() as OfferingDoc;
    byFund[o.fund] = (byFund[o.fund] ?? 0) + o.amountPesewas;
    totalPesewas += o.amountPesewas;
  }

  const gifts = snap.docs.slice(0, RECENT_GIFTS).map((doc) => {
    const o = doc.data() as OfferingDoc;
    return {
      id: doc.id,
      amountPesewas: o.amountPesewas,
      fund: o.fund,
      name: o.name,
      email: o.email,
      phone: o.phone,
      channel: o.channel ?? "",
      paidAt: o.paidAt?.toDate().toISOString() ?? "",
    };
  });

  return { totalPesewas, count: snap.size, byFund, gifts };
});
