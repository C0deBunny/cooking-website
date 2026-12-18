-- Page views per recipe per day: the signal behind the home page's "most visited this month" hand.
-- Design trail: docs/plans/home-popular-recipes/ (decisions 11–14).
--
-- One row per recipe per day rather than one row per visit. The same rows answer "last 30 days" and
-- "all time", and the table grows by at most one row per recipe per day.
--
-- recipe_id is bigint because recipes.id is a bigint identity column, not a uuid. The cascade means
-- deleteRecipe and `npm run seed` take a recipe's counts with it; no cleanup code is needed.

create table public.recipe_views (
  recipe_id bigint  not null references public.recipes (id) on delete cascade,
  day       date    not null default current_date,
  views     integer not null default 1,
  primary key (recipe_id, day)
);

alter table public.recipe_views enable row level security;

-- Belt and braces: the live default ACL already grants anon/authenticated nothing on new public
-- tables, but this file should not depend on a dashboard setting it cannot see
-- (docs/permission-model.md). Select is the only grant. No role gets insert, update or delete:
-- the one write path is record_recipe_view() below.
revoke all on public.recipe_views from anon, authenticated;
grant select on public.recipe_views to anon, authenticated;

-- A recipe's counts are readable only when the recipe is: same shape as
-- "anon reads steps of published recipes" in the initial schema.
create policy "anon reads views of published recipes"
  on public.recipe_views for select
  to anon
  using (
    exists (
      select 1 from public.recipes r
      where r.id = recipe_views.recipe_id and r.published
    )
  );

create policy "authenticated reads all views"
  on public.recipe_views for select
  to authenticated
  using (true);

-- The write path, and a deliberate exception to the rest of this schema.
--
-- security DEFINER, callable by ANON: the opposite of save_recipe()'s stance, on purpose. Every
-- visitor is anon, a view has to be recorded for anon, and anon has no write grant on the table.
-- Running as the owner is what lets this one statement through, and the statement is the narrowest
-- write there is: +1 on today's row for one published recipe. Drafts and made-up ids match nothing
-- in the select and so count nothing. It returns void, so it cannot be used to probe whether a
-- draft id exists.
--
-- Accepted cost, discussed with the owner (decision 13): anyone can call this in a loop and inflate
-- a count. That is fine for a personal site. Do not copy this pattern for anything that matters.
--
-- set search_path = '' as everywhere else: every name inside is schema-qualified.
create or replace function public.record_recipe_view(p_recipe_id bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.recipe_views (recipe_id, day, views)
  select r.id, current_date, 1
  from public.recipes r
  where r.id = p_recipe_id and r.published
  on conflict (recipe_id, day) do update set views = public.recipe_views.views + 1;
$$;

revoke execute on function public.record_recipe_view(bigint) from public;
grant execute on function public.record_recipe_view(bigint) to anon, authenticated;

-- Views per recipe over the last p_days days, summed in the database.
--
-- Why a function rather than selecting recipe_views and summing in JS: PostgREST caps responses at
-- max_rows and cuts the rest off without an error. 30 days × a few dozen recipes already passes
-- 1000 rows, and the ranking would go wrong with nothing to show for it. PostgREST also refuses
-- aggregates by default.
--
-- security INVOKER: the caller's RLS applies, so anon gets totals for published recipes only.
-- language sql, not plpgsql: in plpgsql the returns-table columns become variables and collide
-- with the table's own columns ("column reference is ambiguous"). The alias keeps it unambiguous
-- either way.
create or replace function public.recipe_view_totals(p_days integer default 30)
returns table (recipe_id bigint, views bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select rv.recipe_id, sum(rv.views)::bigint
  from public.recipe_views rv
  where rv.day > current_date - p_days
  group by rv.recipe_id;
$$;

revoke execute on function public.recipe_view_totals(integer) from public;
grant execute on function public.recipe_view_totals(integer) to anon, authenticated;
