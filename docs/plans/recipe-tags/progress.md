# Progress: Recipe tags

<!-- Living log. Append newest entries at the top:
     ## YYYY-MM-DD
     - Did: <what changed> (<sha>)
     - Verified: <how>
     - Next: <what remains> / Blocked: <on what>
-->

## 2026-12-23 — status, checked during the docs audit

- **Status: shipped.** Committed as `4e5c5fc` and merged to `develop` and `main` on 2026-12-20, which
  closes the "Next" below.

## 2026-12-20

- Did:
  - Built the whole plan on `feat/recipe-tags` (uncommitted).
  - Migrations `20261220120000_recipe_tags.sql` and `20261220120100_save_recipe_tags.sql` were
    pushed to the live database, and their self-checks passed. `types/database.ts` was regenerated.
  - `recipe_tags` grants `authenticated` select, insert and delete only. It needs no update, since
    `save_recipe()` replaces its rows wholesale; the plan's grants table was corrected to match.
  - Tagged the one meat-free recipe in the box, Poffertjes, as Vegetarian through the edit wizard.
    Every other recipe has meat, bacon or chicken, and none is vegan.
- Verified:
  - `tsc`, `lint`, `format:check` and `npm run build` pass. The `/recipes` static shell still holds
    all seven recipes.
  - End to end in the Playwright MCP browser:
    - **Built-in tags:** Vegetarian and Vegan are locked, and duplicate "VEGAN" is refused with
      "(built in)".
    - **Tag management:** create, case-only rename and delete all work. The delete confirm counts
      the recipes, and the delete cascades to them.
    - **Wizard picker:** Vegan holds Vegetarian; unticking Vegan frees it. Save goes through
      `save_recipe`.
    - **Cards:** the corner leaf shows on the Poffertjes card.
    - **Filter:** `?tag=` works with AND across two tags. Unknown or uppercase slugs are dropped.
      Dead-end chips are hidden.
    - **Recipe page:** the Vegetarian badge sits beside the difficulty, and ordinary tags render as
      chips that link to the filter.
    - **Visibility:** `anon` sees no tags until a published recipe carries one.
  - Five review agents ran: invariants, correctness, caching, data and UX. Fixed from them:
    - The tag-chip ✕ had no accessible name.
    - Middle-clicking "Manage tags" did not refresh the picker on return.
    - A stale `?tag=` survived a tag rename or delete followed by Back, which emptied the grid. Now
      pruned, and re-verified in the browser.
    - Docs had gone stale: the permission-model rebuild section, the `using (true)` rule in
      CLAUDE.md, the `/admin/create` boundary now being required, and the sanitiser carve-out.
- Next: commit and merge into `develop`. The test tags created during the run were deleted again,
  so the live database holds only the two built-in tags and `poffertjes → vegetarian`.
