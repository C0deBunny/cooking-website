// import lib
import { cn } from "@/lib/utils";

// import components
import RecipeCardFace, { CARD_FRAME } from "./RecipeCardFace";

// import types
import type { Diet } from "@/lib/tags/schema";
import type { RecipeDifficulty } from "@/types/recipes";

/**
 * A recipe in the grid: the recipe-box card face (`RecipeCardFace`, whose header carries the face's
 * own load-bearing notes) taped to the page with washi tape. The full design trail — the six
 * directions, the configurator, every option turned down — is docs/plans/recipe-box-cards/.
 *
 * This file is only how the grid holds the card. Things here that are load-bearing and look like
 * decoration:
 *
 * - **Focus lifts the card like a hover**, through `has-[a:focus-visible]` on the article, so
 *   keyboard users see the same target a mouse user does. The ring itself is the face's.
 * - **`hover:` only fires on devices that can hover** (Tailwind v4 wraps it in
 *   `@media (hover: hover)`), so a tap on a phone never leaves a card stuck lifted. Nothing is
 *   revealed on hover — it is motion only, so touch users lose nothing.
 * - **The tilt is set per position, not per recipe**: −0.8° / +0.7° / −0.3° repeating via
 *   `nth-child`, so the rhythm is stable however the list is filtered or reordered.
 * - **The hover animates `--card-lift`, never `rotate`/`translate`/`scale` directly.** Those
 *   three are derived from it. Transition them and the compositor animates a snapshot of the
 *   tilted card, blurring it for the whole 400ms; `--card-lift` (registered in globals.css) runs
 *   on the main thread and repaints sharp every frame. Same reason as the face's `box-shadow`,
 *   in motion.
 */

type RecipeCardProps = {
  slug: string;
  title: string;
  description: string | null;
  cover: string | null;
  prepMinutes: number | null;
  cookMinutes: number | null;
  servings: number | null;
  difficulty: RecipeDifficulty | null;
  /** The corner leaf — `dietOf(recipe.tags)`; the face explains why a card gets no other tag. */
  diet: Diet | null;
  /** First-row cards: their photo is above the fold and likely the LCP, so it must not lazy-load. */
  eager?: boolean;
};

export default function RecipeCard({ eager = false, ...recipe }: RecipeCardProps) {
  return (
    <article
      className={cn(
        CARD_FRAME,
        "min-w-0 [rotate:calc(var(--tilt)*(1-var(--card-lift)))] [translate:0_calc(var(--card-lift)*-3px)] [scale:calc(1+var(--card-lift)*0.012)] [transition-property:--card-lift,box-shadow] duration-400 ease-[cubic-bezier(0.2,0.7,0.3,1.25)] [--tilt:-0.8deg] nth-[3n+2]:[--tilt:0.7deg] nth-[3n]:[--tilt:-0.3deg] hover:z-10 hover:[--card-lift:1] hover:shadow-[0_14px_16px_-2px_rgb(0_0_0/0.2)] has-[a:focus-visible]:z-10 has-[a:focus-visible]:[--card-lift:1] motion-reduce:transition-none dark:hover:shadow-[0_16px_18px_-2px_rgb(0_0_0/0.5)]"
      )}
    >
      {/* Washi tape. Pure decoration, so hidden from assistive tech — and click-through, because it
          paints above the link's stretched ::after and would otherwise swallow taps under it. */}
      <span
        aria-hidden
        className="pointer-events-none absolute -top-3 left-1/2 z-10 h-[27px] w-[104px] -translate-x-1/2 -rotate-3 bg-primary/60 bg-[repeating-linear-gradient(45deg,rgb(255_255_255/0.22)_0_5px,transparent_5px_10px)] [clip-path:polygon(3%_0,97%_4%,100%_30%,96%_55%,100%_82%,97%_100%,2%_96%,0_70%,4%_45%,0_18%)]"
      />

      {/* sizes follows the /recipes grid (auto-fill, 280px minimum, inside max-w-7xl px-6): one
          column below 640px, two below 952, three below 1264, then four at a fixed 284px. Change
          the grid's minimum and these breakpoints move with it.
          pt-6 keeps the photo or title clear of the tape, which hangs 15px into the card. */}
      <RecipeCardFace {...recipe} heading="h2" sizes="(max-width: 640px) 100vw, (max-width: 952px) 50vw, (max-width: 1264px) 33vw, 284px" eager={eager} paperClassName="pt-6" />
    </article>
  );
}
