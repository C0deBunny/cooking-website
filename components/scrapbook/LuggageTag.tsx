// import lib
import { cn } from "@/lib/utils";
import { TAG_SHAPE } from "./edges";

// import components
import Link from "next/link";

// import types
import type { ReactNode } from "react";

/**
 * A luggage tag that is a link: the album's call to action. Pointed at the left, with a punched
 * hole there that shows the page through it.
 *
 * The one scrapbook piece that is **not** decoration, so the rules flip:
 *
 * - **The focus ring is drawn inside the shape.** The tag is a `clip-path`, which clips an
 *   `outline` and an outer `box-shadow` alike, so the ring is an inset box-shadow in the pen
 *   colour. Don't swap it for `focus-visible:outline-*`: it would be cut away and keyboard users
 *   would see nothing.
 * - **The shadow is a sibling layer** in the same shape, blurred, for the same clipping reason.
 *   The blur is on that empty layer only, never on the link, so its text stays sharp.
 * - **The hole is painted `--album-page`**, not cut, so it only looks punched when the tag sits
 *   on the kraft page. Put it on another surface and the hole needs that surface's colour.
 */
export default function LuggageTag({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <span className={cn("relative inline-block", className)}>
      <span aria-hidden style={{ clipPath: TAG_SHAPE }} className="absolute inset-0 translate-y-0.75 bg-album-shadow blur-[2px]" />
      <Link
        href={href}
        style={{ clipPath: TAG_SHAPE }}
        className="relative block bg-album-tag bg-[radial-gradient(circle_at_15px_50%,var(--album-page)_0_4px,var(--album-kraft)_4.5px_6.5px,transparent_7px)] py-2.5 pr-5 pl-8 font-hand text-base font-bold text-album-print underline-offset-4 hover:underline focus-visible:shadow-[inset_0_0_0_3px_var(--album-pen)] focus-visible:outline-none"
      >
        {children}
      </Link>
    </span>
  );
}
