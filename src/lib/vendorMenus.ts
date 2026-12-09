/**
 * Live vendor profiles + menus — the store behind the customer-facing menu
 * builder and vendor catalog.
 *
 * Two kinds of record live here:
 *   • Platform seeds — the curated specialist vendors that used to be the
 *     hardcoded `menuCategories` fixtures in `data.ts`. Written once on first
 *     read so the marketplace never looks empty.
 *   • Live vendors — records owned by a signed-in vendor account
 *     (`ownerUserId` set), created and edited from the "My Menu" tab of the
 *     vendor dashboard. These surface to customers in the /book wizard and,
 *     once they publish at least one dish, in the /vendors catalog.
 *
 * The /book wizard consumes the assembled `MenuCategory[]` shape produced by
 * `assembleMenuCategories()`, which is byte-compatible with the old fixture:
 * item ids are minted as `${vendorId}-${index}` because the wizard relies on
 * that prefix to drop a de-selected vendor's items (multi-vendor tiers).
 */
import { cleanDietarySpecialities } from "@/lib/dietarySpecialities";
import { DEFAULT_VENDOR_IMAGE, isLinkedPhotoUrl, normalizeVendorImage } from "@/lib/photoLinks";
import { normalizeGuestTiers } from "@/lib/servicePricing";
import { cleanGooglePlaceUrl } from "@/lib/vendorListingRules";
export { cleanGooglePlaceUrl, impliedServiceCategories } from "@/lib/vendorListingRules";
import { cleanPayoutAccount, type VendorPayoutAccount } from "@/lib/payoutAccount";
import {
  PLATFORM_STALL_CATEGORIES,
  stallMenuId,
  stallTypeOfCategory,
} from "@/lib/stallTypes";
import { randomUUID } from "crypto";
import { createStore, readSingleton } from "@/lib/store";
import {
  applicationForOwner,
  readVendorApplications,
  type VendorApplicationRecord,
} from "@/lib/vendorApplications";
import { sellerDetailsFrom, type SellerDetails } from "@/lib/sellerDetails";
import {
  DEFAULT_VENDOR_GST_RATE,
  isVendorGstRate,
  type VendorGstRate,
} from "@/lib/bookingPricing";
import {
  TOP_VENDORS_KEY,
  pinRank,
  reconcileTopVendors,
  type TopVendors,
} from "@/lib/topVendorsData";
import {
  addOnMenu,
  cateringCategories,
  cateringCategoryIds,
  menuCategories,
  vendorListings,
  vendorOfferings,
  vendorOfferingIds,
  type AddOnMenuItem,
  type DietType,
  type MenuCategory,
  type StallTerms,
  type VendorListing,
} from "@/lib/data";
import {
  TIER_ORDER,
  parseTiers,
  sortTiers,
  type VendorTier,
} from "@/lib/admin/types";
import {
  dishOnTier,
  effectiveTiers,
  offersFeast,
  pruneDishTiers,
  pruneTierMap,
  tiersForPrice,
} from "@/lib/tiers";
import {
  dishReviewKey,
  type VendorContentReview,
} from "@/lib/contentReview";
import {
  MAX_COURSE_QUOTA,
  VENDOR_ITEM_LIMITS_KEY,
  mergeCourseQuotas,
  normalizeVendorItemLimits,
  type VendorCourseLimits,
  type VendorItemLimits,
} from "@/lib/vendorItemLimitsData";

export interface VendorMenuItem {
  name: string;
  diet: DietType;
  /** Same-origin dish photo URL (`/api/vendor/photo/<id>`), owned by the vendor. */
  photo?: string;
  /** Per-delicacy price (₹) a Single Stall vendor may set for this dish.
   *  Optional: when absent, the dish falls back to its course per-plate rate.
   *  Only surfaced in the Single Stall flow. */
  price?: number;
  /** Feast bands this dish is served on. Absent = every band the vendor sells
   *  (the default, so an untouched menu is unchanged); a subset lets a caterer
   *  keep a premium delicacy off the cheaper bands instead of only capping how
   *  many dishes those bands pick. Stored only while it's a real restriction —
   *  see `pruneDishTiers`. */
  tiers?: VendorTier[];
  /** Dish culinary description / preparation details. Optional. */
  desc?: string;
}

/** Content moderation for live vendors — a pre-approval model: new/edited menus
 *  land as "Pending" and stay OFF every customer surface (catalog, /book wizard,
 *  public detail page) until an admin marks them "Approved". A fresh save flips
 *  Approved back to Pending for re-review; "Hidden" is an admin takedown that
 *  stays Hidden until restored. Platform seeds are born Approved. */
export type ModerationStatus = "Pending" | "Approved" | "Hidden";

export {
  dishReviewKey,
  type ContentRejection,
  type VendorContentReview,
} from "@/lib/contentReview";

/** One course/category a vendor serves, with their per-plate uplift. */
export interface VendorMenuSection {
  /** One of the platform category ids (`menuCategories[].id`). */
  categoryId: string;
  /** Per-plate amount added on top of the package base (₹). */
  perPlate: number;
  items: VendorMenuItem[];
  /** Paused by the vendor: dishes stay saved but customers don't see them. */
  hidden?: boolean;
  /** How many dishes this vendor lets a guest pick from this course, per feast
   *  band — the vendor's own answer to the platform's `packageCategoryItems`.
   *  A tier that's absent falls back to the platform number; `0` means the
   *  vendor doesn't serve this course on that band at all, so the /book wizard
   *  leaves them out of its roster there. Lets a caterer say "Silver gets 2
   *  starters, Platinum gets 6" and drop a segment from the cheaper bands. */
  tierItems?: Partial<Record<VendorTier, number>>;
  /** Per-plate uplift for this course on each band, when the caterer prices the
   *  bands differently — a six-dish Platinum spread is not the same cost as a
   *  two-dish Silver one. A band with no entry bills the flat `perPlate` above,
   *  so this stays entirely optional. Read on the feast bands only; Single
   *  Stall has no band and always bills `perPlate`. */
  tierPerPlate?: Partial<Record<VendorTier, number>>;
  /** How this course sells as a Single Stall. `"fixed"` (the default, and what
   *  a section with no value means) is a set spread: every published dish is
   *  served, the guest customises nothing, and the stall bills at this course's
   *  `perPlate`. `"varied"` is the older build-your-own stall — the guest picks
   *  delicacies and pays each dish's own `price`. Read only in the Single Stall
   *  flow; the Silver/Gold/Platinum feasts always run on the per-band dish
   *  quota above, whatever this says. */
  menuType?: SingleStallMenuType;
}

/** Single Stall menu style — see `VendorMenuSection.menuType`. */
export type SingleStallMenuType = "fixed" | "varied";

/** The platform default when a vendor never answered: a Single Stall serves its
 *  whole published spread and customers don't customise it. */
export const DEFAULT_MENU_TYPE: SingleStallMenuType = "fixed";

/** A section's effective menu style, defaulting anything unset (older records,
 *  curated seeds) to the platform default. */
export function menuTypeOf(
  section: Pick<VendorMenuSection, "menuType">,
): SingleStallMenuType {
  return section.menuType === "varied" ? "varied" : DEFAULT_MENU_TYPE;
}

/** One Baina Box the vendor sells — the sweet/gifting boxes customers browse
 *  from the home "Baina Box" section. The vendor's own box menu. */
/** A vendor-defined extra box size (e.g. 250 g, 2 kg) with its own price. */
export interface VendorBoxSize {
  /** Size label shown to customers (e.g. "250 g", "2 kg"). */
  label: string;
  /** Price for this size (₹). */
  price: number;
}

export interface VendorBainaBox {
  name: string;
  /** What's inside, comma separated (shown on the box card). */
  contents: string;
  /** Price of the base box size (₹) — ½ kg unless `sizeLabel` names another. */
  price: number;
  /** Label of the base size `price` buys (e.g. "¼ kg", "500 g"). Absent = "½ kg". */
  sizeLabel?: string;
  /** Price per 1 kg box (₹), when the vendor also offers the bigger size. */
  price1kg?: number;
  /** Extra vendor-defined sizes beyond ½ kg / 1 kg (e.g. 250 g, 2 kg). */
  customSizes?: VendorBoxSize[];
  /** Box photo (same-origin `/api/vendor/photo/<id>` URL, vendor-owned). */
  photo?: string;
}

/** The vendor's Essential Service offer — the service-only tier customers see
 *  on /service-packages (crew, buffet setup & essentials), at the vendor's
 *  own per-guest rate with what they include. */
export interface VendorEssentialService {
  /** Per-guest rate (₹). 0 is valid — the platform tier starts at ₹0. */
  perGuest: number;
  /** What the vendor includes (checklist + their own additions). */
  includes: string[];
  /** The vendor quotes this per event ("Rate on request") instead of a fixed
   *  per-guest rate — set explicitly, so ₹0 is never an accidental default. */
  onRequest?: boolean;
  /** Optional per-guest price for each of the admin's Essentials guest bands
   *  (same shape the platform packages use, priced via `lib/servicePricing`).
   *  Only alongside a per-guest rate; absent = `perGuest` for every head-count. */
  guestTiers?: { minGuests: number; maxGuests: number | null; price: number }[];
}

/** A live counter / service the vendor declares they run — one of the platform
 *  add-ons the /book wizard sells (`vendorOfferings` / `addOns`). Lets a vendor
 *  advertise the same extras customers browse (pan, live woks, dessert counters,
 *  service staff, decor…), each at their own rate. */
export interface VendorCounter {
  /** One of the platform offering ids (`vendorOfferingIds`). */
  id: string;
  /** The vendor's own station name (e.g. "Live Tandoor & Wok" on the generic
   *  "Live Counters" offering). Absent = the platform offering's name. */
  name?: string;
  /** Vendor's own price (₹); falls back to the platform default when absent. */
  price?: number;
  /** Which sub-items of the counter's platform set menu (`addOnMenus[id]`) this
   *  vendor actually serves, by item name. Absent = the whole list, so a vendor
   *  who never touches the picker keeps offering everything; an empty array is
   *  meaningful and means "none of theirs, only my own `extras`". */
  items?: string[];
  /** The vendor's own additions to this counter — dishes (or, on a service,
   *  inclusions) the platform set menu never named. Shown alongside the picked
   *  platform items wherever the counter's spread is listed. */
  extras?: VendorCounterExtra[];
  /** Paused by the vendor: the counter (its rate, its spread and the vendor's
   *  own extras) stays saved but drops off every customer surface, exactly like
   *  a hidden menu section. Lets a caterer park a counter they're between
   *  suppliers on without losing what they typed. */
  hidden?: boolean;
}

/** One vendor-authored item on a counter. `diet` is carried for counters (the
 *  veg / non-veg mark customers read) and left off for service inclusions. */
export interface VendorCounterExtra {
  name: string;
  diet?: DietType;
}

/** Most items a vendor may add to a single counter beyond the platform list. */
const MAX_COUNTER_EXTRAS = 12;

/** Dietary offering classification: veg-only, non-veg only, or both. */
export type VendorDietaryOffering = "veg" | "non-veg" | "both";

/** Default per-dish diet when adding a new menu item — follows kitchen classification. */
export function defaultNewDishDiet(
  offering?: VendorDietaryOffering,
): "veg" | "non-veg" {
  return offering === "non-veg" ? "non-veg" : "veg";
}

/** Tableware and cutlery tier options for caterers and stalls. */
export type CutleryTierOption = "essential" | "standard" | "premium" | "ultra";

/** Independent pricing & minimum guest guarantees per Single Stall category. */
export interface SingleStallCategoryPricing {
  fixedPerPlate: number;
  minPaxGuarantee: number;
}

export type SingleStallCategoryPricingMap = Record<
  string,
  SingleStallCategoryPricing
>;

/** Single Stall operational configuration. */
export interface SingleStallConfig {
  /** The stall category ids or names selected by this stall vendor (e.g. ["chaat", "live-woks"]). */
  categories: string[];
  /** Independent category pricing & minimum guest guarantees per category. Keyed by categoryId. */
  categoryPricing?: SingleStallCategoryPricingMap;
  /** Equipment requirements / provisions (e.g. ["Gas Burner", "Tandoor Bhatti", "Chafing Dishes"]). */
  equipment?: string[];
  /** Cutlery setup / tier for the stall (e.g. "Biodegradable Bagasse", "Melamine", "Standard Chinaware"). */
  cutlery?: string;
  /** Per-stall dish lists keyed by stall category (V2 handover: every stall —
   *  predefined or custom — keeps its own dishes). Categories that are also
   *  platform menu categories are mirrored into `menu[]` for the booking flow. */
  menus?: Record<string, VendorMenuItem[]>;
}

/** Packaging presentation styles for Baina gift boxes. */
export type BainaPackagingStyle =
  | "velvet"
  | "gold-foil"
  | "eco-kraft"
  | "brocade";

/** Artisan Baina Box studio metadata and operational parameters. */
export interface VendorBainaDetails {
  /** The artisan mithai / gifting studio or brand name. */
  studioName?: string;
  /** The artisan heritage story or craft narrative. */
  story?: string;
  /** Minimum order quantity in boxes (e.g. 10, 25, 50). */
  minOrderBoxes?: number;
  /** Preparation & delivery lead time in days (e.g. 2, 3, 5). */
  leadDays?: number;
  /** Packaging presentation style. */
  packaging?: BainaPackagingStyle;
  /** Target celebrations & gifting occasions. */
  occasions?: string[];
}

/** Toggled catering sub-components from Step 3. */
export interface CateringComponentsSelection {
  counters?: boolean;
  extras?: boolean;
  essentials?: boolean;
  addons?: boolean;
}

/** Bespoke vendor-authored custom offerings / counters beyond the platform set. */
export interface VendorCustomOffering {
  id: string;
  title: string;
  blurb: string;
  icon?: string;
}

/** Recognition badges available in Bhojpatra. */
export type RecognitionBadgeKey = "verified" | "icon" | "heritage";

/** Individual badge application audit trail and verification status. */
export interface VendorBadgeApplication {
  badgeKey: RecognitionBadgeKey;
  appliedAt: string;
  criteria?: Record<string, boolean>;
  details?: Record<string, string>;
  status: "applied" | "approved" | "rejected";
}

/** Recognition badges state: applied badges, granted badges, and application records. */
export interface VendorBadgesState {
  applied: RecognitionBadgeKey[];
  granted: RecognitionBadgeKey[];
  applications?: VendorBadgeApplication[];
}

/** KYC documents the V2 onboarding wizard uploads (Step 2). */
export type OnboardingDocKey = "gst" | "pan" | "aadhaar" | "fssai" | "cheque" | "upiQr";

/** The vendor's private onboarding progress, saved with every draft so a
 *  refresh (or a new device) resumes where they left off. Holds identity / KYC
 *  details that never reach a customer surface — every public projection picks
 *  its fields explicitly, so nothing here leaks. The submitted copy lives on
 *  the vendor application. */
