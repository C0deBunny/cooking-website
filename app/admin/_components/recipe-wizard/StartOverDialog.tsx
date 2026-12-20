"use client";

// import lib
import { useRef } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { NO_DIFFICULTY } from "./draft";

// import components
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

// import types
import type { Draft } from "./draft";

/**
 * Start over's confirmation (decision 8). Says what goes, in the draft's own terms, because with
 * autosave a cleared draft is gone for good — there is no stored copy left to come back to.
 *
 * Counts only what was actually filled in: an untouched ingredient line is not "1 ingredient".
 */
export default function StartOverDialog({
  open,
  onOpenChange,
  draft,
  photoCount,
  blockedReason,
  focusAfterId = "title",
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  draft: Draft;
  photoCount: number;
  /** Why clearing cannot happen right now — a photo uploading, a save in flight — or null. */
  blockedReason: string | null;
  /**
   * Where focus goes after confirming. Radix returns it to the trigger, but the trigger is gone: Start
   * over only exists while there is a draft. The Title field is where the next keystroke belongs.
   */
  focusAfterId?: string;
  onConfirm: () => void;
}) {
  const confirmed = useRef(false);

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          if (!confirmed.current) return;

          confirmed.current = false;
          event.preventDefault();
          document.getElementById(focusAfterId)?.focus();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogMedia>
            <TriangleAlert className="text-destructive" />
          </AlertDialogMedia>
          <AlertDialogTitle>Start over?</AlertDialogTitle>
          <AlertDialogDescription className="wrap-break-word">This clears {joinList(describeLoss(draft, photoCount))} from the wizard. It cannot be undone.</AlertDialogDescription>
          {blockedReason ? <p className="text-sm font-medium text-foreground">{blockedReason} Start over unlocks once it has finished.</p> : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep editing</AlertDialogCancel>
          {/* onClick, not onSelect — see the delete dialog in RecipeRow.tsx for why onSelect
              typechecks here and silently never fires. */}
          <AlertDialogAction
            variant="destructive"
            disabled={blockedReason !== null}
            onClick={() => {
              confirmed.current = true;
              onConfirm();
            }}
          >
            <RotateCcw />
            Start over
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** What the draft holds, as phrases: only the parts actually filled in, and never an empty list. */
function describeLoss(draft: Draft, photoCount: number) {
  const title = draft.title.trim();
  const hasDetails = [draft.description, draft.prep_minutes, draft.cook_minutes, draft.servings].some((value) => value.trim()) || draft.difficulty !== NO_DIFFICULTY || draft.tag_ids.length > 0;
  const ingredients = draft.ingredients.filter((ingredient) => ingredient.name.trim()).length;
  const steps = draft.steps.filter((step) => step.instruction.trim() || step.note.trim()).length;

  const parts = [
    title ? `the title “${title}”${hasDetails ? " and its details" : ""}` : hasDetails ? "the details you filled in" : null,
    ingredients ? plural(ingredients, "ingredient") : null,
    steps ? plural(steps, "step") : null,
    photoCount ? plural(photoCount, "photo") : null,
  ].filter((part): part is string => part !== null);

  // Only the publish switch was touched.
  return parts.length ? parts : ["your draft"];
}

function plural(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

/** "a", "a and b", "a, b and c". */
function joinList(parts: string[]) {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}
