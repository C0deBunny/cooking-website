// import lib
import { DESIGN_VERSION } from "@/lib/link-preview/metadata";
import { getPopularRecipes } from "@/lib/recipes/queries";
import { PILE_SIZES } from "./_components/RecipesPreviewPicture";

/**
 * What the /recipes link-preview picture shows right now, and the version that names it: the most
 * visited recipes that have a photo.
 *
 * The version is the recipes in pile order plus their latest `updated_at`, so a new ranking and a
 * replaced photo both give the picture a new address — see `[slug]/link-preview.ts` for why that
 * matters. Both the page and the route call this; the route compares the two.
 */
export async function getPile() {
  const popular = await getPopularRecipes();

  // The list repeats itself when fewer than five recipes are published; a pile should not.
  const recipes = popular.filter((recipe, index) => recipe.recipe_images.length > 0 && popular.findIndex(({ id }) => id === recipe.id) === index).slice(0, PILE_SIZES.length);

  const changed = Math.max(0, ...recipes.map(({ updated_at }) => Date.parse(updated_at)));

  return { covers: recipes.map(({ recipe_images }) => recipe_images[0].storage_path), version: `${DESIGN_VERSION}-${recipes.map(({ id }) => id).join(".")}-${changed}` };
}
