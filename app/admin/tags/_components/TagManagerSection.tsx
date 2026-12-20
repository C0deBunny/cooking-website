// import lib
import { getTagsForAdmin } from "@/lib/tags/queries";

// import components
import TagManager from "./TagManager";

/**
 * Exists only to hold the read, like manage/RecipeTableSection.tsx.
 *
 * getTagsForAdmin() is cookie-backed — it counts draft usage, which only the owner may see — and with
 * `cacheComponents: true` awaiting request data in the page body fails the build with
 * StaticGenBailoutError. Keeping the await below the page's Suspense boundary is the mechanism.
 */
export default async function TagManagerSection() {
  const tags = await getTagsForAdmin();

  return <TagManager tags={tags} />;
}
