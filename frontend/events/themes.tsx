import type { ReactNode } from "react";
import { Instrument_Serif, Young_Serif } from "next/font/google";
import { Bow, ChristmasField } from "@/components/ChristmasField";
import { FireBackground } from "@/components/FireBackground";
import { FlameField } from "@/components/FlameField";
import { ThanksLine } from "@/components/ThanksLine";
import type { ChapterInfo } from "@/lib/eventShape";

const youngSerif = Young_Serif({ variable: "--font-young-serif", weight: "400", subsets: ["latin"] });
const instrument = Instrument_Serif({
  variable: "--font-instrument",
  weight: "400",
  style: "italic",
  subsets: ["latin"],
});

/**
 * Visual presets for the shared event page, picked by the event doc's `theme`
 * field. A new event chooses one of these; it doesn't need its own page.
 *
 * Everything below the hero is dark stock, unless the preset is `light`: then
 * it's warm white stock, and the form and ticket switch to their light skin.
 * Either way there are only two backgrounds to be legible on. A preset owns
 * the hero's atmosphere, and on a light page its type and logo too.
 *
 * Adding a preset is a frontend-only change — the backend carries `theme`
 * through as an opaque string.
 */
export interface EventTheme {
  /** As staff see it in the event editor. */
  label: string;
  /** One line under the label, saying what the look is. */
  blurb: string;
  /**
   * Drawn behind the hero content, filling it. The staff tools reuse it for
   * the banner across the top of each page, so it has to fill whatever box
   * it is given rather than assume a full screen.
   */
  heroBackground: ReactNode;
  /** Drawn on a light page: dark ink, light sections below the hero. */
  light?: boolean;
  /** next/font variable classes the preset's type needs, set on the page wrapper. */
  fonts?: string;
  /**
   * The title's face, in place of Anton capitals. `em` is the face's average
   * capital width (Anton's is 0.5), which sizes a stacked title to the screen.
   */
  title?: { className: string; em: number; maxPx: number };
  /** Hangs the chapter logo from the hero's top edge instead of setting it in line. */
  hangLogo?: (chapter: ChapterInfo) => ReactNode;
  /** Shown under the tagline. */
  heroLine?: ReactNode;
}

const fire: EventTheme = {
  label: "Fire",
  blurb: "Live flames with smoke and sparks rising off them.",
  heroBackground: (
    <>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_100%,#4A0812_0%,#1C0507_45%,#0D0505_80%)]" />
      <FlameField className="absolute inset-0" />
      {/* Lets the fire rise out of the dark instead of stopping at a hard line. */}
      <div className="absolute inset-x-0 bottom-0 h-[22%] bg-[linear-gradient(180deg,transparent,#120605)]" />
    </>
  ),
};

/** Revive's look: a slow-breathing glow with embers drifting up through it. */
const embers: EventTheme = {
  label: "Embers",
  blurb: "A slow, breathing glow with embers drifting up.",
  heroBackground: (
    <>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_105%,#7a1f24_0%,#3a0f12_32%,#170807_60%,#0D0705_85%)] motion-safe:animate-[hero-glow_8s_ease-in-out_infinite]" />
      <FireBackground />
    </>
  ),
};

/** The quiet default for an event that hasn't picked anything. */
const glow: EventTheme = {
  label: "Glow",
  blurb: "A quiet crimson light from above. No motion.",
  heroBackground: (
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,#5A1520_0%,#1C0709_50%,#0D0505_85%)]" />
  ),
};

/**
 * The chapter's globe as the centre ornament on the Christmas garland, on a
 * gold thread with a bow, swaying with the rest of the scene.
 */
function LogoOrnament({ chapter }: { chapter: ChapterInfo }) {
  return (
    <div className="xmas-sway flex flex-col items-center" style={{ animationDuration: "5s" }}>
      <div aria-hidden className="h-10 w-0.5 bg-[#C8922A] sm:h-12" />
      <svg aria-hidden viewBox="-45 -14 90 38" className="-mt-2 w-20">
        <Bow />
      </svg>
      <div aria-hidden className="-mt-3 h-3.5 w-7 rounded-t bg-[linear-gradient(90deg,#9C6A14,#F2D58A,#9C6A14)]" />
      <div className="relative h-28 w-28 overflow-hidden rounded-full bg-[radial-gradient(circle,#FFFFFF_55%,#F4EBDA)] shadow-[inset_0_0_0_3px_#C8922A,0_24px_40px_-18px_rgba(126,24,48,0.55)] sm:h-36 sm:w-36">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={chapter.logoOnLight} alt={chapter.logoAlt} className="h-full w-full object-contain p-[9%]" />
        <div
          aria-hidden
          className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_24%,rgba(255,255,255,0.85)_0,transparent_26%)]"
        />
      </div>
    </div>
  );
}

/** White Christmas: garland, ribbons and bells, baubles, snow; the logo is the ornament. */
const christmas: EventTheme = {
  label: "Christmas",
  blurb: "A white page: garland, bells, baubles and snow. Says “We give thanks for…”.",
  heroBackground: (
    <>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,#FFF4DE_0%,#FFFDF9_55%)]" />
      <ChristmasField className="absolute inset-0" />
    </>
  ),
  light: true,
  fonts: `${youngSerif.variable} ${instrument.variable}`,
  title: {
    className: "font-[family-name:var(--font-young-serif)] tracking-[-0.02em] leading-[0.95]",
    em: 0.64,
    maxPx: 96,
  },
  hangLogo: (chapter) => <LogoOrnament chapter={chapter} />,
  heroLine: <ThanksLine />,
};

const THEMES: Record<string, EventTheme> = { fire, embers, glow, christmas };

export const THEME_NAMES = Object.keys(THEMES);

/** The default when an event hasn't picked one. */
export const DEFAULT_THEME = "glow";

export function themeFor(name: string | undefined): EventTheme {
  return (name && THEMES[name]) || glow;
}
