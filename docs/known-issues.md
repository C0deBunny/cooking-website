# Known issues

Things found and deliberately not fixed yet. Each entry records what is wrong, why it was deferred,
and what fixing it would take — so a later session doesn't have to rediscover it.

**Numbers are permanent IDs.** Code comments and other docs cite entries by number, so an entry is
never renumbered. Resolved entries keep their struck heading as a record. Entries 1 and 5 were
dropped on 2026-12-18 as not worth tracking, and their numbers stay unused. Their substance now
lives in [database-workflow.md](database-workflow.md) (non-deferrable ordering constraints) and
[image-storage.md](image-storage.md) (storage drift and the by-hand bucket query).

**As of 2026-12-23 every entry is resolved.** Some still list residual limits, so read an entry before
changing the code it names.

Companion to [database-workflow.md](database-workflow.md).

Two larger topics have their own docs rather than an entry here:
[image-storage.md](image-storage.md) (the bucket, its policies, the path convention and the orphan
sweep — built, with its residual risks) and [permission-model.md](permission-model.md) (the two-role
model, and what a rebuild would take).

## 2. ~~One refresh empties the recipe wizard~~ — RESOLVED

- **Found:** 2026-08-01, designing `/admin/create` — a scope cut, not a discovery
- **Resolved:** 2026-12-18, by `docs/plans/wizard-draft-autosave/`
- **Status:** **fixed for reloads in the same browser.** The draft is mirrored to `localStorage` as
  it is typed and restored automatically, with a toast, the next time the wizard opens.
- **Where:** `app/admin/_components/recipe-wizard/persist.ts`, `RecipeWizard.tsx`,
  `StartOverDialog.tsx`

Kept as a record. The draft lived in `useState` and nothing else — no autosave, no `beforeunload`,
no Save Draft button — so a refresh or a closed tab threw away four steps of typing. Decisions 13
and 14 of `docs/plans/admin-create-wizard/decisions.md` made that a deliberate scope cut.

**This entry also claimed a sidebar click lost the draft. That stopped being true** when the app
moved to Next 16's `cacheComponents`: a page you leave is hidden by React's `<Activity>`, not
unmounted, so its state survives in-app navigation. Verified in the browser on 2026-12-18 — the
draft survived sidebar links, Back/Forward and visits to four other routes. The real gap was page
reloads only. See [rendering-and-caching.md](rendering-and-caching.md).

**What shipped:** one versioned, zod-validated `localStorage` entry, written on every change and
read once on load, with restored values run through the keystroke sanitisers. It is cleared on
three events only: a successful save — recognised by the action wrapper seeing the redirect to
`/admin/preview/`, so a dead session's redirect to `/` or a failed action keeps the draft — Start
over (a header button behind a confirm dialog, which leaves the draft's photos to the orphan sweep
rather than deleting them), and expiry. The browser's "Leave site?" prompt is armed only while a
photo uploads.

**The residual limits:**

- **Per browser only.** No database table, so a draft does not follow you to another device or
  browser, and clearing site data loses it.
- **It expires six days after the draft was started**, not last edited, because the orphan sweep
  deletes unreferenced photos at seven days and a stored draft is not a reference. A recipe drafted
  on and off for over a week loses its draft, with a toast saying so. Expiry is checked on read, so
  a wizard left open past six days keeps its draft and only warns, on each reveal, that its photos
  may have been cleaned up.
- **One key shared by every tab.** Two wizard tabs both restore the same draft and the last one to
  change wins.
- **A save whose response is lost leaves its draft behind.** It restores next time, and the slug
  check flags the title as taken. The same happens if a Next upgrade changes the redirect `digest`
  format the clearing matches on — it fails toward a leftover draft, never a lost one.
- **A photo mid-upload at reload is dropped.** The upload died with the page, so a busy (or failed)
  photo restores as no photo, and a toast names it so it can be added again.

**Rejected on the way**, for the record: a "restore draft?" prompt (restoring before anything can be
typed removes the question of what a restore does to a wizard already in use); `beforeunload` alone
(saves nothing); `sessionStorage` (dies with the tab); a database draft (a new table and grants for
cross-device drafts the then desktop-only admin could not use; that half of the reason expired on
2026-12-20, when `/admin` started working on phones, issue 6). A real Save Draft button stays rejected
for its id trap — a recipe has no id until its first save, so a button that saves and stays has to
thread the returned id back into the draft, or the second click inserts a second recipe or trips
23505 on the slug. That is why `saveRecipe` redirects rather than returning. Decisions 1–12 of
`docs/plans/wizard-draft-autosave/decisions.md`.

