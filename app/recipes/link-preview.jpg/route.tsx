// import lib
import { drawPicture, loadCover, loadLogo } from "@/lib/link-preview/draw";
import { getPile } from "../link-preview";

// import components
import RecipesPreviewPicture, { PILE_SIZES } from "../_components/RecipesPreviewPicture";

/**
 * The picture under a shared link to /recipes.
 *
 * It always draws the ranking of this moment, which may have moved on since the page that gave out
 * the address was made. So only a request for the current version may be kept forever; under any
 * other, the CDN would hold the wrong dishes for good.
 */
export async function GET(request: Request) {
  // Read first, and not only for the comparison below: touching the request is what tells the build to
  // leave this route alone. Later on, the build would start loading covers and log false failures.
  const requested = new URL(request.url).searchParams.get("v");

  const { covers, version } = await getPile();
  const [logo, ...loaded] = await Promise.all([loadLogo(), ...covers.map((path, index) => loadCover(path, PILE_SIZES[index]))]);

  const photos = loaded.filter((photo) => photo !== null);

  return drawPicture(<RecipesPreviewPicture photos={photos} logo={logo} />, photos.length < covers.length ? "never" : requested === version ? "forever" : "briefly");
}
