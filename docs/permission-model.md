# Permission model

How access is decided in this project, and what would have to change if personal accounts are ever
added. Companion to [database-workflow.md](database-workflow.md) and
[known-issues.md](known-issues.md).

## There are two roles, not three

**Visitor** (`anon`) and **admin** (`authenticated`). There is no normal user account — every account
that can log in is an admin, deliberately.

|                             | read published recipes | read drafts | create / edit / delete |
| --------------------------- | ---------------------- | ----------- | ---------------------- |
| **visitor** — `anon`        | yes                    | no          | no                     |
| **admin** — `authenticated` | yes                    | yes         | yes, any recipe        |

That applies to all four recipe tables. A visitor may read the steps, ingredients and images of a
published recipe; for an unpublished one, the child rows are hidden too, because each child policy
tests the parent's `published` flag rather than trusting that the parent was hidden.

**`recipe_views` is the one deliberate exception, and it runs the other way.** It is not recipe
content: it is the home page's view counter, one row per recipe per day. A visitor _does_ write to
it, but only through `record_recipe_view(p_recipe_id)`, a `security definer` function granted to
`anon` that adds 1 to today's row of one published recipe and nothing else. No role, `authenticated`
included, holds insert, update or delete on the table itself. Anyone can call the function in a loop
and inflate a count; that is accepted for a personal site (home-popular-recipes decision 13). Don't
copy the pattern for anything that matters.

**`recipe_slug_history` is the second table nobody writes to, and it borrows from both sides.** It
maps every slug a recipe has given up to that recipe, so `/recipes/[slug]` can redirect an old
address (recipe-edit decisions 4 and 13). Its writes are like `recipe_views`': no role holds insert,
update or delete, and the one write path is `record_recipe_slug_change()`, a `security definer`
trigger on `recipes` that fires on insert or a slug change. Unlike `record_recipe_view()`, nothing
can call it — `execute` is revoked from `public`, `anon` and `authenticated` — so the wizard, a
script and a hand edit in the Table Editor all record a rename without anyone holding a grant to do
so. Its reads are like the recipe tables': `anon` sees a row only while its recipe is published,
because a former address is usually a former title and would leak a draft's; `authenticated` sees
every row.

**`tags` and `recipe_tags` follow the recipe tables, with two twists** (recipe-tags decisions 1 and
11). `recipe_tags` is an ordinary child table: `anon` reads a link only while its recipe is
published, `authenticated` reads every one, and `save_recipe()` replaces a recipe's links wholesale
(so it holds insert and delete, but no update — its rows are nothing but their primary key).

- **A tag is only as public as the recipes it is on.** `anon` reads a `tags` row only if it is linked
  to at least one published recipe. A tag used only on drafts ("Kerst 2027") can give an unpublished
  recipe away, which is the same reasoning `recipe_slug_history` follows.
- **Two tags are locked, and the database enforces it.** Vegetarian and Vegan are seeded with
  `locked = true`, and the app finds them by slug (the card's leaf, the filter's order, the vegan
  rule). `authenticated`'s write policies on `tags` are split per verb so the lock holds: update and
  delete match only `not locked` rows, and insert and update both check `not locked`, so no one can
  create a second locked tag or lock an ordinary one. **These are the only write policies in the
  project that are not `using (true)`** — they restrict _which rows_, not _who_, so they don't
  contradict the section below. A locked row makes an update or delete affect zero rows without an
  error, which is why the tag actions check the returned rows.

## Why the policies look permissive

Every write policy is `using (true) with check (true)` — the locked-tag policies above aside — and no
table has a `user_id`. Both are
correct for this model:

- Any admin may edit any recipe, so there is no per-row condition to test. `using (true)` is the
  honest expression of that, not a placeholder.
- Recipes are not owned by an account, so there is no ownership fact for a policy to check. Adding
  `user_id` would add a column nothing reads and no policy consults.

**Don't "fix" this by pinning `auth.uid()` or adding an owner column.** It reads like a missing
restriction and isn't one. If the model changes, see the rebuild section below — the change is bigger
than tightening these policies.

## Two layers, both must allow it

Table-level `grant`s are checked separately from RLS policies, and an operation needs both:

```
grant select                 on <all four> to anon, authenticated;
grant insert, update, delete on <all four> to authenticated;
grant select                 on recipe_views to anon, authenticated;   -- no write grant for anyone
grant select                 on recipe_slug_history to anon, authenticated;   -- written only by a trigger
grant select                 on tags, recipe_tags to anon, authenticated;
grant insert, update, delete on tags to authenticated;                -- policies refuse locked rows
grant insert, delete         on recipe_tags to authenticated;         -- replaced wholesale, never updated
```

So an anonymous write is refused twice over — no grant, and no policy. The exceptions are the two
`security definer` functions above, which run as their owner and so pass both layers: that is
exactly why `record_recipe_view()`'s body is a single +1 upsert on a published recipe and nothing
more, and why `record_recipe_slug_change()` only ever deletes and inserts the row keyed on the slug
being written.

**That only became true on 2026-12-15**, with
`20261215214044_tighten_grants_restore_storage_select.sql`. Until then `anon` held _every_ privilege
on all four tables — insert, update, delete and truncate included — and RLS alone stood between it
and a write. The initial migration's grants were correct as written and changed nothing:

