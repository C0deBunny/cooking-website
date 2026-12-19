"use client";

// import lib
import { useRef } from "react";
import { Undo2 } from "lucide-react";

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

/**
 * Discard changes' confirmation — edit mode's counterpart to `StartOverDialog`, and deliberately a
 * separate component rather than a second set of copy inside that one (decision 11 of
 * docs/plans/recipe-edit/).
 *
 * The two do different things to different data. Start over empties a draft that exists only in
 * this browser; Discard puts back a recipe that exists on the site and was never at risk. So this
 * one says the saved recipe is untouched, and its safe choice is the prominent one: **Keep editing
 * is the primary button and Radix focuses it on open**, so a reflexive Enter keeps the edits.
 *
 * Confirming touches no files and no storage — `RecipeWizard` only resets the draft to what was
 * loaded. A photo uploaded during the edit becomes an orphan for the sweep, like any other.
 */
export default function DiscardChangesDialog({
  open,
  onOpenChange,
  blockedReason,
  focusAfterId = "title",
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Why discarding cannot happen right now — a photo uploading, a save in flight — or null. */
  blockedReason: string | null;
  /**
   * Where focus goes after confirming. The trigger is gone by then — Discard only exists while
   * something is changed — and the wizard is back on Details, where the Title field is.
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
            <Undo2 />
          </AlertDialogMedia>
          <AlertDialogTitle>Discard your changes?</AlertDialogTitle>
          <AlertDialogDescription>Your edits are thrown away. The saved recipe stays exactly as it is on the site.</AlertDialogDescription>
          {blockedReason ? <p className="text-sm font-medium text-foreground">{blockedReason} Discard unlocks once it has finished.</p> : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          {/* onClick, not onSelect — see the delete dialog in RecipeRow.tsx for why onSelect
              typechecks here and silently never fires. Ghost and destructive-coloured rather than
              a filled destructive button: the loud button in this dialog is the safe one. */}
          <AlertDialogAction
            variant="ghost"
            className="text-destructive hover:text-destructive"
            disabled={blockedReason !== null}
            onClick={() => {
              confirmed.current = true;
              onConfirm();
            }}
          >
            Discard changes
          </AlertDialogAction>
          <AlertDialogCancel variant="default">Keep editing</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
