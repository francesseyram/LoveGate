"use client";

import { useCallback, useEffect, useState } from "react";
import { Anton, Oswald } from "next/font/google";
import { AuthGuard } from "@/components/AuthGuard";
import { StaffNav } from "@/components/StaffNav";
import { getCallableErrorMessage, getGivingSummary } from "@/lib/functions";
import { GIVING_FUNDS, type GivingFund, type GivingSummary } from "@/lib/types";

/**
 * What has come in through /give. Totals are all-time and count only gifts
 * Paystack confirmed; checkouts someone opened and abandoned never show here.
 * Not tied to an event, so the toolbar's event picker is hidden.
 */

const anton = Anton({ variable: "--font-anton", weight: "400", subsets: ["latin"] });
const oswald = Oswald({ variable: "--font-oswald", weight: ["400", "500", "600"], subsets: ["latin"] });

const FUND_LABEL: Record<GivingFund, string> = { offering: "Offering", tithe: "Tithe", seed: "Seed" };
const CHANNEL_LABEL: Record<string, string> = { card: "Card", mobile_money: "MoMo", bank: "Bank", bank_transfer: "Transfer" };

const ghs = (pesewas: number) =>
  `GHS ${(pesewas / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function formatWhen(iso: string): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Africa/Accra",
  });
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`rounded-xl border px-4 py-3.5 ${accent ? "border-gold/40 bg-gold/10" : "border-cream/12 bg-cream/[0.04]"}`}>
      <div
        className={`font-[family-name:var(--font-anton)] text-[24px] leading-none tabular-nums sm:text-[28px] ${
          accent ? "text-gold" : "text-cream"
        }`}
      >
        {value}
      </div>
      <div className="mt-1.5 font-[family-name:var(--font-oswald)] text-[10.5px] tracking-[0.12em] text-cream/50 uppercase">
        {label}
      </div>
    </div>
  );
}

function GivingView() {
  const [summary, setSummary] = useState<GivingSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    getGivingSummary()
      .then((s) => {
        setSummary(s);
        setError(null);
      })
      .catch((err) => setError(getCallableErrorMessage(err)));
  }, []);

  useEffect(load, [load]);

  return (
    <main className={`${anton.variable} ${oswald.variable} min-h-[100svh] bg-[#0D0705] font-sans text-cream`}>
      <StaffNav events={[]} eventId="" />
      <div className="mx-auto max-w-[1100px] px-4 py-8 sm:px-8 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-[family-name:var(--font-anton)] text-[34px] leading-none tracking-[0.01em] sm:text-[42px]">
              Giving
            </h1>
            <p className="mt-2 text-[14.5px] text-cream/55">Confirmed gifts through the Give page, all time.</p>
          </div>
          <button
            onClick={load}
            className="min-h-11 rounded-full bg-cream/10 px-5 text-[14px] font-semibold transition hover:bg-cream/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            Refresh
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-6 rounded-xl bg-coral/15 px-4 py-3 text-[14.5px] text-[#F3B7BE] ring-1 ring-coral/40">
            {error}
          </p>
        )}

        {!summary && !error && <p className="mt-8 text-[14.5px] text-cream/50">Loading…</p>}

        {summary && (
          <>
            <div className="mt-7 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <Stat label={`Total · ${summary.count} ${summary.count === 1 ? "gift" : "gifts"}`} value={ghs(summary.totalPesewas)} accent />
              {GIVING_FUNDS.map((f) => (
                <Stat key={f} label={FUND_LABEL[f]} value={ghs(summary.byFund[f] ?? 0)} />
              ))}
            </div>

            <h2 className="mt-10 font-[family-name:var(--font-oswald)] text-[12px] tracking-[0.14em] text-cream/55 uppercase">
              Latest gifts
            </h2>
            {summary.gifts.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-cream/15 px-5 py-8 text-center text-[14.5px] text-cream/55">
                No gifts yet. Confirmed ones appear here as soon as Paystack reports them.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-cream/[0.08] overflow-hidden rounded-xl border border-cream/12 bg-cream/[0.03]">
                {summary.gifts.map((g) => (
                  <li key={g.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3.5 sm:flex-nowrap">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold">{g.name || "Anonymous"}</p>
                      <p className="truncate text-[13px] text-cream/50">
                        {[g.email, g.phone].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <div className="text-[12.5px] text-cream/50 sm:w-[170px] sm:text-right">
                      {FUND_LABEL[g.fund] ?? g.fund} · {CHANNEL_LABEL[g.channel] ?? (g.channel || "—")}
                      <br />
                      {formatWhen(g.paidAt)}
                    </div>
                    <div className="w-full font-[family-name:var(--font-anton)] text-[20px] tabular-nums sm:w-[130px] sm:text-right">
                      {ghs(g.amountPesewas)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {summary.count > summary.gifts.length && (
              <p className="mt-3 text-[13px] text-cream/45">
                Showing the latest {summary.gifts.length} of {summary.count}. The totals include them all.
              </p>
            )}
          </>
        )}
      </div>
    </main>
  );
}

export default function AdminGivingPage() {
  return (
    <AuthGuard>
      <GivingView />
    </AuthGuard>
  );
}
