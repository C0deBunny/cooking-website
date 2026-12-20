"use client";

// import lib
import { useId, useState } from "react";
import { Slider as SliderPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";
import { MAX_TIME_STOPS } from "@/lib/recipes/schema";
import { isDietSlug } from "@/lib/tags/schema";
import { Constants } from "@/types/database";
import { EMPTY_FILTERS, activeFilterCount, filterRecipes, formatMaxTime, tagOptions, toggleTag } from "./filters";

// import components
import { Check, SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { DIFFICULTY_STYLES } from "@/components/shared/DifficultyBadge";
import DietIcon from "@/components/shared/DietIcon";

// import types
import type { ComponentProps } from "react";
import type { FilterableRecipe, TagOption } from "./filters";
import type { MaxTimeStop, RecipeFilters } from "@/lib/recipes/schema";
import type { RecipeDifficulty, TagRef } from "@/types/recipes";

/**
 * The Filters button beside the /recipes search, and the panel it opens.
 *
 * One button per container, and CSS picks which one shows: a popover from `md` up, a bottom sheet
 * below it. Both are rendered on purpose — a JS media query would render the wrong one on the
 * server and swap it after hydration, and needs a resize listener besides. The breakpoint is width
 * only, so a wide touch tablet gets the popover; Radix's popover works by touch, so that is fine.
 *
 * The two containers apply changes differently (plan, Desktop/Mobile UI):
 * - the **popover** applies every chip click and slider step at once, so the grid behind it moves
 *   as you go;
 * - the **sheet** covers the grid, so it edits a pending copy and applies it only on
 *   "Show N recipes". Any other way of closing it throws the copy away.
 *
 * The groups inside are one component, `FilterGroups`, so the two can't drift. A new filter group
 * goes there, and nowhere else in this file. Each container works out its own Tags chips, because
 * which chips show depends on the filters *that container* holds: the live ones in the popover, the
 * pending copy in the sheet.
 */

export type FiltersMenuProps = {
  /** The live filters (search included — the menu never edits `q`, but needs it to count results). */
  filters: RecipeFilters;
  /** Called with the next filters: at once on desktop, on "Show N recipes" on mobile. Always carries `filters.q` through unchanged. */
  onChange: (next: RecipeFilters) => void;
  /** The full, unfiltered list — the sheet counts its pending result against it, and both containers hide the tag chips that would match none of it. */
  recipes: FilterableRecipe[];
  /** Every tag on `recipes` (`collectTags`), in chip order. Empty means no Tags group at all. */
  tags: TagRef[];
};

export default function FiltersMenu({ filters, onChange, recipes, tags }: FiltersMenuProps) {
  const count = activeFilterCount(filters);

  return (
    <>
      <FiltersPopover filters={filters} onChange={onChange} recipes={recipes} tags={tags} count={count} />
      <FiltersSheet filters={filters} onChange={onChange} recipes={recipes} tags={tags} count={count} />
    </>
  );
}

/** Everything but the search cleared. Spread from EMPTY_FILTERS so every group, tags included, clears. */
function clearedKeepingSearch(filters: RecipeFilters): RecipeFilters {
  return { ...EMPTY_FILTERS, q: filters.q };
}

/* ------------------------------------------------------------------------------------- triggers */

/**
 * The trigger, shaped to sit beside the 44px rounded-full search input. It spreads its props onto
 * the Button so Radix's `asChild` trigger can hand it `aria-expanded`, the click handler and a ref.
 */
function FiltersButton({ count, className, ...props }: ComponentProps<typeof Button> & { count: number }) {
  return (
    <Button
      variant="outline"
      aria-label={count > 0 ? `Filters, ${count} active` : "Filters"}
      className={cn("h-11 gap-2 rounded-full bg-card px-4 font-semibold aria-expanded:border-foreground", className)}
      {...props}
    >
      <SlidersHorizontal aria-hidden />
      Filters
      {count > 0 && (
        <Badge aria-hidden className="min-w-5 px-1.5 tabular-nums">
          {count}
        </Badge>
      )}
    </Button>
  );
}

/* -------------------------------------------------------------------------------------- desktop */

function FiltersPopover({ filters, onChange, recipes, tags, count }: FiltersMenuProps & { count: number }) {
  // Controlled because "Done" has to close it, and the generated popover exports no Close.
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <FiltersButton count={count} className="hidden md:inline-flex" />
      </PopoverTrigger>
      {/* Capped at the room Radix measured, and scrolling past it: a long tag list makes the popover
          taller than a short laptop screen, and "Done" must stay reachable. */}
      <PopoverContent align="end" sideOffset={8} aria-label="Filters" className="max-h-(--radix-popover-content-available-height) w-88 gap-5 overflow-y-auto rounded-2xl p-5">
        <FilterGroups value={filters} onChange={onChange} tagOptions={tags.length > 0 ? tagOptions(recipes, tags, filters) : null} />
        <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
          <Button type="button" variant="ghost" className="h-9 rounded-full px-3" disabled={count === 0} onClick={() => onChange(clearedKeepingSearch(filters))}>
            Clear filters
          </Button>
          <Button type="button" className="h-9 rounded-full px-5" onClick={() => setOpen(false)}>
            Done
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/* --------------------------------------------------------------------------------------- mobile */

function FiltersSheet({ filters, onChange, recipes, tags, count }: FiltersMenuProps & { count: number }) {
  const [open, setOpen] = useState(false);
  // What the sheet's controls edit. Copied from the live filters each time the sheet opens — in the
  // open handler rather than an effect, so the first frame of the sheet already shows the copy.
  const [pending, setPending] = useState<RecipeFilters>(filters);

  // `q` always comes from the live filters: the search box stays outside the sheet and applies
  // live, so a search typed while the sheet was closed must not be undone by "Show N recipes".
  const next: RecipeFilters = { ...pending, q: filters.q };
  const matches = filterRecipes(recipes, next).length;

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) setPending(filters);
    setOpen(nextOpen);
  }

  function apply() {
    onChange(next);
    setOpen(false);
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        <FiltersButton count={count} className="md:hidden" />
      </SheetTrigger>
      <SheetContent side="bottom" className="max-h-[85dvh] gap-0 rounded-t-3xl">
        <SheetHeader className="px-5 pt-5 pb-2">
          <SheetTitle className="text-lg font-semibold">Filters</SheetTitle>
          <SheetDescription className="sr-only">Nothing changes until you press Show recipes. Closing the sheet discards your changes.</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-6 overflow-y-auto px-5 pt-2 pb-5">
          {/* Chips are worked out from `next`, not `pending`: the live search narrows them too. */}
          <FilterGroups value={pending} onChange={setPending} tagOptions={tags.length > 0 ? tagOptions(recipes, tags, next) : null} />
        </div>
        <SheetFooter className="flex-row items-center gap-3 border-t border-border px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button type="button" variant="ghost" className="h-11 rounded-full px-3" disabled={activeFilterCount(pending) === 0} onClick={() => setPending(clearedKeepingSearch(pending))}>
            Clear all
          </Button>
          <Button type="button" className="h-11 flex-1 rounded-full px-4 text-[15px]" disabled={matches === 0} onClick={apply}>
            {matches === 0 ? "No recipes match" : `Show ${matches} recipe${matches === 1 ? "" : "s"}`}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

/* --------------------------------------------------------------------------------------- groups */

/** Enum order — the order the chips show in and the order `difficulty` is written to the URL. */
const DIFFICULTIES: readonly RecipeDifficulty[] = Constants.public.Enums.recipe_difficulty;

/** The slider's last index, one past the stops, means "Any" (no max). */
const ANY_INDEX = MAX_TIME_STOPS.length;

const groupLabelClass = "text-xs font-semibold tracking-wider text-muted-foreground uppercase";

/** The toggle chip both Difficulty and Tags use; each adds its own colours for the two states. */
const chipClass = "inline-flex h-9 items-center rounded-full border px-4 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

/**
 * The filter groups, rendered unchanged in both containers. `onChange` always gets a full copy of `value`.
 * `tagOptions` is null when no loaded recipe has a tag, and then the Tags group is left out entirely.
 */
function FilterGroups({ value, onChange, tagOptions }: { value: RecipeFilters; onChange: (next: RecipeFilters) => void; tagOptions: TagOption[] | null }) {
  return (
    <>
      <DifficultyGroup selected={value.difficulty} onChange={(difficulty) => onChange({ ...value, difficulty })} />
      <MaxTimeGroup max={value.max} onChange={(max) => onChange({ ...value, max })} />
      {tagOptions ? <TagsGroup options={tagOptions} selected={value.tags} onChange={(tags) => onChange({ ...value, tags })} /> : null}
    </>
  );
}

/**
 * Multi-select chips, combined with OR (decision 7). No counts, so a chip is never disabled — a
 * combination with no results is caught by the empty state instead.
 */
function DifficultyGroup({ selected, onChange }: { selected: RecipeDifficulty[]; onChange: (next: RecipeDifficulty[]) => void }) {
  const labelId = useId();

  function toggle(difficulty: RecipeDifficulty) {
    const on = selected.includes(difficulty);
    // Rebuilt from the enum list rather than appended, so the result stays in enum order.
    onChange(DIFFICULTIES.filter((d) => (d === difficulty ? !on : selected.includes(d))));
  }

  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-2.5">
      <span id={labelId} className={groupLabelClass}>
        Difficulty
      </span>
      <div className="flex flex-wrap gap-2">
        {DIFFICULTIES.map((difficulty) => {
          const on = selected.includes(difficulty);
          return (
            <button
              key={difficulty}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(difficulty)}
              className={cn(chipClass, "capitalize", on ? DIFFICULTY_STYLES[difficulty] : "border-border bg-card text-foreground hover:bg-foreground/5")}
            >
              {difficulty}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** "15", "45", "1h", "1½h", "3h" — short enough for eight labels under a 320px track. */
function tickLabel(minutes: number): string {
  if (minutes < 60) return String(minutes);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (rest === 0) return `${hours}h`;
  if (rest === 30) return `${hours}½h`;
  return String(minutes);
}

const TICKS = [...MAX_TIME_STOPS.map(tickLabel), "Any"];

/**
 * A one-handle slider snapping to the stops, with "Any" past the last one (decision 6).
 *
 * Built on the Radix primitive rather than `components/ui/slider`, because that wrapper doesn't
 * forward props to its Thumb — and without `aria-valuetext` on the thumb a screen reader announces
 * the index ("3") instead of "≤ 45 min". The track, range and thumb classes follow the wrapper's,
 * with a larger thumb for touch and `bg-background` in place of its raw `bg-white`.
 */
function MaxTimeGroup({ max, onChange }: { max: MaxTimeStop | null; onChange: (next: MaxTimeStop | null) => void }) {
  const index = max === null ? ANY_INDEX : MAX_TIME_STOPS.indexOf(max);
  const valueText = formatMaxTime(max);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className={groupLabelClass}>Max time</span>
        <span className="text-sm font-semibold tabular-nums">{valueText}</span>
      </div>
      <div className="flex flex-col gap-1.5">
        <SliderPrimitive.Root
          min={0}
          max={ANY_INDEX}
          step={1}
          value={[index]}
          onValueChange={([nextIndex]) => onChange(nextIndex >= ANY_INDEX ? null : MAX_TIME_STOPS[nextIndex])}
          className="relative flex w-full touch-none items-center py-2 select-none"
        >
          <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-muted">
            <SliderPrimitive.Range className="absolute h-full bg-primary select-none" />
          </SliderPrimitive.Track>
          <SliderPrimitive.Thumb
            aria-label="Maximum total time"
            aria-valuetext={valueText}
            className="relative block size-4 shrink-0 rounded-full border border-ring bg-background ring-ring/50 transition-[color,box-shadow] select-none after:absolute after:-inset-3 hover:ring-3 focus-visible:ring-3 focus-visible:outline-hidden active:ring-3"
          />
        </SliderPrimitive.Root>
        {/* Inset by half the 16px thumb on each side, which is exactly where Radix keeps the thumb's
            centre at the two ends — so each label sits under its stop. Hidden from screen readers:
            the thumb's aria-valuetext already says the value. */}
        <div aria-hidden className="relative mx-2 h-4 text-[11px] text-muted-foreground tabular-nums">
          {TICKS.map((tick, i) => (
            <span key={tick} className="absolute top-0 -translate-x-1/2 whitespace-nowrap" style={{ left: `${(i / ANY_INDEX) * 100}%` }}>
              {tick}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * The tags, as the same toggle chips as Difficulty (decision 14 of docs/plans/recipe-tags) — but
 * combined with AND, not OR (decision 3), which the hint beside the label says out loud.
 *
 * `options` already has the dead ends taken out (`tagOptions`, decision 7), so a chip here always
 * leads somewhere, and a selected chip is always here to be turned off. When every unselected tag
 * would empty the grid and none is selected, the group says so rather than vanishing, so the list
 * doesn't seem to have lost its tags.
 *
 * A selected chip is inverted rather than tinted: tags have no colour of their own (decision 6). The
 * check mark repeats that for anyone who can't see the swap; the diet leaf drops its green there,
 * since green on near-black is a contrast it can't hold.
 */
function TagsGroup({ options, selected, onChange }: { options: TagOption[]; selected: string[]; onChange: (next: string[]) => void }) {
  const labelId = useId();
  const hintId = useId();

  return (
    <div role="group" aria-labelledby={labelId} aria-describedby={hintId} className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span id={labelId} className={groupLabelClass}>
          Tags
        </span>
        <span id={hintId} className="text-xs text-muted-foreground">
          Recipes with all chosen
        </span>
      </div>
      {options.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {options.map(({ tag, selected: on }) => (
            <button
              key={tag.slug}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(toggleTag(selected, tag.slug))}
              className={cn(chipClass, "gap-1.5", on ? "border-foreground bg-foreground text-background hover:bg-foreground/85" : "border-border bg-card text-foreground hover:bg-foreground/5")}
            >
              {on ? <Check aria-hidden className="-ml-1 size-3.5" /> : null}
              {isDietSlug(tag.slug) ? <DietIcon diet={tag.slug} colored={!on} className="size-3.5" /> : null}
              {tag.label}
            </button>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No tags left with these filters.</p>
      )}
    </div>
  );
}
