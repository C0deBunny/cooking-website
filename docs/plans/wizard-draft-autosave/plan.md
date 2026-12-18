# Plan: Wizard draft autosave

## Goal

Close [known issue 2](../../known-issues.md): a refresh, a closed tab or a browser crash no longer
throws away a half-written recipe in `/admin/create`. The draft is kept in the browser as it is
typed and comes back by itself the next time the wizard opens, until the recipe is saved, the
owner clicks Start over, or the draft is six days old.

## Non-goals

- **Drafts across devices or browsers.** No database table, no server action. A draft lives in the
  browser it was typed in.
- **A Save Draft button.** Decision 13 of [admin-create-wizard](../admin-create-wizard/decisions.md)
  stands; the publish switch on Review is still how "save as unpublished" is expressed.
- **Coordinating two wizard tabs.** One storage key; the last tab to change wins (decision 11).
- **An autosave indicator.** Nothing on screen says "saved" while typing (decision 7).
- **An edit route.** That is [known issue 7](../../known-issues.md); nothing here hydrates a saved
  recipe into the wizard.

## Context

Read `CLAUDE.md`'s "The recipe wizard" and "Caching & rendering" sections first. The rules there all
still hold: step is client state, only Review has a `<form>`, each ✓ is the step's own `safeParse`,
the draft holds a photo _path_ and never a `File`, and upload write-backs go through `replaceById`.

What is specific to this change:

- **Next 16 already covers in-app navigation.** Under `cacheComponents`, a page you leave is hidden
  with React's `<Activity>` rather than unmounted (`node_modules/next/dist/docs/app/guides/preserving-ui-state.md`).
  Verified in the browser on 2026-12-18: the draft survived sidebar links, Back/Forward and four
  other routes. So the gap is **page reloads only** — refresh, closed tab, crash. The known-issues
  entry still claims a sidebar click loses it; that is out of date.
