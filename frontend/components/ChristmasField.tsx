import type { CSSProperties } from "react";

/**
 * Christmas for a light hero: a pine garland swagged across the top with
 * twinkling lights, velvet ribbons hanging off it with jingle bells, baubles
 * on gold threads, snow, and a satin ribbon curling in from each lower corner.
 * Fills its container; give it the whole hero. Paint a light ground behind it.
 *
 * Composed from small pieces placed by percentage rather than one big SVG,
 * because a single wide drawing cropped to a phone loses everything at its
 * edges, the ribbons and bells first.
 *
 * All motion is CSS on transform and opacity (keyframes in globals.css), so it
 * stays smooth while the page loads. With reduced motion: a still picture,
 * without the snow.
 */

// The garland: two dips, meeting at the top centre, where the chapter's logo
// hangs as the centre ornament (EventTemplate draws that). Drawn 1000 wide,
// stretched to the hero's width, never taller.
const SWAG = "M0 10 Q250 110 500 30 Q750 110 1000 10";
const SWAG_HEIGHT = 120;

/** The garland's height in px at `pct` across, so things can hang off it. */
function swagY(pct: number): number {
  const right = pct > 50;
  const t = right ? (pct - 50) / 50 : pct / 50;
  const [a, b] = right ? [30, 10] : [10, 30];
  return (1 - t) ** 2 * a + 2 * t * (1 - t) * 110 + t ** 2 * b;
}

const LIGHTS = [
  { at: 9, color: "#F2C14E", dur: 1.8 },
  { at: 19, color: "#D8435C", dur: 2.2 },
  { at: 29, color: "#F2C14E", dur: 1.5 },
  { at: 40, color: "#3E9A6E", dur: 2.0 },
  { at: 60, color: "#D8435C", dur: 1.7 },
  { at: 71, color: "#F2C14E", dur: 2.4 },
  { at: 81, color: "#3E9A6E", dur: 1.9 },
  { at: 91, color: "#D8435C", dur: 1.6 },
];

const BAUBLES = [
  { at: 22, thread: 110, r: 24, fill: "url(#xmas-orn-red)", dur: 4.2 },
  { at: 33, thread: 50, r: 18, fill: "url(#xmas-orn-green)", dur: 5.0 },
  { at: 67, thread: 80, r: 18, fill: "url(#xmas-orn-green)", dur: 4.6 },
  { at: 78, thread: 140, r: 24, fill: "url(#xmas-orn-red)", dur: 3.9 },
];

const FLAKES = [
  { at: 12, dur: 13, delay: -7, drift: 24, size: 12 },
  { at: 24, dur: 15, delay: -2, drift: -18, size: 10 },
  { at: 34, dur: 14, delay: -3, drift: 22, size: 14 },
  { at: 43, dur: 17, delay: -9, drift: -20, size: 10 },
  { at: 52, dur: 12, delay: -6, drift: 26, size: 12 },
  { at: 58, dur: 16, delay: -12, drift: -16, size: 9 },
  { at: 66, dur: 16, delay: -1, drift: -22, size: 12 },
  { at: 74, dur: 15, delay: -11, drift: 18, size: 14 },
  { at: 83, dur: 18, delay: -5, drift: -24, size: 10 },
  { at: 90, dur: 14, delay: -8, drift: 20, size: 12 },
];

function Defs() {
  return (
    <svg width="0" height="0" className="absolute">
      <defs>
        <linearGradient id="xmas-velvet" x1="0" x2="1">
          <stop offset="0" stopColor="#7E1830" />
          <stop offset="0.12" stopColor="#C8922A" />
          <stop offset="0.2" stopColor="#A3203A" />
          <stop offset="0.5" stopColor="#C9324C" />
          <stop offset="0.8" stopColor="#A3203A" />
          <stop offset="0.88" stopColor="#C8922A" />
          <stop offset="1" stopColor="#7E1830" />
        </linearGradient>
        <linearGradient id="xmas-velvet-h" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#7E1830" />
          <stop offset="0.14" stopColor="#C8922A" />
          <stop offset="0.24" stopColor="#A3203A" />
          <stop offset="0.5" stopColor="#C9324C" />
          <stop offset="0.76" stopColor="#A3203A" />
          <stop offset="0.86" stopColor="#C8922A" />
          <stop offset="1" stopColor="#7E1830" />
        </linearGradient>
        <radialGradient id="xmas-bell" cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="#FFF1C9" />
          <stop offset="0.45" stopColor="#E2AE45" />
          <stop offset="1" stopColor="#9C6A14" />
        </radialGradient>
        <radialGradient id="xmas-orn-red" cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#F28A9A" />
          <stop offset="0.5" stopColor="#B3243F" />
          <stop offset="1" stopColor="#5E0F20" />
        </radialGradient>
        <radialGradient id="xmas-orn-green" cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#7FC29A" />
          <stop offset="0.5" stopColor="#1F5C42" />
          <stop offset="1" stopColor="#0E2E21" />
        </radialGradient>
      </defs>
    </svg>
  );
}

