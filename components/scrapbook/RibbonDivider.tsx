// import lib
import { cn } from "@/lib/utils";

/**
 * A satin ribbon run across the full width of the page, tied in a bow at the middle. Divides two
 * sections the way a ribbon is glued across an album page. Decoration: `aria-hidden`, and the bow
 * overhangs the section above, so it is click-through as well.
 *
 * The sheen is a vertical gradient (dark edges, a light band down the middle); the bow is SVG in
 * the same three ribbon tokens, with its shadow drawn in as a blurred copy rather than a `filter`
 * on the element.
 */
export default function RibbonDivider({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none relative z-10 h-[18px] w-full bg-[linear-gradient(var(--album-ribbon-dark),var(--album-ribbon)_38%,var(--album-ribbon-light)_50%,var(--album-ribbon)_62%,var(--album-ribbon-dark))] shadow-[0_2px_3px_var(--album-shadow)]",
        className
      )}
    >
      <Bow className="absolute -top-7 left-1/2 w-[100px] -translate-x-1/2" />
    </div>
  );
}

export function Bow({ className }: { className?: string }) {
  const loops = "M50 30 C 32 4, 4 8, 8 28 C 12 48, 36 42, 50 30Z M50 30 C 68 4, 96 8, 92 28 C 88 48, 64 42, 50 30Z";
  const tails = "M46 31 L30 72 L38 66 L43 75 L52 34Z M54 31 L70 72 L62 66 L57 75 L48 34Z";

  return (
    <svg aria-hidden viewBox="0 0 100 80" className={cn("pointer-events-none block h-auto", className)}>
      <path d={`${loops} ${tails}`} transform="translate(0 3)" className="fill-album-shadow" style={{ filter: "blur(2px)" }} />
      <path d={tails} className="fill-album-ribbon-dark" />
      <path d={loops} className="fill-album-ribbon" />
      <path d="M50 30 C 36 16, 18 14, 16 26 M50 30 C 64 16, 82 14, 84 26" fill="none" strokeWidth="2.5" className="stroke-album-ribbon-light" opacity="0.7" />
      <ellipse cx="50" cy="31" rx="7" ry="8" className="fill-album-ribbon-dark" />
    </svg>
  );
}
