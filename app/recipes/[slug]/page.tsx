// import lib
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { cn } from "@/lib/utils";
import { getRecipeBySlug } from "@/lib/recipes/queries";

// import components
import RecipeArticle, { toRecipeView, RECIPE_BAND_TINT } from "@/components/shared/RecipeArticle";
import RecipeViewBeacon from "./_components/RecipeViewBeacon";
import { Skeleton } from "@/components/ui/skeleton";

// import types
import type { Metadata } from "next";

/**
 * The public recipe page — the first consumer `recipes.slug` has ever had.
 *
 * getRecipeBySlug is cached and therefore anonymous, so RLS limits this to published recipes:
 * an unpublished one 404s here even for the owner. /admin/preview/[slug] is how you look at a
 * draft.
 *
 * The Suspense boundary is load-bearing, not decoration. `params` is request data, and with
 * `cacheComponents: true` awaiting it in the page body blocks the whole route from
 * prerendering — the build fails outright rather than degrading. Keeping the await inside a
 * boundary lets the shell prerender while the recipe streams in. Same reasoning as the navbar's
 * getCurrentUser() calls; see CLAUDE.md.
 */

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const recipe = await getRecipeBySlug(slug);

  if (!recipe) return { title: "Recipe not found" };

  return {
    title: recipe.title,
    description: recipe.description ?? undefined,
  };
}

async function RecipeContent({ params }: Props) {
  const { slug } = await params;
  const recipe = await getRecipeBySlug(slug);

  if (!recipe) notFound();

  // The view beacon lives here and not in RecipeArticle, which the admin preview and the wizard also
  // render — an owner checking a draft must never count as a visit. It is also inside the Suspense
  // boundary for free, and only after the 404 check, so a missing slug counts nothing.
  return (
    <>
      <RecipeArticle recipe={toRecipeView(recipe)} />
      <RecipeViewBeacon recipeId={recipe.id} />
    </>
  );
}

/**
 * The same geometry as RecipeArticle, so the swap when the recipe arrives is invisible: tinted
 * band, then the welded hero object — square plus a four-cell stat bar inside one border.
 *
 * ⚠ This is one of **two** skeletons that draw this layout. The other is PreviewFallback in
 * app/admin/preview/[slug]/page.tsx, and it is the one that gets forgotten, because it lives in a
 * different file from the page everyone is thinking about. Change the shape here and change it
 * there, or that route flashes a stale layout on every cold load.
 */
function RecipeFallback() {
  return (
    <div className="w-full">
      <div className={cn("w-full pt-13 pb-10", RECIPE_BAND_TINT)}>
        <div className="w-full max-w-3xl mx-auto px-6">
          <Skeleton className="h-8.5 w-2/3 bg-foreground/8" />
          <Skeleton className="mt-4.5 h-4 w-full bg-foreground/8" />
          <Skeleton className="mt-2 h-4 w-4/6 bg-foreground/8" />
          <Skeleton className="mt-5 h-6 w-20 rounded-full bg-foreground/8" />
        </div>
      </div>

      <div className="w-full max-w-3xl mx-auto px-6 pt-8">
        <div className="overflow-hidden rounded-[18px] border border-border bg-card">
          <Skeleton className="aspect-square w-full rounded-none bg-foreground/8" />

          {/* Four cells with their hairlines kept. The live bar renders one column per value it
              has, but the skeleton cannot know the count before the recipe lands, and four is the
              shape the design is drawn at. */}
          <div className="grid grid-cols-4 border-t border-border">
            {[0, 1, 2, 3].map((cell) => (
              <div key={cell} className={cn("flex items-center justify-center gap-2.5 px-2.5 py-4", cell > 0 && "border-l border-border")}>
                <Skeleton className="size-4.5 shrink-0 rounded-full bg-foreground/8" />
                <div>
                  <Skeleton className="h-4 w-12 bg-foreground/8" />
                  <Skeleton className="mt-1 h-2 w-10 bg-foreground/8" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RecipePage({ params }: Props) {
  // Note this component is deliberately NOT async and does not touch `params` — it only hands
  // the promise down. Awaiting it here is what broke the build.
  return (
    <section className="w-full">
      <Suspense fallback={<RecipeFallback />}>
        <RecipeContent params={params} />
      </Suspense>
    </section>
  );
}
