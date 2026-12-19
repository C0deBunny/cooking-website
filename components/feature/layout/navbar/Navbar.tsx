// import lib
import { TORN_BOTTOM } from "@/components/scrapbook/edges";

// import components
import { ThemeToggle } from "./theme/Theme-toggle";
import { Suspense } from "react";
import { User } from "lucide-react";
import Navigators from "./Navigators";
import NavbarAuthSlot from "./NavbarAuthSlot";

/**
 * The site header, sticky on every route.
 *
 * h-16 is a fixed height rather than padding-derived, and that is load-bearing twice over. First,
 * Navigators sits behind Suspense with a 16px-tall fallback, so a content-sized header would stream
 * in short and jump to 65px once getCurrentUser() resolves — visible on first paint the moment
 * anything is offset from it. Second, three things now measure from this number: the /admin rail's
 * sticky offset, the /dev rail's, and scroll-mt on /dev's anchor targets. Change it and grep top-16.
 *
 * Preflight makes everything border-box, so h-16 is 64px including any border — the inner row uses
 * h-full instead of py-3 because once the height is pinned, padding is the wrong lever.
 *
 * The header is a strip of cream paper laid over the album's kraft page (scrapbook-album-theme).
 * Its torn bottom edge is an absolutely positioned overhang at `top-full`, so it hangs a few px
 * over the page **without adding layout height** — the header still measures 64px. Keep the edge
 * out of flow: in flow it would push everything that measures from h-16 off by its depth. It is
 * inert, so the sliver of page it covers stays clickable. The shadow is a sibling layer in the same
 * torn shape, blurred, because `clip-path` clips the strip's own box-shadow.
 *
 * z-40 is above page content and below the overlay layer: dialog, sheet and alert-dialog are all
 * z-50, so modals still cover the header. Keep it in that gap.
 */
export default function Navbar() {
  return (
    <header className="sticky top-0 z-40 h-16 bg-paper">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-full h-2">
        <div style={{ clipPath: TORN_BOTTOM }} className="absolute inset-0 translate-y-0.5 bg-album-shadow blur-[2px]" />
        <div style={{ clipPath: TORN_BOTTOM }} className="absolute inset-0 bg-paper" />
      </div>

      {/* data-navbar-row: under /admin and /dev this row goes full-width so the logo sits over the
            rail — the rule is next to body:has([data-plain-page]) in app/globals.css. */}
      <div data-navbar-row className="mx-auto flex h-full max-w-7xl items-center justify-between gap-2 px-4 sm:px-6">
        <Suspense fallback={<div className="h-4 w-32 rounded bg-muted" />}>
          <Navigators />
        </Suspense>

        {/* text-paper-ink colours the theme toggle and the log-in icon in the navbar's pen: both
            are ghost buttons, which set no text colour of their own. */}
        <div className="flex shrink-0 items-center gap-1 pr-1 text-paper-ink">
          <ThemeToggle />
          <Suspense fallback={<User className="h-4 w-4" />}>
            <NavbarAuthSlot />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