## 3. ~~`recipe_images.sort_order` is not unique per recipe~~ — RESOLVED

- **Found:** 2026-08-01, same pass
- **Resolved:** 2026-08-01, in the migration written the same day
- **Status:** **fixed.** `20260801145317_recipe_content_fields.sql:72` adds
  `constraint recipe_images_recipe_id_sort_order_key unique (recipe_id, sort_order)`.
- **Where:** `recipe_images`

Kept as a record. Gaining the constraint put images under the same non-deferrable ordering
constraint as steps and ingredients, which `save_recipe()`'s wholesale replace makes harmless — see
[database-workflow.md](database-workflow.md).

**The original gap**, for context: `recipe_steps` and `recipe_ingredients` were each unique on
`(recipe_id, <ordering column>)` from the start, while `recipe_images` was unique on
`(recipe_id, storage_path)` only — which prevents the same file being attached twice but says nothing
about position. Two images could hold `sort_order = 0`, and `sort_order` defaults to `0`, so
inserting several images without setting it explicitly was the easy path into exactly that state.

All three child tables are now unique on their ordering column, so that is the correct wording for
`CLAUDE.md` and [database-workflow.md](database-workflow.md).

## 4. ~~Orphaned files accumulate in the `recipe-images` bucket~~ — RESOLVED

- **Found:** 2026-08-06, designing the recipe-images work — an accepted cost, not a discovery
- **Resolved:** 2026-08-09, by `docs/plans/orphan-image-sweep/`
- **Status:** **collected automatically.** `lib/images/sweep.ts` runs from `after()` at the end of
  `saveRecipe` and `deleteRecipe` — the two events that can have caused a leak — lists the bucket,
  asks `unreferenced_image_paths()` which paths nothing references, and removes up to 25 of them
  oldest-first. It needs no new credential and no new endpoint because `after()` runs inside the
  request's own auth context.
- **Where:** `lib/images/sweep.ts`,
  `supabase/migrations/20260809202910_unreferenced_image_paths.sql`, `lib/recipes/actions.ts`

> **The residual cost does not vanish with this entry.** An orphan lives for at least seven days
> (the age floor, which exists so a second open wizard tab's photos are never deleted out from
> under it), nothing is collected at all if the owner never writes again, and a broken sweep looks
> exactly like a working one — there is no page and no heartbeat. That caveat, and the probe that
> is the only way to check it, live in [image-storage.md](image-storage.md) under question 7.

Kept as a record of what the problem was, and of which fixes were rejected on the way to this one.

Photos are uploaded the moment they are cropped, so the file exists before the recipe does. Nothing
reconciled the bucket against the rows, and there are three ways a file ends up referenced by
nothing:

- **An abandoned wizard session.** Upload a photo, close the tab, and the object stays. The ✕
  control deleted its file immediately, so this narrowed to "closed the tab" — a handful of files a
  year for a single-owner site. (Since 2026-12-19 the ✕ deletes nothing and leaves the file to the
  sweep; see `docs/plans/recipe-edit/` decision 2.)
- **A replaced image, once an edit path exists** (it has since 2026-12-19). `save_recipe()`
  replaces `recipe_images` wholesale, and Postgres has no idea the bucket exists.
- **A storage failure during a delete.** `deleteRecipe` removes files best-effort and never fails
  on it, deliberately: the recipe genuinely was deleted, so reporting otherwise would be false.
  Nothing surfaces the leak.

`beforeunload` cleanup was rejected — browsers do not guarantee the request lands, and it would fire
on a deliberate refresh too, deleting files from a session the user was about to resume. It stayed
rejected; so did an admin page with a sweep button, and every scheduled variant (Vercel Cron, an
Edge Function, `pg_cron`) — all three run with nobody signed in, so all three need a service-role
key. Decisions 1 and 5 of `docs/plans/orphan-image-sweep/decisions.md`.

**The fix that shipped** is the sweep this entry described: list the bucket, diff against
`recipe_images.storage_path ∪ recipe_steps.image_path`, delete what nothing references — triggered
by the writes that create the leak rather than by a screen.

