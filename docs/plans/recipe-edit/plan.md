# Plan: Recipe edit

## Goal

Close [known issue 7](../../known-issues.md): a saved recipe can be changed after it is created. That
includes giving a recipe written before photos existed its first cover. Editing starts from the ✎ on
a manage-table row or from an Edit button on the preview page. It opens the same four-step wizard
the recipe was created in, filled with what is saved, and Save writes the changes back over the
same recipe.

## Non-goals

- **Revision history or undo.** A save overwrites. If undo is ever wanted, the shape is a
  `recipe_revisions` table holding the `save_recipe()` payload, written by the function itself.
  The orphan sweep would have to learn about it, or a restored revision brings back deleted photos.
- **Separate draft and published copies** (how Payload, Sanity and DatoCMS work). Editing a
  published recipe changes it live on save. The wizard's preview rail is the "see it first".
- **A lock against two tabs** (decision 3).
- **Autosave for edits** (decision 11). Create's autosave is untouched.
- **An Edit link on the public recipe page** (decision 6).
- **Phones.** Edit inherits known issue 6 with the rest of `/admin`.

## Context

Read `CLAUDE.md` first. Its "The recipe wizard", "Caching & rendering", "Database" and "Auth &
permissions" sections all apply unchanged. Then [wizard-draft-autosave](../wizard-draft-autosave/plan.md),
which landed just before this and rebuilt most of `RecipeWizard.tsx`.

What is specific to this change:

- **The write path already does edits.** `save_recipe(payload)` has had an update branch since
  2026-08-01: an `id` in the payload updates that row, and zero matched rows raises rather than
  passing silently. `recipeSchema.id` exists for this. The recipe keeps its id, so its
  `recipe_views` rows and its place in the popular-recipes ranking survive an edit. Children
  (ingredients, steps, images) are still replaced wholesale on each save (decision 1).
- **The draft was shaped for this.** `Draft` is what a saved recipe loads into. `StepDraft.id` was
  documented as the slot a real `recipe_steps.id` fills. The admin-manage plan called edit
  "UI-only", and apart from the slug history it is.
- **The ✎ already exists** in `manage/_components/RecipeRow.tsx`, disabled, with the tooltip "The
  edit form isn't built yet".
- **Autosave and edit share a wizard but not a storage key.** The save wrapper in `RecipeWizard`
  calls `clearStoredDraft()` whenever a save redirects to `/admin/preview/`, and an edit save
  redirects there too. Edit mode must never read, write or clear storage. Otherwise saving an edit
  deletes a half-written _new_ recipe the owner has in progress.
- **Next 16 hides a page you leave behind `<Activity>` rather than unmounting it**
  (`docs/rendering-and-caching.md`). In-app navigation therefore cannot lose an edit. But returning
  to `/admin/edit/[id]` after saving could reveal the old in-memory draft rather than the saved
  recipe, which is why the wizard is keyed on the recipe's `updated_at`.
- **Photos:** after the autosave work, Start over already leaves files to the sweep. Two immediate
  deletes remain: the ✕ in `ImageField.tsx` and the replace path in `upload.ts`. On edit, both would
  delete a file the live recipe still shows, and an abandoned edit would leave visitors a broken
  image (decision 2).
- **New tables start with no privileges** (`CLAUDE.md`, Database). The slug-history migration has to
  grant exactly what [permission-model.md](../../permission-model.md) will list.
- **Verifying writes to production.** There is one database. Test with one unpublished recipe of
  your own, delete it after, and never run `npm run seed`.

## Approach

**One wizard, two modes.** `/admin/edit/[id]` loads the recipe with the authenticated client,
converts it to a `Draft` with a new `fromRecipe()`, and renders `RecipeWizard` in edit mode. The four
steps, their ✓ marks, the sanitisers, the upload pipeline and the Review form are all shared. Edit
mode differs only where create's behaviour would be wrong for a recipe that already exists (decisions
7 to 12):

- every step is open, because a saved recipe is already complete;
- the header names the recipe and its status;
- a dot marks each step whose part of the payload differs from what was loaded;
- the save bar reads "Draft | Live" and "Save changes";
- there is no autosave. "Discard changes" resets to the loaded recipe, and the browser's "Leave
  site?" prompt is armed while anything is changed;
- a successful save toasts "Changes saved" and lands on the preview page, like create.

**"Changed" has one definition.** Compare `toPayload(draft)` with `toPayload(loaded)`, both of which
drop the client-only step ids, sliced the same way as the three per-step schemas. That gives the
header's "Unsaved changes", the step dots, Discard's enabled state and the leave prompt. It is not a
second meaning of "complete": the ✓ marks stay each step's own `safeParse`.

