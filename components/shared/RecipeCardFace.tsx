// import lib
import { cn } from "@/lib/utils";
import { publicImageUrl } from "@/lib/supabase/storage";

// import components
import Image from "next/image";
import Link from "next/link";
import { Clock, Users } from "lucide-react";
import { DIFFICULTY_STYLES } from "./DifficultyBadge";
import DietIcon, { DIET_LABEL } from "./DietIcon";
import { formatMinutes } from "./RecipeArticle";

// import types
import type { Diet } from "@/lib/tags/schema";
import type { RecipeDifficulty } from "@/types/recipes";

/**
 * The recipe-box card's face: the printed, ruled form with its double frame, written on in blue
 * ballpoint, plus the difficulty index tab tucked behind it. The full design trail is
 * docs/plans/recipe-box-cards/. Two wrappers hold it: `RecipeCard` tapes it into the /recipes grid,
 * and the home page's `ChiquesHand` fans five of them out (docs/plans/home-popular-recipes/). The
 * face is shared so the two cannot drift; how each one is held, tilted and lifted belongs to the
 * wrapper.
 *
 * **It renders two siblings, not one element**, so it must sit inside an element carrying
 * `CARD_FRAME`. The index tab is `absolute -z-10`, which needs a `relative isolate` parent to be
 * tucked *behind the face* rather than behind the page; the paper is `flex-1`, which needs a flex
 * column to fill. Leave the frame off and the tab vanishes under the section background with
 * nothing to say why.
 *
 * Things that are load-bearing and look like decoration:
 *
 * - **One link, stretched.** The title's `<Link>` is the only link; its `::after` covers the face.
 *   Wrapping the whole card in an `<a>` instead would make screen readers announce the
 *   title, description, time and servings as one long link name. Focus is drawn with an
 *   ink-coloured ring *inside* the edge, from `has-[a:focus-visible]`. Not an `outline`: on the
 *   wrapper it is painted under the `relative` face and never shows; offset outside, it ran
 *   straight through the difficulty tab. It is the face's `::after` — last in paint order, so on
 *   top, and `pointer-events-none` so it does not steal the stretched link's clicks.
 *   `linkClassName` reaches that `::after`, so a wrapper that moves the face can grow it to cover
 *   where the face was.
 * - **No photo means no image block at all** — a pure written card with a bigger title. This
 *   replaced the slug-tinted letter tile (recipe-images decision 23). A wrapper that stretches the
 *   face to a shared height gets ruled lines in the extra space, not a short card.
 * - **The photo is the uploader's square, untouched** (recipe-images decision 13) and `alt=""`,
 *   because the title right below it is the accessible name.
 * - **The diet leaf is the only tag a card shows** (recipe-tags decisions 5 and 13), which is why the
 *   prop is a `Diet` and not the recipe's tags. It sits at the right end of the time/servings row,
 *   and it is lifted above the stretched link (`relative`) on purpose: under the link's `::after`
 *   its `title` tooltip never fires. The cost is an 18px spot that hovers the leaf instead of
 *   clicking through to the recipe. Its word is also in a `sr-only` span, because the icon is
 *   `aria-hidden` and a tooltip is not read reliably.
 * - **The shadow is `box-shadow`, never `drop-shadow`.** Any `filter` on a rotated card makes the
 *   browser paint it flat into a bitmap and then rotate the bitmap, which resamples it: text and
 *   photo go soft at rest and snap sharp on hover, when the rotation is 0. Measured: a filter
 *   roughly halves edge sharpness; `box-shadow` keeps it within 5% of an untilted card. Both
 *   wrappers rotate the card, so this holds for both.
 */

/** What the element around the face must carry; see the header for why each part is there. A
 *  wrapper may override the shadow on hover, but must not drop any of it. */
export const CARD_FRAME = "relative isolate flex flex-col rounded-[4px] shadow-[0_8px_10px_-2px_rgb(0_0_0/0.16)] dark:shadow-[0_10px_12px_-2px_rgb(0_0_0/0.45)]";

