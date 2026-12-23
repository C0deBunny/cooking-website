// import types
import type { Metadata, Viewport } from "next";

/**
 * What the pages with a link-preview picture have in common. Kept apart from `draw.ts` so a page can
 * import it without pulling the image libraries into its bundle.
 */

export const PICTURE_SIZE = { width: 1200, height: 630 };

/**
 * Bump when any of the pictures looks different, so they all get a new address. That includes
 * replacing `public/frontPicture.jpg`: the home picture shows it, and nothing else in its address
 * would change.
 */
export const DESIGN_VERSION = 1;

/**
 * --album-page as hex. Discord paints the bar beside a link preview in this colour; some phone
 * browsers also tint their address bar with it, which is why it is the page's own kraft.
 */
export const ALBUM_VIEWPORT: Viewport = { themeColor: "#e2d3bd" };

/**
 * The picture's share of a page's metadata. Next fills in og:title, og:description and the twitter:*
 * copies from the page's own title and description. `summary_large_image` is what makes Discord draw
 * the picture full width instead of as a thumbnail.
 *
 * `siteName` is the small line above the title. Only recipes set it (the owner's choice).
 */
export function pictureMetadata({ url, alt, type, siteName }: { url: string; alt: string; type: "article" | "website"; siteName?: string }): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: { type, siteName, images: [{ url, ...PICTURE_SIZE, type: "image/jpeg", alt }] },
    twitter: { card: "summary_large_image" },
  };
}
