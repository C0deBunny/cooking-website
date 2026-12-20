// import lib
import { cn } from "@/lib/utils";
import { publicImageUrl } from "@/lib/supabase/storage";
import { compareTags, dietOf, isDietSlug } from "@/lib/tags/schema";

// import components
import Image from "next/image";
import Link from "next/link";
import DifficultyBadge from "@/components/shared/DifficultyBadge";
import { DietBadge } from "@/components/shared/DietIcon";
import { ArrowUp, ChefHat, Clock, Flame, List, Timer, Users } from "lucide-react";

// import types
import type { LucideIcon } from "lucide-react";
import type { RecipeView, RecipeWithChildren } from "@/types/recipes";

/**
 * Renders one recipe. Lives in shared/ rather than under a route because three things use it: the
 * public /recipes/[slug], the owner-only /admin/preview/[slug], and the wizard's Review & Publish
 * panel. The first two differ only in which query feeds them; the third has no query at all, which
 * is why the prop is RecipeView rather than a row — see types/recipes.ts.
 *
 * The fourth caller it used to have is gone: the wizard's live rail renders
 * app/admin/_components/recipe-wizard/RecipeArticleCompact, which is this file as it looked before
 * the overhaul. That is deliberate and it is not drift — the design below assumes a full reading
 * column and would collapse in a ~300px rail (decisions 1 and 20 of
 * docs/plans/recipe-detail-overhaul/). What the two renderers may not do is disagree about what a
 * recipe *contains*; that warning lives on RecipeView, where a new field gets added.
 *
 * Photos are rendered here rather than only in the wizard because Review & Publish previews with
 * this component. Leaving them out would mean a preview that omits the photos just uploaded, which
 * is a preview that lies about what is being published (decision 12 of the recipe-images plan).
 *
 * Every stored photo is already a square, cropped by the person who uploaded it, so nothing here
 * crops anything: the file *is* the final framing. That is why there is no aspect handling below,
 * no full-bleed hero and no "this photo will be cropped" warning anywhere (decision 10).
 *
 * ⚠ This component may never gain a server-only import, and the reason survived the overhaul. It
 * is a server component on two routes *and* is compiled into the wizard's client bundle through
 * ReviewPanel, which is `"use client"`. `next/headers`, `cookies()` and any Supabase server client
 * are therefore off-limits here — nothing warns, and the failure arrives as a build error pointing
 * at RecipeWizard rather than at the import that caused it. The same rule rules out `useState`,
 * which is why ticking the ingredient list was split into its own change: the live count sits in
 * the card header, so it would drag the whole card — and #ingredients-heading with it — across the
 * boundary. This file adds no client code at all.
 *
 * The whole import list, so an addition is something you can check against this paragraph:
 * `next/image`, `next/link`, `cn`, `publicImageUrl`, three helpers from `lib/tags/schema` (zod and
 * `slugify`, both client-safe), DifficultyBadge, DietBadge, seven `lucide-react` icons, and types.
 * `publicImageUrl` is the one that could break the rule from outside this file — it is string
 * concatenation over a `NEXT_PUBLIC_*` env var precisely so it needs no client, and
 * `lib/supabase/storage.ts` records in its own header that `getPublicUrl()` off a Supabase client
 * was turned down to keep that file client-free. "Simplifying" it back to that call, or parking a
 * `cookies()`-reading helper beside it in the same file, pulls a server-only dependency in through
 * an import that mentions neither.
 */

/**
 * Row shape in, view shape out. Two callers, both server pages reading through Supabase.
 *
 * Lives here rather than in lib/recipes/ because a domain folder is exactly three files
 * (queries · actions · schema) and this is none of them, and because keeping it beside the
 * component means the day RecipeView gains a field, the thing that has to fill it is on screen.
 * It stayed with this file rather than moving with the compact article because the two route pages
 * import it from here, and the wizard uses `toPreview` from draft.ts instead — so nothing straddles
 * the two renderers.
 */
