"use client";

// import lib
import { useActionState, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ArrowUpRight, Check, CircleAlert, Lock, RotateCcw, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { detailsSchema, ingredientsSchema, stepsSchema } from "@/lib/recipes/schema";
import { slugify } from "@/lib/utils";
import { changedSteps, emptyDraft, fromRecipe, replaceById, toPayload, toPreview } from "./draft";
import { DRAFT_MAX_AGE_MS, clearStoredDraft, isPristine, readStoredDraft, uploadedPaths, writeStoredDraft } from "./persist";

// import actions
import { checkSlugTaken, saveRecipe } from "@/lib/recipes/actions";

// import components
import Link from "next/link";
import DetailsPanel from "./DetailsPanel";
import DiscardChangesDialog from "./DiscardChangesDialog";
import IngredientsPanel from "./IngredientsPanel";
import PreviewRail from "./PreviewRail";
import ReviewPanel from "./ReviewPanel";
import StartOverDialog from "./StartOverDialog";
import Stepper, { STEPS, stepTitle } from "./Stepper";
import StepsPanel from "./StepsPanel";
import WizardSkeleton from "./WizardSkeleton";
import { HEADER_ACTION_CLASS } from "../AdminPageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// import types
import type { Draft, StepImage } from "./draft";
import type { ReadResult } from "./persist";
import type { RecipeFormState, RecipeInput } from "@/lib/recipes/schema";
import type { Recipe, RecipeWithChildren, Tag } from "@/types/recipes";

/**
 * The recipe creator and editor: four steps over one submit.
 *
 * Lives in app/admin/_components/ rather than under app/admin/create/ because two sibling routes
 * render it: `/admin/create` with no props, and `/admin/edit/[id]` with `mode="edit"` and the
 * saved recipe. Edit mode differs only where create's behaviour would be wrong for a recipe that
 * already exists — every step open, a header naming the recipe, a dot per changed step, Discard
 * instead of Start over, and **no autosave at all** (docs/plans/recipe-edit/, decisions 7–12).
 *
 * **The step lives in client state, not in the URL.** A recipe cannot be saved in pieces —
 * `save_recipe()` writes the whole thing in one transaction — so real routes per step would
 * advertise a durability the write path does not have, and `?step=` would need its own Suspense
 * boundary under `cacheComponents` for the same reason `usePathname` already does. The cost,
 * accepted: no deep link to a step, and the browser Back button leaves the wizard rather than
 * stepping back through it (decision 1).
 *
 * **Nothing is saved to the site until Review — but the draft is kept in the browser.** Every change
 * is mirrored into localStorage and restored automatically the next time the wizard mounts, so a
 * refresh, a closed tab or a crash loses nothing (docs/plans/wizard-draft-autosave/). In-app
 * navigation never needed that: Next hides a page you leave behind `<Activity>` rather than
 * unmounting it, which is also why this component resets itself after a successful save. That is
 * create only. An edit is never stored — the browser's "Leave site?" guards it instead — and the
 * edit route keys this component on the recipe's `updated_at`, so a recipe saved since this
 * instance mounted remounts it rather than revealing the stale copy Activity kept.
 */

/**
 * Long enough that typing a title is one check rather than thirty, short enough that the answer is
 * there before anyone reaches Review. The delay is why nothing may *depend* on the check having
 * run — for most of the time the title is being typed, it hasn't.
 */
const SLUG_CHECK_DELAY_MS = 400;

/** How long the restored toast stays up, and how long the two that report a loss do (plan, open questions). */
const RESTORED_TOAST_MS = 6_000;
const WARNING_TOAST_MS = 10_000;

/**
 * Renders the skeleton until the component is running in the browser, then the wizard.
 *
 * The stored draft can only be read client-side, and it has to be read *before* the first real
 * render — reading it in an effect afterwards would mean a synchronous setState there, and an
 * autosave effect that could write the empty starting form over the stored draft before the read
 * landed. So the wizard waits: the server and the hydrating render both see `false` and draw the
 * skeleton, and the wizard's `useState` initialisers run once, in the browser, with storage to hand.
 *
 * Edit mode reads no storage, and goes through the same gate anyway: one way into the wizard, and
 * no server/browser render pair to keep identical for anything mode-specific.
 *
 * The props are a union so that `<RecipeWizard tags={…} />` stays create, and edit cannot be asked
 * for without the recipe it edits.
 *
 * `tags` is every tag that exists, for the picker on Details (docs/plans/recipe-tags). Both modes
 * need it, and it is read live rather than captured: the initial draft is checked against it once,
 * but the picker and the preview follow whatever the route last rendered.
 */
type Props = ({ mode?: "create" } | { mode: "edit"; recipe: RecipeWithChildren }) & { tags: Tag[] };

export default function RecipeWizard(props: Props) {
  const inBrowser = useSyncExternalStore(subscribeToNothing, isBrowser, isServer);

  return inBrowser ? <Wizard recipe={props.mode === "edit" ? props.recipe : null} tags={props.tags} /> : <WizardSkeleton />;
}

function subscribeToNothing() {
  return () => {};
}
const isBrowser = () => true;
const isServer = () => false;

/** What `saveRecipe` returned, plus the payload string it was answering — see `saveError`. */
type WizardFormState = RecipeFormState & { submitted?: string };

function Wizard({ recipe, tags }: { recipe: RecipeWithChildren | null; tags: Tag[] }) {
  /* ---------------------------------------------------------------------------------------- *
   * Create or edit
   *
   * `edit` is null on create. On edit it holds the recipe as loaded and the draft that converts to:
   * the baseline every "changed" below is measured against, and what Discard puts back. State
   * that is never set — it changes only by remounting, which the route's `key={recipe.updated_at}`
   * does whenever the saved recipe is newer than this instance.
   *
   * ⚠ **Edit mode never touches storage: no read, no write, no clear, no toast about a stored
   * draft, no post-save reset.** There is one storage key and it holds the owner's half-written
   * *new* recipe, and an edit save redirects to /admin/preview/ exactly as a create save does — so
   * the create path's clear-on-success, run on an edit, deletes that draft (the plan's first risk).
   * Every storage call in this component sits behind a check on `edit`; keep it that way in
   * anything added here.
   * ---------------------------------------------------------------------------------------- */

  const [edit] = useState(() => (recipe ? { recipe, loaded: fromRecipe(recipe, tags) } : null));

  // Read once, here, before anything can write — on create. Lazy throughout: the restored draft
  // decides the initial state, and `emptyDraft()` mints a uuid for its first step — the eager form
  // would call it on every render and throw the row's identity away each time.
  //
  // On edit storage is not read at all. "none" is what every create-only effect below already
  // treats as nothing to announce, and each of them checks `edit` outright as well.
  const [stored] = useState<ReadResult>(() => (edit ? { kind: "none" } : readStoredDraft(Date.now(), tags)));
  const [draft, setDraft] = useState<Draft>(() => edit?.loaded ?? (stored.kind === "restored" ? stored.draft : emptyDraft()));
  const [step, setStep] = useState(() => initialStep(stored));
  const [startOverOpen, setStartOverOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);

  // When the stored draft was begun — what its six-day expiry counts from (decision 3). A ref: it
  // never renders, and it must survive the re-renders every keystroke causes.
  const startedAt = useRef<number | null>(stored.kind === "restored" ? stored.startedAt : null);

  // Once-only guard for the restore toasts. An empty dependency array is not enough: Strict Mode
  // runs effects twice on mount, and Activity re-runs them every time it reveals this page.
  const announced = useRef(false);

  // Set only once a save is known to have landed — Next's documented pattern sets the flag after the
  // success, never before the attempt (preserving-ui-state.md, "Resetting stale status messages").
  // Create only: on edit it is never set, so the reset below never runs.
  const saved = useRef(false);

  /* ---------------------------------------------------------------------------------------- *
   * Clearing after a successful save (decision 5, as amended)
   *
   * A save that works never returns: `saveRecipe` redirects to the preview, and Next turns that into
   * a rejected promise. So the success signal is *which* redirect, read off the error — and nothing
   * else may count as one. Three other outcomes also end with this component gone, and each must
   * keep the draft:
   *
   * - `requireUser()` redirects to "/" when the session has died. Same kind of error, other address.
   * - An action that throws — a stale action id after a deploy, a 5xx — is rethrown by
   *   `useActionState` into app/admin/error.tsx, which unmounts the wizard.
   * - A redirect remounts this subtree through Next's RedirectErrorBoundary rather than only hiding
   *   it, and nothing promises the old copy's cleanup runs before the new copy reads storage.
   *
   * Clearing here, as the rejection passes through, happens before React renders any of that, so no
   * ordering question arises. The match is on Next's error digest — there is no public
   * `isRedirectError` — and it fails safe: if the format ever changes, a saved recipe leaves its draft
   * behind (and the live address check flags the title as taken), never the other way round.
   *
   * **On edit the same signal does something else entirely, and the branch is the whole point.**
   * An edit save redirects to /admin/preview/ too, and clearing storage there would delete the new
   * recipe the owner has half-written in Create. Edit fires the "Changes saved" toast instead — the
   * admin layout's `<Toaster>` outlives the navigation, so it shows on the preview page (decision
   * 12 of docs/plans/recipe-edit/). If the digest match ever fails, an edit save simply goes
   * unannounced. Create fires no toast: landing on its own preview is the confirmation it has
   * always had.
   * ---------------------------------------------------------------------------------------- */

  // Here rather than in ReviewPanel so a returned error outlives that panel: a slug collision
  // sends the user back to Details, which unmounts Review and would take the message with it.
  //
  // A returned error comes back stamped with the exact payload string that was refused —
  // `saveError` below uses it to show the error only while that is still what is on screen.
  const [state, formAction, isPending] = useActionState<WizardFormState, FormData>(async (previous, formData) => {
    try {
      return { ...(await saveRecipe(previous, formData)), submitted: String(formData.get("payload")) };
    } catch (error) {
      if (isRedirectTo(error, "/admin/preview/")) {
        if (edit) {
          // Read off what was submitted rather than off render state, so the toast describes the
          // save that actually landed.
          const submitted = submittedPayload(formData);
          const redirected = oldAddress(edit.recipe, submitted.slug ?? "", submitted.published === true);

          toast.success("Changes saved", { description: redirected ? "The old address now redirects here." : undefined });
        } else {
          clearStoredDraft();
          saved.current = true;
        }
      }
      throw error;
    }
  }, {});

  // The in-memory half, for the case where the redirect hides this instance instead of remounting
  // it. Without it, the next visit to Create would reveal the recipe just saved, and the autosave
  // effect would write it straight back to storage. Inert on edit, where `saved` is never set: a
  // revisited edit page gets the saved recipe through the route's `key`, not through a reset here.
  useLayoutEffect(() => {
    return () => {
      if (!saved.current) return;

      saved.current = false;
      startedAt.current = null;
      setDraft(emptyDraft());
      setStep(0);
    };
  }, []);

  /* ---------------------------------------------------------------------------------------- *
   * Autosave
   *
   * Every change is written straight through, no debounce: the draft is a few KB of JSON, and a
   * debounce would lose the last keystrokes before a refresh — the exact moment this exists for.
   * A pristine draft removes the entry instead, so an untouched wizard never announces a restore.
   * That also clears an expired or unreadable entry on the first render.
   *
   * All three effects here are create only, and each says so on its first line — see "Create or
   * edit" above for what one missing check costs.
   * ---------------------------------------------------------------------------------------- */

  useEffect(() => {
    if (edit) return;

    if (isPristine(draft)) {
      clearStoredDraft();
      startedAt.current = null;
      return;
    }

    const now = Date.now();
    startedAt.current ??= now;
    writeStoredDraft({ startedAt: startedAt.current, savedAt: now, step, draft });
  }, [draft, step, edit]);

  useEffect(() => {
    if (edit || announced.current) return;
    announced.current = true;

    if (stored.kind === "expired") {
      const started = new Date(stored.startedAt).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
      toast.warning(`Your draft from ${started} was too old to bring back`, {
        description: "Drafts are kept for six days, because unused photos are cleaned up after seven. Starting fresh.",
        duration: WARNING_TOAST_MS,
      });
    }

    if (stored.kind === "restored") {
      toast("Picked up where you left off", {
        description: `Draft saved ${timeAgo(stored.savedAt, Date.now())}.`,
        duration: RESTORED_TOAST_MS,
        action: { label: "Start over", onClick: () => setStartOverOpen(true) },
      });
    }

    const dropped = stored.kind === "expired" ? 0 : (stored.droppedUploads ?? 0);

    if (dropped > 0) {
      toast.warning(dropped === 1 ? "A photo was still uploading when the page closed" : `${dropped} photos were still uploading when the page closed`, {
        description: dropped === 1 ? "It was not kept. Add it again." : "They were not kept. Add them again.",
        duration: WARNING_TOAST_MS,
      });
    }
  }, [stored, edit]);

  // Expiry is enforced when the draft is read, but a wizard left open — or hidden by Activity — can
  // outlive it, and from day seven the sweep may take its photos. Runs on mount and on every reveal;
  // it warns rather than clears, because the typed text is still good. The id keeps Strict Mode's
  // second run from stacking a duplicate.
  //
  // **Edit needs the same clock, from a different start.** It keeps no stored draft, but a photo
  // uploaded during an edit is referenced only by this in-memory draft until Save — exactly as
  // unseen by the sweep as a stored one. Leave an edit open (or hidden by Activity) past the
  // seven-day floor and the sweep can delete that file; Save then writes its path into a live
  // recipe and visitors get a broken photo. So edit counts from when this wizard was opened: no
  // photo it holds can be older than that.
  const [openedAt] = useState(() => Date.now());

  useEffect(() => {
    if (edit) {
      if (Date.now() - openedAt <= DRAFT_MAX_AGE_MS) return;

      toast.warning("This edit has been open for more than six days", {
        id: "edit-past-expiry",
        description: "Photos added since you opened it may already have been cleaned up. Check them before you save.",
        duration: WARNING_TOAST_MS,
      });
      return;
    }

    if (startedAt.current === null || Date.now() - startedAt.current <= DRAFT_MAX_AGE_MS) return;

    toast.warning("This draft is more than six days old", {
      id: "draft-past-expiry",
      description: "Its photos may already have been cleaned up. Check them before you publish.",
      duration: WARNING_TOAST_MS,
    });
  }, [edit, openedAt]);

  function patch(next: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...next }));
  }

  /* ---------------------------------------------------------------------------------------- *
   * The two photo write-backs
   *
   * Both are here rather than in the panels, and both take the functional form of setDraft, for
   * one reason: an upload resolves seconds after it starts. A panel computing its next array from
   * a closed-over `draft.steps` — which is what every keystroke handler correctly does — would be
   * writing against a snapshot the user has since edited.
   *
   * The step write-back addresses the row by `id`, never by index. Start an upload on step 3,
   * click ↑ on step 4, and a positional write lands the finished path on the wrong step and leaves
   * the right one busy forever, with Publish disabled and nothing on screen saying why. A row that
   * was deleted meanwhile matches nothing and the patch is dropped, which is correct: its state
   * went with it (decision 31).
   * ---------------------------------------------------------------------------------------- */

  function setCover(image: StepImage) {
    setDraft((current) => ({ ...current, cover: image }));
  }

  function setStepImage(id: string, image: StepImage) {
    setDraft((current) => ({ ...current, steps: replaceById(current.steps, id, { image }) }));
  }

  // Parsed from the payload rather than from the draft, so each ✓ is checking the object that
  // will actually be submitted rather than something adjacent to it. On edit it carries the
  // recipe's id, which makes the save an update of that row, and its notes (see `toPayload`).
  const payload = useMemo(() => toPayload(draft, edit?.recipe), [draft, edit]);
  const preview = useMemo(() => toPreview(draft, tags), [draft, tags]);

  // Serialised once, here: Review's hidden input submits this exact string, and the error check
  // below compares against it, so "the payload that was refused" and "the payload on screen" are
  // the same kind of value by construction rather than two stringifications that happen to agree.
  const payloadJson = useMemo(() => JSON.stringify(payload), [payload]);

  // The server's verdict on a submit holds for *that* payload only. `state` changes on the next
  // submit and never otherwise, so without this a refused save's message stays under Save after
  // the field it names is fixed, after Discard, and — because it outranks the live address check
  // in ReviewPanel — in place of "already taken" when the title then collides. Any change to what
  // would be submitted hides it; putting the refused recipe back brings it back, which is true.
  // `state.takenSlug` needs no such guard: it already clears itself by comparing slugs.
  const saveError = state.error !== undefined && state.submitted === payloadJson ? state.error : null;

  const complete = useMemo(() => [detailsSchema.safeParse(payload).success, ingredientsSchema.safeParse(payload).success, stepsSchema.safeParse(payload).success], [payload]);

  const allComplete = complete.every(Boolean);

  // Edit only: which steps differ from what was loaded (decision 9). One answer drives the dots,
  // "Unsaved changes", Discard and the leave prompt. Not a second "complete" — see `changedSteps`.
  const changed = useMemo(() => (edit ? changedSteps(draft, edit.loaded) : null), [draft, edit]);
  const anyChanged = changed?.some(Boolean) ?? false;

  /* ---------------------------------------------------------------------------------------- *
   * Photos in flight, and photos that failed
   *
   * Derived, like everything else on this component — there is no new `useState` for either, which
   * is the whole point of putting the state on the row (decision 18).
   *
   * Neither one joins `complete[]`. Each ✓ is that step's own `safeParse` and nothing else, for
   * exactly the reason spelled out for `slugTaken` below: an upload in flight is an asynchronous
   * fact about the world, not a property of the data's shape, and folding it in would make a step
   * tick and un-tick as photos land. They block the submit instead (decision 10).
   * ---------------------------------------------------------------------------------------- */

  const uploading = useMemo(() => draft.cover?.status === "busy" || draft.steps.some((entry) => entry.image?.status === "busy"), [draft]);

  // "Leave site?" on create only while a photo is in flight (decision 9). Autosave keeps everything
  // else, so a prompt at any other moment would be friction with nothing behind it; an upload is
  // the one thing a reload kills. The browser draws the dialog and ignores any text given to it.
  //
  // On edit there is no autosave, so a reload loses every change: the prompt is armed whenever
  // anything is changed as well (decision 11 of docs/plans/recipe-edit/). `anyChanged` is always
  // false on create, which keeps create's rule exactly as it was.
  const leaveArmed = uploading || anyChanged;

  useEffect(() => {
    if (!leaveArmed) return;

    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [leaveArmed]);

  /**
   * Why Start over — or, on edit, Discard — cannot run right now, if it cannot. An upload's
   * write-back would land the old photo on the fresh draft; a save in flight is about to make this
   * draft the recipe.
   */
  const resetBlocked = uploading ? "Wait for the photo to finish uploading." : isPending ? "The recipe is being saved." : null;

  /**
   * Start over (decision 8, as amended). The draft's photos are left to the sweep rather than
   * removed here: a draft's paths can also belong to a saved recipe — a second tab, or a save whose
   * response never arrived — and only the sweep's anti-join knows. Deleting one would break a live
   * recipe; leaving one costs a week of bytes.
   */
  function startOver() {
    if (edit || resetBlocked) return;

    clearStoredDraft();
    startedAt.current = null;
    setDraft(emptyDraft());
    setStep(0);
    setStartOverOpen(false);
  }

  /**
   * Discard changes (decision 11 of docs/plans/recipe-edit/): back to the recipe as loaded, on
   * Details. Edit's Start over, minus everything Start over does to storage — there is no stored
   * copy of an edit to clear, and the stored *create* draft must not be touched. Photos uploaded
   * during the edit are left to the sweep, for the reason Start over gives above.
   */
  function discardChanges() {
    if (!edit || resetBlocked) return;

    setDraft(edit.loaded);
    setStep(0);
    setDiscardOpen(false);
  }

  const failedPhotos = useMemo(
    () => [
      ...(draft.cover?.status === "failed" ? [{ label: "The cover photo", reason: draft.cover.reason }] : []),
      ...draft.steps.flatMap((entry, index) => (entry.image?.status === "failed" ? [{ label: `The photo on step ${index + 1}`, reason: entry.image.reason }] : [])),
    ],
    [draft]
  );

  /* ---------------------------------------------------------------------------------------- *
   * The live address check
   *
   * A taken address is deliberately *not* part of `complete` above. Each ✓ is that step's own
   * `safeParse` and nothing else, and a taken slug parses perfectly — it is a valid slug that
   * happens to be spoken for. Availability is a fact about the database, not about the shape of
   * the data, and it arrives asynchronously; folding it into the tick would make Details flicker
   * on a network round trip, which is the exact drift that rule exists to prevent.
   *
   * So it blocks the submit instead, and Review stays reachable. The lock banner says Review
   * unlocks "once Details is complete" — and Details *is* complete, so refusing entry there would
   * send the user back to hunt for an empty field that doesn't exist.
   * ---------------------------------------------------------------------------------------- */

  const slug = useMemo(() => slugify(draft.title), [draft.title]);

  // On edit the check passes the recipe's own id, so the slug it already has never reads as taken
  // by itself — every untouched title would otherwise be flagged.
  const exceptId = edit?.recipe.id;

  // Holds the slug found taken rather than a boolean, mirroring `state.takenSlug`, so the warning
  // clears itself: one keystroke in the title derives a different slug and the two stop matching.
  const [liveTakenSlug, setLiveTakenSlug] = useState<string | null>(null);

  useEffect(() => {
    // No slug at all is decision 10's case, which the address line already explains. Nothing to ask
    // the database, and asking would fail the schema's `min(1)` anyway.
    //
    // Left over from a previous title rather than cleared, because clearing it here would be a
    // synchronous setState in an effect and it buys nothing: both readers below compare against
    // the slug the title derives *now*, and no leftover value can equal "".
    if (!slug) return;

    let current = true;

    const timer = setTimeout(() => {
      checkSlugTaken(slug, exceptId)
        .then((taken) => {
          if (current) setLiveTakenSlug(taken ? slug : null);
        })
        // A failed round trip is "don't know", and "don't know" is never allowed to block. The
        // action swallows its own errors for this reason; this catches the network on top of it.
        .catch(() => {
          if (current) setLiveTakenSlug(null);
        });
    }, SLUG_CHECK_DELAY_MS);

    // Covers both jobs at once: cancels the pending debounce, and drops the answer to a title that
    // is no longer on screen, so a slow response for an old slug cannot land on a new one.
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [slug, exceptId]);

  // Either source counts, and the live one never overrides the other: a 23505 that has already
  // come back is a fact, while the check is the thing that can be stale or have never run.
  const takenSlug = liveTakenSlug ?? state.takenSlug;
  const slugTaken = !!slug && takenSlug === slug;
  const missing = STEPS.slice(0, 3)
    .map((entry, index) => (complete[index] ? null : entry.title))
    .filter((title): title is string => title !== null);

  // Edit only: the published address a rename is leaving behind, when the save would leave a
  // *working* redirect there — see `oldAddress`. Derived once for Details and Review.
  const redirectsFrom = edit ? oldAddress(edit.recipe, slug, draft.published) : null;

  // Review is locked on create until all three parse. On edit it never is (decision 7): a saved
  // recipe starts complete, and a section emptied mid-edit is shown by its missing ✓ and refused
  // by the server's schema, rather than by locking the owner out of the Save they came for.
  function go(next: number) {
    if (next === 3 && !allComplete && !edit) return;
    setStep(next);
  }

  const reviewTitle = stepTitle(3, edit !== null);

  return (
    // The h1's leading-8 matches AdminPageHeader's title; the layout's shell supplies the frame and padding.
    <div className="w-full">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        {edit ? (
          <>
            {/* Names what you opened, not what the title field holds now: the saved title and the
                saved status, because whether the recipe is live is what makes a save feel risky
                (decision 8 of docs/plans/recipe-edit/). The link follows the saved slug for the
                same reason — it shows the recipe as it is, not as it will be. */}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h1 className="min-w-0 text-2xl leading-8 font-bold tracking-tight wrap-break-word">Editing “{edit.recipe.title}”</h1>
                {edit.recipe.published ? <Badge variant="secondary">Published</Badge> : <Badge variant="outline">Draft</Badge>}
              </div>
              <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
                <span>{edit.recipe.published ? "Live on the site. Changes go live when you save." : "A draft, so only you can see it."}</span>
                <Link
                  href={edit.recipe.published ? `/recipes/${edit.recipe.slug}` : `/admin/preview/${edit.recipe.slug}`}
                  className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline"
                >
                  <ArrowUpRight className="size-3.5" />
                  {edit.recipe.published ? "View on site" : "Preview"}
                </Link>
              </p>
            </div>

            {/* Only while something is changed: the marker, and the way back to the saved recipe.
                There is no Start over on edit — emptying the wizard is not something an edit wants. */}
            {anyChanged ? (
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1.5 text-sm font-medium text-primary">
                  <span aria-hidden className="size-2 rounded-full bg-primary" />
                  Unsaved changes
                </span>
                <HeaderResetButton blockedReason={resetBlocked} onClick={() => setDiscardOpen(true)}>
                  <Undo2 />
                  Discard changes
                </HeaderResetButton>
              </div>
            ) : null}
          </>
        ) : (
          <>
            <div>
              <h1 className="text-2xl leading-8 font-bold tracking-tight">Recipe Creator</h1>
              <p className="mt-1 text-sm text-muted-foreground">Add a recipe to the site.</p>
            </div>

            {/* Always here while there is a draft: with autosave, every visit restores it, so this is
                the only way back to an empty wizard. */}
            {isPristine(draft) ? null : (
              <HeaderResetButton blockedReason={resetBlocked} onClick={() => setStartOverOpen(true)}>
                <RotateCcw />
                Start over
              </HeaderResetButton>
            )}
          </>
        )}
      </header>

      {edit ? (
        <DiscardChangesDialog open={discardOpen} onOpenChange={setDiscardOpen} blockedReason={resetBlocked} onConfirm={discardChanges} />
      ) : (
        <StartOverDialog open={startOverOpen} onOpenChange={setStartOverOpen} draft={draft} photoCount={uploadedPaths(draft).length} blockedReason={resetBlocked} onConfirm={startOver} />
      )}

      <Stepper step={step} complete={complete} onGo={go} editing={edit !== null} changed={changed ?? undefined} />

      {/* On edit the green banner is up from the first render — a saved recipe is complete — so it
          is a standing shortcut to Review rather than news, worded as the mockup has it. The amber
          one cannot say "unlocks" on edit, where nothing is locked; it says what will happen.
          Below `sm` each says the same thing in fewer words, so it stays about one line under the
          compact stepper (docs/plans/mobile-friendly, decision 6). The green one also stops
          wrapping there: its words wrap inside their span instead, so the button keeps its line. */}
      {step !== 3 ? (
        allComplete ? (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-difficulty-easy/30 bg-difficulty-easy-bg px-3 py-2 text-sm text-difficulty-easy sm:flex-wrap sm:gap-3 sm:px-4 sm:py-3">
            <Check className="size-4 shrink-0" />
            <span className="flex-1">
              <span className="sm:hidden">{edit ? "All complete." : "All filled in."}</span>
              <span className="hidden sm:inline">{edit ? "All three sections are complete." : "All three sections are filled in."}</span>
            </span>
            <Button type="button" size="sm" onClick={() => go(3)}>
              <span className="sm:hidden">{reviewTitle}</span>
              <span className="hidden sm:inline">{edit ? reviewTitle : `Go to ${reviewTitle}`}</span>
            </Button>
          </div>
        ) : edit ? (
          <p className="mb-5 flex items-center gap-2 rounded-xl border border-difficulty-medium/30 bg-difficulty-medium-bg px-3 py-2 text-sm text-difficulty-medium sm:gap-3 sm:px-4 sm:py-3">
            <CircleAlert className="size-4 shrink-0" />
            <span>
              <b>{missing.join(", ")}</b> {missing.length > 1 ? "are" : "is"} not complete.
              <span className="hidden sm:inline"> Saving is refused until {missing.length > 1 ? "they are" : "it is"}.</span>
              <span className="sm:hidden"> Saving is refused.</span>
            </span>
          </p>
        ) : (
          <p className="mb-5 flex items-center gap-2 rounded-xl border border-difficulty-medium/30 bg-difficulty-medium-bg px-3 py-2 text-sm text-difficulty-medium sm:gap-3 sm:px-4 sm:py-3">
            <Lock className="size-4 shrink-0" />
            <span>
              <span className="hidden sm:inline">Review &amp; Publish unlocks</span>
              <span className="sm:hidden">Review unlocks</span> once <b>{missing.join(", ")}</b> {missing.length > 1 ? "are" : "is"} complete.
            </span>
          </p>
        )
      ) : null}

      {/* The preview rail is a grid column on steps 1–3 and gone entirely on Review, where the
          article is the panel: the whole width, on the page's own background, under a sticky
          publish bar. A rail there would mean the same slot showing a preview for three steps and
          then controls on the fourth (decision 2).

          This single-column div is also the publish bar's containing block, which is what gives the
          bar its travel — it is as tall as the whole article. Adding `overflow` or a transform
          anywhere from here up kills the sticky silently. */}
      <div className={step === 3 ? "grid grid-cols-1 gap-5" : "grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.85fr)_minmax(19rem,0.95fr)]"}>
        <div className="min-w-0">
          {step === 0 ? <DetailsPanel draft={draft} tags={tags} takenSlug={takenSlug} redirectsFrom={redirectsFrom} onPatch={patch} onCover={setCover} onNext={() => go(1)} /> : null}
          {step === 1 ? <IngredientsPanel draft={draft} onPatch={patch} onBack={() => go(0)} onNext={() => go(2)} /> : null}
          {step === 2 ? (
            <StepsPanel draft={draft} onPatch={patch} onStepImage={setStepImage} onBack={() => go(1)} onNext={() => go(3)} nextDisabled={!allComplete && !edit} nextLabel={`Next: ${reviewTitle}`} />
          ) : null}
          {step === 3 ? (
            <ReviewPanel
              draft={draft}
              payloadJson={payloadJson}
              preview={preview}
              saveError={saveError}
              slugTaken={slugTaken}
              uploading={uploading}
              failedPhotos={failedPhotos}
              formAction={formAction}
              isPending={isPending}
              edit={edit ? { wasPublished: edit.recipe.published, redirectsFrom } : undefined}
              onPatch={patch}
              onBack={() => go(2)}
              onBackToDetails={() => go(0)}
            />
          ) : null}
        </div>

        {step !== 3 ? <PreviewRail recipe={preview} step={step} /> : null}
      </div>
    </div>
  );
}

/**
 * The step to reopen on. Review only if all three sections still parse — `go()` never lets anyone
 * reach it otherwise, and a restore must not be the one way round that check.
 */
function initialStep(stored: ReadResult) {
  if (stored.kind !== "restored") return 0;
  if (stored.step < 3) return stored.step;

  const payload = toPayload(stored.draft);
  return [detailsSchema, ingredientsSchema, stepsSchema].every((schema) => schema.safeParse(payload).success) ? 3 : 0;
}

/** "5 minutes ago", "yesterday", "2 hours ago". */
function timeAgo(then: number, now: number) {
  const format = new Intl.RelativeTimeFormat("en-GB", { numeric: "auto" });
  const seconds = Math.round((then - now) / 1000);

  if (seconds > -60) return "a few seconds ago";
  if (seconds > -3600) return format.format(Math.round(seconds / 60), "minute");
  if (seconds > -86400) return format.format(Math.round(seconds / 3600), "hour");
  return format.format(Math.round(seconds / 86400), "day");
}

/**
 * A header button that resets the wizard — Start over on create, Discard changes on edit. When it
 * cannot run right now it says why through its tooltip, which needs the span: disabled buttons
 * swallow pointer events.
 */
function HeaderResetButton({ blockedReason, onClick, children }: { blockedReason: string | null; onClick: () => void; children: React.ReactNode }) {
  if (blockedReason) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span>
            <Button type="button" variant="ghost" className={HEADER_ACTION_CLASS} disabled>
              {children}
            </Button>
          </span>
        </TooltipTrigger>
        <TooltipContent>{blockedReason}</TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Button type="button" variant="ghost" className={HEADER_ACTION_CLASS} onClick={onClick}>
      {children}
    </Button>
  );
}