export interface VendorOnboardingDraft {
  ownerName?: string;
  phone?: string;
  gstNumber?: string;
  panNumber?: string;
  /** Owner's full Aadhaar — private like the rest of this block; customers
   *  only ever get the last four digits, via the verified application. */
  aadhaarNumber?: string;
  fssaiNumber?: string;
  /** Payout bank account / UPI, as typed so far (private — admin-only once
   *  submitted on the application). */
  payout?: VendorPayoutAccount;
  /** Uploaded KYC files (ids in the KYC store) + their display names. */
  docs?: Partial<Record<OnboardingDocKey, { id: string; fileName: string }>>;
  /** Wizard position: step 1–6 and the furthest phase reached (0–5). */
  step?: number;
  maxPhase?: number;
  /** Inside Service Setup (step 4): the builder and section the vendor was
   *  on, so a resume lands where they left off rather than at the first one. */
  branch?: VendorOnboardingBranch;
  section?: string;
  /** Gold-tier per-plate rate shown on the feast builder. */
  goldRate?: number;
}

/** The onboarding wizard's service builders (Service Setup phase). */
export const VENDOR_ONBOARDING_BRANCHES = ["catering", "stall", "counters", "essentials", "baina"] as const;
export type VendorOnboardingBranch = (typeof VENDOR_ONBOARDING_BRANCHES)[number];

export interface LiveVendorRecord {
  id: string;
  /** Auth user (role "vendor") who owns this profile. Absent on platform seeds. */
  ownerUserId?: string;
  /** Owner's login email — used to link the approved application (verified badge). */
  ownerEmail?: string;
  business: string;
  city: string;
  state: string;
  cuisines: string[];
  about?: string;
  /** Base per-plate rate shown on the catalog card (₹). */
  priceFrom: number;
  /** The caterer's own Gold-tier per-plate rate (₹) from the feast builder.
   *  `priceFrom` is their Silver rate. A feast booked entirely with this
   *  caterer bills these rates as its base (see `caterer-feast` pricing). */
  goldRate?: number;
  /** Max guests the caterer can serve at a single event. */
  maxCapacity?: number;
  /** Max events the caterer can cater in a single day. */
  maxEventsPerDay?: number;
  /** Days (YYYY-MM-DD, IST) the vendor switched themselves off for Single
   *  Stall orders — Vendor Portal → Calendar. Operational, not moderated
   *  content: kept out of `approvedSnapshot` (see `toPublishedSnapshot`). */
  blockedDates?: string[];
  /** Single Stall booking notice in days (0 = same day) — Vendor Portal →
   *  Calendar. Unset = the platform default. Operational like `blockedDates`. */
  stallNoticeDays?: number;
  /** Same-day order cut-off ("HH:MM" IST) when `stallNoticeDays` is 0. */
  sameDayCutoff?: string;
  image: string;
  /** Brand logo (own upload, kind "logo", or an https link) — the storefront
   *  hero mark. Absent = the hero falls back to `image`. */
  logo?: string;
  /** Google Maps / Business profile link backing `googleRating` — shown to
   *  the admin reviewing the application so the rating can be checked. */
  googlePlaceUrl?: string;
  /** Seed display rating; live vendors start at 0 = "New" until real reviews land. */
  rating: number;
  reviews: number;
  /** Vendor-declared Google rating (0–5) + review count, imported at
   *  registration. Shown as a distinct "Google" badge on the card, so a new
   *  vendor isn't a blank "New" while their real Bhojpatra reviews accrue. */
  googleRating?: number;
  googleReviews?: number;
  verified: boolean;
  /** Marketplace tier bands the vendor serves — self-selected from the
   *  dashboard, falling back to the admin's review decision on the linked
   *  application. Drives the catalog card and the /book wizard's tier lenses
   *  (including Single Stall). Overrides the price-derived default when set. */
  tiers?: VendorTier[];
  moderation?: ModerationStatus;
  menu: VendorMenuSection[];
  /** The vendor's signature dishes — exactly four dish names (drawn from their
   *  own visible menu items) they self-select as what they're famous for, shown
   *  as tags on the catalog card. Absent when they haven't chosen four. */
  featured?: string[];
  /** Live counters & services the vendor offers, from the platform add-on set. */
  counters?: VendorCounter[];
  /** Catering categories the vendor serves — the same offering types customers
   *  browse on the frontend (`cateringCategories` ids: full-catering,
   *  single-stall, live-stall, baina-box, essential). */
  serviceCategories?: string[];
  /** The vendor's Baina Box menu (baina-box category). */
  bainaBoxes?: VendorBainaBox[];
  /** The vendor's Essential Service offer (essential category). */
  essentialService?: VendorEssentialService;
  createdAt: string;
  updatedAt: string;

  /* ── V2 Extensions ── */
  /** Cities this vendor actively travels to / serves. */
  serviceCities?: string[];
  /** Dietary orientation: vegetarian only, non-veg only, or both. */
  dietaryOffering?: VendorDietaryOffering;
  /** GST the vendor charges on their food (18 / 5 / 0 = No GST), picked at
   *  onboarding. Absent = {@link DEFAULT_VENDOR_GST_RATE}. Only a vendor with
   *  a GSTIN may charge GST — the menu route forces 0 otherwise. */
  gstRate?: VendorGstRate;
  /** Minimum guest guarantee across their standard service. */
  minPax?: number;
  /** Minimum booking lead time required (hours). */
  leadHours?: number;
  /** Event types this caterer specializes in (e.g. Weddings, Corporate, Birthdays). */
  bestFor?: string[];
  /** Custom package display name (e.g. "Royal Awadhi Dawat"). */
  packageName?: string;
  /** Distinctive specialization or signature craft focus (e.g. "Dum Pukht Specialist"). */
  goldSpecialization?: string;
  /** Tableware / cutlery tier provided with their service. */
  cutleryTier?: CutleryTierOption;
  /** Bespoke vendor-authored custom offerings / counters beyond the platform set. */
  customOfferings?: VendorCustomOffering[];
  /** Special diets the kitchen cooks (Jain, Vegan, Satvik, Gluten-Free,
   *  Health & Low-Oil, Diabetic-Friendly) — ids from lib/dietarySpecialities. */
  dietarySpecialities?: string[];
  /** Single Stall configuration (categories, independent pricing, min pax, equipment, cutlery). */
  stallConfig?: SingleStallConfig;
  /** Baina Box artisan studio metadata (story, min order, lead days, packaging style). */
  bainaDetails?: VendorBainaDetails;
  /** Recognition badges applied for and granted (Verified, Icon, Heritage). */
  badges?: VendorBadgesState;
  /** Admin-disapproved stalls & dishes (admin-only; never in a snapshot). */
  contentReview?: VendorContentReview;
  /** Feast Booking sub-components enabled for this vendor (Live Counters, Extras, Essentials, Add-ons). */
  cateringComponents?: CateringComponentsSelection;

  /** Private onboarding progress (identity, KYC numbers, wizard step). */
  onboarding?: VendorOnboardingDraft;
  /** The last admin-approved public content, kept while a newer edit waits in
   *  moderation (`moderation: "Pending"`) so a live vendor never drops off the
   *  marketplace just because they edited their menu. Read it through
   *  {@link publishedView}; cleared when the edit is approved or hidden. */
  approvedSnapshot?: VendorPublishedSnapshot;
}

/** The public-facing slice of a vendor record captured at approval time —
 *  everything except identity/bookkeeping fields that always come from the
 *  live record (id, owner, ratings, verified, tiers, moderation). */
export type VendorPublishedSnapshot = Omit<
  LiveVendorRecord,
  | "id"
  | "ownerUserId"
  | "ownerEmail"
  | "rating"
  | "reviews"
  | "verified"
  | "tiers"
  | "moderation"
  | "createdAt"
  | "updatedAt"
  | "onboarding"
  | "approvedSnapshot"
  | "badges"
  | "contentReview"
  | "blockedDates"
  | "stallNoticeDays"
  | "sameDayCutoff"
  // A tax declaration, not content: it takes effect at once and never waits
  // behind moderation (see `approvedView`).
  | "gstRate"
>;

const store = createStore<LiveVendorRecord>({
  table: "vendors",
  idField: "id",
});

export function newVendorId(): string {
  return `VEN-${randomUUID().slice(0, 8).toUpperCase()}`;
}

/** Default card photo for live vendors — defined in `photoLinks` (client-safe). */
export { DEFAULT_VENDOR_IMAGE } from "@/lib/photoLinks";

/* ── Seeding ─────────────────────────────────────────────────────────────── */

/** Flatten the fixture `menuCategories` (category → specialist vendors) into
 *  per-vendor records so seeds and live vendors share one shape. */
function seedRecords(): LiveVendorRecord[] {
  const now = new Date(0).toISOString(); // epoch: sorts seeds before live vendors
  return menuCategories.flatMap((cat) =>
    cat.vendors.map((v) => ({
      id: v.id,
      business: v.name,
      city: "Lucknow",
      state: "Uttar Pradesh",
      cuisines: [],
      priceFrom: v.perPlate,
      image: v.image,
      rating: v.rating,
      reviews: v.reviews,
      verified: true,
      moderation: "Approved" as const,
      menu: [
        {
          categoryId: cat.id,
          perPlate: v.perPlate,
          items: v.items.map((it) => ({ name: it.name, diet: it.diet })),
        },
      ],
      createdAt: now,
      updatedAt: now,
    })),
  );
}

/** The curated placeholder specialists from the /vendors catalog
 *  (`vendorListings`) that the home page's category cards land on, mapped to a
 *  booking-menu course + a representative dish list. Keyed by the SAME id as
 *  the catalog listing so a `/book?vendor=<id>` hand-off from a brand card
 *  resolves in `assembleMenuCategories()` and pre-selects the stall (without
 *  this the picked vendor silently vanishes — it exists only in the catalog
 *  id-space, never in the booking menu). Beverages ride the "welcome"
 *  (Welcome Drinks) course, chaat the "chaat" course, caterers "main".
 *  Catalog caterers that duplicate a wizard
 *  specialist by name (vl-1/2/5/9/11 ↔ Awadhi Royal, Nawabi Dawat, Namma
 *  Ruchi, Chettinad Feast Co., Tandoor Tales) are NOT seeded — the wizard's
 *  hand-off bridges those by name-slug so the roster never shows the same
 *  brand twice. Decor placeholders (vl-21/22) are intentionally omitted —
 *  they're a service, not a food stall. Items default to veg; a `[name,
 *  "non-veg"]` tuple marks the exceptions. */
const PLACEHOLDER_SPECIALIST_MENUS: {
  id: string;
  categoryId: string;
  items: (string | [name: string, diet: DietType])[];
}[] = [
  { id: "vl-16", categoryId: "chaat", items: ["Basket Chaat", "Aloo Tikki Chaat", "Pani Puri", "Dahi Bhalla", "Papdi Chaat", "Matar Tikki"] },
  { id: "vl-17", categoryId: "chaat", items: ["Bhel Puri", "Sev Puri", "Ragda Pattice", "Dahi Puri", "Pani Puri", "Samosa Chaat"] },
  { id: "vl-18", categoryId: "chaat", items: ["Aloo Tikki Chaat", "Ram Ladoo", "Golgappa", "Papdi Chaat", "Dahi Bhalla", "Matar Kulcha"] },
  { id: "vl-19", categoryId: "welcome", items: ["Rose Sharbat", "Khus Sharbat", "Kesar Thandai", "Shikanji", "Aam Panna", "Falsa Sharbat"] },
  { id: "vl-20", categoryId: "welcome", items: ["Virgin Mojito", "Blue Lagoon", "Fruit Punch", "Watermelon Cooler", "Mint Lemonade", "Masala Cola"] },
  // Catalog caterers with no wizard counterpart — bookable on the Main Course.
  { id: "vl-3", categoryId: "main", items: ["Paneer Lababdar", "Dal Makhani", ["Butter Chicken", "non-veg"], ["Mutton Korma", "non-veg"], "Veg Biryani", "Butter Naan"] },
  { id: "vl-4", categoryId: "main", items: ["Puran Poli", "Masale Bhat", "Batata Bhaji", "Amti Dal", "Bharli Vangi", "Solkadhi"] },
  { id: "vl-6", categoryId: "main", items: [["Shorshe Ilish", "non-veg"], ["Kosha Mangsho", "non-veg"], ["Chingri Malai Curry", "non-veg"], "Aloo Posto", "Cholar Dal", "Basanti Pulao"] },
  { id: "vl-7", categoryId: "main", items: [["Hyderabadi Chicken Biryani", "non-veg"], ["Mutton Haleem", "non-veg"], ["Chicken 65", "non-veg"], ["Nihari", "non-veg"], "Mirchi ka Salan", "Double ka Meetha"] },
  { id: "vl-8", categoryId: "main", items: ["Dal Baati Churma", "Gatte ki Sabzi", "Ker Sangri", "Pyaaz Kachori", "Bajre ki Roti", "Papad ki Sabzi"] },
  { id: "vl-10", categoryId: "main", items: ["Veg Manchurian", "Hakka Noodles", "Paneer Chilli", ["Grilled Chicken", "non-veg"], "Veg Au Gratin", "Schezwan Fried Rice"] },
  { id: "vl-12", categoryId: "main", items: ["Sattvik Thali", "Jeera Aloo", "Lauki Kofta", "Sambar Rice", "Curd Rice", "Moong Dal Halwa"] },
];

/** Bookable seed records for the catalog placeholder specialists above. Card
 *  fields (name, city, price, image, tiers…) come straight from the listing so
 *  the catalog and the booking menu can't drift; no `ownerUserId`, so they stay
 *  out of the live-vendor catalog projection (no duplicate card) and skip the
 *  event-city gate (a beverage/chaat brand shows for any city). */
function placeholderSpecialistSeeds(): LiveVendorRecord[] {
  const now = new Date(0).toISOString(); // epoch: sorts with the fixture seeds
  return PLACEHOLDER_SPECIALIST_MENUS.flatMap((spec) => {
    const listing = vendorListings.find((v) => v.id === spec.id);
    if (!listing) return [];
    return [
      {
        id: listing.id,
        business: listing.name,
        city: listing.city,
        state: listing.state,
        cuisines: listing.cuisines,
        priceFrom: listing.priceFrom,
        image: listing.image,
        rating: listing.rating,
        reviews: listing.reviews,
        verified: listing.verified,
        ...(listing.tiers?.length ? { tiers: listing.tiers } : {}),
        moderation: "Approved" as const,
        menu: [
          {
            categoryId: spec.categoryId,
            perPlate: listing.priceFrom,
            items: spec.items.map((it) =>
              typeof it === "string"
                ? { name: it, diet: "veg" as DietType }
                : { name: it[0], diet: it[1] },
            ),
          },
        ],
        createdAt: now,
        updatedAt: now,
      },
    ];
  });
}

