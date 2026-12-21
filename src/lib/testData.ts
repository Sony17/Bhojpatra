/**
 * Prod / Test data views — which rows count as test data. Pure (no DB), so the
 * rules are unit-tested; the server side (src/lib/testDataServer.ts) feeds it
 * the identity fields and the admin's lists.
 *
 * Nothing is deleted or hidden for good. Every browser picks a view with the
 * Prod | Test switch in the admin header (cookie `bp_view`):
 *  - Prod (default, and always for ordinary visitors): only real data.
 *  - Test: only test data — admin lists and the public site — for testing.
 *
 * A row is test data when it belongs to a test ACCOUNT, i.e. an email that
 *  - is on a reserved/test domain (`*.test`, `example.com`, …), or
 *  - starts with `qa+` / `qa.` / `e2e+`, or
 *  - is on the admin's "Also test" list,
 * and is NOT on the admin's "Always real" list. Admin accounts are never test.
 * Linked rows follow their owner: a test user's bookings, vendor listing,
 * application, referral codes, venues; a test booking's payments, refunds and
 * reviews.
 */

/** Cookie holding this browser's data view. */
export const DATA_VIEW_COOKIE = "bp_view";
export type DataView = "prod" | "test";
export function parseDataView(value: unknown): DataView {
  return value === "test" ? "test" : "prod";
}

