/**
 * Vendor application storage.
 *
 * When a signed-in vendor submits the onboarding wizard (`/vendor/register` →
 * POST /api/vendor/application) ONE application is upserted for their account
 * (keyed by `ownerUserId`; legacy rows by email) and persisted to Postgres via
 * the shared `createStore` helper. The admin "Vendor Approvals" console reads
 * these back and records its decision (Pending → Verified / Rejected, or
 * Rejected with `changesRequested`). A resubmission after a rejection moves the
 * same record back to Pending. The uploaded KYC files live in the separate
 * `kyc` store and are referenced here by id.
 */
import { createStore } from "@/lib/store";
import type { VendorPayoutAccount } from "@/lib/payoutAccount";
import type {
  VendorApplication,
  VendorApplicationEvent,
  VendorDocKind,
  VendorTier,
  VerificationStatus,
} from "@/lib/admin/types";
import type {
  CutleryTierOption,
  SingleStallConfig,
  VendorBadgesState,
  VendorBainaBox,
  VendorBainaDetails,
  VendorCustomOffering,
  VendorDietaryOffering,
  VendorEssentialService,
} from "@/lib/vendorMenus";

export interface VendorPackageInput {
  name: string;
  dishes: string;
  price: string;
}

export interface VendorApplicationDoc {
  kind: VendorDocKind;
  number: string;
  status: VerificationStatus;
  /** Id of the uploaded file in the KYC store (`/api/vendors/kyc/<id>`). */
  docId?: string;
}

/** The full record as persisted on disk. The admin console sees the projection
 *  returned by {@link toAdminApplication}. */
export interface VendorApplicationRecord {
  id: string;
  /** The vendor account that submitted it. Absent on legacy public-form rows,
   *  which are matched by `email` instead. */
  ownerUserId?: string;
  business: string;
  owner: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  cuisines: string[];
  speciality: string;
  /** Price-derived baseline (what their package prices qualify for). Immutable. */
  requestedTiers: VendorTier[];
  /** Admin's explicit tier decision during review. Overrides the baseline and
   *  drives the vendor's public badges once set. */
  assignedTiers?: VendorTier[];
  /** Bhojpatra commission % the admin set (at approval or later). Absent →
   *  the platform default (`@/lib/vendorCommission`). Admin-owned: carried
   *  over on resubmission, never shown to customers. */
  commissionPercent?: number;
  gstNumber: string;
  /** Business PAN (wizard submissions since PAN was added). The Aadhaar
   *  number lives only on its `documents` entry. */
  panNumber?: string;
  fssaiNumber: string;
  /** Where payouts go (bank + optional UPI). Admin-only; its "Bank Account"
   *  document carries the review status. Absent on pre-payout applications. */
  payoutAccount?: VendorPayoutAccount;
  /** Uploaded UPI QR code image (KYC store id), when the vendor gave one. */
  upiQrDocId?: string;
  /** Vendor-declared Google rating (0–5) + review count imported at
   *  registration. Carried onto the live vendor record (prefilled into the
   *  dashboard menu editor) so it surfaces as a "Google" badge on the card. */
  googleRating?: number;
  googleReviews?: number;
  documents: VendorApplicationDoc[];
  packages: VendorPackageInput[];
  minGuests: string;
  maxGuests: string;
  /** Max events the caterer can cater in a single day. */
  maxEventsPerDay: string;
  serviceCities: string[];
  counters: string[];
  /** Catering categories the vendor serves (`cateringCategories` ids) — the
   *  same offering types customers browse on the frontend. Absent on
   *  applications submitted before the field existed. */
  cateringCategories?: string[];
  /** Baina Box menu declared at registration (baina-box category) — prefills
   *  the dashboard menu builder. */
  bainaBoxes?: VendorBainaBox[];
  /** Essential Service offer declared at registration (essential category). */
  essentialService?: VendorEssentialService;

  /* ── V2 Extensions ── */
  dietaryOffering?: VendorDietaryOffering;
  minPax?: number;
  leadHours?: number;
  bestFor?: string[];
  packageName?: string;
  goldSpecialization?: string;
  cutleryTier?: CutleryTierOption;
  customOfferings?: VendorCustomOffering[];
  stallConfig?: SingleStallConfig;
  bainaDetails?: VendorBainaDetails;
  badges?: VendorBadgesState;
  cateringComponents?: import("@/lib/vendorMenus").CateringComponentsSelection;

  /* ── Fast track (/vendor/fast-track, no-login form) ── */
  /** "fast-track": sent from the public no-login form; ownerless until the
   *  vendor signs up at /vendor/register with the same email. */
  source?: "fast-track";
  /** Storefront setup call booked on the form (date YYYY-MM-DD + IST slot). */
  setupCall?: { date: string; slot: string; bookedAt: string };
  /** Logo, cover photo, menu / venue / gift-box files — admin-only. */
  attachments?: import("@/lib/vendorFastTrackFiles").FastTrackAttachment[];
  /** Extra answers only the fast-track form asks for. */
  fastTrack?: FastTrackDetails;

  status: VerificationStatus;
  /** Set with status "Rejected" when the admin asked for fixes (the vendor can
   *  edit and resubmit) rather than turning the vendor down. */
  changesRequested?: boolean;
  /** The admin's note to the vendor on the last reject / changes request. */
  reviewReason?: string;
  /** Display date (YYYY-MM-DD) shown in the approvals table. */
  submitted: string;
  submittedAt: string;
  reviewedAt?: string;
  /** Email of the admin who made the last decision. */
  reviewedBy?: string;
  /** Audit trail, newest last (capped at {@link MAX_HISTORY}). */
  history?: VendorApplicationEvent[];
}

