import type { ReactNode } from "react";
import Link from "next/link";
import { Anton, Plus_Jakarta_Sans } from "next/font/google";

/**
 * Shared ground for /give and /give/thanks: the homepage's dark stage and
 * wordmark, so giving reads as part of the same site rather than a bolt-on.
 * Anton is the flyer face; here it sets only the amount.
 */

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  weight: ["400", "500", "600", "700", "800"],
  subsets: ["latin"],
});
const anton = Anton({ variable: "--font-anton", weight: "400", subsets: ["latin"] });

export const metadata = {
  title: "Give to Love Inc",
  description: "Give an offering, tithe or seed to Love Inc online, by card or mobile money.",
};

export default function GiveLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className={`${jakarta.variable} ${anton.variable} relative isolate min-h-[100svh] bg-[#120807] font-[family-name:var(--font-plus-jakarta)] text-cream`}
    >
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(ellipse_at_50%_-10%,rgba(178,58,72,0.45)_0%,transparent_60%)]"
      />
      <header className="mx-auto flex max-w-[1240px] items-center px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-4 sm:px-8 sm:pt-5">
        <Link
          href="/"
          className="-ml-1 flex min-h-11 items-center gap-2.5 rounded-lg px-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-coral text-cream">
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden>
              <path d="M4 21V11a8 8 0 0 1 16 0v10" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M3 21h18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </span>
          <span className="text-[19px] font-extrabold tracking-[-0.035em] sm:text-[20px]">LoveGate</span>
        </Link>
      </header>
      <main className="mx-auto w-full max-w-[540px] px-5 pt-6 pb-[max(4rem,calc(env(safe-area-inset-bottom)+3rem))] sm:pt-10">
        {children}
      </main>
    </div>
  );
}
