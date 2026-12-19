// import lib
import { getPopularRecipes } from "@/lib/recipes/queries";

// import components
import HeroSection from "@/components/feature/hero/heroSection";
import RibbonDivider from "@/components/scrapbook/RibbonDivider";
import ChiquesHand from "./_components/ChiquesHand";

export default async function Home() {
  // A cached read, so the page still prerenders: it re-ranks at most hourly, and the "recipes" tag
  // refreshes it at once on any save. Read once: the hero's back polaroid is the hand's #1.
  const popular = await getPopularRecipes();
  const top = popular[0];

  return (
    <div>
      <HeroSection featured={top ? { title: top.title, cover: top.recipe_images[0]?.storage_path ?? null } : null} />

      {/* ChiquesHand renders nothing without recipes, and a ribbon dividing the hero from nothing
          would just float above the footer. */}
      {popular.length > 0 ? <RibbonDivider /> : null}

      <ChiquesHand recipes={popular} />

      {/* TODO New Recipes */}

      {/* TODO: About me */}
    </div>
  );
}
