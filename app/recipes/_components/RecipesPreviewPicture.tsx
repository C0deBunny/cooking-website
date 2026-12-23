// import components
import { KraftPage, PaperStrips, PolaroidPhoto, SiteBrand, TextColumn } from "@/components/link-preview/parts";

// import types
import type { Tape } from "@/components/link-preview/parts";

/**
 * The picture under a shared link to /recipes: a pile of taped dishes beside the page's title. Drawn
 * by Satori, not a browser: read the rules at the top of `components/link-preview/parts.tsx` before
 * changing anything.
 */

/** Where each photo lies, most visited first. Later ones lie on top. */
const PILE: { left: number; top: number; size: number; tilt: number; tape: Tape }[] = [
  { left: 36, top: 34, size: 250, tilt: -7, tape: "pink" },
  { left: 334, top: 30, size: 246, tilt: 5, tape: "mint" },
  { left: 48, top: 312, size: 244, tilt: 4, tape: "yellow" },
  { left: 338, top: 322, size: 240, tilt: -6, tape: "pink" },
];

/** The side each photo is cropped to, in pile order. The length is how many the picture holds. */
export const PILE_SIZES = PILE.map(({ size }) => size);

/** `photos` are data URIs. Fewer than the pile holds leaves the last places empty. */
export default function RecipesPreviewPicture({ photos, logo }: { photos: string[]; logo: string }) {
  return (
    <KraftPage>
      {photos.map((photo, index) => {
        const { size, ...place } = PILE[index];

        return <PolaroidPhoto key={index} photo={photo} width={size} {...place} frame={14} tapeSize={{ width: Math.round(size * 0.45), height: 36 }} />;
      })}

      <TextColumn left={photos.length > 0 ? 670 : 70} width={490}>
        <PaperStrips strips={["Recipes"]} fontSize={105} />
        <SiteBrand logo={logo} />
      </TextColumn>
    </KraftPage>
  );
}
