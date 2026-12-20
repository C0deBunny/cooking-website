// import lib
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public-client";
import { createClient } from "@/lib/supabase/server-client";

// import types
import type { RecipeListItem, Recipes, RecipeWithChildren } from "@/types/recipes";

/**
 * The children the detail page renders, ordered by their ordering columns rather than by luck.
 *
 * One constant covers `getRecipeBySlug`, `getDraftBySlug` and `getRecipeForEdit`, so they cannot drift. The images
 * embed is unfiltered here — `toRecipeView()` picks the primary — because the detail page is the
 * surface a gallery would land on first. `getRecipes()` below takes a narrower one on purpose.
 *
 * `tags(*)` goes through `recipe_tags` — PostgREST finds the many-to-many on its own because the
 * junction's primary key is exactly its two foreign keys. Every read using this constant also orders
 * the tags by label, so the article and the wizard list them the same way.
 */
const RECIPE_WITH_CHILDREN = "*, recipe_ingredients(*), recipe_steps(*), recipe_images(*), tags(*)";

/**
 * The recipe list. Cached and tagged, so saveRecipe can invalidate it — uses the public client
 * because reading cookies inside "use cache" is illegal in Next 16.
 *
 * Note there is no `.eq("published", true)`: RLS is what hides drafts from visitors. Don't
 * "fix" that by adding a filter, and don't read the absence of one as a way to see drafts.
 */
export async function getRecipes(): Promise<RecipeListItem[]> {
  "use cache";

  cacheTag("recipes");

  const supabase = createPublicClient();

  // Narrow and primary-filtered, deliberately not RECIPE_WITH_CHILDREN. The filter is what keeps
  // this one row per recipe once a gallery exists, so `RecipeCard` never has to pick; the single
  // column ships one string to a card that needs one string rather than every image column.
  // `getRecipesForAdmin` stays a bare select — the manage page shows no covers (decision 36).
  //
  // `tags(slug, label)` feeds the Tags filter and the cards' diet leaf. RLS on `tags` and
  // `recipe_tags` means anon only ever sees tags of published recipes, so a tag used only on a draft
  // never reaches the filter. Keep the `is_primary` filter scoped to `recipe_images` — it must not
  // become a filter on the recipes themselves.
  const { data, error } = await supabase.from("recipes").select("*, recipe_images(storage_path), tags(slug, label)").eq("recipe_images.is_primary", true).order("created_at", { ascending: false });

  if (error) {
    throw new Error("Failed to fetch recipes: " + error.message);
  }

  return data ?? [];
}

/** How many cards the home page's hand holds. Always five, even with fewer recipes (decision 16). */
const POPULAR_COUNT = 5;

/**
 * The home page's hand: the five most-viewed published recipes of the last 30 days.
 *
 * Takes `getRecipes()` — published only, newest first, covers embedded — and stable-sorts it by the
 * 30-day totals. Recipes with no views keep `getRecipes()` order, so until views build up the hand
 * is simply the newest five. That fill rule has no code of its own, and must not grow any: the
 * stable sort *is* the rule (decision 14). With one to four published recipes the list then
 * repeats itself to five slots — A, B → A, B, A, B, A — so the fan always has its shape, and a
 * caller must key by slot index, not recipe id (decision 16). None published returns `[]`.
 *
 * **The totals are summed in SQL by `recipe_view_totals`, never here.** PostgREST cuts a response
 * off at `max_rows` without an error, and `recipe_views` holds one row per recipe per day — a few
 * dozen recipes over 30 days already passes 1000 rows. Selecting the table and summing in JS would
 * rank against a silently truncated count, and nothing would look wrong.
 *
 * **Nothing may `updateTag("recipes")` when a view is recorded.** The view write sits outside the
 * cache system on purpose: tagging it would throw away every cached recipe read on every visit.
 * New counts reach the page through `cacheLife("hours")` instead, so the ranking is at most an hour
 * late. The `"recipes"` tag is still here so a rename, unpublish or delete refreshes the hand at
 * once, like every other list read.
 *
 * **A failed rpc does not throw, unlike `getRecipes()`.** A broken counter must not take the home
 * page down, so it logs and ranks against empty totals — the newest five. That result is cached
 * for minutes rather than an hour, or a failure during the build would be baked in for the whole
 * hour. Only one `cacheLife` runs per call; if both ever did, Next would take the shorter.
 */
