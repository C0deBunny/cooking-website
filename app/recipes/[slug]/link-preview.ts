// import types
import type { Recipe } from "@/types/recipes";

/** Bump when `LinkPreviewPicture` looks different, so every recipe's picture gets a new address. */
const DESIGN_VERSION = 1;

/**
 * The address of a recipe's link-preview picture.
 *
 * The version is what makes an edit show up. Chat apps and the CDN keep a picture by its URL, so a
 * fixed address would serve the old photo long after the recipe changed. `updated_at` moves on every
 * save — a trigger owns it — and the route can then cache each address forever.
 */
export function linkPreviewUrl({ slug, updated_at }: Pick<Recipe, "slug" | "updated_at">) {
  return `/recipes/${slug}/link-preview.jpg?v=${DESIGN_VERSION}-${Date.parse(updated_at)}`;
}
