// import lib
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { getRecipeBySlug } from "@/lib/recipes/queries";
import { publicImageUrl } from "@/lib/supabase/storage";

// import components
import { formatMinutes, toRecipeView } from "@/components/shared/RecipeArticle";
import LinkPreviewPicture, { PHOTO_SIZE, PICTURE_SIZE } from "../_components/LinkPreviewPicture";

// import types
import type { RecipeView } from "@/types/recipes";

/**
 * The picture under a shared recipe link (`og:image`), drawn on request.
 *
 * A route of its own rather than Next's `opengraph-image` file, because that convention gives the
 * picture a fixed address and this one has to change with the recipe — see `../link-preview.ts`. The
 * `.jpg` in the name also keeps it out of `proxy.ts`'s matcher, so no session refresh runs for it.
 *
 * getRecipeBySlug is anonymous, so a draft has no picture here, just as it has no page.
 */

const asset = (name: string) => readFile(join(process.cwd(), "assets/link-preview", name));

const toDataUri = (type: string, bytes: Buffer) => `data:${type};base64,${bytes.toString("base64")}`;

/**
 * The cover as a JPEG data URI, or null when it cannot be fetched or read.
 *
 * **The conversion is not an optimisation.** Covers are stored as WebP, which the renderer accepts
 * and then draws as an empty white square, without an error.
 */
async function loadPhoto(path: string) {
  try {
    const response = await fetch(publicImageUrl(path));

    if (!response.ok) throw new Error(`storage answered ${response.status}`);

    const jpeg = await sharp(await response.arrayBuffer())
      .resize(PHOTO_SIZE, PHOTO_SIZE, { fit: "cover" })
      .jpeg({ quality: 92 })
      .toBuffer();

    return toDataUri("image/jpeg", jpeg);
  } catch (error) {
    console.error(`Failed to load the cover for a link preview (${path}); drawing it without:`, error);
    return null;
  }
}

function toFacts({ prep_minutes, cook_minutes, servings, difficulty }: RecipeView) {
  const total = prep_minutes !== null && cook_minutes !== null ? prep_minutes + cook_minutes : 0;

  return [total > 0 ? formatMinutes(total) : null, servings !== null ? `Serves ${servings}` : null, difficulty ? difficulty[0].toUpperCase() + difficulty.slice(1) : null].filter(
    (fact) => fact !== null
  );
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const row = await getRecipeBySlug(slug);

  if (!row) return new Response("Not found", { status: 404 });

  const recipe = toRecipeView(row);

  const [photo, logo, fraunces, kalam, alanSans] = await Promise.all([
    recipe.cover ? loadPhoto(recipe.cover) : null,
    asset("logo.png"),
    asset("Fraunces-Bold.ttf"),
    asset("Kalam-Bold.ttf"),
    asset("AlanSans-SemiBold.ttf"),
  ]);

  const png = new ImageResponse(<LinkPreviewPicture title={recipe.title} facts={toFacts(recipe)} photo={photo} logo={toDataUri("image/png", logo)} />, {
    ...PICTURE_SIZE,
    // About four times faster than the default on this picture's soft shadows, and a chat app does not
    // wait long. Next warns against it for user-controlled images; only the owner uploads here.
    renderer: "sharp",
    fonts: [
      { name: "Fraunces", data: fraunces, weight: 700, style: "normal" },
      { name: "Kalam", data: kalam, weight: 700, style: "normal" },
      { name: "Alan Sans", data: alanSans, weight: 600, style: "normal" },
    ],
  });

  // ImageResponse only makes PNGs, and a photo as PNG is several times the size. Chat apps skip a
  // preview picture that is too heavy.
  const jpeg = await sharp(await png.arrayBuffer())
    .jpeg({ quality: 86 })
    .toBuffer();

  // Forever, because the address changes with the recipe — except when the photo failed to load, or
  // one storage hiccup would leave this recipe without its picture until the next save.
  const complete = photo !== null || recipe.cover === null;

  return new Response(new Uint8Array(jpeg), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": complete ? "public, max-age=31536000, s-maxage=31536000, immutable" : "no-store" },
  });
}
