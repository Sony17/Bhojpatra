"use client";

import { Button } from "@/components/ui";
import { useOnlineStatus } from "./useOnlineStatus";

/**
 * Shown when a console couldn't load its data, so an empty table or a ₹0 total
 * is never mistaken for real figures.
 */
export default function LoadErrorNotice({
  what = "this data",
  onRetry,
}: {
  /** What failed to load, e.g. "bookings". */
  what?: string;
  onRetry: () => void;
}) {
  const online = useOnlineStatus();
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-maroon/30 bg-cream-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-sm text-maroon">
        <span className="font-semibold">Couldn&apos;t load {what}.</span>{" "}
        {online
          ? "The figures below may be incomplete."
          : "You're offline. Reconnect, then retry."}
      </p>
      <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}