/** Repair a stored dish written by the first placeholder seeder, which saved a
 *  `[name, diet]` tuple straight into `name` (so every non-veg seed dish carries
 *  an array name and a wrong "veg" diet). Any consumer calling `name.toLowerCase()`
 *  — the wizard's vendor search — throws on those rows, so they're normalized on
 *  read and written back once. Idempotent: well-formed items pass through. */
function normalizeMenuItem(it: VendorMenuItem): VendorMenuItem {
  if (Array.isArray(it.name)) {
    const [name, diet] = it.name as unknown as [unknown, unknown];
    return { ...it, name: String(name ?? ""), diet: diet === "non-veg" ? "non-veg" : "veg" };
  }
  return typeof it.name === "string" ? it : { ...it, name: String(it.name ?? "") };
}

/** A record with its menu items normalized, or the same object when nothing
 *  needed fixing (identity lets the caller skip the write). */
function normalizeVendorItems(r: LiveVendorRecord): LiveVendorRecord {
  if (!Array.isArray(r.menu)) return r;
  let changed = false;
  const menu = r.menu.map((s) => {
    if (!Array.isArray(s.items)) return s;
    const items = s.items.map(normalizeMenuItem);
    if (items.every((it, i) => it === s.items[i])) return s;
    changed = true;
    return { ...s, items };
  });
  return changed ? { ...r, menu } : r;
}

/**
 * Read-time cover fix: a record still carrying the legacy stock cover (a meat
 * skewer platter the menu route stored for every vendor without a photo) or no
 * cover at all reads as the diet-neutral logo placeholder — on the live record
 * and its approved snapshot alike, so every surface (catalog card, storefront
 * hero, wishlist, admin Menu Moderation) and the moderation diff agree. Not
 * written back on its own: the vendor's next save stores the placeholder.
 * Same object when nothing changed.
 */
export function withDefaultCover(r: LiveVendorRecord): LiveVendorRecord {
  const image = normalizeVendorImage(r.image);
  const snap = r.approvedSnapshot;
  const snapImage = snap ? normalizeVendorImage(snap.image) : undefined;
  if (image === r.image && (!snap || snapImage === snap.image)) return r;
  return {
    ...r,
    image,
    ...(snap && snapImage ? { approvedSnapshot: { ...snap, image: snapImage } } : {}),
  };
}

/** All vendor records, seeding the fixture specialists on first read. */
export async function ensureSeededVendors(): Promise<LiveVendorRecord[]> {
  const stored = await store.list();
  if (stored.length === 0) {
    const seeds = [...seedRecords(), ...placeholderSpecialistSeeds()];
    await store.upsertMany(seeds);
    return seeds;
  }
  // One-time repair of legacy tuple dish names (see `normalizeMenuItem`).
  const rows = stored.map(normalizeVendorItems);
  const repaired = rows.filter((r, i) => r !== stored[i]);
  if (repaired.length) await store.upsertMany(repaired);
  // Back-fill seeds added after the store was first seeded: seeding only runs
  // on an empty store, so an existing DB would never gain them — a placeholder
  // specialist's "Book" hand-off would keep failing to resolve, and a course
  // added to the taxonomy later (Breads, Pizza, Pasta) would open with an empty
  // roster. Only the ids that are actually missing are written — a one-time
  // top-up that never overwrites an admin edit or a re-onboarded vendor on the
  // same id.
  const have = new Set(rows.map((r) => r.id));
  const missing = [...seedRecords(), ...placeholderSpecialistSeeds()].filter(
    (s) => !have.has(s.id),
  );
  if (missing.length === 0) return rows.map(withDefaultCover);
  await store.upsertMany(missing);
  return [...rows, ...missing].map(withDefaultCover);
}

export async function findVendorByOwner(
  userId: string,
): Promise<LiveVendorRecord | null> {
  // One row filtered in Postgres — this runs on every wizard / dashboard save,
  // and the full-table read (ensureSeededVendors) moved every menu in the
  // marketplace per Continue. Owner records are never seeds, so the seed
  // top-up doesn't apply; the legacy dish-name repair still does.
  const rows = await store.listWhere("ownerUserId", userId);
  return rows.length ? withDefaultCover(normalizeVendorItems(rows[0])) : null;
}

export async function findVendorById(
  id: string,
): Promise<LiveVendorRecord | null> {
  const rows = await ensureSeededVendors();
  return rows.find((r) => r.id === id) ?? null;
}

/** All live (account-owned) vendor records — the admin moderation queue. */
export async function listLiveVendorRecords(): Promise<LiveVendorRecord[]> {
  const rows = await ensureSeededVendors();
  return rows.filter((r) => r.ownerUserId);
}

export function saveVendor(record: LiveVendorRecord): Promise<void> {
  return store.upsert(record);
}

/** Platform seed stalls — the demo records with no owner account. */
export async function listSeedVendorRecords(): Promise<LiveVendorRecord[]> {
  const rows = await ensureSeededVendors();
  return rows.filter((r) => !r.ownerUserId);
}

/**
 * True once the admin has hidden the platform's seed stalls (Menu Moderation →
 * "Hide all seed stalls"). The curated SAMPLE catalog listings in `data.ts`
 * follow the same switch, so one button clears every demo vendor from the
 * customer surfaces for launch.
 */
export async function seedStallsHidden(): Promise<boolean> {
  const seeds = await listSeedVendorRecords();
  return seeds.length > 0 && seeds.every((r) => r.moderation === "Hidden");
}

/** The admin's per-vendor dish-quota overrides (Vendor Management → vendor →
 *  Menu tab), shape-checked. A missing or broken settings row reads as "no
 *  overrides" — it must never take the menu (or a profile page) down. */
export async function readVendorItemLimits(): Promise<VendorItemLimits> {
  const stored = await readSingleton<{ limits: VendorItemLimits }>(
    VENDOR_ITEM_LIMITS_KEY,
  ).catch(() => null);
  return normalizeVendorItemLimits(stored?.limits);
}

/* ── Customer-facing projections ─────────────────────────────────────────── */

/** Assemble the `MenuCategory[]` consumed by the /book wizard: the static
 *  category taxonomy with every vendor (seed + live) that publishes at least
 *  one dish in that category. Admin-pinned "Top 5" brands lead each roster
 *  they appear in (pin order); everyone else keeps the stored order. */
/** A live vendor's verified "Sold by" details (see `sellerDetails.ts`), matched
 *  to their application by account. Curated seeds have none. */
export function sellerDetailsOf(
  apps: VendorApplicationRecord[],
  r: Pick<LiveVendorRecord, "ownerUserId" | "ownerEmail" | "business">,
): SellerDetails | undefined {
  if (!r.ownerUserId) return undefined;
  const app = applicationForOwner(apps, { id: r.ownerUserId, email: r.ownerEmail ?? "" });
  return sellerDetailsFrom(app, r.business);
}

/** Is this application's GSTIN admin-verified (application and document)? */
export function hasVerifiedGstin(app: VendorApplicationRecord | null | undefined): boolean {
  return Boolean(
    app?.status === "Verified" &&
      app.documents.some((d) => d.kind === "GST" && d.status === "Verified"),
  );
}

/** The GST rate a vendor's food is actually billed at. A vendor who PICKED a
 *  rate charges it only on an admin-Verified GSTIN: until then — no GSTIN, a
 *  typed-in one still in their draft, or a changed one awaiting re-review —
 *  it is No GST. Their pick is kept and applies once verified.
 *  A vendor who never picked one (curated seeds, listings from before the
 *  picker) keeps the platform's long-standing 18% — grandfathered, so no live
 *  listing's price changes silently. */
export function effectiveGstRateOf(
  apps: VendorApplicationRecord[],
  r: Pick<LiveVendorRecord, "ownerUserId" | "ownerEmail" | "gstRate">,
): VendorGstRate {
  if (!r.ownerUserId || r.gstRate === undefined) return r.gstRate ?? DEFAULT_VENDOR_GST_RATE;
  const app = applicationForOwner(apps, { id: r.ownerUserId, email: r.ownerEmail ?? "" });
  return hasVerifiedGstin(app) ? (r.gstRate ?? DEFAULT_VENDOR_GST_RATE) : 0;
}

/** The Feast bands (Silver / Gold / Platinum) a vendor appears under:
 *  admin-assigned first, else price-derived. None for a vendor who declared
 *  their catering categories without Full Catering — a Single Stall-only
 *  caterer never shows up as a Feast option. */
export function feastTiersOf(
  r: Pick<LiveVendorRecord, "tiers" | "priceFrom" | "serviceCategories">,
): VendorTier[] {
  if (!offersFeast(r.serviceCategories)) return [];
  return r.tiers?.length ? sortTiers(r.tiers) : tiersFor(r.priceFrom);
}

export { offersFeast };

export async function assembleMenuCategories(): Promise<MenuCategory[]> {
  const [rows, storedPins, adminLimits, apps] = await Promise.all([
    ensureSeededVendors(),
    // A broken pin row must never take the menu down with it.
    readSingleton<TopVendors>(TOP_VENDORS_KEY).catch(() => null),
    readVendorItemLimits(),
    // Nor may the applications table — it only feeds the checkout "Sold by".
    readVendorApplications().catch((err) => {
      console.error("Menu: failed to read vendor applications", err);
      return [] as VendorApplicationRecord[];
    }),
  ]);
  const { pins } = reconcileTopVendors(storedPins);
  // What customers may see: Approved records, plus a live vendor's last
  // approved content while a newer edit waits in moderation.
  // Admin-disapproved stalls & dishes come out per section below (not via
  // `publishedView`), so dish ids keep their index in the full section.
  const visible = rows.flatMap((r) => {
    const view = approvedView(r);
    return view ? [view] : [];
  });
  const sellers = new Map(
    visible.flatMap((r) => {
      const s = sellerDetailsOf(apps, r);
      return s ? [[r.id, s] as const] : [];
    }),
  );
  return menuCategories.map((cat) => ({
    ...cat,
    vendors: orderByPins(
      pins,
      visible.flatMap((r) => {
      const section = r.menu.find((s) => s.categoryId === cat.id && !s.hidden);
      const shown = section ? reviewedItems(r, section) : null;
      if (!section || !shown?.length) return [];
      // Effective per-band dish quota for this course: the caterer's own
      // dashboard numbers with any admin override laid on top, band by band —
      // an admin entry wins its band, the rest keep the caterer's, and a band
      // neither touched stays on `packageCategoryItems`.
      const tierItems = mergeCourseQuotas(
        section.tierItems,
        adminLimits[r.id]?.[cat.id],
      );
      return [
        {
          id: r.id,
          name: r.business,
          rating: r.rating,
          reviews: r.reviews,
          ...(r.googleRating ? { googleRating: r.googleRating } : {}),
          ...(r.googleReviews !== undefined
            ? { googleReviews: r.googleReviews }
            : {}),
          perPlate: section.perPlate,
          image: r.image,
          // Tier bands: admin-assigned win, else the price-derived default —
          // identical to the catalog card (`toVendorListing`), so the wizard's
          // tier lens and the /vendors listing agree on where a vendor sits.
          tiers: feastTiersOf(r),
          // The per-band dish quota for this course (caterer's own + admin
          // override, resolved above) — the wizard prefers it over
          // `packageCategoryItems`.
          ...(tierItems ? { tierItems } : {}),
          // Per-band rates for this course, when the caterer prices the bands
          // apart. The wizard resolves `perPlate` from these once it knows the
          // band being browsed; they travel so the roster card can show them.
          ...(section.tierPerPlate && Object.keys(section.tierPerPlate).length
            ? { tierPerPlate: section.tierPerPlate }
            : {}),
          // How this stall sells on Single Stall — resolved here (rather than
          // left undefined) so the wizard never has to know the default.
          menuType: menuTypeOf(section),
          items: shown.map(({ item: it, index: i }) => ({
            id: `${r.id}-${i}`,
            name: it.name,
            diet: it.diet,
            ...(it.photo ? { photo: it.photo } : {}),
            ...(it.price != null ? { price: it.price } : {}),
            // Which bands serve this dish (absent = all of them). Item ids stay
            // index-based over the WHOLE section, so a band that hides a dish
            // never renumbers the rest — a stored pick keeps pointing at the
            // dish it was made against.
            ...(it.tiers?.length ? { tiers: it.tiers } : {}),
          })),
          ...(r.ownerUserId ? { live: true, city: r.city } : {}),
          // GST on food the booking ladder bills — the vendor's pick, but only
          // on an admin-verified GSTIN (see effectiveGstRateOf).
          gstRate: effectiveGstRateOf(apps, r),
          // Verified GSTIN / PAN / FSSAI / Aadhaar last-4 for checkout.
          ...(sellers.has(r.id) ? { seller: sellers.get(r.id) } : {}),
          // The vendor's own Single Stall terms for this course, so the
          // booking flow can enforce them (additive; absent when none set).
          ...stallTermsFor(r, cat.id),
          // A course the vendor's Single Stall builder publishes into, so the
          // stall flow can leave their feast courses out.
          ...((r.stallConfig?.categories ?? []).some((c) => stallMenuId(c) === cat.id)
            ? { stallCourse: true }
            : {}),
          ...customStallName(applyContentReview(r).stallConfig, cat.id),
        },
      ];
      }),
    ),
  }));
}

/** `{ stallTerms }` for one course of a vendor's `/api/menu` entry — the
 *  per-course `stallConfig.categoryPricing` (fixed per-plate rate, minimum
 *  guest guarantee) plus the vendor-wide `minPax` / `leadHours`. Empty object
 *  when the vendor declared none, so the payload is unchanged for them. */
export function stallTermsFor(
  r: Pick<
    LiveVendorRecord,
    "stallConfig" | "minPax" | "leadHours" | "stallNoticeDays" | "sameDayCutoff"
  >,
  categoryId: string,
): { stallTerms?: StallTerms } {
  const pricing = r.stallConfig?.categoryPricing?.[categoryId];
  const terms: StallTerms = {
    ...(pricing?.fixedPerPlate ? { fixedPerPlate: pricing.fixedPerPlate } : {}),
    ...(pricing?.minPaxGuarantee
      ? { minPaxGuarantee: pricing.minPaxGuarantee }
      : {}),
    ...(r.minPax ? { minPax: r.minPax } : {}),
    ...(r.leadHours ? { leadHours: r.leadHours } : {}),
    ...(r.stallNoticeDays != null ? { noticeDays: r.stallNoticeDays } : {}),
    ...(r.stallNoticeDays === 0 && r.sameDayCutoff
      ? { sameDayCutoff: r.sameDayCutoff }
      : {}),
  };
  return Object.keys(terms).length ? { stallTerms: terms } : {};
}

/** `{ stallName }` — what the vendor called the stall(s) they publish into a
 *  course, from their builder: a stall they named themselves ("Royal Festive
 *  Main Course Spread", filed under "regional") or a builder category whose
 *  name differs from the course it lands in ("Live Grills & Barbecue" → the
 *  "live" course, otherwise labelled "Live Counters"). Several stalls sharing
 *  a course are joined. Empty when they picked the generic "Regional" itself,
 *  or when the names already match the course. */
