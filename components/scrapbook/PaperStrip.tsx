// import lib
import { cn } from "@/lib/utils";

// import types
import type { ReactNode } from "react";

/**
 * A strip of paper with printed type on it, cut out and stuck on, as if clipped from a magazine.
 * The home hero's headline is two of these. A `span` so it can sit inside a heading: the heading
 * stays one heading, and the strips are only how its lines look. `block w-fit` makes each strip
 * hug its own line.
 *
 * Rotate it through `className` (a degree or two). Its shadow is `box-shadow`, not a `filter`, so
 * the rotated text stays sharp.
 */
export default function PaperStrip({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("block w-fit bg-paper px-3.5 pt-1.5 pb-2 font-strip font-bold text-album-print shadow-[0_4px_6px_-2px_var(--album-shadow)]", className)}>{children}</span>;
}
