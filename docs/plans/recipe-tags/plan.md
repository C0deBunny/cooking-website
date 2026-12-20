# Plan: Recipe tags

## Goal

Tags the owner manages as one master list. They are created, renamed and deleted on `/admin/tags`, put on a
recipe from the wizard (create and edit), and used by visitors to narrow the `/recipes` grid.

Two tags are built in and can never be renamed or deleted: **Vegetarian** and **Vegan**. A recipe
carrying one of them shows a small green leaf on its card, so visitors can spot meat-free recipes at a
glance.

## Non-goals

- **Tag groups** (cuisine / course / diet). Tags are flat; a group is one extra column later
  (decision 2).
- **Tag colours.** One nullable column later, if ever (decision 6).
- **Creating a tag from the wizard.** The picker lists existing tags and links to Manage tags
  (decision 4).
- **Tags on the recipe cards.** Cards stay as they are, except for the diet leaf (decisions 5 and 13).
- **Counts on the filter chips.** Chips that would give zero results are hidden instead (decision 7).
- **More built-in tags.** Only Vegetarian and Vegan are locked; every other tag is the owner's.

## Context

Read `CLAUDE.md` first, especially "Database", "The recipe wizard", "Caching & rendering" and
"Auth & permissions". Every rule there applies. This feature runs into these ones in particular:

- **New tables start with no grants.** `tags` and `recipe_tags` need explicit grants, exactly as
  [docs/permission-model.md](../../permission-model.md) lists, and the migration should end with a
  self-checking `DO` block like `20261215214044_tighten_grants_restore_storage_select.sql`.
- **`save_recipe(payload jsonb)` is the only write path.** It was built for this:
  [schema-redesign decision 15](../recipe-schema-redesign/decisions.md) made it a single jsonb argument
  so `payload.tag_ids` could be added without a new parameter. Its current body is in
  `supabase/migrations/20260808140818_save_recipe_images.sql`, which ends with a comment saying tags
  are still deliberately missing. A `create or replace` must restate the **whole** body.
- **A new `Draft` field must survive autosave.** Change `draftSchema` in `recipe-wizard/persist.ts`
  with it and bump `STORAGE_VERSION`. Nothing enforces the bump.
- **The `/recipes` filter already has a slot for tags.** The header comment of
  `app/recipes/_components/filters.ts` lists every place a tags filter touches.
  [recipes-search-filter](../recipes-search-filter/plan.md) chose the repeated `?tag=` URL shape and
  decided the popover layout (its decision 5).
- **`components/ui/combobox.tsx` is installed and unused.** Its `ComboboxChips` is the wizard picker.
- **`app/admin/tags/page.tsx` is a "Soon" placeholder**, meant to be replaced whole. The admin sidebar
  already links to it.
- **`RecipeView` has to reach both renderers.** The recipe page (`RecipeArticle`) and the wizard's
  preview (`RecipeArticleCompact`, through `toPreview`) must show the same tags and diet badge. The
  comment in `PreviewRail.tsx` explains why.

## Approach

### Data

Two new tables, in one migration:

```sql
tags        (id bigint identity pk, slug text unique check (<slug regex>), label text not null,
             locked boolean not null default false, created_at timestamptz)
recipe_tags (recipe_id → recipes on delete cascade,
             tag_id    → tags    on delete cascade,
             primary key (recipe_id, tag_id))   -- plus an index on tag_id
```

Tags live in their own table rather than as a text array on `recipes` (decision 1). Renaming a tag
then changes one row instead of rewriting every recipe. Both cascades do real work:

- Deleting a recipe removes its links.
- Deleting a tag removes it from every recipe, so the Delete action needs no cleanup code.

The composite primary key made of the two foreign keys lets PostgREST detect the many-to-many link
by itself, so `select("*, tags(slug, label)")` works with no extra setup.

