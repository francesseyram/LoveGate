"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { Anton, IBM_Plex_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { PastEventStub } from "@/components/PastEventStub";
import { getPastEvents, getPublishedEvents, getCallableErrorMessage } from "@/lib/functions";
import type { EventSession, EventSummary } from "@/lib/types";
import { chapterOf, eventEndsAt, eventSessions } from "@/lib/eventShape";
import { isChristmasSeason } from "@/lib/season";
import { ChristmasField } from "@/components/ChristmasField";

/**
 * LoveGate homepage.
 *
 * The featured event's own flyer carries the page: it runs full-bleed as a
 * darkened, blurred backdrop with the crisp artwork sitting on top, so the
 * hero fills the viewport instead of floating as a narrow column. Everything
 * below returns to a light, wide container. A visitor arrives from a shared
 * link and needs the what, when, where and the way in, in that order.
 */

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  weight: ["400", "500", "600", "700", "800"],
  subsets: ["latin"],
});

/**
 * The archive band's own two faces, borrowed from the event pages rather than
 * the homepage's. Below the fold this page stops being a product surface and
 * becomes a shelf of finished events, and it should look like it belongs to
 * them — Anton is what every flyer is set in, and the mono is what a stub is
 * printed with.
 */
const anton = Anton({ variable: "--font-anton", weight: "400", subsets: ["latin"] });
const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  weight: ["400", "500"],
  subsets: ["latin"],
});

/** How many stubs the homepage shows before sending people to the full archive. */
const ARCHIVE_PREVIEW = 4;

/**
 * Sessions have a start but no end, so "still on" is an assumption: an event
 * stays listed for six hours past the start of its *last* session, then drops
 * off. That keeps a finished gathering from advertising itself as open
 * indefinitely, without retiring a Friday-and-Sunday event on Saturday.
 */
const ASSUMED_RUN_TIME_MS = 6 * 60 * 60 * 1000;

const ACCRA = "Africa/Accra";

/**
 * The hero's two looks. Most of the year it's the dark stage the flyers sit
 * on. At Christmas (lib/season.ts) it's the white, snowy scene the Christmas
 * events wear, with pine green and gilt in place of crimson; red stays only
 * in the decorations. The Christmas ground is painted by the wrapper in
 * HomePage that holds the scene, so the skeleton and the hero share one.
 */
const DARK = {
  ground: "bg-[#120807]",
  ink: "text-cream",
  body: "text-cream/65",
  faint: "text-cream/45",
  muted: "text-cream/55",
  accent: "text-gold",
  chip: "bg-white/10 text-cream/75",
  open: "bg-coral text-white",
  cta: "bg-coral text-white shadow-[0_18px_40px_-14px_rgba(178,58,72,0.9)] hover:bg-coral-dark",
  cell: "bg-white/8 ring-white/10",
  card: "bg-white/6 ring-white/10",
  cover: "ring-white/12 shadow-[0_50px_90px_-35px_rgba(0,0,0,0.95)]",
  live: "bg-coral",
  liveBox: "bg-coral/15 ring-coral/30",
  skeleton: "bg-white/6",
  top: "pt-24 sm:pt-28 lg:pt-32",
};
const LIGHT: typeof DARK = {
  ground: "",
  ink: "text-ink",
  body: "text-ink/70",
  faint: "text-ink/55",
  muted: "text-ink/60",
  accent: "text-[#8A6212]",
  chip: "bg-ink/[0.06] text-ink/70",
  open: "bg-[#1F5C42] text-white",
  cta: "bg-[#1F5C42] text-white shadow-[0_18px_40px_-14px_rgba(31,92,66,0.75)] hover:bg-[#173F2E]",
  cell: "bg-white ring-ink/10",
  card: "bg-white ring-ink/10",
  cover: "ring-ink/10 shadow-[0_40px_70px_-35px_rgba(60,40,10,0.45)]",
  live: "bg-[#1F5C42]",
  liveBox: "bg-[#1F5C42]/10 ring-[#1F5C42]/25",
  skeleton: "bg-ink/[0.06]",
  // Also clears the garland hanging under the header.
  top: "pt-44 sm:pt-48 lg:pt-52",
};
type Look = typeof DARK;
const lookNow = (): Look => (isChristmasSeason() ? LIGHT : DARK);

/** Soonest first, with anything already over removed. */
function toUpcoming(list: EventSummary[]): EventSummary[] {
  const cutoff = Date.now() - ASSUMED_RUN_TIME_MS;
  return list
    .filter((event) => new Date(eventEndsAt(event)).getTime() > cutoff)
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
}

