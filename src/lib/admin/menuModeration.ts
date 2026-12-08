/**
 * Menu Moderation buckets — ONE rule shared by the KPI tiles, the status
 * filter and each row's status pill, so "N Pending Review" always matches
 * the rows the "Pending Review" filter lists.
 *
 * A record with `moderation: "Pending"` is only reviewable here once the
 * vendor's KYC application is Verified (the API refuses Approve before that,
 * and approving the application in Vendors & KYC publishes the content
 * itself). Counting not-yet-KYC'd drafts as "Pending Review" produced a KPI
 * nobody could act on in this list — they get their own "Awaiting KYC" bucket.
 *
 * Pure / client-safe; unit-tested in `adminVendorDisplay.test.ts`.
 */

export type ModerationBucket = "Pending Review" | "Awaiting KYC" | "Approved" | "Hidden";

export const MODERATION_BUCKETS: readonly ModerationBucket[] = [
  "Pending Review",
  "Awaiting KYC",
  "Approved",
  "Hidden",
];

export function moderationBucket(v: {
  moderation?: string | null;
  applicationStatus?: string | null;
}): ModerationBucket {
  if (v.moderation === "Approved") return "Approved";
  if (v.moderation === "Hidden") return "Hidden";
  // Pending or unset (the API defaults unset to Pending).
  return v.applicationStatus === "Verified" ? "Pending Review" : "Awaiting KYC";
}

export function moderationCounts(
  rows: readonly { moderation?: string | null; applicationStatus?: string | null }[],
): Record<ModerationBucket, number> & { total: number } {
  const out = { "Pending Review": 0, "Awaiting KYC": 0, Approved: 0, Hidden: 0, total: rows.length };
  for (const r of rows) out[moderationBucket(r)] += 1;
  return out;
}
