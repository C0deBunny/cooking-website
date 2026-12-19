// import lib
import { cn } from "@/lib/utils";

// import types
import type { ReactNode } from "react";

/**
 * Stickers: a round printed one with a few words on it, and die-cut shapes (heart, star). Both
 * have the white peel-off border real stickers have.
 *
 * **No `filter: drop-shadow()`, on purpose.** Stickers end up near the tilted recipe cards, and a
 * filter on or above a tilted card makes the browser rasterise and resample it — the soft-text
 * bug RecipeCardFace documents. The round sticker uses `box-shadow`; the shapes draw their shadow
 * into the SVG as a blurred copy of the outline, which blurs only that copy.
 *
 * Shapes are decoration (`aria-hidden`, click-through). The round sticker's words are real text,
 * so it is only click-through: put nothing on it that a reader would miss.
 */

const ROUND_TONES = {
  yellow: "bg-sticker-yellow text-album-print",
  red: "bg-sticker-red text-white",
} as const;

export function RoundSticker({ children, tone = "yellow", className }: { children: ReactNode; tone?: keyof typeof ROUND_TONES; className?: string }) {
  return (
    <span
      className={cn(
        "pointer-events-none grid size-[76px] shrink-0 place-content-center rounded-full border-4 border-white text-center font-hand text-lg leading-none font-bold shadow-[0_3px_6px_var(--album-shadow)] dark:border-white/85",
        ROUND_TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

const HEART = "M16 29 C 4 20, 0 13, 3 7 C 6 1, 13 1, 16 7 C 19 1, 26 1, 29 7 C 32 13, 28 20, 16 29Z";

/** A five-point star centred on (16, 16), as a path so it shares the heart's drawing code. */
const STAR = (() => {
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 ? 6.6 : 15;
    return `${(16 + Math.cos(angle) * radius).toFixed(1)} ${(16.5 + Math.sin(angle) * radius).toFixed(1)}`;
  });
  return `M${points.join(" L")}Z`;
})();

const SHAPES = { heart: HEART, star: STAR } as const;

const SHAPE_FILLS = {
  pink: "fill-sticker-pink",
  yellow: "fill-sticker-yellow",
  red: "fill-sticker-red",
} as const;

export function ShapeSticker({ shape, tone = "pink", className }: { shape: keyof typeof SHAPES; tone?: keyof typeof SHAPE_FILLS; className?: string }) {
  const d = SHAPES[shape];

  return (
    <svg aria-hidden viewBox="-6 -6 44 44" className={cn("pointer-events-none block h-auto", className)}>
      {/* The shadow: the outline, nudged down and blurred. Its blur is the only filter here. */}
      <path d={d} transform="translate(0 2.2)" className="fill-album-shadow" stroke="var(--album-shadow)" strokeWidth="6" strokeLinejoin="round" style={{ filter: "blur(1.4px)" }} />
      {/* The die-cut border is the stroke, painted under the fill so the colour keeps its shape. */}
      <path d={d} stroke="white" strokeWidth="5" strokeLinejoin="round" paintOrder="stroke" className={SHAPE_FILLS[tone]} />
      <path d="M8 9 C 9 6, 11 5, 13 6" stroke="white" strokeOpacity="0.55" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}