/** The 30px ruled lines the title and description sit on (`--paper-rules` in globals.css says why
 *  it is an image). Text line-heights below must match its 30px. */
const RULED = "bg-(image:--paper-rules)";

type RecipeCardFaceProps = {
  slug: string;
  title: string;
  /** Omit to leave it off: the hand shows title and facts only (home-popular-recipes decision 6). */
  description?: string | null;
  cover: string | null;
  prepMinutes: number | null;
  cookMinutes: number | null;
  servings: number | null;
  difficulty: RecipeDifficulty | null;
  /** `dietOf(recipe.tags)`: the corner leaf, or nothing. One per card — vegan wins (decision 13 of recipe-tags). */
  diet?: Diet | null;
  /** One level below the page's or section's own heading. */
  heading: "h2" | "h3";
  /** The rendered width of the card, which only the wrapper knows. */
  sizes: string;
  /** Above-the-fold cards: their photo is likely the LCP, so it must not lazy-load. */
  eager?: boolean;
  /** Merged onto the paper; the wrapper sets the top padding here when something overhangs it. */
  paperClassName?: string;
  /** Merged onto the title link, whose `::after` is the card's click target. */
  linkClassName?: string;
};

export default function RecipeCardFace({
  slug,
  title,
  description,
  cover,
  prepMinutes,
  cookMinutes,
  servings,
  difficulty,
  diet = null,
  heading: Heading,
  sizes,
  eager = false,
  paperClassName,
  linkClassName,
}: RecipeCardFaceProps) {
  // Same rule as the article's "Total": only when both halves are known, or the sum would lie.
  const total = prepMinutes !== null && cookMinutes !== null && prepMinutes + cookMinutes > 0 ? formatMinutes(prepMinutes + cookMinutes) : null;

  return (
    <>
      <div
        className={cn(
          "relative flex flex-1 flex-col rounded-[4px] bg-paper px-4 pt-4 pb-4 text-paper-muted before:pointer-events-none before:absolute before:inset-1.5 before:rounded-[4px] before:border-[3px] before:border-double before:border-paper-accent/70 after:pointer-events-none after:absolute after:inset-0.5 after:rounded-[4px] after:border-3 after:border-paper-ink after:opacity-0 has-[a:focus-visible]:after:opacity-100",
          paperClassName
        )}
      >
        {cover ? (
          <Image src={publicImageUrl(cover)} alt="" width={600} height={600} loading={eager ? "eager" : "lazy"} sizes={sizes} className="aspect-square w-full rounded-[2px] object-cover" />
        ) : null}

        <div className={cn("flex-1 px-1.5", RULED, cover ? "mt-2.5" : "mt-1.5 min-h-[210px]")}>
          {/* wrap-break-word: a Dutch compound ("Zuurkoolstamppotschotel") at this size is wider
              than a phone column and would otherwise push the whole grid off-screen. */}
          <Heading className={cn("font-hand font-bold wrap-break-word text-paper-ink", cover ? "text-xl leading-[30px]" : "text-[26px] leading-[30px]")}>
            <span aria-hidden className="mr-[7px] align-[3px] font-sans text-[10px] font-extrabold tracking-[0.2em] text-paper-accent uppercase">
              Recipe
            </span>
            <Link href={`/recipes/${slug}`} className={cn("focus-visible:outline-none after:absolute after:inset-0", linkClassName)}>
              {title}
            </Link>
          </Heading>
          {description ? <p className={cn("text-sm leading-[30px]", cover ? "line-clamp-2" : "line-clamp-4")}>{description}</p> : null}
        </div>

        {total || servings !== null || diet ? (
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
            {diet ? (
              <span title={DIET_LABEL[diet]} className="relative ml-auto inline-flex">
                <DietIcon diet={diet} className="size-[18px]" />
                <span className="sr-only">{DIET_LABEL[diet]}</span>
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* The index tab. After the face in the DOM so it is read last, behind it in paint (-z-10
          inside the frame's `isolate`) so it looks tucked under the card's top edge. Colours come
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
    </>
  );
}