/**
 * The published address a save would leave behind *with a working redirect*, or null — what the
 * Details line, Review's pill and the save toast all report, from this one rule so the three
 * cannot disagree (decision 4 of docs/plans/recipe-edit/).
 *
 * All three conditions are needed. A rename always writes a slug-history row, but visitors can
 * only read rows whose recipe is published. So the old address must have been public (a draft's
 * never was); the recipe must still be published after the save (a rename that also unpublishes
 * leaves the old address nothing to redirect to); and the slug must really have changed — to
 * something, since an empty one is refused before it is saved.
 */
function oldAddress(recipe: Recipe, slug: string, published: boolean) {
  return recipe.published && published && slug !== "" && slug !== recipe.slug ? recipe.slug : null;
}

/** The payload a submit carried, as far as it can be read. Anything unreadable is `{}`. */
function submittedPayload(formData: FormData): Partial<RecipeInput> {
  try {
    const parsed: unknown = JSON.parse(String(formData.get("payload")));
    return typeof parsed === "object" && parsed !== null ? (parsed as Partial<RecipeInput>) : {};
  } catch {
    return {};
  }
}

/**
 * Whether `error` is Next's redirect to an address starting with `prefix`. Next marks a redirect
 * with a digest of "NEXT_REDIRECT;<push|replace>;<url>;<status>;" and exposes no public check for
 * it. Anything unrecognised is "no", which is the safe answer for the one caller.
 */
function isRedirectTo(error: unknown, prefix: string) {
  if (typeof error !== "object" || error === null || !("digest" in error) || typeof error.digest !== "string") return false;

  const parts = error.digest.split(";");
  return parts[0] === "NEXT_REDIRECT" && parts.slice(2, -2).join(";").startsWith(prefix);
}
