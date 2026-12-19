// import lib
import { getPopularRecipes } from "@/lib/recipes/queries";

// import components
import HeroSection from "@/components/feature/hero/heroSection";
import StitchedSeam from "@/components/scrapbook/StitchedSeam";
import ChiquesHand from "./_components/ChiquesHand";

export default async function Home() {
  // A cached read, so the page still prerenders: it re-ranks at most hourly, and the "recipes" tag
  // refreshes it at once on any save.
  const popular = await getPopularRecipes();

  return (
    <div>
      <HeroSection />

      {/* ChiquesHand renders nothing without recipes, and a seam joining the hero to nothing
          would just float above the footer. */}
      {popular.length > 0 ? <StitchedSeam /> : null}

      <ChiquesHand recipes={popular} />

      {/* TODO New Recipes */}

      {/* TODO: About me */}
    </div>
  );
}
