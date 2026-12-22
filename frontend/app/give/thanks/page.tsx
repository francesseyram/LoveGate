"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FunctionsError } from "firebase/functions";
import { confirmGiving, getCallableErrorMessage } from "@/lib/functions";
import type { ConfirmGivingResult, GivingFund } from "@/lib/types";

/**
 * Where Paystack sends the giver back to, with `?reference=`. The server asks
 * Paystack whether the charge went through; this page only reports the answer.
 * A gift still says "confirming" if MoMo approval is slow — the webhook
 * records it either way.
 */

const FUND_WORD: Record<GivingFund, string> = { offering: "offering", tithe: "tithe", seed: "seed" };

type View = { kind: "loading" } | { kind: "result"; result: ConfirmGivingResult } | { kind: "error"; message: string };

const ghs = (pesewas: number) => `GHS ${(pesewas / 100).toLocaleString("en-GB", { maximumFractionDigits: 2 })}`;

const buttonClass =
  "inline-flex min-h-[52px] items-center justify-center rounded-full px-7 text-[16px] font-bold transition focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-gold";

function Confirmation() {
  const reference = useSearchParams().get("reference") ?? "";
  const [view, setView] = useState<View>({ kind: "loading" });

  // Starts in "loading", so the first run needs no setState before the request.
  const run = useCallback(() => {
    confirmGiving({ reference })
      .then((result) => setView({ kind: "result", result }))
      .catch((err) => {
        // The shared mapper turns not-found into a door-staff message; a giver needs this one.
        const message =
          err instanceof FunctionsError && (err.code === "functions/not-found" || err.code === "functions/invalid-argument")
            ? "We couldn't find that gift. If you were charged, Paystack's emailed receipt is your record."
            : getCallableErrorMessage(err);
        setView({ kind: "error", message });
      });
  }, [reference]);

  useEffect(() => {
    if (reference) run();
  }, [reference, run]);

  function check() {
    setView({ kind: "loading" });
    run();
  }

  if (!reference) {
    return (
      <Message title="Nothing to confirm" body="This page opens after you give through Paystack.">
        <Link href="/give" className={`${buttonClass} bg-gold text-[#2A1B05]`}>
          Give
        </Link>
      </Message>
    );
  }

  if (view.kind === "loading") {
    return <Message title="Confirming your gift…" body="Checking with Paystack. This takes a moment." busy />;
  }

  if (view.kind === "error") {
    return (
      <Message title="We couldn't confirm your gift" body={view.message}>
        <button onClick={check} className={`${buttonClass} bg-white/10 text-cream hover:bg-white/15`}>
          Check again
        </button>
      </Message>
    );
  }

  const { status, amountPesewas, fund } = view.result;
  if (status === "paid") {
    return (
      <Message eyebrow="Received" title="Thank you" body={`Your ${FUND_WORD[fund]} of ${ghs(amountPesewas)} has been received. Paystack has emailed your receipt.`}>
        <Link href="/" className={`${buttonClass} bg-gold text-[#2A1B05]`}>
          Back to LoveGate
        </Link>
      </Message>
    );
  }
  if (status === "failed") {
    return (
      <Message title="Your payment didn't go through" body={`Nothing was taken for your ${FUND_WORD[fund]} of ${ghs(amountPesewas)}. You can try again.`}>
        <Link href="/give" className={`${buttonClass} bg-gold text-[#2A1B05]`}>
          Try again
        </Link>
      </Message>
    );
  }
  return (
    <Message
      title="Still confirming"
      body={`Paystack hasn't confirmed your ${FUND_WORD[fund]} of ${ghs(amountPesewas)} yet. Mobile money can take a minute after you approve it on your phone.`}
    >
      <button onClick={check} className={`${buttonClass} bg-white/10 text-cream hover:bg-white/15`}>
        Check again
      </button>
    </Message>
  );
}

function Message({
  eyebrow,
  title,
  body,
  busy,
  children,
}: {
  eyebrow?: string;
  title: string;
  body: string;
  busy?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <section aria-live="polite" aria-busy={busy} className="pt-6 sm:pt-12">
      {eyebrow && <p className="text-[12px] font-bold tracking-[0.16em] text-gold uppercase">{eyebrow}</p>}
      <h1 className="mt-2 text-[clamp(32px,7vw,46px)] leading-[1.02] font-extrabold tracking-[-0.04em]">{title}</h1>
      <p className="mt-3 max-w-[44ch] text-[16px] leading-relaxed text-cream/65">{body}</p>
      {children && <div className="mt-8">{children}</div>}
    </section>
  );
}

export default function GiveThanksPage() {
  return (
    <Suspense fallback={<Message title="Confirming your gift…" body="Checking with Paystack. This takes a moment." busy />}>
      <Confirmation />
    </Suspense>
  );
}
