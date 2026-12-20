// import lib
import { detailsSchema, ingredientsSchema, stepsSchema } from "@/lib/recipes/schema";
import { Constants } from "@/types/database";
import { slugify } from "@/lib/utils";
import { compareTags, VEGAN_SLUG, VEGETARIAN_SLUG } from "@/lib/tags/schema";

// import types
import type { RecipeInput } from "@/lib/recipes/schema";
import type { Recipe, RecipeView, RecipeWithChildren, Tag } from "@/types/recipes";

/**
 * The wizard's client state, and the two things it turns into: the payload the server action
 * parses, and the view the live preview renders.
 *
 * Every field is a string because every field is an input. Numbers are parsed on the way out,
 * once, in `toPayload()` — keeping the raw text in state is what lets someone type "0," on the
 * way to "0,5" without the value collapsing under them.
 */

export type IngredientDraft = { amount: string; unit: string; name: string };

/**
 * One photo's entire state, as one field rather than three.
 *
 * `null` is "no photo". The three statuses are the pipeline in `upload.ts`, collapsed to what the
 * rest of the wizard needs to know — `busy` covers both the canvas work and the byte transfer,
 * because `attachment.tsx` renders `processing` and `uploading` identically and the distinction
 * would be one the UI never draws (decision 47).
 *
 * **The union is the point, not the brevity.** Three separate fields would permit "has a path
 * *and* an error", which is meaningless; this shape makes it unrepresentable. And because the
 * state lives on the row, deleting a step takes its state with it — a busy `Set` or error `Map`
 * lifted into `RecipeWizard` outlives the row it describes, so Review would go on reporting a
 * failure for a step that no longer exists, with Publish blocked and no reachable cause
 * (decision 18).
 */
export type StepImage = null | { status: "busy" } | { status: "done"; path: string } | { status: "failed"; reason: string };

/**
 * `id` is client-only and exists for one job: an upload resolves seconds after it starts, and the
 * only mutation primitive is positional. Start an upload on step 3, click ↑ on step 4, and the
 * finished path lands on the wrong step while the genuinely busy one stays `{status:"busy"}`
 * forever — `uploading` never clears, Publish is disabled permanently, and nothing on screen says
 * why. So write-backs go through `replaceById` below, not `replaceAt` (decision 31).
 *
 * It never reaches the payload: `toPayload()` maps step fields explicitly. SSR and hydration
 * generating different ids is harmless for the same reason — it never reaches the DOM.
 *
 * On edit, `fromRecipe()` fills it with the loaded `recipe_steps.id` as a string, and steps added
 * during the edit get a uuid as on create. Neither kind means anything to the database: the payload
 * never carries it, and `save_recipe()` replaces every step row on each save, so the ids a recipe
 * loads with are gone after its next save (decision 1 of docs/plans/recipe-edit/). It is only ever a
 * row identity for the write-backs, which is also why `changedSteps()` can compare payloads and
 * ignore it.
 */
export type StepDraft = { id: string; instruction: string; note: string; image: StepImage };

export type Draft = {
  title: string;
  description: string;
  difficulty: string;
  prep_minutes: string;
  cook_minutes: string;
  servings: string;
  cover: StepImage;

  /**
   * The picked tags, as ids — the one field here that is not a string, because it is not typed:
   * `TagPicker` only ever yields ids it was handed by the tag list, so there is nothing for a
   * sanitiser to do at the keystroke (the same carve-out the image fields have). Order means
   * nothing; `toPayload()` sorts, so edit mode's "changed" never fires on a reorder alone.
   */
  tag_ids: number[];

  ingredients: IngredientDraft[];
  steps: StepDraft[];
  published: boolean;
};

/** Radix Select refuses an empty string as an item value, so "unset" stands in for "no difficulty". */
export const NO_DIFFICULTY = "unset";

export const EMPTY_INGREDIENT: IngredientDraft = { amount: "", unit: "", name: "" };