function customStallName(
  cfg: SingleStallConfig | undefined,
  courseId: string,
): { stallName?: string } {
  const here = (cfg?.categories ?? []).filter((c) => stallMenuId(c) === courseId);
  if (!here.length || here.includes("regional")) return {};
  const names = here
    .map((c) => PLATFORM_STALL_CATEGORIES.find((p) => p.id === c)?.name ?? c.trim())
    .filter(Boolean);
  const name = [...new Set(names)].join(" & ").slice(0, 80);
  return name ? { stallName: name } : {};
}

/** Move admin-pinned brands to the front of a roster (pin order, `pinned`
 *  marked so the wizard keeps them above the capped-tier shortlist); the rest
 *  keep their relative order. */
function orderByPins(
  pins: TopVendors["pins"],
  vendors: MenuCategory["vendors"],
): MenuCategory["vendors"] {
  if (!pins.length) return vendors;
  const ranked = vendors.map((v) => ({ v, rank: pinRank(pins, v) }));
  const pinned = ranked
    .filter((x) => x.rank >= 0)
    .sort((a, b) => a.rank - b.rank)
    .map((x) => ({ ...x.v, pinned: true }));
  const rest = ranked.filter((x) => x.rank < 0).map((x) => x.v);
  return [...pinned, ...rest];
}

/** Catalog card fields derived from a category id. */
const CATEGORY_MEAL_TYPES: Record<string, string[]> = {
  welcome: [],
  starters: ["Starters"],
  live: ["Live Counters"],
  chaat: ["Live Counters"],
  chinese: ["Main Course"],
  "south-indian": ["Breakfast", "Main Course"],
  pizza: ["Live Counters"],
  pasta: ["Live Counters"],
  main: ["Lunch", "Dinner", "Main Course"],
  breads: ["Main Course"],
  sweets: ["Desserts"],
};

/** Tier bands mirror the catalog's price-range filter (`PRICE_RANGES`). Shared
 *  with the vendor dashboard through `@/lib/tiers`, so the bands a caterer is
 *  asked to configure are exactly the ones customers browse them in. */
const tiersFor = tiersForPrice;

/** Stall type ids a vendor's selected stall categories advertise. */
export function stallTypeIdsFor(cfg: SingleStallConfig | undefined): string[] {
  const out = new Set<string>();
  for (const cat of cfg?.categories ?? []) out.add(stallTypeOfCategory(cat) ?? "live");
  return [...out];
}

/** Project a live vendor record onto the catalog listing shape. Only records
 *  owned by a real vendor account with a published dish are listed — the
 *  platform seeds stay wizard-only (the static catalog already covers them). */
export function toVendorListing(r: LiveVendorRecord): VendorListing {
  const visible = r.menu.filter((s) => !s.hidden && s.items.length > 0);
  const diets = new Set(visible.flatMap((s) => s.items.map((i) => i.diet)));
  const fallbackDiet: VendorListing["diet"] = diets.has("non-veg")
    ? diets.has("veg")
      ? "Veg & Non-Veg"
      : "Non-Veg"
    : "Veg";
  const diet: VendorListing["diet"] =
    r.dietaryOffering === "veg"
      ? "Veg"
      : r.dietaryOffering === "non-veg"
        ? "Non-Veg"
        : r.dietaryOffering === "both"
          ? "Veg & Non-Veg"
          : fallbackDiet;
  const mealTypes = Array.from(
    new Set([
      ...visible.flatMap((s) => CATEGORY_MEAL_TYPES[s.categoryId] ?? []),
      // A declared Hi-tea add-on counter advertises the 4–6 PM chai-nasta
      // service on the catalog's "Serves" filter — no menu section maps to it.
      ...(r.counters?.some((c) => c.id === "hi-tea" && !c.hidden)
        ? ["Hi-tea"]
        : []),
    ]),
  );
  // A vendor that sells only Baina Boxes / an Essential Service has no dish
  // course to derive meals or categories from — declare what they DO sell so
  // the catalog's CTA routes to the right flow instead of a stall booking.
  const offeringCats = [
    ...(r.bainaBoxes?.length ? ["baina-box"] : []),
    ...(r.essentialService ? ["essential"] : []),
  ];
  const serviceCategories = r.serviceCategories?.length
    ? r.serviceCategories
    : visible.length === 0 && offeringCats.length
      ? offeringCats
      : undefined;
  // Counters & services the catalog can filter on. A Feast vendor declares
  // them on the Live Counters step; a Single Stall vendor only picks stall
  // categories, so those are mapped onto the platform's stall types too —
  // otherwise the /book/stall "What stall do you want?" tiles never count
  // them and a counter-filtered catalog comes up empty.
  const offeringIds = Array.from(
    new Set([
      ...(r.counters ?? []).map((c) => c.id),
      ...stallTypeIdsFor(r.stallConfig),
    ]),
  );

  // Cheapest box (any size) and cheapest crew rate — the prices a box- or
  // service-selling card quotes, never the dish-based `priceFrom` (₹0 there).
  const boxPrices = (r.bainaBoxes ?? []).flatMap((b) => [
    b.price,
    b.price1kg ?? 0,
    ...(b.customSizes ?? []).map((c) => c.price),
  ]).filter((p) => Number.isFinite(p) && p > 0);
  const svc = r.essentialService;
  const svcPrices = svc && !svc.onRequest
    ? [svc.perGuest, ...(svc.guestTiers ?? []).map((g) => g.price)].filter(
        (p) => Number.isFinite(p) && p > 0,
      )
    : [];

  return {
    id: r.id,
    name: r.business,
    ...(boxPrices.length ? { bainaFrom: Math.round(Math.min(...boxPrices)) } : {}),
    ...(svcPrices.length ? { serviceFrom: Math.round(Math.min(...svcPrices)) } : {}),
    // Admin-assigned tiers win; price-derived bands are the fallback for seeds
    // and vendors that predate a review decision.
    tiers: feastTiersOf(r),
    rating: r.rating,
    reviews: r.reviews,
    ...(r.googleRating ? { googleRating: r.googleRating } : {}),
    ...(r.googleReviews !== undefined ? { googleReviews: r.googleReviews } : {}),
    city: r.city,
    state: r.state,
    cuisines: r.cuisines,
    ...(r.dietarySpecialities?.length ? { dietarySpecialities: r.dietarySpecialities } : {}),
    mealTypes: mealTypes.length
      ? mealTypes
      : visible.length
        ? ["Main Course"]
        : r.bainaBoxes?.length
          ? ["Desserts"]
          : [],
    diet,
    priceFrom: r.priceFrom,
    verified: r.verified,
    image: r.image,
    ...(r.leadHours ? { leadDays: Math.ceil(r.leadHours / 24) } : {}),
    ...(serviceCategories ? { serviceCategories } : {}),
    // Declared counters & services drive the catalog's "Add-ons" lens, and the
    // per-counter spread travels with them so the /book wizard lists this
    // vendor's own items rather than the untrimmed platform set menu. Only
    // counters the vendor actually edited carry a list.
    ...(offeringIds.length
      ? {
          offerings: offeringIds,
          ...(r.counters?.some((c) => c.items || c.extras?.length)
            ? {
                offeringItems: Object.fromEntries(
                  (r.counters ?? [])
                    .filter((c) => c.items || c.extras?.length)
                    .map((c) => [c.id, counterItems(c)]),
                ),
              }
            : {}),
        }
      : {}),
    // Signature dishes: only surface names that still map to a visible menu
    // item (a later menu edit could have removed one). Kept in the vendor's
    // chosen order.
    ...(r.featured?.length
      ? {
          featured: r.featured.filter((name) =>
            visible.some((s) => s.items.some((it) => it.name === name)),
          ),
        }
      : {}),
  };
}

/** Does a (published view of a) vendor have anything a customer can order —
 *  a visible dish course, a Baina Box, or an Essential Service offer? A
 *  boxes-only mithai house or a service-only crew is a real vendor too. */
export function hasPublicOffering(
  r: Pick<LiveVendorRecord, "menu" | "bainaBoxes" | "essentialService">,
): boolean {
  return (
    (r.menu ?? []).some((s) => !s.hidden && s.items.length > 0) ||
    Boolean(r.bainaBoxes?.length) ||
    Boolean(r.essentialService)
  );
}

/** Live (account-owned) vendors with something published — the customer-
 *  visible view (`publishedView`), so an edit pending review keeps the last
 *  approved listing up rather than dropping the vendor. */
export async function listLiveVendorListings(): Promise<VendorListing[]> {
  const rows = await ensureSeededVendors();
  return rows.flatMap((row) => {
    if (!row.ownerUserId) return [];
    const r = publishedView(row);
    return r && hasPublicOffering(r) ? [toVendorListing(r)] : [];
  });
}

/** Public profile for the /vendors/[id] detail page — a live vendor's visible
 *  menu (per course, with dish photos) plus display fields. Menu category
 *  names/icons come from the static taxonomy so the page needn't re-derive. */
export interface PublicVendorProfile {
  id: string;
  business: string;
  city: string;
  state: string;
  cuisines: string[];
  about?: string;
  priceFrom: number;
  /** The caterer's own Gold-tier rate (₹/plate), when they set one. */
  goldRate?: number;
  image: string;
  /** Brand logo for the storefront hero (falls back to `image`). */
  logo?: string;
  rating: number;
  reviews: number;
  googleRating?: number;
  googleReviews?: number;
  verified: boolean;
  /** Verified statutory details shown on the Baina Box checkout. */
  seller?: SellerDetails;
  gallery: string[];
  /** Feast bands this caterer sells (their own selection, else price-derived) —
   *  the bands the per-course numbers below are keyed by, so the public menu
   *  page can show a customer exactly what each band buys before they book. */
  tiers: VendorTier[];
  menu: {
    categoryId: string;
    name: string;
    nameHi: string;
    icon: string;
    perPlate: number;
    /** Dishes a guest picks from this course on each band. A band with no entry
     *  follows the platform number, so the page fills those in itself. */
    tierItems?: Partial<Record<VendorTier, number>>;
    /** Per-plate rate on each band; a band with no entry bills `perPlate`. */
    tierPerPlate?: Partial<Record<VendorTier, number>>;
    items: {
      name: string;
      diet: DietType;
      photo?: string;
      price?: number;
      /** Bands this dish is served on; absent = every band above. */
      tiers?: VendorTier[];
      /** Dish culinary description / preparation details. Optional. */
      desc?: string;
    }[];
  }[];
  /** Live counters & services the vendor offers, resolved for display. */
  counters: {
    id: string;
    name: string;
    nameHi: string;
    icon: string;
    price: number;
    perPlate: boolean;
    category: string;
    /** The counter's set-menu items this vendor serves (dishes for a counter,
     *  inclusions for a service) — the whole platform list unless they trimmed
     *  it in the dashboard. */
    items: AddOnMenuItem[];
  }[];
  /** Catering categories the vendor serves, resolved for display — the same
   *  offering types the customer frontend sells (see `cateringCategories`). */
  serviceCategories: {
    id: string;
    name: string;
    nameHi: string;
    icon: string;
  }[];
  /** The vendor's Baina Box menu (empty when they don't sell boxes). */
  bainaBoxes: VendorBainaBox[];
  /** The vendor's Essential Service offer, or null when not offered. */
  essentialService: VendorEssentialService | null;

  /* ── V2 Extensions ── */
  serviceCities?: string[];
  dietaryOffering?: VendorDietaryOffering;
  minPax?: number;
  leadHours?: number;
  bestFor?: string[];
  packageName?: string;
  goldSpecialization?: string;
  cutleryTier?: CutleryTierOption;
  customOfferings?: VendorCustomOffering[];
  dietarySpecialities?: string[];
  /** Display-only stall slice (see `publicStallConfig`). */
  stallConfig?: PublicStallConfig;
  bainaDetails?: VendorBainaDetails;
  /** Only badges an admin granted — never the application audit trail. */
  badges?: { granted: RecognitionBadgeKey[] };
}

/** What a storefront may show of a vendor's Single Stall config. */
export interface PublicStallConfig {
  categories: string[];
  equipment?: string[];
  cutlery?: string;
  /** Per stall course: the vendor's public terms. */
  terms?: Record<string, { fixedPerPlate?: number; minPaxGuarantee?: number }>;
}

/** Resolve a vendor's declared counter ids into display rows (name/icon/price),
 *  falling back to the platform default price when the vendor set none. Shared
 *  by the public profile and any other counter-facing surface. */
/** Map counter/service *labels* (as captured by the registration wizard) back
 *  onto platform offering ids, so a first-time dashboard prefills what the
 *  vendor already declared. Labels with no matching offering are dropped. */
export function countersFromLabels(
  labels: string[] | undefined,
): VendorCounter[] {
  if (!labels?.length) return [];
  const seen = new Set<string>();
  return labels.flatMap((label) => {
    const o = vendorOfferings.find(
      (v) => v.name.toLowerCase() === label.trim().toLowerCase(),
    );
    if (!o || seen.has(o.id)) return [];
    seen.add(o.id);
    return [{ id: o.id }];
  });
}

/** Resolve declared catering-category ids into display rows (name/icon),
 *  dropping any id no longer in the platform list. */
export function resolveServiceCategories(
  ids: string[] | undefined,
): PublicVendorProfile["serviceCategories"] {
  if (!ids?.length) return [];
  return ids.flatMap((id) => {
    const c = cateringCategories.find((cat) => cat.id === id);
    return c ? [{ id: c.id, name: c.name, nameHi: c.nameHi, icon: c.icon }] : [];
  });
}

export function resolveVendorCounters(
  counters: VendorCounter[] | undefined,
): PublicVendorProfile["counters"] {
  if (!counters?.length) return [];
  return counters.flatMap((c) => {
    // A paused counter stays in the vendor's record but off every customer
    // surface — same rule a hidden menu section follows.
    if (c.hidden) return [];
    const o = vendorOfferings.find((v) => v.id === c.id);
    if (!o) return [];
    return [
      {
        id: o.id,
        // A vendor-named station reads the same in both languages.
        name: c.name || o.name,
        nameHi: c.name || o.nameHi,
        icon: o.icon,
        price: c.price ?? o.price,
        perPlate: o.perPlate,
        category: o.category,
        items: counterItems(c),
      },
    ];
  });
}

/** The set-menu items a declared counter actually serves: the vendor's own
 *  selection projected back onto the platform list (so order and Hindi names
 *  stay ours) or the full list when they haven't trimmed it, followed by
 *  whatever they added themselves. A vendor-authored item has no translation,
 *  so it reads the same in both languages. */
export function counterItems(c: VendorCounter): AddOnMenuItem[] {
  const platform = addOnMenu(c.id);
  let kept = platform;
  if (c.items) {
    const picked = new Set(c.items);
    kept = platform.filter((m) => picked.has(m.name));
  }
  const extras = (c.extras ?? []).map((e) => ({
    name: e.name,
    nameHi: e.name,
    ...(e.diet ? { diet: e.diet } : {}),
  }));
  const spread = [...kept, ...extras];
  // A counter that resolves to nothing (a platform item renamed out from under
  // a saved pick, say) falls back to the full list rather than reading empty.
  return spread.length ? spread : platform;
}

