"use client";

// import lib
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

// import components
import { ChefHat, Menu } from "lucide-react";
import AdminNavList, { currentSectionLabel } from "./AdminNavList";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

/** The row's box, shared with the Suspense fallback below so nothing jumps when it resolves. */
const ROW_CLASS = "mb-6 flex h-12 items-center gap-1 rounded-full border border-border bg-card pr-5 pl-0.5 shadow-sm md:hidden";

/**
 * The layout's Suspense fallback for AdminMobileNav: the same empty pill. A component rather than an
 * exported class string because the layout is a server component, and a server component importing
 * a plain value from a "use client" module gets a client reference, not the string.
 */
export function AdminMobileNavFallback() {
  return <div className={ROW_CLASS} />;
}

/**
 * The /admin navigation below `md`: a white pill with a ☰ button and the current screen's name,
 * opening the rail's own list (AdminNavList) in a drawer from the left. From `md` up the row is
 * display:none and AdminSidebar's rail takes over (mobile-friendly decision 2).
 *
 * Hand-rolled on purpose, not shadcn's built-in mobile sidebar. That one switches on useIsMobile(),
 * which cannot run on the server — so every phone would be served the desktop rail and see it jump
 * to a drawer after hydration (decision 1). Here both the rail and this row are always in the HTML
 * and CSS breakpoints pick one; the Sheet mounts its content only when the button is pressed.
 *
 * It must close on navigation, and nothing does that for free: this row lives in the admin layout,
 * which stays mounted from page to page, so the Sheet survives every route change. A row click
 * closes it (onNavigate), and so does any other change of pathname — browser Back or a swipe while
 * the drawer is open. That second case is React's "adjust state while rendering" pattern rather
 * than an effect, so the drawer is never painted open over the new page for a frame.
 *
 * usePathname() is request data on the dynamic routes (/admin/edit/[id], /admin/preview/[slug]),
 * so the layout wraps this in Suspense, with AdminMobileNavFallback as the same-box fallback.
 */
export default function AdminMobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [lastPathname, setLastPathname] = useState(pathname);

  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    if (open) setOpen(false);
  }

  // Close when the screen grows past `md` while the drawer is open — rotating an iPad mini (744px
  // portrait, 1133px landscape) does exactly that. CSS hides the trigger row there, but the Sheet is
  // portalled and modal: left open it keeps the page scroll-locked under an overlay for a menu that
  // no longer exists, beside the rail. This is not decision 1's forbidden "layout in JavaScript" —
  // CSS still picks the layout; this only closes a modal whose trigger CSS just hid. The query is
  // Tailwind v4's `md` (48rem); keep the two in step.
  useEffect(() => {
    if (!open) return;
    const wide = window.matchMedia("(min-width: 48rem)");
    const close = () => wide.matches && setOpen(false);
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, [open]);

  const label = currentSectionLabel(pathname);

  return (
    <div className={ROW_CLASS}>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="size-11 rounded-full" aria-label="Open admin menu">
            <Menu className="size-5" />
          </Button>
        </SheetTrigger>

        {/* aria-describedby={undefined}: the drawer is a list of links with nothing to describe, and
            Radix warns about a missing Description unless told so explicitly. */}
        <SheetContent side="left" aria-describedby={undefined} className="gap-0 overflow-y-auto pb-4 select-none">
          <SheetHeader className="px-3 pt-4 pb-1">
            <SheetTitle className="flex h-8 items-center gap-2 text-sm font-bold">
              <ChefHat className="size-4" />
              Admin
            </SheetTitle>
          </SheetHeader>

          <AdminNavList onNavigate={() => setOpen(false)} rowClassName="h-11" />
        </SheetContent>
      </Sheet>

      <span className="truncate text-sm font-semibold">{label}</span>
    </div>
  );
}