export function toRecipeView(recipe: RecipeWithChildren): RecipeView {
  return {
    title: recipe.title,
    description: recipe.description,
    difficulty: recipe.difficulty,
    prep_minutes: recipe.prep_minutes,
    cook_minutes: recipe.cook_minutes,
    servings: recipe.servings,

    // The rows carry sort_order and is_primary; the article is told about neither. Resolving the
    // primary here is what keeps `RecipeView` a view rather than a row shape, and it is also where
    // a gallery would later branch (decision 37).
    cover: recipe.recipe_images.find((image) => image.is_primary)?.storage_path ?? null,

    ingredients: recipe.recipe_ingredients,
    steps: recipe.recipe_steps,

    // Narrowed to the two columns a view carries, and put in the order every visitor-facing tag
    // list uses — built-ins first — rather than the query's alphabetical one.
    tags: recipe.tags.map(({ slug, label }) => ({ slug, label })).sort(compareTags),
  };
}

/**
 * "1 h 30" reads better than "90 min" past an hour.
 *
 * Exported for `RecipeCard`, so the grid and the article cannot disagree about how a time reads.
 * `RecipeArticleCompact` keeps its own copy on purpose — it is the pre-overhaul article, frozen.
 */
export function formatMinutes(minutes: number) {
  if (minutes < 60) return `${minutes} min`;

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  return rest === 0 ? `${hours} h` : `${hours} h ${rest}`;
}

/**
 * Recipes are written with fractions, so they should read back as fractions.
 *
 * `amount` is `numeric`, which is the right storage — it keeps arithmetic and exact decimals —
 * but it means "½ tl" typed into the form is stored as 0.5 and would otherwise render as
 * "0.5 tl". This maps the decimals a cook actually types back to the glyph, so the round trip
 * looks like what was entered. Presentation only; the column does not change.
 *
 * Keyed on the fractional part rounded to two places, so 1/3 (0.3333…) finds ⅓. Anything without
 * a clean glyph prints as the number — 0.4 stays "0.4" rather than being forced into a fraction
 * it is not.
 */
const FRACTION_GLYPHS: Record<string, string> = {
  "0.5": "½",
  "0.25": "¼",
  "0.75": "¾",
  "0.33": "⅓",
  "0.67": "⅔",
};

function formatQuantity(amount: number) {
  const whole = Math.floor(amount);
  const glyph = FRACTION_GLYPHS[String(Number((amount - whole).toFixed(2)))];

  if (!glyph) return String(amount);

  // 1.5 is "1½", but 0.5 is "½" and not "0½".
  return whole > 0 ? `${whole}${glyph}` : glyph;
}

function formatAmount(ingredient: RecipeView["ingredients"][number]) {
  const parts = [ingredient.amount === null ? null : formatQuantity(ingredient.amount), ingredient.unit].filter(Boolean);
  return parts.join(" ");
}

/**
 * The empty states the live preview needs and the two saved-recipe routes must not have.
 *
 * A published recipe with no description simply has no description paragraph; a *draft being
 * typed* has one that isn't written yet, and those are different statements. Rendering the second
 * on a public page would announce a gap to a reader who cannot fill it — so the placeholders are
 * opt-in, and only the wizard opts in (see the `placeholders` prop below).
 */
const PLACEHOLDER_TEXT = "text-sm text-muted-foreground italic";

/**
 * Four cells and Total first, matching the real bar exactly — and that is the whole point of it.
 *
 * This was three cells with no Total before the overhaul, which would have made the reserved shape
 * snap from three columns to four the moment both times were typed. A reservation that changes
 * shape when the data arrives is not reserving anything (decision 16).
 */
const PLACEHOLDER_META: MetaEntry[] = [
  { icon: Clock, label: "Total", value: "—" },
  { icon: Timer, label: "Prep", value: "—" },
  { icon: Flame, label: "Cooking", value: "—" },
  { icon: Users, label: "Serves", value: "—" },
];

type MetaEntry = { icon: LucideIcon; label: string; value: string };

/**
 * The stat bar's columns, as a lookup rather than a template string.
 *
 * `grid-cols-${n}` is the classic Tailwind trap: the scanner reads source text, so a class built at
 * runtime is never generated and the bar silently falls back to one column. Four keys, because
 * `filled` below can produce 0–4 entries and the 0 case renders no bar at all.
 *
 * Four values are a 2×2 below `sm` and one row from it. At 360px a phone's column leaves each of
 * four cells ~77px, where "2 h 30" beside its icon breaks onto two lines (mobile-friendly P2); the
 * 2×2 is what recipe-detail decision 14 drew for the phone. One to three values stay one row at
 * every width — three is the case that needs help, and BAR_CELL_LAYOUT gives it (decision 17 still
 * holds: the count follows the data, it is only the arrangement that changes).
 */
