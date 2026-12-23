// import types
import type { Metadata } from "next";

// import lib
import { getPopularRecipes } from "@/lib/recipes/queries";
import { ALBUM_VIEWPORT, DESIGN_VERSION, pictureMetadata } from "@/lib/link-preview/metadata";
import { SITE_BLURB, SITE_NAME } from "@/lib/site";

// import components
import HeroSection from "@/components/feature/hero/heroSection";
import StitchedSeam from "@/components/scrapbook/StitchedSeam";
import ChiquesHand from "./_components/ChiquesHand";

// No title: the layout's default, the bare site name, is the home page's title.
export const metadata: Metadata = {
  description: SITE_BLURB,
  ...pictureMetadata({ url: `/link-preview.jpg?v=${DESIGN_VERSION}`, alt: SITE_NAME, type: "website" }),
};

export const viewport = ALBUM_VIEWPORT;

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
