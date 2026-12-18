// import lib
import { cn } from "@/lib/utils";
import { publicImageUrl } from "@/lib/supabase/storage";

// import components
import Image from "next/image";
import Link from "next/link";
import { Clock, Users } from "lucide-react";
import { DIFFICULTY_STYLES } from "./DifficultyBadge";
import { formatMinutes } from "./RecipeArticle";

// import types
import type { RecipeDifficulty } from "@/types/recipes";

/**
 * A recipe in the grid, drawn as a handwritten card from a recipe box: a printed, ruled form
 * with a double frame, taped to the page, written on in blue ballpoint. The full design trail — the six
 * directions, the configurator, every option turned down — is docs/plans/recipe-box-cards/.
 *
 * Things that are load-bearing and look like decoration:
 *
 * - **One link, stretched.** The title's `<Link>` is the only link; its `::after` covers the face.
 *   Wrapping the whole card in an `<a>` instead would make screen readers announce the
 *   title, description, time and servings as one long link name. Focus is drawn on the card with
 *   `has-[a:focus-visible]`, so keyboard users see the same target a mouse user does: it lifts
 *   like a hover, plus an ink-coloured ring drawn *inside* the edge. Not an `outline`: on the
 *   article it is painted under the `relative` face and never shows; offset outside, it ran
 *   straight through the difficulty tab. It is the face's `::after` — last in paint order, so on
 *   top, and `pointer-events-none` so it does not steal the stretched link's clicks.
 * - **No photo means no image block at all** — a pure written card with a bigger title. This
 *   replaced the slug-tinted letter tile (recipe-images decision 23). Grid rows stretch, so a
 *   text-only card shares its row's height and the ruled lines fill the space: the "ragged grid"
 *   that decision feared does not happen.
 * - **The photo is the uploader's square, untouched** (recipe-images decision 13) and `alt=""`,
 *   because the title right below it is the accessible name.
 * - **`hover:` only fires on devices that can hover** (Tailwind v4 wraps it in
 *   `@media (hover: hover)`), so a tap on a phone never leaves a card stuck lifted. Nothing is
 *   revealed on hover — it is motion only, so touch users lose nothing.
 * - **The tilt is set per position, not per recipe**: −0.8° / +0.7° / −0.3° repeating via
 *   `nth-child`, so the rhythm is stable however the list is filtered or reordered.
 * - **The shadow is `box-shadow`, never `drop-shadow`.** Any `filter` on a rotated card makes the
 *   browser paint it flat into a bitmap and then rotate the bitmap, which resamples it: text and
 *   photo go soft at rest and snap sharp on hover, when the rotation is 0. Measured: a filter
 *   roughly halves edge sharpness; `box-shadow` keeps it within 5% of an untilted card.
 * - **The hover animates `--card-lift`, never `rotate`/`translate`/`scale` directly.** Those
 *   three are derived from it. Transition them and the compositor animates a snapshot of the
 *   tilted card, blurring it for the whole 400ms; `--card-lift` (registered in globals.css) runs
 *   on the main thread and repaints sharp every frame. Same reason as the shadow, in motion.
 */

/** The 30px ruled lines the title and description sit on (`--paper-rules` in globals.css says why
 *  it is an image). Text line-heights below must match its 30px. */
const RULED = "bg-(image:--paper-rules)";

type RecipeCardProps = {
  slug: string;
  title: string;
  description: string | null;
  cover: string | null;
  prepMinutes: number | null;
  cookMinutes: number | null;
  servings: number | null;
  difficulty: RecipeDifficulty | null;
  /** First-row cards: their photo is above the fold and likely the LCP, so it must not lazy-load. */
  eager?: boolean;
};

