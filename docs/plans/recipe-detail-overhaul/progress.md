# Progress: Recipe detail page overhaul

<!-- Living log. Append newest entries at the top:
     ## YYYY-MM-DD
     - Did: <what changed> (<sha>)
     - Verified: <how>
     - Next: <what remains> / Blocked: <on what>
-->

## 2026-12-23 — status, checked during the docs audit

- **The phone layout has shipped** (decision 14), through
  [mobile-friendly](../mobile-friendly/plan.md) on 2026-12-20.
- **Still open:** tickable ingredients (decision 7).

## 2026-09-11 — implemented, on `feat/recipe-detail-overhaul` (merged into `develop` as `7275aa3`)

- **Did:** the whole plan, in three commits.
  **Prose (`574098f`):** the four stale spots `168fb89` listed in its own message and left — the
  caller count, the `PreviewRail` id claim, the `tileColor` note and the broken navigator sentence
  in Approach. No decision changed.
  **The overhaul (`6784481`):** new `components/shared/RecipeArticle.tsx` — tinted band, welded hero
  object, two cards, floating pill; today's article `git mv`'d to
  `app/admin/_components/recipe-wizard/RecipeArticleCompact.tsx` for the rail; `notes` off
  `RecipeView` with the anti-drift warning added there; both fallbacks redrawn.
  **A fix off the first real render (`b0420ce`)** — see below.
- **Verified:** `npm run lint`, `npx tsc --noEmit` and `next build` clean (the `Alan Sans` font
  override warning predates this). Then a browser pass at 1440×940 over `kipsate` (no cover, no
  servings), `broodje` (cover + all four numbers), `/admin/preview/grandmas-stamppot` and the
  wizard's Review & Publish panel, in both themes.
- **Next:** decisions 7 and 14's deferrals — tickable ingredients, and the phone layout.

**Three things the browser settled that no mockup could.**

**The pill's -56px pull is wrong on a real recipe, and `kipsate` is the proof.** The design rests the
navigator 56px above the end of the column, on the assumption that the overlap falls on the Method
card's bottom padding. `kipsate` has three short steps, so it fell on step 3's instruction and
covered it outright. Sticky is what floats the pill while scrolling; the margin only decides where it
rests. `mt-6` rests it in the gap below the card, and the column's bottom padding went back to the
mockup's 40px now that the pill takes flow height instead of negative space.

**The dark band is right at 10%, measured rather than eyeballed.** Computed style on the band gives
`oklab(0.24 …)` against a `lab(5.28 …)` page — ΔL 0.060, which is the number
[assets/dark-band-check.html](assets/dark-band-check.html) predicted. The `dark:` variant is doing
its job; the light 34% mix would have been a slab.

**`scroll-mt-24` lands the card, not just the heading.** After a pill click the card's top edge sits
12.7px below the 64px navbar. That is decision 9's whole reason for 24 over `/dev`'s 20 — at 20 the
card's top edge would be sliced — and it is now a measurement rather than an argument.

**Two smaller confirmations.** The stat bar's column count follows the data: `broodje` renders four
cells, `kipsate` renders none and falls back to a bordered photo it does not have, so it gets no hero
at all. And the Review & Publish preview renders zero `nav` elements with the dashed hero reserved
above a four-cell em-dash bar in the real bar's order — decisions 9, 16 and 17, all three reachable
only on that screen.

**Two deviations from the plan as written, both forced and neither a design change.**

- **The moved file is not byte-identical.** Decision 20 says "moved unchanged", and two things had to
  come off anyway: `toRecipeView`, which the decision itself leaves behind with the new article, and
  the Notes section, which stopped compiling when `notes` left `RecipeView`. The second was already
  dead code there — `toPreview` hardcodes `notes: null`, and the rail is its only caller.
- **`RECIPE_BAND_TINT` is exported from the article.** The plan has the band's mix in one component
  and the same surface in two skeletons; three copies of a `color-mix` string, two of them visible
  for one frame, is a drift that nothing would catch. The export is the smallest fix.

**Noticed, out of scope, not touched.** `RecipeCard` renders no link, so nothing on `/recipes`
navigates to the page this plan rebuilt — the detail route is reachable only by typing a URL. And a
published recipe with no ingredients (`grandmas-stamppot`) now shows an empty bordered card rather
than an empty heading; the same emptiness as before, with a border drawn around it.
