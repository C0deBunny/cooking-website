// import lib
import { cn } from "@/lib/utils";
import { dietOf } from "@/lib/tags/schema";

// import components
import LuggageTag from "@/components/scrapbook/LuggageTag";
import { PenSquiggle } from "@/components/scrapbook/PenMarks";
import RecipeCardFace, { CARD_FRAME } from "@/components/shared/RecipeCardFace";

// import types
import type { CSSProperties } from "react";
import type { RecipeListItem } from "@/types/recipes";

/**
 * "Chique's hand": the five most visited recipes as a hand of recipe-box cards, fanned out like
 * playing cards — #1 on the left and on top of the stack. Pointing at a card lifts it out of the
 * hand and straightens it, and the cards on either side lean away. Plan and decisions:
 * docs/plans/home-popular-recipes/.
 *
 * All CSS, no client component: hover, focus, the neighbours' lean and the phone layout are
 * selectors, so there is nothing to hydrate.
 *
 * Things that are load-bearing and look like decoration:
 *
 * - **The `<li>` holds still; the element inside it moves.** The li carries the card's resting
 *   pose and is the hover target, and it never moves on hover — the inner element carries only the
 *   change. If the hovered element were the one that rose 4.5rem, the pointer would end up over the
 *   card behind it, that card would take the hover, and the two would flicker back and forth.
 * - **The lift is straight up the screen, not up the card.** The inner element's translate runs in
 *   the li's rotated frame, so the screen-up vector is rotated back by the card's tilt first.
 *   Without that, an outer card rises along a 22.5° slant.
 * - **Every transform is derived from `--hand-lift` and `--hand-lean`** (registered in globals.css,
 *   which says why they inherit), never transitioned itself — the same reason as `RecipeCard`'s
 *   `--card-lift`: a transform transition is a compositor snapshot, and a snapshot of a tilted card
 *   is soft for the whole animation. Nothing on or above the cards uses `scale()` or a `filter`,
 *   for the same reason at rest.
 * - **z-index is set on the state, not derived from the lift.** The lifted card jumps to the top at
 *   once; an interpolated z-index would flip halfway through the animation.
 * - **The link's `::after` grows down by the lift.** Otherwise the strip the card rose out of stays
 *   hovered (it is the li) but clicks nothing.
 * - **The fan exists only under the `fan` variant** (globals.css): wide enough, and on a device
 *   that can hover. Everywhere else — phones, narrow windows, touch tablets in landscape — the
 *   same list is a horizontal swipe row of whole cards, because a fan that cannot be pointed at
 *   hides most of four titles for good (decision 8).
 * - **The list always has exactly five entries**, repeating recipes when fewer are published
 *   (decision 16), so **keys are the slot index**: a recipe id can appear twice.
 */

/** Degrees between neighbouring cards, so 45° across five (decision 10). */
const FAN_STEP = 11.25;

/**
 * The hand-placed wobble by slot, never random: `Math.random` aborts the prerender and would differ
 * between server and client anyway. Rotation in degrees and a vertical nudge in px; the lift's
 * straightening clears both.
 */
const WOBBLE = [
  { deg: -1.2, y: 1 },
  { deg: 0.8, y: -1 },
  { deg: -0.5, y: 2 },
  { deg: 1.5, y: 0 },
  { deg: -0.9, y: -2 },
];

