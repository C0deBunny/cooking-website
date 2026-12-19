// import lib
import { cn } from "@/lib/utils";
import { WASHI_ENDS } from "./edges";

/**
 * A strip of washi tape: patterned, see-through, zigzag ends. Decoration, so `aria-hidden` and
 * click-through — it usually sits over something that may be a link. Absolutely positioned: the
 * caller places and rotates it through `className`, inside a `relative` parent.
 *
 * `RecipeCard`'s tape is not this component: it is tinted with the brand colour and has been
 * there since recipe-box-cards decision 5. These are the album's other tapes.
 */

const PATTERNS = {
  pink: "bg-[repeating-linear-gradient(45deg,var(--tape-pink)_0_6px,var(--tape-pink-light)_6px_12px)]",
  mint: "bg-tape-mint bg-[radial-gradient(circle,oklch(1_0_0/0.85)_2px,transparent_2.5px)] [background-size:10px_10px]",
  yellow: "bg-[repeating-linear-gradient(90deg,var(--tape-yellow)_0_8px,var(--tape-yellow-light)_8px_16px)]",
} as const;

export type WashiPattern = keyof typeof PATTERNS;

export default function Washi({ pattern = "pink", className }: { pattern?: WashiPattern; className?: string }) {
  return <span aria-hidden style={{ clipPath: WASHI_ENDS }} className={cn("pointer-events-none absolute z-10 block h-6 w-28 opacity-90", PATTERNS[pattern], className)} />;
}