function fmt(iso: string, options: Intl.DateTimeFormatOptions): string {
  return new Date(iso).toLocaleString("en-GB", { timeZone: ACCRA, ...options });
}

const timeOf = (iso: string) => fmt(iso, { hour: "numeric", minute: "2-digit" });
const weekdayOf = (iso: string) => fmt(iso, { weekday: "short" });
const dayOf = (iso: string) => fmt(iso, { day: "numeric" });
const monthOf = (iso: string) => fmt(iso, { month: "short" });
const fullDateOf = (iso: string) =>
  fmt(iso, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

/** Calendar day in Accra, so events group by the local date people experience. */
function dayKey(iso: string): string {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: ACCRA });
}

function groupByDay(events: EventSummary[]): Array<{ key: string; events: EventSummary[] }> {
  const groups: Array<{ key: string; events: EventSummary[] }> = [];
  for (const event of events) {
    const key = dayKey(event.startsAt);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.events.push(event);
    else groups.push({ key, events: [event] });
  }
  return groups;
}

/* -------------------------------------------------------------------------
   Clock
   ---------------------------------------------------------------------- */

/**
 * The wall clock is an external store rather than React state, which keeps
 * render pure and avoids a setState cascade every tick. The snapshot is
 * cached because `useSyncExternalStore` compares successive reads and
 * `Date.now()` never equals itself.
 */
let clockSnapshot = 0;

function subscribeToClock(onTick: () => void): () => void {
  clockSnapshot = Date.now();
  const id = setInterval(() => {
    clockSnapshot = Date.now();
    onTick();
  }, 1000);
  return () => clearInterval(id);
}

const readClock = () => clockSnapshot;
const serverClock = () => 0;

function useNow(): number {
  return useSyncExternalStore(subscribeToClock, readClock, serverClock);
}

/**
 * Live countdown to the door opening. Sits in the hero because "how long have
 * I got" is the one thing that changes between visits.
 */