/** Project a record for the public detail page, or null when the vendor
 *  shouldn't be shown (not live, taken down, or nothing published).
 *  `adminQuotas` — this vendor's entry from `readVendorItemLimits()` — is laid
 *  over the caterer's own `tierItems` so the page shows the numbers the /book
 *  wizard will actually enforce. */
export function toPublicVendorProfile(
  record: LiveVendorRecord,
  gallery: string[],
  adminQuotas?: VendorCourseLimits,
  seller?: SellerDetails,
): PublicVendorProfile | null {
  if (!record.ownerUserId) return null;
  // The customer-visible view: Approved, or the last approved content while
  // a newer edit waits in moderation.
  const r = publishedView(record);
  if (!r || !hasPublicOffering(r)) return null;
  const visible = r.menu.filter((s) => !s.hidden && s.items.length > 0);
  return {
    id: r.id,
    business: r.business,
    city: r.city,
    state: r.state,
    cuisines: r.cuisines,
    about: r.about,
    priceFrom: r.priceFrom,
    ...(r.goldRate ? { goldRate: r.goldRate } : {}),
    image: r.image,
    ...(r.logo ? { logo: r.logo } : {}),
    rating: r.rating,
    reviews: r.reviews,
    ...(r.googleRating ? { googleRating: r.googleRating } : {}),
    ...(r.googleReviews !== undefined ? { googleReviews: r.googleReviews } : {}),
    verified: r.verified,
    ...(seller ? { seller } : {}),
    gallery,
    tiers: effectiveTiers(r.tiers, r.priceFrom),
    menu: visible.flatMap((s) => {
      const cat = menuCategories.find((c) => c.id === s.categoryId);
      if (!cat) return [];
      // The band breakdown travels with the course so the public menu shows
      // the same numbers the /book wizard will enforce — a customer reading
      // "Gold: 5 dishes · ₹260/plate" here gets exactly that in the wizard.
      // Same merge the wizard's feed applies (`assembleMenuCategories`).
      const tierItems = mergeCourseQuotas(
        s.tierItems,
        adminQuotas?.[s.categoryId],
      );
      return [
        {
          categoryId: s.categoryId,
          name: cat.name,
          nameHi: cat.nameHi,
          icon: cat.icon,
          perPlate: s.perPlate,
          ...(tierItems ? { tierItems } : {}),
          ...(s.tierPerPlate && Object.keys(s.tierPerPlate).length
            ? { tierPerPlate: s.tierPerPlate }
            : {}),
          items: s.items,
        },
      ];
    }),
    counters: resolveVendorCounters(r.counters),
    serviceCategories: resolveServiceCategories(r.serviceCategories),
    bainaBoxes: r.bainaBoxes ?? [],
    essentialService: r.essentialService ?? null,
    ...(r.serviceCities?.length ? { serviceCities: r.serviceCities } : {}),
    ...(r.dietaryOffering ? { dietaryOffering: r.dietaryOffering } : {}),
    ...(r.minPax ? { minPax: r.minPax } : {}),
    ...(r.leadHours ? { leadHours: r.leadHours } : {}),
    ...(r.bestFor?.length ? { bestFor: r.bestFor } : {}),
    ...(r.packageName ? { packageName: r.packageName } : {}),
    ...(r.goldSpecialization ? { goldSpecialization: r.goldSpecialization } : {}),
    ...(r.cutleryTier ? { cutleryTier: r.cutleryTier } : {}),
    ...(r.customOfferings?.length ? { customOfferings: r.customOfferings } : {}),
    ...(r.dietarySpecialities?.length ? { dietarySpecialities: r.dietarySpecialities } : {}),
    // Whitelisted, display-only slices: the stall's categories / equipment /
    // cutlery and per-course public terms — never the raw config — and only
    // badges an admin actually GRANTED (no application details/criteria).
    ...publicStallConfig(r.stallConfig),
    ...(r.bainaDetails ? { bainaDetails: r.bainaDetails } : {}),
    ...(r.badges?.granted?.length
      ? { badges: { granted: [...r.badges.granted] } }
      : {}),
  };
}

/** The storefront-safe slice of a vendor's Single Stall config (see
 *  `PublicVendorProfile.stallConfig`). Empty object when nothing to show. */
export function publicStallConfig(
  c: SingleStallConfig | undefined,
): { stallConfig?: PublicStallConfig } {
  if (!c) return {};
  const terms: PublicStallConfig["terms"] = {};
  for (const [key, p] of Object.entries(c.categoryPricing ?? {})) {
    if (p.fixedPerPlate || p.minPaxGuarantee) {
      terms[key] = {
        ...(p.fixedPerPlate ? { fixedPerPlate: p.fixedPerPlate } : {}),
        ...(p.minPaxGuarantee ? { minPaxGuarantee: p.minPaxGuarantee } : {}),
      };
    }
  }
  const out: PublicStallConfig = {
    categories: [...(c.categories ?? [])],
    ...(c.equipment?.length ? { equipment: [...c.equipment] } : {}),
    ...(c.cutlery ? { cutlery: c.cutlery } : {}),
    ...(Object.keys(terms).length ? { terms } : {}),
  };
  return out.categories.length || out.equipment || out.cutlery || out.terms
    ? { stallConfig: out }
    : {};
}

/* ── Validation (PUT /api/vendor/menu) ───────────────────────────────────── */

const CATEGORY_IDS = new Set(menuCategories.map((c) => c.id));
const MAX_SECTIONS = menuCategories.length;
const MAX_ITEMS_PER_SECTION = MAX_COURSE_QUOTA;
/** Signature dishes are all-or-nothing: a vendor features exactly this many, or
 *  none at all (a new vendor with fewer dishes simply skips it). */
const FEATURED_COUNT = 4;
const MAX_CUISINES = 12;
const MAX_BAINA_BOXES = 5;
const MAX_BOX_CUSTOM_SIZES = 4;
const MAX_ESSENTIAL_INCLUDES = 20;
const MAX_SERVICE_CITIES = 20;
const MAX_BEST_FOR = 12;
// Room for every "Also supply" item the homepage advertises (see
// lib/advertisedOfferings.ts) plus a few of the vendor's own.
const MAX_CUSTOM_OFFERINGS = 40;
const MAX_STALL_CATEGORIES = 15;
const MAX_STALL_EQUIPMENT = 20;

const VALID_DIETARY_OFFERINGS = new Set<VendorDietaryOffering>([
  "veg",
  "non-veg",
  "both",
]);
const VALID_CUTLERY_TIERS = new Set<CutleryTierOption>([
  "essential",
  "standard",
  "premium",
  "ultra",
]);
const VALID_BAINA_PACKAGING = new Set<BainaPackagingStyle>([
  "velvet",
  "gold-foil",
  "eco-kraft",
  "brocade",
]);
const VALID_BADGE_KEYS = new Set<RecognitionBadgeKey>([
  "verified",
  "icon",
  "heritage",
]);

const cleanString = (v: unknown, max: number): string =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

const cleanMoney = (v: unknown, max: number): number | null => {
  const n = typeof v === "string" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isFinite(n) || n < 0 || n > max) return null;
  return Math.round(n);
};

/** Allow-list of live-counter / service ids a vendor may declare. */
const OFFERING_IDS = new Set(vendorOfferingIds);

/** Our own photo-serving route — the uploaded-photo half of a dish photo. */
const PHOTO_URL_RE = /^\/api\/vendor\/photo\/[A-Za-z0-9-]{1,64}$/;

/** The default base Baina box size label. */
export const HALF_KG_LABEL = "½ kg";

/** A valid dish / box photo: the vendor's own upload or a pasted https link. */
function isDishPhotoUrl(v: unknown): v is string {
  return typeof v === "string" && (PHOTO_URL_RE.test(v) || isLinkedPhotoUrl(v));
}

/** The photo id inside a `/api/vendor/photo/<id>` URL, or null. */
export function photoIdFromUrl(url: string): string | null {
  return PHOTO_URL_RE.test(url) ? url.split("/").pop()! : null;
}

export interface VendorMenuInput {
  business: string;
  city: string;
  state: string;
  cuisines: string[];
  about?: string;
  priceFrom: number;
  goldRate?: number;
  logo?: string;
  googlePlaceUrl?: string;
  maxCapacity?: number;
  maxEventsPerDay?: number;
  googleRating?: number;
  googleReviews?: number;
  menu: VendorMenuSection[];
  /** Signature dishes — exactly four visible dish names (or none). */
  featured?: string[];
  counters?: VendorCounter[];
  serviceCategories?: string[];
  bainaBoxes?: VendorBainaBox[];
  essentialService?: VendorEssentialService;
  /** Self-selected marketplace tier bands (absent = keep assigned/derived). */
  tiers?: VendorTier[];

  /* ── V2 Extensions ── */
  serviceCities?: string[];
  dietaryOffering?: VendorDietaryOffering;
  gstRate?: VendorGstRate;
  minPax?: number;
  leadHours?: number;
  bestFor?: string[];
  packageName?: string;
  goldSpecialization?: string;
  cutleryTier?: CutleryTierOption;
  customOfferings?: VendorCustomOffering[];
  dietarySpecialities?: string[];
  stallConfig?: SingleStallConfig;
  bainaDetails?: VendorBainaDetails;
  badges?: VendorBadgesState;
  cateringComponents?: CateringComponentsSelection;
  /** Private wizard progress (identity, KYC numbers, step) — never public. */
  onboarding?: VendorOnboardingDraft;
}

type BainaBoxesCheck =
  | { ok: true; value: VendorBainaBox[] }
  | { ok: false; error: string };

/** Validate + normalize a vendor's Baina Box list. Blank rows are dropped; a
 *  named box without a valid ½ kg price is a hard error (it would render
 *  priceless). The 1 kg price and any extra custom sizes (label + price) are
 *  optional — boxes without them sell in ½ kg only. Photos must be our own
 *  photo-serving URLs — ownership is verified by the menu route. Shared by
 *  the registration application route and the dashboard menu save. */
export function cleanBainaBoxes(v: unknown): BainaBoxesCheck {
  const boxes: VendorBainaBox[] = [];
  if (!Array.isArray(v)) return { ok: true, value: boxes };
  const namedBoxes = v.filter((raw) => {
    const b = (raw ?? {}) as Record<string, unknown>;
    return Boolean(cleanString(b.name, 60) || cleanString(b.contents, 200));
  });
  if (namedBoxes.length > MAX_BAINA_BOXES) {
    return {
      ok: false,
      error: `You can offer a maximum of ${MAX_BAINA_BOXES} Baina boxes.`,
    };
  }
  for (const raw of v.slice(0, MAX_BAINA_BOXES)) {
    const b = (raw ?? {}) as Record<string, unknown>;
    const name = cleanString(b.name, 60);
    const contents = cleanString(b.contents, 200);
    if (!name && !contents) continue;
    const price = cleanMoney(b.price, 100000);
    if (!name || price === null || price <= 0) {
      return {
        ok: false,
        error: "Each Baina Box needs a name and a price for its base size.",
      };
    }
    const price1kg = cleanMoney(b.price1kg, 100000);
    const customSizes: VendorBoxSize[] = [];
    for (const rawSize of (Array.isArray(b.customSizes)
      ? b.customSizes
      : []
    ).slice(0, MAX_BOX_CUSTOM_SIZES)) {
      const s = (rawSize ?? {}) as Record<string, unknown>;
      const label = cleanString(s.label, 24);
      const sizePrice = cleanMoney(s.price, 100000);
      const priced = sizePrice !== null && sizePrice > 0;
      if (!label && !priced) continue;
      if (!label || !priced) {
        return {
          ok: false,
          error: "Each custom box size needs a label and a price.",
        };
      }
      customSizes.push({ label, price: sizePrice });
    }
    const photo =
      isDishPhotoUrl(b.photo)
        ? b.photo
        : undefined;
    const sizeLabel = cleanString(b.sizeLabel, 24);
    boxes.push({
      name,
      contents,
      price,
      ...(sizeLabel && sizeLabel !== HALF_KG_LABEL ? { sizeLabel } : {}),
      ...(price1kg !== null && price1kg > 0 ? { price1kg } : {}),
      ...(customSizes.length ? { customSizes } : {}),
      ...(photo ? { photo } : {}),
    });
  }
  return { ok: true, value: boxes };
}

/** Normalize a vendor's Essential Service offer — per-guest rate (0 allowed:
 *  the platform tier starts at ₹0) plus deduped includes. Undefined when it
 *  says nothing. Shared by the application route and the menu save. */
export function cleanEssentialService(
  v: unknown,
): VendorEssentialService | undefined {
  if (!v || typeof v !== "object") return undefined;
  const e = v as Record<string, unknown>;
  const perGuest = cleanMoney(e.perGuest, 10000) ?? 0;
  const seen = new Set<string>();
  const includes = (Array.isArray(e.includes) ? e.includes : [])
    .map((it) => cleanString(it, 60))
    .filter((it) => {
      if (!it || seen.has(it.toLowerCase())) return false;
      seen.add(it.toLowerCase());
      return true;
    })
    .slice(0, MAX_ESSENTIAL_INCLUDES);
  const onRequest = e.onRequest === true && perGuest === 0;
  // Guest-band prices ride only on a per-guest rate, and every band needs a
  // real price (a ₹0 band would book the crew for free).
  const guestTiers =
    perGuest > 0 ? normalizeGuestTiers(e.guestTiers).filter((t) => t.price > 0 && t.price <= 10000) : [];
  return perGuest > 0 || includes.length > 0 || onRequest
    ? {
        perGuest,
        includes,
        ...(onRequest ? { onRequest } : {}),
        ...(guestTiers.length ? { guestTiers } : {}),
      }
    : undefined;
}

/** Keep only known catering-category ids, deduped, in platform order. Shared
 *  by the registration application route and the dashboard menu save. */
export function cleanCateringCategories(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const picked = new Set(
    v.filter((id): id is string => typeof id === "string").map((id) => id.trim()),
  );
  return cateringCategoryIds.filter((id) => picked.has(id));
}

/** Normalize a self-declared Google rating (0–5, one decimal). Returns
 *  undefined for blank / zero / out-of-range so the badge simply doesn't show.
 *  Shared by the registration application route and the dashboard menu save. */
export function cleanGoogleRating(v: unknown): number | undefined {
  const n = typeof v === "string" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isFinite(n) || n <= 0 || n > 5) {
    return undefined;
  }
  return Math.round(n * 10) / 10;
}

/** Normalize a self-declared Google review count (non-negative integer, capped
 *  well above any real caterer's total). Undefined when blank / invalid. */
export function cleanGoogleReviews(v: unknown): number | undefined {
  const n = typeof v === "string" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isFinite(n) || n < 0 || n > 10_000_000) {
    return undefined;
  }
  return Math.floor(n);
}