> ⚠ **Only objects older than the age floor are candidates.** A file uploaded thirty seconds ago by
> a wizard that is still open is unreferenced but _not_ orphaned, and a naive diff would delete a
> photo out from under a live editing session. The 24 hours guessed here became **seven days** in
> `MIN_AGE_MS`: the floor's only cost is how long an orphan lingers, which nothing observes, and its
> benefit is never breaking a live recipe.

The sweep's `.list()` needs the `select` policy on `storage.objects` that
`20260808140816_recipe_images_storage.sql` grants — see [image-storage.md](image-storage.md). That
policy was missing live until 2026-12-15 (issue 9 below), so the sweep had been listing an empty
bucket and collecting nothing. Its anti-join has a second dependency, recorded in the migration
itself: it is `security invoker`, so it is only correct while `authenticated` can read
**every** row of `recipe_images` and `recipe_steps`. Narrow either SELECT policy and unreadable rows
start reporting as unreferenced.

## 6. ~~`/admin` on a phone~~ — RESOLVED

- **Found:** 2026-08-06, designing the recipe-images work
- **Resolved:** 2026-12-23. The layout on 2026-12-20, by `docs/plans/mobile-friendly/`; the cropper by
  the touch fix below
- **Status:** **fixed, and the cropper is confirmed on the owner's phone.** The rail
  turns into a ☰ drawer below `md`, the recipe table folds to priority columns and a ⋯ menu, and the
  wizard's stepper, ingredient and step rows reflow below `sm`. Measured at 360/390/768px, no admin
  page scrolls sideways. `PreviewRail` stays hidden below 1024px (the Review step shows the same
  article full-width, so nothing is lost).
- **Where:** `recipe-wizard/CropDialog.tsx`, `recipe-wizard/PreviewRail.tsx`

Kept as a record. It mattered because **the photos come from a phone**: the upload pipeline compresses in the browser
precisely because a phone photo is 4–12MB.

**The cropper did fight the browser.** The owner tried it with a finger on 2026-12-23. The stage
handled pointer events but never set `touch-action`, so the browser took each drag for a scroll and
fired `pointercancel` after a few moves. It also tracked a single pointer, so a second finger made the
photo jump. Fixed the same day, the way `react-easy-crop` does it:

- `touch-none` (`touch-action: none`) on the stage. `cropperjs` and `react-image-crop` ship this too.
- A non-passive `touchmove` listener that calls `preventDefault()`, as a backstop for iOS Safari.
- Two-finger pinch zoom, anchored on the midpoint of the fingers.

Checked with emulated touch in desktop Chromium: a 60px drag moves the photo 60px, and with the fix
switched off the same drag is cancelled after 3 moves. The owner then confirmed it on a real phone,
on production, the same day.

## 7. ~~An existing recipe cannot gain a cover photo~~ — RESOLVED

- **Found:** 2026-08-08, re-checking decision 23's assumption that pre-image recipes shrink over time
- **Resolved:** 2026-12-19, by `docs/plans/recipe-edit/`
- **Status:** **fixed.** A saved recipe opens in the same four-step wizard at `/admin/edit/[id]` —
  from the ✎ on a manage row or the Edit button on the preview page — and Save writes back over the
  same recipe through `save_recipe()`'s update branch. A pre-image recipe gains its first cover by
  being edited.
- **Where:** `app/admin/edit/[id]/page.tsx`; `recipe-wizard/RecipeWizard.tsx` and `draft.ts`
  (`fromRecipe()`); `supabase/migrations/20261218232626_recipe_slug_history.sql`

Kept as a record. The wizard was create-only. `app/admin/` held create, manage, preview and tags,
and the only write actions were `saveRecipe`, `togglePublished` and `deleteRecipe` — so the recipes
that existed before photos did could not receive one without being deleted and retyped, which would
have changed live URLs.

The consequence was that those recipes were **permanently cover-less** on `/recipes`, and the grid
stayed mixed indefinitely. Since 2026-12-17 a cover-less recipe renders as a **text-only card**: no
image block at all, a larger handwritten title and the description on ruled lines. Grid rows
stretch, so a text-only card beside a photo card takes the same height and the ruled lines fill it.
That replaced the slug-tinted letter tile (`tileColor`, now deleted) that was the look here from
2026-08-08. Either way it was accepted knowingly: a cover-only edit affordance would have reversed
the recipe-images plan's create-only non-goal, and the cover-less card is designed to look like a
finished card rather than like a gap. **That card is still how a cover-less recipe renders** — the
grid stays mixed until each old recipe is actually given a cover.

