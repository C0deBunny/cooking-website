# Plan: Search and filter on /recipes

## Goal

A visitor on `/recipes` can narrow the grid down to what they want to cook. They do it with a search
box and a filter: difficulty plus a maximum total time. Both live in the page's tinted header band.
A filtered view is a URL, so it survives a refresh, works with Back, and can be sent to someone.
Tags will join the filter later, as one more group, with no restructuring.

## Non-goals

- **Tags.** They have no schema yet, and their design belongs to its own session (schema-redesign
  decision 15). This plan only leaves a slot for them; see Approach.
- **Searching ingredient names.** Search reads the title and description only (decision 3).
- **Server-side search.** No Postgres full-text index, no RPC, no change to any query (decision 1).
- **Sorting.** The grid stays newest first, as `getRecipes()` returns it.
- **Typo tolerance and synonyms.** No fuzzy-matching library. "chicken" will not find "kip" (see Risks).
- **The admin manage page.** Its own client-side filter is untouched.

## Context

- **The page.** [app/recipes/page.tsx](../../../app/recipes/page.tsx) is a server component that
  renders `getRecipes()` into the `RecipeCard` grid. Nothing on it reads request data, so it is
  prerendered and served from cache. A placeholder comment in the header band already reserves
  this spot for "search/filter/sort".
- **The read.** `getRecipes()` in [lib/recipes/queries.ts](../../../lib/recipes/queries.ts) is
  `"use cache"` plus the `recipes` tag, runs as `anon`, and relies on RLS to hide drafts. It returns
  every published recipe with its primary cover embedded. It already has every column the filter
  needs: `title`, `description`, `difficulty`, `prep_minutes`, `cook_minutes`. **No query, migration
  or cache tag changes in this plan.** `saveRecipe`'s `updateTag("recipes")` already keeps the list
  fresh.
- **Total time has no column, on purpose.** `20260801145317_recipe_content_fields.sql` explains why:
  with `coalesce`, 0 would mean both "instant" and "never filled in". The total is computed where it
  is used, `RecipeCardFace` does it for display, and the filter does it the same way.
- **Precedent.** The manage page filters in the browser too
  ([admin-manage-page decision 6](../admin-manage-page/decisions.md)). It kept its state out of the
  URL and recorded how to add it later. This page is where that happens.
- **Conventions to follow, all in `CLAUDE.md`:**
  - the page-shell pattern
  - semantic colour tokens
  - route components colocated in `_components/`
  - zod schemas in `lib/<domain>/schema.ts`
  - the import-comment order
  - the Caching & rendering traps, especially "request data fails the build" and "existing
    `Suspense` boundaries are load-bearing"
- **Next version.** This Next is newer than most training data. Read
  `node_modules/next/dist/docs/app/api-reference/functions/use-search-params.md` (its Prerendering
  section) and the `pushState`/`replaceState` section of
  `node_modules/next/dist/docs/app/getting-started/linking-and-navigating.md` before writing the URL
  code.
- **Installed UI.** `components/ui/` already has `slider`, `sheet`, `toggle`/`toggle-group`,
  `input-group`, `badge` and `empty`, all on `radix-ui`. **`popover` is not installed.** Add it with
  the shadcn CLI, and don't hand-write it (`components/ui/` is generated).

## Approach

**Filter in the browser, over the list the page already has.** `page.tsx` stays a server component
and still calls `getRecipes()`. It hands the full list to one client component that owns the search
and filter state, works out the visible subset, and renders the grid. At 7 recipes, and comfortably
at a few hundred, filtering a list in memory is instant and keeps the page static. Moving it to the
server would make the page dynamic, put a round trip behind every slider drag, and add `Suspense`
work under `cacheComponents` for no gain at this size (decision 1).

**The URL holds the state** (decision 2), in this shape:

```
/recipes?q=surinaamse+kip&difficulty=easy,medium&max=45
```

- `q` is the trimmed search text.
- `difficulty` is a comma list in enum order, omitted when no chip is on.
- `max` is one of the slider's stops in minutes, omitted at "Any".

Changes are written with `window.history.replaceState`, 250 ms after the last change. That makes no
history entry per keystroke and no server request. Next's router picks it up, so `useSearchParams`
follows. The debounce is required, not a nicety: Safari throws past 100 `replaceState` calls in 10
seconds, and Next doubles each call. External URL changes are told apart from the component's own
writes by comparing the address bar with the last string it wrote — never with its live state. The URL is read
through a zod schema in `lib/recipes/schema.ts`. **The URL is user input**, so an unknown difficulty,
a `max` that isn't a stop, or `max=abc` is dropped rather than trusted. A parameter that fails
validation is ignored; it doesn't break the page.

