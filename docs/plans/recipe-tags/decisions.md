# Decisions: Recipe tags

## 1. Store tags in their own table, linked through `recipe_tags`

- **Date:** 2026-12-19
- **Considered:** a `text[]` column on `recipes` · a `tags` table plus a `recipe_tags` link table
- **Chosen:** separate tables, because tags here are things in their own right: renamed, deleted,
  counted and listed on their own page. A rename is then one row instead of a rewrite of every
  recipe, and a delete is a cascade instead of an array update across the table.
- **Trade-off:** two tables with their own grants and RLS, and a join in every read that wants tag
  labels. An array would have been simpler for plain labels nobody manages.

## 2. Keep tags flat: no groups in v1

- **Date:** 2026-12-19
- **Considered:** flat tags · tags in groups (cuisine / course / diet), with one filter section per
  group
- **Chosen:** flat, because it is one list to manage instead of two, and a personal site's tag list
  is small. A group is one extra column if it is ever needed.
- **Trade-off:** the filter's Tags group is one undivided set of chips, so a long list gets less
  tidy than grouped sections would.

## 3. Two tags in the filter mean both (AND)

- **Date:** 2026-12-19
- **Considered:** AND · OR · OR within a group and AND across groups (Baymard's rule, which needs
  groups)
- **Chosen:** AND, because free tags aren't mutually exclusive: a visitor who picks "vegetarian" and
  "soup" means a vegetarian soup.
- **Trade-off:** each extra tag narrows the grid, so dead ends come quickly. Decision 7 handles that.

## 4. Don't create tags from the wizard

- **Date:** 2026-12-19
- **Considered:** "+ Create 'Kerst'" inside the picker · existing tags only, with a link to Manage
  tags
- **Chosen:** existing tags only, because the master list stays the one place a tag is born. That
  keeps typos ("Soepen" beside "Soep") out of the vocabulary.
- **Trade-off:** a missing tag means a detour to `/admin/tags` in the middle of writing a recipe. The
  draft autosaves, so nothing is lost.

## 5. Show tags in the filter and on the recipe page, not on the cards

- **Date:** 2026-12-19
- **Considered:** filter only · filter and recipe page · filter, recipe page and cards
- **Chosen:** filter and recipe page, because the cards are already full (photo, title, description,
  facts, difficulty tab, washi tape).
- **Trade-off:** a visitor scanning the grid can't see a recipe's tags. The diet leaf (decision 13)
  is the one exception, because it answers the question visitors scan for.

## 6. No tag colour in v1

- **Date:** 2026-12-19
- **Considered:** a colour per tag · no colour
- **Chosen:** no colour, because the album already has many colours, and a per-tag picker is
  something to build and maintain for little gain.
- **Trade-off:** all tags look alike except the two diet tags, which get their leaf and green.

## 7. Hide filter chips that would give zero results

- **Date:** 2026-12-19
- **Considered:** show every chip · show counts on each chip · dim the dead ends · hide the dead ends
- **Chosen:** hide, because with AND (decision 3) dead ends are common, and a chip that leads to an
  empty grid is a trap.
- **Trade-off:** the chip list changes as filters are applied, so a tag a visitor saw a moment ago
  can vanish.

## 8. Key the filter URL on the tag slug

- **Date:** 2026-12-19
- **Considered:** tag id (`?tag=12`) · tag slug (`?tag=soep`)
- **Chosen:** the slug, because a shared link reads as what it filters, and it matches the
  `?tag=soep&tag=vegetarisch` shape the search-filter plan already chose.
- **Trade-off:** renaming a tag changes its slug, so an old link carries a slug that no longer
  exists. Unknown slugs are dropped against the loaded tags instead of emptying the grid.

## 9. A tag in use can be deleted, after a confirm

