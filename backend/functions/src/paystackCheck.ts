import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * The two checks that decide whether money really arrived, kept free of
 * Firebase so they are unit tested (see __tests__/paystackCheck.test.ts).
 */

/** Paystack signs each webhook body with HMAC-SHA512 of the secret key, hex, in `x-paystack-signature`. */
export function isValidPaystackSignature(rawBody: Buffer | string, signature: unknown, secretKey: string): boolean {
  if (typeof signature !== "string" || !signature) return false;
  const expected = createHmac("sha512", secretKey).update(rawBody).digest();
  const given = Buffer.from(signature, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** The bits of a Paystack transaction we rely on (webhook `data` and verify `data` share them). */
export interface PaystackTransaction {
  status?: string;
  reference?: string;
  /** What the giver was charged, including Paystack's fee when the dashboard passes fees to the customer. */
  amount?: number;
  /** The amount sent to /transaction/initialize, before any fee added for the customer. */
  requested_amount?: number;
  currency?: string;
  channel?: string;
}

/**
 * Only a successful charge for exactly the amount we asked for counts. A
 * tampered or partial amount is left `pending` for staff to look at, never
 * marked paid.
 *
 * Compares `requested_amount`, not `amount`: when Paystack is set to pass its
 * fee to the customer, `amount` = `requested_amount` + `fees` (the Verify
 * Transaction sample at paystack.com/docs/api/transaction/#verify shows
 * 40333 = 30050 + 10283), so `amount` would never match. When the fee isn't
 * passed on the two are equal. Falls back to `amount` for payloads that
 * don't carry `requested_amount`.
 */
export function chargeSettles(tx: PaystackTransaction, expectedPesewas: number): boolean {
  return tx.status === "success" && (tx.requested_amount ?? tx.amount) === expectedPesewas && tx.currency === "GHS";
}

/** What the thanks page shows, from Paystack's transaction status. */
export function giverFacingStatus(tx: PaystackTransaction, expectedPesewas: number): "paid" | "pending" | "failed" {
  if (chargeSettles(tx, expectedPesewas)) return "paid";
  if (tx.status === "failed" || tx.status === "abandoned" || tx.status === "reversed") return "failed";
  return "pending";
}