The slug is derived from the label with the same `slugify` recipes use, and is unique. So "Soep",
"soep" and "Sóep" are one tag, and a label that slugifies to nothing (an emoji alone) is refused, as
a recipe title is. The slug is the tag's identity in the URL (decision 8), but **the admin never
sees it** (decision 10).

**Grants and RLS:**

| table         | anon (visitors)                                | authenticated (the owner)                  |
| ------------- | ---------------------------------------------- | ------------------------------------------ |
| `tags`        | select, only tags used on ≥ 1 published recipe | select, insert, update, delete — see locks |
| `recipe_tags` | select, only rows whose recipe is published    | select, insert, update, delete             |

A tag used only on drafts stays invisible to visitors. A tag name can give an unpublished recipe
away, which is the same reasoning `recipe_slug_history` follows.

**Built-in tags (decision 11).** The migration inserts `vegetarian` / "Vegetarian" and `vegan` /
"Vegan" with `locked = true`. The database refuses changes to them, not just the UI:

- **update and delete:** the policies for `authenticated` only match `not locked` rows. The update
  policy also has `with check (not locked)`, so an ordinary tag can't be switched to locked.
- **insert:** the insert policy's `with check (not locked)` stops anyone creating a second locked tag.

Code finds the two tags by slug. Their labels can't change, so their slugs can't either, which makes
the slug a safe key.

**`save_recipe` gets a tags block**, in a new migration that restates the whole function:

```sql
delete from public.recipe_tags where recipe_id = v_id;
insert into public.recipe_tags (recipe_id, tag_id)
select distinct v_id, t.id
from jsonb_array_elements_text(coalesce(payload -> 'tag_ids', '[]')) as e(val)
join public.tags t on t.id = e.val::bigint;
```

The `join` is deliberate. If a tag is deleted in one tab while a draft in another still holds it, a
plain insert would fail the whole save with a foreign-key error; the join just drops the vanished
tag. The same block also adds the `vegetarian` link whenever `vegan` is present (decision 12), so the
rule holds for every write path, the seed script included, not only for the wizard.

### The owner's side

**`/admin/tags`: list + detail (decision 10).**

- **Left:** the tag list in two groups. "Built in" (Vegetarian and Vegan, each with a leaf and a lock)
  comes first, then "Your tags". There's a create field at the top, and the label is the only input.
- **Right:** the selected tag.
  - **Your tags:** a rename field, the recipes that use the tag (drafts marked), and a delete section.
    The delete section says how many recipes lose the tag and asks for confirmation (decision 9).
  - **Built-in tags:** read-only. The panel explains why, and lists the recipes that use the tag.
- **No slug or address appears anywhere on this page.**
- **A duplicate name is refused.** The error names the existing tag, adding "(built in)" for the
  locked ones.

`getTagsForAdmin()` reads cookies, because it counts draft usage, which visitors can't see. So the
page content goes inside `Suspense`, like `/admin/manage`.

**The wizard: a tag field on Details (decision 14).**

- **The field:** `ComboboxChips`. Type to search, Enter or click to add, ✕ or Backspace to remove.
  It is optional, so it never affects the Details ✓.
- **Order:** the two built-in tags are listed first, with their leaves.
- **Vegan implies Vegetarian.** Ticking Vegan also adds Vegetarian and holds it: while Vegan is on,
  the Vegetarian chip shows "with Vegan" and has no ✕. Unticking Vegan frees it again.
- **What's around it:** only existing tags appear, with a link to Manage tags. No helper line sits
  under the field.
- **Edit mode:** "changed" picks the field up without extra wiring, because `changedSteps()` reads
  its keys from `detailsSchema`.

### The visitor's side

**The `/recipes` filter (decision 14).**

- **Where:** a Tags group in the existing Filters popover and phone sheet, below Max time, using the
  same toggle chips as Difficulty.