- **A successful save does not simply leave the page.** `saveRecipe` ends in `redirect()` to
  `/admin/preview/[slug]`, and Next delivers a server-action redirect as a rejected action:
  `RedirectErrorBoundary` catches it and _remounts_ the calling subtree inside the page's Activity
  (`next/dist/client/components/router-reducer/reducers/server-action-reducer.js` — "the error
  boundary will remount the tree"). So "clear when the wizard goes away" races the fresh copy, which
  can read storage before the old copy's cleanup empties it. Nor is a redirect proof of success:
  `requireUser()` in `saveRecipe` redirects to `/` when the session has died, and a rejected action
  (an `UnrecognizedActionError` after a deploy, a 5xx) is rethrown by `useActionState` into
  `app/admin/error.tsx`, which unmounts the wizard just the same.
- **Effects re-run when Activity reveals a hidden page**, and twice on mount under Strict Mode. Any
  once-only work (the restore toast) needs a ref guard, not just an empty dependency array.
- **The draft is already JSON-safe**: strings, a boolean, and the `StepImage` union, which holds
  a storage path when done. `StepDraft.id` survives a round trip, which keeps `replaceById` sound.
- **Photos are uploaded the moment they are cropped**, and `lib/images/sweep.ts` deletes files
  nothing references once they are seven days old (`MIN_AGE_MS`). A stored draft is _not_ a
  reference — the sweep only sees the database.
- **`<Toaster>` is already mounted** in `app/admin/layout.tsx`, and `ImageField` already uses
  `toast` from `sonner`.
- **The wizard renders on the server too.** Reading `localStorage` during that render is
  impossible, and reading it during the client's hydrating render would mismatch the server HTML.

## Approach

Mirror the draft into `localStorage` on every change and read it back once when the wizard first
mounts on the client — no prompt, it simply comes back (decision 2), with a toast saying so
(decision 6).

**Reading.** The wizard renders a skeleton until it is running on the client (a
`useSyncExternalStore` "is client" check), then mounts the real wizard, whose lazy `useState`
initialisers read the stored entry. That sidesteps both the server render and a hydration
mismatch without a `setState` inside an effect. The skeleton is the one the page's `Suspense`
fallback already shows, moved where both can use it. A side effect of the gate: `emptyDraft()`'s
`crypto.randomUUID()` and `useActionState` are no longer reached while prerendering. The page's
boundary stays as a backstop.

**What is stored.** One versioned entry: `{ version, startedAt, savedAt, step, draft }`, validated
with zod on the way in. Anything that fails — wrong version, wrong shape, unparsable JSON — is
discarded as if absent; a future change to `Draft` bumps the version rather than breaking the page.
Every storage call is wrapped so a full quota or blocked site data turns autosave into a no-op,
never a crash.

**Restored values are sanitised** the way a keystroke would be (decision 12): prep, cook and
servings through `digitsOnly`, ingredient amounts through `amountChars`, and a difficulty that is
not one of the options becomes `NO_DIFFICULTY`. Restore is a new way for values to enter wizard
state, and the ✓ ticks only stay honest because every value that enters is sanitised. The zod
schema checks the entry's shape; it knows nothing of the sanitisers' rules.

**Expiry** is six days after the draft was _started_, not last saved (decision 3). A photo is never
older than its draft, so this keeps every restored photo under the sweep's seven-day floor. An
expired draft is dropped and a toast says so once (decision 10). Expiry is checked when the draft
is _read_, so it cannot catch a wizard left open — or hidden by Activity — past six days. That
draft is not cleared out from under the owner; instead, every time the wizard is shown again, a
warning toast says the draft is over six days old and its photos may have been cleaned up, so
check them before publishing.

**Photos on restore.** A photo that was `busy` when the page went away cannot finish — the upload
died with the page — and a `failed` one has nothing to show. Both restore as `null` (decision 4),
and a toast names any that were mid-upload. To make that case rarer, the browser's own "Leave
site?" prompt is armed only while an upload is in flight (decision 9).

**Writing** happens in an effect on `[draft, step]`, synchronously — a few KB of JSON costs well
under a millisecond, and a debounce would lose the last keystrokes before a refresh. A pristine
draft (nothing typed, no photo) removes the entry instead of writing it, so an untouched wizard
never produces a "restored" toast.

**Clearing** happens in three places only:

- **A successful save** (decision 5), recognised at the one point where it is unambiguous. The
  action handed to `useActionState` is a client wrapper around `saveRecipe`. A successful save
  reaches it as a thrown Next redirect error whose destination starts with `/admin/preview/`; Next
  exposes no public `isRedirectError`, so the wrapper matches the error's `digest` string
  (`NEXT_REDIRECT;push;<url>;307;`). On that match it clears storage and sets a `saved` ref, then
  rethrows — so storage is already empty before React renders anything, whichever copy of the
  wizard renders next. A `useLayoutEffect` cleanup resets the in-memory draft when `saved` is set:
  the fallback for an instance that is hidden rather than remounted, and Next's documented "set the
  flag after success" pattern. Every other outcome — a returned error, a redirect to `/` from a
  dead session, a rejected action — keeps the draft.
- **Start over** (decision 8): always in the header while there is a draft, behind an AlertDialog
  that lists what will be lost. It clears storage and resets the wizard. It does **not** delete the
  draft's uploaded photos; they are left to `lib/images/sweep.ts`, whose anti-join cannot delete a
  path a saved recipe references. A draft's paths can be shared with a saved recipe — two tabs, or
  a save whose response was lost — and deleting them would break a live recipe, against the rule in
  `docs/image-storage.md` that every failure falls toward wasted bytes. Disabled while a photo
  uploads — a write-back landing after the reset would put the old photo on the fresh draft — and
  while a save is pending.
- **Expiry**, above.

The mockup used to choose the visible parts is linked under Assets. The picks were: restored
notice as a toast, no autosave indicator, Start over behind a confirm dialog, "Leave site?" only
during uploads, and a one-time notice for an expired draft.

## Components

- **`app/admin/_components/recipe-wizard/persist.ts`** (new) — the storage key, version and
  six-day limit; `readStoredDraft(now)` returning `restored` (with the cleaned draft, step,
  timestamps and how many photos were dropped), `expired` or `none`; `writeStoredDraft()`;
  `clearStoredDraft()`; `isPristine(draft)`. The zod schema for the stored entry lives here —
  it describes a browser storage format, not anything the server parses, so it does not belong
  in `lib/recipes/schema.ts`.
- **`recipe-wizard/RecipeWizard.tsx`** — the client gate; initial state from storage, sanitised;
  the write effect; the once-only toast effect and the over-six-days warning on each reveal; the
  action wrapper that clears storage on the preview redirect, and the `saved`-gated reset; the
  Start over button in the header and its handler; the upload-only `beforeunload` listener. Its
  header comment loses "a refresh loses all of it".
- **`recipe-wizard/StartOverDialog.tsx`** (new) — the controlled AlertDialog: title, ingredient
  and step counts, photo count, Keep editing / Start over. Opened from the header button and from
  the restored toast's action.
- **`recipe-wizard/WizardSkeleton.tsx`** (new) — the skeleton moved out of `app/admin/create/page.tsx`
  so the page's `Suspense` fallback and the wizard's client gate render the same thing.
- **`app/admin/create/page.tsx`** — imports the skeleton; its boundary stays as a backstop, and
  its comment says the client gate now keeps both of its reasons out of prerender.
- **Docs** — known issue 2 marked resolved, with its stale sidebar claim corrected; an amendment on
  decision 14 of `admin-create-wizard/decisions.md`; one line in `CLAUDE.md`'s wizard section (a new
  `Draft` field has to survive the stored round trip, so the persist schema and its version change
  with it); a note in `docs/rendering-and-caching.md` that pages are hidden by Activity, not
  unmounted, and that a redirecting action remounts its subtree; in `docs/image-storage.md`, the
  draft expiry added to what depends on the sweep's age floor.