export default function RecipeCard({ slug, title, description, cover, prepMinutes, cookMinutes, servings, difficulty, eager = false }: RecipeCardProps) {
  // Same rule as the article's "Total": only when both halves are known, or the sum would lie.
  const total = prepMinutes !== null && cookMinutes !== null && prepMinutes + cookMinutes > 0 ? formatMinutes(prepMinutes + cookMinutes) : null;

  return (
    <article className="relative isolate flex min-w-0 flex-col rounded-[4px] [rotate:calc(var(--tilt)*(1-var(--card-lift)))] [translate:0_calc(var(--card-lift)*-3px)] [scale:calc(1+var(--card-lift)*0.012)] shadow-[0_8px_10px_-2px_rgb(0_0_0/0.16)] [transition-property:--card-lift,box-shadow] duration-400 ease-[cubic-bezier(0.2,0.7,0.3,1.25)] [--tilt:-0.8deg] nth-[3n+2]:[--tilt:0.7deg] nth-[3n]:[--tilt:-0.3deg] hover:z-10 hover:[--card-lift:1] hover:shadow-[0_14px_16px_-2px_rgb(0_0_0/0.2)] has-[a:focus-visible]:z-10 has-[a:focus-visible]:[--card-lift:1] motion-reduce:transition-none dark:shadow-[0_10px_12px_-2px_rgb(0_0_0/0.45)] dark:hover:shadow-[0_16px_18px_-2px_rgb(0_0_0/0.5)]">
      {/* Washi tape. Pure decoration, so hidden from assistive tech — and click-through, because it
          paints above the link's stretched ::after and would otherwise swallow taps under it. */}
      <span
        aria-hidden
        className="pointer-events-none absolute -top-3 left-1/2 z-10 h-[27px] w-[104px] -translate-x-1/2 -rotate-3 bg-primary/60 bg-[repeating-linear-gradient(45deg,rgb(255_255_255/0.22)_0_5px,transparent_5px_10px)] [clip-path:polygon(3%_0,97%_4%,100%_30%,96%_55%,100%_82%,97%_100%,2%_96%,0_70%,4%_45%,0_18%)]"
      />

      {/* pt-6 keeps the photo or title clear of the tape, which hangs 15px into the card. */}
      <div className="relative flex flex-1 flex-col rounded-[4px] bg-paper px-4 pt-6 pb-4 text-paper-muted before:pointer-events-none before:absolute before:inset-1.5 before:rounded-[4px] before:border-[3px] before:border-double before:border-paper-accent/70 after:pointer-events-none after:absolute after:inset-0.5 after:rounded-[4px] after:border-3 after:border-paper-ink after:opacity-0 has-[a:focus-visible]:after:opacity-100">
        {/* sizes follows the /recipes grid (auto-fill, 280px minimum, inside max-w-7xl px-6): one
            column below 640px, two below 952, three below 1264, then four at a fixed 284px. Change
            the grid's minimum and these breakpoints move with it. */}
        {cover ? (
          <Image
            src={publicImageUrl(cover)}
            alt=""
            width={600}
            height={600}
            loading={eager ? "eager" : "lazy"}
            sizes="(max-width: 640px) 100vw, (max-width: 952px) 50vw, (max-width: 1264px) 33vw, 284px"
            className="aspect-square w-full rounded-[2px] object-cover"
          />
        ) : null}

        <div className={cn("flex-1 px-1.5", RULED, cover ? "mt-2.5" : "mt-1.5 min-h-[210px]")}>
          {/* wrap-break-word: a Dutch compound ("Zuurkoolstamppotschotel") at this size is wider
              than a phone column and would otherwise push the whole grid off-screen. */}
          <h2 className={cn("font-hand font-bold wrap-break-word text-paper-ink", cover ? "text-xl leading-[30px]" : "text-[26px] leading-[30px]")}>
            <span aria-hidden className="mr-[7px] align-[3px] font-sans text-[10px] font-extrabold tracking-[0.2em] text-paper-accent uppercase">
              Recipe
            </span>
            <Link href={`/recipes/${slug}`} className="focus-visible:outline-none after:absolute after:inset-0">
              {title}
            </Link>
          </h2>
          {description ? <p className={cn("text-sm leading-[30px]", cover ? "line-clamp-2" : "line-clamp-4")}>{description}</p> : null}
        </div>

        {total || servings !== null ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 px-1.5 text-[13px]">
            {total ? (
              <span className="inline-flex items-center gap-1.5">
                <Clock aria-hidden className="size-[15px]" />
                <span className="sr-only">Total time: </span>
                {total}
              </span>
            ) : null}
            {servings !== null ? (
              <span className="inline-flex items-center gap-1.5">
                <Users aria-hidden className="size-[15px]" />
                <span className="sr-only">Serves </span>
                {servings}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* The index tab. After the face in the DOM so it is read last, behind it in paint (-z-10
          inside the card's `isolate`) so it looks tucked under the card's top edge. Colours come
          from DifficultyBadge, still the one place difficulty colour is decided. */}
      {difficulty ? (
        <span
          className={cn(
            "absolute -top-[22px] right-[18px] -z-10 h-[26px] rounded-t-lg border border-b-0 px-3 text-[10.5px] leading-[24px] font-extrabold tracking-[0.14em] uppercase",
            DIFFICULTY_STYLES[difficulty],
            // The map's own border is /30, tuned for a pill on a card. A tab standing on the bare
            // page needs a firmer edge, so it is the same difficulty colour (currentColor) at 60%.
            "border-current/60"
          )}
        >
          <span className="sr-only">Difficulty: </span>
          {difficulty}
        </span>
      ) : null}
    </article>
  );
}