/** Saved in the `settings` row `test-data`. */
export interface TestDataSettings {
  /** Extra emails to treat as test (e.g. team accounts used for trials). */
  extraEmails: string[];
  /** Emails that are always real even if they match a test rule. */
  keepEmails: string[];
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_TEST_DATA_SETTINGS: TestDataSettings = {
  extraEmails: [],
  keepEmails: [],
};

/** Domains reserved for testing/documentation (RFC 2606/6761) plus the ones
 *  our own test runs use. A domain matches itself and any subdomain. */
const TEST_DOMAINS = [
  "bhojpatra-e2e.test",
  "bhojpatra-demo.test",
  "example.com",
  "example.net",
  "example.org",
  "test.com",
] as const;
/** Reserved top-level domains: nobody real has an address there. */
const TEST_TLDS = [".test", ".example", ".invalid", ".localhost", ".local"] as const;
/** Local-part prefixes our QA and e2e runs use. */
const TEST_PREFIXES = ["qa+", "qa.", "e2e+"] as const;

export function normEmail(email: unknown): string {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

/** True when the email itself looks like a test address. */
export function isTestEmailPattern(email: unknown): boolean {
  const e = normEmail(email);
  const at = e.lastIndexOf("@");
  if (at <= 0) return false;
  const local = e.slice(0, at);
  const domain = e.slice(at + 1);
  if (TEST_PREFIXES.some((p) => local.startsWith(p))) return true;
  if (TEST_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`))) return true;
  return TEST_TLDS.some((t) => domain.endsWith(t));
}

/** Clean a pasted email list: one per line/comma, lowercased, de-duplicated. */
export function parseEmailList(input: unknown): string[] {
  const raw = Array.isArray(input) ? input.join("\n") : typeof input === "string" ? input : "";
  const out = new Set<string>();
  for (const part of raw.split(/[\s,;]+/)) {
    const e = normEmail(part);
    if (e.includes("@") && e.length <= 254) out.add(e);
  }
  return [...out].slice(0, 500);
}

export interface TestDataInputs {
  users: { id: string; email: string; role: string; codes: string[] }[];
  partners: { code: string; email: string }[];
  vendors: { id: string; ownerUserId: string; ownerEmail: string }[];
  venues: { id: string; ownerCode: string }[];
  bookings: { id: string; userId: string; email: string }[];
}

/** What the index matched, for the admin tab's summary. */
export interface TestDataCounts {
  accounts: number;
  vendors: number;
  venues: number;
  partners: number;
  bookings: number;
}

export interface TestAccount {
  id: string;
  email: string;
  role: string;
}

export interface TestIndex {
  /** Is this email a test email (pattern or "Also hide"), not kept, not admin? */
  email(email: unknown): boolean;
  userId(id: unknown): boolean;
  /** Contact-style rows (leads, enquiries, feedback, tickets, refunds…). */
  contact(row: { userId?: unknown; email?: unknown }): boolean;
  bookingId(id: unknown): boolean;
  booking(row: { id?: unknown; userId?: unknown; email?: unknown }): boolean;
  vendorId(id: unknown): boolean;
  vendor(row: { id?: unknown; ownerUserId?: unknown; ownerEmail?: unknown }): boolean;
  application(row: { ownerUserId?: unknown; email?: unknown }): boolean;
  partnerCode(code: unknown): boolean;
  venueId(id: unknown): boolean;
  venue(row: { id?: unknown; ownerCode?: unknown }): boolean;
  counts: TestDataCounts;
  accounts: TestAccount[];
}

const str = (v: unknown) => (typeof v === "string" ? v : "");
const upper = (v: unknown) => str(v).trim().toUpperCase();

export function buildTestIndex(
  inputs: TestDataInputs,
  settings: Pick<TestDataSettings, "extraEmails" | "keepEmails">,
): TestIndex {
  const keep = new Set(settings.keepEmails.map(normEmail));
  const extra = new Set(settings.extraEmails.map(normEmail));
  // Admin logins are never hidden, whatever their address looks like.
  const adminEmails = new Set(
    inputs.users.filter((u) => u.role === "admin").map((u) => normEmail(u.email)),
  );
  const adminIds = new Set(inputs.users.filter((u) => u.role === "admin").map((u) => u.id));

  const isTestEmail = (email: unknown): boolean => {
    const e = normEmail(email);
    if (!e || keep.has(e) || adminEmails.has(e)) return false;
    return extra.has(e) || isTestEmailPattern(e);
  };

  const userIds = new Set<string>();
  const codes = new Set<string>();
  const accounts: TestAccount[] = [];
  for (const u of inputs.users) {
    if (adminIds.has(u.id) || !isTestEmail(u.email)) continue;
    userIds.add(u.id);
    accounts.push({ id: u.id, email: normEmail(u.email), role: u.role });
    for (const c of u.codes) if (c) codes.add(upper(c));
  }
  // Keep list wins over a test-looking referral code too: a kept user's own
  // codes stay visible even if another (test) row shares them.
  const keptCodes = new Set<string>();
  for (const u of inputs.users) {
    if (keep.has(normEmail(u.email)) || adminIds.has(u.id)) {
      for (const c of u.codes) keptCodes.add(upper(c));
    }
  }
  for (const p of inputs.partners) {
    if (isTestEmail(p.email)) codes.add(upper(p.code));
  }
  for (const c of keptCodes) codes.delete(c);

  const isTestUserId = (id: unknown) => {
    const s = str(id).trim();
    return s !== "" && userIds.has(s);
  };
  const isOwnedByTest = (userId: unknown, email: unknown) =>
    isTestUserId(userId) || isTestEmail(email);

  const vendorIds = new Set<string>();
  for (const v of inputs.vendors) {
    // Seed catalogue vendors have no owner and are never test data — hiding
    // them is a separate launch switch (seedStallsHidden).
    if (isOwnedByTest(v.ownerUserId, v.ownerEmail)) vendorIds.add(v.id);
  }
  const venueIds = new Set<string>();
  for (const v of inputs.venues) {
    if (v.ownerCode && codes.has(upper(v.ownerCode))) venueIds.add(v.id);
  }
  const bookingIds = new Set<string>();
  for (const b of inputs.bookings) {
    if (isOwnedByTest(b.userId, b.email)) bookingIds.add(b.id);
  }

  return {
    email: isTestEmail,
    userId: isTestUserId,
    contact: (row) => isOwnedByTest(row.userId, row.email),
    bookingId: (id) => bookingIds.has(str(id)),
    booking: (row) => bookingIds.has(str(row.id)) || isOwnedByTest(row.userId, row.email),
    vendorId: (id) => vendorIds.has(str(id)),
    vendor: (row) =>
      vendorIds.has(str(row.id)) || isOwnedByTest(row.ownerUserId, row.ownerEmail),
    application: (row) => isOwnedByTest(row.ownerUserId, row.email),
    partnerCode: (code) => codes.has(upper(code)),
    venueId: (id) => venueIds.has(str(id)),
    venue: (row) =>
      venueIds.has(str(row.id)) || (str(row.ownerCode) !== "" && codes.has(upper(row.ownerCode))),
    counts: {
      accounts: userIds.size,
      vendors: vendorIds.size,
      venues: venueIds.size,
      partners: codes.size,
      bookings: bookingIds.size,
    },
    accounts,
  };
}
