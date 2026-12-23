// import lib
import { SITE_NAME } from "@/lib/site";

/**
 * The picture a chat app shows under a recipe link: the cover as a taped polaroid on the kraft page,
 * with the title on paper strips beside it. Drawn by `next/og`, not a browser — see
 * `../link-preview.jpg/route.tsx`.
 *
 * **This is not ordinary JSX.** The renderer (Satori) knows only flexbox and inline styles: no
 * Tailwind classes, no CSS variables, and `oklch()` is a parse error. That is why the album's colours
 * are restated here as hex. They are the light-theme tokens from `app/globals.css`; a retune there
 * has to be copied here by hand. Every element with more than one child also needs `display: flex`.
 *
 * Changed how it looks? Bump `DESIGN_VERSION` in `link-preview.ts`, or chat apps keep the old picture.
 */

export const PICTURE_SIZE = { width: 1200, height: 630 };

/** The photo's side inside the polaroid frame. The route resizes the cover to exactly this. */
export const PHOTO_SIZE = 466;

const COLORS = {
  kraft: "#e2d3bd", // --album-page
  ink: "#3a2c20", // --album-ink
  paper: "#fff9eb", // --paper
  print: "#2b1f15", // --album-print
  tag: "#f6e7c8", // --album-tag
  tagRing: "#b0844e", // --album-kraft
  tapePink: "#f5a3b5", // --tape-pink
  tapePinkLight: "#f9c6d1", // --tape-pink-light
  shadow: "rgba(81, 50, 23, 0.3)", // --album-shadow
};

/**
 * The same two shapes as `components/scrapbook/edges.ts`, the tag's point scaled up.
 *
 * ⚠ **No space after the commas.** Satori does not trim, so `, 100% 0` reads the width as a height
 * and cuts the piece down to a stub.
 */
const WASHI_ENDS = "polygon(0 0,100% 0,97% 25%,100% 50%,97% 75%,100% 100%,0 100%,3% 75%,0 50%,3% 25%)";
const TAG_SHAPE = "polygon(24px 0,100% 0,100% 100%,24px 100%,0 50%)";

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
  /** Data URIs. Satori draws a WebP as blank space without an error, so the photo must be a JPEG. */
  photo: string | null;
  logo: string;
};

export default function LinkPreviewPicture({ title, facts, photo, logo }: LinkPreviewPictureProps) {
  const width = photo ? 530 : 1060;
  const strips = toStrips(title, photo ? STRIP_CHARS : STRIP_CHARS * 2);
  const fontSize = stripFontSize(strips, width);

  return (
    <div
      style={{
        display: "flex",
        position: "relative",
        width: "100%",
        height: "100%",
        color: COLORS.ink,
        backgroundColor: COLORS.kraft,
        backgroundImage:
          "repeating-linear-gradient(78deg, rgba(113, 77, 29, 0.045) 0px, rgba(113, 77, 29, 0.045) 2px, rgba(113, 77, 29, 0) 2px, rgba(113, 77, 29, 0) 14px), repeating-linear-gradient(-66deg, rgba(255, 255, 255, 0.12) 0px, rgba(255, 255, 255, 0.12) 2px, rgba(255, 255, 255, 0) 2px, rgba(255, 255, 255, 0) 22px)",
      }}
    >
      {photo ? (
        <div style={{ display: "flex", position: "absolute", left: 66, top: 58, padding: 20, background: "#ffffff", transform: "rotate(-3deg)", boxShadow: `0 16px 30px ${COLORS.shadow}` }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- Satori draws <img>; next/image needs a browser. */}
          <img src={photo} alt="" width={PHOTO_SIZE} height={PHOTO_SIZE} />
          <div
            style={{
              position: "absolute",
              left: 148,
              top: -22,
              width: 210,
              height: 46,
              opacity: 0.92,
              transform: "rotate(-2deg)",
              clipPath: WASHI_ENDS,
              backgroundImage: `repeating-linear-gradient(45deg, ${COLORS.tapePink} 0px, ${COLORS.tapePink} 12px, ${COLORS.tapePinkLight} 12px, ${COLORS.tapePinkLight} 24px)`,
            }}
          />
        </div>
      ) : null}

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "flex-start",
          gap: 24,
          position: "absolute",
          left: photo ? 614 : 70,
          top: 0,
          width: width + 10,
          height: "100%",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
          {strips.map((strip, index) => (
            <div
              key={index}
              style={{
                display: "flex",
                whiteSpace: "nowrap",
                marginLeft: index % 2 === 1 ? 18 : 0,
                marginBottom: 6,
                padding: `${fontSize * 0.12}px ${fontSize * 0.3}px ${fontSize * 0.2}px`,
                fontFamily: "Fraunces",
                fontSize,
                lineHeight: 1.08,
                color: COLORS.print,
                background: COLORS.paper,
                boxShadow: `0 6px 10px ${COLORS.shadow}`,
              }}
            >
              {strip}
            </div>
          ))}
        </div>

        {facts.length > 0 ? (
          <div style={{ display: "flex", gap: 8 }}>
            {facts.map((fact) => (
              <div
                key={fact}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  whiteSpace: "nowrap",
                  padding: "9px 16px 9px 15px",
                  fontFamily: "Kalam",
                  fontSize: 25,
                  lineHeight: 1.2,
                  color: COLORS.print,
                  background: COLORS.tag,
                  clipPath: TAG_SHAPE,
                }}
              >
                <div style={{ width: 20, height: 20, borderRadius: 10, border: `4px solid ${COLORS.tagRing}`, background: COLORS.kraft }} />
                {/* Kalam's glyphs sit high in their line box; this centres them on the hole. */}
                <span style={{ position: "relative", top: 3 }}>{fact}</span>
              </div>
            ))}
          </div>
        ) : null}

        <div style={{ display: "flex", alignItems: "center", gap: 12, fontFamily: "Alan Sans", fontSize: 25 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- as above */}
          <img src={logo} alt="" width={52} height={52} />
          {SITE_NAME}
        </div>
      </div>
    </div>
  );
}