- **Chip order:** Vegetarian and Vegan come first, each with its leaf.
- **Two tags mean both (decision 3).** Vegetarian also finds vegan recipes, because every vegan
  recipe carries both tags.
- **Where the chips come from:** the recipes the page already loaded, so a tag only on drafts never
  shows.
- **Dead ends are hidden (decision 7).** Chips that would give zero results with the current filters
  don't appear.
- **The URL:** `?tag=soep&tag=winter`.
- **Stale links:** a renamed or deleted slug from an old link would give an AND filter zero results.
  So unknown slugs are dropped by checking them against the loaded tags, not by the zod schema, which
  doesn't know which tags exist.

**The diet leaf on cards (decision 13).**

- **What:** a leaf for vegetarian or a sprout for vegan, lucide's outline `Leaf` and `Sprout`.
- **Where:** at the right end of the time / servings row of `RecipeCardFace`.
- **Size:** medium (18 px in the mockup).
- **Same face, two places:** the face is shared by the `/recipes` grid and the home page hand, so
  both get it.
- **One leaf per card.** Vegan wins when a recipe has both tags.
- **Accessibility:** a hidden "Vegetarian" / "Vegan" word for screen readers, and the same word as a
  tooltip.

**The recipe page.** A green diet badge (leaf and word) sits beside the difficulty badge. The other
tags appear as chips linking to `/recipes?tag=…` (decision 5). See the open question about repeating
the diet tags there.

**Colours.** New tokens in `app/globals.css`:

- `--diet-veg: oklch(0.56 0.15 128)` and `--diet-veg-bg: oklch(0.94 0.07 125)`
- `--diet-vegan: oklch(0.44 0.12 138)` and `--diet-vegan-bg: oklch(0.92 0.06 135)`

Both are yellower than `--difficulty-easy` (hue 150), so "easy" and "vegetarian" don't read as one
signal. Colour is never the only cue: one leaf vs a sprout, and the word wherever there's room.

## Components

- **`supabase/migrations/<ts>_recipe_tags.sql`** (new) creates:
  - both tables, the `tag_id` index, the grants and the RLS
  - the lock policies
  - the two built-in rows
  - the self-check `DO` block
- **`supabase/migrations/<ts>_save_recipe_tags.sql`** (new) restates `save_recipe` in full, with the
  tags block and the vegan-implies-vegetarian rule.
- **`types/database.ts`** is regenerated with `npm run db:types`.
- **`lib/tags/`** (new), the standard three files:
  - `queries.ts`: `getTagsForAdmin()`, which uses the server client, isn't cached, and counts draft
    usage.
  - `actions.ts`: `createTag`, `renameTag`, `deleteTag`.
    - Each starts with `requireUser()` and checks the returned rows with `.select()`. A locked tag
      matches no row, so the action says why.
    - Each calls `updateTag("recipes")`, because cards and the filter carry tag data, and
      `revalidatePath("/admin/tags")`.
    - A 23505 on `tags_slug_key` (the unique slug constraint) becomes "already exists".
  - `schema.ts`: the label schema, with the slug derived using `slugify`, and the
    `useActionState` state type.
- **`app/admin/tags/page.tsx`** and its `_components/` replace the placeholder with the list + detail
  page.
- **`lib/recipes/schema.ts`:** `detailsSchema` gains `tag_ids`.
- **`recipe-wizard/draft.ts`:**
  - `Draft` gains `tag_ids: number[]`.
  - `fromRecipe`, `toPayload` and `toPreview` map it.
  - Add a helper that applies the vegan-holds-vegetarian rule.
- **`recipe-wizard/persist.ts`:** update `draftSchema` and set `STORAGE_VERSION` → 2. A restored
  draft's tag ids are checked against the current tag list; a draft can be up to six days old.
