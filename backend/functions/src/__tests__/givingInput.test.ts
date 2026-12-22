import { describe, expect, it } from "vitest";
import { parseGiftInput } from "../givingInput";

const base = { amount: 50, fund: "offering", email: "giver@example.com" };

describe("parseGiftInput", () => {
  it("converts cedis to pesewas", () => {
    const r = parseGiftInput({ ...base, amount: 10.5 });
    expect(r.ok && r.fields.amountPesewas).toBe(1050);
  });

  it("does not drift on float cents", () => {
    const r = parseGiftInput({ ...base, amount: 19.99 });
    expect(r.ok && r.fields.amountPesewas).toBe(1999);
  });

  it("accepts an amount sent as a string", () => {
    const r = parseGiftInput({ ...base, amount: " 20 " });
    expect(r.ok && r.fields.amountPesewas).toBe(2000);
  });

  it.each([0, 0.5, -5, 50_001, NaN, "abc", undefined])("rejects amount %s", (amount) => {
    expect(parseGiftInput({ ...base, amount }).ok).toBe(false);
  });

  it("rejects a third decimal place instead of rounding it", () => {
    expect(parseGiftInput({ ...base, amount: 10.555 }).ok).toBe(false);
  });

  it("only allows the known funds", () => {
    expect(parseGiftInput({ ...base, fund: "tithe" }).ok).toBe(true);
    expect(parseGiftInput({ ...base, fund: "building" }).ok).toBe(false);
  });

  it("requires an email", () => {
    expect(parseGiftInput({ ...base, email: "" }).ok).toBe(false);
    expect(parseGiftInput({ ...base, email: "not-an-email" }).ok).toBe(false);
  });

  it("allows name and phone to be left out, but checks a phone if given", () => {
    const r = parseGiftInput(base);
    expect(r.ok && [r.fields.name, r.fields.phone]).toEqual(["", ""]);
    expect(parseGiftInput({ ...base, phone: "0244" }).ok).toBe(false);
    expect(parseGiftInput({ ...base, phone: "024 412 3456" }).ok).toBe(true);
  });
});
