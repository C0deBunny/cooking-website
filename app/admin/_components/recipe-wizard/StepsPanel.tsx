// import lib
import { Plus } from "lucide-react";
import { move, newStep, replaceAt } from "./draft";

// import components
import ImageField from "./ImageField";
import PanelNav from "./PanelNav";
import RowControls from "./RowControls";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

// import types
import type { Draft, StepDraft, StepImage } from "./draft";

type Props = {
  draft: Draft;
  onPatch: (patch: Partial<Draft>) => void;

  /**
   * Separate from `onPatch`, and addressed by id rather than by index, because an upload lands
   * seconds after it starts — long enough for the row to have moved or gone. See the write-backs
   * in `RecipeWizard`; the keystroke handlers below stay positional, which is correct for them.
   */
  onStepImage: (id: string, image: StepImage) => void;

  onBack: () => void;
  onNext: () => void;
  nextDisabled: boolean;

  /** "Next: Review & Publish" on create, "Next: Review & Save" on edit — the stepper's own title for step 4. */
  nextLabel: string;
};

/**
 * The numbers beside each step are `index + 1` and are never stored by the form. `save_recipe()`
 * derives `step_number` from array position with `with ordinality`, so moving a step renumbers
 * the whole method for free and no two rows can ever claim the same position.
 */
export default function StepsPanel({ draft, onPatch, onStepImage, onBack, onNext, nextDisabled, nextLabel }: Props) {
  const setRows = (rows: StepDraft[]) => onPatch({ steps: rows });

  return (
    <Card className="py-6">
      <CardHeader>
        <CardTitle className="text-lg font-bold">Method</CardTitle>
        <CardDescription>At least one step. The numbering follows the order here.</CardDescription>
      </CardHeader>

      <CardContent>
        <ol>
          {/* Keyed by the row's own id, not by index. Positional keys make React reuse the wrong
              DOM on a reorder, which for a row holding a thumbnail is visible. */}
          {/* From `sm`: number · text column · controls, side by side. Below it the text column got
              about 160px, so there the number and controls share a header line and the column takes
              the full width underneath (docs/plans/mobile-friendly, decision 5) — a grid on phones, the
              original flex row from `sm`, and the same DOM order in both. Next to the number is also
              where it is clearest which step "up" moves. */}
          {draft.steps.map((step, index) => (
            <li key={step.id} className="mb-4 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 [grid-template-areas:'number_controls'_'body_body'] sm:flex sm:items-start sm:gap-3">
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground/5 text-sm font-semibold tabular-nums [grid-area:number] sm:mt-1.5">
                {index + 1}
              </span>

              <div className="flex-1 space-y-2 [grid-area:body]">
                <Textarea
                  rows={2}
                  aria-label={`Step ${index + 1}`}
                  value={step.instruction}
                  placeholder="What happens in this step?"
                  onChange={(event) => setRows(replaceAt(draft.steps, index, { instruction: event.target.value }))}
                />
                <Input
                  aria-label={`Note for step ${index + 1}`}
                  value={step.note}
                  placeholder="Note (optional) — a warning that belongs to this step"
                  onChange={(event) => setRows(replaceAt(draft.steps, index, { note: event.target.value }))}
                />

                {/* Inside this column rather than a fourth element beside RowControls, so it
                    inherits whatever responsive behaviour the column already has — on phones,
                    the full width. */}
                <ImageField value={step.image} onChange={(image) => onStepImage(step.id, image)} variant="step" label={`Photo for step ${index + 1}`} />
              </div>

              <div className="justify-self-end [grid-area:controls] sm:mt-1.5">
                <RowControls
                  index={index}
                  count={draft.steps.length}
                  label="step"
                  onMove={(from, to) => setRows(move(draft.steps, from, to))}
                  onRemove={(i) => setRows(draft.steps.filter((_, r) => r !== i))}
                />
              </div>
            </li>
          ))}
        </ol>

        {/* See the matching note in IngredientsPanel: an empty row is reachable and un-ticks the
            step, so it is explained rather than left to be guessed at. */}
        {draft.steps.some((step) => !step.instruction.trim()) ? (
          <p className="mb-3 text-xs text-difficulty-medium">Every step needs an instruction. Fill the empty step in, or remove it with ✕.</p>
        ) : null}

        {/* newStep(), not a spread of a shared constant — every row needs its own id. */}
        <Button type="button" variant="outline" size="sm" onClick={() => setRows([...draft.steps, newStep()])}>
          <Plus />
          Add step
        </Button>

        <PanelNav onBack={onBack} onNext={onNext} nextLabel={nextLabel} nextDisabled={nextDisabled} />
      </CardContent>
    </Card>
  );
}