function Countdown({ sessions, look }: { sessions: EventSession[]; look: Look }) {
  const now = useNow();

  // 0 until the store is subscribed; reserving the height stops the hero from
  // jumping when the first tick lands.
  if (now === 0) return <div className="h-[78px]" aria-hidden />;

  // Counts to whichever session is next. Between the two halves of a
  // two-session event, that's the second one — "happening now" on Saturday
  // would send people to an empty room.
  const upcoming = sessions.find((session) => new Date(session.startsAt).getTime() > now);
  const target = upcoming ?? sessions[sessions.length - 1];
  const startsAt = target.startsAt;
  const label = sessions.length > 1 ? `${target.name} starts in` : "Starts in";

  const diff = new Date(startsAt).getTime() - now;

  if (diff <= 0) {
    return (
      <div className={`flex items-center gap-2.5 rounded-2xl px-4 py-3.5 ring-1 ${look.liveBox}`}>
        <span className="relative flex h-2.5 w-2.5">
          <span className={`absolute inline-flex h-full w-full rounded-full opacity-70 motion-safe:animate-ping ${look.live}`} />
          <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${look.live}`} />
        </span>
        <span className={`text-[15px] font-bold ${look.ink}`}>Happening now, doors are open</span>
      </div>
    );
  }

  const total = Math.floor(diff / 1000);
  const cells = [
    { value: Math.floor(total / 86400), label: "days" },
    { value: Math.floor((total % 86400) / 3600), label: "hrs" },
    { value: Math.floor((total % 3600) / 60), label: "min" },
    { value: total % 60, label: "sec" },
  ];

  return (
    <div>
      <p className={`text-[11px] font-bold tracking-[0.16em] uppercase ${look.faint}`}>{label}</p>
      {/* The digits retick every second; a screen reader gets the static date
          from the sr-only line instead of an endless stream of updates. */}
      <div aria-hidden className="mt-2.5 flex gap-2 sm:gap-2.5">
        {cells.map((cell) => (
          <div
            key={cell.label}
            className={`min-w-[60px] flex-1 rounded-xl px-2 py-2.5 text-center ring-1 sm:min-w-[70px] sm:flex-none ${look.cell}`}
          >
            <div className={`text-[24px] leading-none font-extrabold tracking-[-0.02em] tabular-nums sm:text-[28px] ${look.ink}`}>
              {String(cell.value).padStart(2, "0")}
            </div>
            <div className={`mt-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase ${look.faint}`}>
              {cell.label}
            </div>
          </div>
        ))}
      </div>
      <p className="sr-only">
        {sessions.length > 1 ? `${target.name} starts` : "Starts"} on {fullDateOf(startsAt)} at{" "}
        {timeOf(startsAt)}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------
   Cover art
   ---------------------------------------------------------------------- */

/**
 * Real flyer art when the event has it. Events without artwork fall back to a
 * warm gradient picked deterministically from the slug, so a given event
 * always wears the same colours everywhere it appears rather than looking
 * broken.
 */
const COVER_THEMES = [
  "linear-gradient(150deg,#7A1F24 0%,#B23A48 48%,#2A0D10 100%)",
  "linear-gradient(150deg,#8F5A12 0%,#D9A441 52%,#3A2408 100%)",
  "linear-gradient(150deg,#43213F 0%,#8F2E5C 50%,#1B0C1A 100%)",
  "linear-gradient(150deg,#123F3A 0%,#2E7D6B 50%,#08211E 100%)",
];

function themeFor(slug: string): string {
  let hash = 0;
  for (let i = 0; i < slug.length; i++) hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  return COVER_THEMES[hash % COVER_THEMES.length];
}

function CoverArt({
  event,
  variant,
  onResolved,
}: {
  event: EventSummary;
  variant: "hero" | "thumb";
  onResolved?: (src: string | null) => void;
}) {
  const [failed, setFailed] = useState(false);
  const coverPhotoUrl =
    event.slug === "homecoming-2026" ? "/assets/homecoming_flier.jpeg" : event.coverPhotoUrl;
  const showImage = Boolean(coverPhotoUrl) && !failed;
  const isHero = variant === "hero";

  // A Christmas event with no flyer yet: its own white page in miniature, the
  // chapter's globe hung as an ornament, rather than a generic gradient.
  if (!showImage && event.theme === "christmas") {
    const chapter = chapterOf(event);
    return (
      <div className="relative flex h-full w-full flex-col items-center justify-center gap-3 overflow-hidden bg-[radial-gradient(ellipse_at_50%_0%,#FFF4DE,#FFFDF9_60%)] p-4 text-center">
        <div aria-hidden className="absolute inset-x-0 top-0 h-[7%] bg-[linear-gradient(180deg,#2B7352,#1F5C42)]" />
        {isHero && <div aria-hidden className="absolute top-[6%] left-1/2 h-[26%] w-0.5 -translate-x-1/2 bg-[#C8922A]" />}
        <div
          className={`relative overflow-hidden rounded-full bg-white shadow-[inset_0_0_0_3px_#C8922A] ${
            isHero ? "mt-[10%] h-[34%] aspect-square" : "h-12 w-12"
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={chapter.logoOnLight} alt="" className="h-full w-full object-contain p-[9%]" />
        </div>
        {isHero && (
          <span className="max-w-[90%] text-[clamp(26px,6vw,44px)] leading-[0.95] font-extrabold tracking-[-0.03em] text-[#1C1814]">
            {event.name}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className="relative h-full w-full overflow-hidden"
      style={{ backgroundImage: themeFor(event.slug) }}
    >
      {showImage ? (
        <Image
          src={coverPhotoUrl}
          alt={`${event.name} flyer`}
          fill
          priority={isHero}
          sizes={isHero ? "(max-width: 1024px) 88vw, 420px" : "96px"}
          className="object-cover"
          onLoad={() => onResolved?.(coverPhotoUrl)}
          onError={() => {
            setFailed(true);
            onResolved?.(null);
          }}
        />
      ) : (
        <>
          <div
            aria-hidden
            className="absolute inset-0 opacity-70"
            style={{
              backgroundImage:
                "radial-gradient(circle at 22% 24%, rgba(255,255,255,0.16) 0, transparent 42%), radial-gradient(circle at 82% 76%, rgba(0,0,0,0.3) 0, transparent 46%)",
            }}
          />
          <div className="absolute inset-0 flex items-center justify-center p-4 text-center">
            <span
              className={
                isHero
                  ? "text-[clamp(26px,7vw,48px)] leading-[0.95] font-extrabold tracking-[-0.03em] text-white/95 uppercase"
                  : "text-2xl font-extrabold text-white/90"
              }
            >
              {isHero ? event.name : event.name.slice(0, 1).toUpperCase()}
            </span>
          </div>
        </>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------
   Icons
   ---------------------------------------------------------------------- */

type IconProps = { className?: string };

function GateMark({ className = "" }: IconProps) {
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

function CalendarIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={`h-[18px] w-[18px] shrink-0 ${className}`}>
      <rect x="3" y="5" width="18" height="16" rx="3" stroke="currentColor" strokeWidth="1.7" />
      <path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function PinIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={`h-[18px] w-[18px] shrink-0 ${className}`}>
      <path
        d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <circle cx="12" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function TicketIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={`h-[18px] w-[18px] shrink-0 ${className}`}>
      <path
        d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1.5a2.5 2.5 0 0 0 0 5V16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1.5a2.5 2.5 0 0 0 0-5V8Z"
        stroke="currentColor"
        strokeWidth="1.7"
      />
    </svg>
  );
}

function StarIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={`h-[18px] w-[18px] shrink-0 ${className}`}>
      <path
        d="m12 3.5 2.6 5.5 5.9.8-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.8l5.9-.8L12 3.5Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* -------------------------------------------------------------------------
   Hero — full bleed
   ---------------------------------------------------------------------- */

/** When and where for a single-session event — the hero's original layout. */
function SessionDetails({ session, look }: { session: EventSession; look: Look }) {
  return (
    <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:gap-10">
      <div className="flex items-start gap-3">
        <CalendarIcon className={`mt-0.5 ${look.accent}`} />
        <div>
          <p className={`text-[15px] font-semibold sm:text-[15.5px] ${look.ink}`}>
            {fullDateOf(session.startsAt)}
          </p>
          <p className={`text-[14px] ${look.muted}`}>{timeOf(session.startsAt)}</p>
        </div>
      </div>
      {session.location && (
        <div className="flex items-start gap-3">
          <PinIcon className={`mt-0.5 ${look.accent}`} />
          <div>
            <p className={`text-[15px] font-semibold sm:text-[15.5px] ${look.ink}`}>
              {session.location}
            </p>
            {session.locationUrl && (
              <a
                href={session.locationUrl}
                target="_blank"
                rel="noreferrer"
                className={`-my-1 inline-flex min-h-11 items-center rounded text-[14.5px] font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${look.accent}`}
              >
                Open in Maps
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Hero({ event }: { event: EventSummary }) {
  // Only bleed real artwork; smearing the generated gradient behind itself
  // would just look like a rendering fault.
  const [bleed, setBleed] = useState<string | null>(null);
  const sessions = eventSessions(event);
  const look = lookNow();

  return (
    <section className={`relative isolate overflow-hidden ${look.ground}`}>
      {look === DARK && (
        <>
      {bleed && (
        <Image
          src={bleed}
          alt=""
          aria-hidden
          fill
          priority
          sizes="100vw"
          className="scale-125 object-cover opacity-35 blur-2xl"
        />
      )}
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_-10%,rgba(178,58,72,0.5)_0%,transparent_55%)]"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(180deg,rgba(18,8,7,0.55)_0%,rgba(18,8,7,0.75)_60%,#120807_100%)]"
      />
        </>
      )}

      {/* Top padding clears the floating header, which is taller on mobile
          relative to the content beneath it. */}
      <div
        className={`relative mx-auto grid max-w-[1240px] items-center gap-8 px-5 pb-14 sm:gap-10 sm:px-8 lg:grid-cols-[minmax(0,420px)_1fr] lg:gap-16 lg:pb-24 ${look.top}`}
      >
        <div className="mx-auto w-full max-w-[270px] sm:max-w-[330px] lg:mx-0 lg:max-w-none">
          <Link
            href={`/events/${event.slug}`}
            tabIndex={-1}
            aria-hidden
            className={`relative block aspect-[4/5] overflow-hidden rounded-2xl ring-1 transition duration-300 hover:scale-[1.015] ${look.cover}`}
          >
            <CoverArt event={event} variant="hero" onResolved={setBleed} />
          </Link>
        </div>

        <div className="flex flex-col items-start">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gold px-3.5 py-1.5 text-[11px] font-bold tracking-[0.1em] text-[#2A1B05] uppercase">
              <StarIcon className="h-3.5 w-3.5" />
              Featured event
            </span>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-bold tracking-[0.1em] uppercase ${look.open}`}>
              <TicketIcon className="h-3.5 w-3.5" />
              Registration open
            </span>
            <span className={`rounded-full px-3.5 py-1.5 text-[11px] font-bold tracking-[0.1em] uppercase ${look.chip}`}>
              Free
            </span>
          </div>

          <h1 className={`mt-4 text-[clamp(38px,8vw,78px)] leading-[0.98] font-extrabold tracking-[-0.045em] sm:mt-5 ${look.ink}`}>
            {event.name}
          </h1>

          {event.description && (
            <p className={`mt-3.5 line-clamp-3 max-w-[54ch] text-[15.5px] leading-relaxed sm:text-[17px] ${look.body}`}>
              {event.description}
            </p>
          )}

          {sessions.length === 1 ? (
            <SessionDetails session={sessions[0]} look={look} />
          ) : (
            <ol className="mt-6 grid w-full gap-3 sm:grid-cols-2">
              {sessions.map((session) => (
                <li
                  key={`${session.name}-${session.startsAt}`}
                  className={`rounded-2xl p-4 ring-1 ${look.card}`}
                >
                  <p className={`text-[11px] font-bold tracking-[0.14em] uppercase ${look.accent}`}>
                    {session.name}
                  </p>
                  <p className={`mt-1.5 text-[15px] font-semibold ${look.ink}`}>
                    {fullDateOf(session.startsAt)}
                  </p>
                  <p className={`text-[14px] ${look.muted}`}>{timeOf(session.startsAt)}</p>
                  {session.location && (
                    <p className={`mt-2 text-[14px] leading-snug ${look.body}`}>{session.location}</p>
                  )}
                  {session.locationUrl && (
                    <a
                      href={session.locationUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={`-my-1 inline-flex min-h-11 items-center rounded text-[14px] font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${look.accent}`}
                    >
                      Open in Maps
                    </a>
                  )}
                </li>
              ))}
            </ol>
          )}
          {sessions.length > 1 && (
            <p className={`mt-3 text-[13.5px] ${look.muted}`}>
              One registration, one ticket for all {sessions.length}.
            </p>
          )}

          <div className="mt-7 w-full sm:w-auto">
            <Countdown sessions={sessions} look={look} />
          </div>

          <Link
            href={`/events/${event.slug}`}
            className={`mt-7 inline-flex w-full items-center justify-center gap-2.5 rounded-full px-8 py-4 text-[16.5px] font-bold transition focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-gold active:translate-y-px sm:w-auto sm:text-[17px] ${look.cta}`}
          >
            Get your free ticket
            <span aria-hidden>→</span>
          </Link>
          <p className={`mt-3 w-full text-center text-[13.5px] sm:text-left ${look.faint}`}>
            Takes about a minute · no account needed
          </p>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------
   Other events
   ---------------------------------------------------------------------- */

function EventRow({ event }: { event: EventSummary }) {
  return (
    <Link
      href={`/events/${event.slug}`}
      className="group flex items-center gap-4 rounded-2xl border border-line bg-surface p-3.5 transition hover:-translate-y-0.5 hover:border-ink/15 hover:shadow-[0_16px_36px_-22px_rgba(25,21,18,0.45)] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-coral sm:p-4"
    >
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold text-ink/50">{timeOf(event.startsAt)}</p>
        <h3 className="mt-0.5 truncate text-[18px] leading-tight font-bold tracking-[-0.02em] text-ink sm:text-[20px]">
          {event.name}
        </h3>
        {event.location && (
          <p className="mt-1.5 flex items-center gap-1.5 truncate text-[13.5px] text-ink/55">
            <PinIcon className="h-4 w-4" />
            <span className="truncate">{event.location}</span>
          </p>
        )}
      </div>
      <div className="relative h-[92px] w-[74px] shrink-0 overflow-hidden rounded-xl sm:h-[104px] sm:w-[84px]">
        <CoverArt event={event} variant="thumb" />
      </div>
    </Link>
  );
}

/**
 * Always rendered, even when empty — a visitor who scrolls past the featured
 * event should learn whether there's anything else, not be left wondering.
 */
function OtherEvents({ events }: { events: EventSummary[] }) {
  return (
    <section className="mt-14 sm:mt-16">
      <h2 className="text-[24px] font-extrabold tracking-[-0.03em] text-ink sm:text-[26px]">
        Other events
      </h2>

      {events.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-line bg-surface/60 px-6 py-12 text-center">
          <p className="text-[16px] font-semibold text-ink">
            Nothing else on the calendar yet
          </p>
          <p className="mx-auto mt-1.5 max-w-[42ch] text-[14.5px] leading-relaxed text-ink/55">
            The next gathering shows up here as soon as it&apos;s announced.
          </p>
        </div>
      ) : (
        <div className="mt-6 flex flex-col">
          {groupByDay(events).map((group) => {
            const first = group.events[0];
            return (
              <div
                key={group.key}
                className="grid grid-cols-[44px_1fr] gap-3 sm:grid-cols-[64px_1fr] sm:gap-6"
              >
                <div className="pt-4 text-center">
                  <p className="text-[10.5px] font-bold tracking-[0.1em] text-ink/45 uppercase">
                    {weekdayOf(first.startsAt)}
                  </p>
                  <p className="text-[24px] leading-none font-extrabold tracking-[-0.03em] text-ink sm:text-[28px]">
                    {dayOf(first.startsAt)}
                  </p>
                  <p className="text-[10.5px] font-bold tracking-[0.1em] text-ink/45 uppercase">
                    {monthOf(first.startsAt)}
                  </p>
                </div>
                <div className="relative border-l border-line pb-6 pl-4 sm:pl-6">
                  <span
                    aria-hidden
                    className="absolute top-7 -left-[4.5px] h-2 w-2 rounded-full bg-coral ring-4 ring-canvas"
                  />
                  <div className="grid gap-3 xl:grid-cols-2">
                    {group.events.map((event) => (
                      <EventRow key={event.id} event={event} />
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------
   Supporting sections
   ---------------------------------------------------------------------- */

/**
 * What a first-timer actually wonders. Every line is true of the system as
 * built: entry is free, the phone number dedupes to one ticket per person,
 * and the QR is both shown on screen and attached to the confirmation email.
 */
const GOOD_TO_KNOW = [
  {
    icon: <TicketIcon className="h-5 w-5" />,
    title: "Every ticket is free",
    body: "Nothing to pay, at registration or at the door. Come as you are, first time or fiftieth.",
  },
  {
    icon: <PinIcon className="h-5 w-5" />,
    title: "One ticket per person",
    body: "Bringing a friend? Send them the link so they get their own ticket to show at the door.",
  },
  {
    icon: <CalendarIcon className="h-5 w-5" />,
    title: "Your phone is your ticket",
    body: "Show the QR code at the entrance. It's emailed to you too, in case your battery doesn't last.",
  },
];

function GoodToKnow({ event }: { event?: EventSummary }) {
  // One "Getting there" per distinct venue: two sessions in the same hall
  // shouldn't print the same address twice.
  const venues = event
    ? eventSessions(event).filter(
        (session, index, all) =>
          session.location && all.findIndex((other) => other.location === session.location) === index
      )
    : [];

  return (
    <section className="mt-14 sm:mt-16">
      <h2 className="text-[24px] font-extrabold tracking-[-0.03em] text-ink sm:text-[26px]">
        Before you come
      </h2>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {GOOD_TO_KNOW.map((item) => (
          <div key={item.title} className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-coral/10 text-coral-dark">
              {item.icon}
            </div>
            <h3 className="mt-4 text-[17px] font-bold tracking-[-0.01em] text-ink sm:mt-5">
              {item.title}
            </h3>
            <p className="mt-2 text-[14.5px] leading-relaxed text-ink/60">{item.body}</p>
          </div>
        ))}
      </div>

      {venues.map((session) => (
        <div
          key={`${session.name}-${session.location}`}
          className="mt-4 flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
        >
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink/5 text-ink/70">
              <PinIcon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-[17px] font-bold tracking-[-0.01em] text-ink">
                {venues.length > 1 ? `Getting to ${session.name}` : "Getting there"}
              </h3>
              <p className="mt-1 text-[14.5px] text-ink/60">{session.location}</p>
            </div>
          </div>
          {session.locationUrl && (
            <a
              href={session.locationUrl}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 rounded-full border border-line px-5 py-2.5 text-center text-[14px] font-semibold text-ink transition hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
            >
              Open in Maps
            </a>
          )}
        </div>
      ))}
    </section>
  );
}

/* -------------------------------------------------------------------------
   Archive
   ---------------------------------------------------------------------- */

/**
 * What has already happened, below everything that hasn't.
 *
 * Full-bleed and dark against the light page, because it is a different kind
 * of thing: nothing in it can be acted on. That break is doing the work a
 * "Past events" heading alone wouldn't — you can tell where the live part of
 * the page ends without reading a word. Rendered only when there is something
 * in it; an empty archive is not worth a band.
 *
 * The layout follows the count rather than fixing one shape, because Love Inc
 * has run one gathering, not twenty, and a row built for twenty reads as
 * broken when it holds one.
 */
function Archive({ events }: { events: EventSummary[] }) {
  if (events.length === 0) return null;

  const shown = events.slice(0, ARCHIVE_PREVIEW);
  // One or two stubs do not make a shelf. Below that count the heading moves
  // alongside them instead of sitting on top of a mostly empty row, which is
  // what a four-column grid looks like when three of the columns are air.
  const alongside = shown.length <= 2;

  return (
    <section className="bg-[#0D0705] text-cream">
      <div
        className={`mx-auto max-w-[1240px] px-5 py-16 sm:px-8 sm:py-20 ${
          alongside ? "lg:flex lg:items-center lg:gap-16" : ""
        }`}
      >
        <div className={alongside ? "lg:flex-1" : ""}>
          <p className="font-[family-name:var(--font-plex-mono)] text-[11.5px] tracking-[0.16em] text-gold/75 uppercase">
            The archive
          </p>
          <h2 className="mt-2.5 font-[family-name:var(--font-anton)] text-[clamp(34px,7vw,58px)] leading-[0.92] tracking-[-0.015em] text-cream uppercase">
            Already happened
          </h2>
          <p className="mt-3.5 max-w-[46ch] text-[15.5px] leading-relaxed text-cream/50">
            Every gathering is kept here once it&rsquo;s over — the flyer, the date, and where it
            was.
          </p>
          <Link
            href="/events"
            className="group mt-4 inline-flex min-h-11 items-center rounded font-[family-name:var(--font-plex-mono)] text-[12px] tracking-[0.08em] text-cream/45 uppercase transition hover:text-gold focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-gold"
          >
            All gatherings
            <span
              aria-hidden
              className="ml-2 transition group-hover:translate-x-0.5 motion-reduce:transition-none"
            >
              &rarr;
            </span>
          </Link>
        </div>

        {/* Wrapping row rather than a grid: a grid gives every column a share
            of the width whether or not anything is in it. These widths are
            fixed fractions of the row, so the stubs fill the line they are on
            however many there are. */}
        <ul
          className={`mt-8 flex flex-wrap gap-5 sm:mt-10 ${
            alongside ? "lg:mt-0 lg:w-auto lg:flex-none" : ""
          }`}
        >
          {shown.map((event) => (
            <li
              key={event.id}
              className={`w-full sm:w-[calc(50%-10px)] ${
                alongside ? "lg:w-[286px]" : "lg:w-[calc(25%-15px)]"
              }`}
            >
              <PastEventStub event={event} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------
   States
   ---------------------------------------------------------------------- */

function Placeholder({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  const look = lookNow();
  return (
    <section className={`px-5 pb-24 text-center sm:px-8 ${look.ground} ${look === LIGHT ? look.top : "pt-28"}`}>
      <h1 className={`text-[clamp(28px,5vw,44px)] font-extrabold tracking-[-0.035em] ${look.ink}`}>
        {title}
      </h1>
      <p className={`mx-auto mt-4 max-w-[46ch] text-[16px] leading-relaxed ${look.muted}`}>{body}</p>
      {action && <div className="mt-8">{action}</div>}
    </section>
  );
}

function HeroSkeleton() {
  const look = lookNow();
  const bar = `animate-pulse ${look.skeleton}`;
  return (
    <section aria-busy className={look.ground}>
      <div
        className={`mx-auto grid max-w-[1240px] items-center gap-8 px-5 pb-14 sm:px-8 lg:grid-cols-[minmax(0,420px)_1fr] lg:gap-16 lg:pb-24 ${look.top}`}
      >
        <div className={`mx-auto aspect-[4/5] w-full max-w-[270px] rounded-2xl sm:max-w-[330px] lg:mx-0 lg:max-w-none ${bar}`} />
        <div className="flex w-full flex-col gap-5">
          <div className={`h-7 w-52 rounded-full ${bar}`} />
          <div className={`h-14 w-4/5 rounded-2xl ${bar}`} />
          <div className={`h-4 w-full rounded-full ${bar}`} />
          <div className={`h-[78px] w-full max-w-[320px] rounded-xl ${bar}`} />
          <div className={`h-14 w-full rounded-full sm:w-64 ${bar}`} />
        </div>
      </div>
      <p className="sr-only">Loading events</p>
    </section>
  );
}

/* -------------------------------------------------------------------------
   Page
   ---------------------------------------------------------------------- */

export default function HomePage() {
  const [events, setEvents] = useState<EventSummary[] | null>(null);
  const [past, setPast] = useState<EventSummary[]>([]);
  const [error, setError] = useState<string | null>(null);

  const fetchEvents = useCallback(() => {
    getPublishedEvents()
      .then((list) => setEvents(toUpcoming(list)))
      .catch((err) => setError(getCallableErrorMessage(err)));
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  // The archive is separate from the retry path above on purpose: it is
  // supporting material, and a page that can show what's on next should not
  // be replaced by an error because the shelf underneath it failed to load.
  useEffect(() => {
    getPastEvents()
      .then(setPast)
      .catch(() => setPast([]));
  }, []);

  function retry() {
    setError(null);
    setEvents(null);
    fetchEvents();
  }

  const [featured, ...rest] = events ?? [];
  const christmas = isChristmasSeason();

  return (
    <div
      className={`${jakarta.variable} ${anton.variable} ${plexMono.variable} min-h-[100svh] bg-canvas font-[family-name:var(--font-plus-jakarta)] text-ink`}
    >
      <header className="absolute inset-x-0 top-0 z-30">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-4 sm:px-8 sm:pt-5 sm:pb-5">
          <Link
            href="/"
            className={`-ml-1 flex min-h-11 items-center gap-2.5 rounded-lg px-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold ${
              christmas ? "text-ink" : "text-cream"
            }`}
          >
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-xl text-cream ${christmas ? "bg-[#1F5C42]" : "bg-coral"}`}
            >
              <GateMark className="h-5 w-5" />
            </span>
            <span className="text-[19px] font-extrabold tracking-[-0.035em] sm:text-[20px]">
              LoveGate
            </span>
          </Link>
          <nav className="flex items-center gap-1">
            <Link
              href="/give"
              className={`flex min-h-11 items-center rounded-full px-3.5 text-[14px] font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold sm:px-4 ${
                christmas ? "text-[#1F5C42] hover:bg-ink/5" : "text-gold hover:bg-white/10"
              }`}
            >
              Give
            </Link>
            <Link
              href="/login"
              className={`flex min-h-11 items-center rounded-full px-3.5 text-[14px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold sm:px-4 ${
                christmas ? "text-ink/60 hover:bg-ink/5 hover:text-ink" : "text-cream/60 hover:bg-white/10 hover:text-cream"
              }`}
            >
              Staff sign-in
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <div className={christmas ? "relative isolate bg-[radial-gradient(ellipse_at_50%_0%,#FFF4DE_0%,#FFFDF9_60%)]" : undefined}>
          {christmas && (
            // Hangs below the floating header, so the garland never runs under the wordmark.
            <ChristmasField
              compact
              className="absolute inset-x-0 top-[calc(max(1rem,env(safe-area-inset-top))+60px)] bottom-0 sm:top-[84px]"
            />
          )}
        {error ? (
          <Placeholder
            title="Couldn't load events"
            body="Check your connection, then try again."
            action={
              <>
                <button
                  onClick={retry}
                  className="rounded-full bg-coral px-7 py-3.5 text-[15px] font-bold text-white transition hover:bg-coral-dark focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-gold"
                >
                  Try again
                </button>
                <p className="mt-4 text-[13px] text-cream/40">{error}</p>
              </>
            }
          />
        ) : !events ? (
          <HeroSkeleton />
        ) : !featured ? (
          <Placeholder
            title="No events open right now"
            body="When the next gathering is announced it shows up here first. Check back soon."
          />
        ) : (
          <Hero event={featured} />
        )}
        </div>

        <div className="mx-auto max-w-[1240px] px-5 pb-20 sm:px-8 sm:pb-24">
          {isChristmasSeason() && (
            <p className="pt-12 text-[clamp(20px,3vw,26px)] font-semibold tracking-[-0.02em] text-[#1F5C42] sm:pt-14">
              Merry Christmas from all of us at Love Inc.
            </p>
          )}
          {featured && <OtherEvents events={rest} />}
          <GoodToKnow event={featured} />
        </div>

        <Archive events={past} />
      </main>

      <footer className={`text-cream ${christmas ? "bg-[#123526]" : "bg-[#120807]"}`}>
        <div className="mx-auto flex max-w-[1240px] flex-col gap-8 px-5 pt-12 pb-[max(3rem,calc(env(safe-area-inset-bottom)+2rem))] sm:px-8 sm:pt-14 sm:pb-14 md:flex-row md:items-start md:justify-between">
          <div className="flex items-start gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/love-inc-globe-white.png"
              alt=""
              className="h-14 w-14 shrink-0 object-contain"
            />
            <div>
              <p className="text-[17px] font-extrabold tracking-[-0.02em]">Love Inc Global</p>
              <p className="mt-1 max-w-[38ch] text-[14px] leading-relaxed text-cream/55">
                LoveGate is how Love Inc handles registration and check-in for its gatherings.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 md:items-end">
            <Link
              href="/give"
              className="-my-1 inline-flex min-h-11 items-center rounded text-[14.5px] font-semibold text-gold underline-offset-4 transition hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold md:justify-end"
            >
              Give to Love Inc
            </Link>
            <Link
              href="/login"
              className="-my-1 inline-flex min-h-11 items-center rounded text-[14.5px] font-semibold text-cream/70 underline-offset-4 transition hover:text-cream hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold md:justify-end"
            >
              Staff sign-in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
