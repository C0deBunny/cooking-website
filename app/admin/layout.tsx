// import lib
import { Suspense } from "react";

// import components
import AdminGate from "./_components/AdminGate";
import AdminMobileNav, { AdminMobileNavFallback } from "./_components/AdminMobileNav";
import AdminSidebar from "./_components/AdminSidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";

/**
 * One gate for everything under /admin. Put new owner-only routes below this segment rather
 * than repeating the check per page.
 *
 * Toaster and TooltipProvider are mounted here rather than in the root layout because /admin is
 * the only surface that uses them — the rest of the site is read-only. Neither works without
 * being mounted: a Tooltip without a provider throws, and toast() without a Toaster silently
 * does nothing. Until now both existed only in app/dev/layout.tsx.
 *
 * Admin sits on the same kraft album page as the public site, with no PlainPage opt-out: the
 * owner's screens are plainer than the album but share its ground, so the navbar, the page and the
 * footer read as one surface. Everything admin puts on that ground is a white card (the rail, the
 * table, the wizard panels), and its inputs are white pills — exactly what /recipes already puts on
 * kraft. /dev still opts out.
 *
 * The shell is the public pages' centred max-w-7xl px-6 frame, so the rail card's left edge lines
 * up under the navbar's logo. Pages inside it add no horizontal padding or max-width of their own.
 *
 * min-h-0 cancels SidebarProvider's own min-h-svh, which would otherwise push the footer a full
 * viewport down. min-w-0 is the same fix sideways: <main> is a grid, and a grid item will not
 * shrink below its content's width, so on a narrow window the table widened the whole page.
 * items-start keeps the rail card its own height instead of stretching to the
 * content's: a full-height column has a bottom edge that has to line up with the footer, a card
 * does not.
 *
 * Below `md` the rail and its fallback are display:none (a 224px rail left a 360px phone's page
 * 49px), so the row's only remaining flex item is the content column, which flex-1 takes to full
 * width; gap-6 is not applied around a display:none item. AdminMobileNav's ☰ row takes the rail's
 * place at the top of that column. Breakpoint classes decide which one shows — never JavaScript
 * (mobile-friendly decision 1).
 *
 * The content region is a plain div rather than SidebarInset because that renders a <main>, and
 * <main> may not nest. It is also where Toaster is mounted — see the note there before hoisting it.
 */
export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <Suspense fallback={null}>
        <AdminGate />
      </Suspense>

      {/* SidebarProvider spreads ...style after its own defaults, so overriding the width
          here beats fighting tailwind-merge over a w-* class on the rail itself. */}
      <SidebarProvider className="mx-auto min-h-0 min-w-0 max-w-7xl items-start gap-6 px-6 pt-8 pb-12" style={{ "--sidebar-width": "14rem" } as React.CSSProperties}>
        {/* AdminSidebar's nav list calls usePathname() to mark the active row. On a static route the pathname
            is known at build time, but on a dynamic one (/admin/preview/[slug]) it is request data
            — and with cacheComponents that fails the build unless it sits behind a boundary. The
            fallback is the empty card at the rail's width, so the content doesn't jump when it resolves. */}
        <Suspense fallback={<div className="hidden h-64 w-(--sidebar-width) shrink-0 rounded-xl border border-border bg-card shadow-sm md:block" />}>
          <AdminSidebar />
        </Suspense>

        {/* flex column so a page can claim the region's height with flex-1 rather than a percentage.
            min-w-0 lets a wide table scroll inside its card instead of pushing the row wider. */}
        <div className="flex min-w-0 flex-1 flex-col self-stretch">
          {/* Phone-only (md:hidden). Its own boundary for the same usePathname() reason as the rail's,
              with a same-height empty pill as the fallback so the page below doesn't jump. */}
          <Suspense fallback={<AdminMobileNavFallback />}>
            <AdminMobileNav />
          </Suspense>

          <TooltipProvider>{children}</TooltipProvider>

          {/* Mounted inside the shell, not as a sibling of it. sonner's <Toaster> renders an in-flow
              <section> — only the <ol> inside it is position: fixed — so at the top level it became a
              second grid item in <main>'s single 1fr row, took all the free height, and pushed this
              whole shell into an implicit auto row below it. Here it is a zero-height flex child and
              costs nothing. */}
          <Toaster />
        </div>
      </SidebarProvider>
    </>
  );
}
