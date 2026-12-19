// import lib
import { Suspense } from "react";
import { getRecipes } from "@/lib/recipes/queries";

// import components
import RecipeBrowser from "./_components/RecipeBrowser";
import RecipeGrid from "./_components/RecipeGrid";
import RecipesShell, { ResultBar, SearchRowPlaceholder } from "./_components/RecipesShell";

export default async function Recipes() {
  const recipes = await getRecipes();

  return (
    // ⚠ This fallback is load-bearing: it must hold every recipe card, never a spinner or skeleton.
    // RecipeBrowser reads the URL with useSearchParams, so the prerendered static shell of /recipes
    // contains exactly this fallback, and it is the first thing every visitor receives. Today the
    // layout's navbar reads cookies, so Next then streams
    // RecipeBrowser into the same response, rendered on the server with the real search params: a
    // shared filtered link arrives filtered. Were the layout ever to stop reading request data, the
    // boundary would render in the browser only and this fallback would be the *only* HTML. Either
    // way a skeleton here ships a page with no recipes. Production builds fail without the
    // boundary; dev doesn't, so check a change here with `npm run build` and view-source.
    // docs/rendering-and-caching.md and decision 2 of docs/plans/recipes-search-filter.
    <Suspense
      fallback={
        <RecipesShell controls={<SearchRowPlaceholder />}>
          {recipes.length > 0 ? (
            <>
              <ResultBar shown={recipes.length} total={recipes.length} q="" />
              <RecipeGrid recipes={recipes} />
            </>
          ) : (
            <p className="text-muted-foreground">No recipes found.</p>
          )}
        </RecipesShell>
      }
    >
      <RecipeBrowser recipes={recipes} />
    </Suspense>
  );
}
