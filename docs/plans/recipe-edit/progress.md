# Progress: Recipe edit

<!-- Living log. Append newest entries at the top:
     ## YYYY-MM-DD
     - Did: <what changed> (<sha>)
     - Verified: <how>
     - Next: <what remains> / Blocked: <on what>
-->

## 2026-12-19 — end-to-end pass

- Verified in `next dev` (Playwright, headed, signed in) on one test recipe, `e2e-testrecept`
  (id 27), deleted afterwards along with the leftover `testrecept-bewerken` (id 26):
  - Entry points: the manage row's ✎ and the preview page's Edit both open `/admin/edit/27`; the
    sidebar marks Manage Recipes active.
  - On load: "Editing “…”", status badge and link, all ✓ green, Review & Save reachable, no Start
    over, no "Unsaved changes".
  - Change dots: Details, Ingredients and Steps each get "Changed" on edit and lose it when the
    value is put back. The publish switch puts it on Review, which settles the plan's open question.
  - Discard: Keep editing is the default and keeps the changes; Discard restores the loaded values
    on Details with no dots. The "Leave site?" listener is armed while anything is changed and
    disarmed after Discard (checked with a synthetic `beforeunload`; the real prompt was seen during
    the autosave upload test, same listener).
  - Save: "Draft | Live" and "Save changes"; lands on the preview with "Changes saved"; same id,
    children replaced, new cover referenced. Reopening the editor shows the saved values.
  - An emptied step: amber banner, ✓ gone, the server refuses with "Every step needs an
    instruction." and the row is unchanged. Renaming to "Pom": "already taken" on Details, Save
    disabled. `/admin/edit/abc`, `0`, `-3`, `999999`, `12abc` all render the 404 page.
  - Photos: replacing the cover removed no file from the bucket; `deleteRecipe` removed the live one.
  - **Autosave isolation:** a half-written create draft stayed byte-identical in `localStorage`
    through every edit, Discard, save, publish, rename and delete above.
  - Redirects: publish → rename to `…-b` → Details line, Review pill and "The old address now
    redirects here" toast; history row `e2e-testrecept → 27`; the browser lands on `…-b`;
    `curl -A bingbot` gets **308** to `…-b`; a plain browser UA gets 200 with the meta refresh;
    Googlebot gets 200 (decision 13). Renaming back deletes the reclaimed row and records `…-b`, with
    no loop. As a draft: a rename records nothing and shows no redirect line or pill, and `…-b` stops
    redirecting for visitors; republishing from Manage brings back its 308. Delete cascades the history.
  - Unsaved edit + publish toggle on Manage → the editor remounts from the database, without a
    prompt (the edge decision 11 accepts).
  - `npm run build` passes, including `/admin/edit/[id]` (it had not been run for this feature).
- Found:
  - **A stale save error outlives its cause.** `ReviewPanel` shows `state.error ?? slugTakenMessage`,
    and `state` only changes on the next submit. After a refused save, fixing the field — or
    Discard — leaves "Every step needs an instruction." under Save. Renaming to a taken title then
    shows that stale message instead of the taken one, though Save is correctly disabled. Create
    has the same precedence; Discard makes it easier to reach.
    **Fixed the same day (uncommitted):** the action wrapper stamps a returned error with the
    payload string it refused, and the wizard passes Review a `saveError` only while that string
    still equals the payload on screen (`payloadJson`, which is also what the hidden input
    submits). Verified on Pom (id 22) with refused saves only, so no row changed: the message goes
    when the step is refilled and on Discard, returns when the refused payload is restored, and
    a rename to "Erwtensoep" afterwards shows "already taken" with Back to Details.
  - **Missing recipes answer 200, not 404** — pre-existing, not from this feature.
    `generateMetadata` returns `{ title: "Recipe not found" }` instead of calling `notFound()`, so
    even Bingbot gets a 200 "soft 404" (with `noindex`) for a slug that never existed.
  - `next dev` only: every request with a bingbot UA logs `InvariantError: Route "/recipes/[slug]"
did not produce a static shell`, for ordinary recipes too. The page is still correct, and
    `next start` on the same build logs nothing. Next's own bug; ignore in dev.
  - The dev server's Turbopack panicked once mid-pass ("task is missing in memory or persistent
    storage"); a restart fixed it.
- Not verified: the six-day "edit open too long" warning (needs a faked clock).
- Two unreferenced webp files from the pass (`3ee00bff…`, `d8622451…`) stay in the bucket until
  the sweep collects them on or after 2026-12-26; the second is a double upload made by the test
  harness, not the app.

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
