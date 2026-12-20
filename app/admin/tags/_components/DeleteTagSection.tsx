// import lib
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Trash2, TriangleAlert } from "lucide-react";

// import actions
import { deleteTag } from "@/lib/tags/actions";

// import components
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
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
import type { TagWithRecipes } from "@/lib/tags/queries";

/**
 * The cost of a delete, stated before the click and again in the confirm (decision 9). A tag in use
 * can be deleted — refusing would mean untagging every recipe by hand first — so the confirm is the
 * whole safeguard, and it names how many recipes lose the tag.
 */

/** "“Soep” is on 4 recipes. Deleting it removes it from all of them. The recipes themselves stay." */
function confirmText(tag: TagWithRecipes) {
  const count = tag.recipes.length;

  if (count === 0) return `No recipe uses “${tag.label}”, so nothing else changes.`;
  if (count === 1) return `“${tag.label}” is on 1 recipe. Deleting it removes it from that recipe. The recipe itself stays.`;

  return `“${tag.label}” is on ${count} recipes. Deleting it removes it from all of them. The recipes themselves stay.`;
}

function summaryText(count: number) {
  if (count === 0) return "Nothing uses it, so nothing else changes.";
  if (count === 1) return "Removes it from 1 recipe. The recipe itself stays.";

  return `Removes it from ${count} recipes. The recipes themselves stay.`;
}

export default function DeleteTagSection({ tag, onDeleted }: { tag: TagWithRecipes; onDeleted: () => void }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteTag(tag.id);

      if (result.error) {
        // Shown inside the dialog, which stays open: the failure belongs next to the button that
        // caused it, and closing over it would leave the owner wondering whether it went through.
        setError(result.error);
        return;
      }

      setConfirmOpen(false);
      toast.success(`Deleted “${tag.label}”.`);
      onDeleted();
    });
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-destructive/30 px-4 py-3.5">
      <div>
        <p className="text-sm font-semibold">Delete tag</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{summaryText(tag.recipes.length)}</p>
      </div>

      <Button variant="outline" onClick={() => setConfirmOpen(true)} className="text-destructive hover:bg-destructive/10 hover:text-destructive">
        <Trash2 />
        Delete
      </Button>

      <AlertDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          setConfirmOpen(open);
          if (!open) setError(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <TriangleAlert className="text-destructive" />
            </AlertDialogMedia>
            <AlertDialogTitle>Delete &ldquo;{tag.label}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>{confirmText(tag)} This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>

          {error && (
            <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
            {/* onClick with preventDefault, as in manage/RecipeRow.tsx: it keeps the dialog open while
                the delete runs, so a failure has somewhere to show. onSelect would bind the DOM
                `select` event and never fire on a click. */}
            <AlertDialogAction
              variant="destructive"
              disabled={isPending}
              onClick={(event) => {
                event.preventDefault();
                handleDelete();
              }}
            >
              {isPending ? <Spinner /> : <Trash2 />}
              Delete tag
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