**The address keeps following the title, and old addresses redirect** (decision 4). A
`recipe_slug_history` table records every slug a recipe gives up **while published**. A trigger on
`recipes` (insert, or update of slug or published) fills it, so every write path is covered, not just
the wizard. When a slug is not a current recipe, `/recipes/[slug]` looks it up in the history and
redirects permanently to the current address. A _published_ recipe's slug beats the history:
publishing under a slug, or renaming to one while published, deletes its history row. That way a new
recipe can claim an old address, and a recipe can be renamed back. A draft taking an old address
deletes nothing, so the redirect keeps working until the draft goes live. (Both `published`
conditions came from the data review; see the migration's comment.)

**Files are removed by exactly two things:** `deleteRecipe` and the orphan sweep (decision 2). The
sweep's anti-join never takes a referenced file. That makes "replace the cover, then walk away" safe:
the old file stays until a save actually stops referencing it, and the sweep collects it a week later.

## Components

### Database

- **New migration `recipe_slug_history`.**
  - Table `recipe_slug_history (slug text primary key with the same check as recipes.slug, recipe_id
bigint not null references recipes on delete cascade, created_at timestamptz default now())`,
    with an index on `recipe_id`.
  - RLS on. One select policy for `anon`: only rows whose recipe is published. One select policy for
    `authenticated`: everything. `revoke all … from anon, authenticated; grant select … to anon,
authenticated`. No role gets a write grant.
  - Trigger function `security definer`, `set search_path = ''`, owned by `postgres`.
    - After insert, or update of slug or published, on `recipes`: if the recipe is now published,
      delete any history row for its slug.
    - On update, when the slug changed and the recipe was published before the update: insert the
      old slug for this recipe.
  - Not callable through the API (`revoke execute … from public, anon, authenticated`).
  - Ends with a self-check, as `20261215214044` does.
- **`types/database.ts`** regenerated (`npm run db:types`).

### Server

- **`lib/recipes/queries.ts`**
  - `getRecipeForEdit(id)`: the authenticated client, children embedded and ordered as
    `getDraftBySlug` does, returning `null` when missing. Not `"use cache"`.
  - `isSlugTaken(slug, exceptId?)`: adds `.neq("id", exceptId)`.
  - `getSlugRedirect(slug)`: `"use cache"` + `cacheTag("recipes")` with the public client. Returns
    the current slug of the recipe that used to live at `slug`, or `null`.
- **`lib/recipes/actions.ts`**
  - `checkSlugTaken(slug, exceptId?)`: validates `exceptId` with `recipeIdSchema` and passes it
    through. Every failure still answers `false`.
  - `saveRecipe`: unchanged apart from comments. The update branch, `updateTag`, `after(sweepOrphans)`
    and the redirect already do the right thing.
- **`app/recipes/[slug]/page.tsx`**: on a miss, `getSlugRedirect` → `permanentRedirect`, in **both**
  `generateMetadata` and `RecipeContent` (decision 13). Metadata blocks for Next's HTML-limited bots
  (link previewers such as WhatsApp and Slack, plus Bingbot and others), so they get a real 308.
  Browsers and Googlebot, which runs JavaScript, get the streamed client-side redirect.

### Admin route and wizard

- **`app/admin/edit/[id]/page.tsx`** (new): `Suspense` around a content component that awaits
  `params`, parses the id with `recipeIdSchema` (`notFound()` on failure), calls `getRecipeForEdit`
  (`notFound()` on `null`), and renders `<RecipeWizard mode="edit" recipe={…} key={recipe.updated_at} />`.
  It uses `WizardSkeleton` as the fallback. Under `app/admin/`, so `AdminGate` covers it.
- **`recipe-wizard/draft.ts`**
  - `fromRecipe(recipe)`: numbers become strings, a null difficulty becomes `NO_DIFFICULTY`, the
    primary image becomes `cover: { status: "done", path }`, and step ids are `String(step.id)`.
  - `toPayload(draft, id?)`: puts `id` in the payload when given.
  - A `changedSteps(draft, loaded)` helper over the payload slices.
  - Run the result through the same sanitisers a keystroke would, as autosave decision 12 does for
    restored drafts.
- **`recipe-wizard/RecipeWizard.tsx`**
  - The `mode` prop decides the initial state: `fromRecipe` for edit, the stored draft or `emptyDraft`
    for create. In edit mode, every autosave effect, the restore toasts, `clearStoredDraft` in the
    save wrapper and the post-save `useLayoutEffect` reset are skipped.
  - In edit mode, `go(3)` is never locked.
  - The header: "Editing “<saved title>”", a Published/Draft badge, "View on site" (published) or
    "Preview" (draft), and "Unsaved changes" plus "Discard changes" while anything is changed.
  - "Leave site?" is armed while changed _or_ uploading.
  - The save wrapper fires `toast.success` when the redirect passes through. The admin layout's
    `<Toaster>` outlives the navigation. If the slug changed, the toast adds "The old address now
    redirects here."
  - The live slug check passes the recipe's id.
- **`recipe-wizard/DiscardChangesDialog.tsx`** (new): AlertDialog, "Keep editing" as the prominent
  button. Discard resets the draft to the loaded recipe and step 0. It touches no files and no
  storage. Blocked while a photo uploads or a save is in flight, the same as Start over.
- **`recipe-wizard/Stepper.tsx`**: an optional `changed: boolean[]` that draws a dot on the icon and
  reads "Changed". In edit mode Review is titled "Review & Save".
- **`recipe-wizard/ReviewPanel.tsx`**
  - In edit mode the toggle reads "Draft | Live" and the button "Save changes".
  - A live recipe switched to Draft shows one line under the bar: it comes off `/recipes` on save.
  - The "Saves to" line shows a redirect pill when the slug differs from the loaded one.
- **`recipe-wizard/DetailsPanel.tsx`**: in edit mode, when the derived slug differs from the loaded
  one and the recipe was published, the address line adds "The old address /recipes/<old> will
  redirect here".
- **`recipe-wizard/ImageField.tsx`, `upload.ts`**: the two `removeImage` calls are deleted. Remove
  only clears the field, and replace only swaps the path. `removeImage` itself goes if nothing else
  calls it.

### Entry points

- **`app/admin/manage/_components/RecipeRow.tsx`**: the ✎ becomes a `<Link href={/admin/edit/${id}}>`.
  The disabled tooltip wrapper goes.
- **`app/admin/preview/[slug]/page.tsx`**: an Edit button in the status strip, before "View public
  page".
- **`app/admin/_components/AdminSidebar.tsx`**: "Manage Recipes" is active on `/admin/manage` _and_
  anything under `/admin/edit/`.

### Docs

- `known-issues.md`: issue 7 resolved.
- `CLAUDE.md`:
  - The wizard section: create and edit modes, and that edit mode must never touch the stored draft.
  - The slug paragraph: "a rename 404s the old URL" becomes "the old URL redirects".
  - The Database section: the new table.
- `admin-create-wizard/decisions.md`: an amendment on decision 9 (the URL-line warning it planned
  became a redirect).
- `admin-manage-page/plan.md`: the open question about where the edit route lives is answered.
- `permission-model.md`: the new table's grants and policies.
- `image-storage.md`: the wizard no longer deletes files.

## Risks

- **Saving an edit wipes the stored create draft.** Covered above: edit mode skips every storage
  call, including the one in the save wrapper. A future change to that wrapper has to keep the mode
  check.
- **A revisited edit page shows stale data.** The `key={recipe.updated_at}` remounts the wizard when
  the recipe has changed since that instance mounted.
- **`permanentRedirect()` after the shell has streamed** is a client-side meta-tag redirect, not a
  308 (`node_modules/next/dist/docs/app/api-reference/functions/permanentRedirect.md`). Settled by
  decision 13: the same redirect in `generateMetadata`, which blocks for Next's "HTML-limited bots".
  **Verify** with one of _those_ user agents (`curl -I -A Bingbot …` or `-A WhatsApp …`) that an old
  slug answers 308. **Not `-A Googlebot`**: it isn't on the list (`HTML_LIMITED_BOT_UA_RE` in
  `next/dist/…/html-bots.js`) because it runs JavaScript, so it gets the streamed page and its
  client-side redirect. A 200 there is correct, not a failure. If an HTML-limited bot doesn't get a
  308, the fallback is a history lookup in `proxy.ts`, which costs a database round trip on every
  recipe view.
- **The slug-history trigger and RLS.** Writing to the history as the invoker would need write
  grants nobody else should have. The function is `security definer` so the table stays
  read-only to every API role, the same pattern as `record_recipe_view()`.
- **Child row ids change on every save.** Nothing references them today. If something ever does
  (comments, a link to one step), revisit decision 1.
- **Photo files linger for a week** after being replaced or removed. They cost bytes, nothing
  observes them, and the sweep collects them.
- **Testing writes to production.** One unpublished test recipe, deleted afterwards.

## Open questions

- **Whether a changed publish switch puts a dot on Review.** It is part of the payload, and Review
  is where it is set, so probably yes. Settle it while building `changedSteps`.

## Assets

- [recipe-edit-ui-options.html](assets/recipe-edit-ui-options.html): interactive mockup of the
  eight UI questions behind decisions 6 to 12. It covers five screens (manage list, Details, Review &
  save, leaving with changes, after saving) and the alternatives for each. The suggested option is
  what was picked throughout.
