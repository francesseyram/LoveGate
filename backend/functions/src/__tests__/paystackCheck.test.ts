import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { chargeSettles, giverFacingStatus, isValidPaystackSignature } from "../paystackCheck";

const key = "sk_test_dummy";
const body = JSON.stringify({ event: "charge.success", data: { reference: "abc" } });
const sign = (b: string, k = key) => createHmac("sha512", k).update(b).digest("hex");

describe("isValidPaystackSignature", () => {
  it("accepts Paystack's signature of the exact body", () => {
    expect(isValidPaystackSignature(Buffer.from(body), sign(body), key)).toBe(true);
  });

  it("rejects a body that was changed after signing", () => {
    expect(isValidPaystackSignature(body.replace("abc", "xyz"), sign(body), key)).toBe(false);
  });

  it("rejects a signature made with another key", () => {
    expect(isValidPaystackSignature(body, sign(body, "sk_test_other"), key)).toBe(false);
  });

  it.each([undefined, "", "nothex", ["array"]])("rejects a missing or malformed header %s", (sig) => {
    expect(isValidPaystackSignature(body, sig, key)).toBe(false);
  });
});

describe("chargeSettles", () => {
  const ok = { status: "success", amount: 5000, currency: "GHS" };

  it("settles a successful charge for the exact amount", () => {
    expect(chargeSettles(ok, 5000)).toBe(true);
  });

  it("does not settle a smaller amount than was asked for", () => {
    expect(chargeSettles({ ...ok, amount: 100 }, 5000)).toBe(false);
  });

  it("does not settle another currency", () => {
    expect(chargeSettles({ ...ok, currency: "NGN" }, 5000)).toBe(false);
  });

  it("does not settle an unfinished charge", () => {
    expect(chargeSettles({ ...ok, status: "ongoing" }, 5000)).toBe(false);
  });

  // Shape from Paystack's Verify Transaction sample: amount 40333 = requested_amount 30050 + fees 10283.
  it("settles when the giver paid Paystack's fee on top", () => {
    expect(chargeSettles({ ...ok, amount: 5150, requested_amount: 5000 }, 5000)).toBe(true);
  });

  it("judges by requested_amount when both are present", () => {
    // amount happens to equal the gift, but what was initialized was less
    expect(chargeSettles({ ...ok, amount: 5000, requested_amount: 4000 }, 5000)).toBe(false);
  });

  it("settles when fees aren't passed on and the two are equal", () => {
    expect(chargeSettles({ ...ok, amount: 5000, requested_amount: 5000 }, 5000)).toBe(true);
  });
});

describe("giverFacingStatus", () => {
  it.each([
    ["success", "paid"],
    ["abandoned", "failed"],
    ["failed", "failed"],
    ["ongoing", "pending"],
    [undefined, "pending"],
  ])("maps %s to %s", (status, expected) => {
    expect(giverFacingStatus({ status, amount: 5000, currency: "GHS" }, 5000)).toBe(expected);
  });
  it("reports a fee-inclusive charge as paid", () => {
    expect(giverFacingStatus({ status: "success", amount: 5150, requested_amount: 5000, currency: "GHS" }, 5000)).toBe("paid");
  });
});
