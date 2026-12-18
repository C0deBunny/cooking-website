// import lib
import { getPopularRecipes } from "@/lib/recipes/queries";

// import components
import HeroSection from "@/components/feature/hero/heroSection";
import ChiquesHand from "./_components/ChiquesHand";

export default async function Home() {
  return (
    <div>
      <HeroSection />

      {/* A cached read, so the page still prerenders: it re-ranks at most hourly, and the
          "recipes" tag refreshes it at once on any save. */}
      <ChiquesHand recipes={await getPopularRecipes()} />

      {/* TODO New Recipes */}

      {/* TODO: About me */}
    </div>
  );
}
