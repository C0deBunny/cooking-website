// import lib
import { dietOf } from "@/lib/tags/schema";

// import components
import RecipeCard from "@/components/shared/RecipeCard";

// import types
import type { RecipeListItem } from "@/types/recipes";

/**
 * The /recipes card grid — cards only. The empty state ("No recipes found." or the filter's "No
 * recipes match") belongs to whoever renders this, because only they know why the list is empty.
 *
 * Rendered twice on purpose: by `page.tsx` as the `Suspense` fallback with every recipe, and by
 * `RecipeBrowser` with the filtered list. One component means the two can't drift apart. It must
 * stay importable from both a server and a client component — no server-only import, no hook.
 */
export default function RecipeGrid({ recipes }: { recipes: RecipeListItem[] }) {
  return (
    // Columns come from the card, not from breakpoints: as many as fit at a 280px minimum, so
    // 1 on phones, then 2, 3, and 4 once the container is full width (1232px of content).
    // 280 is the widest minimum that still gives 4 there — picked in
    // docs/plans/recipe-box-cards/assets/card-size-explorer.html. min(100%, …) stops a phone
    // narrower than 280px from overflowing.
    // The wide gaps and top padding are room for what sticks out of each card — the washi tape
    // above it and the difficulty tab, plus the tilt. Rows stretch on purpose (no items-start):
    // a card without a photo fills its row's height with ruled lines instead of ending short.
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))] gap-x-8 gap-y-12 pt-4">
      {/* The embed is filtered to the primary in the query, so this list holds at most one entry per
          recipe and the card never has to pick (decision 36). `eager` goes to the first four cards
          *shown*, so a filtered view still loads its top row eagerly. */}
      {recipes.map((recipe, index) => (
        <RecipeCard
          key={recipe.id}
          slug={recipe.slug}
          title={recipe.title}
          description={recipe.description}
          cover={recipe.recipe_images[0]?.storage_path ?? null}
          prepMinutes={recipe.prep_minutes}
          cookMinutes={recipe.cook_minutes}
          servings={recipe.servings}
          difficulty={recipe.difficulty}
          diet={dietOf(recipe.tags)}
          eager={index < 4}
        />
      ))}
    </div>
  );
}
