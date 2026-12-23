# Progress: Search and filter on /recipes

<!-- Living log. Append newest entries at the top:
     ## YYYY-MM-DD
     - Did: <what changed> (<sha>)
     - Verified: <how>
     - Next: <what remains> / Blocked: <on what>
-->

## 2026-12-23 — status, checked during the docs audit

- **Status: shipped** (`fc96b2b`). Tags joined the filter on 2026-12-20, through
  [recipe-tags](../recipe-tags/plan.md), so the plan's "Tags have no schema yet" no longer holds.
- **Correction:** the entry below calls the `cn` npm package unrelated. It is shadcn's own
  replacement for `clsx` + `tailwind-merge`, and the project has used it since `2caf89c`
  ([known issue 10](../../known-issues.md)).
- **Still not built:** searching ingredient names (decision 3).

## 2026-12-19

- Did: built the feature. `lib/recipes/schema.ts` gains
  `MAX_TIME_STOPS`, `MAX_QUERY_LENGTH` and `recipeFiltersSchema`; `app/recipes/_components/` gains
  `filters.ts`, `RecipeBrowser`, `FilterControls`, `RecipeGrid` and `RecipesShell`; `page.tsx` wraps
  the browser in a `Suspense` whose fallback is the full grid. `components/ui/popover.tsx` added via
  the shadcn CLI — which wrote `import { cn } from "cn"` and installed an unrelated npm package
  named `cn`; the import was corrected to `@/lib/utils` and the package removed.
- Settled open questions: the URL is written debounced (250 ms), not per keystroke; the sheet/popover
  breakpoint is `md`, width only.
- Corrected the plan: the boundary renders on the server per request (the navbar reads cookies), not
  in the browser only — a shared filtered link arrives filtered. The tags slot generalises matching
  only; `filters.ts`' header lists every place a tags filter touches.
- Review: four read-only review agents (caching, correctness, UX, invariants). Fixed from it:
  `replaceState` rate limits eating keystrokes (now debounced, and the sync compares the address bar
  with the last string written, not with state); a half-emoji left by the `q` cap crashing
  `encodeURIComponent`; the duplicated length cap; focus lost when a chip removes itself; small ✕
  hit areas; a one-frame stale flash on Activity reveal (now a layout effect); the missing
  `useSearchParams` entry in docs/rendering-and-caching.md. Left: a mobile sheet stays open if the
  viewport crosses `md` while open (rare; Esc closes it).
- Verified: lint, typecheck, format:check; 27 scripted checks of `filters.ts` and the schema;
  `npm run build` with every card in `.next/server/app/recipes.html`, and a request for
  `/recipes?difficulty=hard` streaming the filtered result in the same response; a 48-check
  end-to-end pass in a headed browser (search, fast typing, accents, popover chips and slider by
  keyboard, chips, reload, empty states, invalid and half-emoji URLs, Back from a recipe, nav-link
  reset, mobile sheet discard/apply), with no RSC requests while typing and no console errors.
- Also: CLAUDE.md's Caching & rendering section gains a `useSearchParams()` bullet (asked for by
  the user after the invariants review suggested it).
- Next: search-match highlighting remains an open question; merge to develop when ready.
