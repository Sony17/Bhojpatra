/**
 * Storefront setup call — a vendor joining through Quick enroll can book a
 * date + time with the Bhojpatra team to set up their storefront together.
 * Pure and client-safe (the Join screen, setup hub and admin console import
 * it; the application route validates with {@link parseSetupCall}).
 */

/** Time slots a vendor can book with the Bhojpatra team (IST). */
export const SETUP_CALL_SLOTS = [
  "10:00 AM",
  "11:30 AM",
  "1:00 PM",
  "3:00 PM",
  "4:30 PM",
  "6:00 PM",
] as const;
export type SetupCallSlot = (typeof SETUP_CALL_SLOTS)[number];

/** A call the vendor booked with the Bhojpatra team to set up their
 *  storefront together (menu, prices, photos). */
export interface VendorSetupCall {
  /** YYYY-MM-DD, India's calendar day. */
  date: string;
  slot: SetupCallSlot;
  /** When the vendor booked it (ISO). */
  bookedAt: string;
}

/** Furthest ahead a setup call can be booked. */
export const SETUP_CALL_MAX_DAYS = 30;

/** India's calendar day `days` from `now`, as YYYY-MM-DD. */
export function istDayIso(now: Date, days = 0): string {
  const ist = new Date(now.getTime() + 330 * 60_000 + days * 86_400_000);
  return ist.toISOString().slice(0, 10);
}

/** Parse a booked setup call: absent/null → undefined (none booked), a
 *  valid { date, slot } from tomorrow up to {@link SETUP_CALL_MAX_DAYS} out
 *  → the call, anything else → an error. */
export function parseSetupCall(
  raw: unknown,
  now: Date,
): { ok: true; value: VendorSetupCall | undefined } | { ok: false; error: string } {
  if (raw === undefined || raw === null) return { ok: true, value: undefined };
  const r = raw as Record<string, unknown>;
  const date = typeof r.date === "string" ? r.date.trim() : "";
  const slot = typeof r.slot === "string" ? r.slot.trim() : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !(SETUP_CALL_SLOTS as readonly string[]).includes(slot)) {
    return { ok: false, error: "Pick a date and a time for your storefront setup call." };
  }
  if (date < istDayIso(now, 1) || date > istDayIso(now, SETUP_CALL_MAX_DAYS)) {
    return { ok: false, error: `Pick a setup call date from tomorrow up to ${SETUP_CALL_MAX_DAYS} days ahead.` };
  }
  return { ok: true, value: { date, slot: slot as SetupCallSlot, bookedAt: now.toISOString() } };
}

/** "Fri, 12 Dec · 11:30 AM" — how a booked call reads everywhere. */
export function formatSetupCall(call: { date: string; slot: string }): string {
  const d = new Date(`${call.date}T00:00:00Z`);
  const day = d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  return `${day} · ${call.slot}`;
}

