/* ─── Single Stall draft ──────────────────────────────────────────────────
 * The half-built Single Stall order, held in session storage so a guest can
 * leave the wizard — to browse the Brands page for their stall, to sign in —
 * and come back to everything they'd already filled in.
 *
 * It lives here rather than inside the wizard because the tiered wizard writes
 * to it too: when a guest switches plans mid-flow it seeds the event brief so
 * the Single Stall path never re-asks for what it already knows.
 *
 * Deliberately NOT shared with the tiered wizard's own draft — a Single Stall
 * order and a tiered feast are different shapes and must never rehydrate into
 * each other.
 */

/** category id → chosen dish ids. Dish ids are vendor-scoped (`${vendorId}-${i}`)
 *  and only unique *within* a course, so picks stay keyed by course. */
export type StallItemMap = Record<string, string[]>;

export type StallDraft = {
  step: number;
  stallId: string;
  activeCat: number;
  categoryItems: StallItemMap;
  occasionId: string;
  customOccasion: string;
  guests: number;
  eventDate: string;
  mealTime: string;
  eventTime: string;
  foodPreference: string;
  /** Craft-my-plate — the non-veg count dialled in for a "Both" event. The
   *  split itself is derived from this plus `foodPreference` (`resolveNonVeg`),
   *  so a legacy draft without the key simply resumes with no mix set. */
  nonVegMix: number | null;
  venue: string;
  venueFee: number;
  selectedAddOns: string[];
  addOnVendor: Record<string, string>;
  serviceId: string;
  /** The stall type the guest came in through (Chaat Station…) — narrows the
   *  stall's menu to that one stall. Empty = the stall's whole spread. */
  counter?: string;
  /** Set when the guest leaves checkout's payment stage to create an account
   *  ("Create an account" on the login gate): the sign-up page's "Continue
   *  your booking" then reopens straight on payment, not the cart. One-shot —
   *  the wizard's next save drops it. */
  checkoutStage?: "pay";
  /** Draft format version (`STALL_DRAFT_VERSION`), stamped on every write.
   *  Absent = written before versioning — see `migrateStallDraft`. */
  version?: number;
};

/** Bumped when a saved draft's meaning changes. v3: `serviceId` holds only a
 *  service the guest actually chose (the wizard used to pre-select and
 *  auto-save "essential"). */
export const STALL_DRAFT_VERSION = 3;

/** The service the pre-v3 wizard pre-selected and saved on its own. */
const LEGACY_AUTO_SERVICE_ID = "essential";

/** Bring a stored draft up to the current version. A pre-v3 draft's
 *  `serviceId: "essential"` is indistinguishable from the old automatic
 *  default, so it is dropped ("no service" — the guest picks again); any other
 *  saved service could only have been an explicit choice and is kept. */
export function migrateStallDraft(raw: unknown): Partial<StallDraft> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = { ...(raw as Partial<StallDraft>) };
  const version = typeof d.version === "number" ? d.version : 0;
  if (version < STALL_DRAFT_VERSION && d.serviceId === LEGACY_AUTO_SERVICE_ID) {
    d.serviceId = "";
  }
  d.version = STALL_DRAFT_VERSION;
  return d;
}

/** v2 drops the v1 drafts, whose `step` numbers belong to the retired 4-step
 *  flow (which opened on a stall picker the Brands page now replaces). */
const DRAFT_KEY = "bhojpatra:booking:stall:draft:v2";

export function readStallDraft(): Partial<StallDraft> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    return raw ? migrateStallDraft(JSON.parse(raw)) : null;
  } catch {
    return null; // storage disabled / corrupt JSON — fall back to a fresh start
  }
}

/** Fired on `window` whenever a booking draft is saved or cleared, so the
 *  header cart (lib/cart) re-reads it without waiting for a navigation —
 *  otherwise a just-placed order kept showing "1" in the cart. */
export const BOOKING_DRAFT_CHANGED_EVENT = "bhojpatra:booking-draft-changed";

function announceDraftChange(): void {
  try {
    window.dispatchEvent(new Event(BOOKING_DRAFT_CHANGED_EVENT));
  } catch {
    /* no window events (tests) — the cart re-reads on navigation anyway */
  }
}

export function writeStallDraft(draft: StallDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ ...draft, version: STALL_DRAFT_VERSION }),
    );
  } catch {
    /* storage full / disabled — persistence is best-effort */
  }
  announceDraftChange();
}

export function clearStallDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    /* ignore */
  }
  announceDraftChange();
}

/** Overwrite these draft fields — cleared ones included, unlike
 *  {@link seedStallDraftBrief}. Used by an editor of the brief itself (the
 *  Brands page event bar), where emptying a field is a real edit. */
export function patchStallDraft(patch: Partial<StallDraft>): void {
  writeStallDraft({ ...(readStallDraft() ?? {}), ...patch } as StallDraft);
}

/** The event brief a guest has already given — carried across when they leave
 *  the tiered flow for the Single Stall one. Merged into (never replacing) an
 *  existing draft, and only for the fields actually set, so a stall and menu
 *  picked earlier in the session survive. */
export function seedStallDraftBrief(brief: Partial<StallDraft>): void {
  if (typeof window === "undefined") return;
  const set = Object.fromEntries(
    Object.entries(brief).filter(
      ([, v]) => v !== undefined && v !== null && v !== "",
    ),
  );
  if (Object.keys(set).length === 0) return;
  writeStallDraft({ ...(readStallDraft() ?? {}), ...set } as StallDraft);
}

/** The /book/stall deep-link params the wizard applies once and then keeps in
 *  this draft (event brief, `?vendor=` hand-off, stall type, Book-button picks,
 *  `?pick=1`). `ref` is NOT here — the referral code isn't in the draft. */
export const CONSUMED_STALL_PARAMS = [
  "occasion",
  "occName",
  "date",
  "city",
  "loc",
  "venue",
  "guests",
  "vendor",
  "counter",
  "service",
  "addons",
  "pick",
] as const;

/** The query string left once the one-shot params are consumed. Left in the
 *  address bar they'd be re-applied on every return to the page — the
 *  sign-up page's "Continue your booking" (`?next=` is this URL), a reload —
 *  and `?vendor=` would re-run the brand hand-off over the saved order. */
export function stripConsumedStallParams(sp: URLSearchParams): string {
  const next = new URLSearchParams(sp);
  for (const k of CONSUMED_STALL_PARAMS) next.delete(k);
  return next.toString();
}
