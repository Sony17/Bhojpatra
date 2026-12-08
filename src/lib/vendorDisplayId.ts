/**
 * The ONE way a vendor's id is shown to people (vendor portal, onboarding
 * success screen, admin approvals, admin vendor detail…).
 *
 * A vendor has exactly one identity: its catalog record id, minted once by
 * `newVendorId()` as `VEN-` + 8 hex chars (e.g. `VEN-1B7459F6`). That same id
 * is what `/book/stall?vendor=`, `/vendors/<id>` and every order carry, so the
 * displayed id always matches the one in a URL and a support agent can paste
 * either into a search.
 *
 * What it is NOT:
 *   • the KYC application id (`VND-XXXXXX`) — a separate record; show it only
 *     labelled "Application ID" via {@link applicationDisplayId};
 *   • a shortened / re-prefixed variant (`VEN-7459F6`, `VND-7459F6`) — those
 *     used to be derived ad hoc on different screens and never matched.
 *
 * Client-safe (no I/O).
 */

/** Canonical, human-facing vendor id. Empty string when there is none yet
 *  (e.g. the wizard before its first save) so callers can hide the row. */
export function vendorDisplayId(id: string | null | undefined): string {
  const raw = (id ?? "").trim();
  if (!raw) return "";
  // Minted ids are upper-case already; normalise a hand-typed / lower-cased
  // copy so the same vendor never reads two ways. Curated seed slugs (no
  // VEN- prefix) are shown verbatim — they are their own URL ids.
  return /^ven-/i.test(raw) ? raw.toUpperCase() : raw;
}

/** The KYC application's id, as admin support sees it — always shown under an
 *  "Application ID" label, never as the vendor id. */
export function applicationDisplayId(id: string | null | undefined): string {
  return (id ?? "").trim().toUpperCase();
}

/** True when two ids (as typed, displayed or carried in a URL) are the same
 *  vendor. */
export function sameVendorId(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = vendorDisplayId(a);
  return x !== "" && x === vendorDisplayId(b);
}
