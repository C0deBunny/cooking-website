// import lib
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cn } from "@/lib/utils";
import { getDraftBySlug } from "@/lib/recipes/queries";

// import components
import { SquarePen } from "lucide-react";
import RecipeArticle, { toRecipeView, QUAD_HAIRLINES, RECIPE_BAND_TINT } from "@/components/shared/RecipeArticle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * The owner's view of a recipe, published or not.
 *
 * This exists because the public page cannot show a draft: it reads through the cached, and
 * therefore anonymous, public client, and RLS gives `anon` published recipes only. Reading with
 * the cookie-backed client here is what makes drafts visible — and is also why nothing on this
 * route can be cached.
 *
 * Under /admin, so app/admin/layout.tsx's AdminGate already covers it. No per-page check needed.
 *
 * Everything request-scoped sits inside the Suspense boundary below. `export const dynamic` would
 * express the intent more directly but is rejected outright under `cacheComponents`, so the
 * boundary is the only mechanism available.
 */

type Props = { params: Promise<{ slug: string }> };

async function PreviewContent({ params }: Props) {
  const { slug } = await params;
  const recipe = await getDraftBySlug(slug);

  if (!recipe) notFound();

  return (
    <>
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
        {/* Same variants the manage table uses, so a recipe's status reads identically in both places. */}
        <Badge variant={recipe.published ? "secondary" : "outline"}>{recipe.published ? "Published" : "Draft"}</Badge>

        <p className="text-sm text-muted-foreground">{recipe.published ? "This is live on the site." : "Only you can see this. It won't appear on /recipes until it's published."}</p>

        {/* ml-auto sits on the group, not on a button, so the buttons stay right-aligned whether or
            not a draft's missing "View public page" leaves Edit on its own. Edit is by id: the
            slug in this URL is exactly what an edit can change. */}
        <div className="ml-auto flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/admin/edit/${recipe.id}`}>
              <SquarePen />
              Edit
            </Link>
          </Button>

          {recipe.published ? (
            <Button asChild variant="outline" size="sm">
              <Link href={`/recipes/${recipe.slug}`}>View public page</Link>
            </Button>
          ) : null}
        </div>
      </div>

      <RecipeArticle recipe={toRecipeView(recipe)} />
    </>
  );
}

/**
 * The second skeleton for the same layout, and the one that is easy to miss — the plan-shaped
 * thought is "the skeleton", singular, and this one lives in a different file from the public page.
 * It draws the status strip above the article as well, since that is what this route flushes first.
 *
 * Keep it in step with RecipeFallback in app/recipes/[slug]/page.tsx. They paint the same band and
 * the same welded hero; a change to one that skips the other shows up as a flash on cold load, on
 * the route nobody is looking at while they work on the other.
 */
function PreviewFallback() {
  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
        <Skeleton className="h-6 w-24 rounded-full bg-foreground/8" />
        <Skeleton className="h-4 w-72 bg-foreground/8" />
      </div>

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

          <div className="grid grid-cols-2 border-t border-border sm:grid-cols-4">
            {[0, 1, 2, 3].map((cell) => (
              <div key={cell} className={cn("flex items-center justify-center gap-2.5 border-border px-2.5 py-4", QUAD_HAIRLINES[cell])}>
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

export default function PreviewRecipePage({ params }: Props) {
  // Not async, and does not touch `params` — it only passes the promise down.
  return (
    <div className="w-full">
      <Suspense fallback={<PreviewFallback />}>
        <PreviewContent params={params} />
      </Suspense>
    </div>
  );
}