export function cleanServiceCities(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  const cities: string[] = [];
  for (const raw of v.slice(0, MAX_SERVICE_CITIES)) {
    const city = cleanString(raw, 60);
    if (!city || seen.has(city.toLowerCase())) continue;
    seen.add(city.toLowerCase());
    cities.push(city);
  }
  return cities;
}

export function cleanDietaryOffering(
  v: unknown,
): VendorDietaryOffering | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase() as VendorDietaryOffering;
  return VALID_DIETARY_OFFERINGS.has(s) ? s : undefined;
}

export function cleanBestFor(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  const list: string[] = [];
  for (const raw of v.slice(0, MAX_BEST_FOR)) {
    const item = cleanString(raw, 50);
    if (!item || seen.has(item.toLowerCase())) continue;
    seen.add(item.toLowerCase());
    list.push(item);
  }
  return list;
}

export function cleanCutleryTier(v: unknown): CutleryTierOption | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase() as CutleryTierOption;
  return VALID_CUTLERY_TIERS.has(s) ? s : undefined;
}

export function cleanCustomOfferings(v: unknown): VendorCustomOffering[] {
  if (!Array.isArray(v)) return [];
  const list: VendorCustomOffering[] = [];
  for (const raw of v.slice(0, MAX_CUSTOM_OFFERINGS)) {
    if (!raw || typeof raw !== "object") continue;
    const o = raw as Record<string, unknown>;
    const title = cleanString(o.title, 80);
    const blurb = cleanString(o.blurb, 300);
    if (!title && !blurb) continue;
    const id = cleanString(o.id, 40) || `cust-${randomUUID().slice(0, 8)}`;
    const icon = cleanString(o.icon, 40);
    list.push({
      id,
      title: title || "Custom Offering",
      blurb,
      ...(icon ? { icon } : {}),
    });
  }
  return list;
}

export function cleanStallConfig(v: unknown): SingleStallConfig | undefined {
  if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
  const raw = v as Record<string, unknown>;

  const categories: string[] = [];
  if (Array.isArray(raw.categories)) {
    const seen = new Set<string>();
    for (const cat of raw.categories.slice(0, MAX_STALL_CATEGORIES)) {
      const c = cleanString(cat, 50);
      if (!c || seen.has(c.toLowerCase())) continue;
      seen.add(c.toLowerCase());
      categories.push(c);
    }
  }

  let categoryPricing: SingleStallCategoryPricingMap | undefined = undefined;
  if (
    raw.categoryPricing &&
    typeof raw.categoryPricing === "object" &&
    !Array.isArray(raw.categoryPricing)
  ) {
    const pricingMap: SingleStallCategoryPricingMap = {};
    for (const [key, val] of Object.entries(
      raw.categoryPricing as Record<string, unknown>,
    )) {
      const cleanKey = cleanString(key, 50);
      if (!cleanKey || !val || typeof val !== "object") continue;
      const p = val as Record<string, unknown>;
      const fixedPerPlate = cleanMoney(p.fixedPerPlate, 100000);
      const minPaxGuarantee = cleanMoney(p.minPaxGuarantee, 10000);
      if (fixedPerPlate !== null || minPaxGuarantee !== null) {
        pricingMap[cleanKey] = {
          fixedPerPlate: fixedPerPlate ?? 0,
          minPaxGuarantee: minPaxGuarantee ?? 0,
        };
      }
    }
    if (Object.keys(pricingMap).length > 0) {
      categoryPricing = pricingMap;
    }
  }

  const equipment: string[] = [];
  if (Array.isArray(raw.equipment)) {
    const seen = new Set<string>();
    for (const eq of raw.equipment.slice(0, MAX_STALL_EQUIPMENT)) {
      const e = cleanString(eq, 60);
      if (!e || seen.has(e.toLowerCase())) continue;
      seen.add(e.toLowerCase());
      equipment.push(e);
    }
  }

  const cutlery = cleanString(raw.cutlery, 60);

  // Per-stall dishes: same rules as plated menu dishes (name, diet, price,
  // description, own-photo URL only). Photo ownership is enforced by the route.
  let menus: Record<string, VendorMenuItem[]> | undefined;
  if (raw.menus && typeof raw.menus === "object" && !Array.isArray(raw.menus)) {
    const out: Record<string, VendorMenuItem[]> = {};
    for (const [key, list] of Object.entries(raw.menus as Record<string, unknown>).slice(0, MAX_STALL_CATEGORIES)) {
      const cleanKey = cleanString(key, 50);
      if (!cleanKey || !Array.isArray(list)) continue;
      const items: VendorMenuItem[] = [];
      for (const rawItem of list.slice(0, MAX_ITEMS_PER_SECTION)) {
        const it = (rawItem ?? {}) as Record<string, unknown>;
        const name = cleanString(it.name, 60);
        if (!name) continue;
        const price = cleanMoney(it.price, 100000);
        const desc = cleanString(it.desc, 300);
        const photo = isDishPhotoUrl(it.photo) ? it.photo : undefined;
        items.push({
          name,
          diet: it.diet === "non-veg" ? "non-veg" : "veg",
          ...(price !== null && price > 0 ? { price } : {}),
          ...(desc ? { desc } : {}),
          ...(photo ? { photo } : {}),
        });
      }
      if (items.length) out[cleanKey] = items;
    }
    if (Object.keys(out).length) menus = out;
  }

  if (
    categories.length === 0 &&
    !categoryPricing &&
    equipment.length === 0 &&
    !cutlery &&
    !menus
  ) {
    return undefined;
  }

  return {
    categories,
    ...(categoryPricing ? { categoryPricing } : {}),
    ...(equipment.length ? { equipment } : {}),
    ...(cutlery ? { cutlery } : {}),
    ...(menus ? { menus } : {}),
  };
}

export function cleanBainaDetails(v: unknown): VendorBainaDetails | undefined {
  if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
  const raw = v as Record<string, unknown>;
  const studioName = cleanString(raw.studioName, 80);
  const story = cleanString(raw.story, 1000);
  const minOrderBoxes = cleanMoney(raw.minOrderBoxes, 10000);
  const leadDays = cleanMoney(raw.leadDays, 90);
  const rawPkg =
    typeof raw.packaging === "string" ? raw.packaging.trim().toLowerCase() : "";
  const packaging = VALID_BAINA_PACKAGING.has(rawPkg as BainaPackagingStyle)
    ? (rawPkg as BainaPackagingStyle)
    : undefined;
  const occasions = Array.isArray(raw.occasions)
    ? Array.from(
        new Set(
          raw.occasions
            .map((o) => cleanString(o, 40))
            .filter(Boolean),
        ),
      ).slice(0, 10)
    : [];

  if (
    !studioName &&
    !story &&
    (minOrderBoxes === null || minOrderBoxes <= 0) &&
    (leadDays === null || leadDays <= 0) &&
    !packaging &&
    occasions.length === 0
  ) {
    return undefined;
  }

  return {
    ...(studioName ? { studioName } : {}),
    ...(story ? { story } : {}),
    ...(minOrderBoxes !== null && minOrderBoxes > 0 ? { minOrderBoxes } : {}),
    ...(leadDays !== null && leadDays > 0 ? { leadDays } : {}),
    ...(packaging ? { packaging } : {}),
    ...(occasions.length ? { occasions } : {}),
  };
}

export function cleanCateringComponents(
  v: unknown,
): CateringComponentsSelection | undefined {
  if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
  const raw = v as Record<string, unknown>;
  const counters = raw.counters !== false;
  const extras = raw.extras !== false;
  const essentials = raw.essentials !== false;
  const addons = raw.addons !== false;
  return { counters, extras, essentials, addons };
}

export function cleanBadges(v: unknown): VendorBadgesState | undefined {
  if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
  const raw = v as Record<string, unknown>;

  const applied: RecognitionBadgeKey[] = [];
  if (Array.isArray(raw.applied)) {
    const seen = new Set<RecognitionBadgeKey>();
    for (const key of raw.applied) {
      if (typeof key === "string") {
        const k = key.trim().toLowerCase() as RecognitionBadgeKey;
        if (VALID_BADGE_KEYS.has(k) && !seen.has(k)) {
          seen.add(k);
          applied.push(k);
        }
      }
    }
  }

  const granted: RecognitionBadgeKey[] = [];
  if (Array.isArray(raw.granted)) {
    const seen = new Set<RecognitionBadgeKey>();
    for (const key of raw.granted) {
      if (typeof key === "string") {
        const k = key.trim().toLowerCase() as RecognitionBadgeKey;
        if (VALID_BADGE_KEYS.has(k) && !seen.has(k)) {
          seen.add(k);
          granted.push(k);
        }
      }
    }
  }

  const applications: VendorBadgeApplication[] = [];
  if (Array.isArray(raw.applications)) {
    for (const app of raw.applications.slice(0, 10)) {
      if (!app || typeof app !== "object") continue;
      const a = app as Record<string, unknown>;
      const badgeKey =
        typeof a.badgeKey === "string"
          ? (a.badgeKey.trim().toLowerCase() as RecognitionBadgeKey)
          : null;
      if (!badgeKey || !VALID_BADGE_KEYS.has(badgeKey)) continue;
      const appliedAt =
        cleanString(a.appliedAt, 40) || new Date().toISOString();
      const statusRaw =
        typeof a.status === "string" ? a.status.trim().toLowerCase() : "";
      const status: VendorBadgeApplication["status"] =
        statusRaw === "approved" || statusRaw === "rejected"
          ? statusRaw
          : "applied";

      const criteria: Record<string, boolean> = {};
      if (a.criteria && typeof a.criteria === "object") {
        for (const [ck, cv] of Object.entries(
          a.criteria as Record<string, unknown>,
        )) {
          const k = cleanString(ck, 60);
          if (k && typeof cv === "boolean") criteria[k] = cv;
        }
      }

      const details: Record<string, string> = {};
      if (a.details && typeof a.details === "object") {
        for (const [dk, dv] of Object.entries(
          a.details as Record<string, unknown>,
        )) {
          const k = cleanString(dk, 60);
          const val = cleanString(dv, 300);
          if (k && val) details[k] = val;
        }
      }

      applications.push({
        badgeKey,
        appliedAt,
        status,
        ...(Object.keys(criteria).length ? { criteria } : {}),
        ...(Object.keys(details).length ? { details } : {}),
      });
    }
  }

  if (
    applied.length === 0 &&
    granted.length === 0 &&
    applications.length === 0
  ) {
    return undefined;
  }

  return {
    applied,
    granted,
    ...(applications.length ? { applications } : {}),
  };
}

/** Reconcile a validated menu against the bands the caterer actually sells.
 *  Run by the save route once the record's final tiers are known — validation
 *  alone can't do it, because the tiers may come from the admin's review
 *  decision or the existing record rather than this request. Three repairs, all
 *  of which fix a way the stored menu could otherwise lie to customers:
 *
 *    1. Band data for a band they don't sell is dropped, so an old "Platinum: 6"
 *       can't come back to life unseen the day their bands change.
 *    2. A dish's band list is narrowed to those bands, and dropped entirely when
 *       it covers all of them ("served everywhere" stays implicit).
 *    3. A band's dish quota is capped at the dishes actually available on that
 *       band — asking a guest for 6 dishes out of 4 leaves the course forever
 *       incomplete and can block the whole order. Capping to 0 is meaningful and
 *       correct: no dishes on that band means the course isn't served there. */
export function pruneMenuBands(
  menu: VendorMenuSection[],
  bands: VendorTier[],
): VendorMenuSection[] {
  return menu.map((s) => {
    const items: VendorMenuItem[] = s.items.map((it) => {
      const tiers = pruneDishTiers(it.tiers, bands);
      // Identity only when both are undefined — an untouched dish stays as-is.
      if (tiers === it.tiers) return it;
      const dish = { ...it };
      delete dish.tiers;
      return tiers ? { ...dish, tiers } : dish;
    });
    const pruned = pruneTierMap(s.tierItems, bands);
    const tierItems = pruned
      ? (Object.fromEntries(
          Object.entries(pruned).map(([tier, n]) => [
            tier,
            Math.min(
              n,
              items.filter((it) => dishOnTier(it, tier as VendorTier)).length,
            ),
          ]),
        ) as Partial<Record<VendorTier, number>>)
      : undefined;
    const tierPerPlate = pruneTierMap(s.tierPerPlate, bands);
    const next: VendorMenuSection = { ...s, items };
    // Rebuilt rather than spread over: a band the caterer no longer sells has
    // to leave the record, not merely be overwritten where it overlaps.
    delete next.tierItems;
    delete next.tierPerPlate;
    if (tierItems) next.tierItems = tierItems;
    if (tierPerPlate) next.tierPerPlate = tierPerPlate;
    return next;
  });
}

type Check = { ok: true; value: VendorMenuInput } | { ok: false; error: string };

