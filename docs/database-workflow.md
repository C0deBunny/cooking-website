# Database workflow

How to change and inspect the schema, and the reasoning behind the one write path. Companion to
[known-issues.md](known-issues.md) and [permission-model.md](permission-model.md).

Docker Desktop was installed on 2026-08-08, so `db:diff` and `db:pull` work — while the engine is
running. See [toolchain.md](toolchain.md) for that trap and for what still works without it.

## The loop for a schema change

```bash
npx supabase migration new <name>   # creates an empty timestamped file to write SQL into
npm run db:push                     # apply it
npm run db:types                    # regenerate types/database.ts
npm run typecheck                   # the payoff: a dropped column breaks every reader
```

The schema lives in `supabase/migrations/` as hand-written SQL; `types/database.ts` is generated from
the live database. Both are committed.

Generated types carry columns, types, nullability, defaults, enums, functions and foreign keys — and
nothing about `unique`, `check`, partial indexes or RLS. For those, read the migrations. There used to
be a generated `docs/schema-current.html` plus a hand-kept annotations sidecar; both were removed on
2026-12-15 because a second description of the schema detaches from the real one. Don't bring one
back — the Supabase dashboard's schema visualizer draws the live database when a picture is wanted.

## Drift detection — `npm run db:diff`

Builds a throwaway shadow Postgres, replays every migration into it in order, and compares the
result against the linked project. `No schema changes found` means the migration history and the
live database agree.

**Still never change structure in the Supabase Table Editor.** Drift is detectable now, but only
when someone runs the check — a clicked column still enters no migration file, and still nothing
warns you at the moment you click it. The Table Editor is for reading and editing _rows_ only.

## Inspecting without starting Docker

```bash
npx supabase db query --remote --read-only "select …"
```

runs SQL against the live database, because it goes through the Management API rather than a shadow
Postgres. The CLI is already linked and authenticated. Still the quickest way in — no engine to wait
for, no container to build.

**Keep `--read-only` on every inspection query.** Since CLI v3, any statement against the hosted
project asks for confirmation first — and when an AI agent runs it there is no one to ask, so it
refuses outright with `HostedMutationConsentRequiredError`. `--read-only` wraps the statement in a
read-only transaction, which needs no confirmation and also guarantees an inspection cannot write.
Omitting it is for deliberate writes only, and those have better homes: schema goes in a migration,
test rows go through `npm run seed` (below).

- That is the fastest way to inspect **data**.
- `npm run db:types` is the fastest way to inspect **schema**.

Reach for it before writing a migration that assumes a table is empty, and before asking someone to
go and click around the dashboard.

## Replacing the test data — `npm run seed`

`scripts/seed.mjs` deletes **every** recipe in the live database and inserts the ones in
`scripts/seed-data.json`, cover photos included. `npm run seed -- --dry-run` validates the data,
signs in, prepares the photos and reports what it would delete — and writes nothing.

**There is one database and it is production.** The script exists only because the site has no
real content yet. Once it does, stop running it — and delete it rather than guard it.

### Why a script, and not SQL or a migration

- **SQL through `db query`** needs `--read-only` dropped, which needs a human to confirm and which an
  agent cannot run at all (see above). Every reset would also mean hand-writing inserts against the
  current schema again.
- **A migration** would put content into schema history: replayed into every shadow database
  `db:diff` builds, and out of step with the live row the first time a recipe is edited in the wizard.
- **The script writes the way the wizard does**, so test data is shaped exactly like real data and a
  mistake in it fails the way the site would. It signs in as the owner with the publishable key — no
  service-role key, RLS judges it like the browser. Every recipe goes through `save_recipe()`. Every
  photo goes through the wizard's pipeline: square crop, at most 1200px, webp at quality 0.82,
  stored at `recipes/<uuid>.webp`.

### Adding or changing a recipe

Edit `seed-data.json`. Each recipe is the `save_recipe()` payload with three differences:

- **No `slug`.** The script derives it from the title with the site's own `slugify()`, because the
  slug follows the title everywhere else. A hand-typed one that disagreed would change the recipe's
  address the first time it was saved in the wizard. Two titles that slugify alike stop the run.
- **Photos are sources, not paths.** A recipe's `cover`, and optionally a step's `image`, is
  `{ "url": …, "credit": … }`. The script downloads, converts and uploads it, then writes the
  resulting path. `credit` is never sent anywhere; it records the attribution the license asks for.
