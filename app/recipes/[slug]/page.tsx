// import lib
import { Suspense } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { cn } from "@/lib/utils";
import { getRecipeBySlug, getSlugRedirect } from "@/lib/recipes/queries";
import { SITE_NAME } from "@/lib/site";
import { linkPreviewUrl } from "./link-preview";

// import components
import RecipeArticle, { toRecipeView, QUAD_HAIRLINES, RECIPE_BAND_TINT } from "@/components/shared/RecipeArticle";
import { PICTURE_SIZE } from "./_components/LinkPreviewPicture";
import RecipeViewBeacon from "./_components/RecipeViewBeacon";
import { Skeleton } from "@/components/ui/skeleton";

// import types
import type { Metadata, Viewport } from "next";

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

/**
 * A slug that is no recipe's *current* address may be one a recipe gave up when it was renamed. If
 * so, this never returns: `permanentRedirect()` throws and sends the visitor to the new address.
 *
 * Called from **both** `generateMetadata` and `RecipeContent`, and neither call is redundant
 * (recipe-edit decision 13):
 *
 * - The page body streams inside Suspense, so by the time it redirects the shell has been sent and
 *   a 308 is impossible. Next emits a meta tag and the browser redirects itself
 *   (`permanentRedirect.md`). That is the one browsers get.
 * - `generateMetadata` is what Next *blocks on* for HTML-limited bots, before any byte is sent, so a
 *   redirect thrown there is a real 308 status. That is the one link previewers (WhatsApp, Slack)
 *   and Bingbot get — `HTML_LIMITED_BOT_UA_RE` in next/dist/…/html-bots.js. Googlebot is *not* on
 *   that list: it runs JavaScript and follows the browser's redirect, so testing with its user
 *   agent shows a 200 and proves nothing. Delete this and the bots on the list see a 200 that
 *   redirects itself.
 *
 * Neither costs a live recipe anything: this only runs after getRecipeBySlug has already missed,
 * and the lookup is cached under the same "recipes" tag, so a renamed recipe's old URL hits the
 * database once per save, not once per visit.
 */
async function redirectIfRenamed(slug: string) {
  const current = await getSlugRedirect(slug);

  if (current) permanentRedirect(`/recipes/${current}`);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const recipe = await getRecipeBySlug(slug);

  if (!recipe) {
    await redirectIfRenamed(slug);
    return { title: "Recipe not found" };
  }

  // What a chat app shows under a shared link. Next fills in og:title, og:description and the
  // twitter:* copies from the fields here. `summary_large_image` is what makes Discord draw the
  // picture full width instead of as a thumbnail.
  return {
    title: recipe.title,
    description: recipe.description ?? undefined,
    openGraph: {
      type: "article",
      siteName: SITE_NAME,
      images: [{ url: linkPreviewUrl(recipe), ...PICTURE_SIZE, type: "image/jpeg", alt: recipe.title }],
    },
    twitter: { card: "summary_large_image" },
  };
}

/**
 * --album-page as hex. Discord paints the bar beside a link preview in this colour; some phone
 * browsers also tint their address bar with it, which is why it is the page's own kraft.
 */
export const viewport: Viewport = { themeColor: "#e2d3bd" };

async function RecipeContent({ params }: Props) {
  const { slug } = await params;
  const recipe = await getRecipeBySlug(slug);

  if (!recipe) {
    await redirectIfRenamed(slug);
    notFound();
  }

  // The view beacon lives here and not in RecipeArticle, which the admin preview and the wizard also
  // render — an owner checking a draft must never count as a visit. It is also inside the Suspense
  // boundary for free, and only after the 404 and redirect checks, so a missing or old slug counts
  // nothing — the visit is counted once, on the address it lands on.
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
              shape the design is drawn at. Four is 2×2 below `sm`, so the cells borrow the live
              bar's QUAD_HAIRLINES — a one-row skeleton would jump to twice its height on a phone. */}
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
