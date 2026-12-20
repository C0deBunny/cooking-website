// import lib
import { Leaf, Sprout } from "lucide-react";
import { cn } from "@/lib/utils";

// import components
import { Badge } from "@/components/ui/badge";

// import types
import type { Diet } from "@/lib/tags/schema";

/**
 * The one place a diet's icon and colour are decided — the card's corner leaf, the recipe page's
 * badge, the filter chips, the wizard picker and `/admin/tags` all read from here
 * (docs/plans/recipe-tags, decision 13).
 *
 * Vegetarian is a leaf, vegan a sprout: the silhouettes differ, so colour is never the only cue.
 * The colours are the `--diet-*` tokens, kept yellower than `--difficulty-easy` on purpose.
 *
 * The label is English and fixed, like the built-in tags' own labels — which are locked in the
 * database, so this map cannot drift from them.
 */
export const DIET_LABEL: Record<Diet, string> = {
  vegetarian: "Vegetarian",
  vegan: "Vegan",
};

/** Text colour only — for an icon or a word on a surface that is already there. */
export const DIET_TEXT: Record<Diet, string> = {
  vegetarian: "text-diet-veg",
  vegan: "text-diet-vegan",
};

/** A tinted pill, matching `DIFFICULTY_STYLES` in shape. */
export const DIET_STYLES: Record<Diet, string> = {
  vegetarian: "bg-diet-veg-bg text-diet-veg border-diet-veg/30",
  vegan: "bg-diet-vegan-bg text-diet-vegan border-diet-vegan/30",
};

/**
 * The bare icon, decorative (`aria-hidden`): whoever places it must say the word somewhere — visibly,
 * or in a `sr-only` span beside it. It is coloured by default; pass `colored={false}` on a surface
 * that sets its own colour (a selected, inverted chip).
 */
export default function DietIcon({ diet, colored = true, className }: { diet: Diet; colored?: boolean; className?: string }) {
  const Icon = diet === "vegan" ? Sprout : Leaf;

  return <Icon aria-hidden="true" className={cn("shrink-0", colored && DIET_TEXT[diet], className)} />;
}

/** The icon and the word in a tinted pill, sized like `DifficultyBadge` — the recipe page's marker. */
export function DietBadge({ diet, className }: { diet: Diet; className?: string }) {
  return (
    <Badge variant="outline" className={cn(DIET_STYLES[diet], className)}>
      <DietIcon diet={diet} colored={false} />
      {DIET_LABEL[diet]}
    </Badge>
  );
}
