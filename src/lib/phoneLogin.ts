/**
 * Which account a verified mobile number signs into. Pure — unit-tested.
 *
 * Admins never sign in by OTP (password only), deleted accounts are skipped,
 * and a number saved on more than one account is refused rather than guessed.
 */
import type { UserRecord } from "@/lib/users";
import { normalizePhone, PHONE_RE } from "@/lib/validate";

/** "+919876543210" / "098765 43210" → "9876543210", or "" if not an Indian mobile. */
export function indianMobile10(raw: string | undefined): string {
  const n = normalizePhone((raw ?? "").trim());
  return PHONE_RE.test(n) ? n : "";
}

export type PhoneMatch =
  | { kind: "one"; user: UserRecord }
  | { kind: "none" }
  | { kind: "many" };

export function matchAccountByPhone(
  users: UserRecord[],
  verifiedPhone: string,
): PhoneMatch {
  const target = indianMobile10(verifiedPhone);
  if (!target) return { kind: "none" };
  const hits = users.filter(
    (u) => u.role !== "admin" && !u.deletedAt && indianMobile10(u.phone) === target,
  );
  if (hits.length === 1) return { kind: "one", user: hits[0] };
  return hits.length ? { kind: "many" } : { kind: "none" };
}
