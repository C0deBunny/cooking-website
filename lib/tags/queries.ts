// import lib
import { createClient } from "@/lib/supabase/server-client";
import { compareTags } from "@/lib/tags/schema";

// import types
import type { Recipe, Tag } from "@/types/recipes";

/**
 * Every tag, for the wizard's picker. Built-in tags first, then alphabetical (`compareTags`).
 *
 * Server client and uncached, like `getRecipeForEdit`: only `authenticated` sees a tag used on
 * drafts alone, or on nothing yet — and a brand-new tag has to be pickable the moment it is created.
 */
export async function getTags(): Promise<Tag[]> {
  const supabase = await createClient();

  const { data, error } = await supabase.from("tags").select("*");

  if (error) {
    throw new Error("Failed to fetch tags: " + error.message);
  }

  return (data ?? []).sort(compareTags);
}

/** A tag with the recipes that use it, for the detail pane of `/admin/tags`. */
export type TagWithRecipes = Tag & {
  recipes: Pick<Recipe, "id" | "title" | "slug" | "published">[];
};

/**
 * Every tag with the recipes it is on — drafts included — for `/admin/tags`.
 *
 * Same client and reasons as `getTags()`: draft usage is exactly what visitors may not see, and the
 * page must reflect a create, rename or delete on the next render. The `recipes` embed goes back
 * through `recipe_tags`, the reverse of the many-to-many `getRecipes()` uses.
 */
export async function getTagsForAdmin(): Promise<TagWithRecipes[]> {
  const supabase = await createClient();

  const { data, error } = await supabase.from("tags").select("*, recipes(id, title, slug, published)").order("title", { referencedTable: "recipes" });

  if (error) {
    throw new Error("Failed to fetch tags: " + error.message);
  }

  return (data ?? []).sort(compareTags);
}
