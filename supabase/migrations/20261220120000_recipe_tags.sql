-- Recipe tags: a master list the owner manages on /admin/tags, linked to recipes through recipe_tags.
-- Design trail: docs/plans/recipe-tags/ (decisions 1, 9 and 11).
--
-- Tags are their own table rather than a text[] on recipes because they are things in their own
-- right — renamed, deleted, counted, listed on their own page. A rename is one row; a delete is a
-- cascade.
--
-- The link table's primary key is exactly its two foreign keys. That is what lets PostgREST detect
-- the many-to-many relation on its own, so `select("*, tags(slug, label)")` works from recipes with
-- no hint. Do not add a surrogate id to recipe_tags: it would stop being a pure junction and the
-- embed would need `recipe_tags(tags(...))` everywhere.

create table public.tags (
  id         bigint      generated always as identity primary key,
  -- Same rule as recipes.slug. Derived from the label by slugify() in lib/utils.ts, so "Soep", "soep"
  -- and "Sóep" collide here — the unique constraint (tags_slug_key) is the one place duplicates are
  -- refused; the action turns its 23505 into "already exists".
  slug       text        not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  label      text        not null check (label = btrim(label) and char_length(label) between 1 and 40),
  -- Built-in tags (Vegetarian, Vegan) the app depends on by slug: the card's diet leaf and the
  -- filter's order. The policies below refuse every change to a locked row, so the lock holds against
  -- anyone with the publishable key and a session, not just against the UI (decision 11).
  locked     boolean     not null default false,
  created_at timestamptz not null default now()
);

create table public.recipe_tags (
  -- Both cascades do real work: deleting a recipe drops its links, and deleting a tag removes it from
  -- every recipe — which is why deleteTag needs no cleanup code (decision 9).
  recipe_id bigint not null references public.recipes (id) on delete cascade,
  tag_id    bigint not null references public.tags (id) on delete cascade,
  primary key (recipe_id, tag_id)
);

-- The primary key already serves lookups by recipe_id (its leading column). Lookups by tag — the
-- anon policy on tags, "which recipes use this tag" on the admin page, the tag cascade — need their own.
create index recipe_tags_tag_id_idx on public.recipe_tags (tag_id);

alter table public.tags enable row level security;
alter table public.recipe_tags enable row level security;

-- Grants. New tables start with nothing since 20261215214044 removed the default privileges, so
-- this is the whole grant, not an addition to a wider one. recipe_tags gets no UPDATE: its rows are
-- nothing but their primary key, and save_recipe() replaces them with delete + insert.
grant select                 on public.tags, public.recipe_tags to anon, authenticated;
grant insert, update, delete on public.tags to authenticated;
grant insert, delete         on public.recipe_tags to authenticated;

-- tags ---------------------------------------------------------------------------------------------

-- A tag is only as public as the recipes it is on. A tag used only on drafts can give an unpublished
-- recipe away ("Kerst 2027"), the same reasoning recipe_slug_history follows. The subquery runs as
-- anon, so recipe_tags' and recipes' own anon policies apply inside it too.
create policy "anon reads tags of published recipes"
  on public.tags for select
  to anon
  using (
    exists (
      select 1
      from public.recipe_tags rt
      join public.recipes r on r.id = rt.recipe_id
      where rt.tag_id = tags.id and r.published
    )
  );

create policy "authenticated reads all tags"
  on public.tags for select
  to authenticated
  using (true);

-- Three write policies instead of one `for all`, because the lock needs a different shape per verb.
-- `with check (not locked)` on insert stops a second locked tag being created through the API; on
-- update it stops an ordinary tag being switched to locked. `using (not locked)` makes a locked row
-- match nothing — so an update or delete of one affects zero rows and raises nothing, which is why
-- the actions check the returned rows.
create policy "authenticated creates unlocked tags"
  on public.tags for insert
  to authenticated
  with check (not locked);

create policy "authenticated updates unlocked tags"
  on public.tags for update
  to authenticated
  using (not locked)
  with check (not locked);

create policy "authenticated deletes unlocked tags"
  on public.tags for delete
  to authenticated
  using (not locked);

-- recipe_tags ----------------------------------------------------------------------------------------

-- Same rule as the other child tables (recipe_steps, recipe_ingredients, recipe_images).
create policy "anon reads tags of published recipes"
  on public.recipe_tags for select
  to anon
  using (
    exists (
      select 1 from public.recipes r
      where r.id = recipe_tags.recipe_id and r.published
    )
  );

create policy "authenticated reads all recipe tags"
  on public.recipe_tags for select
  to authenticated
  using (true);

-- `for all` like the other child tables; the grants above are what narrow it to insert and delete.
create policy "authenticated writes recipe tags"
  on public.recipe_tags for all
  to authenticated
  using (true)
  with check (true);

-- The two built-in tags. Inserted as postgres (the table owner), which RLS does not apply to, so the
-- insert policy's `not locked` does not stop them. Their slugs are exactly slugify("Vegetarian") and
-- slugify("Vegan"); lib/tags/schema.ts finds them by these, so never change one without the other.
insert into public.tags (slug, label, locked) values
  ('vegetarian', 'Vegetarian', true),
  ('vegan', 'Vegan', true);

-- Self-check, as 20261215214044 and 20261218232626 do: if the grants, policies or built-in rows are
-- not what this file says, the migration rolls back instead of recording itself as applied.
do $$
begin
  if not has_table_privilege('anon', 'public.tags', 'SELECT')
     or has_table_privilege('anon', 'public.tags', 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER') then
    raise exception 'anon should hold exactly SELECT on public.tags';
  end if;

  if not has_table_privilege('anon', 'public.recipe_tags', 'SELECT')
     or has_table_privilege('anon', 'public.recipe_tags', 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER') then
    raise exception 'anon should hold exactly SELECT on public.recipe_tags';
  end if;

  if not has_table_privilege('authenticated', 'public.tags', 'SELECT')
     or not has_table_privilege('authenticated', 'public.tags', 'INSERT')
     or not has_table_privilege('authenticated', 'public.tags', 'UPDATE')
     or not has_table_privilege('authenticated', 'public.tags', 'DELETE')
     or has_table_privilege('authenticated', 'public.tags', 'TRUNCATE, REFERENCES, TRIGGER') then
    raise exception 'authenticated should hold exactly SELECT, INSERT, UPDATE, DELETE on public.tags';
  end if;

  if not has_table_privilege('authenticated', 'public.recipe_tags', 'SELECT')
     or not has_table_privilege('authenticated', 'public.recipe_tags', 'INSERT')
     or not has_table_privilege('authenticated', 'public.recipe_tags', 'DELETE')
     or has_table_privilege('authenticated', 'public.recipe_tags', 'UPDATE, TRUNCATE, REFERENCES, TRIGGER') then
    raise exception 'authenticated should hold exactly SELECT, INSERT, DELETE on public.recipe_tags';
  end if;

  if (select count(*) from pg_policies where schemaname = 'public' and tablename = 'tags') <> 5 then
    raise exception 'public.tags should carry exactly five policies';
  end if;

  if (select count(*) from pg_policies where schemaname = 'public' and tablename = 'recipe_tags') <> 3 then
    raise exception 'public.recipe_tags should carry exactly three policies';
  end if;

  if (select count(*) from public.tags where locked and slug in ('vegetarian', 'vegan')) <> 2 then
    raise exception 'the two built-in tags (vegetarian, vegan) are missing or unlocked';
  end if;
end;
$$;