This entry predicted that the draft shape made a real edit path wiring rather than a rewrite. It
held: apart from the slug history, edit was UI-only.

**What shipped:** a full edit, not a cover-only affordance — one wizard in two modes, with every step
open, a dot on each step whose part of the payload changed, "Discard changes", and the browser's
"Leave site?" prompt while anything is changed. The URL cost above is gone too: the address still
follows the title, but `recipe_slug_history` records every slug a recipe gives up and
`/recipes/[slug]` redirects an old one to the current address. And the wizard no longer deletes any
photo file — on edit, the file being dropped is one the live recipe still shows until the save.

**The residual limits:**

- **No lock against two tabs.** Open the editor, flip the publish switch on Manage in another tab,
  then save the edit, and the switch flips back. recipe-edit decision 3 says how to fix it if it
  bites — a `version int` column, never `updated_at`.
- **No autosave for edits.** In-app navigation keeps an edit (Activity), but a crash or a closed tab
  past the "Leave site?" prompt loses it. Create's autosave is untouched, and edit mode never touches
  its stored draft.
- **Child row ids change on every save**, because `save_recipe()` still replaces ingredients, steps
  and images wholesale. Nothing references them today.
- **A replaced or removed photo stays in the bucket for at least seven days**, until the sweep's age
  floor passes and a later save or delete runs it.

Decisions 1–13 of `docs/plans/recipe-edit/decisions.md`.

## 8. ~~`Separator` renders 0px unless the caller supplies a border~~ — RESOLVED

- **Found:** 2026-08-10, measuring the publish bar's divider during the review-and-publish revamp
- **Resolved:** 2026-12-18, by restoring `@import "shadcn/tailwind.css"` in `app/globals.css`
- **Status:** **fixed**, and the cause was wider than this entry's title.
- **Where:** `app/globals.css`; the workarounds removed from
  `components/feature/layout/navbar/Navigators.tsx` and `recipe-wizard/ReviewPanel.tsx`

`Separator`'s classes are `data-horizontal:h-px data-vertical:w-px …`. Without a definition,
Tailwind reads `data-horizontal:` as the bare attribute selector `[data-horizontal]`, which radix
never sets (it sets `data-orientation`), so every `<Separator>` got `height: 0` or `width: 0` and
painted nothing. Callers worked around it by adding `border-l border-border` themselves.

This entry first blamed the generated file and proposed a `shadcn` re-add. The file was fine.
`shadcn/tailwind.css` defines `data-horizontal`, `data-vertical`, `data-open`, `data-closed`,
`data-active` and friends as custom variants mapped onto radix's real attributes, and every component
in `components/ui/` is written against them. `shadcn init` adds the import. It was deleted on
2026-03-14 as "unused" (commit `177f9a4`), when the `shadcn` package was not installed and the import
could not resolve. So `Separator` was the visible symptom of something broader: dialog, select and
tooltip open/close animations and tabs/toggle-group orientation styles were dead too, and
`components/ui/sidebar.tsx` was hand-patched to omit `data-active="false"` for the same reason.
That patch is now unnecessary but harmless. The comment in `globals.css` exists so the line is
not "cleaned up" a second time.

## 9. ~~Live permissions had drifted from the migrations~~ — RESOLVED

- **Found:** 2026-12-15, auditing every policy and grant on the hosted project against the
  migrations and [permission-model.md](permission-model.md)
- **Resolved:** 2026-12-15, by `20261215214044_tighten_grants_restore_storage_select.sql`
- **Status:** **fixed once that migration is pushed.** Confirm with
  `select version from supabase_migrations.schema_migrations order by version desc limit 1`. The
  migration checks its own result and rolls back if the grants or policies are not as stated.
- **Where:** `storage.objects` policies; table privileges on all four recipe tables; default
  privileges on schema `public`

The twelve RLS policies on the recipe tables were exactly as written. Two layers around them were
not:

