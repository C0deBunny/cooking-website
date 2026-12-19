// import lib
import { Search, SlidersHorizontal } from "lucide-react";

// import components
import PaperStrip from "@/components/scrapbook/PaperStrip";
import Washi from "@/components/scrapbook/Washi";
import { PenSquiggle } from "@/components/scrapbook/PenMarks";

// import types
import type { ReactNode } from "react";

/**
 * The /recipes page frame, shared by the `Suspense` fallback in `page.tsx` and the live
 * `RecipeBrowser`, so the page does not shift when the browser takes over from the static HTML.
 *
 * Nothing in this file may use a hook or a browser API: the fallback is prerendered into the
 * static shell, and it must never touch `useSearchParams` — that is the very thing the boundary is
 * there to contain.
 *
 * Page-shell pattern, album edition: `<section>` → header on the album page itself (no tinted band;
 * the kraft is the surface — scrapbook-album-theme) → `max-w-7xl` body. The title is a cut-out
 * paper strip, taped down, with a pen squiggle under it. The decorations are server-rendered SVG
 * and CSS, so they keep this file free of hooks.
 */
export default function RecipesShell({ controls, children }: { controls: ReactNode; children: ReactNode }) {
  return (
    <section className="w-full text-foreground">
      <div className="w-full max-w-7xl mx-auto px-6 pt-12 pb-4">
        <h1 className="text-center">
          <PaperStrip className="relative mx-auto -rotate-1 px-6 text-4xl">
            <Washi pattern="mint" className="-top-3 -right-8 w-20 rotate-[24deg]" />
            Recipes
          </PaperStrip>
        </h1>
        <PenSquiggle className="mx-auto mt-3 w-40 text-album-pen" />
        <div className="mx-auto mt-8 flex w-full max-w-2xl items-center gap-2">{controls}</div>
      </div>

      <div className="w-full max-w-7xl mx-auto px-6 py-12">{children}</div>
    </section>
  );
}

/**
 * What the search row looks like before hydration: the same shapes at the same height as the
 * search box and the Filters button, but inert. Hidden from assistive tech — it is not a control,
 * and announcing a search box that ignores typing would be worse than announcing nothing.
 */
export function SearchRowPlaceholder() {
  return (
    <>
      <div aria-hidden className="flex h-11 min-w-0 flex-1 items-center gap-1.5 rounded-full border border-input bg-card pl-3.5 text-base text-muted-foreground md:text-sm">
        <Search className="size-4 shrink-0" />
        <span className="truncate">Search recipes…</span>
      </div>
      <div aria-hidden className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold">
        <SlidersHorizontal className="size-4" />
        Filters
      </div>
    </>
  );
}

/**
 * "Showing 3 of 8 recipes for “soep”", followed by whatever the caller passes as children (the
 * applied-filter chips). Announced politely, so a screen reader hears the count after each change
 * without being interrupted mid-keystroke.
 */
export function ResultBar({ shown, total, q, children }: { shown: number; total: number; q: string; children?: ReactNode }) {
  const query = q.trim();

  return (
    <div className="mb-4 flex min-h-8 flex-wrap items-center gap-2">
      <p aria-live="polite" className="mr-2 text-sm text-muted-foreground">
        Showing <b className="font-semibold text-foreground">{shown}</b> of {total} {total === 1 ? "recipe" : "recipes"}
        {query && ` for “${query}”`}
      </p>
      {children}
    </div>
  );
}
