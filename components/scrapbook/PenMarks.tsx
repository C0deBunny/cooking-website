// import lib
import { cn } from "@/lib/utils";

/**
 * Pen marks drawn on the page: an arrow and an underline squiggle. Both stroke in `currentColor`,
 * so they take the colour of the handwriting beside them (`text-album-pen` for a note on the page).
 * Decoration: `aria-hidden` and click-through. The caller sizes and places them.
 *
 * ChiquesHand draws its own arrow inline, from before this kit existed. Same pen, same weight.
 */

/** A curved arrow, drawn left to right and bending down into its head at the bottom right. */
export function PenArrow({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 120 70" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className={cn("pointer-events-none", className)}>
      <path d="M6 12 C 40 2, 80 10, 104 52" />
      <path d="M89 47 L104 54 L107 37" />
    </svg>
  );
}

/** A wavy pen underline. Stretches to whatever width it is given. */
export function PenSquiggle({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 200 14"
      preserveAspectRatio="none"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      className={cn("pointer-events-none block h-3 w-full", className)}
    >
      <path d="M2 8 Q 12 2, 22 8 T 42 8 T 62 8 T 82 8 T 102 8 T 122 8 T 142 8 T 162 8 T 182 8 T 198 8" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
