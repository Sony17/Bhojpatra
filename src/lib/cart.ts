"use client";

import { useEffect, useState } from "react";
import { BOOKING_DRAFT_CHANGED_EVENT } from "@/lib/stallDraft";

/**
 * The header cart = the bookings the guest has started in this tab but not
 * yet placed. Each booking flow already snapshots itself to sessionStorage
 * (BookingWizard → feast draft, StallBookingWizard → lib/stallDraft) and
 * clears it once the order is confirmed, so the cart just reads those drafts
 * and sends the guest back to resume. Read-only: it never writes a draft.
 */
export type CartEntry = {
  id: "feast" | "stall";
  href: string;
  /** Dishes picked so far. */
  items: number;
  guests?: number;
  eventDate?: string;
};

const FEAST_KEY = "bhojpatra:booking:draft:v1";
const STALL_KEY = "bhojpatra:booking:stall:draft:v2";

type DraftShape = {
  step?: number;
  stallId?: string;
  packageId?: string;
  categoryItems?: Record<string, string[]>;
  guests?: number;
  eventDate?: string;
};

function readDraft(key: string): DraftShape | null {
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as DraftShape) : null;
  } catch {
    return null;
  }
}

const countItems = (m?: Record<string, string[]>) =>
  Object.values(m ?? {}).reduce((n, list) => n + (Array.isArray(list) ? list.length : 0), 0);

export function readCartEntries(): CartEntry[] {
  if (typeof window === "undefined") return [];
  const entries: CartEntry[] = [];

  const feast = readDraft(FEAST_KEY);
  if (feast) {
    const items = countItems(feast.categoryItems);
    // Only a booking with something actually chosen counts — opening /book
    // and leaving shouldn't put a phantom item in the cart.
    if (items > 0 || feast.packageId) {
      entries.push({ id: "feast", href: "/book", items, guests: feast.guests, eventDate: feast.eventDate });
    }
  }

  const stall = readDraft(STALL_KEY);
  if (stall?.stallId) {
    entries.push({
      id: "stall",
      href: "/book/stall",
      items: countItems(stall.categoryItems),
      guests: stall.guests,
      eventDate: stall.eventDate,
    });
  }

  return entries;
}

/** Re-reads on every navigation (`pathname`), when the tab regains focus, and
 *  whenever a booking flow saves or clears its draft on the current page (a
 *  placed order empties the cart at once, not on the next navigation). */
export function useCartEntries(pathname: string): CartEntry[] {
  const [entries, setEntries] = useState<CartEntry[]>([]);
  useEffect(() => {
    const refresh = () => setEntries(readCartEntries());
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener(BOOKING_DRAFT_CHANGED_EVENT, refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener(BOOKING_DRAFT_CHANGED_EVENT, refresh);
    };
  }, [pathname]);
  return entries;
}
