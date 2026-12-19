# Decisions: Recipe edit

Decisions 1, 3, 4 and 5 were delegated: the owner asked for the technicalities to be settled "in
whatever way you think is cleanest and right long term". Decision 2 is the owner's own call, and so
is the premise of 3 (two tabs won't happen). Decisions 6 to 12 are the owner's picks from the mockup
in `assets/`.

## 1. Keep `save_recipe()` replacing child rows wholesale; no `MERGE`

- **Date:** 2026-12-18 (delegated)
- **Considered:**
  - keep deleting and re-inserting ingredients, steps and images on every save
  - Postgres 17's `MERGE … WHEN NOT MATCHED BY SOURCE THEN DELETE`, which updates, inserts and
    deletes in place and keeps child ids stable
  - delete the whole recipe and insert it again
- **Chosen:** keep the wholesale replace. It is already built, and because the old rows are gone
  before the new ones land, the non-deferrable ordering constraints like
  `(recipe_id, step_number)` can never fire, so a reorder just works.
- **Trade-off:** child row ids change on every save. Nothing references them today.
  - `MERGE` was rejected for two traps. Its "not matched by source" branch covers the _whole table_,
    so a `DELETE` without `AND t.recipe_id = v_id` wipes every other recipe's steps. And swapping
    two steps updates rows one at a time, which trips the unique constraint partway through unless
    it is made `DEFERRABLE`.
  - Delete-and-reinsert changes the recipe's id, and the cascade takes its `recipe_views` with it.

## 2. Only a recipe delete and the orphan sweep remove photo files; the wizard never does

- **Date:** 2026-12-18 (the owner's call)
- **Considered:**
  - keep the wizard's immediate deletes (✕, and replace removing the previous file)
  - keep them only for photos uploaded in the current session
  - remove them, leaving files to `deleteRecipe` and `lib/images/sweep.ts`
- **Chosen:** remove them. On edit, the immediate delete removes a file the live recipe still
  references, and walking away without saving leaves visitors a broken image. The sweep's anti-join
  can never take a referenced file, so it is the only safe judge of "unused".
- **Trade-off:** a replaced or removed photo stays in the bucket for at least seven days. That is
  also true of create now, which costs nothing anyone observes. Start over had already made the
  same move (wizard-draft-autosave decision 8, as amended).

## 3. No optimistic lock against two tabs

- **Date:** 2026-12-18 (delegated, on the owner's word that two tabs won't happen)
- **Considered:**
  - a `version int` column checked in `save_recipe()`'s update `where`
  - `updated_at` used the same way
  - nothing
- **Chosen:** nothing. One person edits, in one tab.
- **Trade-off:** the known lost update stays possible. Open the editor, flip the recipe's publish
  switch on Manage in another tab, then save the edit, and the switch flips back. If it ever bites,
  use a `version int` column, not `updated_at`. JavaScript's `Date` keeps milliseconds and Postgres
  stores microseconds, so a round-tripped `updated_at` never matches and every save reports a
  conflict.

## 4. Old addresses redirect through a slug-history table

- **Date:** 2026-12-18 (delegated); confirmed as UI pick 5
- **Considered:**
  - the address follows the title and the old one 404s, with a warning before saving (the plan in
    admin-create-wizard decision 9)
  - freeze the address once published (WordPress, Ghost)
  - the address follows the title and the old one redirects
- **Chosen:** redirect. It keeps decision 9's "the address is the title, always" and removes its
  cost.
  - A `recipe_slug_history` table, filled by a trigger, so every write path records renames, not
    just the wizard.
  - Both rules key on `published`: only a slug given up while published is recorded (otherwise a
    draft's working titles become readable the day it is first published), and only a published
    recipe taking a slug deletes its history row (otherwise a draft would turn a working redirect
    into a 404 that deleting the draft can't undo). Amended 2026-12-19 after the data review.
  - This is the pattern of WordPress's `_wp_old_slug` and Rails' FriendlyId history.
- **Trade-off:** one more table, a trigger and a lookup on the public 404 path. Freezing was
  rejected because a title fix would leave an outdated URL forever. Warning was rejected because a
  shared recipe link would still break.

## 5. The edit route is keyed on id, not slug

- **Date:** 2026-12-18 (delegated)
- **Considered:** `/admin/edit/[slug]` · `/admin/recipes/[id]/edit` · `/admin/edit/[id]`
- **Chosen:** `/admin/edit/[id]`. The slug can change during the edit itself, and an id-keyed URL
  never goes stale. It is a sibling of `create`, as the wizard's own comments always assumed. This
  answers the open question in admin-manage-page's plan.
- **Trade-off:** the URL doesn't say which recipe it is. The header does.

## 6. Editing starts from the manage row's ✎ and from the preview page

- **Date:** 2026-12-18 (UI pick 1)
- **Considered:**
  - the ✎ on the manage row only
  - the ✎ plus an Edit button on the preview page
  - also an admin-only Edit link on the public recipe page
  - clicking the whole row
- **Chosen:** the ✎ plus the preview page. A save lands on the preview page, so "spot a typo, fix
  it" is one click.
- **Trade-off:** none worth naming. The public-page link was rejected because that page is cached
  and cookie-free on purpose (`public-client.ts`). Showing an owner-only link means reading the
  session, which is request data and needs its own Suspense island. The row click was rejected
  because it already expands the details row.

## 7. Edit reuses the wizard with every step open

- **Date:** 2026-12-18 (UI pick 2)
- **Considered:**
  - the same wizard, all steps reachable
  - one long page with every section open (an "object page")
  - open on an overview with an Edit link per section
- **Chosen:** the same wizard. A saved recipe already parses, so all three ✓ marks start green and
  the stepper works as tabs. SAP Fiori's guidance: if an app has both create and edit, use the same
  means for both.
- **Trade-off:** the "next step" buttons are less useful on edit than on create. The long page was
  rejected as a third layout of the same panels to keep in step. The overview was rejected as one
  extra click for the commonest edit (fix the title).

## 8. The header names the recipe and whether it's live

- **Date:** 2026-12-18 (UI pick 3)
- **Considered:**
  - "Editing “Title”" with a status badge and a view link
  - a generic "Edit recipe"
  - a breadcrumb `Manage › Title › Edit`
- **Chosen:** the first. Whether the recipe is live is what makes a save feel risky or not.
- **Trade-off:** the header shows the _saved_ title while the field may already hold a new one.
  That is deliberate: it names what you opened.

## 9. A dot marks each step that changed

- **Date:** 2026-12-18 (UI pick 4)
- **Considered:**
  - a dot per changed step plus "Unsaved changes" in the header
  - nothing
  - a contextual save bar that appears on the first change (Shopify, Mirakl)
- **Chosen:** dots. On edit, every ✓ is green from the start, so the stepper otherwise says nothing.
  "Changed" compares the payload against the payload as loaded. It is not a second meaning of
  "complete".
- **Trade-off:** one comparison helper to keep in step with the payload. The contextual bar was
  rejected because it is a second place to save, and the wizard relies on only Review having a
  `<form>`.

## 10. Review's save bar says "Draft | Live" and "Save changes"

- **Date:** 2026-12-18 (UI pick 6)
- **Considered:**
  - "Draft | Live" + "Save changes"
  - create's "Draft | Publish now" + "Save recipe"
  - the first, with Save disabled until something changes
- **Chosen:** "Draft | Live" + "Save changes", with one line when a live recipe is switched to
  Draft. The labels say what the recipe will be. "Save changes" is Primer's label for a single save.
- **Trade-off:** two sets of copy in one panel. Create's labels were rejected because "Draft" on a
  live recipe silently unpublishes it. A disabled Save was rejected per Primer: it can't take focus
  or explain itself, and saving with no changes is harmless.

## 11. Discard changes plus a leave prompt; no autosave for edits

- **Date:** 2026-12-18 (UI pick 7)
- **Considered:**
  - a "Discard changes" button, plus the browser's "Leave site?" prompt while changed
  - autosave edits per recipe, restored on return
  - nothing
- **Chosen:** Discard plus the prompt. In-app navigation already keeps edits (Activity), so only a
  reload or a closed tab can lose them, and an edit is smaller than a new recipe. In the dialog,
  Keep editing is the prominent button.
- **Trade-off:** a crash loses the edit. So does one in-app case the review found: leave an edit
  unsaved, flip the same recipe's publish switch on Manage, come back, and the page's
  `key={updated_at}` remounts the wizard from the database without a prompt. Accepted, because
  keeping the stale draft would undo the toggle on the next save (the edit page's comment says so).
  - Autosave was rejected because a restored edit can be older than the database: toggle publish on
    Manage, restore an old edit, save, and the toggle is reverted.
  - It also cannot share create's single storage key.

## 12. A save lands on the preview page with a toast

- **Date:** 2026-12-18 (UI pick 8)
- **Considered:**
  - the preview page, with "Changes saved" and an Edit button
  - back to the Manage list
  - stay in the editor
- **Chosen:** the preview page. It is the same rule as create, you see the result as a visitor
  would, and Edit is right there.
- **Trade-off:** fixing several recipes in a row means a trip through Manage each time.
  - Staying in the editor would have been safe on edit, since the id is known and a second save
    can't insert a duplicate.
  - It was rejected because you never see the rendered result, and the "loaded" baseline would have
    to be reset in place.

## 13. Redirect old slugs from `generateMetadata` and the page body, not from `proxy.ts`

- **Date:** 2026-12-19 (delegated)
- **Considered:**
  - `permanentRedirect()` in the page body only
  - a history lookup in `proxy.ts` for every `/recipes/*` request
  - the page body plus `generateMetadata`
- **Chosen:** the page body plus `generateMetadata`.
  - The page body is streamed inside `Suspense`, and a redirect there is a client-side meta tag,
    not a 308 (the bundled `permanentRedirect.md`).
  - `generateMetadata` may redirect too, and Next blocks on it for its "HTML-limited bots" (link
    previewers such as WhatsApp and Slack, plus Bingbot and others), so they get a real 308 before
    any byte is sent. Browsers, and Googlebot (which runs JavaScript and is not on that list),
    follow the client-side redirect.
  - The lookup only runs when the slug is not a current recipe, and it is cached under the
    `recipes` tag, so a live recipe pays nothing.
- **Trade-off:** a browser's first response for an old slug is a 200 page that redirects itself,
  rather than a 308. `proxy.ts` would give everyone a 308, but at the cost of a database round trip
  on every recipe page view, the site's hottest path, to serve a rare event.
