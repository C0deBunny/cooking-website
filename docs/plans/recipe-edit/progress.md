# Progress: Recipe edit

<!-- Living log. Append newest entries at the top:
     ## YYYY-MM-DD
     - Did: <what changed> (<sha>)
     - Verified: <how>
     - Next: <what remains> / Blocked: <on what>
-->

## 2026-12-19

- Did: built the whole plan, uncommitted on `feat/recipe-edit`.
  - Server and routes: `getRecipeForEdit`, `isSlugTaken`/`checkSlugTaken` with `exceptId`,
    `getSlugRedirect`, the redirect in `/recipes/[slug]`, `/admin/edit/[id]`, the ✎ link, the
    preview page's Edit button, and the sidebar match.
  - Wizard edit mode: `fromRecipe`, `toPayload(draft, saved)`, `changedSteps`, the header,
    Discard, the step dots, the Draft | Live save bar, and the redirect notes. The immediate photo
    deletes are removed.
  - The migration and the docs.
- Found during the build, and fixed:
  - `toPayload` always sent `notes: null`, so every edit save would have erased a recipe's notes.
    It now passes the saved notes back.
  - The slug-history trigger recorded slugs given up as a draft, which leaked working titles once
    the recipe was published. A draft taking an old slug also deleted that slug's redirect. Both
    rules now key on `published`; see the migration comment and the amendment to decision 4.
  - The cached "no redirect" answer had no short lifetime on error.
  - An edit left open past the sweep's seven-day floor had no warning. It now gets the same toast
    as a stale create draft.
  - Plain Googlebot is not an HTML-limited bot, so verify the 308 with Bingbot (decision 13).
- Verified:
  - `npm run lint` and `format:check` pass.
  - `tsc` is clean apart from the three expected `getSlugRedirect` errors, which wait on the types.
  - Five review agents (correctness, invariants, caching, data, UX) read the full diff. They found
    the trigger, cache-lifetime and expiry problems; the build agents found the notes and Googlebot
    ones.
- Browser, partial (`next dev`, Playwright):
  - Create-mode autosave passed: the draft was stored as typed, came back after a reload with
    "Picked up where you left off" on the stored step, and was cleared after a successful save.
  - Saving a new recipe still redirects to the preview, and the sweep ran after it.
  - Not reached: every dynamic route 500'd with
    `WorkerExitError: Next.js static paths worker exited with code: 3221225794` (0xC0000142), the
    dead-worker case CLAUDE.md warns about. Not the code: `/admin/create` rendered from the same
    server. Edit mode needs a dev-server restart.
  - An unpublished test recipe, `testrecept-bewerken`, is in production. Delete it after the pass.
- Pushed `20261218232626_recipe_slug_history.sql` with the owner's go-ahead (`db:push -- --yes`;
  the CLI refuses a production migration in agent mode without it), then ran `npm run db:types`.
  `tsc` and lint are now clean. Live check: 2 policies, the trigger present, `anon` holds no insert,
  0 history rows, and the latest migration is `20261218232626`.
- Next:
  - A manual pass in `npm run dev`, on one unpublished test recipe that is deleted afterwards:
    edit, rename, Discard, the leave prompt, Save, the old URL redirecting, and `curl -I -A Bingbot`
    on the old URL.
