import type { NextConfig } from "next";
import path from "node:path";

/** Design/QA scratch pages that must not be reachable on the live site. */
const INTERNAL_PAGES = ["/test-links", "/ideate", "/home-recreate", "/ui-backup"];

const nextConfig: NextConfig = {
  // Standalone output is opt-in via NEXT_OUTPUT=standalone so the Docker/AWS
  // image can self-host with `node server.js`; Vercel builds (env unset)
  // behave exactly as before.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // Pin the workspace root to this app so Next.js doesn't pick up a
  // parent lockfile higher up the filesystem.
  turbopack: {
    root: path.resolve(__dirname),
    // store.ts reaches some client bundles through shared helper modules; the
    // Postgres driver is server-only, so browsers get an empty stub.
    resolveAlias: {
      pg: { browser: "./src/lib/serverOnlyStub.ts" },
    },
  },
  // Allow optimized loading of remote food photography from Unsplash.
  // `search` is omitted so Unsplash's sizing query strings (?w=…&q=…) pass.
  images: {
    // 75 is the Next 16 default; 90 keeps landing-page food photos crisp.
    qualities: [75, 90],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
      // Unsplash+ (premium) photos are served from a separate host.
      {
        protocol: "https",
        hostname: "plus.unsplash.com",
        pathname: "/**",
      },
      // Customer-uploaded review photos live in the public Vercel Blob store.
      {
        protocol: "https",
        hostname: "**.public.blob.vercel-storage.com",
        pathname: "/**",
      },
    ],
  },
  // Routes that exist only to forward legacy/parent links to their real home.
  // Handled at the routing layer (checked before the filesystem) so no page
  // component renders just to throw `redirect()`. `permanent: false` keeps the
  // 307 status that `redirect()` was already issuing.
  async redirects() {
    // The site moved to AWS on 2026-12-08. The old Vercel deployment still
    // builds from main and still talks to the old Neon database, so anything
    // saved there never reaches the live site (a venue listed on 2026-12-11
    // was lost this way). On a Vercel build (VERCEL=1, never set on AWS) send
    // every request to the live domain instead. 307 keeps the method + body,
    // so a form POST sent to the old host is re-sent to AWS, not saved in Neon.
    if (process.env.VERCEL === "1") {
      return [
        {
          source: "/:path*",
          destination: "https://www.bhojpatra.co.in/:path*",
          permanent: false,
        },
      ];
    }
    return [
      // `/admin` has no page of its own — send visitors to the dashboard.
      { source: "/admin", destination: "/admin/dashboard", permanent: false },
      // `/account` has no page of its own (profile / password / settings do) —
      // old links and app shortcuts land on the profile.
      { source: "/account", destination: "/account/profile", permanent: false },
      // Analytics was folded into the dashboard; keep old links working.
      { source: "/admin/analytics", destination: "/admin/dashboard", permanent: false },
      // Reports now live at the bottom of the dashboard.
      { source: "/admin/reports", destination: "/admin/dashboard", permanent: false },
      // Customers merged into the Bookings & Customers workspace. The incoming
      // query is passed through, so an old `?tab=bookings` link keeps its tab.
      {
        source: "/admin/customers",
        has: [{ type: "query", key: "tab" }],
        destination: "/admin/bookings",
        permanent: false,
      },
      { source: "/admin/customers", destination: "/admin/bookings?tab=customers", permanent: false },
      // Consoles grouped into tabbed workspaces. The incoming query is passed
      // through, so deep links like /admin/menus?vendor=<id> keep working.
      { source: "/admin/leads", destination: "/admin/inbox?tab=leads", permanent: false },
      { source: "/admin/enquiries", destination: "/admin/inbox?tab=enquiries", permanent: false },
      { source: "/admin/support", destination: "/admin/inbox?tab=support", permanent: false },
      { source: "/admin/vendor-approvals", destination: "/admin/approvals?tab=vendors", permanent: false },
      { source: "/admin/venue-approvals", destination: "/admin/approvals?tab=venues", permanent: false },
      { source: "/admin/menus", destination: "/admin/approvals?tab=menus", permanent: false },
      { source: "/admin/payments", destination: "/admin/finance?tab=payments", permanent: false },
      { source: "/admin/settlements", destination: "/admin/finance?tab=settlements", permanent: false },
      { source: "/admin/refunds", destination: "/admin/finance?tab=refunds", permanent: false },
      // The curated Baina Box brand storefronts were seed data and are gone;
      // old brand links land on the marketplace of live Baina Box vendors.
      { source: "/baina-box/:slug", destination: "/baina-box", permanent: false },
      // One landing page per service. The old /landing/* URLs and the separate
      // ad pages forward to it; query strings (ad UTM tags) carry over, and the
      // page's call-back form records them with the enquiry.
      { source: "/landing/catering", destination: "/catering", permanent: true },
      { source: "/catering-ad", destination: "/catering", permanent: true },
      { source: "/landing/baina-gifts", destination: "/baina-gifts", permanent: true },
      { source: "/baina-ad", destination: "/baina-gifts", permanent: true },
      { source: "/landing/venues", destination: "/event-venues", permanent: true },
      { source: "/venue-ad", destination: "/event-venues", permanent: true },
      { source: "/landing/partners", destination: "/partners", permanent: true },
      { source: "/vendor-ad", destination: "/partners", permanent: true },
      // Internal design/QA pages are for local work only — in production they
      // forward to the home page. (Redirects here, not `redirect()`-only
      // pages, which crash the React 19.2 dev overlay.)
      ...(process.env.NODE_ENV === "production"
        ? INTERNAL_PAGES.flatMap((p) => [
            { source: p, destination: "/", permanent: false },
            { source: `${p}/:path*`, destination: "/", permanent: false },
          ])
        : []),
    ];
  },
};

export default nextConfig;
