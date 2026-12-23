// import lib
import { SITE_BLURB } from "@/lib/site";

// import components
import Image from "next/image";
import { Camera } from "lucide-react";
import LinedScrap from "@/components/scrapbook/LinedScrap";
import LuggageTag from "@/components/scrapbook/LuggageTag";
import PaperStrip from "@/components/scrapbook/PaperStrip";
import Polaroid from "@/components/scrapbook/Polaroid";
import { PenArrow } from "@/components/scrapbook/PenMarks";
import { RoundSticker, ShapeSticker } from "@/components/scrapbook/Sticker";

/**
 * The photo on the second polaroid, behind the portrait: a path under public/, or null while there
 * is none. Until then the polaroid holds a "foto volgt" placeholder, so the composition already
 * has its final shape. To fill it, drop the image in public/ and set the path here — it is
 * cropped to a square.
 *
 * A fixed image on purpose (scrapbook-album-theme, refinements 04 A): it used to show the most
 * visited recipe, which put a dish's name on the owner's own page of the album.
 */
const BACK_PHOTO: string | null = null;

/**
 * The home hero as an album page (docs/plans/scrapbook-album-theme/): the headline on two paper
 * strips, the blurb on a lined scrap and the call to action on a luggage tag; on the right the
 * portrait as a taped polaroid over a second, tilted one (BACK_PHOTO).
 *
 * Every rotation and position is a fixed value: `Math.random` aborts the prerender. The pieces
 * that hold text are rotated, so their shadows are `box-shadow` (or the kit's blurred sibling
 * layers) and nothing here carries a `filter` or `scale()` — either would leave the text soft.
 *
 * The photo cluster is absolutely positioned around the portrait, which alone sits in flow and so
 * sets the cluster's height. The positions are tuned per breakpoint against the polaroid widths;
 * change a width and re-check the overlaps.
 */
export default function HeroSection() {
  return (
    // overflow-x-clip: the tilted pieces at the cluster's edges may poke a few px past the
    // container; clipping one axis only keeps the tape, shadows and bow above uncut.
    <section className="w-full overflow-x-clip text-album-ink">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-6 pt-10 pb-8 lg:grid-cols-[1.08fr_0.92fr] lg:pt-14 lg:pb-10">
        <div className="min-w-0">
          <p className="inline-block -rotate-2 bg-album-scrap px-2.5 py-1 font-mono text-[13px] text-album-print shadow-[0_1px_3px_var(--album-shadow)]">straight from my own recipe book</p>

          <h1 className="mt-5 text-[28px] leading-[1.15] sm:text-[40px] lg:text-5xl">
            <PaperStrip className="-rotate-[1.5deg]">Delicious recipes,</PaperStrip>
            <PaperStrip className="mt-2 ml-4 rotate-1 sm:ml-7">
              made with <em className="font-hand text-[1.06em] leading-none not-italic text-album-red-pen">love</em>
            </PaperStrip>
          </h1>

          <LinedScrap className="mt-6 max-w-[340px] rotate-[0.8deg]">
            <p>{SITE_BLURB}</p>
          </LinedScrap>

          <div className="mt-7 flex items-center gap-6">
            <LuggageTag href="/recipes" className="-rotate-3">
              Browse recipes →
            </LuggageTag>
            <RoundSticker className="rotate-[10deg]">
              100+
              <span className="mt-0.5 block text-[11px]">recipes</span>
            </RoundSticker>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[22rem] pt-6 pb-10 sm:max-w-[28rem] sm:pt-10 sm:pb-12 lg:mr-0 lg:max-w-[30rem]">
          {/* No caption: a blank polaroid strip, as on a photo nobody wrote on. pb-8 keeps the deep
              bottom edge that a caption would otherwise give it. */}
          <Polaroid corners className="absolute top-24 left-2 w-36 -rotate-9 pb-8 sm:top-32 sm:w-44 lg:w-48">
            {BACK_PHOTO ? (
              // alt="": decoration beside the portrait, which carries the hero's one description.
              <Image src={BACK_PHOTO} alt="" width={600} height={600} sizes="(min-width: 1024px) 172px, (min-width: 640px) 156px, 124px" className="aspect-square w-full object-cover" />
            ) : (
              <div
                aria-hidden
                className="grid aspect-square w-full place-items-center bg-[repeating-linear-gradient(135deg,var(--album-tag)_0_10px,var(--album-page)_10px_20px)] text-center font-hand text-sm text-album-ink/60"
              >
                <span>
                  <Camera className="mx-auto mb-1 size-7" strokeWidth={1.6} />
                  foto volgt
                </span>
              </div>
            )}
          </Polaroid>

          <Polaroid tape="mint" caption="Chiquetha ♥" className="z-2 mr-2 ml-auto w-56 rotate-3 sm:mr-6 sm:w-64 lg:w-72">
            {/* ⚠ This file is also in the home page's link preview: replace it and bump DESIGN_VERSION in
                lib/link-preview/metadata.ts, or chat apps keep the old portrait.

                The hero's LCP image, so eager + high fetch priority (`priority` is deprecated in Next
                16). Once BACK_PHOTO is set, check the LCP again: the back polaroid was picked over
                this one on wide screens when it held a recipe photo, and then both need eager
                loading and no `preload` — Next's image docs rule that out when the LCP varies by
                viewport. sizes is the polaroid widths above minus their 20px frame. */}
            <div className="relative aspect-4/5">
              <Image
                src="/frontPicture.jpg"
                alt="Portrait of Chiquetha"
                fill
                loading="eager"
                fetchPriority="high"
                sizes="(min-width: 1024px) 268px, (min-width: 640px) 236px, 204px"
                className="object-cover"
              />
            </div>
          </Polaroid>

          {/* Below sm the copy column sits right above, and the note would crowd the back polaroid. */}
          <p aria-hidden lang="nl" className="pointer-events-none absolute top-2 left-0 z-3 hidden -rotate-8 font-hand text-[19px] text-album-pen sm:block">
            dat ben ik!
            <PenArrow className="absolute top-4 left-[70px] w-24 rotate-4" />
          </p>

          <span aria-hidden className="pointer-events-none absolute right-0 bottom-14 z-3 sm:bottom-16">
            <RoundSticker tone="red" className="size-16 -rotate-12 sm:size-[70px]">
              yum!
            </RoundSticker>
          </span>

          <ShapeSticker shape="heart" className="absolute bottom-6 left-[76px] z-3 w-10 -rotate-12 sm:bottom-4 sm:left-[146px] sm:w-12" />
        </div>
      </div>
    </section>
  );
}