const BAR_COLUMNS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-2 sm:grid-cols-4",
};

/**
 * Each cell's hairlines, by index, for the four-value bar — static strings for the same scanner
 * reason as BAR_COLUMNS.
 *
 * In the 2×2 the vertical divider runs down the second column only (cells 1 and 3) and the
 * horizontal one sits on the second row (cells 2 and 3); from `sm` it is the one-row rule again, a
 * left hairline on every cell after the first. The bar's own `border-t` is the line under the photo,
 * so the first row needs none. Bars of one to three values use that one-row rule at every width.
 */
export const QUAD_HAIRLINES = ["", "border-l", "border-t sm:border-t-0 sm:border-l", "border-t border-l sm:border-t-0"];

/**
 * How a cell lays out its icon and text. Three values below `sm` stack the icon above the text:
 * at 360px each of three cells is ~103px, which leaves ~55px beside an 18px icon — "1 h 30" barely
 * fits and an 11px "COOKING" does not, and three is the common case (Total, Prep and Cooking with
 * no servings, which is `kipsate` today). Stacked, the text gets the cell's whole width. Every other
 * count, and three from `sm`, keeps the icon beside the text as designed.
 */
const BAR_CELL_LAYOUT = "flex items-center justify-center gap-2.5 px-2.5 py-4";
const BAR_CELL_STACKED = "flex-col gap-1.5 text-center sm:flex-row sm:gap-2.5 sm:text-start";

/**
 * Two arbitrary shadows, because no `--shadow-*` token is this deep.
 *
 * The lift is what makes the hero read as one object sitting on the page rather than a photo with a
 * strip under it, and the cards share a quieter version of the same idea. Tokens stay the rule for
 * *colour*; these are the one place a raw value earns its keep.
 */
const HERO_SHADOW = "shadow-[0_1px_3px_rgba(0,0,0,0.06),0_16px_34px_-20px_rgba(0,0,0,0.35)]";
const CARD_SHADOW = "shadow-[0_1px_3px_rgba(0,0,0,0.06),0_8px_20px_-14px_rgba(0,0,0,0.16)]";

/**
 * The band's tint, exported because two loading skeletons have to paint the identical surface.
 *
 * Two mixes, not one. Dark `--accent` is oklch(0.78 …) — a light tan — against an oklch(0.18 …)
 * page, so the 34% that reads as a tint in light moves lightness by 0.204 in dark and paints a
 * slab. 10% there is the same *relationship*, not the same number; the arithmetic is in
 * assets/dark-band-check.html (decision 14). Copy-pasting this string into the fallbacks instead
 * would mean three places to change and two of them only visible for one frame.
 *
 * The accent is mixed with `transparent`, not with `--background`, and the hairline is a
 * translucent foreground, because the band sits on two different surfaces: the kraft album page on
 * /recipes/[slug] and the plain background on /admin/preview/[slug] (scrapbook-album-theme). A
 * gradient ending in `--background` painted a cream slab with a hard bottom edge on the kraft;
 * this one tints whatever is under it and fades into it. Over the plain background it composes to
 * very nearly the colours it had when it was mixed with `--background`.
 */
export const RECIPE_BAND_TINT =
  "border-b border-foreground/10 bg-linear-to-b from-[color-mix(in_oklab,var(--accent)_34%,transparent)] to-transparent dark:from-[color-mix(in_oklab,var(--accent)_10%,transparent)]";

/**
 * A tag on the recipe page: a touch taller than the badges (24px, a fair tap target for a link), outlined on a translucent card rather than
 * tinted, so it reads as a way into the grid and not as another fact about this recipe. Translucent
 * because the band sits on the kraft on the public page and on the plain background in the preview.
 */
const TAG_CHIP = "inline-flex h-6 items-center rounded-full border border-foreground/15 bg-card/60 px-2.5 text-xs font-medium text-muted-foreground";

/** One card idiom, so nothing is styled per-section. */
const CARD = "overflow-hidden rounded-2xl border border-border bg-card";
const CARD_HEAD = "flex items-center gap-2.75 border-b border-border px-6.5 pt-4.5 pb-3.75";