/** A red bow, centred on its knot. Shared with the logo ornament. */
export function Bow({ y = 0 }: { y?: number }) {
  return (
    <g transform={`translate(0 ${y})`}>
      <path d="M0 0c-28-24-50-9-41 7 7 11 28 4 41-7zM0 0c28-24 50-9 41 7-7 11-28 4-41-7z" fill="#B3243F" />
      <path d="M0 0l-17 36M0 0l17 36" stroke="#B3243F" strokeWidth="10" strokeLinecap="round" />
      <circle r="8" fill="#7E1830" />
    </g>
  );
}

/** A velvet ribbon hanging off the garland, a bow on it and a bell at its end. */
function Ribbon({
  length,
  bowAt,
  sway,
  ring,
  className,
}: {
  length: number;
  bowAt: number;
  sway: number;
  ring: number;
  className: string;
}) {
  const height = length + 72;
  return (
    <div
      className={`xmas-sway absolute top-0 -translate-x-1/2 ${className}`}
      style={{ animationDuration: `${sway}s` }}
    >
      <svg viewBox={`-45 -10 90 ${height}`} className="h-full w-auto" style={{ aspectRatio: `90 / ${height}` }}>
        <rect x="-12" y="-10" width="24" height={length + 10} fill="url(#xmas-velvet)" />
        <Bow y={bowAt} />
        <g transform={`translate(0 ${length})`}>
          <Bell ring={ring} />
        </g>
      </svg>
    </div>
  );
}

/** Not on phones: hanging that low, they'd sit on the title. */
function Bauble({ at, thread, r, fill, dur }: (typeof BAUBLES)[number]) {
  const height = thread + 12 + r * 2;
  return (
    <div
      className="xmas-sway absolute hidden -translate-x-1/2 sm:block"
      style={{ left: `${at}%`, top: swagY(at) - 4, animationDuration: `${dur}s` }}
    >
      <svg width={r * 2 + 4} height={height} viewBox={`${-r - 2} 0 ${r * 2 + 4} ${height}`}>
        <line y2={thread} stroke="#C8922A" strokeWidth="1.5" />
        <rect x="-6" y={thread - 2} width="12" height="10" rx="2" fill="#C8922A" />
        <circle cy={thread + 8 + r} r={r} fill={fill} />
        <ellipse cx={-r * 0.35} cy={thread + 8 + r * 0.6} rx={r * 0.28} ry={r * 0.18} fill="#fff" opacity="0.55" />
      </svg>
    </div>
  );
}

/** Falling snow. Pale blue-grey on a light ground; pass cream for a dark one. */
function Snow({ color = "#AFBCCB" }: { color?: string }) {
  return FLAKES.map((flake) => (
    <svg
      key={flake.at}
      viewBox="-8 -8 16 16"
      className="xmas-fall absolute top-0"
      style={
        {
          left: `${flake.at}%`,
          width: flake.size,
          height: flake.size,
          animationDuration: `${flake.dur}s`,
          animationDelay: `${flake.delay}s`,
          "--drift": `${flake.drift}px`,
        } as CSSProperties
      }
    >
      <path d="M0-7V7M-6-3.5L6 3.5M-6 3.5L6-3.5" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ));
}

function Bell({ ring }: { ring: number }) {
  return (
    <g className="xmas-ring" style={{ animationDuration: `${ring}s` }}>
      <circle cy="-2" r="5" fill="none" stroke="#B47F1E" strokeWidth="3" />
      <path d="M0 0c-15 0-23 13-23 30l-5 14h56l-5-14c0-17-8-30-23-30z" fill="url(#xmas-bell)" />
      <rect x="-30" y="42" width="60" height="5" rx="2.5" fill="#B47F1E" />
      <circle cy="53" r="6" fill="#9C6A14" />
    </g>
  );
}

/**
 * Snow over a dark page, for the season (lib/season.ts). Covers its container;
 * give it `fixed inset-0` to snow over a page as it scrolls.
 */
export function ChristmasSnow({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`pointer-events-none z-0 overflow-hidden ${className}`}>
      <Snow color="#FBF3E7" />
    </div>
  );
}

