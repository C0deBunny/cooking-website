// import lib
import { z } from "zod";
import { Constants } from "@/types/database";
import { NO_DIFFICULTY, amountChars, digitsOnly } from "./draft";

// import types
import type { Draft, StepImage } from "./draft";

/**
 * The wizard's draft, mirrored into `localStorage` so a refresh, a closed tab or a crash does not
 * throw it away. Plan and reasoning: docs/plans/wizard-draft-autosave/.
 *
 * In-app navigation does not need this — Next 16 hides a page you leave behind React's
 * `<Activity>` instead of unmounting it, so the draft already survives sidebar links and
 * Back/Forward. This covers what Activity cannot: anything that reloads the page.
 *
 * **Everything here is best-effort.** `localStorage` throws when the quota is full, when site data
 * is blocked and in some private modes; every access is wrapped, and a failure makes autosave a
 * no-op rather than taking the wizard down with it.
 */

const STORAGE_KEY = "recipe-wizard:draft";

/**
 * Bump this whenever `Draft` changes shape, together with `draftSchema` below. An entry with any
 * other version is discarded as if it were not there — which loses that draft, but a stale shape
 * hydrated into the wizard would be worse: a missing field reads as `undefined` in an input the
 * sanitisers never saw.
 */
const STORAGE_VERSION = 1;

/**
 * Six days from when the draft was **started**, not last saved (decision 3).
 *
 * ⚠ Coupled to `MIN_AGE_MS` in `lib/images/sweep.ts` (seven days). A stored draft is not a
 * reference the sweep can see, so a photo in it is deleted once it is old enough. No photo is older
 * than the draft holding it, so a draft that expires before the sweep's floor never restores a
 * deleted photo. Lower the sweep's floor and this has to drop below it too.
 */
export const DRAFT_MAX_AGE_MS = 6 * 24 * 60 * 60 * 1000;

const stepImageSchema: z.ZodType<StepImage> = z.union([
  z.null(),
  z.object({ status: z.literal("busy") }),
  z.object({ status: z.literal("done"), path: z.string().min(1) }),
  z.object({ status: z.literal("failed"), reason: z.string() }),
]);

/** Mirrors `Draft` in draft.ts field for field. Change one, change the other — and the version. */
const draftSchema: z.ZodType<Draft> = z.object({
  title: z.string(),
  description: z.string(),
  difficulty: z.string(),
  prep_minutes: z.string(),
  cook_minutes: z.string(),
  servings: z.string(),
  cover: stepImageSchema,
  ingredients: z.array(z.object({ amount: z.string(), unit: z.string(), name: z.string() })).min(1),
  steps: z.array(z.object({ id: z.string().min(1), instruction: z.string(), note: z.string(), image: stepImageSchema })).min(1),
  published: z.boolean(),
});

const storedSchema = z.object({
  version: z.literal(STORAGE_VERSION),
  startedAt: z.number(),
  savedAt: z.number(),
  step: z.number().int().min(0).max(3),
  draft: draftSchema,
});

export type StoredDraft = z.infer<typeof storedSchema>;

export type ReadResult =
  /** `droppedUploads` is set when the only thing in the draft was a photo still uploading. */
  | { kind: "none"; droppedUploads?: number }
  | { kind: "expired"; startedAt: number }
  /** `droppedUploads` counts photos that were mid-upload when the page went away (decision 4). */
  | { kind: "restored"; draft: Draft; step: number; startedAt: number; savedAt: number; droppedUploads: number };

/**
 * Reads the stored draft once, when the wizard mounts on the client.
 *
 * Pure apart from the read: it never removes an expired or invalid entry itself, because it runs
 * inside a `useState` initialiser, which Strict Mode calls twice. The wizard clears on its own
 * schedule, and the next write overwrites a bad entry anyway.
 */