export async function getPopularRecipes(): Promise<RecipeListItem[]> {
  "use cache";

  cacheTag("recipes");

  const recipes = await getRecipes();

  const supabase = createPublicClient();

  const { data, error } = await supabase.rpc("recipe_view_totals", { p_days: 30 });

  if (error) {
    console.error("Failed to fetch recipe view totals; ranking newest first: " + error.message);
    cacheLife("minutes");
  } else {
    cacheLife("hours");
  }

  const views = new Map((data ?? []).map((total) => [total.recipe_id, total.views]));

  // Array.prototype.sort is stable, so ties — including every recipe with no views — keep the
  // newest-first order getRecipes() returned. That is the whole fill rule.
  const ranked = [...recipes].sort((a, b) => (views.get(b.id) ?? 0) - (views.get(a.id) ?? 0)).slice(0, POPULAR_COUNT);

  if (ranked.length === 0) return [];

  return Array.from({ length: POPULAR_COUNT }, (_, slot) => ranked[slot % ranked.length]);
}

/**
 * The manage page's list, and deliberately not getRecipes().
 *
 * getRecipes() is cached and therefore always anonymous, and RLS limits anon to published rows —
 * so reusing it here would render a management page with every draft silently missing. Nothing
 * would throw and nothing would log; the page would simply be wrong, and wrong about precisely
 * the rows it exists to manage. The cookie-backed client is the only one that is
 * `authenticated`, and it cannot be cached, because reading cookies inside "use cache" is
 * illegal in Next 16.
 */
export async function getRecipesForAdmin(): Promise<Recipes> {
  const supabase = await createClient();

  const { data, error } = await supabase.from("recipes").select("*").order("created_at", { ascending: false });

  if (error) {
    throw new Error("Failed to fetch recipes: " + error.message);
  }

  return data ?? [];
}

/**
 * One recipe for the public detail page, with its ingredients and steps.
 *
 * Cached, so it goes through the public client and is therefore always anonymous — which means
 * RLS limits it to published recipes. An unpublished recipe returns null here even for the
 * owner; that is what getDraftBySlug exists for.
 *
 * The cache tag is the broad "recipes" rather than a per-slug one on purpose. The broad tag is
 * needed anyway, and it is what makes a slug rename correct: the old slug's entry has to die or
 * that URL keeps serving the old recipe until the revalidate window lapses.
 */
export async function getRecipeBySlug(slug: string): Promise<RecipeWithChildren | null> {
  "use cache";

  cacheTag("recipes");

  const supabase = createPublicClient();

  const { data, error } = await supabase
    .from("recipes")
    .select(RECIPE_WITH_CHILDREN)
    .eq("slug", slug)
    .order("sort_order", { referencedTable: "recipe_ingredients" })
    .order("step_number", { referencedTable: "recipe_steps" })
    .order("label", { referencedTable: "tags" })
    .maybeSingle();

  if (error) {
    throw new Error("Failed to fetch recipe: " + error.message);
  }

  return data;
}

/**
 * Whether a slug already belongs to a recipe — the wizard's live check on the title field.
 *
 * **Not cached, and it must not become cached.** The entire value of this read is that it reflects
 * the table right now; a `"recipes"`-tagged entry would keep answering "free" for the rest of the
 * revalidate window after the address was taken, which is worse than not checking at all.
 *
 * Server client rather than the public one, for the same reason `getRecipesForAdmin` uses it: anon
 * sees only published rows under RLS, so a *draft* sitting on the slug would come back as free and
 * the save would then fail on a collision this function had just cleared.
 *
 * `exceptId` is for editing. A recipe's own slug is "taken" — by itself — so without it every edit
 * would report its unchanged title as a collision. With it, the recipe being edited does not count
 * against its own address, and every other recipe still does.
 */
