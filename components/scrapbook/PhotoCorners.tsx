// import lib
import { cn } from "@/lib/utils";

/**
 * Four black paper photo corners, the kind an album photo is slipped into. Lay it over the photo's
 * frame (a `relative` parent); it overhangs by 4px so the corners sit on the frame's edge, not
 * inside the picture. Decoration: `aria-hidden` and click-through.
 */
export default function PhotoCorners({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute -inset-1 z-10 block",
        "[background:linear-gradient(135deg,var(--album-corner)_0_50%,transparent_50%)_top_left/22px_22px_no-repeat,linear-gradient(225deg,var(--album-corner)_0_50%,transparent_50%)_top_right/22px_22px_no-repeat,linear-gradient(45deg,var(--album-corner)_0_50%,transparent_50%)_bottom_left/22px_22px_no-repeat,linear-gradient(-45deg,var(--album-corner)_0_50%,transparent_50%)_bottom_right/22px_22px_no-repeat]",
        className
      )}
    />
  );
}