/**
 * The two headings are targets three times over: the sections' own `aria-labelledby`, the floating
 * navigator's anchors, and — in the compact article, not this one — the wizard rail's scroll
 * queries. `scroll-mt-24` is not decoration: `Navbar` is `sticky top-0 h-16`, so without it every
 * pill click parks the card header behind 64px of navbar. 24 rather than /dev's 20 because these
 * headings sit inside a card and 20 slices the card's top edge off (decision 9).
 */
const CARD_HEADING = "scroll-mt-24 text-[19px] font-bold tracking-[-0.01em]";

/**
 * `placeholders` turns the empty article into a skeleton of the page being written rather than a
 * stack of bare headings. Off everywhere a saved recipe is rendered; on in Review & Publish, where
 * the article starts empty by definition and every section is about to be filled in.
 *
 * It changes nothing about a *filled* article, so the preview and the published page still can't
 * drift — with one exception the flag has carried since the overhaul: **it also suppresses the
 * floating navigator.** `ReviewPanel` wraps this article in `overflow-hidden`, which makes that div
 * the nearest scroll container, so a `sticky bottom-5` pill would never float — it would render at
 * its static position and the -56px pull would drop it on top of the last method card (decision 9).
 * The flag is the right switch for it because the panel is the only caller that passes it.
 *
 * The 3xl reading column is always centred, on all three call sites.
 */
