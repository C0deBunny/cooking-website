# Progress: Admin manage-recipes page

<!-- Living log. Append newest entries at the top:
     ## YYYY-MM-DD
     - Did: <what changed> (<sha>)
     - Verified: <how>
     - Next: <what remains> / Blocked: <on what>
-->

## 2026-12-19

- **Edit shipped, by [recipe-edit](../recipe-edit/plan.md), so the action row is complete.** The ✎ in
  `manage/_components/RecipeRow.tsx` is a link to `/admin/edit/[id]`, and its disabled tooltip
  wrapper is gone. The wizard edits in place of the `RecipeForm` the older entries below name.
  Logged there, not here.

## 2026-12-15 — status, reconstructed during the docs audit

- **Status: shipped (`eaadfb8`); edit is the one action still missing.** Four later commits changed
  this page and were never logged here: `d91f002` (header bands, control polish), `3827ad8` (the
  delete confirmation never actually deleted), and `c65bf67` / `632b04a` (view/preview disabled,
  then re-enabled as never broken).
- **Closed: "the table itself is unverified."** `3827ad8` came from exercising delete, and
  `recipe-images/progress.md` (2026-08-08) deleted a real recipe from this table and watched the row
  leave.
- **Risk 3 is answered by design, not by observation.** `togglePublished` calls both
  `updateTag("recipes")` and `revalidatePath("/admin/manage")`, and
  [rendering-and-caching.md](../../rendering-and-caching.md) records why each is needed. No log
  records anyone watching the badge flip after a toggle; one signed-in click settles it.
- **Next, reworded:** the edit route. `RecipeForm` no longer exists — `ee36175` replaced it with the
  wizard — so edit means hydrating the wizard's draft from a saved recipe; `save_recipe()` already
  branches on `payload.id`. The disabled button is in `manage/_components/RecipeRow.tsx` ("The edit
  form isn't built yet").

## 2026-08-01

- Did: built the page — `page.tsx`, `RecipeTableSection`, `RecipeTable`, `RecipeRow`,
  `TableSkeleton`, plus `app/admin/error.tsx`, `getRecipesForAdmin()`, `togglePublished`,
  `deleteRecipe`, and `formatTimestamp()` in `lib/utils.ts` (eaadfb8).
- Did: mounted `Toaster` and `TooltipProvider` in `app/admin/layout.tsx`. Both previously
  existed only in `app/dev/layout.tsx` — a gap `app/dev/_components/OverlaysSection.tsx` warns
  about, and one that fails quietly: `toast()` with no `Toaster` does nothing at all.
- Did: **the repository moved underneath this plan.** `8bb5c4f` landed the create form, the
  public detail page and the draft preview route between the plan being written and being
  implemented. Two non-goals dissolved, `lib/recipes/actions.ts` became an extension rather
  than a new file, and `plan.md` and `decisions.md` were corrected to match — see decision 14.
- Did: two things the plan did not anticipate. `togglePublished` and `deleteRecipe` both
  `.select("id")` and check the row count, because an RLS-refused write returns no error and
  zero rows — trusting the null error would report a silent no-op as success. And the disabled
  edit button needs a `<span>` wrapper to carry its tooltip, since a disabled button swallows
  the pointer events Radix listens for.
- Verified: `typecheck`, `lint` and `format` clean. `npm run build` passes with `/admin/manage`
  partial-prerendered — the real test of the `Suspense` boundary, since that risk only surfaces
  at build time. The `useSearchParams` and `DYNAMIC_SERVER_USAGE` errors in the build output
  were reconfirmed pre-existing by building with the work stashed, matching what
  `docs/plans/admin-sidebar-shell/progress.md` already recorded. `GET /admin/manage` returns
  200 with the static band and the skeleton in the flushed shell.
- Next / Blocked: **the table itself is unverified.** Everything past the gate needs a signed-in
  session, so the accordion, the three controls, publish and delete have not been exercised.
  The specific open item is risk 3 — whether `revalidatePath` actually refreshes the row after a
  publish, or whether `router.refresh()` is needed in the transition.
- Next: the edit route is now the only incomplete action. `RecipeForm` takes no props and is
  create-only, so it needs an optional recipe threaded through it as well as a new route.
