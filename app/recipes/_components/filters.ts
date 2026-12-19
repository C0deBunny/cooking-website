// import lib
import { formatMinutes } from "@/components/shared/RecipeArticle";
import { recipeFiltersSchema } from "@/lib/recipes/schema";
import { Constants } from "@/types/database";

// import types
import type { MaxTimeStop, RecipeFilters } from "@/lib/recipes/schema";
import type { Recipe } from "@/types/recipes";

/**
 * The /recipes search and filter rules, as plain functions with no React in them.
 *
 * Everything here runs in the browser over the list `getRecipes()` already loaded — there is no
 * query behind a filter change (decision 1 of docs/plans/recipes-search-filter). That holds while
 * the whole list is loaded at once; **the first pagination of `/recipes` breaks it**, because a
 * browser filter over one page answers wrongly. Filtering moves into the query then.
 *
 * Each filter's *matching* is a definition in `FILTERS` below. That is narrower than the plan's
 * "slot for tags" (one definition carrying the URL key, schema, match rule and chip label), on
 * purpose: generalising URL encoding and chips for a filter that does not exist yet would be
 * guesswork. Adding tags touches, deliberately and visibly:
 * - `RecipeFilters` / `recipeFiltersSchema` in lib/recipes/schema.ts — a `tags` field;
 * - `parseFilters` and `toSearchString` here — repeated params (`?tag=a&tag=b`) need `getAll`,
 *   which the `Pick<URLSearchParams, "get">` signature will force you to widen;
 * - a `FILTERS` entry here;
 * - a `FilterChip` kind and its removal in `RecipeBrowser` — a tagged union, so a forgotten case is
 *   a compile error rather than a ✕ that removes the wrong filter;
 * - a group in `FilterGroups` (FilterControls.tsx). `EMPTY_FILTERS` makes both "clear" buttons
 *   cover the new field without being touched.
 */

/** The columns the filters read. A `RecipeListItem` satisfies it, and so does a test fixture. */
export type FilterableRecipe = Pick<Recipe, "title" | "description" | "difficulty" | "prep_minutes" | "cook_minutes">;

export const EMPTY_FILTERS: RecipeFilters = { q: "", difficulty: [], max: null };

/**
 * Lowercased with accents stripped, so "creme" finds "crème" and "SOEP" finds "soep". NFD splits
 * an accented letter into the letter plus a combining mark; removing the marks leaves the letter.
 */
export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/** The words of a query, normalised. An empty or all-space query has none, and matches everything. */
export function searchWords(q: string): string[] {
  return normalize(q).split(/\s+/).filter(Boolean);
}

/**
 * Total time in minutes, or null when the recipe has neither half.
 *
 * A missing half counts as 0, so a recipe with only a cook time is filtered on that — which
 * understates it, and is accepted (decision 4). There is no total column in the database on
 * purpose; see `20260801145317_recipe_content_fields.sql`.
 */
export function totalMinutes(recipe: FilterableRecipe): number | null {
  if (recipe.prep_minutes === null && recipe.cook_minutes === null) return null;
  return (recipe.prep_minutes ?? 0) + (recipe.cook_minutes ?? 0);
}

type FilterDefinition = {
  /** Whether this filter is narrowing anything right now. */
  isActive: (filters: RecipeFilters) => boolean;
  /** Whether a recipe passes this filter. Only called while `isActive`. */
  matches: (recipe: FilterableRecipe, filters: RecipeFilters) => boolean;
  /** Whether it counts toward the Filters button's badge. Search has its own box, so it doesn't. */
  inBadge: boolean;
};

const FILTERS: FilterDefinition[] = [
  {
    // Title and description only — not ingredient names (decision 3). Every word must appear
    // somewhere; the words don't have to be adjacent or in order.
    isActive: (filters) => searchWords(filters.q).length > 0,
    matches: (recipe, filters) => {
      const haystack = normalize(`${recipe.title} ${recipe.description ?? ""}`);
      return searchWords(filters.q).every((word) => haystack.includes(word));
    },
    inBadge: false,
  },
  {
    // Selected chips combine with OR: "easy, medium" is easy or medium (decision 7).
    isActive: (filters) => filters.difficulty.length > 0,
    matches: (recipe, filters) => recipe.difficulty !== null && filters.difficulty.includes(recipe.difficulty),
    inBadge: true,
  },
  {
    // A recipe with no time at all can't promise to fit, so it is hidden while this is set — with
    // no note saying so (decision 4).
    isActive: (filters) => filters.max !== null,
    matches: (recipe, filters) => {
      const total = totalMinutes(recipe);
      return total !== null && filters.max !== null && total <= filters.max;
    },
    inBadge: true,
  },
];

/** The recipes passing every active filter — filters combine with AND — in their original order. */
export function filterRecipes<T extends FilterableRecipe>(recipes: T[], filters: RecipeFilters): T[] {
  const active = FILTERS.filter((filter) => filter.isActive(filters));
  if (active.length === 0) return recipes;
  return recipes.filter((recipe) => active.every((filter) => filter.matches(recipe, filters)));
}

/** The number on the Filters button: how many filter groups (not values) are narrowing. */
export function activeFilterCount(filters: RecipeFilters): number {
  return FILTERS.filter((filter) => filter.inBadge && filter.isActive(filters)).length;
}

/** Whether anything at all — search included — is narrowing the list. */
export function hasAnyFilter(filters: RecipeFilters): boolean {
  return FILTERS.some((filter) => filter.isActive(filters));
}

/** Read the filters out of the URL. Never throws; invalid values become "no filter". */
export function parseFilters(params: Pick<URLSearchParams, "get">): RecipeFilters {
  return recipeFiltersSchema.parse({
    q: params.get("q") ?? undefined,
    difficulty: params.get("difficulty") ?? undefined,
    max: params.get("max") ?? undefined,
  });
}

/**
 * The query string for a filter state — `"?q=soep&difficulty=easy,medium&max=45"`, or `""` when
 * nothing is set. Canonical: `q` trimmed, difficulty in enum order whatever order it was given in,
 * empty fields omitted — so two states that filter the same way always produce the same string.
 * `RecipeBrowser`'s URL sync compares states through this, and relies on exactly that.
 *
 * Written by hand rather than with `URLSearchParams.toString()`, which would encode the commas as
 * `%2C`. The parser reads both.
 */
export function toSearchString(filters: RecipeFilters): string {
  const parts: string[] = [];
  const q = filters.q.trim();
  if (q) parts.push("q=" + encodeURIComponent(q).replace(/%20/g, "+"));
  const difficulty = Constants.public.Enums.recipe_difficulty.filter((value) => filters.difficulty.includes(value));
  if (difficulty.length > 0) parts.push("difficulty=" + difficulty.join(","));
  if (filters.max !== null) parts.push("max=" + filters.max);
  return parts.length > 0 ? "?" + parts.join("&") : "";
}

/** "≤ 45 min", "≤ 1 h 30", or "Any time" — the slider's printed value and the applied chip's label. */
export function formatMaxTime(max: MaxTimeStop | null): string {
  return max === null ? "Any time" : `≤ ${formatMinutes(max)}`;
}