- **No tags.** Tags are saved by id, and ids are whatever the database handed out, so a data file
  cannot name them. `validate()` refuses `tags` and `tag_ids`, and the script always sends an empty
  list. A seed therefore removes every recipe's tags, though the tags themselves stay: re-tag the
  recipes in the wizard afterwards.

`notes` is not read: it is always sent as `null`, as the wizard sends it on create. The wizard has no
notes field; on edit it passes the saved notes back untouched, so a seeded note would survive an edit
— there is just nowhere in the UI to write one yet.

### What keeps it in step with the app — and what doesn't

- `buildImagePath()` and `IMAGE_PATH_PATTERN` come straight from `lib/supabase/storage.ts`, and
  `slugify()` from `lib/utils.ts`. Node strips the types itself, and neither file imports anything
  local, so there is no copy to drift.
- **The zod schema cannot be imported** — its own imports go through the `@/` alias, which Node does
  not resolve. So `validate()` in the script restates its rules. **Change a rule in
  `lib/recipes/schema.ts` and change it in `validate()` too.** Nothing links them. `save_recipe()`
  and the table checks still reject what the restatement misses — but mid-run, after the delete.
- `toPayload()` in the script mirrors the wizard's. When `save_recipe()` learns to read a new key,
  add it here too, or the seeded recipes will silently lack it.

### Phase order is the failure design

validate → sign in → download and convert every photo → upload → delete all recipes → save each →
remove the old photos.

Everything that can fail cheaply runs before the delete, so a bad URL, a wrong password or a failed
upload leaves the old data exactly as it was (and removes whatever was already uploaded). After the
delete, a recipe that fails to save takes its own new photos with it and the rest carry on. Old photos
are removed only after their rows are gone, and that step never fails the run — the same direction
`deleteRecipe` falls: wasted bytes at worst, never a recipe pointing at a missing file. **A failed run
is fixed by running it again.**

### Traps

- **The public pages lag.** Only the running app can call `updateTag("recipes")`, so after a seed
  the cached list keeps serving the old recipes for up to the 15-minute revalidate window
  ([rendering-and-caching.md](rendering-and-caching.md)). Toggling any recipe's publish state in
  `/admin/manage` clears it at once.