/** Validate + normalize the body of PUT /api/vendor/menu. */
export function validateVendorMenuInput(body: Record<string, unknown>): Check {
  const business = cleanString(body.business, 80);
  if (business.length < 2) {
    return { ok: false, error: "Business name is required." };
  }
  const city = cleanString(body.city, 60);
  if (!city) return { ok: false, error: "City is required." };
  const state = cleanString(body.state, 60);

  const cuisines = Array.isArray(body.cuisines)
    ? body.cuisines
        .map((c) => cleanString(c, 30))
        .filter(Boolean)
        .slice(0, MAX_CUISINES)
    : [];

  const about = cleanString(body.about, 500);

  const priceFrom = cleanMoney(body.priceFrom, 100000);
  if (priceFrom === null) {
    return { ok: false, error: "Base per-plate price must be a valid amount." };
  }

  const goldRate = cleanMoney(body.goldRate, 100000);
  // Logo: the vendor's own upload (ownership checked by the menu route) or a
  // pasted https link. Google Maps link: https only, kept for the reviewer.
  const logo = isDishPhotoUrl(body.logo) ? body.logo : undefined;
  const googlePlaceUrl = cleanGooglePlaceUrl(body.googlePlaceUrl);

  // Capacity limits — optional; kept only when a positive value is supplied.
  const maxCapacity = cleanMoney(body.maxCapacity, 100000);
  const maxEventsPerDay = cleanMoney(body.maxEventsPerDay, 100);

  // Vendor-declared Google reputation — optional; only kept when a valid,
  // positive rating is supplied (the count without a rating shows nothing).
  const googleRating = cleanGoogleRating(body.googleRating);
  const googleReviews = googleRating
    ? cleanGoogleReviews(body.googleReviews)
    : undefined;

  if (!Array.isArray(body.menu) || body.menu.length > MAX_SECTIONS) {
    return { ok: false, error: "Invalid menu." };
  }
  const seen = new Set<string>();
  const menu: VendorMenuSection[] = [];
  for (const raw of body.menu) {
    const s = (raw ?? {}) as Record<string, unknown>;
    const categoryId = cleanString(s.categoryId, 30);
    if (!CATEGORY_IDS.has(categoryId)) {
      return { ok: false, error: `Unknown menu category "${categoryId}".` };
    }
    if (seen.has(categoryId)) continue; // ignore duplicates
    seen.add(categoryId);

    const perPlate = cleanMoney(s.perPlate, 10000);
    if (perPlate === null) {
      return { ok: false, error: "Per-plate price must be a valid amount." };
    }
    if (!Array.isArray(s.items) || s.items.length > MAX_ITEMS_PER_SECTION) {
      return { ok: false, error: "Too many dishes in one category." };
    }
    const items: VendorMenuItem[] = [];
    for (const rawItem of s.items) {
      const it = (rawItem ?? {}) as Record<string, unknown>;
      const name = cleanString(it.name, 60);
      if (!name) continue;
      const diet: DietType = it.diet === "non-veg" ? "non-veg" : "veg";
      // Dish photos must be our own photo URLs; ownership is verified by the
      // route (it strips references to photos the vendor doesn't own).
      const photo =
        isDishPhotoUrl(it.photo)
          ? it.photo
          : undefined;
      // Per-delicacy price — kept only when a positive amount is supplied; the
      // Single-Stall requirement below rejects the save if any visible plated
      // dish is left without one.
      const price = cleanMoney(it.price, 100000);
      // Bands this dish is served on. Unknown values are dropped; an empty
      // result is stored as "no restriction" rather than "served nowhere" —
      // `pruneMenuBands` below then drops any list that covers every band the
      // caterer sells, so "everywhere" stays implicit.
      const itemTiers = parseTiers(it.tiers);
      const desc = cleanString(it.desc, 300);
      items.push({
        name,
        diet,
        ...(photo ? { photo } : {}),
        ...(price !== null && price > 0 ? { price } : {}),
        ...(itemTiers.length ? { tiers: itemTiers } : {}),
        ...(desc ? { desc } : {}),
      });
    }
    // The vendor's own per-band dish quota for this course. Only the three
    // known bands are read, each clamped to a sane count; `0` is meaningful
    // ("I don't serve this course on that band") so it survives, while a blank
    // / invalid entry is simply dropped back to the platform number.
    const tierItems: Partial<Record<VendorTier, number>> = {};
    const rawTierItems = (s.tierItems ?? {}) as Record<string, unknown>;
    for (const tier of TIER_ORDER) {
      const n = cleanMoney(rawTierItems[tier], MAX_ITEMS_PER_SECTION);
      if (n !== null) tierItems[tier] = n;
    }

    // The caterer's own per-plate rate for this course on a band. Blank / 0
    // drops back to the flat `perPlate`, so pricing a band apart is opt-in.
    const tierPerPlate: Partial<Record<VendorTier, number>> = {};
    const rawTierRates = (s.tierPerPlate ?? {}) as Record<string, unknown>;
    for (const tier of TIER_ORDER) {
      const n = cleanMoney(rawTierRates[tier], 10000);
      if (n !== null && n > 0) tierPerPlate[tier] = n;
    }

    menu.push({
      categoryId,
      perPlate,
      items,
      ...(s.hidden === true ? { hidden: true } : {}),
      ...(Object.keys(tierItems).length ? { tierItems } : {}),
      ...(Object.keys(tierPerPlate).length ? { tierPerPlate } : {}),
      // Single Stall menu style. Only "varied" is stored — "fixed" is the
      // platform default, so an absent value already reads right.
      ...(s.menuType === "varied" ? { menuType: "varied" as const } : {}),
    });
  }

  // Signature dishes — exactly four of the vendor's own dish names (or none).
  // Each must match a dish in a non-hidden section (i.e. one customers can see);
  // unknown / duplicate names are dropped, and the chosen order is preserved.
  const visibleDishNames = new Set(
    menu.filter((s) => !s.hidden).flatMap((s) => s.items.map((it) => it.name)),
  );
  const featured: string[] = [];
  if (Array.isArray(body.featured)) {
    const seenFeatured = new Set<string>();
    for (const raw of body.featured) {
      const name = cleanString(raw, 60);
      if (!name || seenFeatured.has(name) || !visibleDishNames.has(name)) continue;
      seenFeatured.add(name);
      featured.push(name);
    }
  }
  if (featured.length !== 0 && featured.length !== FEATURED_COUNT) {
    return {
      ok: false,
      error: `Feature exactly ${FEATURED_COUNT} signature dishes from your menu, or none at all.`,
    };
  }

  // Live counters & services — each must be a known platform offering; an
  // optional own-price overrides the platform default. Duplicates are dropped.
  // `items` narrows the counter's platform set menu to what this vendor serves:
  // only names on that menu survive, and picking all of them (or none) is
  // stored as "the whole list" so the default stays implicit. `extras` are the
  // vendor's own additions — free text, so they're length-capped, de-duped, and
  // never allowed to shadow a platform item name.
  const counters: VendorCounter[] = [];
  if (Array.isArray(body.counters)) {
    const seenCounters = new Set<string>();
    for (const raw of body.counters.slice(0, OFFERING_IDS.size)) {
      const c = (raw ?? {}) as Record<string, unknown>;
      const id = cleanString(c.id, 30);
      if (!OFFERING_IDS.has(id) || seenCounters.has(id)) continue;
      seenCounters.add(id);
      const price = cleanMoney(c.price, 1_000_000);
      const setMenu = addOnMenu(id);
      const allowed = new Set(setMenu.map((m) => m.name));
      const picked = Array.isArray(c.items)
        ? Array.from(
            new Set(
              c.items
                .slice(0, allowed.size)
                .map((n) => cleanString(n, 80))
                .filter((n) => allowed.has(n)),
            ),
          )
        : [];

      // A service lists inclusions, which carry no veg / non-veg mark.
      const isService =
        vendorOfferings.find((o) => o.id === id)?.category === "service";
      const extras: VendorCounterExtra[] = [];
      if (Array.isArray(c.extras)) {
        const seenExtras = new Set(allowed);
        for (const rawExtra of c.extras.slice(0, MAX_COUNTER_EXTRAS)) {
          const e = (rawExtra ?? {}) as Record<string, unknown>;
          const name = cleanString(e.name, 80);
          if (!name || seenExtras.has(name)) continue;
          seenExtras.add(name);
          extras.push({
            name,
            ...(isService ? {} : { diet: e.diet === "non-veg" ? "non-veg" : "veg" }),
          });
        }
      }

      // Ticking every platform item is the default, so it isn't stored — unless
      // the vendor added their own, where "all of ours plus theirs" has to be
      // told apart from a later platform item joining the list. An empty pick
      // is stored (the vendor serves only their own) but never one that would
      // leave the counter with nothing on it.
      const pin =
        Array.isArray(c.items) &&
        picked.length + extras.length > 0 &&
        (picked.length < allowed.size || extras.length > 0);
      const ownName = cleanString(c.name, 60);
      const platformName = vendorOfferings.find((o) => o.id === id)?.name;
      counters.push({
        id,
        ...(ownName && ownName !== platformName ? { name: ownName } : {}),
        ...(price ? { price } : {}),
        ...(c.hidden === true ? { hidden: true } : {}),
        ...(pin ? { items: picked } : {}),
        ...(extras.length ? { extras } : {}),
      });
    }
  }

  // Self-selected marketplace tiers — unknown values dropped, canonical order.
  // An empty selection is omitted so the route's assigned/existing fallback
  // (and ultimately the price-derived default) still applies.
  const tiers = parseTiers(body.tiers);

  // Baina Boxes + Essential Service — via the shared cleaners (also used by
  // the registration application route).
  const boxesCheck = cleanBainaBoxes(body.bainaBoxes);
  if (!boxesCheck.ok) return boxesCheck;
  const bainaBoxes = boxesCheck.value;
  const essentialService = cleanEssentialService(body.essentialService);

  // Catering categories — the customer-facing offering types the vendor
  // serves, exactly as they declared them (unknown ids dropped, platform
  // order). Never inferred from builder content: a leftover box list or crew
  // offer must not quietly enlist the vendor in a service they didn't pick.
  const declared = new Set(cleanCateringCategories(body.serviceCategories));
  const serviceCategories = cateringCategoryIds.filter((id) =>
    declared.has(id),
  );

  const serviceCities = cleanServiceCities(body.serviceCities);
  const dietaryOffering = cleanDietaryOffering(body.dietaryOffering);
  const gstRate = isVendorGstRate(body.gstRate) ? body.gstRate : undefined;
  const minPax = cleanMoney(body.minPax, 10000);
  const leadHours = cleanMoney(body.leadHours, 1000);
  const bestFor = cleanBestFor(body.bestFor);
  const packageName = cleanString(body.packageName, 80);
  const goldSpecialization = cleanString(body.goldSpecialization, 80);
  const cutleryTier = cleanCutleryTier(body.cutleryTier);
  const customOfferings = cleanCustomOfferings(body.customOfferings);
  const dietarySpecialities = cleanDietarySpecialities(body.dietarySpecialities, dietaryOffering);
  const stallConfig = cleanStallConfig(body.stallConfig);
  const bainaDetails = cleanBainaDetails(body.bainaDetails);
  // Vendors may apply for badges but never grant them — see stripBadgeGrants.
  const badges = stripBadgeGrants(cleanBadges(body.badges));
  const onboarding = cleanOnboardingDraft(body.onboarding);
  const cateringComponents = cleanCateringComponents(body.cateringComponents);

  return {
    ok: true,
    value: {
      business,
      city,
      state,
      cuisines,
      about,
      priceFrom,
      ...(goldRate ? { goldRate } : {}),
      ...(logo ? { logo } : {}),
      ...(googlePlaceUrl ? { googlePlaceUrl } : {}),
      ...(maxCapacity ? { maxCapacity } : {}),
      ...(maxEventsPerDay ? { maxEventsPerDay } : {}),
      ...(googleRating ? { googleRating } : {}),
      ...(googleReviews !== undefined ? { googleReviews } : {}),
      menu,
      ...(featured.length ? { featured } : {}),
      ...(counters.length ? { counters } : {}),
      ...(serviceCategories.length ? { serviceCategories } : {}),
      ...(bainaBoxes.length ? { bainaBoxes } : {}),
      ...(essentialService ? { essentialService } : {}),
      ...(tiers.length ? { tiers } : {}),
      ...(serviceCities.length ? { serviceCities } : {}),
      ...(dietaryOffering ? { dietaryOffering } : {}),
      ...(gstRate !== undefined ? { gstRate } : {}),
      ...(minPax !== null && minPax > 0 ? { minPax } : {}),
      ...(leadHours !== null && leadHours > 0 ? { leadHours } : {}),
      ...(bestFor.length ? { bestFor } : {}),
      ...(packageName ? { packageName } : {}),
      ...(goldSpecialization ? { goldSpecialization } : {}),
      ...(cutleryTier ? { cutleryTier } : {}),
      ...(customOfferings.length ? { customOfferings } : {}),
      ...(dietarySpecialities.length ? { dietarySpecialities } : {}),
      ...(stallConfig ? { stallConfig } : {}),
      ...(bainaDetails ? { bainaDetails } : {}),
      ...(badges ? { badges } : {}),
      ...(cateringComponents ? { cateringComponents } : {}),
      ...(onboarding ? { onboarding } : {}),
    },
  };
}

/* ── Onboarding draft, badges & moderation (vendor saves / admin review) ──── */

const KYC_ID_RE = /^KYC-[A-Z0-9]{1,16}$/;
const ONBOARDING_DOC_KEYS: OnboardingDocKey[] = ["gst", "pan", "aadhaar", "fssai", "cheque", "upiQr"];

/** Shape-check the wizard's private progress block. Lenient by design (drafts
 *  save half-filled forms) — the strict checks run on Submit. */
export function cleanOnboardingDraft(
  v: unknown,
): VendorOnboardingDraft | undefined {
  if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
  const raw = v as Record<string, unknown>;
  const ownerName = cleanString(raw.ownerName, 80);
  const phone = cleanString(raw.phone, 20).replace(/[^\d+]/g, "");
  const gstNumber = cleanString(raw.gstNumber, 20)
    .replace(/\s/g, "")
    .toUpperCase()
    .slice(0, 15);
  const panNumber = cleanString(raw.panNumber, 20)
    .replace(/\s/g, "")
    .toUpperCase()
    .slice(0, 10);
  const aadhaarNumber = cleanString(raw.aadhaarNumber, 20)
    .replace(/\D/g, "")
    .slice(0, 12);
  const fssaiNumber = cleanString(raw.fssaiNumber, 20)
    .replace(/\D/g, "")
    .slice(0, 14);
  const payout = cleanPayoutAccount(raw.payout);
  const docs: VendorOnboardingDraft["docs"] = {};
  const rawDocs = (raw.docs ?? {}) as Record<string, unknown>;
  for (const key of ONBOARDING_DOC_KEYS) {
    const d = (rawDocs[key] ?? null) as Record<string, unknown> | null;
    const id = d ? cleanString(d.id, 24) : "";
    if (!KYC_ID_RE.test(id)) continue;
    docs[key] = { id, fileName: cleanString(d?.fileName, 120) || key };
  }
  const intIn = (n: unknown, lo: number, hi: number) =>
    typeof n === "number" && Number.isInteger(n) && n >= lo && n <= hi
      ? n
      : undefined;
  const step = intIn(raw.step, 1, 6);
  const maxPhase = intIn(raw.maxPhase, 0, 5);
  const goldRate = cleanMoney(raw.goldRate, 100000);
  const branch = (VENDOR_ONBOARDING_BRANCHES as readonly unknown[]).includes(raw.branch)
    ? (raw.branch as VendorOnboardingBranch)
    : undefined;
  const section = typeof raw.section === "string" && /^[5-7][A-H]$/.test(raw.section) ? raw.section : undefined;

  const out: VendorOnboardingDraft = {
    ...(ownerName ? { ownerName } : {}),
    ...(phone ? { phone } : {}),
    ...(gstNumber ? { gstNumber } : {}),
    ...(panNumber ? { panNumber } : {}),
    ...(aadhaarNumber ? { aadhaarNumber } : {}),
    ...(fssaiNumber ? { fssaiNumber } : {}),
    ...(payout ? { payout } : {}),
    ...(Object.keys(docs).length ? { docs } : {}),
    ...(step !== undefined ? { step } : {}),
    ...(maxPhase !== undefined ? { maxPhase } : {}),
    ...(branch ? { branch } : {}),
    ...(section ? { section } : {}),
    ...(goldRate ? { goldRate } : {}),
  };
  return Object.keys(out).length ? out : undefined;
}

/** Vendor-supplied badge state with every admin-only decision removed: nothing
 *  is granted and every application reads "applied". Grants only ever come
 *  from the admin moderation route ({@link applyBadgeDecision}). */
