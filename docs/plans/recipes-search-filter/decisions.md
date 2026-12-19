# Decisions: Search and filter on /recipes

## 1. Filter in the browser over the cached list, not in the query

- **Date:** 2026-12-19
- **Considered:**
  - filter in the browser over `getRecipes()`
  - read `searchParams` on the server and filter in the query
  - a Postgres full-text search function (generated `tsvector` column, GIN index, RPC)
- **Chosen:** the browser. There are 7 recipes, and the research (TanStack's guide among others) puts
  the line for moving filtering to the server at thousands of items. The other cases for moving it
  are an expensive full fetch, server-enforced rules, or pagination, and none applies. Filtering in
  the browser keeps `/recipes` prerendered and cached, makes every control instant, and changes no
  query, cache tag or invalidation. Reading `searchParams` on the server would make the page dynamic
  per request, and put a serverless round trip, sometimes a cold start, behind every slider drag.
  That is the reasoning of manage-page decision 6, applied to the public page.
- **Trade-off:** it stops working at scale, and the switch is forced rather than optional:
  - **The first pagination.** A browser filter over one page gives wrong answers.
  - **`getRecipes()` reaching Supabase's `max_rows`.** The API stops there without an error.

  At that point filtering moves into the query, and Postgres full-text search is the likely tool.

## 2. Keep filter state in the URL, written with replaceState

- **Date:** 2026-12-19
- **Considered:**
  - component state only, like the manage page
  - URL params written with `router.replace`
  - URL params written with `window.history.replaceState`
  - the nuqs library
- **Chosen:** URL params via `replaceState`, read with `useSearchParams` through a zod schema.
  Recipes get shared and bookmarked far more than an admin table, and a refresh or Back shouldn't
  lose the view. Next integrates `replaceState` with its router, so `useSearchParams` updates without
  a server request. `router.replace` would fetch from the server again. `replaceState` rather than
  `pushState` means one history entry for the page, not one per keystroke. nuqs would type the params
  nicely, but with three params (four with tags) the hand-written version is short and adds no
  dependency.
- **Trade-off:**
  - `useSearchParams` on a prerendered page needs a `Suspense` boundary whose fallback is the full
    grid, or the static HTML loses its cards.
  - ~~A shared filtered link shows the unfiltered grid for a moment before the filters apply.~~
    Corrected during the build: because the layout reads cookies, the boundary renders on the
    server per request and a shared link arrives filtered. The real cost is the reverse —
    `RecipeBrowser` must not touch browser APIs while rendering.
  - Browsers rate-limit history writes, so the write is debounced (250 ms), and the component's own
    writes are told apart from external navigation by the last string written, not by its state.
  - The URL is user input and must be validated.

## 3. Search titles and descriptions only, not ingredient names

- **Date:** 2026-12-19
- **Considered:**
  - title + description
  - title + description + ingredient names, via a narrow `recipe_ingredients(name)` embed in
    `getRecipes()`
- **Chosen:** title + description. It needs no change to `getRecipes()`. That query is also read by
  `getPopularRecipes()`, and its narrowness was chosen on purpose (recipe-images decision 36).
- **Trade-off:** a search for an ingredient ("rookworst", "kip") only finds a recipe that names it in
  its title or description. Adding ingredient names later means an embed in the list query and one
  more field in the matcher.

## 4. Hide recipes without times while Max time is set

- **Date:** 2026-12-19
- **Considered:**
  - hide a recipe with neither `prep_minutes` nor `cook_minutes` while Max time is set
  - keep showing it
- **Chosen:** hide it, and without a note. A recipe with no time can't promise to fit "≤ 45 min", and
  showing it would make the filter look broken. At "Any" it shows as normal. A line under the result
  count saying "1 recipe has no time filled in, so it's hidden" was considered (the mockup draws it)
  and rejected.
- **Trade-off:** a recipe the owner never gave a time drops out of every time-filtered view, and
  nothing on the page says why. A recipe with only one of the two times is filtered on that one,
  which understates its total.

## 5. Use a Filters popover beside the search, not a toolbar or a sidebar

- **Date:** 2026-12-19
- **Considered:**
  - a toolbar row under the search with every control visible (the recommendation)
  - search plus a Filters button that opens a popover
  - a filter sidebar beside the grid
- **Chosen:** the popover, picked in the mockup. The header band stays as calm as it is today, with
  the search as the main element, and the panel can grow when tags arrive without the page moving.
- **Trade-off:**
  - Filters sit one click away, so fewer visitors discover them. The badge on the button and the
    applied-filter chips under the band have to show what's on.
  - It needs the shadcn `popover` component, which isn't installed yet.
- **Why not the others:** the sidebar would be mostly empty space with two filters, and would cost a
  grid column (four cards per row become three). The toolbar would crowd once tags arrive.

## 6. Use a one-handle slider with uneven stops for max time

- **Date:** 2026-12-19
- **Considered:**
  - a one-handle slider snapping to 15, 30, 45 min, 1 h, 1½ h, 2 h, 3 h, Any
  - preset chips with counts (≤ 30 min, ≤ 1 h, ≤ 2 h, Any), the recommendation
  - a dropdown
- **Chosen:** the slider, as originally asked for and picked in the mockup. The stops are uneven so
  the short times most people want aren't squeezed into one end of the track. One handle avoids the
  misreading Baymard found with two-handle range sliders. The installed Radix slider works with the
  arrow keys.
- **Trade-off:**
  - A stop can't show how many recipes it leaves, so a visitor only learns a stop is empty after
    landing on it. The empty state has to handle that.
  - Dragging to a stop is less precise on a phone than tapping a chip.
  - The value has to be printed beside the slider, because the handle position alone says nothing.

## 7. Use multi-select difficulty chips without counts

- **Date:** 2026-12-19
- **Considered:**
  - multi-select chips with a count on each (the recommendation)
  - multi-select chips without counts
  - a single choice (Any / Easy / Medium / Hard)
  - an "up to" scale (Easy only / Up to medium / Any)
- **Chosen:** multi-select chips **without counts**, picked in the mockup with the numbers removed.
  "Easy or medium" takes two clicks, and the chip pattern is the one tags will reuse. Selected chips
  combine with OR, and difficulty combines with the other filters with AND.
- **Trade-off:** with no counts, no chip can be disabled for leading to zero results, so a dead-end
  combination is only discovered after clicking. The empty state with "Clear filters" covers that.
  The single choice couldn't express "easy or medium". The "up to" scale couldn't express "hard only".
