/**
 * Sidebar navigation config for the Admin Panel.
 *
 * Single source of truth for the left sidebar order/labels/routes. The sidebar
 * maps each `iconKey` to an icon component and renders the items under their
 * `group` heading. Add a module here + a matching `src/app/admin/<route>/page.tsx`
 * and it appears automatically.
 */
export type NavIconKey =
  | "dashboard"
  | "vendors"
  | "approvals"
  | "venues"
  | "menus"
  | "customers"
  | "leads"
  | "enquiries"
  | "support"
  | "referrals"
  | "bookings"
  | "payments"
  | "settlements"
  | "refunds"
  | "coupons"
  | "campaigns"
  | "services"
  | "reports"
  | "content"
  | "settings";

/** Sidebar sections, in display order. `main` renders without a heading. */
export type AdminNavGroup = "main" | "operations" | "marketing" | "site";

export const ADMIN_NAV_GROUP_LABEL: Record<AdminNavGroup, string | null> = {
  main: null,
  operations: "Operations",
  marketing: "Marketing",
  site: "Website & Settings",
};

export interface AdminNavItem {
  label: string;
  href: string;
  iconKey: NavIconKey;
  group: AdminNavGroup;
}

export const adminNav: AdminNavItem[] = [
  // Daily to-dos first.
  { label: "Dashboard", href: "/admin/dashboard", iconKey: "dashboard", group: "main" },
  { label: "Inbox", href: "/admin/inbox", iconKey: "enquiries", group: "main" },
  { label: "Approvals", href: "/admin/approvals", iconKey: "approvals", group: "main" },

  { label: "Bookings & Customers", href: "/admin/bookings", iconKey: "bookings", group: "operations" },
  { label: "Finance", href: "/admin/finance", iconKey: "payments", group: "operations" },
  { label: "Vendors", href: "/admin/vendors", iconKey: "vendors", group: "operations" },
  { label: "Venues", href: "/admin/venues", iconKey: "venues", group: "operations" },
  // Every signed-up partner (planner / individual / venue owner) with their
  // contact + business details and the bookings their code brought in.
  { label: "Partners", href: "/admin/referrals", iconKey: "referrals", group: "operations" },
  { label: "Service Packages", href: "/admin/services", iconKey: "services", group: "operations" },

  { label: "Coupons", href: "/admin/coupons", iconKey: "coupons", group: "marketing" },
  { label: "Campaigns", href: "/admin/campaigns", iconKey: "campaigns", group: "marketing" },

  { label: "Content Control", href: "/admin/content", iconKey: "content", group: "site" },
  { label: "Settings", href: "/admin/settings", iconKey: "settings", group: "site" },
];

/** `adminNav` split into its sidebar sections, preserving order. */
export const adminNavSections: { group: AdminNavGroup; label: string | null; items: AdminNavItem[] }[] =
  (Object.keys(ADMIN_NAV_GROUP_LABEL) as AdminNavGroup[])
    .map((group) => ({
      group,
      label: ADMIN_NAV_GROUP_LABEL[group],
      items: adminNav.filter((i) => i.group === group),
    }))
    .filter((s) => s.items.length > 0);