/**
 * Factories, not shared constants — `{ ...EMPTY_STEP }` would clone one id onto every row, which
 * is the one thing the id exists to prevent. `RecipeWizard` uses the lazy `useState(() =>
 * emptyDraft())` for the same reason.
 */
export function newStep(): StepDraft {
  return { id: crypto.randomUUID(), instruction: "", note: "", image: null };
}

export function emptyDraft(): Draft {
  return {
    title: "",
    description: "",
    difficulty: NO_DIFFICULTY,
    prep_minutes: "",
    cook_minutes: "",
    servings: "",
    cover: null,
    tag_ids: [],
    ingredients: [{ ...EMPTY_INGREDIENT }],
    steps: [newStep()],
    published: false,
  };
}

/* ------------------------------------------------------------------------------------------ *
 * Sanitisers
 *
 * These are what make the stepper's ✓ trustworthy. The tick is a zod `safeParse`, so anything
 * typeable that zod rejects would un-tick the step and re-lock Review with nothing on screen
 * saying why — worse than a wrong tick, not better. Removing the invalid state is the fix;
 * reporting it is not (decision 2).
 *
 * There are two rules because the schema has two: prep/cook/servings are
 * `optionalNumber({ integer: true })`, ingredient amount is `{ integer: false }`.
 *
 * **There is deliberately no sanitiser for the image fields, and that is not an oversight.** The
 * rule in CLAUDE.md — a field with a validation rule and no keystroke sanitiser makes the tick lie
 * — exists because inputs are *typed*. `ImageField` has no text input: it yields either `null` or
 * a path its own pipeline just built, so the state the schema rejects is unreachable by
 * construction rather than sanitised away. Do not bolt a meaningless sanitiser onto a field with
 * no keystrokes, and do not read this absence as the rule being optional.
 * ------------------------------------------------------------------------------------------ */

/** Whole minutes and whole people. A minus sign, a decimal point and `abc` are all untypeable. */
export function digitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

/**
 * Amounts take digits plus at most one separator — a dot, a comma or a slash.
 *
 * The comma is not a nicety: `Number("0,5")` is `NaN`, and a Dutch keyboard and a Dutch cook both
 * produce a comma. Blocking it means a keystroke that silently does nothing. The slash is there
 * because "1/2 tl" is how a recipe is actually written.
 */
export function amountChars(value: string) {
  let separatorSeen = false;

  return [...value.replace(/[^\d.,/]/g, "")]
    .filter((character) => {
      if (/\d/.test(character)) return true;
      if (separatorSeen) return false;

      separatorSeen = true;
      return true;
    })
    .join("");
}

/**
 * "0,5" · "0.5" · "1/2" all mean the same number.
 *
 * Returns null for anything that does not resolve — including the half-typed states the
 * sanitiser above deliberately allows through ("1/", ".", "0/0"). That is not silent: null means
 * "no amount", the live preview renders the ingredient without one, and the next keystroke fixes
 * it. Failing the parse instead would un-tick the step mid-word, which is the thing decision 2
 * exists to avoid.
 */
