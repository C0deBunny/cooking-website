# Decisions: Wizard draft autosave

## 1. Fix known issue 2 with a `localStorage` autosave

- **Date:** 2026-12-18
- **Considered:** leave it and only correct the docs · a `beforeunload` warning on its own · autosave
  to `localStorage` · autosave to `sessionStorage` · drafts in a database table · a Save Draft
  button writing an unpublished recipe
- **Chosen:** `localStorage` autosave — because it is the only browser-side option that survives a
  closed tab, a crash and a browser restart, and it adds no table, grant, policy or endpoint.
- **Trade-off:** a draft is tied to one browser. `beforeunload` alone saves nothing and is
  unreliable. `sessionStorage` dies with the tab. A database draft needs a new table with its own
  grants, and gives cross-device drafts the desktop-only admin cannot use yet (known issue 6). A Save
  Draft button reopens decision 13's id trap, and the saved draft could not be reopened without an
  edit route (known issue 7).

## 2. Restore automatically, without asking

- **Date:** 2026-12-18
- **Considered:** a "restore draft?" prompt on load · restore silently and say so afterwards
- **Chosen:** restore, then say so — because restoring happens before anything can be typed, which
  removes the question the original known-issues entry worried about: what a restore does to a
  wizard the user has already started filling in.
- **Trade-off:** someone who wanted a blank wizard has to click Start over. With one owner who knows
  what they were writing, that is the rarer case.

## 3. Expire a draft six days after it was started

- **Date:** 2026-12-18
- **Considered:** no expiry · expire from the last save · expire six days from the start
- **Chosen:** six days from the start — because the orphan sweep deletes unreferenced photos at seven
  days, a stored draft does not count as a reference, and no photo can be older than the draft
  holding it. Counting from the last save would keep a draft alive while its earliest photo is swept.
- **Trade-off:** a recipe drafted on and off for over a week loses its draft. The coupling to
  `MIN_AGE_MS` has to be stated on both constants.