- **Wikimedia refuses large originals.** A direct request for a multi-megapixel original answers 429
  with `retry-after: 600` once a client has fetched a few, and points at its
  [standard thumbnail sizes](https://www.mediawiki.org/wiki/Common_thumbnail_sizes). Use the URL the
  Commons `imageinfo` API returns for `iiurlwidth=1920` — a 1920px thumbnail, or the original when
  the original is narrower. Don't hand-build other widths: a 1280px thumbnail URL was refused in the
  same run that served the 1920px ones. The script honours `Retry-After` for up to five tries.
- **The current photos are CC BY-SA**, which requires attribution wherever they are shown, and the
  site has nowhere to show it. That is tolerable for test data on an unlaunched site. Before launch,
  these photos go — along with the script.
- **`sharp` is not in `package.json`, on purpose.** The script borrows the copy Next installs as
  its own optional dependency. Declaring it as a devDependency rewrites the lockfile to flag sharp's
  platform binaries `dev`, so an `npm ci --omit=dev` install would ship Next without them. If a Next
  upgrade drops it, the script's import fails loudly — revisit then.
- **The orphan sweep does not run.** `sweepOrphans` is scheduled by `after()` inside the app, which a
  script cannot reach. The script removes the photos it replaces itself; any older strays wait for
  the next save in the wizard.
- **Credentials** come from `.credentials.local` (`LOGIN_EMAIL`, `LOGIN_PASSWORD`), the file
  `scripts/dev-login.mjs` reads; the session lives in memory only. The Supabase URL and key come from
  `.env.local` through `node --env-file`. Never print any of them.

## Destructive migrations carry their own gate

A destructive migration should not rely on someone having run that check first.
`20260801190718_remove_ingredient_groups.sql` is the pattern: a `do $$ … raise exception $$` block,
placed **before** the destructive statements, that refuses to proceed if the data it is about to
destroy still exists.

## `save_recipe(payload jsonb) returns bigint`

The only write path for a recipe and its children: ingredients, steps, images and tag links. A payload
with an `id` updates that recipe, one without inserts a new one, and either way the children are
replaced wholesale.

**Why it exists:** Supabase JS sends every statement as its own transaction, so replacing children
with a `delete` plus an `insert` could leave a recipe with no steps.

**Why it is `security invoker`:** a `definer` function would bypass RLS entirely. It also sets
`search_path = ''` and has `execute` revoked from `anon`.

**How to extend it:** read another key off the payload rather than adding parameters, so existing
callers keep working. `create or replace` restates the whole body, so start from the newest migration
that defines it (`20261220120100_save_recipe_tags.sql` today) or an older version silently comes back.

**Two rules it enforces for tags**, whoever calls it: an id in `tag_ids` whose tag no longer exists is
dropped rather than failing the save, and a recipe tagged Vegan is also tagged Vegetarian.

**It does not write `recipe_slug_history`.** The `recipes_record_slug_change` trigger on `recipes` does,
so a rename is recorded whichever way it is made. See [permission-model.md](permission-model.md).

## `record_recipe_view(p_recipe_id bigint) returns void`

The only write path for `recipe_views`, the home page's view counter. It is not recipe content,
which is why it sits outside `save_recipe()`. `RecipeViewBeacon` calls it from the recipe page's
browser, once per mount, on the production deployment only, and never for a signed-in owner.

**Why it is `security definer` and granted to `anon`:** the opposite of `save_recipe()`'s stance, on
purpose. Every visitor is `anon`, and no role holds a write grant on `recipe_views`. Running as its
owner is what lets the one statement through, and the statement is the narrowest write there is: +1
on today's row for one published recipe. Drafts and made-up ids count nothing. The reasoning and the
accepted cost (anyone can inflate a count) are in [permission-model.md](permission-model.md) and the
migration's own comment.

**Its read side is `recipe_view_totals(p_days)`**, `security invoker`, which sums in SQL because
PostgREST cuts responses off at `max_rows` without an error. `getPopularRecipes()` calls it.

**Checking the counts by hand:** `select * from public.recipe_view_totals(30)` fails through
`db query --read-only` with `permission denied for function recipe_view_totals`. The CLI's read-only
role, `supabase_read_only_user`, is neither `anon` nor `authenticated`, and execute is revoked from
`public`. That is expected, not a broken grant. Read the table instead. That role can select it, and
it bypasses RLS, so drafts' rows show too:

```bash
npx supabase db query --remote --read-only "select recipe_id, sum(views) from public.recipe_views where day > current_date - 30 group by 1 order by 2 desc"
```

`npm run seed` wipes the counts with the recipes, through the cascade.

## Constraints worth knowing

- Every child table's `recipe_id` is a real foreign key with `on delete cascade`, so deleting a
  recipe removes its steps, ingredients, images, tag links, view counts and old slugs — **don't write
  cleanup code for that.** But cascade deletes _rows_, not the files those rows name; see
  [image-storage.md](image-storage.md).
- Steps, ingredients and images are unique on `(recipe_id, <ordering column>)`, so a duplicate position
  fails at the database. `recipe_images` is additionally unique on `(recipe_id, storage_path)`, plus
  a partial unique index limiting each recipe to one `is_primary` row.
- None of those constraints is deferrable. Today that bites nothing: `save_recipe()` replaces all
  three tables wholesale, so no update ever swaps two positions in place. It would bite an
  editor that patches rows in place, because Postgres checks a non-deferrable unique constraint after
  every row, so swapping positions 2 and 3 fails halfway even inside one statement. If that editor
  is ever built, the cheapest fix is one migration making the constraints
  `deferrable initially deferred` (checked at commit instead). The scalable one is gapped or
  fractional positions, so an insert never touches its neighbours.
- `recipe_tags` has no ordering column: its primary key is `(recipe_id, tag_id)`, and the app sorts tags
  itself (`compareTags` in `lib/tags/schema.ts`).
- `difficulty` is a Postgres enum, which `db:types` emits as `"easy" | "medium" | "hard"`.
- `updated_at` is maintained by a trigger, not by the app.

## Don't hand-write row types

`types/recipes.ts` derives its aliases from the generated types
(`Database["public"]["Tables"]["recipes"]["Row"]`) rather than restating columns.

That is what caught a hand-written `description: string` disagreeing with a column that was always
nullable.
