"use client";

// import lib
import { usePathname } from "next/navigation";
import { spawnRipple } from "@/lib/ripple";
import { cn } from "@/lib/utils";

// import components
import Link from "next/link";
import { LayoutList, Plus, Tags, type LucideIcon } from "lucide-react";
import { SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";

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

function isActive(item: NavItem, pathname: string) {
  return pathname === item.href || (item.match?.some((prefix) => pathname.startsWith(prefix)) ?? false);
}

/**
 * Pages with no row of their own get a name here rather than borrowing a row's. Edit marks
 * "Manage Recipes" active in the list — that is where the owner came from — but a phone row reading
 * "Manage Recipes" above the edit wizard would name the wrong screen.
 */
const pageLabels: { prefix: string; label: string }[] = [
  { prefix: "/admin/edit/", label: "Edit Recipe" },
  { prefix: "/admin/preview/", label: "Preview" },
];

/** The name the phone menu row shows beside ☰: the current screen, falling back to "Admin". */
export function currentSectionLabel(pathname: string) {
  const page = pageLabels.find((entry) => pathname.startsWith(entry.prefix));
  if (page) return page.label;

  const item = groups.flatMap((group) => group.items).find((entry) => isActive(entry, pathname));
  return item?.label ?? "Admin";
}

/**
 * The /admin navigation, rendered by both the desktop rail (AdminSidebar) and the phone drawer
 * (AdminMobileNav), so the two cannot drift. Client-side only for usePathname(), to mark the active
 * row — which is request data on dynamic routes, so every caller must sit inside a Suspense boundary.
 *
 * sidebarMenuButtonVariants sets the same bg-sidebar-accent for hover: and for data-active:, so
 * colour alone cannot tell the two apart. The active row is therefore marked by two things hover
 * does not get: font-semibold and a full-height bar on the container's left edge.
 *
 * Rows are full-bleed (px-0 on the group, rounded-none on the button) so the highlight spans the
 * container edge to edge and the former gutters are clickable. The container clips them.
 *
 * `onNavigate` runs when a row is clicked — the drawer closes itself with it. `rowClassName` lets the
 * drawer make its rows a thumb's height; the rail keeps the default h-8.
 */
export default function AdminNavList({ onNavigate, rowClassName }: { onNavigate?: () => void; rowClassName?: string }) {
  const pathname = usePathname();

  return groups.map((group) => (
    <SidebarGroup key={group.label} className="px-0">
      <SidebarGroupLabel className="px-3">{group.label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {group.items.map((item) => (
            <SidebarMenuItem key={item.href}>
              <SidebarMenuButton
                asChild
                isActive={isActive(item, pathname)}
                className={cn(
                  "relative rounded-none px-3 py-2 data-active:font-semibold data-active:before:absolute data-active:before:inset-y-0 data-active:before:left-0 data-active:before:w-1 data-active:before:bg-primary",
                  rowClassName
                )}
              >
                <Link href={item.href} onPointerDown={spawnRipple} onClick={onNavigate}>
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
  ));
}
