/**
 * Bhojpatra platform commission on vendor bookings.
 *
 * Until 2026-12-08 there was none — a settlement paid the vendor the whole
 * booking. Now every booking of every service (Feast, Single Stall, Baina,
 * live counters, Essentials) carries a commission Bhojpatra keeps:
 *
 *  • the admin sets ONE platform default (5% unless changed), stored as the
 *    `vendorCommission` settings singleton `{ defaultPercent }`;
 *  • each vendor can be given their own % at approval (or later on the admin
 *    vendor page) — stored on their application as `commissionPercent`;
 *  • a vendor without their own % pays the platform default.
 *
 * Commission is taken on the same base the settlement already pays out (the
 * money collected on the booking, net of refunds) and rounded to whole rupees.
 * The settled snapshot records the % and ₹ so a later rate change never
 * rewrites a past payout (see `@/lib/settlements`).
 *
 * Framework-free so it runs on the client (approval modal, settlements
 * console, vendor dashboard) and the server (settings + PATCH validation).
 */

export const DEFAULT_COMMISSION_PERCENT = 5;
export const MIN_COMMISSION_PERCENT = 0;
export const MAX_COMMISSION_PERCENT = 50;

/** Settings-singleton key the platform default persists under (`settings`). */
export const VENDOR_COMMISSION_SETTINGS_KEY = "vendorCommission";

export interface VendorCommissionSettings {
  /** Platform default commission, % of each booking (0–50, ≤ 2 decimals). */
  defaultPercent: number;
}

export const DEFAULT_VENDOR_COMMISSION_SETTINGS: VendorCommissionSettings = {
  defaultPercent: DEFAULT_COMMISSION_PERCENT,
};

/** Round to 2 decimals without float noise (7.125 → 7.13 isn't reachable:
 *  validation refuses a 3rd decimal; this only cleans 0.1+0.2-style drift). */
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Validate a raw commission % (number or numeric string). Returns an error
 *  message, or null when it's usable. */
export function commissionPercentError(raw: unknown): string | null {
  if (raw === "" || raw == null || (typeof raw !== "number" && typeof raw !== "string")) {
    return "Enter a commission percentage.";
  }
  const text = String(raw).trim();
  if (!/^\d+(\.\d+)?$/.test(text)) {
    return `Enter a percentage between ${MIN_COMMISSION_PERCENT} and ${MAX_COMMISSION_PERCENT}.`;
  }
  const n = Number(text);
  if (!Number.isFinite(n) || n < MIN_COMMISSION_PERCENT || n > MAX_COMMISSION_PERCENT) {
    return `Enter a percentage between ${MIN_COMMISSION_PERCENT} and ${MAX_COMMISSION_PERCENT}.`;
  }
  if (/\.\d{3,}$/.test(text)) return "Use at most 2 decimal places.";
  return null;
}

/** A valid commission % as a number, or null when the input isn't one. */
export function parseCommissionPercent(raw: unknown): number | null {
  if (commissionPercentError(raw)) return null;
  return round2(Number(String(raw).trim()));
}

/** Merge a stored/partial settings blob onto the default (5%). An unusable
 *  stored value falls back to the default rather than to 0. */
export function normalizeCommissionSettings(raw: unknown): VendorCommissionSettings {
  const src = (raw ?? {}) as Partial<Record<keyof VendorCommissionSettings, unknown>>;
  const pct = parseCommissionPercent(src.defaultPercent);
  return { defaultPercent: pct ?? DEFAULT_COMMISSION_PERCENT };
}

/** The vendor's own % when set (and valid), else the platform default. */
export function resolveCommissionPercent(
  vendorPercent: number | null | undefined,
  defaultPercent: number,
): number {
  const own = vendorPercent == null ? null : parseCommissionPercent(vendorPercent);
  if (own != null) return own;
  return parseCommissionPercent(defaultPercent) ?? DEFAULT_COMMISSION_PERCENT;
}

/** Commission on one booking, in whole rupees — never more than the amount
 *  and never negative. 5% of ₹29,900 → ₹1,495. */
export function commissionFor(amount: number, percent: number): number {
  const total = Math.max(0, Math.round(Number(amount) || 0));
  const pct = Math.max(0, Number(percent) || 0);
  return Math.min(total, Math.max(0, Math.round((total * pct) / 100)));
}

/**
 * One booking's money split: what the customer paid in (net of refunds) =
 * commission + advance already released + what the settlement still pays.
 * The payout never goes below 0 (an advance larger than the vendor's share is
 * money to recover, not a negative transfer).
 */
export function vendorPayoutFor(
  amount: number,
  percent: number,
  advancePaid: number,
): { commission: number; payout: number } {
  const total = Math.max(0, Math.round(Number(amount) || 0));
  const commission = commissionFor(total, percent);
  const advance = Math.max(0, Number(advancePaid) || 0);
  return { commission, payout: Math.max(0, total - commission - advance) };
}

/** The most an advance may be on a booking: its value minus our commission. */
export function maxAdvanceFor(amount: number, percent: number): number {
  const total = Math.max(0, Math.round(Number(amount) || 0));
  return total - commissionFor(total, percent);
}

/** "5%", "7.5%", "12.25%" — no trailing zeros. */
export function formatCommissionPercent(percent: number): string {
  return `${round2(Number(percent) || 0)}%`;
}

/** Admin label: "7.5%" for a vendor's own rate, "5% (platform default)" otherwise. */
export function describeVendorCommission(
  vendorPercent: number | null | undefined,
  defaultPercent: number,
): string {
  const pct = resolveCommissionPercent(vendorPercent, defaultPercent);
  const own = vendorPercent != null && parseCommissionPercent(vendorPercent) != null;
  return own ? formatCommissionPercent(pct) : `${formatCommissionPercent(pct)} (platform default)`;
}
