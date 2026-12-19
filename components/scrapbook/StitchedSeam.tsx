// import lib
import { cn } from "@/lib/utils";

/**
 * A row of running stitches across the page, the way two sections of a handmade album are sewn
 * together, in thread matched to the paper: a darker kraft at 70%, tone-on-tone. It replaced a
 * satin ribbon, the only glossy, three-dimensional thing on a flat paper page; red stitches were
 * tried next and were too loud (refinements 03, then option C of assets/06-divider-muted.html).
 * Keep it quiet: it marks a change of section, it is not a feature. Divides without taking room:
 * it is one line, and the sections either side keep their own padding.
 *
 * The stroke has `vector-effect: non-scaling-stroke` because the SVG stretches to the page width
 * (`preserveAspectRatio="none"`): without it the stitches and gaps would stretch with it and turn
 * into long dashes on a wide screen. The faint wave keeps it from reading as a ruled line.
 */
export default function StitchedSeam({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none mx-auto w-full max-w-7xl px-6", className)}>
      <svg viewBox="0 0 600 14" preserveAspectRatio="none" className="block h-3.5 w-full">
        <path d="M0 7 Q 150 4 300 7 T 600 6" fill="none" strokeWidth="2" strokeDasharray="10 7" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="stroke-album-kraft opacity-70" />
      </svg>
    </div>
  );
}
