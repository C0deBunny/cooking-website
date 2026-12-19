// import lib
import { cn } from "@/lib/utils";
import { TORN_TOP_BOTTOM } from "./edges";

// import types
import type { ReactNode } from "react";

/**
 * A scrap of lined notebook paper, torn across the top and bottom, with a few handwritten lines
 * on it. The text sits on the ruled lines: 26px rules, 26px line-height, offset to match.
 *
 * The torn edge is a `clip-path`, which also clips the element's own shadow, so the shadow is a
 * sibling layer behind it in the same shape, blurred. The blur is a `filter` on that empty layer
 * only, never on an ancestor of the text, so the writing stays sharp even when the caller rotates
 * the scrap.
 */
export default function LinedScrap({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <div aria-hidden style={{ clipPath: TORN_TOP_BOTTOM }} className="absolute inset-0 translate-y-0.75 bg-album-shadow blur-[2px]" />
      <div
        style={{ clipPath: TORN_TOP_BOTTOM }}
        className="relative bg-album-scrap bg-[repeating-linear-gradient(transparent_0_25px,var(--album-scrap-rule)_25px_26px)] [background-position:0_9px] px-4 pt-2.5 pb-3 font-hand text-[15px] leading-[26px] text-paper-ink"
      >
        {children}
      </div>
    </div>
  );
}
