"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus_Jakarta_Sans } from "next/font/google";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "@/lib/firebaseClient";
import { isChristmasSeason } from "@/lib/season";
import { ChristmasSnow } from "@/components/ChristmasField";

/**
 * Staff sign-in.
 *
 * A lone centred card on a wide screen wastes the whole viewport, so this is a
 * split: a dark brand panel that says what the tool behind the door actually
 * does, and the form itself on the right. On mobile the panel collapses to a
 * compact header so the form is reachable without scrolling.
 */

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  weight: ["400", "500", "600", "700", "800"],
  subsets: ["latin"],
});

/** Open eye — shown while the password is hidden, i.e. "tap to reveal". */
function EyeIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

/** Struck-through eye — shown while the password is visible, i.e. "tap to hide". */
function EyeOffIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M9.9 5.7A9.8 9.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17.6 17.6 0 0 1-3.3 4.2M6.5 7.8A17.4 17.4 0 0 0 2.5 12S6 18.5 12 18.5a9.6 9.6 0 0 0 4-.85"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M9.9 9.9a3 3 0 0 0 4.2 4.2"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path d="m4 4 16 16" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function GateMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path
        d="M4 21V11a8 8 0 0 1 16 0v10"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path d="M3 21h18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

/** What staff actually do once they're through — grounded in the real tools. */
const CAPABILITIES = [
  {
    title: "Scan people in",
    body: "Point the camera at a ticket QR and the door queue keeps moving.",
  },
  {
    title: "Find a ticket by name",
    body: "Phone died or the code won't scan? Search the guest list and check them in by hand.",
  },
  {
    title: "Send a reminder",
    body: "Nudge everyone still marked as going, right before the doors open.",
  },
];

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const christmas = isChristmasSeason();
  // Staff are handed long passwords and often type them on a phone, where a
  // masked field means retyping the whole thing after one wrong character.
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      router.replace("/admin");
    } catch {
      setError("That email and password don't match a staff account.");
    } finally {
      setLoading(false);
    }
  }

  const fieldClass =
    "mt-2 h-13 w-full rounded-xl border-[1.5px] border-line bg-canvas px-4 text-[16px] text-ink outline-none transition focus:border-coral focus:ring-4 focus:ring-coral/12";
  const labelClass = "text-[12.5px] font-bold tracking-[0.06em] text-ink/55 uppercase";

  return (
    <div
      className={`${jakarta.variable} min-h-[100svh] font-[family-name:var(--font-plus-jakarta)] lg:grid lg:grid-cols-[1.05fr_1fr]`}
    >
      {/* Brand panel */}
      <section className="relative isolate overflow-hidden bg-[#120807] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1.5rem))] pb-10 sm:px-10 lg:flex lg:flex-col lg:justify-between lg:px-14 lg:py-14">
        <div
          aria-hidden
          className={`absolute inset-0 ${
            christmas
              ? "bg-[radial-gradient(ellipse_at_20%_0%,rgba(43,115,82,0.5)_0%,transparent_58%)]"
              : "bg-[radial-gradient(ellipse_at_20%_0%,rgba(178,58,72,0.45)_0%,transparent_58%)]"
          }`}
        />
        {christmas && <ChristmasSnow className="absolute inset-0" />}
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_85%_95%,rgba(217,164,65,0.18)_0%,transparent_55%)]"
        />

        <div className="relative">
          <Link
            href="/"
            className="-ml-1 inline-flex min-h-11 items-center gap-2.5 rounded-lg px-1 text-cream focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
          >
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-xl text-cream ${christmas ? "bg-[#1F5C42]" : "bg-coral"}`}
            >
              <GateMark className="h-5 w-5" />
            </span>
            <span className="text-[20px] font-extrabold tracking-[-0.035em]">LoveGate</span>
          </Link>
        </div>

        <div className="relative mt-10 lg:mt-0">
          <p className="text-[11px] font-bold tracking-[0.18em] text-gold uppercase">
            Front desk
          </p>
          <h1 className="mt-3 max-w-[16ch] text-[clamp(30px,5.5vw,52px)] leading-[1.02] font-extrabold tracking-[-0.04em] text-cream">
            The door, handled.
          </h1>
          <p className="mt-4 max-w-[46ch] text-[15.5px] leading-relaxed text-cream/60">
            Sign in to check people in, look up tickets and send reminders. Everything here is for
            Love Inc volunteers working an event.
          </p>

          <ul className="mt-9 hidden max-w-[46ch] flex-col gap-5 lg:flex">
            {CAPABILITIES.map((item) => (
              <li key={item.title} className="flex gap-3.5">
                <span
                  aria-hidden
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold"
                />
                <div>
                  <p className="text-[15px] font-bold text-cream">{item.title}</p>
                  <p className="mt-0.5 text-[14px] leading-relaxed text-cream/50">{item.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mt-10 hidden items-center gap-3 lg:flex">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/love-inc-globe-white.png"
            alt=""
            className="h-10 w-10 object-contain opacity-80"
          />
          <p className="text-[13.5px] text-cream/45">Love Inc Global</p>
        </div>
      </section>

      {/* Form */}
      <section className="flex flex-1 items-center justify-center bg-canvas px-5 pt-12 pb-[max(3rem,calc(env(safe-area-inset-bottom)+2rem))] sm:px-10 lg:px-14">
        <div className="w-full max-w-[420px]">
          <h2 className="text-[26px] font-extrabold tracking-[-0.03em] text-ink sm:text-[30px]">
            Staff sign-in
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-ink/55">
            Use the account you were given. There&apos;s no sign-up, so ask a lead if you need one.
          </p>

          <form onSubmit={handleSubmit} className="mt-8">
            <div className="flex flex-col gap-5">
              <div>
                <label className={labelClass} htmlFor="email">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={fieldClass}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="password">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    // Extra right padding so a long password never runs under
                    // the toggle.
                    className={`${fieldClass} pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((shown) => !shown)}
                    // The label is the action, not the state — a screen reader
                    // announcing "hide password" is what the button will do.
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    aria-controls="password"
                    className="absolute top-2 right-1 flex h-13 w-11 items-center justify-center rounded-lg text-ink/40 transition hover:text-ink/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
                  >
                    {showPassword ? (
                      <EyeOffIcon className="h-[18px] w-[18px]" />
                    ) : (
                      <EyeIcon className="h-[18px] w-[18px]" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="mt-5 rounded-xl border border-coral/25 bg-coral/8 px-4 py-3 text-[14px] leading-snug text-coral-dark"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className={`mt-7 h-13 w-full rounded-full text-[16px] font-bold text-white transition focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-coral active:translate-y-px disabled:opacity-55 ${
                christmas
                  ? "bg-[#1F5C42] shadow-[0_14px_30px_-12px_rgba(31,92,66,0.75)] hover:bg-[#173F2E]"
                  : "bg-coral shadow-[0_14px_30px_-12px_rgba(178,58,72,0.8)] hover:bg-coral-dark"
              }`}
            >
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <Link
            href="/"
            className="mt-7 inline-flex min-h-11 items-center rounded text-[14.5px] font-semibold text-ink/50 underline-offset-4 transition hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
          >
            ← Back to events
          </Link>
        </div>
      </section>
    </div>
  );
}