**⚠ The `Suspense` fallback is the unfiltered grid, and that is load-bearing.** `useSearchParams`
needs a `Suspense` boundary, and the prerendered static shell of `/recipes` contains that boundary's
fallback — the first HTML every visitor receives. A spinner or skeleton there would ship a shell
with no recipe cards. With the full grid as the fallback, the shell always contains every recipe.

_Corrected during the build:_ this plan first said the boundary then renders in the browser only, so
a shared filtered link would show the full grid for a moment. That is true only when the rest of the
route is prerendered. The navbar reads cookies, so Next renders `RecipeBrowser` **on the server per
request, with the real search params**, and streams it into the same response: a shared link arrives
filtered. The consequence that matters is the opposite one — `RecipeBrowser` must never read
`window` during render. See [docs/rendering-and-caching.md](../../rendering-and-caching.md).

**Matching:**

- **Search:**
  - lowercase both sides
  - strip accents (`normalize("NFD")`, then remove combining marks)
  - split the query on whitespace; every word must appear somewhere in the title or the description
  - an empty query matches everything
- **Difficulty:** selected chips combine with OR. None selected means no difficulty filter.
- **Max time:**
  - total = `prep_minutes + cook_minutes`, counting a missing half as 0
  - a recipe with **neither** time is hidden while Max time is set and shown at "Any" (decision 4).
    **No note says so:** the result line counts only what is shown, with no "1 recipe hidden" line
    under it. The mockup draws that note; don't build it.
  - a recipe with only one of the two is filtered on that one, which understates its total; accepted
- **Across filters:** search, difficulty and time combine with AND.

**Desktop UI** (decision 5):

- **The band** keeps its centred "Recipes" heading. Below it is one row: the search input (a rounded
  `input-group` with a search icon and a ✕ to clear) and a **Filters** button. The button shows a
  badge with the number of active filter groups.
- **The popover:** the button opens a `popover` with two labelled groups.
  - **Difficulty** (decision 7): three toggle chips, Easy / Medium / Hard, any combination, coloured
    with `DIFFICULTY_STYLES` when on. **No counts**, so no chip is ever disabled.
  - **Max time** (decision 6): a one-handle `slider` that snaps to the stops 15, 30, 45 min, 1 h,
    1½ h, 2 h, 3 h and Any. The current value is printed beside it ("≤ 45 min" or "Any time"), and
    the stops are labelled under the track.
  - The popover also has "Clear filters" and "Done". Esc and an outside click close it. Results
    update live while it is open.
- **Below the band,** above the grid:
  - a result line, "Showing 3 of 8 recipes for "soep"", announced politely to screen readers
  - one removable chip per active filter
  - "Clear filters"
- **No match:** the grid is replaced by the `empty` component, which offers "Clear search" and/or
  "Clear filters", whichever applies.

**Mobile UI.** The same Filters button opens a `sheet` from the bottom instead of the popover. It
holds the same two groups. The sheet keeps a **pending copy** of the filters, and nothing applies
until "Show N recipes", where N is worked out live from the pending copy. ✕ or Esc discards the
changes, and "Clear all" resets the copy. This follows Baymard's finding that mobile filters should
need a deliberate apply. The search box stays outside the sheet and applies live. The groups are one
shared component rendered in both containers, so desktop and mobile cannot drift.

**A slot for tags.** Tags will be a fourth group of multi-select chips in the popover, with a URL
like `?tag=soep&tag=vegetarisch`, plus whatever list-query embed the tags session designs.

_Narrowed during the build:_ this plan first described one definition per filter carrying its URL
key, schema, match rule and chip label. What was built generalises only the **match rule** (the
`FILTERS` list in `filters.ts`); URL encoding and chips stay explicit per filter, because
generalising them for a filter that doesn't exist yet would be guesswork. The header of `filters.ts`
lists every place a tags filter touches, and the chips are a tagged union, so a forgotten case is a
compile error.

## Components

- **[app/recipes/page.tsx](../../../app/recipes/page.tsx):** still a server component and still
  calls `getRecipes()`. The header band and grid move into the new client component, which is
  wrapped in `Suspense` with the unfiltered grid as the fallback. The placeholder comment goes.
