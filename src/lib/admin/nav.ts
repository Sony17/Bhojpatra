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
export type AdminNavGroup =
  | "main"
  | "operations"
  | "approvals"
  | "finance"
  | "inbox"
  | "marketing"
  | "site";

export const ADMIN_NAV_GROUP_LABEL: Record<AdminNavGroup, string | null> = {
  main: null,
  operations: "Operations",
  approvals: "Approvals",
  finance: "Finance",
  inbox: "Inbox",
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
  { label: "Dashboard", href: "/admin/dashboard", iconKey: "dashboard", group: "main" },

  { label: "Bookings", href: "/admin/bookings", iconKey: "bookings", group: "operations" },
  { label: "Customers", href: "/admin/customers", iconKey: "customers", group: "operations" },
  { label: "Vendors", href: "/admin/vendors", iconKey: "vendors", group: "operations" },
  { label: "Venues", href: "/admin/venues", iconKey: "venues", group: "operations" },
  { label: "Service Packages", href: "/admin/services", iconKey: "services", group: "operations" },

  { label: "Vendor Approvals", href: "/admin/vendor-approvals", iconKey: "approvals", group: "approvals" },
  { label: "Venue Approvals", href: "/admin/venue-approvals", iconKey: "approvals", group: "approvals" },
  { label: "Menu Moderation", href: "/admin/menus", iconKey: "menus", group: "approvals" },

  { label: "Payments", href: "/admin/payments", iconKey: "payments", group: "finance" },
  { label: "Settlements", href: "/admin/settlements", iconKey: "settlements", group: "finance" },
  { label: "Refunds", href: "/admin/refunds", iconKey: "refunds", group: "finance" },
  { label: "Reports", href: "/admin/reports", iconKey: "reports", group: "finance" },

  { label: "Lead Generation", href: "/admin/leads", iconKey: "leads", group: "inbox" },
  { label: "Enquiries", href: "/admin/enquiries", iconKey: "enquiries", group: "inbox" },
  { label: "Support Tickets", href: "/admin/support", iconKey: "support", group: "inbox" },

  { label: "Coupons", href: "/admin/coupons", iconKey: "coupons", group: "marketing" },
  { label: "Campaigns", href: "/admin/campaigns", iconKey: "campaigns", group: "marketing" },
  { label: "Referrals", href: "/admin/referrals", iconKey: "referrals", group: "marketing" },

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
