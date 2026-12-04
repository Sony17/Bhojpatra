"use client";

import BrandIcon from "@/components/BrandIcon";
import { Button } from "@/components/ui";
import { retryAdminSession } from "@/lib/adminAuth";
import { useOnlineStatus } from "@/components/admin/shared/useOnlineStatus";

/** Full-screen state when the admin session can't be checked (offline or a
 *  server error) — shown instead of bouncing the admin to the login page. */
export default function AdminUnreachable() {
  const online = useOnlineStatus();
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-beige px-4">
      <div className="w-full max-w-md rounded-2xl border border-cream-3 bg-white p-8 text-center">
        <BrandIcon className="mx-auto mb-5 h-14 w-14 bg-maroon" />
        <h1 className="text-xl font-semibold text-maroon">
          {online ? "Can't reach Bhojpatra right now" : "You're offline"}
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          {online
            ? "The server didn't answer. You're still signed in — we'll keep trying."
            : "Reconnect to the internet and the admin panel will load again. You're still signed in."}
        </p>
        <Button type="button" className="mt-6" onClick={retryAdminSession}>
          Try again
        </Button>
      </div>
    </div>
  );
}
