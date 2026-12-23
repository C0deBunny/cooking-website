// import lib
import { SITE_NAME } from "@/lib/site";

// import types
import type { CSSProperties, ReactNode } from "react";

/**
 * The scrapbook pieces the link-preview pictures are made of: kraft page, polaroid, tape, paper
 * strips, luggage tags. Drawn by `next/og`, not a browser — see `lib/link-preview/draw.ts`.
 *
 * **This is not ordinary JSX.** The renderer (Satori) knows only flexbox and inline styles: no
 * Tailwind classes, no CSS variables, and `oklch()` is a parse error. That is why the album's colours
 * are restated here as hex. They are the light-theme tokens from `app/globals.css`; a retune there
 * has to be copied here by hand. Every element with more than one child also needs `display: flex`.
 *
 * Changed how a picture looks? Bump `DESIGN_VERSION` in `lib/link-preview/metadata.ts`, or chat apps
 * keep the old one.
 */

export const COLORS = {
  kraft: "#e2d3bd", // --album-page
  ink: "#3a2c20", // --album-ink
  redPen: "#c0392b", // --album-red-pen
  paper: "#fff9eb", // --paper
  print: "#2b1f15", // --album-print
  tag: "#f6e7c8", // --album-tag
  tagRing: "#b0844e", // --album-kraft
  tapePink: "#f5a3b5", // --tape-pink
  tapePinkLight: "#f9c6d1", // --tape-pink-light
  tapeMint: "#9fd8c4", // --tape-mint
  tapeYellow: "#f7d155", // --tape-yellow
  tapeYellowLight: "#f9e08a", // --tape-yellow-light
  stickerRed: "#e2574c", // --sticker-red
  stickerPink: "#ff6b8b", // --sticker-pink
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

/** The whole picture: the kraft page everything is stuck on. */
export function KraftPage({ children }: { children: ReactNode }) {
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
      {children}
    </div>
  );
}

// ⚠ The mint dots need `at 10px 10px` and percentages: with px stops Satori leaves them out, silently.
const TAPES = {
  pink: { backgroundImage: `repeating-linear-gradient(45deg, ${COLORS.tapePink} 0px, ${COLORS.tapePink} 12px, ${COLORS.tapePinkLight} 12px, ${COLORS.tapePinkLight} 24px)` },
  mint: { backgroundColor: COLORS.tapeMint, backgroundImage: "radial-gradient(circle at 10px 10px, rgba(255, 255, 255, 0.85) 28%, rgba(255, 255, 255, 0) 35%)", backgroundSize: "20px 20px" },
  yellow: { backgroundImage: `repeating-linear-gradient(90deg, ${COLORS.tapeYellow} 0px, ${COLORS.tapeYellow} 16px, ${COLORS.tapeYellowLight} 16px, ${COLORS.tapeYellowLight} 32px)` },
} satisfies Record<string, CSSProperties>;

export type Tape = keyof typeof TAPES;

type PolaroidPhotoProps = {
  /** A data URI, cropped to exactly this size. Satori draws a WebP as blank space without an error, so it must be a JPEG. */
  photo: string;
  width: number;
  height?: number;
  left: number;
  top: number;
  /** Degrees. */
  tilt: number;
  /** The white edge around the photo. */
  frame: number;
  tape: Tape;
  tapeSize: { width: number; height: number };
};

/** A taped photo in a white frame. */
export function PolaroidPhoto({ photo, width, height = width, left, top, tilt, frame, tape, tapeSize }: PolaroidPhotoProps) {
  return (
    <div style={{ display: "flex", position: "absolute", left, top, padding: frame, background: "#ffffff", transform: `rotate(${tilt}deg)`, boxShadow: `0 16px 30px ${COLORS.shadow}` }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Satori draws <img>; next/image needs a browser. */}
      <img src={photo} alt="" width={width} height={height} />
      <div
        style={{
          position: "absolute",
          left: Math.round(frame + (width - tapeSize.width) / 2),
          top: -Math.floor(tapeSize.height / 2) + 1,
          width: tapeSize.width,
          height: tapeSize.height,
          opacity: 0.92,
          transform: "rotate(-2deg)",
          clipPath: WASHI_ENDS,
          ...TAPES[tape],
        }}
      />
    </div>
  );
}

/** The words beside the photos, centred vertically: strips, then tags, then the logo. */
export function TextColumn({ left, width, children }: { left: number; width: number; children: ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "flex-start", gap: 24, position: "absolute", left, top: 0, width, height: "100%" }}>{children}</div>
  );
}

/** The title, one cut-out paper strip per line. */
export function PaperStrips({ strips, fontSize }: { strips: ReactNode[]; fontSize: number }) {
  return (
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
  );
}

/** A row of luggage tags, a word or two each. */
export function LuggageTags({ labels }: { labels: string[] }) {
  return (
    <div style={{ display: "flex", gap: 8 }}>
      {labels.map((label) => (
        <div
          key={label}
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
          <span style={{ position: "relative", top: 3 }}>{label}</span>
        </div>
      ))}
    </div>
  );
}

export function SiteBrand({ logo }: { logo: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, fontFamily: "Alan Sans", fontSize: 25 }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- as above */}
      <img src={logo} alt="" width={52} height={52} />
      {SITE_NAME}
    </div>
  );
}
