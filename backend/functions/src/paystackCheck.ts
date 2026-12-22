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
  amount?: number;
  currency?: string;
  channel?: string;
}

/**
 * Only a successful charge for exactly the amount we asked for counts. A
 * tampered or partial amount is left `pending` for staff to look at, never
 * marked paid.
 */
export function chargeSettles(tx: PaystackTransaction, expectedPesewas: number): boolean {
  return tx.status === "success" && tx.amount === expectedPesewas && tx.currency === "GHS";
}

/** What the thanks page shows, from Paystack's transaction status. */
export function giverFacingStatus(tx: PaystackTransaction, expectedPesewas: number): "paid" | "pending" | "failed" {
  if (chargeSettles(tx, expectedPesewas)) return "paid";
  if (tx.status === "failed" || tx.status === "abandoned" || tx.status === "reversed") return "failed";
  return "pending";
}