## Risks

- **The empty starting form overwriting a stored draft before it is read** — the classic autosave
  bug. Avoided by construction: the read happens in the `useState` initialiser, before any effect
  can write.
- **A restored draft pointing at swept photos** — prevented by the six-day expiry counted from the
  start of the draft. If `MIN_AGE_MS` is ever lowered, the expiry must drop with it; the constant
  says so.
- **A wizard left open past six days** — expiry is enforced only when the draft is read, so a draft
  that stays open or hidden that long is kept, and its earliest photos may be swept under it. The
  only mitigation is the warning toast on each reveal. Accepted.
- **A save whose response is lost** — the recipe commits on the server, but the wrapper never sees
  the redirect, so the draft stays in storage. It restores next time and the live slug check flags
  the title as taken. A leftover draft, never a lost one.
- **The digest format** — clearing depends on matching Next's internal redirect `digest`. If a
  Next upgrade changes it, the match fails safe: a real save leaves its draft behind (the slug check
  then shows the title as taken), and nothing is ever cleared by mistake.
- **Two tabs** — both restore the same draft and the last write wins. Accepted (decision 11).
  Since Start over leaves photos to the sweep, neither tab can delete a photo the other shows.
- **The restore toast repeating** every time Activity reveals the wizard, or twice under Strict
  Mode — guarded with a ref, which both preserve.
- **Verifying the save path writes to production.** One unpublished test recipe, deleted straight
  after; never `npm run seed`.

## Open questions

Settled while writing the plan, recorded here so implementation does not reopen them:

- **Toast durations** — the restored toast stays 6 s, with Start over as its action; the three
  warning toasts (photo dropped, draft too old, draft open past six days) stay 10 s, since they
  report a loss or a risk of one.
- **Which step to restore** — the stored one, except Review, which restores only if all three
  sections are still complete and otherwise opens at Details. Step 3 is never reachable through
  `go()` without that check, and restore must not bypass it.

## Assets

- [autosave-ui-options.html](assets/autosave-ui-options.html) — interactive mockup of the five
  visible parts (notice, indicator, Start over, leave warning, expiry) with their variants, and the
  scenarios used to choose between them.