export default function RecipeArticle({ recipe, placeholders = false }: { recipe: RecipeView; placeholders?: boolean }) {
  const column = "w-full max-w-3xl mx-auto px-6";

  // Computed here rather than stored: a generated total column would have had to decide whether
  // a recipe with no times recorded means 0 or unknown. See decision 9 of the schema plan.
  const total = (recipe.prep_minutes ?? 0) + (recipe.cook_minutes ?? 0);

  const title = recipe.title.trim();

  // The diet shows once, as the green badge; the chips are every *other* tag. A "Vegan" chip under
  // a "Vegan" badge would say it twice (the plan's open question, settled this way).
  const diet = dietOf(recipe.tags);
  const otherTags = recipe.tags.filter((tag) => !isDietSlug(tag.slug));

  // Total leads, then prep, cooking, serves — the order the reserved shape above uses too.
  // `.filter(Boolean)` does not narrow away null in TypeScript, so the predicate is explicit.
  const filled = [
    total > 0 && recipe.prep_minutes !== null && recipe.cook_minutes !== null ? { icon: Clock, label: "Total", value: formatMinutes(total) } : null,
    recipe.prep_minutes === null ? null : { icon: Timer, label: "Prep", value: formatMinutes(recipe.prep_minutes) },
    recipe.cook_minutes === null ? null : { icon: Flame, label: "Cooking", value: formatMinutes(recipe.cook_minutes) },
    recipe.servings === null ? null : { icon: Users, label: "Serves", value: String(recipe.servings) },
  ].filter((entry): entry is MetaEntry => entry !== null);

  // All or nothing: the dashes are a shape for the row, so they appear only while the whole row is
  // absent. Once one time is typed the row is real and the untyped ones stay off, exactly as on a
  // saved recipe that records prep but not cooking. A visitor cannot fill a gap, so a public page
  // never dashes one; a draft's author can, which is the whole difference (decision 17).
  const meta = filled.length > 0 ? filled : placeholders ? PLACEHOLDER_META : [];

  /**
   * The stat bar, welded to whatever sits above it — a real photo or the dashed reservation.
   *
   * One column per value it actually has, not a fixed four. `prep_minutes`, `cook_minutes` and
   * `servings` are all optional in `detailsSchema` and `kipsate` has `servings = null` today, so a
   * hardcoded `grid-cols-4` leaves a visibly empty quarter with its hairline on a live recipe.
   *
   * Below `sm` four values fold to a 2×2 and three stack each cell — see BAR_COLUMNS,
   * QUAD_HAIRLINES and BAR_CELL_LAYOUT above. `border-dashed` on a cell dashes whichever of its
   * hairlines are drawn at that width, so the placeholder bar needs nothing per breakpoint.
   *
   * The labels are 11px below `sm` and keep the designed 9px from it. 9px is the audit's P2 on a
   * phone, where the bar is read at arm's length; the mobile plan changes nothing on desktop beyond
   * the pill, so raising it there is left to its own change.
   */
  const dashed = placeholders && filled.length === 0;

  const statBar =
    meta.length > 0 ? (
      <dl className={cn("grid border-t border-border", BAR_COLUMNS[meta.length], dashed && "border-dashed")}>
        {meta.map((entry, index) => (
          <div
            key={entry.label}
            className={cn(BAR_CELL_LAYOUT, meta.length === 3 && BAR_CELL_STACKED, index > 0 && cn("border-border", meta.length === 4 ? QUAD_HAIRLINES[index] : "border-l", dashed && "border-dashed"))}
          >
            {/* currentColor and no tinted tile, so the icon reads as part of the text rather than
                as decoration — the same rule the card headings follow (decision 6). */}
            <entry.icon aria-hidden className="size-4.5 shrink-0" strokeWidth={2} />

            <div>
              {/* nowrap: "2 h" over "30" reads as two numbers, and a value spilling a few pixels
                  into the cell's padding is the lesser fault. */}
              <dd className="text-[15px] font-extrabold whitespace-nowrap tabular-nums">{entry.value}</dd>
              <dt className="mt-px text-[11px] font-bold tracking-[0.18em] text-muted-foreground uppercase sm:text-[9px]">{entry.label}</dt>
            </div>
          </div>
        ))}
      </dl>
    ) : null;

  return (
    <article id="recipe-top" className="w-full scroll-mt-16 text-foreground">
      {/*
        1 · the tinted header band. Not a new invention — it is the page-shell pattern every other
        page on this site already opens with, which is what lets the old black scrim over the photo
        be deleted outright rather than restyled (decision 2). The tint itself is RECIPE_BAND_TINT
        above, shared with the two loading skeletons.
      */}
      <header className={cn("w-full pt-13 pb-10", RECIPE_BAND_TINT)}>
        <div className={column}>
          <h1 className={cn("mb-3.5 text-[46px] leading-[1.08] font-extrabold tracking-[-0.025em]", placeholders && !title && "text-muted-foreground font-semibold italic")}>
            {placeholders && !title ? "Untitled recipe" : recipe.title}
          </h1>

          {recipe.description ? (
            <p className="mb-5 max-w-[60ch] text-[17.5px] leading-[1.6] text-muted-foreground">{recipe.description}</p>
          ) : placeholders ? (
            <p className={cn("mb-5", PLACEHOLDER_TEXT)}>No description yet.</p>
          ) : null}

          {/* No icon on the badge, and DifficultyBadge is not touched: it is also rendered by the
              manage table, so an icon added here would restyle a page outside this change — and its
              map is Record<RecipeDifficulty, string>, so one icon is really three (decision 19).
              The diet badge beside it does carry an icon: the leaf or sprout is the same mark the
              card's corner shows, so a visitor learns it here (recipe-tags decision 13).

              Then the other tags, as quiet outlined chips that open the grid filtered to that tag
              (decision 5). Only links on a saved recipe: under `placeholders` this is the wizard's
              Review & Publish panel, where a link would walk the owner out of an unsaved draft. */}
          <div className="flex flex-wrap items-center gap-2">
            <DifficultyBadge difficulty={recipe.difficulty} />
            {diet ? <DietBadge diet={diet} /> : null}
            {otherTags.length > 0 ? (
              <ul aria-label="Tags" className="flex flex-wrap items-center gap-1.5">
                {otherTags.map((tag) => (
                  <li key={tag.slug}>
                    {placeholders ? (
                      <span className={TAG_CHIP}>{tag.label}</span>
                    ) : (
                      <Link
                        href={`/recipes?tag=${encodeURIComponent(tag.slug)}`}
                        className={cn(
                          TAG_CHIP,
                          "transition-colors hover:border-foreground/40 hover:bg-card hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                        )}
                      >
                        {tag.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      </header>

      <div className={cn(column, "pt-8 pb-10")}>
        {/*
          2 · the hero object. Photo and numbers share one border, one radius and one
          overflow-hidden, so they read as a single object rather than as a photo plus a third
          floating box of facts — four separate attempts at a standalone facts card were all
          rejected as "a box with four numbers in it" (decision 4).

          Three shapes, and the third is the one that always happens. With a cover: the square,
          uncropped at column width. Without, under `placeholders`: the whole object reserved as a
          dashed square with a dashed bar of em-dashes welded under it, because a draft on step 4
          has no cover, no times and no servings by construction — "assume a cover exists" is true
          of published recipes and false in Review & Publish (decisions 12 and 16). Without, on a
          saved recipe: nothing at all. No dashes, no generated tile — a visitor is not shown a gap
          they cannot fill.
        */}
        {recipe.cover ? (
          <div className={cn(CARD, "rounded-[18px]", HERO_SHADOW)}>
            {/* alt="" deliberately: the title names this photo one band above it, so a description
                here would be a duplicate. Same reasoning as the step photos below. */}
            <Image src={publicImageUrl(recipe.cover)} alt="" width={768} height={768} sizes="(max-width: 768px) 100vw, 768px" priority className="aspect-square w-full object-cover" />
            {statBar}
          </div>
        ) : placeholders ? (
          <div className="overflow-hidden rounded-[18px] border-2 border-dashed border-border">
            <div className="aspect-square w-full" />
            {statBar}
          </div>
        ) : null}

        {/*
          The pill's track: Ingredients, Method and the pill, and nothing else. A sticky element
          never leaves its containing block, so wrapping the two cards it navigates is what keeps it
          off the first screen — it can only float once this div's top, the Ingredients card, is
          on screen (mobile-friendly decision 7). Before that it sat in the column itself and floated
          over the title, photo and stat bar from the first frame; at 390×844 it covered the bar.

          ⚠ A plain block, and it has to stay one. Any `overflow` but visible here makes this div
          the pill's scroll container, and the pill stops floating altogether — the exact failure
          ReviewPanel's `overflow-hidden` causes (decision 9). No padding or border either: the
          Ingredients card's `mt-6` collapses through the top, so this box starts at the card's top
          edge, which is where the pill should first appear. Always rendered, pill or not, so the
          placeholders branch lays out identically.
        */}
        <div>
          {/*
            3 · ingredients. Static — ticking is its own change, deferred rather than dropped, and the
            row shape below is what it slots into: a 20px checkbox goes left of the amount and the
            live count goes in the header slot that is deliberately empty today (decisions 7 and 18).
          */}
          <section aria-labelledby="ingredients-heading" className={cn(CARD, CARD_SHADOW, "mt-6")}>
            <div className={CARD_HEAD}>
              <List aria-hidden className="size-4.5 shrink-0" strokeWidth={2} />
              <h2 id="ingredients-heading" className={CARD_HEADING}>
                Ingredients
              </h2>
            </div>

            <div className="px-6.5 pt-5.5 pb-6">
              {/* Keyed by index, and step numbers below are index + 1. Both are correct only because
                  the article is a static render of an already-ordered list: getRecipeBySlug and
                  getDraftBySlug order the children in the query, and the wizard's draft is ordered by
                  the array the user arranged. A caller that skips that ordering renumbers the method
                  silently. See decision 7 of the schema plan. */}
              {recipe.ingredients.length === 0 && placeholders ? (
                <p className={PLACEHOLDER_TEXT}>No ingredients yet.</p>
              ) : (
                <ul>
                  {recipe.ingredients.map((ingredient, index) => (
                    <li key={index} className="flex items-center gap-3.75 border-t border-border py-2.75 text-[15.5px] first:border-t-0">
                      {/* Rendered even when empty, and that is the alignment: a fixed 66px column is
                          what keeps the names in a line down the card when one row has no amount. */}
                      <span className="min-w-16.5 font-bold tabular-nums">{formatAmount(ingredient)}</span>
                      <span>{ingredient.name}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {/* 4 · method. Same card idiom, same header shape — nothing is styled per-section. */}
          <section aria-labelledby="steps-heading" className={cn(CARD, CARD_SHADOW, "mt-6")}>
            <div className={CARD_HEAD}>
              <ChefHat aria-hidden className="size-4.5 shrink-0" strokeWidth={2} />
              <h2 id="steps-heading" className={CARD_HEADING}>
                Method
              </h2>
            </div>

            <div className="px-6.5 pt-5.5 pb-6">
              {recipe.steps.length === 0 && placeholders ? (
                <p className={PLACEHOLDER_TEXT}>No steps yet.</p>
              ) : (
                <ol>
                  {recipe.steps.map((step, index) => (
                    <li key={index} className="flex gap-5 border-t border-border py-5 first:border-t-0 first:pt-0.5 last:pb-0.5">
                      {/* Filled, not outlined, and no connector line. Outlined circles read as empty
                          checkboxes — harmless today, a direct collision the moment the card above
                          becomes tickable, which is deferred rather than dropped. The hairline
                          between steps already separates them (decision 8). */}
                      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-[14.5px] font-extrabold text-primary-foreground tabular-nums">
                        {index + 1}
                      </span>

                      <div>
                        {/* Reachable only in the wizard: a photo can be attached before the
                            instruction is typed, and `toPreview()` keeps such a step so the preview
                            shows the photo that is genuinely about to be saved (decision 26). */}
                        {step.instruction ? <p className="text-[16px] leading-[1.65]">{step.instruction}</p> : placeholders ? <p className={PLACEHOLDER_TEXT}>No instruction yet.</p> : null}

                        {/* Plain italic, no tint. A coloured callout gave an optional aside more
                            weight than the instruction it hangs off (decision 15). */}
                        {step.note ? <p className="mt-2 text-sm text-muted-foreground italic">{step.note}</p> : null}

                        {/* ~300px, indented to the text column, not full card width. The deciding
                            number is page height: at six steps, a full-width square per step runs to
                            about nine screens and the method stops reading as a sequence — one step
                            per screen. 300px is large enough to read as a photograph and small enough
                            that two or three steps share a screen (decision 22).

                            alt="" because this sits directly beneath the instruction that describes
                            it, so the accessible name is already adjacent. */}
                        {step.image_path ? (
                          <Image src={publicImageUrl(step.image_path)} alt="" width={300} height={300} sizes="300px" className="mt-3.5 aspect-square w-full max-w-75 rounded-[14px] object-cover" />
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </section>

          {/*
            5 · the floating navigator. Bottom-sticky rather than a sub-bar under the navbar, so it
            never competes with the chrome above it (decision 9). It is the last child of the track
            div above, so it floats only from the Ingredients card to the end of the method — not
            over the hero. That is mobile-friendly decision 7, and it applies at every width; it
            supersedes the "pill hidden" that recipe-detail decision 14 listed among the phone
            prefixes, which would have removed jump-to-Method where it helps most.

            Off under `placeholders`, which is the Review & Publish preview — see the prop's docstring
            for why it cannot work there. No scrollspy: highlighting the current section needs a
            client component, and this file adds none. The links are plain anchors, so they work with
            JavaScript off.

            ⚠ **It sits in flow with a positive margin, not the design's -56px pull.** Sticky handles
            the floating; the margin only decides where the pill comes to rest at the bottom of the
            scroll, and a negative one rests it *on top of the last method step*. The mockup could not
            show this — its last card was taller than the pill's reach, so the overlap fell on card
            padding rather than on a line of text. Measured against `kipsate`, whose third step the
            pill covered outright. Keep it positive, and keep `pb-10` on the column, which closes
            below the track div. Keep the pill the track's *last* child as well: anything after it
            inside the track would sit under the floating pill, and its rest position would no
            longer be below the last step.
          */}
          {placeholders ? null : (
            <nav aria-label="Recipe sections" className="sticky bottom-5 z-[15] mt-6 flex justify-center">
              <div className="inline-flex gap-0.75 rounded-full border border-border bg-card/90 p-1.25 shadow-[0_12px_34px_-12px_rgba(0,0,0,0.45)] backdrop-blur-[14px]">
                <a
                  href="#ingredients-heading"
                  className="inline-flex items-center gap-1.75 rounded-full px-4 py-2.25 text-[13px] font-semibold text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
                >
                  <List aria-hidden className="size-3.75 shrink-0" strokeWidth={2} />
                  Ingredients
                </a>

                <a
                  href="#steps-heading"
                  className="inline-flex items-center gap-1.75 rounded-full px-4 py-2.25 text-[13px] font-semibold text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
                >
                  <ChefHat aria-hidden className="size-3.75 shrink-0" strokeWidth={2} />
                  Method
                </a>

                <a
                  href="#recipe-top"
                  aria-label="Back to top"
                  className="inline-flex items-center rounded-full px-4 py-2.25 text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
                >
                  <ArrowUp aria-hidden className="size-3.75 shrink-0" strokeWidth={2} />
                </a>
              </div>
            </nav>
          )}
        </div>
      </div>
    </article>
  );
}
