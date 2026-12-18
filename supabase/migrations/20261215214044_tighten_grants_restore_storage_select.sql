-- Repairs two places where the live database had drifted from what the migrations and docs claim.
-- Found 2026-12-15 by reading pg_policies, pg_class.relacl and pg_default_acl on the hosted project.
-- Nothing here changes the permission model; it makes the database match the model it already
-- described. docs/permission-model.md and docs/known-issues.md (entry 9) carry the full account.

-- ---------------------------------------------------------------------------
-- 1. The storage SELECT policy was missing live
-- ---------------------------------------------------------------------------
-- 20260808140816_recipe_images_storage.sql creates four policies on storage.objects and is recorded
-- as applied, but only three existed: "authenticated reads recipe images" was gone. Whether it was
-- removed in the dashboard or the file gained it after being pushed is not recoverable.
--
-- It is not decoration. storage-api deletes as the caller with `delete … returning *`, and Postgres
-- applies SELECT policies to that statement — so without this policy every `.remove()` affects zero
-- rows and still returns `{ error: null }`. The wizard's ✕, deleteRecipe's file cleanup and the
-- orphan sweep's `.list()` had all been silently doing nothing. docs/image-storage.md, and
-- decision 33 of docs/plans/recipe-images/decisions.md.
--
-- Same name and body as the original, so this restores that policy rather than adding a fifth one
-- (CLAUDE.md's rule against duplicate storage policies is about re-granting what exists; this did
-- not). Dropped first so a replay — e.g. the shadow database `db:diff` builds, where the original
-- migration has already created it — does not fail with 42710.
drop policy if exists "authenticated reads recipe images" on storage.objects;

create policy "authenticated reads recipe images"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'recipe-images');

-- ---------------------------------------------------------------------------
-- 2. Table grants: `anon` held every privilege on all four tables
-- ---------------------------------------------------------------------------
-- 20260801122716_initial_schema.sql grants `select` to anon and select/insert/update/delete to
-- authenticated, intending those to be the *whole* grant. They were not. Supabase sets default
-- privileges on schema public that hand anon and authenticated ALL (arwdDxtm: insert, select,
-- update, delete, truncate, references, trigger, maintain) on every table the postgres role
-- creates — and `grant` only ever adds. The explicit grants were a no-op over a grant that was
-- already wider, so the "no grant" half of "an anonymous write is refused twice over" never held.
--
-- RLS alone was blocking anonymous writes, which it does correctly. This restores the second layer:
-- if RLS were ever disabled on one of these tables, anon would still be refused.
--
-- `revoke all` then `grant` in one transaction (the CLI wraps the file), so there is no instant at
-- which the app's roles hold nothing.
revoke all on public.recipes, public.recipe_steps, public.recipe_ingredients, public.recipe_images from anon, authenticated;

grant select                 on public.recipes, public.recipe_steps, public.recipe_ingredients, public.recipe_images to anon, authenticated;
grant insert, update, delete on public.recipes, public.recipe_steps, public.recipe_ingredients, public.recipe_images to authenticated;

-- The identity columns' sequences got the same default (select, update, usage) for anon. Anon never
-- inserts, so it needs none of it. authenticated's sequence privileges are left alone: identity
-- columns call their sequence without a privilege check, but that is not worth relying on here.
revoke all on all sequences in schema public from anon;

-- ---------------------------------------------------------------------------
-- 3. Stop the default from re-widening the next table
-- ---------------------------------------------------------------------------
-- Without this, the next `create table` in a migration silently hands anon everything again, and
-- the explicit grants in that migration would be a no-op exactly as above. After it, a new table
-- starts with no privileges for anon or authenticated, and its migration must grant what it needs —
-- forgetting fails loudly with `permission denied for table …`, not quietly wide open.
--
-- Scoped to objects created by `postgres`, which is the role migrations run as. supabase_admin has
-- the same defaults; only it can change them, and nothing in this project creates tables as it.
--
-- Functions are deliberately not touched: EXECUTE-to-PUBLIC is a global Postgres default that a
-- per-schema rule cannot remove, which is why every function migration here already revokes it
-- per function.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon;

-- ---------------------------------------------------------------------------
-- 4. Prove it, or roll the whole file back
-- ---------------------------------------------------------------------------
-- Both drifts above were invisible until someone queried the catalog. These checks run inside the
-- migration's transaction, so a push that does not leave the database in the stated shape fails
-- instead of reporting success.
do $$
declare
  t text;
begin
  foreach t in array array['recipes', 'recipe_steps', 'recipe_ingredients', 'recipe_images'] loop
    if not has_table_privilege('anon', 'public.' || t, 'SELECT')
       or has_table_privilege('anon', 'public.' || t, 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER') then
      raise exception 'anon should hold exactly SELECT on public.%', t;
    end if;

    if not has_table_privilege('authenticated', 'public.' || t, 'SELECT')
       or not has_table_privilege('authenticated', 'public.' || t, 'INSERT')
       or not has_table_privilege('authenticated', 'public.' || t, 'UPDATE')
       or not has_table_privilege('authenticated', 'public.' || t, 'DELETE')
       or has_table_privilege('authenticated', 'public.' || t, 'TRUNCATE, REFERENCES, TRIGGER') then
      raise exception 'authenticated should hold exactly SELECT, INSERT, UPDATE, DELETE on public.%', t;
    end if;
  end loop;

  if (select count(*) from pg_policies where schemaname = 'storage' and tablename = 'objects'
        and policyname in ('authenticated reads recipe images', 'authenticated uploads recipe images',
                           'authenticated updates recipe images', 'authenticated deletes recipe images')) <> 4 then
    raise exception 'storage.objects should carry all four recipe-images policies';
  end if;
end;
$$;