/** Answers only the public fast-track form asks for. */
export interface FastTrackDetails {
  locality: string;
  /** ₹, per plate / box / event / guest (see `priceUnit`). */
  startingPrice: number;
  priceUnit: string;
  offersVenue?: boolean;
  socialLink?: string;
  heardFrom?: string;
  /** Services typed in under "Something else?". */
  otherOfferings?: string[];
  /** Free-text "anything else" from the vendor. */
  notes?: string;
  /** When they agreed to be contacted on WhatsApp / phone (ISO). */
  consentAt: string;
}

export const MAX_HISTORY = 30;

/** Append an audit event, keeping only the most recent {@link MAX_HISTORY}. */
export function withHistory(
  r: VendorApplicationRecord,
  event: VendorApplicationEvent,
): VendorApplicationEvent[] {
  return [...(r.history ?? []), event].slice(-MAX_HISTORY);
}
const store = createStore<VendorApplicationRecord>({
  table: "vendor_applications",
  idField: "id",
});

export function readVendorApplications(): Promise<VendorApplicationRecord[]> {
  return store.list();
}

/** One application by id (single-row read). */
export function getVendorApplication(
  id: string,
): Promise<VendorApplicationRecord | null> {
  return store.get(id);
}

/** Insert or replace ONE application — never rewrite the whole table (a
 *  read-all/write-all round trip loses concurrent reviews). */
export function saveVendorApplication(
  record: VendorApplicationRecord,
): Promise<void> {
  return store.upsert(record);
}

/** The application belonging to a vendor account: matched by `ownerUserId`,
 *  falling back to the login email for legacy rows that predate the field
 *  (only when that row isn't bound to a different account). */
export function applicationForOwner(
  apps: VendorApplicationRecord[],
  owner: { id: string; email: string },
): VendorApplicationRecord | null {
  const byOwner = apps.find((a) => a.ownerUserId === owner.id);
  if (byOwner) return byOwner;
  const email = owner.email.trim().toLowerCase();
  return (
    apps.find(
      (a) => !a.ownerUserId && a.email.trim().toLowerCase() === email,
    ) ?? null
  );
}

/** Store-backed {@link applicationForOwner}. */
export async function findApplicationForOwner(owner: {
  id: string;
  email: string;
}): Promise<VendorApplicationRecord | null> {
  // Filtered in Postgres (by account, then the legacy email match) instead of
  // reading every application on each vendor save.
  const mine = await store.listWhere("ownerUserId", owner.id);
  if (mine.length) return applicationForOwner(mine, owner);
  const byEmail = owner.email.trim()
    ? await store.listWhere("email", owner.email, { caseInsensitive: true })
    : [];
  return applicationForOwner(byEmail, owner);
}

// Callers mutate the array in place then write it back; upsertMany replays
// those adds/edits (these records are never deleted, so this stays faithful).
export function writeVendorApplications(
  records: VendorApplicationRecord[],
): Promise<void> {
  return store.upsertMany(records);
}

/** Hard-delete an application (admin archive). The referenced KYC files stay in
 *  their own store. */
export function removeVendorApplication(id: string): Promise<void> {
  return store.remove(id);
}

/** Project a stored record onto the admin `VendorApplication` shape consumed by
 *  the approvals console (drops the menu / coverage fields it doesn't show). */
export function toAdminApplication(
  r: VendorApplicationRecord,
): VendorApplication {
  return {
    id: r.id,
    business: r.business,
    owner: r.owner,
    city: r.city,
    speciality: r.speciality,
    requestedTiers: r.requestedTiers,
    assignedTiers: r.assignedTiers,
    ...(r.commissionPercent != null ? { commissionPercent: r.commissionPercent } : {}),
    ...(r.cateringCategories ? { cateringCategories: r.cateringCategories } : {}),
    submitted: r.submitted,
    status: r.status,
    email: r.email,
    phone: r.phone,
    documents: r.documents.map((d) => ({
      kind: d.kind,
      number: d.number,
      status: d.status,
      ...(d.docId ? { fileUrl: `/api/vendors/kyc/${d.docId}` } : {}),
    })),
    ...(r.payoutAccount ? { payoutAccount: r.payoutAccount } : {}),
    ...(r.changesRequested ? { changesRequested: true } : {}),
    ...(r.reviewReason ? { reviewReason: r.reviewReason } : {}),
    ...(r.reviewedBy ? { reviewedBy: r.reviewedBy } : {}),
    ...(r.reviewedAt ? { reviewedAt: r.reviewedAt } : {}),
    ...(r.history?.length ? { history: r.history } : {}),
    ...(r.source ? { source: r.source, hasAccount: Boolean(r.ownerUserId) } : {}),
    ...(r.setupCall ? { setupCall: r.setupCall } : {}),
    ...(r.attachments?.length ? { attachments: r.attachments } : {}),
    ...(r.fastTrack ? { fastTrack: r.fastTrack } : {}),
    ...(r.source === "fast-track" && r.fssaiNumber ? { fssaiNumber: r.fssaiNumber } : {}),
    ...(r.source === "fast-track" && r.maxGuests ? { maxGuests: r.maxGuests } : {}),
  };
}