// Retired: the homepage hero now wears the white ChristmasField scene in
// season, so this velvet band for a dark hero has no page. Kept for reference.
// /**
//  * The season's touch for a dark page (the homepage hero): a velvet ribbon tied
//  * across it in a bow with two bells, and snow. Fills its container.
//  */
// export function ChristmasRibbon({ className = "" }: { className?: string }) {
//   return (
//     <div aria-hidden className={`pointer-events-none overflow-hidden ${className}`}>
//       <Defs />
//       <Snow color="#FBF3E7" />
//       <div className="absolute inset-x-0 top-[calc(max(1rem,env(safe-area-inset-top))+62px)] h-3.5 bg-[linear-gradient(180deg,#7E1830,#C8922A_14%,#A3203A_24%,#C9324C_50%,#A3203A_76%,#C8922A_86%,#7E1830)] sm:top-[86px] sm:h-[18px]" />
//       <svg viewBox="-60 -30 120 130" className="absolute top-[calc(max(1rem,env(safe-area-inset-top))+38px)] right-[8%] w-20 sm:top-[60px] sm:w-24">
//         <Bow />
//         <g transform="translate(-17 36) scale(0.55)">
//           <Bell ring={1.6} />
//         </g>
//         <g transform="translate(17 36) scale(0.55)">
//           <Bell ring={1.9} />
//         </g>
//       </svg>
//     </div>
//   );
// }

function Holly() {
  return (
    <svg
      viewBox="-32 -12 64 34"
      className="absolute w-16 -translate-x-1/2 -translate-y-1/2"
      style={{ left: "50%", top: swagY(50) + 4 }}
    >
      <path d="M0 0c-10-4-22-2-30 6 6 1 8 5 6 9 5-2 10 0 12 4 2-6 8-10 12-19z" fill="#1F5C42" />
      <path d="M0 0c10-4 22-2 30 6-6 1-8 5-6 9-5-2-10 0-12 4-2-6-8-10-12-19z" fill="#2B7352" />
      <circle cx="-4" cy="2" r="5" fill="#C9324C" />
      <circle cx="5" cy="3" r="5" fill="#B3243F" />
      <circle cx="0" cy="-5" r="5" fill="#D8435C" />
    </svg>
  );
}

/**
 * `compact` for a page with content out to its edges (the homepage): no
 * baubles, and the ribbons only on screens wide enough to keep them clear.
 */
export function ChristmasField({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  return (
    <div aria-hidden className={`pointer-events-none overflow-hidden ${className}`}>
      <Defs />

      <Ribbon
        length={330}
        bowAt={62}
        sway={7}
        ring={1.7}
        className={`left-[6%] h-[190px] sm:left-[7%] sm:h-[330px] lg:h-[400px] ${compact ? "max-lg:hidden" : ""}`}
      />
      <Ribbon
        length={380}
        bowAt={40}
        sway={7.5}
        ring={1.8}
        className={`left-[94%] h-[215px] sm:left-[93%] sm:h-[370px] lg:h-[450px] ${compact ? "max-lg:hidden" : ""}`}
      />
      {!compact && BAUBLES.map((bauble) => <Bauble key={bauble.at} {...bauble} />)}

      {/* Drawn after the ribbons and baubles so their tops tuck under it. */}
      <svg
        viewBox={`0 0 1000 ${SWAG_HEIGHT}`}
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-0 w-full"
        style={{ height: SWAG_HEIGHT }}
      >
        <path d={SWAG} fill="none" stroke="#173F2E" strokeWidth="28" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <path d={SWAG} fill="none" stroke="#1F5C42" strokeWidth="20" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <path
          d={SWAG}
          fill="none"
          stroke="#2B7352"
          strokeWidth="12"
          strokeDasharray="3 8"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {LIGHTS.map((light) => (
        <span
          key={light.at}
          className="xmas-twinkle absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            left: `${light.at}%`,
            top: swagY(light.at) + 6,
            background: light.color,
            boxShadow: `0 0 10px 2px ${light.color}99`,
            animationDuration: `${light.dur}s`,
          }}
        />
      ))}
      <Holly />

      <Snow />

      <svg viewBox="0 0 480 140" className="absolute bottom-0 left-0 w-[46%] max-w-[480px]">
        <path
          className="xmas-draw"
          d="M-20 100C120 20 180 160 300 90S420 0 470 120"
          fill="none"
          stroke="#B3243F"
          strokeWidth="7"
          strokeLinecap="round"
          pathLength="1"
        />
      </svg>
      <svg viewBox="0 0 480 140" className="absolute right-0 bottom-0 w-[46%] max-w-[480px] -scale-x-100">
        <path
          className="xmas-draw"
          d="M-20 70C120 20 160 160 280 120S400 30 470 135"
          fill="none"
          stroke="#1F5C42"
          strokeWidth="5"
          strokeLinecap="round"
          pathLength="1"
          style={{ animationDelay: "0.4s" }}
        />
      </svg>
    </div>
  );
}