export default function ChiquesHand({ recipes }: { recipes: RecipeListItem[] }) {
  if (recipes.length === 0) return null;

  return (
    <section aria-labelledby="chiques-hand-heading" className="w-full text-foreground">
      {/* Copy beside the fan only from xl: the fan is ~57rem wide, which leaves the copy about
          300px of the 1232px container. Between 64rem and xl the copy stacks above it. */}
      <div className="mx-auto grid max-w-7xl gap-x-10 gap-y-6 px-6 pt-10 pb-16 fan:pt-0 xl:fan:grid-cols-[minmax(0,1fr)_auto] xl:fan:items-center">
        <div>
          <h2 id="chiques-hand-heading" className="w-fit font-hand text-3xl font-bold text-album-ink sm:text-4xl">
            Pick a card, any card
            <PenSquiggle className="-mt-1" />
          </h2>
          <p className="mt-3 max-w-[44ch] text-base leading-7 text-muted-foreground">The five most visited recipes this month, dealt straight from the recipe box.</p>

          <p className="relative mt-6 max-w-[22ch] -rotate-3 font-hand text-[19px] leading-snug text-album-pen">
            these go first when the family visits!
            {/* Curves right and down, so it points at the hand both beside the copy and below it. */}
            <svg aria-hidden viewBox="0 0 110 60" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="absolute top-1 -right-24 h-[58px] w-[104px]">
              <path d="M4 12 C 40 2, 70 10, 100 44" />
              <path d="M86 42 l14 3 -1 -14" />
            </svg>
          </p>

          <div className="mt-8">
            <LuggageTag href="/recipes" className="-rotate-2">
              Open the recipe box →
            </LuggageTag>
          </div>
        </div>

        {/* The swipe row by default: whole cards side by side, #1 first, the next one peeking in.
            -mx-6/px-6 runs it to the screen edges; the top and bottom padding are room for the index
            tab, the tilt and the shadow, which overflow-x would otherwise clip (it clips y too).
            In the fan, all five share one grid cell — so they share a height, and a card without
            a photo fills it with ruled lines — and the padding reserves the footprint the
            transforms take up without taking layout space: the rise above, the outer cards'
            drop below, and the spread either side of the 15rem cell. */}
        <ol className="-mx-6 flex min-w-0 snap-x snap-mandatory scroll-px-6 gap-6 overflow-x-auto px-6 pt-8 pb-10 [--hand-r:45rem] [--hand-rise:4.5rem] fan:mx-0 fan:grid fan:justify-center fan:overflow-visible fan:px-[21rem] fan:pt-24 fan:pb-28">
          {recipes.map((recipe, slot) => {
            const wobble = WOBBLE[slot % WOBBLE.length];
            const pose = {
              "--a": `${(slot - (recipes.length - 1) / 2) * FAN_STEP}deg`,
              "--wobble": `${wobble.deg}deg`,
              "--wobble-y": `${wobble.y}px`,
              "--z": recipes.length - slot,
            } as CSSProperties;

            return (
              // Slot index, not recipe.id: the list repeats recipes when fewer than five exist.
              <li
                key={slot}
                style={pose}
                className={cn(
                  "hand-card grid w-60 shrink-0 snap-start [--hand-tilt:calc(var(--a)+var(--wobble))]",
                  // Swipe row: a slight alternating tilt. Set through a variable rather than
                  // `even:rotate-1`, whose :nth-child would outrank the fan's rotate below.
                  "rotate-(--swipe-tilt) [--swipe-tilt:-1deg] even:[--swipe-tilt:1deg]",
                  // Fan, at rest: on a circle of radius --hand-r through the card centres.
                  "fan:[grid-area:1/1] fan:z-(--z) fan:[rotate:var(--hand-tilt)] fan:[translate:calc(var(--hand-r)*sin(var(--a)))_calc(var(--hand-r)*(1_-_cos(var(--a)))_+_var(--wobble-y))]",
                  // Fan, pointed at or focused. The lean of the others is in globals.css.
                  "fan:hover:z-10 fan:hover:[--hand-lift:1] fan:has-[a:focus-visible]:z-10 fan:has-[a:focus-visible]:[--hand-lift:1]",
                  "[transition-property:--hand-lift,--hand-lean] duration-400 ease-[cubic-bezier(0.2,0.7,0.3,1.25)] motion-reduce:transition-none"
                )}
              >
                <div
                  className={cn(
                    CARD_FRAME,
                    // A lifted card does not lean: --lean fades out as --hand-lift comes in. Then
                    // the screen-space move (--side across, --up vertical) is rotated back by the
                    // tilt into the li's frame, and the straightening undoes the tilt.
                    "fan:[--lean:calc(var(--hand-lean)*(1_-_var(--hand-lift)))] fan:[--side:calc(var(--lean)*9px)] fan:[--up:calc(var(--hand-lift)*-1*var(--hand-rise))]",
                    "fan:[rotate:calc(var(--lean)*2deg_-_var(--hand-tilt)*var(--hand-lift))]",
                    "fan:[translate:calc(var(--side)*cos(var(--hand-tilt))_+_var(--up)*sin(var(--hand-tilt)))_calc(var(--up)*cos(var(--hand-tilt))_-_var(--side)*sin(var(--hand-tilt)))]",
                    // CARD_FRAME's shadow, deepening with the lift.
                    "fan:[box-shadow:0_calc(8px_+_var(--hand-lift)*14px)_calc(10px_+_var(--hand-lift)*12px)_-2px_rgb(0_0_0/calc(0.16_+_var(--hand-lift)*0.06))]",
                    "fan:dark:[box-shadow:0_calc(10px_+_var(--hand-lift)*14px)_calc(12px_+_var(--hand-lift)*12px)_-2px_rgb(0_0_0/calc(0.45_+_var(--hand-lift)*0.08))]"
                  )}
                >
                  <RecipeCardFace
                    slug={recipe.slug}
                    title={recipe.title}
                    cover={recipe.recipe_images[0]?.storage_path ?? null}
                    prepMinutes={recipe.prep_minutes}
                    cookMinutes={recipe.cook_minutes}
                    servings={recipe.servings}
                    difficulty={recipe.difficulty}
                    diet={dietOf(recipe.tags)}
                    heading="h3"
                    sizes="15rem"
                    // The #1 card's photo is the page's LCP on a desktop screen (it peeks above the
                    // fold, and is larger than the hero's portrait there), and Next warns when the
                    // LCP loads lazily. Only the first: the rest stay lazy.
                    eager={slot === 0}
                    linkClassName="fan:after:bottom-[calc(-1*var(--hand-rise)*var(--hand-lift))]"
                  />

                  <RankCorner rank={slot + 1} />
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/**
 * The playing-card corner: a serif rank over a red ♥ pip, top right — the edge of the card the hand
 * leaves visible. Only the one corner: the rotated bottom-left copy a real card has was tried and
 * dropped by the owner. `aria-hidden` because the <ol> already carries the rank for screen readers.
 * On a patch of paper so it reads over the photo, and click-through because it paints above the
 * stretched link. U+FE0E keeps the heart a text glyph, not an emoji.
 */
function RankCorner({ rank }: { rank: number }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute top-[9px] right-[10px] rounded-[4px] bg-paper px-1 pt-[3px] pb-1 text-center font-serif text-2xl leading-[0.95] font-bold text-paper-accent"
    >
      {rank}
      <span className="block text-[13px] text-paper-red">{"♥︎"}</span>
    </span>
  );
}
