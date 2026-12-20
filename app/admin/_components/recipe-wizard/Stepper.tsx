// import lib
import { Fragment } from "react";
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
 *
 * **Three layouts, chosen by CSS alone** (docs/plans/mobile-friendly/, decisions 1, 6 and 10): one
 * labelled row from `lg`, a labelled 2×2 from `sm`, and below `sm` a compact row of four icon
 * circles with only the *current* step's title and status written out beneath. Both markups are
 * rendered and one is hidden — a JS width check would paint the wrong one first on every phone.
 * The compact row keeps everything the rules above depend on: every circle is still a button that
 * jumps to its step, Review still locks, the changed dot sits where it always does, and a complete
 * step draws its ✓ *in the circle* in place of its icon — with the labels gone, that is where the
 * ✓ has to live for the stepper to stay the place completeness is shown. Don't swap it for a
 * "3/3" summary; that would be the second notion of complete this docstring forbids. Each compact
 * circle carries an `aria-label` with its title and status, since its label is no longer visible.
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

/** Everything both layouts draw for one step, worked out once so the two cannot disagree. */
type StepView = {
  index: number;
  title: string;
  icon: LucideIcon;
  isReview: boolean;
  isLocked: boolean;
  isComplete: boolean;
  isCurrent: boolean;
  isChanged: boolean;
  status: string;
};

export default function Stepper({ step, complete, onGo, editing = false, changed }: Props) {
  const allComplete = complete.every(Boolean);

  const views: StepView[] = STEPS.map((entry, index) => {
    const isReview = index === 3;
    const isLocked = isReview && !allComplete && !editing;
    const isComplete = !isReview && complete[index];
    const isCurrent = step === index;
    const isChanged = changed?.[index] ?? false;

    // "Ready" only when it is: on edit Review is never locked, so an emptied section would otherwise
    // read "Ready" here while the banner says the save will be refused.
    const status = isLocked ? "Locked" : isChanged ? "Changed" : isComplete ? "Complete" : isReview ? (allComplete ? "Ready" : "Incomplete") : isCurrent ? "In progress" : "Not started";

    return { index, title: stepTitle(index, editing), icon: entry.icon, isReview, isLocked, isComplete, isCurrent, isChanged, status };
  });

  const current = views[step];

  return (
    <Card className="mb-6 grid gap-4 px-4 py-3 sm:grid-cols-2 sm:px-6 sm:py-5 lg:grid-cols-4 lg:gap-0">
      {/* Below `sm`: the compact row. Hidden from `sm` up, where the labelled layout below takes over. */}
      <div className="sm:hidden">
        <div className="flex items-center">
          {views.map((view) => (
            <Fragment key={view.title}>
              {/* p-1 around the 36px circle makes a 44px tap target without drawing a bigger circle. */}
              <button
                type="button"
                disabled={view.isLocked}
                onClick={() => onGo(view.index)}
                aria-current={view.isCurrent ? "step" : undefined}
                aria-label={`${view.title}, ${view.status.toLowerCase()}`}
                className="shrink-0 rounded-full p-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <StepCircle view={view} checkWhenComplete />
              </button>

              {view.isReview ? null : <Connector done={complete[view.index]} className="min-w-2 flex-1" />}
            </Fragment>
          ))}
        </div>

        {/* aria-hidden because the current circle's aria-label already says exactly this. */}
        <p aria-hidden className="mt-1 flex items-center justify-center gap-1.5 text-xs">
          <span className="truncate font-bold">{current.title}</span>
          {current.isComplete ? <Check className="size-3.5 shrink-0 text-difficulty-easy" /> : null}
          <StatusText view={current} />
        </p>
      </div>

      {/* From `sm` up: the labelled steps, a 2×2 until `lg` and one row from there. */}
      {views.map((view) => (
        <div key={view.title} className="hidden min-w-0 items-start sm:flex">
          <button
            type="button"
            disabled={view.isLocked}
            onClick={() => onGo(view.index)}
            aria-current={view.isCurrent ? "step" : undefined}
            className="flex min-w-0 items-start gap-3 rounded-xl p-1 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <StepCircle view={view} />

            <span className="min-w-0">
              <span className="flex items-center gap-1.5 text-sm font-bold">
                <span className="truncate">{view.title}</span>
                {view.isComplete ? <Check className="size-3.5 shrink-0 text-difficulty-easy" /> : null}
              </span>

              <StatusText view={view} />
            </span>
          </button>

          {/* Connector to the next step — only in the `lg` row, where "next" is to the right; the 2×2 has no "next" beside it. */}
          {view.isReview ? null : <Connector done={complete[view.index]} className="mx-auto mt-5.5 hidden max-w-24 min-w-3 flex-1 lg:block" />}
        </div>
      ))}
    </Card>
  );
}

/**
 * The step's icon in its circle, plus the changed dot. `checkWhenComplete` is the compact row's: there
 * a complete step shows ✓ instead of its icon, because no label sits beside it to carry the ✓. The
 * current step keeps its icon either way — its ✓ is on the status line under the row.
 */
function StepCircle({ view, checkWhenComplete = false }: { view: StepView; checkWhenComplete?: boolean }) {
  const Icon = checkWhenComplete && view.isComplete && !view.isCurrent ? Check : view.icon;

  return (
    <span
      className={cn(
        "relative grid size-9 shrink-0 place-items-center rounded-full border border-transparent bg-muted text-muted-foreground transition-colors",
        view.isCurrent && "bg-primary text-primary-foreground",
        view.isComplete && !view.isCurrent && "border-difficulty-easy/35 bg-difficulty-easy-bg text-difficulty-easy"
      )}
    >
      <Icon className="size-4" />

      {/* The changed dot. Decorative: the status line says "Changed" in words (and the compact row's aria-label does too). The ring is the card's own colour, so the dot reads as cut out of the icon on any of its three fills. */}
      {view.isChanged ? <span aria-hidden className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-primary ring-2 ring-card" /> : null}
    </span>
  );
}

function StatusText({ view }: { view: StepView }) {
  return (
    <span className={cn("flex items-center gap-1 text-xs text-muted-foreground", view.isComplete && "text-difficulty-easy", view.isChanged && "font-medium text-primary")}>
      {view.isLocked ? <Lock className="size-3" /> : null}
      {view.status}
    </span>
  );
}

/** The line between two steps. It greens with the step it leaves, so it reads as progress, not decoration. */
function Connector({ done, className }: { done: boolean; className?: string }) {
  return <div aria-hidden className={cn("h-0.5 rounded-full bg-border transition-colors", done && "bg-difficulty-easy/55", className)} />;
}
