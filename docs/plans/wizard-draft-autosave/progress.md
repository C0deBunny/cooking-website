# Progress: Wizard draft autosave

<!-- Living log. Append newest entries at the top:
     ## YYYY-MM-DD
     - Did: <what changed> (<sha>)
     - Verified: <how>
     - Next: <what remains> / Blocked: <on what>
-->

## 2026-12-19 — end-to-end pass, after recipe edit landed

- Verified in `next dev` (Playwright, headed, signed in), as a regression pass now that edit mode
  shares the wizard:
  - Untouched wizard: nothing stored, no Start over.
  - Type → reload: restored on the stored step with one "Picked up where you left off" toast;
    sidebar away and back: no second toast.
  - Injected entries: 7 days old → "too old" toast and storage cleared; broken JSON → empty and
    silent; `busy` cover → warning, no photo; `failed` cover → silent; a busy-photo-only draft still
    warns; `12abc`, `-5`, `x4`, `2,5kg` and an unknown difficulty come back sanitised.
  - Stored on Review: a complete draft reopens on Review, an incomplete one on Details.
  - Cover upload with the network throttled: Start over disabled, and a reload raises "Leave
    site?". Once done, a reload gives no prompt and restores the cover.
  - Start over: the dialog lists title, ingredient, step and photo counts; focus opens on Keep
    editing; confirming clears the screen and storage and focuses Title.
  - **Session expired** (cookies cleared, then Save): redirected to `/`, the full draft kept in
    storage, and nothing written. This was listed as not verified on 2026-12-18.
  - A real unpublished save: storage was already empty when the preview loaded; Create then opened
    empty with no toast.
  - Edit mode never touched the stored create draft (see recipe-edit's progress for the run).
- Not verified: the thrown-action path (stale action id, 5xx) and the six-day "still open" warning.

## 2026-12-18

- Did: built the whole plan — `persist.ts`, `StartOverDialog.tsx`, `WizardSkeleton.tsx`, the
  wizard's client gate, restore, autosave, toasts, Start over and the upload-only `beforeunload`;
  docs (known issue 2 closed, wizard decision 14 amended, CLAUDE.md, rendering-and-caching,
  image-storage). Uncommitted at time of writing.
- Reviewed: four review agents (correctness, invariants, caching, UX) in parallel. They found the
  first post-save design wrong — clearing on "the wizard went away while a save was pending" also
  fired on `requireUser()`'s redirect to "/", on a thrown action (stale action id after a deploy,
  5xx → error.tsx) and depended on hide-vs-remount ordering, because a server-action redirect
  remounts the subtree. Replaced with an action wrapper that clears only on the redirect to
  `/admin/preview/` (decision 5 amended). Also from review: Start over leaves photos to the sweep
  and is blocked during a save (decision 8 amended), restored values are sanitised (decision 12),
  a warning toast when an open draft passes six days (decision 3 amended), focus to Title after
  Start over, accurate dialog copy, tooltip on the disabled button, skeleton matched to the layout.
- Verified: lint, typecheck, format:check, `npm run build`. In the browser (dev, Strict Mode):
  type → reload restores with one toast; leave via sidebar and return → no repeat toast; a `busy`
  cover restores as no photo with a warning; a `failed` one silently; a photo-only draft still
  warns; a 7-day-old entry is dropped with the "too old" toast; a corrupt entry starts empty; junk
  values come back sanitised; Start over → dialog copy, Keep editing, confirm clears screen and
  storage, focus lands on Title. Against `next start` (production build): a real unpublished save
  cleared storage before the preview rendered while Activity still held the hidden wizard, and
  Create opened empty with no toast. Both test recipes deleted afterwards; `recipes` holds no
  `autosave-check%` slug.
- Not verified: the session-expired redirect and the thrown-action paths (reasoned from Next's
  server-action reducer, not reproduced); the 3000 dev server's static-paths worker crashed twice
  during testing (environment, see CLAUDE.md's "restart `next dev`" note).
