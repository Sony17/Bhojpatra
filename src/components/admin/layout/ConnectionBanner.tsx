"use client";

import { useOnlineStatus } from "@/components/admin/shared/useOnlineStatus";

/**
 * Floating notice while the browser is offline, so empty tables and failed saves
 * have an obvious cause. Disappears by itself on reconnect.
 */
export default function ConnectionBanner() {
  const online = useOnlineStatus();
  if (online) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-4 z-[60] mx-auto max-w-xl rounded-2xl bg-ink px-4 py-3 text-center text-sm font-medium text-white shadow-lg"
    >
      You&apos;re offline. Changes can&apos;t be saved until you reconnect — what
      you see may be out of date.
    </div>
  );
}
