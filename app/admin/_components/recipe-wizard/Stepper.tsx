// import lib
import { Check, ChefHat, Info, ListOrdered, Lock, Utensils } from "lucide-react";
import { cn } from "@/lib/utils";

// import components
import { Card } from "@/components/ui/card";

// import types
import type { LucideIcon } from "lucide-react";

/**
 * The four step headings, and the only place completeness is shown.
 *
 * Steps 1–3 are always reachable — someone who wants to fill in the method first should be able
 * to. Review is the exception: it is locked until all three parse, because there is nothing to
 * review otherwise and its Save button would fail against the same schema.
 *
 * The ✓ on each of the first three is that step's `safeParse(...).success`, passed in. There is
 * no second notion of "complete" anywhere in the wizard.
 *
 * **In edit mode** (docs/plans/recipe-edit/) two things differ. Review is never locked — a saved
 * recipe already parses, so the stepper works as tabs (decision 7), and Review is titled "Review &
 * Save" because there is nothing to publish that isn't already. And `changed` draws a dot on each
 * step whose part of the payload differs from what was loaded, reading "Changed" (decision 9).
 * That dot is not completeness and is drawn apart from it: the ✓ and the green icon still come
 * from `complete` alone, so a changed step that no longer parses shows a dot and no ✓.
 */

export const STEPS: { title: string; icon: LucideIcon }[] = [
  { title: "Details", icon: Info },
  { title: "Ingredients", icon: Utensils },
  { title: "Steps", icon: ListOrdered },
  { title: "Review & Publish", icon: ChefHat },
];

/** A step's title as the stepper shows it — Review is "Review & Save" on edit. Every other label naming a step reads it from here. */
export function stepTitle(index: number, editing: boolean) {
  return index === 3 && editing ? "Review & Save" : STEPS[index].title;
}

type Props = {
  step: number;
  complete: boolean[];
  onGo: (step: number) => void;

  /** Edit mode: Review is never locked and reads "Review & Save". */
  editing?: boolean;

  /** Edit mode: one entry per step, all four — see `changedSteps()` in draft.ts. */
  changed?: boolean[];
};

export default function Stepper({ step, complete, onGo, editing = false, changed }: Props) {
  const allComplete = complete.every(Boolean);

  return (
    <Card className="mb-6 grid gap-4 px-6 py-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0">
      {STEPS.map((entry, index) => {
        const isReview = index === 3;
        const isLocked = isReview && !allComplete && !editing;
        const isComplete = !isReview && complete[index];
        const isCurrent = step === index;
        const isChanged = changed?.[index] ?? false;
        const title = stepTitle(index, editing);
        const Icon = entry.icon;

        // "Ready" only when it is: on edit Review is never locked, so an emptied section would otherwise
        // read "Ready" here while the banner says the save will be refused.
        const status = isLocked ? "Locked" : isChanged ? "Changed" : isComplete ? "Complete" : isReview ? (allComplete ? "Ready" : "Incomplete") : isCurrent ? "In progress" : "Not started";

        return (
          <div key={entry.title} className="flex min-w-0 items-start">
            <button
              type="button"
              disabled={isLocked}
              onClick={() => onGo(index)}
              aria-current={isCurrent ? "step" : undefined}
              className="flex min-w-0 items-start gap-3 rounded-xl p-1 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span
                className={cn(
                  "relative grid size-9 shrink-0 place-items-center rounded-full border border-transparent bg-muted text-muted-foreground transition-colors",
                  isCurrent && "bg-primary text-primary-foreground",
                  isComplete && !isCurrent && "border-difficulty-easy/35 bg-difficulty-easy-bg text-difficulty-easy"
                )}
              >
                <Icon className="size-4" />

                {/* The changed dot. Decorative: the status line below says "Changed" in words. The ring is the card's own colour, so the dot reads as cut out of the icon on any of its three fills. */}
                {isChanged ? <span aria-hidden className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-primary ring-2 ring-card" /> : null}
              </span>

              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-sm font-bold">
                  <span className="truncate">{title}</span>
                  {isComplete ? <Check className="size-3.5 shrink-0 text-difficulty-easy" /> : null}
                </span>

                <span className={cn("flex items-center gap-1 text-xs text-muted-foreground", isComplete && "text-difficulty-easy", isChanged && "font-medium text-primary")}>
                  {isLocked ? <Lock className="size-3" /> : null}
                  {status}
                </span>
              </span>
            </button>

            {/* Connector to the next step — only in the one-row layout, where "next" is to the right. It greens with the step it leaves, so the line reads as progress, not decoration. */}
            {isReview ? null : (
              <div aria-hidden className={cn("mx-auto mt-5.5 hidden h-0.5 max-w-24 min-w-3 flex-1 rounded-full bg-border transition-colors lg:block", complete[index] && "bg-difficulty-easy/55")} />
            )}
          </div>
        );
      })}
    </Card>
  );
}
