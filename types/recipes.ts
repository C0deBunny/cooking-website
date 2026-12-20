// import types
import type { Database } from "@/types/database";

/**
 * Derived from the generated schema types rather than hand-written, so these can't
 * drift from the database. Regenerate with `npm run db:types` after every migration.
 */
export type Recipe = Database["public"]["Tables"]["recipes"]["Row"];
export type Recipes = Recipe[];

export type RecipeStep = Database["public"]["Tables"]["recipe_steps"]["Row"];
export type RecipeIngredient = Database["public"]["Tables"]["recipe_ingredients"]["Row"];
export type RecipeImage = Database["public"]["Tables"]["recipe_images"]["Row"];
export type Tag = Database["public"]["Tables"]["tags"]["Row"];

/**
 * A tag as every public surface carries it: the slug is its identity (the `?tag=` value, and how the
 * two built-in diet tags are recognised), the label is what is shown. Narrow on purpose — visitors
 * never need `locked` or `created_at`, and the list read ships one of these per tag per recipe.
 */
export type TagRef = Pick<Tag, "slug" | "label">;

export type RecipeDifficulty = Database["public"]["Enums"]["recipe_difficulty"];

/**
 * A recipe with the children the detail page renders, matching the embedded select in
 * `getRecipeBySlug`. Composed from the aliases above rather than restated, so a column change
 * still surfaces here.
 */
export type RecipeWithChildren = Recipe & {
  recipe_ingredients: RecipeIngredient[];
  recipe_steps: RecipeStep[];
  recipe_images: RecipeImage[];
  /** Through `recipe_tags`, which PostgREST resolves on its own (docs/plans/recipe-tags). Ordered by label. */
  tags: Tag[];
};

/**
 * What `getRecipes()` returns, and deliberately not `Recipe[]`.
 *
 * That query is a bare `select("*")` today, so its rows are plain table rows. Adding the cover
 * means adding an embed, and an embed changes the type — a card rendering `recipe.recipe_images`
 * off a `Recipe` would be a compile error, which is the point. The embed is narrow and filtered to
 * the primary in the query, so this is one path per recipe rather than every image column
 * (decision 36).
 */
export type RecipeListItem = Recipe & {
  recipe_images: Pick<RecipeImage, "storage_path">[];
  /** For the /recipes Tags filter and the cards' diet leaf. Not shown as chips on a card (decision 5). */
  tags: TagRef[];
};

/**
 * What `RecipeArticle` renders — deliberately narrower than a row, so a recipe that has never
 * been saved can be rendered without inventing the parts a row would have.
 *
 * The wizard's live preview is the reason. A draft has no `id` on its ingredients and no
 * `step_number` on its steps, and the alternative was an adapter that fabricated both: a
 * fake-row constructor whose only consumer is a preview, needing an update every time a column
 * is added to `recipe_ingredients` or `recipe_steps`. Narrowing the component's prop instead
 * means real rows satisfy this structurally and the two database-backed pages keep working
 * through `toRecipeView()`.
 *
 * `Pick` rather than restated fields, for the same reason the aliases above are derived: a
 * hand-written `description: string` once disagreed with a column that was always nullable.
 * This stays a *view* — a subset chosen by what the article shows — while its nullability comes
 * from the schema and cannot drift from it.
 *
 * ⚠ **Two components render this type, and a field added here has to reach both.** The redesigned
 * `components/shared/RecipeArticle` serves the public page, `/admin/preview/[slug]` and the wizard's
 * Review & Publish panel; `app/admin/_components/recipe-wizard/RecipeArticleCompact` — the
 * pre-overhaul article, kept deliberately — serves the wizard's live rail. They are allowed to look
 * different (decisions 1 and 20 of `docs/plans/recipe-detail-overhaul/`); they are not allowed to
 * disagree about *what a recipe contains*. Add a field to one only and the rail becomes a preview
 * that omits something the save is about to write, which is a preview that lies. This warning sits
 * here rather than in either component because here is where the person who could cause it stands.
 *
 * `notes` was removed from this view on 2026-09-11 with the Notes section it fed (decision 13). The
 * column is untouched — `RecipeRow` still reads it off the row — so restoring the section means
 * adding one name back to the `Pick` below.
 */
export type RecipeView = Pick<Recipe, "title" | "description" | "difficulty" | "prep_minutes" | "cook_minutes" | "servings"> & {
  /**
   * The cover's storage path, flat rather than row-shaped, and this follows directly from the
   * paragraph above. A `recipe_images[]` here would make the wizard fabricate a one-element list
   * of fake image rows — an id, a recipe_id and a sort_order it does not have — which is exactly
   * the fake-row constructor this view exists to avoid. `toRecipeView()` resolves the primary out
   * of the real rows; the wizard's `toPreview()` reads its draft union. The article never learns
   * that a `recipe_images` row exists (decision 37).
   */
  cover: string | null;

  ingredients: Pick<RecipeIngredient, "name" | "amount" | "unit">[];
  steps: Pick<RecipeStep, "instruction" | "note" | "image_path">[];

  /**
   * Ordered by `compareTags` (built-in diet tags first, then label). Both renderers show the diet
   * badge from it (the built-in slugs) and the remaining tags as chips. `toRecipeView()` maps the
   * rows; the wizard's `toPreview()` resolves its draft's ids against the tag list it was given.
   */
  tags: TagRef[];
};
