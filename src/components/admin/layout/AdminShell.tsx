"use client";

import { Suspense, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAdminSession, useAdminSessionUnreachable } from "@/lib/adminAuth";
import AdminSidebar from "./AdminSidebar";
import AdminTopbar from "./AdminTopbar";
import AdminUnreachable from "./AdminUnreachable";
import ConnectionBanner from "./ConnectionBanner";

/**
 * Admin application shell. Owns the mobile sidebar open-state and composes the
 * fixed sidebar + sticky topbar around the routed page content.
 *
 * On lg+ the sidebar is permanently visible and the content is offset by its
 * width (`lg:pl-64`). On smaller screens the sidebar slides in as an overlay
 * drawer with a dimmed backdrop.
 */
export default function AdminShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const admin = useAdminSession();
  const unreachable = useAdminSessionUnreachable();
  const isLoginRoute = pathname === "/admin/login";

  // Gate every admin route except the login page. `undefined` means the
  // session is still loading (server + first client render) — wait. `null`
  // means signed out — bounce to the login page.
  useEffect(() => {
    if (!isLoginRoute && admin === null) {
      // Keep where they were going so the login page can send them back.
      const here = window.location.pathname + window.location.search;
      router.replace(`/admin/login?next=${encodeURIComponent(here)}`);
    }
  }, [isLoginRoute, admin, router]);

  // The login page renders full-screen, without the sidebar/topbar chrome.
  if (isLoginRoute) {
    return <>{children}</>;
  }

  // Session unknown because the check couldn't reach the server: say so
  // (and keep retrying) rather than showing a blank page or the login form.
  if (admin === undefined && unreachable) {
    return <AdminUnreachable />;
  }

  // While loading, or redirecting an unauthenticated visitor, render nothing
  // to avoid flashing the admin chrome.
  if (admin === undefined || admin === null) {
    return <div className="min-h-screen bg-surface-beige" />;
  }

  return (
    <div className="min-h-screen bg-surface-beige text-ink">
      <AdminSidebar open={open} onClose={() => setOpen(false)} />

      {/* Mobile backdrop */}
      {open && (
        <div
          onClick={() => setOpen(false)}
          aria-hidden="true"
          className="fixed inset-0 z-30 bg-ink/40 backdrop-blur-[1px] lg:hidden"
        />
      )}

      <div className="lg:pl-64">
        {/* Topbar reads the URL query (useSearchParams) — needs a Suspense
            boundary so the admin pages can be statically prerendered. */}
        <Suspense fallback={<div className="h-16 border-b border-cream-3 bg-white" />}>
          <AdminTopbar onMenu={() => setOpen(true)} />
        </Suspense>
        {/* `overflow-x-clip` contains horizontal-scroll tab rows so they never
            leak a few px of page-wide scroll on mobile (clip keeps overflow-y
            visible, so sticky/dropdowns are unaffected). */}
        <main className="overflow-x-clip px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1400px]">{children}</div>
        </main>
      </div>
      <ConnectionBanner />
    </div>
  );
}
