"use server";

// import lib
import { revalidatePath, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server-client";
import { requireUser } from "@/lib/auth/queries";
import { slugify } from "@/lib/utils";
import { TAG_GONE_MESSAGE, TAG_LOCKED_MESSAGE, tagExistsMessage, tagIdSchema, tagLabelSchema, type CreateTagState, type TagMutationState } from "@/lib/tags/schema";

// Only async functions may be exported from a "use server" file — the schemas, the state types and
// the messages live in ./schema.ts for that reason. The helpers below are not exported, so they
// never become endpoints.

type Supabase = Awaited<ReturnType<typeof createClient>>;
type PostgrestError = { code: string; message: string };

/**
 * A 23505 on the slug constraint, narrowed **by name** for the same reason `saveRecipe` narrows on
 * `recipes_slug_key`: the code alone says "some unique constraint", and the name is what says "this
 * one". `tags` has only the one unique constraint besides its primary key today, but the name is
 * what keeps a future one from being reported as a duplicate name.
 */
function isSlugConflict(error: PostgrestError) {
  return error.code === "23505" && error.message.includes("tags_slug_key");
}

/**
 * The duplicate-name message, naming the tag that holds the slug. Looked up rather than built from
 * what was typed: "soep" collides with "Soep", and the message should name the one that exists.
 *
 * If the lookup fails or finds nothing (deleted between the insert and here), the typed label is
 * still a fair answer — the insert really did collide.
 */
async function duplicateMessage(supabase: Supabase, slug: string, typed: string) {
  const { data } = await supabase.from("tags").select("label, locked").eq("slug", slug).maybeSingle();

  return data ? tagExistsMessage(data.label, data.locked) : tagExistsMessage(typed, false);
}

/**
 * Why an update or delete matched zero rows. RLS refuses a write silently — no error, no rows — so
 * the action asks the one question that tells the two causes apart: is the tag still there? If it
 * is, the policies' `not locked` filtered it out; if not, it was deleted meanwhile.
 */
async function zeroRowsMessage(supabase: Supabase, id: number) {
  const { data } = await supabase.from("tags").select("locked").eq("id", id).maybeSingle();

  return data?.locked ? TAG_LOCKED_MESSAGE : TAG_GONE_MESSAGE;
}

/**
 * Both invalidations are load-bearing, as in `togglePublished`. `updateTag("recipes")` because the
 * cached public reads carry tag labels and slugs (the cards' diet leaf, the `/recipes` filter, the
 * recipe page's chips) — a rename has to reach them. `revalidatePath("/admin/tags")` because that
 * page is uncached, so no tag covers it, and the client router would keep the list as it was.
 */
function invalidate() {
  updateTag("recipes");
  revalidatePath("/admin/tags");
}

/**
 * Creates one tag from its label. The slug is derived, never typed (decision 10), with the same
 * `slugify` recipe addresses use — so "Soep", "soep" and "Sóep" are one tag, and the unique
 * constraint on `tags.slug` is what says so.
 *
 * Returns the new id so the page can select the tag it just made.
 */
export async function createTag(label: string): Promise<CreateTagState> {
  await requireUser();

  const parsed = tagLabelSchema.safeParse(label);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "That isn't a valid tag name." };
  }

  const slug = slugify(parsed.data);
  const supabase = await createClient();

  // `locked` is left to its default (false). The insert policy's `with check (not locked)` would
  // refuse anything else, which is what keeps a third built-in tag from being made through the API.
  const { data, error } = await supabase.from("tags").insert({ slug, label: parsed.data }).select("id");

  if (error) {
    if (isSlugConflict(error)) {
      return { error: await duplicateMessage(supabase, slug, parsed.data) };
    }

    return { error: "Failed to create the tag: " + error.message };
  }

  // An RLS refusal on insert raises an error rather than returning nothing, so this is belt and
  // braces — but a "success" with no id would leave the page selecting nothing, so it is checked.
  const created = data[0];

  if (!created) {
    return { error: "The tag was not created. Check that you are still signed in." };
  }

  invalidate();

  return { id: created.id };
}

/**
 * Renames one tag. The slug follows the label, so a rename changes the tag's `?tag=` address too —
 * the `/recipes` filter drops a slug it no longer knows, so an old link widens instead of emptying
 * (decision 8).
 *
 * A rename that keeps the slug — "soep" → "Soep" — writes the same slug back onto the same row,
 * which the unique constraint allows: a row never collides with itself.
 */
export async function renameTag(id: number, label: string): Promise<TagMutationState> {
  await requireUser();

  const parsedId = tagIdSchema.safeParse(id);

  if (!parsedId.success) {
    return { error: "That tag could not be identified." };
  }

  const parsed = tagLabelSchema.safeParse(label);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "That isn't a valid tag name." };
  }

  const slug = slugify(parsed.data);
  const supabase = await createClient();

  // .select() is not decoration: a locked tag is filtered out by the update policy, and that comes
  // back as zero rows with no error. Without reading the result it would report success.
  const { data, error } = await supabase.from("tags").update({ slug, label: parsed.data }).eq("id", parsedId.data).select("id");

  if (error) {
    if (isSlugConflict(error)) {
      return { error: await duplicateMessage(supabase, slug, parsed.data) };
    }

    return { error: "Failed to rename the tag: " + error.message };
  }

  if (data.length === 0) {
    return { error: await zeroRowsMessage(supabase, parsedId.data) };
  }

  invalidate();

  return {};
}

/**
 * Deletes one tag, in use or not (decision 9 — the page confirms first and names the cost).
 * `recipe_tags.tag_id` is `on delete cascade`, so the tag leaves every recipe with it and there is
 * no cleanup to write here. The recipes themselves stay.
 */
export async function deleteTag(id: number): Promise<TagMutationState> {
  await requireUser();

  const parsedId = tagIdSchema.safeParse(id);

  if (!parsedId.success) {
    return { error: "That tag could not be identified." };
  }

  const supabase = await createClient();

  // Same reason as in renameTag: the delete policy only matches `not locked` rows, silently.
  const { data, error } = await supabase.from("tags").delete().eq("id", parsedId.data).select("id");

  if (error) {
    return { error: "Failed to delete the tag: " + error.message };
  }

  if (data.length === 0) {
    return { error: await zeroRowsMessage(supabase, parsedId.data) };
  }

  invalidate();

  return {};
}
