// import lib
import { cn } from "@/lib/utils";

// import components
import PhotoCorners from "./PhotoCorners";
import Washi, { type WashiPattern } from "./Washi";

// import types
import type { ReactNode } from "react";

/**
 * A polaroid: the photo in a frame with a deep bottom edge, captioned in pen. The caller passes the
 * image (usually a `next/image` with `fill` inside a sized box) and sets size, position and
 * rotation through `className`.
 *
 * Held down by a strip of tape across the top edge, or by photo corners, or neither. The shadow is
 * `box-shadow`, never a `filter`: a polaroid is rotated, and a filter on a rotated element paints
 * it flat and resamples it, so the caption goes soft (RecipeCardFace explains it at length).
 *
 * The caption is real text: it names who or what is in the photo, which the image's `alt` may
 * leave to it.
 */
export default function Polaroid({ children, caption, tape, corners = false, className }: { children: ReactNode; caption?: ReactNode; tape?: WashiPattern; corners?: boolean; className?: string }) {
  return (
    <figure className={cn("relative m-0 bg-album-photo p-2.5 pb-0 shadow-[0_12px_20px_-8px_var(--album-shadow),0_1px_2px_var(--album-shadow-soft)]", caption ? "" : "pb-2.5", className)}>
      <div className="relative overflow-hidden">{children}</div>
      {caption ? <figcaption className="px-1 py-2 text-center font-hand text-[15px] leading-6 text-paper-ink">{caption}</figcaption> : null}
      {corners ? <PhotoCorners /> : null}
      {tape ? <Washi pattern={tape} className="-top-3 left-1/2 -translate-x-1/2 -rotate-2" /> : null}
    </figure>
  );
}