- **`app/recipes/_components/RecipeBrowser.tsx`** (new, `"use client"`): the one client boundary.
  - reads the URL through `useSearchParams` and the zod schema
  - holds the state and writes it back with `replaceState`
  - computes the visible list
  - renders the band row, the result line, the applied chips, the grid or the empty state
- **`app/recipes/_components/FilterControls.tsx`** (new): the Difficulty and Max-time groups, plus
  the popover (desktop) and sheet (mobile) wrappers around them.
- **`app/recipes/_components/RecipeGrid.tsx`** (new): the grid markup and its long layout comment,
  moved out of `page.tsx`. Both the fallback and `RecipeBrowser` render it, so the two can't differ.
  It keeps `eager={index < 4}` on the first four _visible_ cards.
- **`app/recipes/_components/filters.ts`** (new, plain module): the filter definitions, the
  normalising matcher, the total-time rule, the slider stops, and URL encoding. Colocated rather than
  put in `lib/recipes/`: it is UI logic used by one route, while `lib/recipes/` holds reads and
  writes shared across routes.
- **`lib/recipes/schema.ts`:** gains the zod schema for the URL params. It lives here because it is
  a zod schema; the route's components import it.
- **`components/ui/popover.tsx`** (new, generated by the shadcn CLI).
- **`components/shared/RecipeCard.tsx`:** no change. It becomes part of the client bundle through
  `RecipeGrid`; see Risks.

## Risks

- **A wrong `Suspense` fallback empties the static HTML.** A spinner or a skeleton leaves the
  static shell without recipes. Production builds fail without a boundary, but dev doesn't
  (the Next docs say so), so check with `npm run build` and view-source on the built page, not with
  `npm run dev`. Mitigation: the fallback is `RecipeGrid` with the full list, as above.
- **Browser-only APIs in `RecipeBrowser`'s render would break the page.** It renders on the server
  per request (see Approach). Handlers and effects only.
- **History-write rate limits.** Mitigated by the 250 ms debounce and by treating a refused or
  dropped write as harmless.
- **`RecipeCard` moves into the client bundle**, and through `formatMinutes` so does
  `RecipeArticle`. Both are already client-safe: `RecipeArticle` carries a "never a server-only
  import" guarantee for the wizard. So this costs bytes, not correctness. If the bundle size ever
  matters, the cards can stay server-rendered, with the client only toggling visibility. But
  `display: none` cards still count for the `nth-child` tilt rhythm, so that route has its own
  problem.
- **The card tilt is set by grid position.** Filtering reshuffles positions, so a card's tilt can
  change as filters change. `RecipeCard`'s own comment calls this intended ("stable however the list
  is filtered"). Mentioned so nobody files it as a bug.
- **Re-rendering on every keystroke and slider step.** Fine at this size. If it ever stutters, wrap
  the filtering in `useDeferredValue` before reaching for a debounce.
- **`getRecipes()` has a silent ceiling.** Supabase's API stops at `max_rows` (1000 by default)
  without an error, and a browser filter only sees what was loaded. The first time the list is
  paginated, filtering has to move into the query; a browser filter over one page gives wrong
  answers. That is decision 1's "when to revisit". The likely target is a weighted `tsvector` column
  with a GIN index. Use the `simple` text-search config, because the content mixes Dutch titles with
  English descriptions. `unaccent` cannot go straight into a generated column.
- **Language mismatch in search.** Titles are Dutch and descriptions English, so "chicken" finds
  Nasi goreng through its description but misses "Surinaamse roti met kip". Accepted for now.

## Open questions

- **Highlighting search matches** in the card title and description. The mockup does it, but it was
  never discussed. Small to add, and easy to leave out.
- ~~**When the URL is written.**~~ Settled during the build: debounced by 250 ms, because of the
  browser rate limits above.
- ~~**Popover on touch tablets.**~~ Settled during the build: width only, at `md` (768 px). A wide
  touch tablet gets the popover, which Radix supports by touch.

## Assets

- [search-filter-options.html](assets/search-filter-options.html): the interactive mockup the choices
  were made from. Open it in a browser; the filters really run over the seed recipes. **It still shows
  every option, including the difficulty counts that were dropped** (decision 7) **and the
  "hidden because no time" note that was rejected** (decision 4). It is the record of
  the options, not the spec. The chosen combination is Filters popover + Slider + Multi-select chips,
  with Mobile for the sheet.
