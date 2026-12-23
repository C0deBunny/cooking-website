// import lib
import { drawPicture, loadCover, loadLogo } from "@/lib/link-preview/draw";
import { getRecipeBySlug } from "@/lib/recipes/queries";

// import components
import { formatMinutes, toRecipeView } from "@/components/shared/RecipeArticle";
import LinkPreviewPicture, { PHOTO_SIZE } from "../_components/LinkPreviewPicture";

// import types
import type { RecipeView } from "@/types/recipes";

function toFacts({ prep_minutes, cook_minutes, servings, difficulty }: RecipeView) {
  const total = prep_minutes !== null && cook_minutes !== null ? prep_minutes + cook_minutes : 0;

  return [total > 0 ? formatMinutes(total) : null, servings !== null ? `Serves ${servings}` : null, difficulty ? difficulty[0].toUpperCase() + difficulty.slice(1) : null].filter(
    (fact) => fact !== null
  );
}

/**
 * The picture under a shared recipe link (`og:image`), drawn on request; its address comes from
 * `../link-preview.ts`. getRecipeBySlug is anonymous, so a draft has no picture here, just as it has
 * no page.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const row = await getRecipeBySlug(slug);

  if (!row) return new Response("Not found", { status: 404 });

  const recipe = toRecipeView(row);
  const [photo, logo] = await Promise.all([recipe.cover ? loadCover(recipe.cover, PHOTO_SIZE) : null, loadLogo()]);

  const complete = photo !== null || recipe.cover === null;

  return drawPicture(<LinkPreviewPicture title={recipe.title} facts={toFacts(recipe)} photo={photo} logo={logo} />, complete ? "forever" : "never");
}
