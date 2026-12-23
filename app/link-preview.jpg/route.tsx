// import lib
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { drawPicture, loadLogo, toPhoto } from "@/lib/link-preview/draw";

// import components
import HomePreviewPicture, { PORTRAIT_SIZE } from "../_components/HomePreviewPicture";

/** The picture under a shared link to the home page. Nothing in it comes from the database. */
export async function GET() {
  const [portrait, logo] = await Promise.all([readFile(join(process.cwd(), "public/frontPicture.jpg")), loadLogo()]);

  return drawPicture(<HomePreviewPicture portrait={await toPhoto(portrait, PORTRAIT_SIZE.width, PORTRAIT_SIZE.height)} logo={logo} />, "forever");
}
