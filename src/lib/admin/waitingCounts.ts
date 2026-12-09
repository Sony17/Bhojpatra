"use client";

/**
 * Sidebar "waiting" badges for Inbox and Approvals. One shared poller for the
 * whole admin shell: refreshed on page change, every 2 minutes while the tab
 * is visible, and when the window regains focus. The endpoint returns only
 * numbers (counted in the database), so polling stays cheap.
 *
 * Leads and enquiries have no "done" state, so their badge means "new since
 * you last opened that tab" — remembered per browser.
 */

import { useEffect, useState } from "react";

export interface WaitingCounts {
  vendorApplications: number;
  vendorReReviews: number;
  /** Absent from an older server response. */
  fastTrack?: number;
  venues: number;
  menus: number;
  supportOpen: number;
  newLeads: number;
  newEnquiries: number;
}

export type SeenKind = "leads" | "enquiries";
const SEEN_KEY: Record<SeenKind, string> = {
  leads: "bhojpatra-admin-seen-leads",
  enquiries: "bhojpatra-admin-seen-enquiries",
};
const POLL_MS = 2 * 60 * 1000;

let counts: WaitingCounts | null = null;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** When this browser last opened a list. First run starts "now", so the
 *  badge shows what arrives from here on rather than the whole history. */
function seenSince(kind: SeenKind): string {
  try {
    const stored = localStorage.getItem(SEEN_KEY[kind]);
    if (stored) return stored;
    const now = new Date().toISOString();
    localStorage.setItem(SEEN_KEY[kind], now);
    return now;
  } catch {
    return new Date().toISOString();
  }
}

export function refreshWaitingCounts(): Promise<void> {
  if (inflight) return inflight;
  const qs = new URLSearchParams({
    leadsSince: seenSince("leads"),
    enquiriesSince: seenSince("enquiries"),
  });
  inflight = fetch(`/api/admin/waiting-counts?${qs}`, { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((d: WaitingCounts | null) => {
      // Keep the last good numbers if a refresh fails (e.g. offline).
      if (d && typeof d.menus === "number") {
        counts = d;
        emit();
      }
    })
    .catch(() => {})
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Mark a list as seen (its tab was opened) and clear its "new" count. */
export function markSeen(kind: SeenKind): void {
  try {
    localStorage.setItem(SEEN_KEY[kind], new Date().toISOString());
  } catch {
    /* private mode — the badge just won't persist */
  }
  if (counts) {
    counts = { ...counts, [kind === "leads" ? "newLeads" : "newEnquiries"]: 0 };
    emit();
  }
}

/** Badge totals per sidebar item, plus the per-tab breakdown. */
export function summarize(c: WaitingCounts | null) {
  if (!c) return null;
  return {
    inbox: c.supportOpen + c.newLeads + c.newEnquiries,
    approvals: c.vendorApplications + c.vendorReReviews + (c.fastTrack ?? 0) + c.venues + c.menus,
    tabs: {
      leads: c.newLeads,
      enquiries: c.newEnquiries,
      support: c.supportOpen,
      vendors: c.vendorApplications + c.vendorReReviews,
      fasttrack: c.fastTrack ?? 0,
      venues: c.venues,
      menus: c.menus,
    } as Record<string, number>,
  };
}

/** Subscribe to the shared counts. `poll` starts the timer (sidebar only). */
export function useWaitingCounts({ poll = false }: { poll?: boolean } = {}) {
  const [, force] = useState(0);
  useEffect(() => {
    const rerender = () => force((n) => n + 1);
    listeners.add(rerender);
    if (!poll) return () => void listeners.delete(rerender);

    void refreshWaitingCounts();
    const tick = () => {
      if (document.visibilityState === "visible") void refreshWaitingCounts();
    };
    const timer = window.setInterval(tick, POLL_MS);
    window.addEventListener("focus", tick);
    return () => {
      listeners.delete(rerender);
      window.clearInterval(timer);
      window.removeEventListener("focus", tick);
    };
  }, [poll]);
  return summarize(counts);
}