export function parseAmount(value: string): number | null {
  const text = value.trim().replace(",", ".");
  if (!text) return null;

  const fraction = text.match(/^(\d+)\s*\/\s*(\d+)$/);

  if (fraction) {
    const denominator = Number(fraction[2]);
    return denominator ? Number(fraction[1]) / denominator : null;
  }

  const parsed = Number(text);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/* ------------------------------------------------------------------------------------------ *
 * Tags
 *
 * Not sanitisers — a tag id is never typed — but they guard the same doors. Ids can reach the
 * draft from the picker, from a restored draft and from a saved recipe, and all three go through
 * `withDietRule()`; the two that arrive without the picker also go through `knownTagIds()`.
 *
 * The built-in diet tags are found by slug, never by id: the slugs are locked in the database
 * (recipe-tags decision 11), the ids are whatever the sequence handed out.
 * ------------------------------------------------------------------------------------------ */

type TagIdentity = Pick<Tag, "id" | "slug">;

function dietTagIds(tags: readonly TagIdentity[]) {
  return { vegetarian: tags.find((tag) => tag.slug === VEGETARIAN_SLUG)?.id, vegan: tags.find((tag) => tag.slug === VEGAN_SLUG)?.id };
}

/**
 * Vegan implies Vegetarian (recipe-tags decision 12): if the vegan tag is picked and the
 * vegetarian one is not, it is added. Never removes anything. `save_recipe()` enforces the same
 * rule, so this is what makes the wizard *show* what the server is going to save.
 */
export function withDietRule(ids: readonly number[], tags: readonly TagIdentity[]): number[] {
  const { vegetarian, vegan } = dietTagIds(tags);

  if (vegetarian === undefined || vegan === undefined || !ids.includes(vegan) || ids.includes(vegetarian)) return [...ids];
  return [...ids, vegetarian];
}

/**
 * The tag id that cannot be removed right now — Vegetarian while Vegan is picked — or null. The
 * picker draws that chip without its ✕ and its option disabled, with "with Vegan" beside it.
 */
export function heldTagId(ids: readonly number[], tags: readonly TagIdentity[]): number | null {
  const { vegetarian, vegan } = dietTagIds(tags);
  return vegetarian !== undefined && vegan !== undefined && ids.includes(vegan) ? vegetarian : null;
}

/**
 * Only ids that are still in the tag list, once each. A stored draft can be six days old and a
 * tag can be deleted meanwhile; `save_recipe()` would drop the id silently, but the picker could
 * show no chip for it and the preview no label, so the draft is not left holding it either.
 */
export function knownTagIds(ids: readonly number[], tags: readonly TagIdentity[]): number[] {
  const known = new Set(tags.map((tag) => tag.id));
  return [...new Set(ids)].filter((id) => known.has(id));
}

/**
 * Every sanitiser above, applied to a whole draft at once — for values that enter wizard state
 * without a keystroke. There are two such doors, and each one is a way round the rule that keeps
 * the ✓ marks honest (CLAUDE.md, the recipe wizard):
 *
 * - a draft restored from `localStorage` (`persist.ts`), whose entry may predate a tightened
 *   sanitiser or have been edited by hand (wizard-draft-autosave decision 12);
 * - a saved recipe loaded for editing (`fromRecipe()` below). The database's own checks are not
 *   the sanitisers' rules: `String(0.5)` passes `amountChars`, but nothing promised every stored
 *   number prints as something a keystroke could have produced.
 *
 * One function for both, so a field added with a sanitiser has one more line to add here and no
 * second list to forget. Nothing enforces that. A difficulty the generated enum does not know
 * becomes `NO_DIFFICULTY` rather than a value the schema would reject.
 *
 * The same two doors are where tag ids arrive without the picker, so the tag guards above run here
 * too, against `tags` — the current tag list: ids no longer in it are dropped, and the vegan rule is
 * applied to what remains.
 */
export function sanitiseDraft(draft: Draft, tags: readonly TagIdentity[]): Draft {
  const difficulties: readonly string[] = Constants.public.Enums.recipe_difficulty;

  return {
    ...draft,
    difficulty: difficulties.includes(draft.difficulty) ? draft.difficulty : NO_DIFFICULTY,
    tag_ids: withDietRule(knownTagIds(draft.tag_ids, tags), tags),
    prep_minutes: digitsOnly(draft.prep_minutes),
    cook_minutes: digitsOnly(draft.cook_minutes),
    servings: digitsOnly(draft.servings),
    ingredients: draft.ingredients.map((ingredient) => ({ ...ingredient, amount: amountChars(ingredient.amount) })),
  };
}

/* ------------------------------------------------------------------------------------------ */

/**
 * A saved recipe → the draft the edit wizard starts from, and the baseline `changedSteps()`
 * compares against (docs/plans/recipe-edit/).
 *
 * The inverse of `toPayload()`, field for field: numbers become the text an input would hold, a
 * null becomes an empty input, a null difficulty becomes the Select's sentinel, the primary image
 * becomes a finished cover and every step photo a finished step photo. The children are sorted
 * here as well as in the query — the order *is* the content (`save_recipe()` numbers steps by
 * array position), so it is not left to whichever query happens to call this.
 *
 * The result goes through `sanitiseDraft()` because it enters wizard state without a keystroke —
 * which is also what applies the vegan rule to the loaded tags, against `tags`, the current tag
 * list. `save_recipe()` already holds that rule, so on any recipe it saved this changes nothing,
 * and the baseline `changedSteps()` compares against is what would be saved.
 *
 * An empty list gains one blank row, as `emptyDraft()` has: the panels have no "add the first
 * row" state. A saved recipe cannot have an empty list (`.min(1)` on both), so that is a guard,
 * not a path anything takes today.
 */
export function fromRecipe(recipe: RecipeWithChildren, tags: readonly Tag[]): Draft {
  const text = (value: number | string | null) => (value === null ? "" : String(value));
  const done = (path: string | null): StepImage => (path ? { status: "done", path } : null);

  const ingredients = [...recipe.recipe_ingredients]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((ingredient) => ({ amount: text(ingredient.amount), unit: text(ingredient.unit), name: ingredient.name }));

  const steps = [...recipe.recipe_steps]
    .sort((a, b) => a.step_number - b.step_number)
    .map((step) => ({ id: String(step.id), instruction: step.instruction, note: text(step.note), image: done(step.image_path) }));

  return sanitiseDraft(
    {
      title: recipe.title,
      description: text(recipe.description),
      difficulty: recipe.difficulty ?? NO_DIFFICULTY,
      prep_minutes: text(recipe.prep_minutes),
      cook_minutes: text(recipe.cook_minutes),
      servings: text(recipe.servings),
      cover: done(recipe.recipe_images.find((image) => image.is_primary)?.storage_path ?? null),
      tag_ids: recipe.tags.map((tag) => tag.id),
      ingredients: ingredients.length ? ingredients : [{ ...EMPTY_INGREDIENT }],
      steps: steps.length ? steps : [newStep()],
      published: recipe.published,
    },
    tags
  );
}

/**
 * Draft → the exact object `recipeSchema` parses and `save_recipe()` reads.
 *
 * The stepper parses slices of *this*, not of the draft, so the ✓ marks are checking the thing
 * that will actually be submitted rather than something adjacent to it. Empty strings are left
 * as-is for the fields the schema normalises itself; only the two conversions the schema cannot
 * do — the difficulty sentinel and the fraction — happen here.
 *
 * **The images are the one place this stops being a literal pass-through, and that is worth
 * saying.** The original argument for this function was that the draft holds exactly the fields
 * `save_recipe()` reads, so nothing can be lost in translation. The substance survives — the draft
 * holds a *path* and never a `File`, the submit is still one JSON blob and one transaction, and
 * each ✓ still parses this payload rather than the draft — but `StepImage` is a union, so a path
 * has to be picked out of it. That union is what makes "has a path *and* an error" unrepresentable
 * and what makes a deleted step take its own state with it (decision 18); a plain
 * `image_path: string | null` on the row would restore the pass-through and lose both.
 *
 * A photo still uploading or failed contributes nothing here: `busy` and `failed` both resolve to
 * null. `RecipeWizard` is what stops a half-finished upload from quietly reaching the database as
 * an absent image — it blocks the submit while either is true.
 *
 * `saved` is the recipe being edited, and it adds the two things the draft cannot hold. Its `id`
 * is what turns `save_recipe()` from an insert into an update of that row (`recipeSchema.id`).
 * Its `notes` are passed back unchanged: the column survives with no field in the wizard
 * (decision 16 of the create wizard), and `save_recipe()` overwrites every column it is given, so
 * sending the create path's `null` would erase notes on any recipe that has them — by a save that
 * never showed them. Left out on create, and by `changedSteps()`, which compares drafts.
 */
export function toPayload(draft: Draft, saved?: Pick<Recipe, "id" | "notes">): RecipeInput {
  return {
    ...(saved ? { id: saved.id } : {}),
    slug: slugify(draft.title),
    title: draft.title,
    description: draft.description,
    difficulty: draft.difficulty === NO_DIFFICULTY ? null : (draft.difficulty as RecipeInput["difficulty"]),
    prep_minutes: draft.prep_minutes,
    cook_minutes: draft.cook_minutes,
    servings: draft.servings,

    // Deferred, not removed — the column and save_recipe's read of it both stay (decision 16).
    // An edit carries the saved value through untouched; see `saved` above.
    notes: saved ? saved.notes : null,

    published: draft.published,
    ingredients: draft.ingredients.map((ingredient) => ({
      name: ingredient.name,
      amount: parseAmount(ingredient.amount),
      unit: ingredient.unit,
    })),
    steps: draft.steps.map((step) => ({ instruction: step.instruction, note: step.note, image_path: step.image?.status === "done" ? step.image.path : null })),

    // A list carrying at most one row, flagged primary. `recipe_images` supports many rows with
    // sort_order and one primary, so shaping the payload this way makes a gallery later a UI
    // change rather than a payload change (decision 1).
    images: draft.cover?.status === "done" ? [{ storage_path: draft.cover.path, is_primary: true }] : [],

    // Sorted and deduped so the payload is canonical: the order ids were picked in means nothing to
    // `save_recipe()`, and `changedSteps()` compares payloads as JSON, so without this un-picking
    // and re-picking a tag would mark Details changed over an identical recipe.
    tag_ids: [...new Set(draft.tag_ids)].sort((a, b) => a - b),
  };
}

/** The payload keys each of steps 1–3 owns, in stepper order. See `changedSteps()`. */
const STEP_KEYS = [detailsSchema, ingredientsSchema, stepsSchema].map((schema) => Object.keys(schema.shape));

/**
 * Which of the four steps differ from the recipe as it was loaded — the edit wizard's dots, its
 * "Unsaved changes", Discard's presence and its leave prompt, all from this one answer
 * (decision 9 of docs/plans/recipe-edit/).
 *
 * **It compares payloads, not drafts.** Each side goes through `toPayload()`, so the client-only
 * step ids drop out and a reorder is a change exactly when it changes what would be saved. A photo
 * still uploading or failed counts as changed, because its slot in the payload is empty. Equality
 * is JSON's: both sides are built by the same function, so key order cannot differ.
 *
 * **The slices are the per-step schemas' own keys**, read off their `.shape` rather than listed
 * here, so a field moved between steps or added to one moves its dot with it. Review owns whatever
 * no step schema claims — today `published` (and `notes`, which never differs here). The publish
 * switch lives on Review and is part of what Save writes, so flipping it marks Review, and a
 * payload field added later lands somewhere rather than nowhere.
 *
 * This is not a second notion of "complete". The ✓ marks stay each step's own `safeParse`; this
 * answers a different question — "what would Save change?" — and is drawn separately.
 */
export function changedSteps(draft: Draft, loaded: Draft): boolean[] {
  const now = toPayload(draft);
  const then = toPayload(loaded);

  const differs = (keys: string[]) => keys.some((key) => JSON.stringify(now[key as keyof RecipeInput]) !== JSON.stringify(then[key as keyof RecipeInput]));
  const claimed = STEP_KEYS.flat();
  const rest = Object.keys(now).filter((key) => !claimed.includes(key));

  return [...STEP_KEYS.map(differs), differs(rest)];
}

/**
 * Draft → what the live preview renders, which is the real `RecipeArticle` and not a second
 * renderer built to look like it (decision 15).
 *
 * Two presentation-only differences from `toPayload`, and they exist because this runs against a
 * half-filled form rather than a saved recipe: blank rows are dropped so an untouched ingredient
 * line does not render as an empty bullet, and the numbers are coerced loosely — `Number("")` is
 * 0, so anything that is not a positive number becomes null and the article simply omits that
 * entry.
 *
 * What is *missing* is not filled in here. An empty title stays empty and the article renders
 * "Untitled recipe" itself, under its `placeholders` prop, along with the rest of the empty
 * skeleton — a placeholder smuggled into the data would also be what the checklist and any future
 * reader of this view see.
 *
 * The step filter is the third difference, and it is about photos. Attaching a photo before typing
 * the instruction is the natural order of work, so a step with a finished photo and no text is
 * kept: without that the preview shows no trace of a photo that is genuinely in the draft and
 * genuinely about to be saved. The article renders "No instruction yet." beneath it under
 * `placeholders`, which is only ever reachable here — the prop is off on both saved-recipe routes
 * (decision 26).
 *
 * Tags are resolved against `tags`, the current tag list, and sorted the way every tag list is
 * (`compareTags`): diet tags first. An id the list no longer has is left out rather than shown
 * nameless — `save_recipe()` would drop it too.
 */
export function toPreview(draft: Draft, tags: readonly Tag[]): RecipeView {
  const minutes = (value: string) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  };

  return {
    title: draft.title.trim(),
    description: draft.description.trim() || null,
    difficulty: draft.difficulty === NO_DIFFICULTY ? null : (draft.difficulty as RecipeView["difficulty"]),
    prep_minutes: minutes(draft.prep_minutes),
    cook_minutes: minutes(draft.cook_minutes),
    servings: minutes(draft.servings),

    // Flat, not a `recipe_images` row array — see the note on `RecipeView` in types/recipes.ts.
    // Carrying the row shape here would make the wizard fabricate a one-element list of fake image
    // rows, which is the exact pattern that view exists to prevent (decision 37).
    cover: draft.cover?.status === "done" ? draft.cover.path : null,

    ingredients: draft.ingredients
      .filter((ingredient) => ingredient.name.trim())
      .map((ingredient) => ({
        name: ingredient.name.trim(),
        amount: parseAmount(ingredient.amount),
        unit: ingredient.unit.trim() || null,
      })),
    steps: draft.steps
      .filter((step) => step.instruction.trim() || step.image?.status === "done")
      .map((step) => ({ instruction: step.instruction.trim(), note: step.note.trim() || null, image_path: step.image?.status === "done" ? step.image.path : null })),
    tags: tags
      .filter((tag) => draft.tag_ids.includes(tag.id))
      .map((tag) => ({ slug: tag.slug, label: tag.label }))
      .sort(compareTags),
  };
}

/** Moves an item without mutating, returning the original array when the move is out of bounds. */
export function move<T>(items: T[], from: number, to: number) {
  if (to < 0 || to >= items.length) return items;

  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);

  return next;
}

export function replaceAt<T>(items: T[], index: number, patch: Partial<T>) {
  return items.map((item, i) => (i === index ? { ...item, ...patch } : item));
}

/**
 * The same patch, addressed by identity rather than by position.
 *
 * **Use this for anything that lands asynchronously.** `replaceAt` is correct for a keystroke,
 * where the row cannot have moved between the event and the setState. An upload resolves seconds
 * later, by which time the user may have reordered or deleted the row — and a positional write
 * then patches whichever step now sits at that index, leaving the real one busy forever
 * (decision 31). A row that has been deleted matches nothing and the patch is dropped, which is
 * the correct outcome: its state went with it.
 */
export function replaceById<T extends { id: string }>(items: T[], id: string, patch: Partial<T>) {
  return items.map((item) => (item.id === id ? { ...item, ...patch } : item));
}