- **Amended 2026-12-18, out of review:** expiry is only enforced when the draft is read. A wizard
  left open, or hidden by Activity, can outlive it — and from day seven any save or delete sweeps its
  photos. Clearing a draft the owner is looking at was rejected; instead a warning toast ("more than
  six days old, check the photos") shows on mount and on every reveal past the limit. Accepted
  residual risk.

## 4. Photos that were uploading or failed come back as no photo

- **Date:** 2026-12-18
- **Considered:** restore the `busy` / `failed` state as stored · restore both as `null`
- **Chosen:** `null` — because the upload died with the page, so a restored `busy` never resolves.
  `uploading` would stay true and Publish would stay disabled with nothing on screen saying why, the
  same dead end decision 31 of the wizard plan exists to prevent.
- **Trade-off:** a file that did finish uploading before the page went away becomes an orphan for the
  sweep. A toast names the photos that were dropped so they can be added again.

## 5. Clear only after a successful save, including the copy Activity keeps

- **Date:** 2026-12-18
- **Considered:** clear on submit · clear on the preview page after the redirect · mark on submit and
  clear when the redirect hides the wizard
- **Chosen:** mark on submit, unmark on a returned error, clear in a `useLayoutEffect` cleanup when
  the wizard is hidden — because a failed save must keep the draft. The same cleanup resets the
  in-memory draft, without which Activity would show the saved recipe again on the next visit to
  Create.
- **Trade-off:** leaving through another link while a save is in flight, followed by that save
  failing, clears a draft that should have survived. Accepted as too narrow to design around.
- **Amended 2026-12-18, out of review: the mark-and-cleanup design cleared drafts it should have
  kept.** "The wizard went away" turned out not to mean "the save worked". `requireUser()` in
  `saveRecipe` redirects to `/` when the session has died, which looked identical to success; a
  rejected action (an `UnrecognizedActionError` after a deploy, a 5xx) is rethrown by
  `useActionState` into `app/admin/error.tsx`, unmounting the wizard; and a server-action redirect
  does not merely hide the wizard — `RedirectErrorBoundary` _remounts_ the calling subtree, so the
  new copy could read storage before the old copy's cleanup cleared it. Now the action handed to
  `useActionState` is a client wrapper around `saveRecipe`: when it catches a redirect whose
  destination starts with `/admin/preview/` — matched on the error's `digest`
  (`NEXT_REDIRECT;push;<url>;307;`), since Next exposes no public `isRedirectError` — it clears
  storage and sets a `saved` ref before rethrowing, so storage is empty before React renders
  anything. A `useLayoutEffect` cleanup still resets the in-memory draft, but only when `saved` is
  set. Any other outcome keeps the draft. If Next changes the digest format the match fails safe:
  a leftover draft after a real save, which the slug check then shows as a taken title, never a
  lost one. The in-flight-navigation trade-off above is gone with the old design; a save that
  commits but whose response is lost now leaves its draft behind, the same way.

## 6. Announce a restored draft with a toast

- **Date:** 2026-12-18
- **Considered:** a banner above the stepper · a toast · a quiet line under the heading
- **Chosen:** a toast, carrying Start over as its action — picked in the mockup.
- **Trade-off:** it fades after six seconds and its action with it. Start over stays in the header
  (decision 8), so nothing becomes unreachable.

## 7. No autosave indicator

- **Date:** 2026-12-18
- **Considered:** "Saving… / Draft kept on this device" beside the heading · a tag on the stepper ·
  nothing
- **Chosen:** nothing — picked in the mockup. It also avoids a word like "saved" sitting next to a
  wizard whose real save is on Review.
- **Trade-off:** no reassurance while typing; the restore toast is the only sign autosave exists.

## 8. Start over sits in the header, behind a confirm dialog

- **Date:** 2026-12-18
- **Considered:** a confirm dialog listing what goes · clear at once with Undo · click twice
- **Chosen:** the dialog — picked in the mockup, and the same AlertDialog the Manage page uses for
  delete. It is in the header whenever there is a draft, because with autosave every visit
  restores, so Start over is the only way back to an empty wizard. It removes the draft's uploaded
  photos best-effort rather than leaving them to the sweep, and is disabled while an upload is in
  flight.
- **Trade-off:** one more click than Undo. Removing photos immediately means a second tab showing
  the same draft loses them (decision 11).
- **Amended 2026-12-18, out of review: Start over no longer deletes the draft's photos.** A
  draft's paths can be shared with a saved recipe — two tabs on one draft, or a save whose
  response was lost — and deleting them breaks a live recipe, against the rule in
  `docs/image-storage.md` that every failure falls toward wasted bytes, never a broken reference.
  They are left to `lib/images/sweep.ts`, whose anti-join cannot delete a path a saved recipe
  references; the cost is up to seven days of orphaned files. Start over is now also disabled
  while a save is pending, not only while a photo uploads, and the dialog no longer says photos
  are deleted. The second-tab half of the trade-off above is gone with it.

## 9. Arm "Leave site?" only while a photo uploads

- **Date:** 2026-12-18
- **Considered:** whenever there is a draft · only while an upload is in flight · never
- **Chosen:** only during uploads — picked in the mockup. With autosave, leaving loses nothing
  except an upload in flight, so a prompt at any other time is friction without a reason.
- **Trade-off:** the prompt is drawn by the browser, its wording cannot be changed, and it only
  appears once the page has been interacted with.

## 10. Drop an expired draft and say so once

- **Date:** 2026-12-18
- **Considered:** drop it silently · drop it with a one-time toast
- **Chosen:** a toast — picked in the mockup — because a draft you remember starting should not
  simply be missing.
- **Trade-off:** none worth recording.

## 11. One storage key for all tabs

- **Date:** 2026-12-18
- **Considered:** one shared key, last write wins · a key per tab with a chooser on restore ·
  listening for the `storage` event to warn
- **Chosen:** one key — because two wizard tabs at once is rare for a single owner, and the other two
  need UI that would almost never be seen.
- **Trade-off:** with two tabs open, the last one changed wins, and Start over in one removes photos
  the other still shows.
- **Amended 2026-12-18:** the photo half of the trade-off is gone — Start over leaves photos to the
  sweep (decision 8's amendment).

## 12. Sanitise a restored draft the way a keystroke would be

- **Date:** 2026-12-18
- **Considered:** trust the stored values once zod accepts the shape · tighten the zod schema to
  reject values the sanitisers would not produce · run each value through its keystroke sanitiser
  on restore
- **Chosen:** sanitise on restore — prep, cook and servings through `digitsOnly`, ingredient
  amounts through `amountChars`, and an unknown difficulty becomes `NO_DIFFICULTY`. Came out of
  review: restore is a new way for values to enter wizard state, and each step's ✓ only stays
  honest because every value that enters is sanitised (`CLAUDE.md`, "The recipe wizard"). zod
  checks the entry's shape, not the sanitisers' rules, so an edited or stale entry could otherwise
  tick Details over a Prep time of `abc`, the exact bug the first wizard shipped with.
- **Trade-off:** the sanitisers now have a second caller, and a field added with a sanitiser has to
  be sanitised here too — nothing enforces that. Rejecting instead of sanitising would drop a
  whole draft over one bad character.