- **The `select` policy on `storage.objects` was missing**, while the migration that creates it was
  recorded as applied. That broke every storage delete without an error: the wizard's ✕,
  `deleteRecipe`'s file cleanup and the orphan sweep all reported success and removed nothing.
  [image-storage.md](image-storage.md) explains why a delete needs `select`. Whether the policy was
  removed in the dashboard or added to the file after the push is not recoverable. At the time, 8
  of the bucket's 11 files were unreferenced and past the sweep's seven-day floor. That fits this
  cause but does not prove it, because no recipe had been saved since 2026-08-08 to trigger a sweep.
- **`anon` held every table privilege** (`arwdDxtm`), not the `select` the initial migration grants.
  Supabase's default privileges on `public` grant ALL to `anon` and `authenticated`, and `grant`
  only adds, so the explicit grants never narrowed anything. RLS was correctly refusing every
  anonymous write on its own, and TRUNCATE (which RLS does not govern) is not reachable through
  PostgREST, so no exploit is known. What failed was the second layer the docs relied on. The trap
  is written up in [permission-model.md](permission-model.md).

**Why neither surfaced on its own:** nothing compares the live catalog to the migrations unless
someone runs `npm run db:diff` / `npm run db:diff:storage`, and the default engine does not see grants
or storage drift at all (see the drift section of [image-storage.md](image-storage.md)). The by-hand checks are the `pg_policies` query in
[image-storage.md](image-storage.md) and the `relacl` query in [permission-model.md](permission-model.md).

**Left alone, deliberately:** `public.rls_auto_enable()` and its event trigger `ensure_rls`, which
switch RLS on for any new table in `public`. Supabase installed them, not a migration, so they are
drift in the strict sense. They are harmless, though: an `event_trigger` function cannot be called
through the API. They are also helpful, so they stay unless `db:diff` starts reporting them.

## 10. ~~`components/ui/dropdown-menu.tsx` carries a hand edit that a re-add will undo~~ — RESOLVED

- **Found:** 2026-12-20, adding the menu for the mobile recipe table
- **Resolved:** 2026-12-23, by moving the project onto shadcn's `cn` package (`npx shadcn migrate cn`)
- **Status:** **fixed.** `lib/utils.ts` now re-exports `cn` from the `cn` package, and `clsx` and
  `tailwind-merge` are gone from `package.json`. A component that imports `cn` from `"cn"` and one
  that imports it from `@/lib/utils` get the same function, so `npx shadcn add` output needs no
  hand edit.
- **Where:** `lib/utils.ts`, `package.json`

Kept as a record. The shadcn registry writes `import { cn } from "cn"` and adds the `cn` npm package
(a compiled replacement for `clsx` + `tailwind-merge`) as a dependency. This entry treated that as a
dropdown-menu problem. In fact **every component the registry serves does it**: a 2026-12-23 dry run
of button, dialog, select, sheet and popover showed the same import. It had already happened once
before, to `popover.tsx` in `docs/plans/recipes-search-filter/`. Each `shadcn add` meant a hand
edit, and forgetting one would not have failed anything. `cn` was already in `node_modules` as a
dependency of the `shadcn` CLI, so a stray `from "cn"` passed typecheck, lint and build, and
quietly added a second class-merging implementation to the app.

**How the switch was checked.** `cn` merges conflicts slightly differently. `tailwind-merge`
treats `sr-only`, `truncate` and `place-items-*` / `place-content-*` as overriding the padding,
size, overflow and alignment classes they imply, and drops those; `cn` keeps them. Three checks
showed this changes nothing the site renders:

- The old and new merge give identical output for all 199 `cn()` calls in the repo, with every
  conditional class switched on at once.
- The only cross-component override that differs is `<SheetHeader className="sr-only">` in
  `components/ui/sidebar.tsx`'s mobile branch. That branch is unreachable, because `AdminSidebar`
  passes `collapsible="none"`, and the element is hidden either way.
- In the production build, the 544 distinct class attributes rendered on every public page and
  every admin page and wizard step (create and edit) are identical under the old merge.

**The trap now:** `clsx` is still installed, as a dependency of `class-variance-authority`. So
`import { clsx } from "clsx"` would compile without being a dependency of this project. Use `cn`.
`dropdown-menu.tsx` and `popover.tsx` still import from `@/lib/utils`. That is harmless, and
changing them back would be churn.