- **Date:** 2026-12-19
- **Considered:** refuse to delete a tag that is in use · delete after a confirm that names the cost
- **Chosen:** delete after a confirm ("'Soep' is on 4 recipes. Deleting it removes it from all of
  them."), because refusing would mean untagging every recipe by hand first.
- **Trade-off:** one click past the dialog removes a tag from many recipes, with no undo. The recipes
  themselves stay.

## 10. Manage tags is a list + detail page, and the admin never sees a slug

- **Date:** 2026-12-19
- **Considered:** A, a table like Manage recipes · B, a chip board · C, a list on the left with the
  selected tag on the right
- **Chosen:** C, because the detail pane can show which recipes use a tag (drafts marked) and what a
  delete would cost, before the click. Showing the slug or a `?tag=` address was dropped: the owner
  doesn't need to see it.
- **Trade-off:** the most build work of the three, and renaming takes a select and then an edit. The
  two panes stack awkwardly on narrow screens, but the admin is desktop-first.

## 11. Vegetarian and Vegan are built in and locked by the database

- **Date:** 2026-12-19
- **Considered:** ordinary tags the owner creates · built-in tags locked in the UI only · built-in
  tags locked in the database
- **Chosen:** built in, with a `locked` column that the update, delete and insert policies respect,
  because the card's diet leaf and the filter order depend on these two tags existing under
  known slugs. A lock that only the UI enforces can be bypassed by anyone with the publishable key
  and a session. The names are in English, matching the rest of the interface.
- **Trade-off:** a typo or rename in these two needs a migration, not a click.

## 12. Vegan implies Vegetarian

- **Date:** 2026-12-19
- **Considered:** independent tags, with the filter treating Vegetarian as "Vegetarian or Vegan" ·
  ticking Vegan also ticks and holds Vegetarian
- **Chosen:** Vegan also adds Vegetarian. The wizard ticks it and holds it, and `save_recipe`
  enforces it too, so the seed script and any future write path can't break it. Every vegan recipe
  is vegetarian, so the Vegetarian filter needs no special rule.
- **Trade-off:** the Vegetarian chip can't be removed while Vegan is on, which the picker has to
  explain ("with Vegan").

## 13. Mark diet recipes with a green corner leaf

- **Date:** 2026-12-19
- **Considered:**
  - a die-cut leaf sticker on the photo
  - a leaf and the word in the facts line
  - a second, green index tab
  - an ink stamp over the photo
  - six ink stamps faint under the card text (ring, postmark, rubber block, leaf watermark, seal,
    oval)
  - the ring stamp thicker and filled, in five muted oranges
  - eight green icon placements: corner leaf, leaf chip, leaf + word, before the title, label swap,
    after the title, paper corner, photo badge
- **Chosen:** the corner leaf. Lucide's outline `Leaf` (vegetarian) or `Sprout` (vegan), at medium
  size, in the `--diet-*` greens, at the right end of the time / servings row. It's the quietest
  marker that still sits where the eye reads facts, and nothing else on the card moves.
- **Why the stamps were dropped:** the owner tried the ring stamp in thicker and orange versions and
  decided against stamps altogether. Orange also carried no "plant" meaning, and it is already used
  for buttons, the card border and the medium difficulty tab.
- **Trade-off:** the card shows an icon, not a word. One leaf vs a sprout has to be learned; the
  tooltip, the hidden screen-reader word and the recipe page's badge carry the word.

## 14. Wizard picker: combobox with chips. Filter: chips in the popover

- **Date:** 2026-12-20
- **Considered, picker:** A, a combobox with chips · B, a wall of toggle chips · C, an "Add tags"
  button opening a checklist
- **Chosen, picker:** A, the installed `ComboboxChips`, because keyboard and screen-reader handling
  come with it, it stays compact at any number of tags, and typing a few letters and pressing Enter
  is fast.
- **Considered, filter:** A, chips in the popover · B, a luggage-tag strip always visible under the
  search · C, a searchable checklist in the popover
- **Chosen, filter:** A, a Tags group in the existing popover and sheet with the same chips as
  Difficulty. Vegetarian and Vegan come first, with their leaves. It's the slot search-filter
  decision 5 reserved, and it keeps every filter in one place.
- **Trade-off:** the picker has to be opened to see which tags exist, and tags in the filter stay one
  click away behind the Filters button.

## 15. Leave the diet tags out of the recipe page's tag chips

- **Date:** 2026-12-20
- **Considered:** every tag as a chip, the diet tags included · the diet badge only, with the diet
  tags left out of the chip row
- **Chosen:** left out. The green badge beside the difficulty already says "Vegan" with its sprout, so
  a "Vegan" chip under it would say the same thing twice. They stay chips everywhere else: the
  filter, the wizard picker and `/admin/tags`. Settles the plan's open question.
- **Trade-off:** on the recipe page the diet tag is the one tag that isn't a link to
  `/recipes?tag=…`. A visitor reaches the Vegetarian filter from the Filters popover instead.