- **`recipe-wizard/DetailsPanel.tsx`:** the combobox field.
- **`lib/recipes/queries.ts`:**
  - `getRecipes()` and `getPopularRecipes()` embed `tags(slug, label)`, which changes
    `RecipeListItem`. `getRecipes()` already filters its `recipe_images` embed with
    `.eq("recipe_images.is_primary", true)`; keep that filter scoped to images.
  - `RECIPE_WITH_CHILDREN` gains the tags, so the edit wizard and the recipe page load them.
- **`types/recipes.ts`:** the derived types, plus tags on `RecipeView`.
- **`app/recipes/_components/filters.ts`, `FilterControls.tsx` and `RecipeBrowser.tsx`:** every spot
  the `filters.ts` header lists.
- **`components/shared/RecipeCardFace.tsx`:** the corner leaf.
- **`components/shared/RecipeArticle.tsx`** and **`RecipeArticleCompact.tsx`:** the diet badge and
  the tag chips.
- **`app/globals.css`:** the four `--diet-*` tokens.
- **`scripts/seed.mjs`:** its hand-kept `validate()` and `toPayload()` gain `tag_ids`, as CLAUDE.md
  requires.
- **`CLAUDE.md`, `docs/permission-model.md`:**
  - The table count and list ("Six tables") need updating.
  - Record the locked built-in tags and the rule that `save_recipe` owns `recipe_tags`.

## Risks

- **Autosave drops the field without a word.** An optional field missing from `draftSchema` is
  stripped on restore, and a forgotten `STORAGE_VERSION` bump goes unnoticed. Change both in the
  same commit, and restore an old stored draft by hand to check.
- **`create or replace` on `save_recipe` loses an older block.** Copy the body from the latest
  migration, not from memory. Then diff it against `20260808140818` before pushing.
- **Missing grants fail as `permission denied`.** Grant exactly the table above, never `grant all`.
  The self-check `DO` block catches drift at migration time.
- **The anon policy on `tags` is a join.** It needs `exists` on `recipe_tags` joined to published
  `recipes`. Get it wrong and visitors see draft-only tag names, or the filter loses tags it should
  show. Check both ways with `db query --read-only` as anon.
- **The tags embed changes the type of `getRecipes()`.** That type feeds the `"use cache"` grid, the
  hand and the filter. Run `typecheck` and `npm run build`, and view the `/recipes` source: the
  static shell must still be the full grid.
- **A wrong slug check breaks the locks.** The lock is keyed on `locked`, but code finds the two tags
  by slug. If the slug regex or `slugify` ever disagree with the seeded slugs, the leaf silently
  disappears. Seed the rows with the exact output of `slugify("Vegetarian")` and `slugify("Vegan")`.

## Open questions

- **Diet tags on the recipe page.** The green badge beside the difficulty already says "Vegan", and
  a tag chip saying "Vegan" below it says it twice. The lean is to leave the two diet tags out of the
  chip row there, and keep them as chips everywhere else (filter, wizard, admin).
- **Chip order in the filter beyond the two built-ins.** Alphabetical is the default. Revisit only if
  the list grows.

## Assets

Current picks:

- [tags-ui-options.html](assets/tags-ui-options.html) — the interactive mockup of the three tag
  surfaces, with three options each. The picks: Manage tags **C** (list + detail), wizard picker
  **A** (combobox with chips), filter **A** (chips in the popover). All tabs share one store, so
  creating, renaming and deleting tags, the locked built-ins and the vegan rule all work.
- [diet-icons.html](assets/diet-icons.html) — eight green icon markers. The pick is **A**, corner
  leaf, with outline icons at medium size.

Rejected along the way (kept as the record; see decision 13):

- [diet-markers.html](assets/diet-markers.html) — leaf sticker, facts line, second index tab and ink
  stamp, plus three filter treatments.
- [diet-stamps.html](assets/diet-stamps.html) — six green ink-stamp designs under the card text.
- [diet-stamp-ring.html](assets/diet-stamp-ring.html) — the ring stamp, thicker and in five muted
  oranges.
