// import components
import { KraftPage, LuggageTags, PaperStrips, PolaroidPhoto, SiteBrand, TextColumn } from "@/components/link-preview/parts";

/**
 * The picture a chat app shows under a recipe link: the cover as a taped polaroid on the kraft page,
 * with the title on paper strips beside it. Drawn by Satori, not a browser: read the rules at the top
 * of `components/link-preview/parts.tsx` before changing anything.
 */

/** The photo's side inside the polaroid frame. The route resizes the cover to exactly this. */
export const PHOTO_SIZE = 466;

/** How many characters go on a strip before the next word starts a new one. */
const STRIP_CHARS = 14;

/** Whole words only: a single long word ("Boerenkoolstamppot") gets its own strip and shrinks the type. */
function toStrips(title: string, maxChars: number) {
  const strips: string[] = [];

  for (const word of title.trim().split(/\s+/)) {
    const last = strips.at(-1);

    if (last !== undefined && `${last} ${word}`.length <= maxChars) strips[strips.length - 1] = `${last} ${word}`;
    else strips.push(word);
  }

  return strips;
}

/**
 * The largest type that fits both ways. Satori cannot shrink text to fit, and titles have no maximum
 * length, so this estimates: 0.62em is a wide-ish Fraunces Bold character, 1.5em one strip's height.
 */
function stripFontSize(strips: string[], width: number) {
  const longest = Math.max(...strips.map((strip) => strip.length));

  return Math.floor(Math.min(100, width / (longest * 0.62 + 0.6), 390 / (strips.length * 1.5)));
}

type LinkPreviewPictureProps = {
  title: string;
  /** Short facts, one luggage tag each: "35 min", "Serves 4", "Easy". Missing ones are simply absent. */
  facts: string[];
  /** Data URIs. */
  photo: string | null;
  logo: string;
};

export default function LinkPreviewPicture({ title, facts, photo, logo }: LinkPreviewPictureProps) {
  const width = photo ? 530 : 1060;
  const strips = toStrips(title, photo ? STRIP_CHARS : STRIP_CHARS * 2);

  return (
    <KraftPage>
      {photo ? <PolaroidPhoto photo={photo} width={PHOTO_SIZE} left={66} top={58} tilt={-3} frame={20} tape="pink" tapeSize={{ width: 210, height: 46 }} /> : null}

      <TextColumn left={photo ? 614 : 70} width={width + 10}>
        <PaperStrips strips={strips} fontSize={stripFontSize(strips, width)} />
        {facts.length > 0 ? <LuggageTags labels={facts} /> : null}
        <SiteBrand logo={logo} />
      </TextColumn>
    </KraftPage>
  );
}
