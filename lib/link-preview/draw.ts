// import lib
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { publicImageUrl } from "@/lib/supabase/storage";
import { PICTURE_SIZE } from "./metadata";

// import types
import type { ReactElement } from "react";

/**
 * Turning a drawing from `components/link-preview/` into the JPEG a chat app downloads. Shared by the
 * three `link-preview.jpg` routes: home, /recipes and each recipe.
 *
 * They are routes of their own rather than Next's `opengraph-image` files, because that convention
 * gives a picture a fixed address and these have to change with what they show. The `.jpg` in the
 * name also keeps them out of `proxy.ts`'s matcher, so no session refresh runs for them.
 */

const asset = (name: string) => readFile(join(process.cwd(), "assets/link-preview", name));

const toDataUri = (type: string, bytes: Buffer) => `data:${type};base64,${bytes.toString("base64")}`;

export const loadLogo = async () => toDataUri("image/png", await asset("logo.png"));

/** An image cropped to size, as a JPEG data URI. */
export async function toPhoto(image: ArrayBuffer | Buffer, width: number, height = width) {
  const jpeg = await sharp(image).resize(width, height, { fit: "cover" }).jpeg({ quality: 92 }).toBuffer();

  return toDataUri("image/jpeg", jpeg);
}

/**
 * A recipe cover as a square JPEG data URI, or null when it cannot be fetched or read.
 *
 * **The conversion is not an optimisation.** Covers are stored as WebP, which the renderer accepts
 * and then draws as an empty white square, without an error.
 */
export async function loadCover(path: string, size: number) {
  try {
    const response = await fetch(publicImageUrl(path));

    if (!response.ok) throw new Error(`storage answered ${response.status}`);

    return await toPhoto(await response.arrayBuffer(), size);
  } catch (error) {
    console.error(`Failed to load the cover for a link preview (${path}); drawing it without:`, error);
    return null;
  }
}

const CACHE = {
  /** For an address that changes with the picture. */
  forever: "public, max-age=31536000, s-maxage=31536000, immutable",
  /** For a picture that does not belong to the address it was asked under. */
  briefly: "public, max-age=300, s-maxage=300",
  /** For a picture with a photo missing: keeping it would turn one storage hiccup into a lasting gap. */
  never: "no-store",
};

export async function drawPicture(drawing: ReactElement, cache: keyof typeof CACHE) {
  const [fraunces, kalam, alanSans] = await Promise.all([asset("Fraunces-Bold.ttf"), asset("Kalam-Bold.ttf"), asset("AlanSans-SemiBold.ttf")]);

  const png = new ImageResponse(drawing, {
    ...PICTURE_SIZE,
    // About four times faster than the default on these pictures' soft shadows, and a chat app does not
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

  return new Response(new Uint8Array(jpeg), { headers: { "Content-Type": "image/jpeg", "Cache-Control": CACHE[cache] } });
}
