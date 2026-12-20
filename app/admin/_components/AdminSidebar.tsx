// import components
import { ChefHat } from "lucide-react";
import AdminNavList from "./AdminNavList";
import { Sidebar, SidebarContent, SidebarHeader } from "@/components/ui/sidebar";

/**
 * The /admin rail, from `md` up. Below that it is display:none and AdminMobileNav's ☰ drawer
 * renders the same AdminNavList instead — the switch is breakpoint classes only, never
 * JavaScript (mobile-friendly decision 1): a 224px rail on a 360px phone left the page 49px.
 *
 * No "use client" here: AdminNavList is the client piece, and its
 * usePathname() is why the layout still wraps this rail in Suspense.
 *
 * collapsible="none" is deliberate: the default ("offcanvas") positions itself fixed at h-svh,
 * which would slide under the navbar and across the footer. "none" renders a plain in-flow
 * column instead, which is what sitting inside the site chrome needs. It also keeps shadcn's own
 * mobile Sheet out of play — that one switches on useIsMobile(), see AdminMobileNav.
 *
 * overflow-hidden on the card clips AdminNavList's full-bleed rows, and the active row's edge bar,
 * to its rounded corners.
 *
 * The rail is a white card on the album's kraft, not a full-height tinted column: bg-card rather
 * than bg-sidebar, so it is the same surface as the table and wizard panels beside it, and its own
 * height (the layout's items-start), so it has no bottom edge to line up with the footer.
 * Being its own height is also what lets the card itself be sticky. It must not sit inside
 * SidebarContent, which has overflow-auto: a sticky in there pins to its own scrollport instead of
 * the viewport. top-24 is the header's pinned height (top-16, see
 * components/feature/layout/navbar/Navbar.tsx) plus the layout's pt-8, so it does not move when the
 * page starts to scroll.
 */
export default function AdminSidebar() {
  return (
    <Sidebar collapsible="none" className="hidden h-auto shrink-0 overflow-hidden rounded-xl border border-border bg-card pb-2 shadow-sm select-none md:sticky md:top-24 md:flex">
      {/* pt-4 and h-8: the "Admin" row's line height matches each admin page's title. */}
      <SidebarHeader className="px-3 pt-4 pb-1">
        <div className="flex h-8 items-center gap-2 text-sm font-bold">
          <ChefHat className="size-4" />
          Admin
        </div>
      </SidebarHeader>

      <SidebarContent>
        <AdminNavList />
      </SidebarContent>
    </Sidebar>
  );
}