export function stripBadgeGrants(
  b: VendorBadgesState | undefined,
): VendorBadgesState | undefined {
  if (!b) return undefined;
  const applications = (b.applications ?? []).map((a) => ({
    ...a,
    status: "applied" as const,
  }));
  if (!b.applied.length && !applications.length) return undefined;
  return {
    applied: b.applied,
    granted: [],
    ...(applications.length ? { applications } : {}),
  };
}

export type BadgeDecision = "grant" | "reject" | "revoke";

/** Admin decision on one recognition badge. Granting / rejecting settles the
 *  vendor's open application for it; revoking removes a past grant. */
export function applyBadgeDecision(
  current: VendorBadgesState | undefined,
  key: RecognitionBadgeKey,
  decision: BadgeDecision,
): VendorBadgesState {
  const base: VendorBadgesState = current ?? { applied: [], granted: [] };
  const granted = new Set(base.granted);
  if (decision === "grant") granted.add(key);
  else granted.delete(key);
  const settled =
    decision === "grant" ? "approved" : decision === "reject" ? "rejected" : null;
  const applications = (base.applications ?? []).map((a) =>
    settled && a.badgeKey === key && a.status === "applied"
      ? { ...a, status: settled as VendorBadgeApplication["status"] }
      : a,
  );
  return {
    applied:
      decision === "reject"
        ? base.applied.filter((k) => k !== key)
        : base.applied,
    granted: [...VALID_BADGE_KEYS].filter((k) => granted.has(k)),
    ...(applications.length ? { applications } : {}),
  };
}

/** The public-facing content of a record (see {@link VendorPublishedSnapshot}). */
export function toPublishedSnapshot(
  r: LiveVendorRecord,
): VendorPublishedSnapshot {
  /* eslint-disable @typescript-eslint/no-unused-vars */
  const {
    id,
    ownerUserId,
    ownerEmail,
    rating,
    reviews,
    verified,
    tiers,
    moderation,
    createdAt,
    updatedAt,
    onboarding,
    approvedSnapshot,
    badges,
    contentReview,
    blockedDates,
    stallNoticeDays,
    sameDayCutoff,
    gstRate,
    ...content
  } = r;
  /* eslint-enable @typescript-eslint/no-unused-vars */
  return content;
}

/** JSON with object keys sorted at every level — records read back from
 *  Postgres `jsonb` come with their keys reordered, so plain JSON.stringify
 *  can't tell "unchanged" from "changed". */
function stableJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableJson).join(",")}]`;
  if (v && typeof v === "object") {
    return `{${Object.keys(v as Record<string, unknown>)
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableJson((v as Record<string, unknown>)[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v) ?? "null";
}

/** Does `next` change anything customers can see compared with `prev`? */
export function publicContentChanged(
  prev: LiveVendorRecord,
  next: LiveVendorRecord,
): boolean {
  return (
    stableJson(toPublishedSnapshot(prev)) !==
    stableJson(toPublishedSnapshot(next))
  );
}

/** Admin-facing names for the public content fields (see `changedPublicFields`). */
const CONTENT_FIELD_LABEL: Record<string, string> = {
  business: "Business name",
  city: "City",
  state: "State",
  cuisines: "Cuisines",
  about: "About",
  priceFrom: "Starting price",
  image: "Cover photo",
  menu: "Menu & prices",
  featured: "Featured dishes",
  counters: "Counters",
  serviceCategories: "Services offered",
  bainaBoxes: "Baina Boxes",
  essentialService: "Essential Service",
  serviceCities: "Service cities",
  dietaryOffering: "Veg / non-veg",
  minPax: "Minimum guests",
  maxCapacity: "Max capacity",
  maxEventsPerDay: "Events per day",
  leadHours: "Notice period",
  bestFor: "Best for",
  packageName: "Package name",
  goldSpecialization: "Gold specialisation",
  cutleryTier: "Cutlery",
  customOfferings: "Custom offerings",
  dietarySpecialities: "Special diets",
  stallConfig: "Single Stall setup",
  bainaDetails: "Baina Box details",
  cateringComponents: "Feast components",
  googleRating: "Google rating",
  googleReviews: "Google reviews",
};

/** What a pending edit changes against the content customers still see —
 *  admin-readable field names ("Menu & prices", "About"…), in field order. */
export function changedPublicFields(
  live: VendorPublishedSnapshot,
  next: LiveVendorRecord,
): string[] {
  const a = live as Record<string, unknown>;
  const b = toPublishedSnapshot(next) as Record<string, unknown>;
  const keys = Array.from(new Set([...Object.keys(a), ...Object.keys(b)]));
  return keys
    .filter((k) => stableJson(a[k]) !== stableJson(b[k]))
    .map((k) => CONTENT_FIELD_LABEL[k] ?? k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase()));
}

/**
 * Moderation state for a vendor-side save (menu PUT, card photo upload).
 *
 *   • First save: live at once when the vendor's KYC application is already
 *     Verified, otherwise Pending.
 *   • An admin takedown (Hidden) sticks until an admin restores it.
 *   • A save that changes nothing customers see (wizard progress, KYC numbers,
 *     identical content) keeps the current state.
 *   • A real edit to an Approved vendor re-queues it as Pending but keeps the
 *     approved content live via `approvedSnapshot`; further edits while still
 *     Pending keep that same snapshot.
 */
export function nextModerationState(
  existing: LiveVendorRecord | null,
  next: LiveVendorRecord,
  verified: boolean,
): Pick<LiveVendorRecord, "moderation" | "approvedSnapshot"> {
  if (!existing) {
    return { moderation: verified ? "Approved" : "Pending" };
  }
  if (existing.moderation === "Hidden") return { moderation: "Hidden" };
  if (!publicContentChanged(existing, next)) {
    return {
      moderation: existing.moderation ?? "Pending",
      ...(existing.approvedSnapshot
        ? { approvedSnapshot: existing.approvedSnapshot }
        : {}),
    };
  }
  if (existing.moderation === "Approved") {
    return {
      moderation: "Pending",
      approvedSnapshot: toPublishedSnapshot(existing),
    };
  }
  return {
    moderation: "Pending",
    ...(existing.approvedSnapshot
      ? { approvedSnapshot: existing.approvedSnapshot }
      : {}),
  };
}

/**
 * What customers should see for a vendor record, or `null` when it must not
 * appear anywhere. EVERY customer-facing reader (catalog listing, public
 * profile, /book wizard feed) should project through this:
 *
 *   • Approved → the record itself.
 *   • Pending with an `approvedSnapshot` (a live vendor's edit awaiting
 *     review) → the last approved content, with live identity / rating /
 *     verified / tier fields, presented as Approved.
 *   • Anything else (new vendor awaiting review, Hidden) → null.
 */
export function publishedView(r: LiveVendorRecord): LiveVendorRecord | null {
  const view = approvedView(r);
  return view && applyContentReview(view);
}

/** {@link publishedView} before admin-disapproved stalls & dishes are taken
 *  out — the roster needs it to keep dish ids index-based over the whole
 *  section (see `assembleMenuCategories`). */
function approvedView(r: LiveVendorRecord): LiveVendorRecord | null {
  if (r.moderation === "Approved") return r;
  if (r.moderation !== "Pending" || !r.approvedSnapshot || !r.verified) {
    return null;
  }
  return {
    ...r.approvedSnapshot,
    // Item marks always come from the live record, so a disapproval also
    // reaches the approved content still on show during a pending edit.
    ...(r.contentReview ? { contentReview: r.contentReview } : {}),
    id: r.id,
    ...(r.ownerUserId ? { ownerUserId: r.ownerUserId } : {}),
    ...(r.ownerEmail ? { ownerEmail: r.ownerEmail } : {}),
    rating: r.rating,
    reviews: r.reviews,
    verified: r.verified,
    ...(r.tiers ? { tiers: r.tiers } : {}),
    ...(r.badges ? { badges: r.badges } : {}),
    // GST on food is always the vendor's current pick — never an older
    // snapshot's (snapshots taken before the picker carry none → 18%).
    ...(r.gstRate !== undefined ? { gstRate: r.gstRate } : {}),
    // Calendar settings are operational, never in the snapshot — always live,
    // so a same-day notice or a day off applies during a pending edit too.
    ...(r.blockedDates ? { blockedDates: r.blockedDates } : {}),
    ...(r.stallNoticeDays != null ? { stallNoticeDays: r.stallNoticeDays } : {}),
    ...(r.sameDayCutoff ? { sameDayCutoff: r.sameDayCutoff } : {}),
    moderation: "Approved",
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

/* ── Item-level moderation (single stalls & dishes) ──────────────────────── */

const reviewNameKey = (name: string) => name.trim().toLowerCase();

function hasRejections(
  review: VendorContentReview | undefined,
): review is VendorContentReview {
  return Boolean(
    review &&
      (Object.keys(review.stalls ?? {}).length ||
        Object.keys(review.dishes ?? {}).length),
  );
}

/**
 * A menu section's dishes customers may see, each with its index in the FULL
 * section (roster dish ids are index-based), or `null` when the whole section
 * comes off because every Single Stall publishing into it was disapproved.
 * A disapproved stall also takes out the dishes only it contributed — a dish
 * another, still-approved stall in the same course also lists stays.
 */
export function reviewedItems(
  r: Pick<LiveVendorRecord, "stallConfig" | "contentReview">,
  s: VendorMenuSection,
): { item: VendorMenuItem; index: number }[] | null {
  const items = s.items.map((item, index) => ({ item, index }));
  const review = r.contentReview;
  if (!hasRejections(review)) return items;
  const stalls = (r.stallConfig?.categories ?? []).filter(
    (c) => stallMenuId(c) === s.categoryId,
  );
  const rejected = stalls.filter((c) => review.stalls?.[c]);
  if (stalls.length && rejected.length === stalls.length) return null;
  const dishesOf = (ids: string[]) =>
    ids.flatMap((c) => (r.stallConfig?.menus?.[c] ?? []).map((it) => reviewNameKey(it.name)));
  const kept = new Set(dishesOf(stalls.filter((c) => !review.stalls?.[c])));
  const dropped = new Set(dishesOf(rejected).filter((n) => !kept.has(n)));
  return items.filter(
    ({ item }) =>
      !dropped.has(reviewNameKey(item.name)) &&
      !review.dishes?.[dishReviewKey(s.categoryId, item.name)],
  );
}

/** A record with its admin-disapproved stalls and dishes taken out of the
 *  menu and the Single Stall config — what every customer surface reads. */
export function applyContentReview(r: LiveVendorRecord): LiveVendorRecord {
  const review = r.contentReview;
  if (!hasRejections(review)) return r;
  const menu = r.menu.flatMap((s) => {
    const kept = reviewedItems(r, s);
    return kept?.length ? [{ ...s, items: kept.map((k) => k.item) }] : [];
  });
  const cfg = r.stallConfig;
  const stallOk = (c: string) => !review.stalls?.[c];
  const stallConfig: SingleStallConfig | undefined = cfg && {
    ...cfg,
    categories: cfg.categories.filter(stallOk),
    ...(cfg.categoryPricing
      ? {
          categoryPricing: Object.fromEntries(
            Object.entries(cfg.categoryPricing).filter(([c]) => stallOk(c)),
          ),
        }
      : {}),
    ...(cfg.menus
      ? {
          menus: Object.fromEntries(
            Object.entries(cfg.menus)
              .filter(([c]) => stallOk(c))
              .map(([c, list]) => [
                c,
                list.filter((it) => !review.dishes?.[dishReviewKey(stallMenuId(c), it.name)]),
              ]),
          ),
        }
      : {}),
  };
  return { ...r, menu, ...(stallConfig ? { stallConfig } : {}) };
}

export type ContentReviewTarget =
  | { kind: "stall"; stallId: string }
  | { kind: "dish"; courseId: string; name: string };

/** `contentReview` after an admin approves or disapproves one stall / dish
 *  (`undefined` once nothing is disapproved any more). */
export function applyContentDecision(
  review: VendorContentReview | undefined,
  target: ContentReviewTarget,
  decision: "approve" | "reject",
  reason?: string,
): VendorContentReview | undefined {
  const field = target.kind === "stall" ? "stalls" : "dishes";
  const key =
    target.kind === "stall" ? target.stallId : dishReviewKey(target.courseId, target.name);
  const marks = { ...(review?.[field] ?? {}) };
  if (decision === "reject") {
    marks[key] = {
      ...(reason?.trim() ? { reason: reason.trim().slice(0, 300) } : {}),
      at: new Date().toISOString(),
    };
  } else {
    delete marks[key];
  }
  const next: VendorContentReview = { ...(review ?? {}), [field]: marks };
  if (!Object.keys(next.stalls ?? {}).length) delete next.stalls;
  if (!Object.keys(next.dishes ?? {}).length) delete next.dishes;
  return Object.keys(next).length ? next : undefined;
}

/* ── Save reconciliation (PUT /api/vendor/menu) ──────────────────────────── */

/** Fields a save may clear by sending them empty. The validator omits empty
 *  values, so without this a vendor deleting their LAST box / counter / crew
 *  offer saw it come back (the save merges over the stored record). */
const CLEARABLE_FIELDS = [
  "counters",
  "bainaBoxes",
  "essentialService",
  "featured",
  "customOfferings",
  "dietarySpecialities",
  "bestFor",
  "logo",
  "googlePlaceUrl",
  "goldRate",
] as const satisfies readonly (keyof LiveVendorRecord)[];

/** Builder data owned by each service — dropped from an onboarding save when
 *  the vendor deselects that service, so nothing filled in for a service they
 *  no longer offer lingers on their listing. */
function serviceOwnedFields(categories: string[]): (keyof LiveVendorRecord)[] {
  const has = (id: string) => categories.includes(id);
  const out: (keyof LiveVendorRecord)[] = [];
  if (!has("baina-box")) out.push("bainaBoxes", "bainaDetails");
  if (!has("single-stall")) out.push("stallConfig");
  if (!has("full-catering") && !has("live-stall")) out.push("counters");
  if (!has("full-catering") && !has("essential")) out.push("essentialService");
  if (!has("full-catering")) out.push("goldRate");
  return out;
}

/**
 * Reconcile a saved record against what this save actually sent:
 *  • a clearable field present in the body but empty after validation is
 *    removed (the vendor cleared it);
 *  • an onboarding-wizard save (it carries `onboarding`) with a declared
 *    service selection drops the builder data of every service not selected.
 * Pure — returns a new record.
 */
export function reconcileSavedFields(
  record: LiveVendorRecord,
  body: Record<string, unknown>,
  value: Partial<VendorMenuInput>,
): LiveVendorRecord {
  const next: Record<string, unknown> = { ...record };
  for (const key of CLEARABLE_FIELDS) {
    if (key in body && !(key in value)) delete next[key];
  }
  const fromWizard = body.onboarding !== undefined && body.onboarding !== null;
  const declared = value.serviceCategories ?? [];
  if (fromWizard && declared.length) {
    for (const key of serviceOwnedFields(declared)) delete next[key];
  }
  return next as unknown as LiveVendorRecord;
}
