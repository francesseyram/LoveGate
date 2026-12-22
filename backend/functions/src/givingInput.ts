import { normalizePhone } from "./phone";

/**
 * Validation for a gift, kept free of Firebase so it can be unit tested —
 * the same split as eventInput.ts / eventAdmin.ts. Hand-mirrored by the
 * client-side checks on /give; this one is authoritative.
 */

export const GIVING_FUNDS = ["offering", "tithe", "seed"] as const;
export type GivingFund = (typeof GIVING_FUNDS)[number];

/** Stops 1-pesewa probes; real gifts are never this small. */
export const MIN_GIFT_GHS = 1;
/** Catches a mistyped extra zero. Raise it if someone genuinely gives more online. */
export const MAX_GIFT_GHS = 50_000;

export interface GiftInput {
  amount?: unknown;
  fund?: unknown;
  email?: unknown;
  name?: unknown;
  phone?: unknown;
}

export interface GiftFields {
  /** Paystack takes the smallest unit: GHS 10.50 is 1050. */
  amountPesewas: number;
  fund: GivingFund;
  email: string;
  name: string;
  phone: string;
}

export type GiftParseResult = { ok: true; fields: GiftFields } | { ok: false; message: string };

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export function parseGiftInput(raw: GiftInput | undefined): GiftParseResult {
  const input = raw ?? {};

  const amount = typeof input.amount === "number" ? input.amount : Number(str(input.amount));
  if (!Number.isFinite(amount) || amount < MIN_GIFT_GHS || amount > MAX_GIFT_GHS) {
    return { ok: false, message: `Enter an amount between GHS ${MIN_GIFT_GHS} and GHS ${MAX_GIFT_GHS.toLocaleString("en-GB")}.` };
  }
  const amountPesewas = Math.round(amount * 100);
  // Reject 10.555 rather than silently charging 10.56.
  if (Math.abs(amountPesewas - amount * 100) > 1e-6) {
    return { ok: false, message: "Amounts can have at most two decimal places." };
  }

  const fund = str(input.fund) as GivingFund;
  if (!GIVING_FUNDS.includes(fund)) {
    return { ok: false, message: "Choose what you're giving towards." };
  }

  // Paystack refuses a transaction without an email; it also sends the receipt there.
  const email = str(input.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, message: "A valid email is required for your receipt." };
  }

  // Optional, so only trimmed and capped: written straight to the document.
  const name = str(input.name).slice(0, 120);
  const phone = str(input.phone).slice(0, 40);
  if (phone && normalizePhone(phone).length < 9) {
    return { ok: false, message: "That phone number looks too short." };
  }

  return { ok: true, fields: { amountPesewas, fund, email, name, phone } };
}
