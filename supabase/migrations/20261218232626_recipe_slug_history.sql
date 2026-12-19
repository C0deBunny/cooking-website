-- Every address a recipe has given up, so a renamed recipe's old URL redirects instead of 404ing.
-- Design trail: docs/plans/recipe-edit/ (decisions 4 and 13).
--
-- The address follows the title, always (admin-create-wizard decision 9), so editing a published
-- recipe's title moves its URL. This table is what keeps the old one working: /recipes/[slug] looks
-- a missing slug up here and permanently redirects to the recipe's *current* slug. The lookup joins
-- to recipes for that, which is why a chain of renames A → B → C needs no chain of rows: A and B
-- both point at the recipe, and the recipe knows it is C.
--
-- Filled by a trigger rather than by save_recipe(), so every write path records a rename — the
-- wizard, a future script, a hand edit of a row in the Table Editor — and nothing has to remember to.
--
-- The cascade means deleting a recipe takes its old addresses with it. They then 404, which is right:
-- there is nothing left to redirect to.

create table public.recipe_slug_history (
  -- Same rule as recipes.slug, so nothing that could never have been an address gets in.
  slug       text        primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  recipe_id  bigint      not null references public.recipes (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- The cascade and "which old slugs does this recipe have" both look rows up by recipe.
create index recipe_slug_history_recipe_id_idx on public.recipe_slug_history (recipe_id);

alter table public.recipe_slug_history enable row level security;

-- Select is the only grant, for both roles. No role gets insert, update or delete: the one write path
-- is the trigger below, which runs as the table's owner. Same shape as recipe_views
-- (docs/permission-model.md).
revoke all on public.recipe_slug_history from anon, authenticated;
grant select on public.recipe_slug_history to anon, authenticated;

-- An old address is only as public as the recipe it leads to. Without the join, anon could list the
-- former addresses of a draft — and a former address is usually its title. The join covers a draft
-- that *was* published; the trigger's rule 2 covers the other case, a draft's working titles
-- becoming readable the day it is first published, by never recording them.
create policy "anon reads old slugs of published recipes"
  on public.recipe_slug_history for select
  to anon
  using (
    exists (
      select 1 from public.recipes r
      where r.id = recipe_slug_history.recipe_id and r.published
    )
  );

create policy "authenticated reads all old slugs"
  on public.recipe_slug_history for select
  to authenticated
  using (true);

-- The trigger. Two rules, both keyed on `published`, because an address only matters to the public
-- once the public could reach it:
--
-- 1. **A published recipe's current slug beats the history.** When a recipe is published under a
--    slug — inserted, renamed or switched live — any history row for that slug is deleted, whoever
--    it used to point at. That lets a new recipe claim an address another recipe once had, and makes
--    renaming A → B → A leave no row pointing A at itself, so a redirect can never loop.
--    **Only a published one.** A *draft* taking an old address must not delete its redirect: the
--    draft is invisible to visitors, so they would get a 404 where they had a working redirect, and
--    deleting or renaming the draft would never bring it back. Until the draft publishes, the old
--    address keeps redirecting to the recipe that gave it up; when it does publish, `update of
--    published` fires this and its page takes the address over.
-- 2. **On a rename, the old slug is recorded — only if the recipe was published while it held it.**
--    A slug a recipe gave up as a draft was never public, so there is nothing to keep working, and
--    recording it would publish the recipe's working titles the moment it went live: the anon policy
--    above can only test the recipe's *current* `published`. Accepted edge: published → unpublished
--    → renamed while unpublished loses the redirect for the once-public slug.
--    `on conflict` is defensive: a slug can sit in the history while a draft holds it live (rule 1's
--    exception), and if that draft gives it up again the row is simply repointed.
--
-- security DEFINER because the table grants no role a write, and save_recipe() runs as the
-- authenticated caller (security invoker). Running as the owner is what lets this one insert and
-- delete through, and they are the narrowest writes there are: keyed on the row being written.
-- set search_path = '' as everywhere else: every name inside is schema-qualified.
create or replace function public.record_recipe_slug_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.published then
    delete from public.recipe_slug_history where slug = new.slug;
  end if;

  if tg_op = 'UPDATE' and old.published and old.slug is distinct from new.slug then
    insert into public.recipe_slug_history (slug, recipe_id)
    values (old.slug, new.id)
    on conflict (slug) do update set recipe_id = excluded.recipe_id, created_at = now();
  end if;

  return null; -- after trigger: the return value is ignored
end;
$$;

-- A trigger function cannot be called through the API anyway (it returns `trigger`), but Postgres
-- hands `execute` to public on every new function, so take it back rather than leave it implied.
revoke execute on function public.record_recipe_slug_change() from public, anon, authenticated;

-- `update of slug, published` keeps the trigger off every other column's update — the updated_at
-- bump, a description edit through anything but save_recipe(). save_recipe() lists both columns in
-- every update, so each edit save fires it; the function's own checks are what decide whether
-- anything happens, because `update … set slug = slug` counts as an update of slug.
create trigger recipes_record_slug_change
  after insert or update of slug, published on public.recipes
  for each row execute function public.record_recipe_slug_change();

-- Self-check, as 20261215214044_tighten_grants_restore_storage_select.sql does: if the grants or
-- policies are not what this file says, the migration rolls back instead of recording itself as
-- applied.
do $$
begin
  if not has_table_privilege('anon', 'public.recipe_slug_history', 'SELECT')
     or has_table_privilege('anon', 'public.recipe_slug_history', 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER') then
    raise exception 'anon should hold exactly SELECT on public.recipe_slug_history';
  end if;

  if not has_table_privilege('authenticated', 'public.recipe_slug_history', 'SELECT')
     or has_table_privilege('authenticated', 'public.recipe_slug_history', 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER') then
    raise exception 'authenticated should hold exactly SELECT on public.recipe_slug_history';
  end if;

  if (select count(*) from pg_policies where schemaname = 'public' and tablename = 'recipe_slug_history') <> 2 then
    raise exception 'public.recipe_slug_history should carry exactly two policies';
  end if;

  if not exists (select 1 from pg_trigger where tgname = 'recipes_record_slug_change' and tgrelid = 'public.recipes'::regclass) then
    raise exception 'the recipes_record_slug_change trigger is missing';
  end if;
end;
$$;
