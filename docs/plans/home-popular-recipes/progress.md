# Progress: Home — popular recipes, "Chique's hand"

<!-- Living log. Append newest entries at the top:
     ## YYYY-MM-DD
     - Did: <what changed> (<sha>)
     - Verified: <how>
     - Next: <what remains> / Blocked: <on what>
-->

## 2026-12-18 — built and shipped to production (merged develop → main)

- **Did:**
  - **Back end.** Migration `20261218145507_recipe_views.sql` is pushed to production and
    `types/database.ts` regenerated. `getPopularRecipes()` is added to `lib/recipes/queries.ts`.
    `RecipeViewBeacon` is added to `/recipes/[slug]`. CLAUDE.md, `permission-model.md` and
    `database-workflow.md` now record the `record_recipe_view` exception.
  - **Front end.**
    - `RecipeCardFace` is extracted, with `CARD_FRAME` exported as the contract both wrappers apply.
    - `RecipeCard` is now the grid wrapper.
    - `app/_components/ChiquesHand.tsx` is added and wired into `app/page.tsx`.
    - `globals.css` gains `--hand-lift`/`--hand-lean` (`inherits: true`), the `fan:` custom variant
      and `--paper-red`.
  - **Decision 7 amended:** only the top-right rank corner remains.
- **Deviations from the plan:**
  - The shadow deepens with `--hand-lift` rather than switching on hover.
  - A lifted card ignores its lean.
  - The swipe-row tilt goes through a `--swipe-tilt` variable, because an `nth-child` rotate
    outranked the fan's own.
  - The footprint padding is `fan:px-[21rem] pt-24 pb-28`, tuned by eye.
  - Only one `cacheLife` runs per call: hours on success, minutes on rpc error.
- **Branch:** based on `fix/permission-drift`, because production already had its migration and
  `db:push` refused without it. `develop` was merged in (1813dcb). Merging this branch also brings
  in that fix's two commits.
- **Verified:**
  - typecheck, lint and format:check are clean.
  - `npm run build` passes, and `/` revalidates every 1h.
  - Live ACLs: `recipe_views` is read-only for anon and authenticated. Only `record_recipe_view` is
    definer.
  - In a headed browser:
    - `/recipes` is 0-pixel-diff before and after the extraction, in light and dark;
    - the hover lifts straight up with no flicker at the lower edge;
    - a click in the lifted-out strip opens the recipe;
    - Tab goes through all five in order;
    - hover on one card and focus on another don't strobe;
    - widths 1440, 1280, 1100 and 390 were checked.
- **Next:**
  - After deploy, open a recipe on production and confirm today's `recipe_views` row increments.
    This also proves Vercel exposes `NEXT_PUBLIC_VERCEL_ENV`; if it doesn't, the beacon silently
    counts nothing. Then press Back and confirm the count doesn't increment again.
  - Untested: the repeat-to-five case and a card without a photo. All seven live recipes have photos.
  - Open for the owner: about 200px sits between the hero and the hand at `xl`. `pt-8` on the
    section would tighten it.