export function readStoredDraft(now: number): ReadResult {
  let raw: string | null;

  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return { kind: "none" };
  }

  if (!raw) return { kind: "none" };

  let parsed: StoredDraft;

  try {
    const result = storedSchema.safeParse(JSON.parse(raw));
    if (!result.success) return { kind: "none" };
    parsed = result.data;
  } catch {
    return { kind: "none" };
  }

  if (now - parsed.startedAt > DRAFT_MAX_AGE_MS) return { kind: "expired", startedAt: parsed.startedAt };

  // A `busy` photo never resolves after a reload: the upload died with the page, and a restored
  // `busy` would hold `uploading` true and Publish disabled forever. A `failed` one has nothing to
  // show, and its error was reported when it happened. Both come back as "no photo".
  let droppedUploads = 0;

  const settle = (image: StepImage): StepImage => {
    if (image?.status === "busy") droppedUploads += 1;
    return image?.status === "done" ? image : null;
  };

  const draft = sanitise({ ...parsed.draft, cover: settle(parsed.draft.cover), steps: parsed.draft.steps.map((step) => ({ ...step, image: settle(step.image) })) });

  if (isPristine(draft)) return { kind: "none", droppedUploads };

  return { kind: "restored", draft, step: parsed.step, startedAt: parsed.startedAt, savedAt: parsed.savedAt, droppedUploads };
}

/**
 * A restored draft enters wizard state without a keystroke, so it gets the keystroke's treatment
 * (decision 12). The ✓ marks only stay honest because every typed value is sanitised on the way in
 * (CLAUDE.md, the recipe wizard) — and `draftSchema` above only checks that these are strings. A
 * sanitiser tightened after a draft was stored, or a difficulty renamed in the database, would
 * otherwise restore a value the schema rejects: a step that un-ticks with every field looking fine.
 *
 * The rules are draft.ts's own sanitisers and the generated enum, not a restatement of them.
 */
function sanitise(draft: Draft): Draft {
  const difficulties: readonly string[] = Constants.public.Enums.recipe_difficulty;

  return {
    ...draft,
    difficulty: difficulties.includes(draft.difficulty) ? draft.difficulty : NO_DIFFICULTY,
    prep_minutes: digitsOnly(draft.prep_minutes),
    cook_minutes: digitsOnly(draft.cook_minutes),
    servings: digitsOnly(draft.servings),
    ingredients: draft.ingredients.map((ingredient) => ({ ...ingredient, amount: amountChars(ingredient.amount) })),
  };
}

export function writeStoredDraft(entry: Omit<StoredDraft, "version">) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, ...entry } satisfies StoredDraft));
  } catch {
    // Quota, blocked storage, private mode. Autosave is a convenience; losing it must not break typing.
  }
}

export function clearStoredDraft() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // As above.
  }
}

/**
 * Nothing typed, nothing chosen, no photo. A pristine draft is never stored, so an untouched
 * wizard never produces a "picked up where you left off" toast on the next visit.
 *
 * `published` counts as a change too: flipping the switch on Review is a choice worth keeping.
 */
export function isPristine(draft: Draft) {
  const blank = (value: string) => value.trim() === "";

  return (
    blank(draft.title) &&
    blank(draft.description) &&
    draft.difficulty === NO_DIFFICULTY &&
    blank(draft.prep_minutes) &&
    blank(draft.cook_minutes) &&
    blank(draft.servings) &&
    draft.cover === null &&
    !draft.published &&
    draft.ingredients.every((ingredient) => blank(ingredient.amount) && blank(ingredient.unit) && blank(ingredient.name)) &&
    draft.steps.every((step) => blank(step.instruction) && blank(step.note) && step.image === null)
  );
}

/** Every uploaded photo the draft holds — what Start over's dialog counts. */
export function uploadedPaths(draft: Draft) {
  return [draft.cover, ...draft.steps.map((step) => step.image)].flatMap((image) => (image?.status === "done" ? [image.path] : []));
}
