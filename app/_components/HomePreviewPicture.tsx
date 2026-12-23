// import components
import { COLORS, KraftPage, LuggageTags, PaperStrips, PolaroidPhoto, SiteBrand, TextColumn } from "@/components/link-preview/parts";

/**
 * The picture under a shared link to the home page: the hero in short. The portrait as a taped
 * polaroid with its stickers, the headline on two paper strips. Drawn by Satori, not a browser: read
 * the rules at the top of `components/link-preview/parts.tsx` before changing anything.
 */

export const PORTRAIT_SIZE = { width: 400, height: 500 };

/** The outline from `components/scrapbook/Sticker.tsx`. */
const HEART = "M16 29 C 4 20, 0 13, 3 7 C 6 1, 13 1, 16 7 C 19 1, 26 1, 29 7 C 32 13, 28 20, 16 29Z";

export default function HomePreviewPicture({ portrait, logo }: { portrait: string; logo: string }) {
  return (
    <KraftPage>
      <PolaroidPhoto photo={portrait} {...PORTRAIT_SIZE} left={80} top={40} tilt={-3} frame={14} tape="pink" tapeSize={{ width: 180, height: 46 }} />

      <svg viewBox="-6 -6 44 44" width={86} height={86} style={{ position: "absolute", left: 46, top: 486, transform: "rotate(-12deg)" }}>
        {/* Two paths, because Satori ignores paint-order: the white die-cut border, then the heart. */}
        <path d={HEART} fill="#ffffff" stroke="#ffffff" strokeWidth="5" strokeLinejoin="round" />
        <path d={HEART} fill={COLORS.stickerPink} />
      </svg>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          position: "absolute",
          left: 444,
          top: 458,
          width: 104,
          height: 104,
          borderRadius: 52,
          border: "6px solid #ffffff",
          fontFamily: "Kalam",
          fontSize: 30,
          color: "#ffffff",
          background: COLORS.stickerRed,
          boxShadow: `0 4px 9px ${COLORS.shadow}`,
          transform: "rotate(-12deg)",
        }}
      >
        yum!
      </div>

      <TextColumn left={574} width={560}>
        <PaperStrips
          fontSize={59}
          strips={[
            "Delicious recipes,",
            <div key="love" style={{ display: "flex", alignItems: "center", gap: 15 }}>
              made with
              {/* Kalam sits higher than Fraunces; `top` puts both on one baseline. */}
              <span style={{ position: "relative", top: 6, fontFamily: "Kalam", fontSize: 63, lineHeight: 1, color: COLORS.redPen }}>love</span>
            </div>,
          ]}
        />
        <LuggageTags labels={["Surinamese", "Caribbean", "Asian"]} />
        <SiteBrand logo={logo} />
      </TextColumn>
    </KraftPage>
  );
}
