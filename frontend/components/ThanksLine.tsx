"use client";

import { useEffect, useState } from "react";

const THANKS = ["family.", "friends.", "another year.", "grace that carried us.","small joys.", "new beginnings.", "all we’ve overcome."];

/**
 * "We give thanks for …", cycling through what the season is thankful for.
 * The changing word sits on its own line so a long one never re-wraps the
 * line above it. Screen readers get the whole list once instead of a word
 * that changes under them.
 */
export function ThanksLine() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => i + 1), 2600);
    return () => clearInterval(timer);
  }, []);

  return (
    <p className="text-[clamp(20px,3.4vw,32px)] leading-tight text-[#1C1814]">
      <span className="sr-only">We give thanks for {THANKS.join(", ")}</span>
      <span aria-hidden className="block font-medium">
        We give thanks for
      </span>
      <span
        aria-hidden
        key={index}
        className="thanks-word block font-[family-name:var(--font-instrument)] text-[1.25em] text-[#A3203A] italic"
      >
        {THANKS[index % THANKS.length]}
      </span>
    </p>
  );
}