> **Trap worth naming:** `grant` only ever adds. Supabase ships default privileges on schema `public`
> that give `anon` and `authenticated` ALL on every table the `postgres` role creates, so a
> migration's `grant select … to anon` lands on a role that already holds more. Making a grant the
> _whole_ grant takes a `revoke all` first. `has_table_privilege()` or `pg_class.relacl` shows what a
> role really holds; reading the migration does not.

The repair migration revokes everything and re-grants exactly the table above, and also removes
those defaults for objects `postgres` creates. So **a new table starts with no privileges for `anon`
or `authenticated`**, and its migration must grant what it needs — forgetting shows up immediately as
`permission denied for table …` rather than as a table quietly open to everyone. Functions are not
covered by that change (EXECUTE to `public` is a global Postgres default a per-schema rule cannot
remove), which is why every function migration here revokes it per function.

To check the live state:

```
npx supabase db query --remote --read-only "select relname, relacl from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'"
```

Expected on each table: `anon=r` and `authenticated=arwd` (plus `postgres` and `service_role`,
which are untouched) — except `recipe_views` and `recipe_slug_history`, which are `anon=r` and
`authenticated=r`, and `recipe_tags`, which is `authenticated=ard`. The slug-history and tags
migrations check this about themselves and roll back if it is not so, as `20261215214044` does.

## What the app-level checks are, and aren't

- `requireUser()` in every **mutating** server action, and `AdminGate` for `/admin` pages, are **UX
  and defence-in-depth**. They keep a logged-out visitor out of the admin UI. `checkSlugTaken` is the
  one action that skips it on purpose — it fires on a keystroke, and `requireUser()` redirects. It
  calls `getCurrentUser()` instead and returns only a boolean, so RLS covers what it reads.
- **RLS is the real boundary.** The publishable key ships to every visitor's browser, so anyone can
  call the Supabase API directly as `anon` without going through the app at all. Nothing in
  `app/` is in the request path for that.

Concretely: `lib/recipes/queries.ts` runs `select("*")` with no `published` filter and still returns
only published recipes to visitors, because the database filters them. Keep new reads honest about
that — the filtering is a policy, not a `where` clause you can forget to write.

## Account creation is the only admission control

Because every account is an admin, there is nothing between "has an account" and "can delete every
recipe." So:

- **Public signups must stay disabled in Supabase Auth.** Accounts are created by hand in the
  dashboard.
- Anyone who obtains an account obtains full write access. That is the intended grant, not a hole.
- Enabling signups would hand write access to anyone who registers. Nothing would error, no test
  would fail, and no warning would appear — the policies would keep doing exactly what they say.

This is the one invariant in the project that lives in a dashboard setting rather than in code, which
is precisely why it is written down here.

## If personal accounts are ever added, this needs a partial rebuild

The moment a non-admin can log in, `authenticated` stops meaning "admin" — and every write policy is
written against `authenticated`. So each `to authenticated` write policy becomes wrong at exactly
that moment, not gradually — the `using (true)` ones and the three locked-tag policies on `tags` alike:
`not locked` says which tags may change, not who may change them. Plan on rebuilding these pieces:

**1. A way to tell an admin from a normal user.** The policies need something to test. Options,
roughly cheapest first:

- A claim in the user's `app_metadata`, read in policies via `auth.jwt()`. No extra table.
- An `admins` table (just `user_id`), with policies testing `exists (select 1 from admins …)`.
  Easy to reason about and to grant/revoke; costs a subquery per policy check.
- A `profiles` table with a `role` column, if profiles are wanted anyway for display names.

> **Trap worth naming now:** gate on `app_metadata`, never on `user_metadata`. A user can edit their
> own `user_metadata` through the client SDK, so a policy trusting it lets anyone promote themselves
> to admin. `app_metadata` is writable only with the service-role key.

**2. Rewrite every `to authenticated` write policy** — the recipe tables', `recipe_tags`' and the
three on `tags` (keeping their `not locked` condition alongside the new test) — to test admin-ness instead of mere authentication, and split
the "reads everything including drafts" policy the same way — a normal user should see drafts no more
than a visitor does.

**3. Decide whether recipes become owned**, which depends on what personal accounts are actually for:

- If it means _other people write their own recipes_, then `recipes` gains
  `user_id uuid references auth.users(id)`, and write policies become
  `using (user_id = auth.uid() or is_admin())`. The three child tables reach ownership through their
  parent rather than carrying their own copy.
- If it means _accounts for saving favourites, comments or shopping lists_, recipes stay unowned and
  the new concepts get their own tables — those are the ones that get `user_id` and per-user policies.

These are very different amounts of work; settle which one is meant before touching the schema.

**4. Tighten the app-level checks too.** `requireUser()` only asks "is anyone logged in." It would
need an admin variant, and `AdminGate` would need to use it — otherwise normal users reach the admin
UI and merely get empty results from RLS, which is a confusing way to be denied.

**5. Revisit Storage, which is a separate policy system with its own four policies.** Since
2026-08-08 the `recipe-images` bucket grants select, insert, update and delete to `authenticated`
and nothing to `anon` — the same "two roles, not three" model this document describes, expressed a
second time on a different surface. That means it inherits this document's problem exactly: every
logged-in account can overwrite or delete every photo. It also has a gap the tables do not — the
bucket is public, so an **unpublished** recipe's photos are fetchable by URL even though RLS hides
the row. Both are recorded and accepted in [image-storage.md](image-storage.md), which is the
document to read before changing anything about the bucket.

**Order matters:** do all of the above _before_ enabling signups, not after. The window between
"signups on" and "policies tightened" is a window where anyone can register and delete every recipe.
