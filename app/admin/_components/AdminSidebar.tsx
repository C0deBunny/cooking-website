"use client";

// import lib
import { usePathname } from "next/navigation";
import { spawnRipple } from "@/lib/ripple";

// import components
import Link from "next/link";
import { ChefHat, LayoutList, Plus, Tags, type LucideIcon } from "lucide-react";
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;

  /** Further path prefixes that also mark this row active — routes reached *from* it that have no row of their own. */
  match?: string[];
};

const groups: { label: string; items: NavItem[] }[] = [
  {
    label: "Recipes",
    items: [
      // Editing is entered from the manage table, so the rail keeps the owner's place there.
      { href: "/admin/manage", label: "Manage Recipes", icon: LayoutList, match: ["/admin/edit/"] },
      { href: "/admin/create", label: "Create Recipes", icon: Plus },
    ],
  },
  {
    label: "Tags",
    items: [{ href: "/admin/tags", label: "Manage Tags", icon: Tags }],
  },
];

/**
 * The /admin rail. Client-side only for usePathname(), to mark the active item.
 *
 * collapsible="none" is deliberate: the default ("offcanvas") positions itself fixed at h-svh,
 * which would slide under the navbar and across the footer. "none" renders a plain in-flow
 * column instead, which is what sitting inside the site chrome needs.
 *
 * sidebarMenuButtonVariants sets the same bg-sidebar-accent for hover: and for data-active:, so
 * colour alone cannot tell the two apart. The active row is therefore marked by two things hover
 * does not get: font-semibold and a full-height bar on the rail's left edge.
 *
 * Rows are full-bleed (px-0 on the group, rounded-none on the button) so the highlight spans
 * the card edge to edge and the former gutters are clickable. overflow-hidden on the card clips
 * them, and the active row's edge bar, to its rounded corners.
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
  const pathname = usePathname();

  return (
    <Sidebar collapsible="none" className="sticky top-24 h-auto shrink-0 overflow-hidden rounded-xl border border-border bg-card pb-2 shadow-sm select-none">
      {/* pt-4 and h-8: the "Admin" row's line height matches each admin page's title. */}
      <SidebarHeader className="px-3 pt-4 pb-1">
        <div className="flex h-8 items-center gap-2 text-sm font-bold">
          <ChefHat className="size-4" />
          Admin
        </div>
      </SidebarHeader>

      <SidebarContent>
        {groups.map((group) => (
          <SidebarGroup key={group.label} className="px-0">
            <SidebarGroupLabel className="px-3">{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      asChild
                      isActive={pathname === item.href || (item.match?.some((prefix) => pathname.startsWith(prefix)) ?? false)}
                      className="relative rounded-none px-3 py-2 data-active:font-semibold data-active:before:absolute data-active:before:inset-y-0 data-active:before:left-0 data-active:before:w-1 data-active:before:bg-primary"
                    >
                      <Link href={item.href} onPointerDown={spawnRipple}>
                        {/* Ripple host. Kept first so the base style's [&>span:last-child]:truncate still targets the label. */}
                        <span data-ripple-layer aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden" />
                        <item.icon />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
    </Sidebar>
  );
}
