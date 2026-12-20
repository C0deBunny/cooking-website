// import lib
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getRecipeForEdit } from "@/lib/recipes/queries";
import { recipeIdSchema } from "@/lib/recipes/schema";
import { getTags } from "@/lib/tags/queries";

// import components
import RecipeWizard from "@/app/admin/_components/recipe-wizard/RecipeWizard";
import WizardSkeleton from "@/app/admin/_components/recipe-wizard/WizardSkeleton";

/**
 * The recipe wizard in edit mode, over the same write path as create: `save_recipe()` updates the
 * row named by the payload's `id` instead of inserting one.
 *
 * Addressed by id, not slug, because the slug is what an edit can change — see getRecipeForEdit.
 * Under /admin, so app/admin/layout.tsx's AdminGate covers it; no per-page check.
 *
 * The Suspense boundary is required, and for more reasons than on /admin/create: `params` is request
 * data, and so are the cookie reads in getRecipeForEdit and getTags, and with `cacheComponents: true` reaching
 * either outside a boundary fails the build. Both of create's reasons apply as well — the wizard
 * references the server action at its root and mints step ids — so read the comment in
 * app/admin/create/page.tsx before narrowing this.
 */

type Props = { params: Promise<{ id: string }> };

async function EditContent({ params }: Props) {
  const { id } = await params;

  // The segment is a string; the schema is the same one the actions use, so "12abc", "0" and "-3"
  // 404 here rather than reaching the database as a filter that can never match.
  const parsed = recipeIdSchema.safeParse(Number(id));

  if (!parsed.success) notFound();

  // In parallel: the tag list (for the picker) does not depend on the recipe.
  const [recipe, tags] = await Promise.all([getRecipeForEdit(parsed.data), getTags()]);

  if (!recipe) notFound();

  // key={updated_at} is what keeps a revisited edit page honest. Next 16 hides a page you navigate
  // away from behind <Activity> instead of unmounting it, so coming back after a save could reveal
  // the wizard still holding the in-memory draft from before — the old title, a photo since
  // replaced — over a recipe that has moved on. A save bumps updated_at, the key changes, and React
  // mounts a fresh wizard from the saved data. While nothing has been saved, the key is stable and
  // the hidden wizard survives the round trip intact, which is the point of <Activity>.
  //
  // Accepted edge: *any* write bumps updated_at, not only an edit save. Leave an edit unsaved, flip
  // the same recipe's publish switch on Manage, come back, and the unsaved edit is gone — with no
  // prompt, since beforeunload never fires on in-app navigation. Keeping it would be worse: the
  // stale draft still holds the old `published`, so saving it would silently undo the toggle. One
  // person, one tab (decision 3 of docs/plans/recipe-edit/); not worth a merge.
  return <RecipeWizard mode="edit" recipe={recipe} tags={tags} key={recipe.updated_at} />;
}

export default function EditRecipePage({ params }: Props) {
  // Not async, and does not touch `params` — it only passes the promise down.
  return (
    <div className="flex-1">
      <Suspense fallback={<WizardSkeleton />}>
        <EditContent params={params} />
      </Suspense>
    </div>
  );
}
