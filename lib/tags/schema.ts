// import lib
import { z } from "zod";
import { slugify } from "@/lib/utils";

// import types
import type { TagRef } from "@/types/recipes";

/**
 * Tags: the label rules, the action state, and the two built-in diet tags.
 * Design trail: docs/plans/recipe-tags/.
 */

/** Matches the `char_length(label) between 1 and 40` check on `tags.label`. */
export const TAG_LABEL_MAX = 40;

/**
 * A tag's name as the owner types it. The slug is never typed — it is `slugify(label)`, the same
 * function recipe addresses use — so a label with nothing in `[a-z0-9]` (an emoji alone) has no
 * address and is refused here, as a recipe title is.
 */
export const tagLabelSchema = z
  .string()
  .trim()
  .min(1, "A tag needs a name.")
  .max(TAG_LABEL_MAX, `Keep a tag under ${TAG_LABEL_MAX + 1} characters.`)
  .refine((label) => slugify(label) !== "", { message: "A tag needs at least one letter or number." });

/** Validated as strictly as `recipeIdSchema`: a server action is a public endpoint. */
export const tagIdSchema = z.number().int().positive();

/**
 * The built-in diet tags (decision 11). Seeded by `20261220120000_recipe_tags.sql` with these exact
 * slugs and locked there, so the database refuses to rename or delete them — which is what makes the
 * slug a safe key for the card's leaf, the filter's order and the wizard's vegan rule.
 *
 * The type's values *are* the slugs, so a `Diet` can be used as a `?tag=` value directly.
 */
export const VEGETARIAN_SLUG = "vegetarian";
export const VEGAN_SLUG = "vegan";

export type Diet = typeof VEGETARIAN_SLUG | typeof VEGAN_SLUG;

export const DIET_SLUGS: readonly Diet[] = [VEGETARIAN_SLUG, VEGAN_SLUG];

export function isDietSlug(slug: string): slug is Diet {
  return slug === VEGETARIAN_SLUG || slug === VEGAN_SLUG;
}

/**
 * The one marker a recipe shows. Vegan wins over vegetarian: every vegan recipe carries both tags
 * (decision 12), and the more specific one is the useful one to show.
 */
export function dietOf(tags: readonly Pick<TagRef, "slug">[]): Diet | null {
  if (tags.some((tag) => tag.slug === VEGAN_SLUG)) return VEGAN_SLUG;
  if (tags.some((tag) => tag.slug === VEGETARIAN_SLUG)) return VEGETARIAN_SLUG;
  return null;
}

/**
 * Built-in tags first (vegetarian, then vegan), the rest alphabetically. Every list of tags the
 * owner or a visitor sees uses this order.
 */
export function compareTags(a: Pick<TagRef, "slug" | "label">, b: Pick<TagRef, "slug" | "label">): number {
  const rank = (tag: Pick<TagRef, "slug">) => (tag.slug === VEGETARIAN_SLUG ? 0 : tag.slug === VEGAN_SLUG ? 1 : 2);
  return rank(a) - rank(b) || a.label.localeCompare(b.label, "nl", { sensitivity: "base" });
}

/**
 * What `createTag`, `renameTag` and `deleteTag` return. They take arguments and return their failure
 * rather than redirecting, like `togglePublished`: they are called from a client component that has
 * to keep the page, the selection and the typed text where they are, and show the error beside the
 * field that caused it.
 */
export type TagMutationState = {
  error?: string;
};

/** `createTag` also hands back the new tag's id, so `/admin/tags` can select it. */
export type CreateTagState = TagMutationState & {
  id?: number;
};

/**
 * The duplicate-name refusal (plan: "A duplicate name is refused"). Names the tag that already holds
 * the slug — which may be spelled differently ("soep" vs "Soep") — and says when it is a built-in one,
 * since that one can't be renamed out of the way.
 */
export function tagExistsMessage(label: string, locked: boolean) {
  return `“${label}” already exists${locked ? " (built in)" : ""}.`;
}

/**
 * Why a rename or delete of a built-in tag matched nothing. The database is what refuses it — the
 * update and delete policies only match `not locked` rows — so this is what the actions say when the
 * returned rows come back empty for a tag that is still there.
 */
export const TAG_LOCKED_MESSAGE = "Vegetarian and Vegan are built in, so they can't be renamed or deleted.";

/** The other reason a rename or delete matches nothing: the tag was deleted meanwhile, in another tab. */
export const TAG_GONE_MESSAGE = "That tag no longer exists. It may have been deleted in another tab.";
