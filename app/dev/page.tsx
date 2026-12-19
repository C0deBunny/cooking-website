// import lib
import { notFound } from "next/navigation";

// import components
import { SidebarProvider } from "@/components/ui/sidebar";
import DevNav from "./_components/DevNav";
import ButtonsSection from "./_components/ButtonsSection";
import FormsSection from "./_components/FormsSection";
import OverlaysSection from "./_components/OverlaysSection";
import DataSection from "./_components/DataSection";
import IconBrowser from "./_components/IconBrowser";

// import types
import type { Metadata } from "next";

// Kept on the page, not the layout: a layout-level title still resolves when the layout bails, so it
// would name this route on the production 404 page.
export const metadata: Metadata = {
  title: "Component gallery",
};

export default function DevPage() {
  // Repeats the layout's guard on purpose. The layout's notFound() only changes what is *displayed* —
  // the page still renders and its whole tree ends up in the 404's RSC payload. Bailing here too keeps
  // the gallery markup out of the production build's responses entirely.
  if (process.env.NODE_ENV === "production") notFound();

  return (
    // The shell mirrors app/admin/layout.tsx: min-h-0 cancels SidebarProvider's own min-h-svh, which
    // would otherwise shove the footer a full viewport down, and the width override beats fighting
    // tailwind-merge over a w-* class on the rail. It lives in the page rather than the layout
    // because /dev is a single route — there is nothing for a layout to share.
    <SidebarProvider className="min-h-0" style={{ "--sidebar-width": "14rem" } as React.CSSProperties}>
      <DevNav />

      {/* min-w-0 so a wide specimen (DataSection's Table) shrinks the column instead of blowing the
          page out sideways — flex items default to min-width:auto, which refuses to go below content. */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* The same header as the /admin pages, by hand rather than by importing AdminPageHeader,
            which is colocated under app/admin: pt-6 and the h1's leading-8 put the title on the rail's
            "Gallery" line, and header and sections share one max-w-7xl px-6 column. */}
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-12 px-6 pt-6 pb-24">
          <header>
            <h1 className="text-2xl leading-8 font-bold tracking-tight text-foreground">Component gallery</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Every shadcn primitive in this project, rendered against the real theme tokens and fonts. Dev-only — this route 404s in production. Use the navbar toggle to check both colour schemes.
            </p>
          </header>

          <ButtonsSection />
          <FormsSection />
          <OverlaysSection />
          <DataSection />
          <IconBrowser />
        </div>
      </div>
    </SidebarProvider>
  );
}
