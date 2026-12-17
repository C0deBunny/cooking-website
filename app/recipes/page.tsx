// import lib
import { getRecipes } from "@/lib/recipes/queries";

// import components
import RecipeCard from "@/components/shared/RecipeCard";

export default async function Recipes() {
  const recipes = await getRecipes();

  return (
    <section className="w-full text-foreground">
      <div className="bg-foreground/5 w-full">
        <div className="w-full max-w-7xl mx-auto px-6 py-8">
          <h1 className="text-4xl font-bold text-center">Recipes</h1>
          {/* Search/filter/sort can become a separate client component later */}
        </div>
      </div>

      <div className="w-full max-w-7xl mx-auto px-6 py-12">
        {/* Columns come from the card, not from breakpoints: as many as fit at a 280px minimum, so
            1 on phones, then 2, 3, and 4 once the container is full width (1232px of content).
            280 is the widest minimum that still gives 4 there — picked in
            docs/plans/recipe-box-cards/assets/card-size-explorer.html. min(100%, …) stops a phone
            narrower than 280px from overflowing.
            The wide gaps and top padding are room for what sticks out of each card — the washi tape
            above it and the difficulty tab, plus the tilt. Rows stretch on purpose (no items-start):
            a card without a photo fills its row's height with ruled lines instead of ending short. */}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))] gap-x-8 gap-y-12 pt-4">
          {recipes.length > 0 ? (
            // The embed is filtered to the primary in the query, so this list holds at most one
            // entry per recipe and the card never has to pick (decision 36).
            recipes.map((recipe, index) => (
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
                eager={index < 4}
              />
            ))
          ) : (
            <p className="text-muted-foreground">No recipes found.</p>
          )}
        </div>
      </div>
    </section>
  );
}
