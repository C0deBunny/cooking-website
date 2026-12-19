// import lib
import { TORN_BOTTOM } from "@/components/scrapbook/edges";

// import components
import Link from "next/link";
import Image from "next/image";
import Socials from "./Socials";
import Navigators from "./Navigators";
import { Suspense } from "react";
import CopyRights from "./CopyRights";

/**
 * The back cover of the album: a strip of the navbar's cream paper, torn along the top, so header
 * and footer bookend every page (refinements 02, A's strip with D's signature — the combination was
 * picked in assets/05-footer-mix.html). On it, centred: the owner's sign-off in pen with the logo
 * pressed beside it like a rubber stamp, the links in pen, and the copyright.
 *
 * The torn edge hangs above the footer, out of flow, the navbar's own edge turned upside down
 * (`-scale-y-100` on a layer with no text in it, so the no-transform-on-text rule doesn't apply).
 * The shadow is a blurred sibling in the same shape, because `clip-path` clips a box-shadow. mt-16
 * keeps the tear clear of the last thing on the page.
 *
 * The stamp is the home link; the logo's alt names it. Grey and multiplied into the paper so it
 * reads as ink rather than a sticker; in dark mode inverted and screened, white ink on dark stock.
 */
export default function Footer() {
  return (
    <footer className="relative mt-16 bg-paper">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-full h-2 -scale-y-100">
        <div style={{ clipPath: TORN_BOTTOM }} className="absolute inset-0 translate-y-0.5 bg-album-shadow blur-[2px]" />
        <div style={{ clipPath: TORN_BOTTOM }} className="absolute inset-0 bg-paper" />
      </div>

      <div className="mx-auto flex max-w-7xl flex-col items-center gap-5 px-6 pt-10 pb-8 text-center">
        <div className="flex items-center gap-6">
          <p lang="nl" className="text-left font-hand leading-tight">
            <span className="block text-[22px] text-album-ink">Met liefde gemaakt,</span>
            <span className="ml-9 inline-block -rotate-2 text-2xl text-album-red-pen">— Chiquetha ♥</span>
          </p>

          <Link href="/" className="block size-21 shrink-0 rotate-9 rounded-full border-2 border-album-ink/85 p-1.5 opacity-85 outline-offset-4">
            <Image src="/logo.png" alt="Chique's Swiet Mofo" width={128} height={128} className="size-full rounded-full grayscale contrast-110 mix-blend-multiply dark:invert dark:mix-blend-screen" />
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <Suspense fallback={<div className="h-6 w-40 rounded bg-album-ink/10" />}>
            <Navigators />
          </Suspense>

          <Socials />
        </div>

        <Suspense fallback={<div className="h-4 w-32 rounded bg-album-ink/10" />}>
          <CopyRights />
        </Suspense>
      </div>
    </footer>
  );
}