export async function isSlugTaken(slug: string, exceptId?: number): Promise<boolean> {
  const supabase = await createClient();

  let query = supabase.from("recipes").select("id").eq("slug", slug);

  if (exceptId !== undefined) query = query.neq("id", exceptId);

  const { data, error } = await query.maybeSingle();

  if (error) {
    throw new Error("Failed to check the recipe address: " + error.message);
  }

  return data !== null;
}

/**
 * The same read for the admin preview, and deliberately a separate function rather than a flag
 * on the one above.
 *
 * Uses the cookie-backed server client, so the request is `authenticated` and RLS allows drafts.
 * That makes it uncacheable — cookies inside "use cache" are illegal — which is also why the
 * public page can't just fall back to it: deciding on the basis of a cookie would make
 * /recipes/[slug] dynamic for every visitor, to serve a preview used twice a month.
 */
export async function getDraftBySlug(slug: string): Promise<RecipeWithChildren | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("recipes")
    .select(RECIPE_WITH_CHILDREN)
    .eq("slug", slug)
    .order("sort_order", { referencedTable: "recipe_ingredients" })
    .order("step_number", { referencedTable: "recipe_steps" })
    .order("label", { referencedTable: "tags" })
    .maybeSingle();

  if (error) {
    throw new Error("Failed to fetch recipe: " + error.message);
  }

  return data;
}

/**
 * One recipe for the edit wizard, by id — the same read as getDraftBySlug, keyed differently.
 *
 * By id rather than slug because the slug is the one thing an edit can change: a rename moves the
 * address, and an edit URL built from it would stop resolving the moment the save landed. The id
 * is the recipe's identity for the life of the row.
 *
 * The cookie-backed client for the same reason as getDraftBySlug — drafts have to be editable, and
 * only `authenticated` can see them — and therefore uncacheable. Same select and child ordering, so
 * the wizard loads the steps in the order the article shows them.
 */
export async function getRecipeForEdit(id: number): Promise<RecipeWithChildren | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("recipes")
    .select(RECIPE_WITH_CHILDREN)
    .eq("id", id)
    .order("sort_order", { referencedTable: "recipe_ingredients" })
    .order("step_number", { referencedTable: "recipe_steps" })
    .order("label", { referencedTable: "tags" })
    .maybeSingle();

  if (error) {
    throw new Error("Failed to fetch recipe: " + error.message);
  }

  return data;
}

/**
 * Where an address a recipe has given up now leads: the recipe's *current* slug, or null.
 *
 * Reads `recipe_slug_history`, which a trigger on `recipes` fills on every rename. The embed goes
 * through to the recipe for its slug today rather than storing the destination, so a chain of
 * renames A → B → C needs no chain of lookups: A and B both point at the recipe, and it knows it is C.
 *
 * Cached and public for the same reasons as getRecipeBySlug, and tagged the same way — a rename is
 * a save, and the save's updateTag("recipes") is what retires a stale answer here. Anonymous, so RLS
 * only returns old addresses of *published* recipes: an unpublished recipe's former address 404s
 * like the recipe itself, rather than redirecting a visitor to a page they cannot see.
 *
 * **Returns null on error rather than throwing**, unlike the reads above. It only ever runs on a
 * page that is already a miss, and a failed lookup there should fall through to the 404 the visitor
 * would have got anyway — not turn a missing page into an error page.
 */
export async function getSlugRedirect(slug: string): Promise<string | null> {
  "use cache";

  cacheTag("recipes");

  const supabase = createPublicClient();

  const { data, error } = await supabase.from("recipe_slug_history").select("recipes(slug)").eq("slug", slug).maybeSingle();

  // ⚠ A failed lookup is cached too — "use cache" stores whatever this returns — and without the
  // short lifetime it would sit there for the default profile, indistinguishable from a real "no
  // redirect": one Supabase blip on the first hit after a rename would 404 the old address, and
  // hand Bingbot and the link previewers a real 404 status, until the next save. Same guard as
  // getPopularRecipes' error path.
  if (error) {
    console.error("Failed to look up an old recipe address; answering 404: " + error.message);
    cacheLife("minutes");
    return null;
  }

  return data?.recipes?.slug ?? null;
}
