"use client";

import { useState, type FormEvent } from "react";
import { FunctionsError } from "firebase/functions";
import { getCallableErrorMessage, startGiving } from "@/lib/functions";
import { GIVING_FUNDS, MAX_GIFT_GHS, MIN_GIFT_GHS, type GivingFund } from "@/lib/types";

/**
 * Public giving page. Collects the gift, then hands the giver to Paystack's
 * hosted checkout; nothing about the card or MoMo wallet passes through here.
 * The checks below mirror backend/functions/src/givingInput.ts, which is the
 * one that counts.
 */

const PRESETS = [20, 50, 100, 200];

const FUND_LABEL: Record<GivingFund, string> = {
  offering: "Offering",
  tithe: "Tithe",
  seed: "Seed",
};

const inputClass =
  "h-[56px] w-full rounded-[12px] border-[1.5px] border-white/12 bg-white/[0.05] px-4 text-[17px] text-cream outline-none transition placeholder:text-cream/30 focus:border-gold focus:ring-[3px] focus:ring-gold/25";
const labelClass = "text-[12.5px] font-bold tracking-[0.12em] text-cream/55 uppercase";

/** "50" -> 50, "" or junk -> NaN. Commas are tolerated as thousands separators. */
function parseAmount(raw: string): number {
  const cleaned = raw.replace(/,/g, "").trim();
  return cleaned ? Number(cleaned) : NaN;
}

/**
 * startGiving answers "unavailable" when Paystack can't be reached. The shared
 * mapper words that code for door staff ("check your connection"), which
 * wrongly blames the giver's internet, so it is replaced here.
 */
const PAYMENT_UNAVAILABLE_MESSAGE =
  "We couldn't start your payment just now. Nothing was charged. Please try again in a minute.";

function giveErrorMessage(err: unknown): string {
  if (err instanceof FunctionsError && err.code === "functions/unavailable") return PAYMENT_UNAVAILABLE_MESSAGE;
  return getCallableErrorMessage(err);
}

function formatGhs(n: number): string {
  return n.toLocaleString("en-GB", { maximumFractionDigits: 2 });
}

export default function GivePage() {
  const [amount, setAmount] = useState("50");
  const [fund, setFund] = useState<GivingFund>("offering");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const value = parseAmount(amount);
  const amountOk =
    Number.isFinite(value) && value >= MIN_GIFT_GHS && value <= MAX_GIFT_GHS && // Same float tolerance as the server: 19.99 * 100 is 1998.9999999999998.
    Math.abs(Math.round(value * 100) - value * 100) < 1e-6;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!amountOk) {
      setError(`Enter an amount between GHS ${MIN_GIFT_GHS} and GHS ${formatGhs(MAX_GIFT_GHS)}, with at most two decimals.`);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email. Paystack sends your receipt there.");
      return;
    }
    if (phone.trim() && phone.replace(/\D/g, "").length < 9) {
      setError("That phone number looks too short. Check it, or leave it blank.");
      return;
    }
    setSubmitting(true);
    try {
      const { authorizationUrl } = await startGiving({
        amount: value,
        fund,
        email: email.trim(),
        name: name.trim(),
        phone: phone.trim(),
      });
      // Leave the button in its busy state: the page is navigating away.
      window.location.assign(authorizationUrl);
    } catch (err) {
      setError(giveErrorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <>
      <p className="text-[12px] font-bold tracking-[0.16em] text-gold uppercase">Give</p>
      <h1 className="mt-2 text-[clamp(32px,7vw,46px)] leading-[1.02] font-extrabold tracking-[-0.04em]">
        Give to Love Inc
      </h1>
      <p className="mt-3 max-w-[44ch] text-[16px] leading-relaxed text-cream/65">
        Give your offering, tithe or seed online, by card or mobile money.
      </p>

      <form onSubmit={onSubmit} noValidate className="mt-8 flex flex-col gap-7">
        <fieldset>
          <legend className={labelClass}>Amount</legend>
          <label className="mt-3 flex items-baseline gap-3 rounded-[16px] border-[1.5px] border-white/12 bg-white/[0.04] px-5 py-4 transition focus-within:border-gold focus-within:ring-[3px] focus-within:ring-gold/25">
            <span className="text-[15px] font-bold tracking-[0.1em] text-gold">GHS</span>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              autoComplete="off"
              aria-label="Amount in Ghana cedis"
              aria-invalid={amount !== "" && !amountOk}
              placeholder="0"
              className="w-full min-w-0 bg-transparent font-[family-name:var(--font-anton)] text-[clamp(52px,14vw,72px)] leading-none tracking-[0.01em] text-cream tabular-nums outline-none placeholder:text-cream/20"
            />
          </label>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {PRESETS.map((p) => {
              const active = value === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setAmount(String(p))}
                  aria-pressed={active}
                  className={`min-h-11 rounded-full text-[15px] font-bold tabular-nums transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                    active ? "bg-gold text-[#2A1B05]" : "bg-white/[0.07] text-cream/80 hover:bg-white/[0.12]"
                  }`}
                >
                  {p}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className={labelClass}>Giving towards</legend>
          <div className="mt-3 grid grid-cols-3 gap-1 rounded-[14px] bg-white/[0.05] p-1">
            {GIVING_FUNDS.map((f) => (
              <label key={f} className="relative">
                <input
                  type="radio"
                  name="fund"
                  value={f}
                  checked={fund === f}
                  onChange={() => setFund(f)}
                  className="peer sr-only"
                />
                <span className="flex min-h-12 cursor-pointer items-center justify-center rounded-[10px] text-[15px] font-semibold text-cream/65 transition peer-checked:bg-cream peer-checked:text-[#1C1814] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold hover:text-cream peer-checked:hover:text-[#1C1814]">
                  {FUND_LABEL[f]}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-2">
            <span className={labelClass}>Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="you@example.com"
              required
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className={labelClass}>
              Name <span className="font-semibold tracking-normal normal-case text-cream/35">(optional)</span>
            </span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              maxLength={120}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className={labelClass}>
              Phone <span className="font-semibold tracking-normal normal-case text-cream/35">(optional)</span>
            </span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoComplete="tel"
              maxLength={40}
              className={inputClass}
            />
          </label>
        </div>

        {error && (
          <p role="alert" className="rounded-[12px] bg-coral/15 px-4 py-3 text-[15px] leading-snug text-[#F3B7BE] ring-1 ring-coral/40">
            {error}
          </p>
        )}

        <div>
          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[58px] w-full items-center justify-center rounded-full bg-gold px-6 text-[17px] font-extrabold text-[#2A1B05] transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-cream"
          >
            {submitting ? "Opening Paystack…" : amountOk ? `Give GHS ${formatGhs(value)}` : "Give"}
          </button>
          <p className="mt-3 text-center text-[13.5px] leading-relaxed text-cream/45">
            You&apos;ll pay on Paystack&apos;s secure page. Paystack emails your receipt.
          </p>
        </div>
      </form>
    </>
  );
}
