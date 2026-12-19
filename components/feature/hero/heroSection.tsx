// import lib
import { cn } from "@/lib/utils";
import { publicImageUrl } from "@/lib/supabase/storage";

// import components
import Image from "next/image";
import LinedScrap from "@/components/scrapbook/LinedScrap";
import LuggageTag from "@/components/scrapbook/LuggageTag";
import PaperStrip from "@/components/scrapbook/PaperStrip";
import Polaroid from "@/components/scrapbook/Polaroid";
import { PenArrow } from "@/components/scrapbook/PenMarks";
import { RoundSticker, ShapeSticker } from "@/components/scrapbook/Sticker";

/** The most visited recipe, shown as the second polaroid behind the portrait. */
export type HeroFeature = { title: string; cover: string | null };

/**
 * The home hero as an album page (docs/plans/scrapbook-album-theme/): the headline on two paper
 * strips, the blurb on a lined scrap and the call to action on a luggage tag; on the right the
 * portrait as a taped polaroid over a tilted one of the most visited recipe.
 *
 * Every rotation and position is a fixed value: `Math.random` aborts the prerender. The pieces
 * that hold text are rotated, so their shadows are `box-shadow` (or the kit's blurred sibling
 * layers) and nothing here carries a `filter` or `scale()` — either would leave the text soft.
 *
 * The photo cluster is absolutely positioned around the portrait, which alone sits in flow and so
 * sets the cluster's height. The positions are tuned per breakpoint against the polaroid widths;
 * change a width and re-check the overlaps.
 */
export default function HeroSection({ featured }: { featured?: HeroFeature | null }) {
  // No cover, no second polaroid: an empty frame captioned with a dish would read as broken.
  const backCover = featured?.cover ?? null;
  const back = featured && backCover ? { title: featured.title, cover: backCover } : null;

  return (
    // overflow-x-clip: the tilted pieces at the cluster's edges may poke a few px past the
    // container; clipping one axis only keeps the tape, shadows and bow above uncut.
    <section className="w-full overflow-x-clip text-album-ink">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-6 pt-10 pb-16 lg:grid-cols-[1.08fr_0.92fr] lg:pt-14 lg:pb-20">
        <div className="min-w-0">
          <p className="inline-block -rotate-2 bg-album-scrap px-2.5 py-1 font-mono text-[13px] text-album-print shadow-[0_1px_3px_var(--album-shadow)]">straight from my own recipe book</p>

          <h1 className="mt-5 text-[28px] leading-[1.15] sm:text-[40px] lg:text-5xl">
            <PaperStrip className="-rotate-[1.5deg]">Delicious recipes,</PaperStrip>
            <PaperStrip className="mt-2 ml-4 rotate-1 sm:ml-7">
              made with <em className="font-hand text-[1.06em] leading-none not-italic text-album-red-pen">love</em>
            </PaperStrip>
          </h1>

          <LinedScrap className="mt-6 max-w-[340px] rotate-[0.8deg]">
            <p>Surinamese, Caribbean and Asian home cooking that brings warmth to your table. Every recipe tested in my own kitchen!</p>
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
          {back ? (
            <Polaroid corners caption={<span className="line-clamp-2">{back.title}</span>} className="absolute top-24 left-2 w-36 -rotate-9 sm:top-32 sm:w-44 lg:w-48">
              {/* alt="": the caption right below names the dish. Eager because it is above the fold,
                  and on wide screens the browser picks it as the LCP over the portrait. */}
              <Image
                src={publicImageUrl(back.cover)}
                alt=""
                width={600}
                height={600}
                loading="eager"
                sizes="(min-width: 1024px) 172px, (min-width: 640px) 156px, 124px"
                className="aspect-square w-full object-cover"
              />
            </Polaroid>
          ) : null}

          <Polaroid tape="mint" caption="Chiquetha ♥" className={cn("z-2 w-56 rotate-3 sm:mr-6 sm:ml-auto sm:w-64 lg:w-72", back ? "mr-2 ml-auto" : "mx-auto")}>
            {/* One of two LCP candidates (the back polaroid is the other, depending on the width), so
                eager + high fetch priority rather than `preload`, which Next's image docs rule out
                when the LCP varies by viewport. `priority` is deprecated in Next 16. sizes is the
                polaroid widths above minus their 20px frame. */}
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
