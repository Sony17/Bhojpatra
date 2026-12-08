"use client";

import { LineIcon } from "@/components/glyphs";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { photoNeedsUnoptimized, stallCoverPhoto } from "@/lib/photoLinks";
import { useLang } from "@/lib/i18n";
import {
  useSessionStatus,
  partnerMemberships,
  refreshSession,
  type PartnerRole,
} from "@/lib/session";
import { isSelfReferral, isPhoneSelfReferral } from "@/lib/referral";
import { isValidEmail } from "@/lib/validate";
import {
  DEFAULT_REFERRAL_RATES,
  customerPercentFor,
  type ReferralRates,
} from "@/lib/referralRates";
import LoginGate from "@/components/auth/LoginGate";
import StallTypePicker from "@/components/booking/StallTypePicker";
import StepDone from "@/components/booking/shared/StepDone";
import SectionHead from "@/components/booking/shared/SectionHead";
import EventBar, {
  type EventField,
} from "@/components/booking/shared/EventBar";
import StepExtras from "@/components/booking/shared/StepExtras";
import CheckoutPanel from "@/components/booking/shared/CheckoutPanel";
import type { SellerDetails } from "@/lib/sellerDetails";
import EssentialsPicker from "@/components/booking/EssentialsPicker";
import {
  WizardHero,
  ProgressRail,
} from "@/components/booking/shared/WizardChrome";
import { fetchVenueById } from "@/lib/venues";
import { downloadInvoice, type InvoiceData } from "@/lib/invoice";
import {
  ORDER_PAYMENT_LABELS,
  type OrderPaymentMethod,
} from "@/lib/orderPayment";
import {
  emiOptionsForEvent,
  buildEmiPlan,
  formatEmiPlanText,
  type EmiPlan,
} from "@/lib/emi";
import {
  cities,
  addOns,
  menuCategories,
  servingTimeLabel,
  isLiveStallCategory,
  customOrderLeadDays,
  vendorListings,
  dummyDishPhoto,
  type MenuCategory,
  type CategoryItem,
  type Coupon,
  type VendorListing,
  type StallTerms,
  type AddOn,
  listingOfferings,
} from "@/lib/data";
import { slugifyName } from "@/lib/bookings";
import {
  readStallDraft,
  writeStallDraft,
  clearStallDraft,
  patchStallDraft,
  stripConsumedStallParams,
  type StallItemMap as ItemMap,
} from "@/lib/stallDraft";
import { useLocations, OTHER_LOCATION_ID } from "@/lib/locations";
import { useAllVendorsStatus, type VendorsPayload } from "@/lib/useAllVendors";
import {
  sellsOnSingleStall,
  stallTypesOfCourses,
  vendorsWithStallCourses,
} from "@/lib/vendorStorefront";
import {
  stallTypeCounts,
  stallTypeById,
  toStallTypeId,
} from "@/lib/stallTypes";
import type { StallTileImages } from "@/lib/stallTileImages";
import {
  readStoredLocation,
  markManualLocation,
  LOCATION_CHANGED_EVENT,
  type StoredLocation,
} from "@/lib/detectedLocation";
import {
  useOccasions,
  occasionLeadFor,
  OTHER_OCCASION_ID,
  type OccasionOption,
} from "@/lib/occasions";
import { useServices } from "@/lib/services";
import { vendorEssentialPackage } from "@/lib/vendorListingRules";
import {
  readStallVendorExtras,
  stallExtrasFor,
  stallExtrasTotal,
  type StallVendorExtrasLoad,
  type VendorExtraRow,
} from "@/lib/stallExtras";
import type { VendorEssentialService } from "@/lib/vendorMenus";
import type { ServicePackage } from "@/lib/data";
import {
  serviceRate,
  serviceTotal as serviceChargeFor,
} from "@/lib/servicePricing";
import { BackLink, Button, DietMark, useErrorDialog, useToast } from "@/components/ui";
import {
  availabilityLoadFailureSpec,
  bookingFailureSpec,
  couponsLoadFailureSpec,
  menuLoadFailureSpec,
  networkFailure,
  statusCheckFailureSpec,
  vendorsRosterFailureSpec,
  type FailureInfo,
} from "@/lib/failureDialogs";
import type { ErrorDialogSpec } from "@/components/ui/ErrorDialog";
import { useBookingBarDock } from "@/lib/bookingBar";
import {
  DEFAULT_SAME_DAY_CUTOFF,
  formatCutoff,
  stallNoticeProblem,
} from "@/lib/stallNotice";
import {
  availabilityFor,
  takenMeals,
  unavailableDates,
} from "@/lib/vendorAvailability";
import {
  VendorAvailabilitySheet,
  unavailableText,
  useVendorAvailability,
} from "@/components/booking/VendorAvailability";
import { useHideChatFab, useHideMobileFooter } from "@/lib/mobileChrome";
import { displayDishName } from "@/lib/dishName";
import { inr, money, perPlateCost } from "@/lib/money";
import {
  STALL_MIN_GUESTS,
  MAX_GUESTS,
  ADVANCE_RATE,
  computeOrderTotals,
  DEFAULT_VENDOR_GST_RATE,
  gstLabel,
  type VendorGstRate,
  bookingRef,
  daysUntil,
  formatEventDate,
  isoAfterDays,
} from "@/lib/bookingPricing";
import {
  getBookingSalt,
  bookingSaltFor,
  rotateBookingSalt,
} from "@/lib/bookingSalt";
import {
  PREF_BOTH,
  dishAllowed,
  fixedSpreadFits,
  kitchenFitsSplit,
  resolveNonVeg,
  splitSummary,
  type NonVegCount,
} from "@/lib/dietSplit";

/* ─── Constants ──────────────────────────────────────────────────────── */
// Menu (1) · Details (2) · Confirm (3). Deliberately shorter than the tiered
// wizard at /book: a Single Stall order is one vendor's own menu, so there is
// no package to choose and no per-course vendor shopping. Which stall is not a
// step either — that choice happens on the Brands page, which already lists
// every stall with its photos, ratings, filters and full menu; the wizard is
// entered from a brand's "Book Now" and opens straight on that stall's menu.
// Menu → Extras & Essentials (one page, both optional) → Review.
const TOTAL_STEPS = 3;
/** Brief action feedback in the stall flow (~3s). */
const STALL_ACTION_TOAST_MS = 3000;

// Where a guest picks their stall: the Brands catalogue, lensed to the Single
// Stall category. Every entry point into this flow that doesn't already name a
// vendor sends them here first.
const BRANDS_HREF = "/vendors?category=single-stall";

// The order is stored under the platform's "custom" plan — the same id the
// tiered wizard used for its single-stall path, so every downstream consumer
// (admin console, My Bookings, invoices, the server's lead-time backstop)
// keeps working unchanged.
const STALL_PACKAGE_ID = "custom";
/** No service package until the guest chooses one (see `serviceId`). */
const DEFAULT_STALL_SERVICE_ID = "";

type Lang = "en" | "hi";
type City = (typeof cities)[number];

/** A `?vendor=` id we can't resolve to a brand, made readable for the
 *  "brand not found" notice ("awadhi-royal" → "Awadhi Royal"). */
function prettifyVendorId(id: string): string {
  const words = id
    .split(/[-_]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1));
  return words.length ? words.join(" ") : id;
}

/** A brand name reduced to a slug, tolerating the catalog listing's trailing
 *  "Caterers" — how a catalogue id with no booking-menu record under it is
 *  bridged to its wizard counterpart ("Awadhi Royal Caterers" ↔ "Awadhi Royal"). */
function brandKey(name: string): string {
  return slugifyName(name).replace(/-caterers$/, "");
}

/** Curated seed listings — city-agnostic in every roster (they stand in for
 *  the platform's own network); only live vendors cook locally. */
const SEED_LISTING_IDS = new Set(vendorListings.map((v) => v.id));

/** One course a stall publishes, with that stall's dishes for it. */
interface StallCourse {
  id: string;
  name: string;
  nameHi: string;
  icon: string;
  /** The stall's per-plate rate for this course. On a fixed menu that IS the
   *  price — one rate for the whole spread. On a varied one it's the fallback
   *  for a dish the vendor didn't price individually. */
  perPlate: number;
  items: CategoryItem[];
  live: boolean;
  /** How the vendor sells this course, set in their dashboard. `"fixed"` — a
   *  set menu: every dish comes, the guest customises nothing, and the course
   *  bills at `perPlate`. `"varied"` — the guest picks delicacies and pays for
   *  each. Anything the vendor never answered reads as fixed. */
  fixed: boolean;
  /** The vendor's own Single Stall terms for this course (minimum guests,
   *  notice), straight from `/api/menu`. Absent when the vendor set none. */
  terms?: StallTerms;
}

/** A bookable stall — one vendor, collapsed across every course they publish. */
/** One course as the cart lists it (see `cartMenu`). */
interface CartCourse {
  id: string;
  name: string;
  fixed: boolean;
  perPlate: number;
  items: { id: string; name: string; photo?: string; price: number }[];
}

interface StallOption {
  id: string;
  name: string;
  image: string;
  rating: number;
  reviews: number;
  /** Shown when the stall has no reviews of its own yet. */
  googleRating?: number;
  live: boolean;
  pinned: boolean;
  city?: string;
  courses: StallCourse[];
  /** Cheapest way into this stall — the "from" price on its card. A set-menu
   *  course enters at its own per-plate rate (the whole spread), a varied one
   *  at its cheapest dish. */
  fromPrice: number;
  dishCount: number;
  /** Every course this stall runs is a set menu, so the card can say so and
   *  price per plate rather than per dish. */
  allFixed: boolean;
  /** Verified statutory details for the checkout "Sold by" card. */
  seller?: SellerDetails;
  /** The vendor's GST on food (18 / 5 / 0), as set at onboarding. */
  gstRate: VendorGstRate;
}

/** The price of one dish on a VARIED course: the vendor's own per-delicacy
 *  price, or their course per-plate rate when they didn't price it separately.
 *  "Pay only for what you select" — there is no package base underneath.
 *  Meaningless on a fixed course, which charges `perPlate` for the whole
 *  spread however many dishes it holds — use `coursePrice` for that. */
function dishPrice(item: CategoryItem, course: StallCourse): number {
  return item.price ?? course.perPlate;
}

/** What one course adds to the per-plate, given the guest's picks. A fixed
 *  course is all-or-nothing at its own rate; a varied one bills dish by dish. */
function coursePrice(course: StallCourse, picks: string[]): number {
  if (course.fixed) {
    // A fixed course only bills once the guest has taken the stall's course at
    // all — `picks` carries its whole dish list the moment they do.
    return picks.length > 0 ? course.perPlate : 0;
  }
  return course.items
    .filter((it) => picks.includes(it.id))
    .reduce((s, it) => s + dishPrice(it, course), 0);
}

/** Event details a deep link carries (Hero booking bar, a brand page's "book
 *  this stall", a partner's share link). Pure, so the server render and the
 *  first client render seed identical state — no default → URL swap. */
interface StallQuery {
  occasionId?: string;
  customOccasion?: string;
  eventDate?: string;
  cityId?: string;
  customCity?: string;
  venue?: string;
  guests?: number;
  pendingVendorId?: string;
  /** "" clears a stale type when a `?vendor=` hand-off carries none. */
  counterType?: string;
  referralCode?: string;
  /** `?service=` from a Book button on /service-packages; "" = no service. */
  serviceId?: string;
  /** `?addons=a,b` from a Book button on /event-essentials. */
  addOnIds?: string[];
}

function parseStallQuery(sp: URLSearchParams): StallQuery {
  const q: StallQuery = {};
  const occ = sp.get("occasion");
  const occName = sp.get("occName")?.trim();
  if (occ === OTHER_OCCASION_ID || occName) {
    q.occasionId = OTHER_OCCASION_ID;
    if (occName) q.customOccasion = occName;
  } else if (occ) {
    q.occasionId = occ;
  }
  const date = sp.get("date");
  if (date) q.eventDate = date;
  const city = sp.get("city");
  const loc = sp.get("loc")?.trim();
  if (city === OTHER_LOCATION_ID || loc) {
    q.cityId = OTHER_LOCATION_ID;
    if (loc) q.customCity = loc;
  } else if (city) {
    q.cityId = city;
  }
  const venueParam = sp.get("venue");
  if (venueParam) q.venue = venueParam;
  const g = Number(sp.get("guests"));
  if (g >= STALL_MIN_GUESTS && g <= MAX_GUESTS) q.guests = Math.round(g);
  // A brand page hands off its vendor — resolved once the roster loads, which
  // drops the guest straight onto the menu builder for that stall.
  const vendorParam = sp.get("vendor")?.trim();
  if (vendorParam) q.pendingVendorId = vendorParam;
  // Returning from the Brands catalog keeps the stall type, so a guest who
  // backs out of a stall lands on the type they were browsing, not step one.
  // It also narrows the stall's menu to that stall — so a new `?vendor=`
  // hand-off with no type (a brand page's Book Now) clears a stale one.
  const counterParam = toStallTypeId(sp.get("counter")?.trim() ?? "");
  if (counterParam) q.counterType = counterParam;
  else if (vendorParam) q.counterType = "";
  const ref = sp.get("ref");
  if (ref) q.referralCode = ref.trim().toUpperCase();
  // Book buttons on /service-packages and /event-essentials send the guest
  // here with their pick already in the basket.
  const service = sp.get("service")?.trim();
  if (service) q.serviceId = service === "none" ? "" : service;
  const extras = (sp.get("addons") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((id) => addOns.some((a) => a.id === id));
  if (extras.length) q.addOnIds = extras;
  return q;
}

/* ─── Component ──────────────────────────────────────────────────────── */
export default function StallBookingWizard({
  tileImages,
  initialMenu,
  initialVendors,
  initialSearch = "",
}: {
  /** Admin-set stall-type tile photos (see lib/stallTileImages). */
  tileImages: StallTileImages;
  /** Server snapshot of `/api/menu` — the roster paints on the first frame. */
  initialMenu?: MenuCategory[] | null;
  /** Server snapshot of `/api/vendors` (catalog listings + stall briefs). */
  initialVendors?: VendorsPayload | null;
  /** The request's query string, so URL-carried event details seed state. */
  initialSearch?: string;
}) {
  const initialQuery = useMemo(
    () => parseStallQuery(new URLSearchParams(initialSearch)),
    [initialSearch],
  );
  // `?pick=1` ("See all stall types") — read once from the server-passed query,
  // not from window.location: the URL effect strips the param, and React's
  // dev double-run of mount effects would otherwise re-read a draft with no
  // `pick` left in the URL and resume the saved stall over the grid.
  const forcePick = useRef(
    new URLSearchParams(initialSearch).get("pick") === "1",
  );
  // The stall the saved draft held, known the moment the draft is read — the
  // `?vendor=` hand-off below runs in the same commit as the rehydrate, before
  // its `setStallId` lands, and must not mistake "same stall" for "new stall"
  // (which wiped the guest's courses and sent them back to step 1).
  const draftStallRef = useRef("");
  // Per-browser booking salt — see lib/bookingSalt.ts. Re-keyed to the account
  // once the session is known (below), so two people on one browser never
  // share a booking id.
  const [bookingSalt, setBookingSalt] = useState(getBookingSalt);
  const { lang, t } = useLang();
  const { toast } = useToast();
  const actionToast = useCallback(
    (
      message: string,
      tone: "default" | "success" | "error" = "success",
    ) => toast(message, { tone, durationMs: STALL_ACTION_TOAST_MS }),
    [toast],
  );
  const flashBrands = useCallback(
    (detail?: string) =>
      actionToast(
        detail
          ? t(`Opening brands — ${detail}`, `ब्रांड्स खोले जा रहे हैं — ${detail}`)
          : t("Opening brands…", "ब्रांड्स खोले जा रहे हैं…"),
        "default",
      ),
    [actionToast, t],
  );
  const { showError } = useErrorDialog();
  const dockRef = useBookingBarDock<HTMLDivElement>();
  useHideMobileFooter();
  const sessionStatus = useSessionStatus();
  const hydrated = useRef(false);
  // Flips in the same batch as the rehydrated draft, so the persist effect
  // first runs on the restored state. Gating it on the ref alone let it write
  // the mount-time defaults over the saved draft on the very first pass (seen
  // on in-app navigation: a saved add-on vanished on arrival).
  const [draftReady, setDraftReady] = useState(false);
  // Back from "Create an account" at checkout: reopen on payment, not the cart.
  const [resumePay, setResumePay] = useState(false);

  const brandsBaseHref = BRANDS_HREF;

  const [step, setStep] = useState<number>(1);

  // Step 1 — the chosen stall (one vendor for the whole order).
  const [stallId, setStallId] = useState<string>("");
  // A `?vendor=` hand-off from a brand page, held until the live roster loads.
  const [pendingVendorId, setPendingVendorId] = useState<string>(
    initialQuery.pendingVendorId ?? "",
  );
  const [missingBrand, setMissingBrand] = useState<string>("");
  // The stall TYPE (a counter id) the guest picked on the way in. Purely a
  // browsing lens — it narrows the Brands catalog, never the stall's own menu.
  const [counterType, setCounterType] = useState<string>(
    initialQuery.counterType ?? "",
  );

  // Every "back to the Brands page" link keeps the stall type in hand, so a
  // guest who changes their mind about the caterer stays inside the type they
  // chose instead of being dropped back into the whole catalogue.
  const brandsHref = counterType
    ? `${brandsBaseHref}&counter=${encodeURIComponent(counterType)}`
    : brandsBaseHref;

  // Step 2 — the stall's own menu.
  const [activeCat, setActiveCat] = useState<number>(0);
  const [categoryItems, setCategoryItems] = useState<ItemMap>({});

  // Step 3 — event details.
  const [occasionId, setOccasionId] = useState<string>(
    initialQuery.occasionId ?? "",
  );
  const [customOccasion, setCustomOccasion] = useState<string>(
    initialQuery.customOccasion ?? "",
  );
  const [guests, setGuests] = useState<number>(initialQuery.guests ?? 100);
  const [eventDate, setEventDate] = useState<string>(
    initialQuery.eventDate ?? "",
  );
  // A tapped "Before you continue" blocker — EventBar scrolls to that field.
  const [briefFocus, setBriefFocus] = useState<{
    field: EventField;
    nonce: number;
  } | null>(null);
  const focusBrief = (field: EventField) =>
    setBriefFocus((prev) => ({ field, nonce: (prev?.nonce ?? 0) + 1 }));
  // Wider screens edit the brief inline, so the cart's "Edit" reveals it there.
  const [cartEventOpen, setCartEventOpen] = useState(false);
  const [mealTime, setMealTime] = useState<string>("");
  const [eventTime, setEventTime] = useState<string>("");
  const [foodPreference, setFoodPreference] = useState<string>("");
  // Craft-my-plate: the guest's dialled-in non-veg count for a "Both" event.
  // Only ever read through `nonVegGuests` below — `foodPreference` is what
  // decides a pure-veg / all-non-veg plate, so the two can't contradict.
  const [nonVegMix, setNonVegMix] = useState<NonVegCount>(null);
  // THE split every diet filter below reads — derived, so it re-clamps for
  // free when the head-count moves and can never disagree with the label.
  const nonVegGuests = useMemo<NonVegCount>(
    () => resolveNonVeg(foodPreference, nonVegMix, guests),
    [foodPreference, nonVegMix, guests],
  );
  const [cityId, setCityId] = useState<string>(initialQuery.cityId ?? "");
  const [customCity, setCustomCity] = useState<string>(
    initialQuery.customCity ?? "",
  );
  const [venue, setVenue] = useState<string>(initialQuery.venue ?? "");
  const [venueFee, setVenueFee] = useState<number>(0);
  // Every extra the guest ticked, as saved. What the order actually carries is
  // `selectedAddOns` below — these narrowed to what this stall offers.
  const [addOnPicks, setSelectedAddOns] = useState<string[]>(
    initialQuery.addOnIds ?? [],
  );
  // add-on id → the catalogue vendor running it. A Single Stall order keeps one
  // vendor per counter (the whole point is a single kitchen per line item).
  const [addOnVendor, setAddOnVendor] = useState<Record<string, string>>({});
  // Optional feast-wide service package (crew, buffet setup). Unlike the tiered
  // flow this is not mandatory — a single stall often needs nothing extra.
  const platformServices = useServices();
  // Essentials open on "No Service": a crew package is a large, optional
  // line (₹10,000 for 100 guests on Package A — a third of a small stall
  // bill), so it only joins the order when the guest picks one themselves
  // (or a /service-packages "Book" link carried `?service=`). "" = none.
  const [serviceId, setServiceId] = useState<string>(
    initialQuery.serviceId ?? DEFAULT_STALL_SERVICE_ID,
  );

  // Step 3 — confirm.
  const [couponInput, setCouponInput] = useState<string>("");
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponError, setCouponError] = useState<string>("");
  const [confirming, setConfirming] = useState<boolean>(false);
  const [confirmError, setConfirmError] = useState<string>("");
  const [confirmed, setConfirmed] = useState<boolean>(false);
  // What the server decided about the order (never assumed client-side).
  const [orderStatus, setOrderStatus] = useState<"Pending" | "Confirmed">(
    "Pending",
  );
  // A manual UPI/QR transfer was reported — Pending until the team checks it.
  const [paymentVerifying, setPaymentVerifying] = useState<boolean>(false);
  // A heads-up for the success screen when the post-payment status read failed.
  const [statusAttention, setStatusAttention] = useState<ErrorDialogSpec | undefined>();
  // Set once the order exists server-side (checkout opened / order placed):
  // from then on the booking id is frozen — the payment is bound to it.
  const [orderPlaced, setOrderPlaced] = useState<boolean>(false);
  // Coupon offers from the admin Coupon Manager (the server re-validates any
  // code at order time). Starts empty — the static seed codes may be switched
  // off in admin, so they must never flash up as if they were live.
  const [liveCoupons, setLiveCoupons] = useState<Coupon[]>([]);
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [paymentRef, setPaymentRef] = useState<string>("");
  const [customerName, setCustomerName] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState<string>("");
  const [customerEmail, setCustomerEmail] = useState<string>("");
  const [payMethod, setPayMethod] = useState<OrderPaymentMethod>("UPI");
  const [emiCount, setEmiCount] = useState<number>(1);

  // Referral attribution — same rules as the tiered wizard.
  const [referralCode, setReferralCode] = useState<string>("");
  const [referrerName, setReferrerName] = useState<string>("");
  const [referrerType, setReferrerType] = useState<string>("");
  const [referrerPhone, setReferrerPhone] = useState<string>("");
  const [referralRates, setReferralRates] = useState<ReferralRates>(
    DEFAULT_REFERRAL_RATES,
  );

  // Single Stall offers the admin's occasion list minus the big functions
  // they marked "Feast only" (Wedding & its ceremonies by default), plus the
  // Single-Stall-only small functions. Whether Wedding is bookable here is the
  // admin's call (Settings → Occasions → "Feast only"), not this component's;
  // a Feast-only id carried in by a link is re-chosen (see occasionOffered).
  const occasionList = useOccasions({ singleStall: true });
  // The feast flows' list — only to NAME a Feast-only occasion a link carried
  // in (`?occasion=wedding`), so the guest is told why it must be re-chosen.
  const feastOccasionList = useOccasions();
  const locations = useLocations();

  const resolveOccasion = (id: string): OccasionOption | undefined => {
    if (!id) return undefined;
    if (id === OTHER_OCCASION_ID) {
      const name = customOccasion.trim();
      return name ? { id, name, nameHi: name } : undefined;
    }
    return occasionList.find((o) => o.id === id);
  };
  const resolveCity = (id: string): City | undefined => {
    if (!id) return undefined;
    if (id === OTHER_LOCATION_ID) {
      const name = customCity.trim();
      return name ? { id, name, nameHi: name } : undefined;
    }
    return locations.find((c) => c.id === id) ?? cities.find((c) => c.id === id);
  };

  /* ─── Effects ──────────────────────────────────────────────────────── */

  // Scroll to top on step transitions.
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  }, [step]);

  // Rehydrate a persisted draft BEFORE the URL effect below, so a fresh deep
  // link still overrides a stale draft while a plain return resumes the order.
  useEffect(() => {
    const d = readStallDraft();
    if (d) {
      // Clamped: drafts saved under the old four-step flow may say step 4.
      if (typeof d.step === "number" && !forcePick.current)
        setStep(Math.min(TOTAL_STEPS, Math.max(1, d.step)));
      if (d.stallId && !forcePick.current) {
        setStallId(d.stallId);
        draftStallRef.current = d.stallId;
      }
      if (typeof d.activeCat === "number") setActiveCat(d.activeCat);
      if (d.categoryItems) setCategoryItems(d.categoryItems);
      if (d.occasionId) setOccasionId(d.occasionId);
      if (d.customOccasion) setCustomOccasion(d.customOccasion);
      if (typeof d.guests === "number") setGuests(d.guests);
      if (d.eventDate) setEventDate(d.eventDate);
      if (d.mealTime) setMealTime(d.mealTime);
      if (d.eventTime) setEventTime(d.eventTime);
      if (d.foodPreference) setFoodPreference(d.foodPreference);
      if (typeof d.nonVegMix === "number") setNonVegMix(d.nonVegMix);
      if (d.venue) setVenue(d.venue);
      if (typeof d.venueFee === "number") setVenueFee(d.venueFee);
      if (d.selectedAddOns) setSelectedAddOns(d.selectedAddOns);
      if (d.addOnVendor) setAddOnVendor(d.addOnVendor);
      // A saved "" is a deliberate "no service" — keep it, don't re-default.
      if (typeof d.serviceId === "string") setServiceId(d.serviceId);
      if (d.counter && toStallTypeId(d.counter)) setCounterType(toStallTypeId(d.counter));
      if (d.checkoutStage === "pay" && d.step === TOTAL_STEPS && !forcePick.current)
        setResumePay(true);
    }
    hydrated.current = true;
    setDraftReady(true);
  }, []);

  // Prefill from the query string — the Hero booking bar, a brand page's "book
  // this stall", or a partner's share link. The same values already seeded the
  // initial state; re-applied here so they win over a rehydrated draft.
  // Read from the server-passed query (not window.location): the URL is
  // tidied of these one-shot params below, and React's dev double-run of mount
  // effects must still see them.
  useEffect(() => {
    const q = initialQuery;
    if (q.occasionId) setOccasionId(q.occasionId);
    if (q.customOccasion) setCustomOccasion(q.customOccasion);
    if (q.eventDate) setEventDate(q.eventDate);
    if (q.cityId) setCityId(q.cityId);
    if (q.customCity) setCustomCity(q.customCity);
    if (q.venue) setVenue(q.venue);
    if (q.guests) setGuests(q.guests);
    if (q.pendingVendorId) setPendingVendorId(q.pendingVendorId);
    if (q.counterType !== undefined) setCounterType(q.counterType);
    if (q.referralCode) setReferralCode(q.referralCode);
    // A Book button's pick joins whatever the saved draft already holds.
    if (q.serviceId !== undefined) setServiceId(q.serviceId);
    const extras = q.addOnIds;
    if (extras) {
      setSelectedAddOns((prev) => [...new Set([...prev, ...extras])]);
    }
    if (q.serviceId || extras) {
      actionToast(
        t(
          "Added to your booking — pick a stall to continue.",
          "आपकी बुकिंग में जोड़ा गया — आगे बढ़ने के लिए स्टॉल चुनें।",
        ),
      );
    }
    // `?pick=1` ("See all stall types") lands on the stall-type grid even when
    // a saved draft already holds a stall — the rest of the draft is kept.
    if (forcePick.current) {
      setStallId("");
      setPendingVendorId("");
      setStep(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist the draft on every change (once the rehydrate above has run) —
  // but never once the order is placed: `finishOrder` cleared it, and a late
  // write (any brief field settling on the success screen) would put the
  // booked order back in the header cart.
  useEffect(() => {
    if (!draftReady || confirmed) return;
    writeStallDraft({
      step,
      stallId,
      activeCat,
      categoryItems,
      occasionId,
      customOccasion,
      guests,
      eventDate,
      mealTime,
      eventTime,
      foodPreference,
      nonVegMix,
      venue,
      venueFee,
      selectedAddOns: addOnPicks,
      addOnVendor,
      serviceId,
      counter: counterType,
    });
  }, [
    step,
    stallId,
    activeCat,
    categoryItems,
    occasionId,
    customOccasion,
    guests,
    eventDate,
    mealTime,
    eventTime,
    foodPreference,
    nonVegMix,
    venue,
    venueFee,
    addOnPicks,
    addOnVendor,
    serviceId,
    counterType,
    draftReady,
    confirmed,
  ]);

  // When the URL didn't pass a city, reuse the detected / persisted one.
  useEffect(() => {
    const sp = new URLSearchParams(initialSearch);
    if (sp.get("city") || sp.get("loc")) return;
    const stored = readStoredLocation();
    if (!stored?.cityId) return;
    setCityId(stored.cityId);
    if (stored.customCity) setCustomCity(stored.customCity);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Resolve a venue passed by id to its name + booking fee.
  useEffect(() => {
    const venueParam = new URLSearchParams(initialSearch).get("venue");
    if (!venueParam) return;
    let active = true;
    fetchVenueById(venueParam).then((v) => {
      if (!active || !v) return;
      setVenue(v.name);
      setVenueFee(v.price);
      setCityId((c) => c || v.city);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A deep link's event details are one-shot: applied above, then saved in the
  // draft. Left in the address bar they would be re-applied on every return —
  // the sign-up page's "Continue your booking" (`?next=` = this URL), a reload
  // — and `?vendor=` would re-run the brand hand-off, resetting the order to
  // the menu step. Tidy them away so a return resumes the saved draft (step,
  // courses, extras, service). `ref` stays: the referral isn't in the draft.
  useEffect(() => {
    const url = new URL(window.location.href);
    const tidied = stripConsumedStallParams(url.searchParams);
    if (tidied === url.searchParams.toString()) return;
    window.history.replaceState(
      null,
      "",
      `${url.pathname}${tidied ? `?${tidied}` : ""}${url.hash}`,
    );
  }, []);

  // Keep the header's location bar and this wizard's city in lockstep.
  useEffect(() => {
    if (!cityId) return;
    const custom = cityId === OTHER_LOCATION_ID ? customCity.trim() : undefined;
    if (cityId === OTHER_LOCATION_ID && !custom) return;
    const stored = readStoredLocation();
    if (stored?.cityId === cityId && (stored.customCity ?? "") === (custom ?? ""))
      return;
    markManualLocation(cityId, custom);
  }, [cityId, customCity]);

  useEffect(() => {
    function onChanged(e: Event) {
      const d = (e as CustomEvent<StoredLocation>).detail;
      if (!d?.cityId) return;
      setCityId(d.cityId);
      setCustomCity(d.cityId === OTHER_LOCATION_ID ? (d.customCity ?? "") : "");
    }
    window.addEventListener(LOCATION_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(LOCATION_CHANGED_EVENT, onChanged);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/referral-settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: ReferralRates | null) => {
        if (active && d) setReferralRates(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const ownMemberships = useMemo(
    () => partnerMemberships(sessionStatus ?? null),
    [sessionStatus],
  );

  useEffect(() => {
    const code = referralCode.trim();
    if (!code || isSelfReferral(code, ownMemberships)) {
      setReferrerName("");
      setReferrerType("");
      setReferrerPhone("");
      return;
    }
    let active = true;
    fetch(`/api/partners?code=${encodeURIComponent(code)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        const p = data?.partner;
        setReferrerName(p?.name ?? "");
        setReferrerType(p?.type ?? "");
        setReferrerPhone(p?.phone ?? "");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [referralCode, ownMemberships]);

  const pickOccasionId = useCallback(
    (id: string) => {
      setOccasionId(id);
      if (id === OTHER_OCCASION_ID) {
        actionToast(
          t("Type your occasion below.", "नीचे अपना अवसर लिखें।"),
          "default",
        );
      } else if (id) {
        actionToast(t("Occasion updated.", "अवसर अपडेट किया गया।"));
      }
    },
    [actionToast, t],
  );

  const customOccasionToast = useRef("");
  useEffect(() => {
    if (occasionId !== OTHER_OCCASION_ID) {
      customOccasionToast.current = "";
      return;
    }
    const name = customOccasion.trim();
    if (!name) return;
    const handle = window.setTimeout(() => {
      if (name === customOccasionToast.current) return;
      customOccasionToast.current = name;
      actionToast(t("Occasion updated.", "अवसर अपडेट किया गया।"));
    }, 700);
    return () => window.clearTimeout(handle);
  }, [customOccasion, occasionId, actionToast, t]);

  // Prefill contact from the signed-in account / last booking.
  useEffect(() => {
    if (!sessionStatus) return;
    if (sessionStatus.name) setCustomerName((n) => n || sessionStatus.name!);
    if (sessionStatus.email) setCustomerEmail((e) => e || sessionStatus.email!);
    // The mobile given at sign-up / saved on My Profile.
    if (sessionStatus.phone) setCustomerPhone((p) => p || sessionStatus.phone!);
  }, [sessionStatus]);

  // Tie the booking id to the account: a different account signing in on this
  // browser gets a fresh salt. Never once the order exists server-side or
  // money has moved — the id a payment is bound to is final.
  useEffect(() => {
    const owner = sessionStatus?.email;
    if (!owner || paidAmount > 0 || orderPlaced) return;
    const salt = bookingSaltFor(owner);
    if (salt !== bookingSalt) setBookingSalt(salt);
  }, [sessionStatus?.email, paidAmount, orderPlaced, bookingSalt]);

  const [couponsLoadFailed, setCouponsLoadFailed] = useState(false);
  const [couponNonce, setCouponNonce] = useState(0);
  useEffect(() => {
    let active = true;
    setCouponsLoadFailed(false);
    fetch("/api/coupons/public")
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((d: { coupons?: Coupon[] } | null) => {
        if (active && Array.isArray(d?.coupons)) setLiveCoupons(d.coupons);
      })
      // Remembered so a code that "doesn't look right" can say the offers
      // never loaded, rather than blaming the guest's typing.
      .catch(() => {
        if (!active) return;
        setCouponsLoadFailed(true);
        showError(
          couponsLoadFailureSpec({ t, retry: () => setCouponNonce((n) => n + 1) }),
        );
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [couponNonce]);

  // Dropping offline mid-booking is the commonest way a payment goes wrong —
  // tell them as it happens (and when it's back), before they tap Pay.
  useEffect(() => {
    const off = () =>
      toast(
        t(
          "You're offline — your picks are saved on this page. Reconnect before you pay.",
          "आप ऑफ़लाइन हैं — आपकी चुनी चीज़ें इसी पेज पर सेव हैं। भुगतान से पहले फिर कनेक्ट करें।",
        ),
        { tone: "error" },
      );
    const on = () => toast(t("Back online.", "फिर ऑनलाइन।"), { tone: "success" });
    window.addEventListener("offline", off);
    window.addEventListener("online", on);
    return () => {
      window.removeEventListener("offline", off);
      window.removeEventListener("online", on);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [lastBookingPhone, setLastBookingPhone] = useState<string>("");
  useEffect(() => {
    if (!sessionStatus) return;
    let active = true;
    fetch("/api/bookings/mine")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { orders?: { phone?: string }[] } | null) => {
        if (!active) return;
        const phone = (data?.orders ?? []).find((o) => o.phone?.trim())?.phone;
        if (!phone) return;
        setLastBookingPhone(phone.trim());
        setCustomerPhone((p) => p || phone.trim());
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [sessionStatus]);

  // Best-effort lead capture for an abandoned booking.
  const capturedPhones = useRef<Set<string>>(new Set());
  useEffect(() => {
    const phone = customerPhone.replace(/[\s-]/g, "");
    if (!/^[6-9]\d{9}$/.test(phone)) return;
    if (phone === lastBookingPhone.replace(/[\s-]/g, "")) return;
    if (capturedPhones.current.has(phone)) return;
    capturedPhones.current.add(phone);
    void fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone, source: "booking-intent" }),
    }).catch(() => {});
  }, [customerPhone, lastBookingPhone]);

  /* ─── The stall roster ─────────────────────────────────────────────── */
  // Courses + dishes come from the vendor store (`/api/menu`): curated seed
  // specialists plus every live vendor menu published from a vendor dashboard.
  // The static fixture renders instantly until the fetch answers.
  const [liveMenuCategories, setLiveMenuCategories] = useState<MenuCategory[]>(
    initialMenu?.length ? initialMenu : menuCategories,
  );
  // A server snapshot is the settled roster — nothing to fetch or wait for.
  const [menuSettled, setMenuSettled] = useState(!!initialMenu?.length);
  const menuSeeded = useRef(!!initialMenu?.length);
  const [menuNonce, setMenuNonce] = useState(0);
  useEffect(() => {
    if (menuSeeded.current) return;
    let live = true;
    fetch("/api/menu")
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((d: { categories?: MenuCategory[] } | null) => {
        if (live && d?.categories?.length) setLiveMenuCategories(d.categories);
      })
      .catch(() => {
        // The roster is what they're about to book from — don't quietly fall
        // back to the saved list; say so and offer a retry.
        if (live)
          showError(
            menuLoadFailureSpec({ t, retry: () => setMenuNonce((n) => n + 1) }),
          );
      })
      .finally(() => {
        if (live) setMenuSettled(true);
      });
    return () => {
      live = false;
    };
    // Reruns on mount and on an explicit retry only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuNonce]);

  const cityDisplayName = resolveCity(cityId)?.name ?? "";
  const cityName = cityDisplayName.toLowerCase();
  // The city as the Brands catalog knows it. A typed-in "Other" city isn't a
  // catalog option — filtering on it would only ever show an empty page — so
  // the catalog links and the stall-type counts leave the city open then.
  const catalogCity =
    cityId && cityId !== OTHER_LOCATION_ID ? cityDisplayName : "";

  // Catalog listings (curated seeds + live vendors) — the only source that
  // knows which counters a vendor runs, so the stall-type grid counts against
  // them rather than the menu roster, which carries no offerings.
  const [vendorsNonce, setVendorsNonce] = useState(0);
  const { vendors: catalogVendors, loaded: vendorsLoaded, rosterFailed } =
    useAllVendorsStatus(vendorsNonce, initialVendors);

  useEffect(() => {
    if (!rosterFailed || !vendorsLoaded) return;
    showError(
      vendorsRosterFailureSpec({ t, retry: () => setVendorsNonce((n) => n + 1) }),
    );
  }, [rosterFailed, vendorsLoaded, showError, t]);

  // A stall type hands off to the Brands catalog pre-filtered to that counter;
  // the catalog's "Book" then comes back here with `?vendor=`, and the guest's
  // date / guests / occasion survive the round trip in the persisted draft.
  const stallTypeHref = (typeId: string) => {
    const sp = new URLSearchParams({
      category: "single-stall",
      counter: typeId,
    });
    if (catalogCity) sp.set("city", catalogCity);
    return `/vendors?${sp.toString()}`;
  };
  // Every stall a guest can book, collapsed from the per-course roster into one
  // card per vendor. NO tier gate — that is the whole point of this flow: a
  // Single Stall order browses every verified stall the city offers, whatever
  // marketplace band the vendor sits in. Live vendors are filtered to the event
  // city (they cook locally); curated seeds are city-agnostic.
  //
  // The stall already chosen is never filtered out: the city is editable on
  // every step now, and a guest correcting it must not have the stall (and the
  // menu they built on it) vanish underneath them.
  const stalls = useMemo<StallOption[]>(() => {
    const byId = new Map<string, StallOption>();
    const stallVendors = vendorsWithStallCourses(liveMenuCategories);
    for (const cat of liveMenuCategories) {
      for (const v of cat.vendors) {
        // A vendor's feast courses (welcome drinks, starters…) aren't stalls —
        // once they've set up stalls, only those are sold here.
        if (!sellsOnSingleStall(v, stallVendors)) continue;
        if (
          v.live &&
          cityName &&
          v.city?.toLowerCase() !== cityName &&
          v.id !== stallId &&
          v.id !== pendingVendorId
        )
          continue;
        if (!v.items.length) continue;
        const course: StallCourse = {
          id: cat.id,
          // A stall the vendor named themselves keeps that name.
          name: v.stallName ?? cat.name,
          nameHi: v.stallName ?? cat.nameHi,
          icon: cat.icon,
          perPlate: v.perPlate,
          items: v.items,
          live: isLiveStallCategory(cat.id),
          // Anything the vendor never answered is a set menu — the platform
          // default, and what an older record with no `menuType` means.
          fixed: v.menuType !== "varied",
          ...(v.stallTerms ? { terms: v.stallTerms } : {}),
        };
        const existing = byId.get(v.id);
        if (existing) {
          existing.courses.push(course);
          continue;
        }
        byId.set(v.id, {
          id: v.id,
          name: v.name,
          // The brand's own cover, never stock art or a stall-type tile photo.
          image: stallCoverPhoto(v.image, tileImages),
          rating: v.rating,
          reviews: v.reviews,
          googleRating: v.googleRating,
          live: Boolean(v.live),
          pinned: Boolean(v.pinned),
          city: v.city,
          courses: [course],
          fromPrice: 0,
          dishCount: 0,
          allFixed: false,
          ...(v.seller ? { seller: v.seller } : {}),
          gstRate: v.gstRate ?? DEFAULT_VENDOR_GST_RATE,
        });
      }
    }
    const list = Array.from(byId.values());
    for (const s of list) {
      // Cheapest entry point per course: a set menu costs its per-plate rate
      // whole, a varied one starts at its cheapest dish.
      const prices = s.courses.flatMap((c) =>
        c.fixed ? [c.perPlate] : c.items.map((it) => dishPrice(it, c)),
      );
      s.fromPrice = prices.length ? Math.min(...prices) : 0;
      s.dishCount = s.courses.reduce((n, c) => n + c.items.length, 0);
      s.allFixed = s.courses.every((c) => c.fixed);
    }
    // Admin-pinned brands lead, then the best rated.
    return list.sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) || b.rating - a.rating,
    );
  }, [liveMenuCategories, cityName, stallId, pendingVendorId, tileImages]);

  // Which catalog listings can actually be booked here — by id, or by brand
  // name for a curated listing bridged to its wizard record — and which stall
  // types each has a menu for. The tiles count only those, so a tile never
  // leads to "we couldn't find it" or to a stall with no menu for that type.
  const stallTypesByKey = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const s of stalls) {
      const types = stallTypesOfCourses(s.courses.map((c) => c.id));
      m.set(s.id, types);
      if (!m.has(brandKey(s.name))) m.set(brandKey(s.name), types);
    }
    return m;
  }, [stalls]);
  const stallTypeCount = useMemo(
    () =>
      stallTypeCounts(
        catalogVendors,
        catalogCity,
        (v) => stallTypesByKey.get(v.id) ?? stallTypesByKey.get(brandKey(v.name)) ?? null,
      ),
    [catalogVendors, catalogCity, stallTypesByKey],
  );

  // The chosen stall, narrowed to the stall type the guest came in through.
  // A caterer publishes every course they run — welcome drinks, starters, a
  // chaat stall, a dosa stall — but a guest who picked "Chaat Station" is
  // booking that one stall, not the caterer's whole feast — and only that
  // stall, even when this vendor has no menu for it (then the menu step says
  // so instead of quietly offering their other stalls). No type = every stall.
  const rawStall = useMemo<StallOption | undefined>(() => {
    const s = stalls.find((x) => x.id === stallId);
    if (!s || !counterType) return s;
    return {
      ...s,
      // A stall type is its course id: the one stall the guest picked.
      courses: s.courses.filter((c) => c.id === counterType),
    };
  }, [stalls, stallId, counterType]);
  const missingStallType =
    rawStall && counterType && rawStall.courses.length === 0
      ? stallTypeById(counterType)
      : undefined;

  // STRICT craft-my-plate view of the chosen stall. With a pure-veg plate a
  // varied course loses its non-veg dishes and a fixed (set-menu) course that
  // carries any non-veg dish drops out whole — a set spread can't be trimmed,
  // the vendor serves all of it or none. Courses left with nothing to serve
  // disappear. Everything downstream (pricing, receipt, validation) reads the
  // filtered view, so a conflicting dish can never reach the order; the raw
  // picks stay in the draft and revive if the guest relaxes the split.
  const dietView = useMemo(() => {
    if (!rawStall || nonVegGuests === null) {
      return { courses: rawStall?.courses ?? [], hiddenDishes: 0, blockedCourses: [] as StallCourse[] };
    }
    const courses: StallCourse[] = [];
    const blockedCourses: StallCourse[] = [];
    let hiddenDishes = 0;
    for (const c of rawStall.courses) {
      if (c.fixed) {
        if (fixedSpreadFits(c.items, nonVegGuests)) courses.push(c);
        else blockedCourses.push(c);
        continue;
      }
      const items = c.items.filter((it) => dishAllowed(it.diet, nonVegGuests));
      hiddenDishes += c.items.length - items.length;
      if (items.length > 0) courses.push({ ...c, items });
    }
    return { courses, hiddenDishes, blockedCourses };
  }, [rawStall, nonVegGuests]);

  const stall = useMemo<StallOption | undefined>(
    () =>
      rawStall && {
        ...rawStall,
        courses: dietView.courses,
        allFixed:
          dietView.courses.length > 0 &&
          dietView.courses.every((c) => c.fixed),
      },
    [rawStall, dietView],
  );

  // The stall vendor's own crew & setup offer (Event Essentials), when they
  // price it per guest — offered first in "Serving & Essentials", beside the
  // platform packages, and re-priced from their record on the server.
  // …and their own live counters / extras from onboarding, at their own
  // prices — the Extras step sells THESE when they declared any.
  // `status`: the vendor's extras list is only known once /api/vendors/[id]
  // has answered (`readStallVendorExtras` — the server's own rule). Until then
  // ("loading") or after a failed load ("error") the Extras step offers and
  // bills NOTHING rather than the platform list at platform prices.
  const [vendorEssential, setVendorEssential] = useState<{
    id: string;
    status: "ready" | "error";
    pkg: ServicePackage | null;
    counters: VendorExtraRow[];
  } | null>(null);
  const [extrasRetry, setExtrasRetry] = useState(0);
  const stallVendorId = stall?.id ?? "";
  const stallVendorName = stall?.name ?? "";
  useEffect(() => {
    if (!stallVendorId) return;
    let live = true;
    fetch(`/api/vendors/${encodeURIComponent(stallVendorId)}`)
      .then(async (r) => {
        const body: {
          vendor?: { essentialService?: VendorEssentialService | null };
        } | null = await r.json().catch(() => null);
        return {
          load: readStallVendorExtras(r.status, body),
          essential: body?.vendor?.essentialService ?? null,
        };
      })
      .catch(() => ({
        load: { state: "error" } as StallVendorExtrasLoad,
        essential: null,
      }))
      .then(({ load, essential }) => {
        if (!live) return;
        setVendorEssential(
          load.state === "ready"
            ? {
                id: stallVendorId,
                status: "ready",
                pkg: vendorEssentialPackage(stallVendorName, essential),
                counters: load.counters,
              }
            : { id: stallVendorId, status: "error", pkg: null, counters: [] },
        );
      });
    return () => {
      live = false;
    };
  }, [stallVendorId, stallVendorName, extrasRetry]);
  const extrasStatus: "loading" | "ready" | "error" =
    vendorEssential?.id === stallVendorId ? vendorEssential.status : "loading";
  const ownCrew =
    vendorEssential?.id === stallVendorId && vendorEssential.status === "ready"
      ? vendorEssential.pkg
      : null;
  // The Extras list: the stall vendor's own counters at their own prices, or
  // the platform's when they have no public profile / declared none — the
  // rule `/api/bookings` re-prices with (`stallExtrasFor`, lib/stallExtras).
  // Not known yet (loading / failed) → nothing on offer, nothing billed.
  const ownCounters =
    extrasStatus === "ready" && vendorEssential ? vendorEssential.counters : null;
  const { items: stallAddOns, own: ownExtras } = useMemo(
    () =>
      extrasStatus === "ready"
        ? stallExtrasFor(ownCounters)
        : { items: [] as AddOn[], own: false },
    [extrasStatus, ownCounters],
  );
  // The extras actually on this order: the guest's ticks narrowed to what
  // this stall offers (a platform pick saved before the stall was chosen, or
  // one this vendor doesn't run, never bills).
  const selectedAddOns = useMemo(
    () => addOnPicks.filter((id) => stallAddOns.some((a) => a.id === id)),
    [addOnPicks, stallAddOns],
  );
  const services = useMemo<ServicePackage[]>(
    () => (ownCrew ? [ownCrew, ...platformServices] : platformServices),
    [ownCrew, platformServices],
  );

  // Resolve a `?vendor=` hand-off once the roster arrives. A catalogue id with
  // no booking-menu record under it (a curated caterer listing) is bridged to
  // its wizard counterpart by name-slug — tolerating the listing's trailing
  // "Caterers" ("Awadhi Royal Caterers" ↔ "Awadhi Royal").
  useEffect(() => {
    if (!pendingVendorId) return;
    let target = stalls.find((s) => s.id === pendingVendorId);
    if (!target) {
      const listing = vendorListings.find((l) => l.id === pendingVendorId);
      if (listing)
        target = stalls.find((s) => brandKey(s.name) === brandKey(listing.name));
    }
    if (!target) {
      // While the live roster is in flight this only means "not loaded yet".
      if (!menuSettled) return;
      const listing = vendorListings.find((l) => l.id === pendingVendorId);
      setMissingBrand(listing?.name ?? prettifyVendorId(pendingVendorId));
      setPendingVendorId("");
      return;
    }
    setMissingBrand("");
    // A different stall than the draft held invalidates every dish pick — item
    // ids are vendor-scoped. `stallId` may not yet hold the rehydrated draft's
    // stall (same commit), so the draft's own record decides too.
    const currentStall = stallId || draftStallRef.current;
    const sameStall = currentStall === target.id;
    if (!sameStall) setCategoryItems({});
    setStallId(target.id);
    // The guest's own event city always wins; only when they have none yet
    // does the stall's home city stand in (a live vendor cooks locally).
    if (!cityId && target.city) {
      const home = target.city.toLowerCase();
      const loc = locations.find((c) => c.name.toLowerCase() === home);
      if (loc) setCityId(loc.id);
    }
    // A new stall opens on its menu; the same stall resumes where the guest
    // was (its picks are intact — the resume check below re-validates them).
    if (!sameStall) {
      setActiveCat(0);
      setStep(1);
    }
    setPendingVendorId("");
  }, [stalls, pendingVendorId, menuSettled, stallId, cityId, locations]);

  // A draft whose stall has since left the roster (vendor unpublished, menu
  // hidden) must not resume as a half-built order with a "—" stall that could
  // still be paid for on extras alone. Once the live roster has answered, drop
  // the stall, say which one went missing, and start from the menu step.
  useEffect(() => {
    if (!menuSettled || !stallId || rawStall || pendingVendorId) return;
    const listing = vendorListings.find((l) => l.id === stallId);
    setMissingBrand(listing?.name ?? prettifyVendorId(stallId));
    setStallId("");
    setCategoryItems({});
    setStep(1);
  }, [menuSettled, stallId, rawStall, pendingVendorId]);

  // Landing here without a stall — a bare /book/stall, a cleared draft — shows
  // the stall-type grid (step 1 below). A type leads to the Brands page filtered
  // to it, whose "Book Now" comes back with `?vendor=`; the draft (event brief
  // and all) survives the round trip in session storage.

  // Keep the active course tab in range when the stall (and its course list)
  // changes.
  useEffect(() => {
    if (stall && activeCat > stall.courses.length - 1) setActiveCat(0);
  }, [stall, activeCat]);

  /* ─── Menu selection ───────────────────────────────────────────────── */
  // No quotas here. A tier hands you "N dishes from this course"; a Single
  // Stall order is priced by the course, so the guest takes exactly the courses
  // they want. What they may do WITHIN a course is the vendor's call: a fixed
  // course is all-or-nothing (its whole spread, one rate), a varied one is
  // picked dish by dish.
  const courseById = (catId: string): StallCourse | undefined =>
    stall?.courses.find((c) => c.id === catId);

  const itemsFor = (catId: string): string[] => {
    const stored = categoryItems[catId] ?? [];
    const course = courseById(catId);
    // A course the craft-my-plate filter dropped counts for nothing, however
    // many picks the draft still holds for it.
    if (!course) return [];
    // A taken fixed course always carries its FULL dish list, so a draft saved
    // while the vendor still sold this course dish-by-dish can't resume as a
    // half-picked set menu.
    if (course.fixed) return stored.length ? course.items.map((it) => it.id) : [];
    // Varied picks count only while the dish is actually on offer — a non-veg
    // pick goes quiet (not billed, not counted) the moment the plate turns
    // pure veg, and comes back if the split relaxes again.
    return stored.filter((id) => course.items.some((it) => it.id === id));
  };

  const toggleItem = (catId: string, itemId: string) => {
    // Nothing to toggle on a set menu — the whole course goes in or out.
    const course = courseById(catId);
    if (course?.fixed) return;
    const dish = course?.items.find((it) => it.id === itemId)?.name;
    if (dish) {
      const adding = !(categoryItems[catId] ?? []).includes(itemId);
      actionToast(
        adding
          ? t(`${dish} added`, `${dish} जोड़ा गया`)
          : t(`${dish} removed`, `${dish} हटाया गया`),
        adding ? "success" : "default",
      );
    }
    setCategoryItems((m) => {
      const current = m[catId] ?? [];
      return {
        ...m,
        [catId]: current.includes(itemId)
          ? current.filter((x) => x !== itemId)
          : [...current, itemId],
      };
    });
  };

  /** Take (or drop) a whole set-menu course — the only choice a fixed stall
   *  offers: this course's spread is in your order, or it isn't. */
  const toggleCourse = (catId: string) => {
    const course = courseById(catId);
    if (!course) return;
    const adding = !(categoryItems[catId] ?? []).length;
    const label = lang === "hi" ? course.nameHi : course.name;
    actionToast(
      adding
        ? t(`${label} added`, `${label} जोड़ा गया`)
        : t(`${label} removed`, `${label} हटाया गया`),
      adding ? "success" : "default",
    );
    setCategoryItems((m) => ({
      ...m,
      [catId]: (m[catId] ?? []).length ? [] : course.items.map((it) => it.id),
    }));
  };

  const pickedCount = useMemo<number>(
    () =>
      (stall?.courses ?? []).reduce(
        (n, c) => n + itemsFor(c.id).filter((id) => id.startsWith(`${stall!.id}-`)).length,
        0,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stall, categoryItems],
  );

  // The stall's own minimum head-count: the vendor-wide minimum, raised by the
  // guarantee on any course actually ordered — the same rule the server
  // enforces (`vendorMinGuests`), so the guest stepper never allows a count
  // the booking API would then refuse.
  const minGuests = useMemo<number>(() => {
    let min = STALL_MIN_GUESTS;
    for (const c of stall?.courses ?? []) {
      if (!itemsFor(c.id).some((id) => id.startsWith(`${stall!.id}-`))) continue;
      min = Math.max(min, c.terms?.minPax ?? 0, c.terms?.minPaxGuarantee ?? 0);
    }
    return Math.min(min, MAX_GUESTS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stall, categoryItems]);

  /* ─── Derived pricing ──────────────────────────────────────────────── */
  // Per-plate is what the chosen courses add up to — a set menu at its own
  // rate, a varied one dish by dish. There is no package base under a Single
  // Stall order.
  const perPlate = useMemo<number>(() => {
    if (!stall) return 0;
    return stall.courses.reduce(
      (sum, c) => sum + coursePrice(c, itemsFor(c.id)),
      0,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stall, categoryItems]);

  const subtotal = perPlate * guests;

  const addOnsTotal = useMemo<number>(
    () => stallExtrasTotal(stallAddOns, selectedAddOns, guests),
    [stallAddOns, selectedAddOns, guests],
  );

  const selectedService = services.find((s) => s.id === serviceId);
  const serviceTotal = selectedService
    ? serviceChargeFor(selectedService, guests)
    : 0;

  // Counter vendors: the whole catalogue (curated seeds + live vendors, no tier
  // narrowing on Single Stall), live ones in the event city only — the same
  // rule as the stall roster — and STRICTLY minus meat-only kitchens when the
  // plate is pure veg.
  const counterVendors = useMemo(
    () =>
      catalogVendors.filter(
        (v) =>
          kitchenFitsSplit(v.diet, nonVegGuests) &&
          (SEED_LISTING_IDS.has(v.id) ||
            !cityName ||
            v.city?.toLowerCase() === cityName),
      ),
    [catalogVendors, nonVegGuests, cityName],
  );
  // …and per counter, only the vendors who actually run it — a chaat counter
  // can't be handed to a caterer who never declared one.
  // When the stall vendor sells their own extras, the stall vendor runs every
  // one of them — there is no other caterer to pick.
  const stallListing = useMemo(
    () =>
      catalogVendors.find((v) => v.id === stallId) ??
      (stall
        ? catalogVendors.find((v) => brandKey(v.name) === brandKey(stall.name))
        : undefined),
    [catalogVendors, stallId, stall],
  );
  const extrasRoster = useMemo<VendorListing[]>(
    () => (ownExtras ? (stallListing ? [stallListing] : []) : counterVendors),
    [ownExtras, stallListing, counterVendors],
  );
  const vendorsForCounter = (addOnId: string): VendorListing[] =>
    ownExtras
      ? extrasRoster
      : counterVendors.filter((v) => listingOfferings(v).includes(addOnId));

  // A counter's vendor: the guest's pick when it's still valid (runs the
  // counter, in reach, serves the plate), else the first eligible one so a
  // selected counter is never vendorless while someone can run it. The stall
  // vendor's own extras are always theirs.
  const addOnVendorId = (addOnId: string): string => {
    if (ownExtras) return stallId;
    const pool = vendorsForCounter(addOnId);
    const chosen = addOnVendor[addOnId];
    if (chosen && pool.some((v) => v.id === chosen)) return chosen;
    return pool[0]?.id ?? "";
  };
  const addOnVendorName = (addOnId: string): string =>
    ownExtras
      ? (stall?.name ?? "")
      : (counterVendors.find((v) => v.id === addOnVendorId(addOnId))?.name ?? "");

  // "Sold by" at checkout: the stall plus each counter's vendor, deduped. A
  // counter vendor comes from the catalog, so its verified details are looked
  // up on the menu roster by the same id.
  const sellerById = new Map(
    liveMenuCategories.flatMap((c) =>
      c.vendors.flatMap((v) => (v.seller ? [[v.id, v.seller] as const] : [])),
    ),
  );
  const orderSellers = Array.from(
    new Set([
      ...(stall ? [stall.id] : []),
      ...selectedAddOns.map(addOnVendorId).filter(Boolean),
    ]),
  ).flatMap((id) => {
    const s = sellerById.get(id);
    return s ? [s] : [];
  });

  const toggleAddOn = (id: string) => {
    const addOn = stallAddOns.find((a) => a.id === id);
    if (addOn) {
      const adding = !selectedAddOns.includes(id);
      const label = lang === "hi" ? addOn.nameHi : addOn.name;
      actionToast(
        adding
          ? t(`${label} added`, `${label} जोड़ा गया`)
          : t(`${label} removed`, `${label} हटाया गया`),
        adding ? "success" : "default",
      );
    }
    if (selectedAddOns.includes(id)) {
      setSelectedAddOns((prev) => prev.filter((x) => x !== id));
      setAddOnVendor((m) => {
        if (!(id in m)) return m;
        const next = { ...m };
        delete next[id];
        return next;
      });
    } else {
      setSelectedAddOns((prev) => [...prev.filter((x) => x !== id), id]);
    }
  };

  const referralCustomerPercent =
    !isSelfReferral(referralCode, ownMemberships) &&
    !isPhoneSelfReferral(customerPhone, {
      type: referrerType as PartnerRole,
      phone: referrerPhone,
    }) &&
    referralCode.trim() &&
    referrerName
      ? customerPercentFor(referralRates, referrerType)
      : 0;

  const selfReferral =
    isSelfReferral(referralCode, ownMemberships) ||
    isPhoneSelfReferral(customerPhone, {
      type: referrerType as PartnerRole,
      phone: referrerPhone,
    });

  const referralToastCode = useRef("");
  useEffect(() => {
    const code = referralCode.trim();
    if (!code || selfReferral || !referrerName) return;
    if (referralToastCode.current === code) return;
    referralToastCode.current = code;
    actionToast(t("Referral saved.", "रेफ़रल सेव किया गया।"));
  }, [referralCode, referrerName, selfReferral, actionToast, t]);

  const pickService = useCallback(
    (id: string) => {
      setServiceId(id);
      if (!id) {
        actionToast(
          t("Service package removed.", "सर्विस पैकेज हटाया गया।"),
          "default",
        );
        return;
      }
      const pkg = services.find((p) => p.id === id);
      if (!pkg) return;
      const name = lang === "hi" ? pkg.nameHi : pkg.name;
      actionToast(t(`${name} selected`, `${name} चुना गया`));
    },
    [actionToast, lang, services, t],
  );

  // The stall vendor's own GST is the only GST on the bill. The server
  // re-prices with the same rate.
  const foodGstRate = stall?.gstRate ?? DEFAULT_VENDOR_GST_RATE;
  const totals = computeOrderTotals({
    subtotal,
    addOnsTotal,
    venueFee,
    serviceTotal,
    coupon: appliedCoupon,
    referralPercent: referralCustomerPercent,
    foodGstRate,
  });
  const gstLine = gstLabel(foodGstRate, t);
  const {
    preDiscount,
    couponDiscount,
    referralDiscount,
    discount,
    gst,
    grandTotal,
  } = totals;

  // What we already hold for this guest — read back on the Review step instead
  // of asked for a second time (same treatment as the tiered flow).
  const knownContact = useMemo(
    () => ({
      name: sessionStatus?.name ?? "",
      email: sessionStatus?.email ?? "",
      phone: sessionStatus?.phone || lastBookingPhone,
    }),
    [sessionStatus, lastBookingPhone],
  );

  // The booking id is the browser's (account-keyed) salt alone — NOT the
  // order's shape. The event brief stays editable on Review, so a shape-based
  // id would change under a payment the moment the guest fixed a date or a
  // coupon, and the server could then neither match the money nor stop a
  // second charge. One visit, one id; the salt rotates once the order is saved.
  const bookingId = bookingRef(bookingSalt, STALL_PACKAGE_ID);

  /* ─── Advance-booking lead time ────────────────────────────────────── */
  // "As per vendor specification": the longest lead among the stall and any
  // counter vendors on the order. Derived through the same helper the server's
  // backstop uses, so the client never green-lights a date the API will reject.
  const orderVendorIds = useMemo<string[]>(
    () => [
      ...(stallId ? [stallId] : []),
      ...selectedAddOns.map((id) => addOnVendorId(id)).filter(Boolean),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stallId, selectedAddOns, addOnVendor],
  );
  // A live vendor's own notice (`leadHours`) rounds up to whole days so the
  // calendar matches the server, which rejects anything inside that window.
  const stallLeadHours = Math.max(
    0,
    ...(stall?.courses ?? []).map((c) => c.terms?.leadHours ?? 0),
  );
  // The stall vendor's own Single Stall notice (Vendor Portal → Calendar),
  // when they set one, replaces the platform default for their stall — down
  // to same day. Counter vendors on the order keep their own leads.
  const stallNoticeTerms = stall?.courses.find((c) => c.terms?.noticeDays != null)?.terms;
  const addOnVendorIds = orderVendorIds.filter((id) => id !== stallId);
  const vendorLead =
    stallNoticeTerms?.noticeDays != null
      ? Math.max(
          stallNoticeTerms.noticeDays,
          addOnVendorIds.length ? customOrderLeadDays(addOnVendorIds) : 0,
        )
      : Math.max(
          customOrderLeadDays(orderVendorIds),
          Math.ceil(stallLeadHours / 24),
        );
  // The admin's occasion lead is only the default: a stall vendor who set
  // their own notice in their Calendar takes precedence over it. A Feast-only
  // occasion carried in from the home bar (a wedding) must be re-chosen, so it
  // doesn't hold the date back meanwhile.
  const occasionLead =
    stallNoticeTerms?.noticeDays != null ||
    (occasionId !== OTHER_OCCASION_ID && !occasionList.some((o) => o.id === occasionId))
      ? 0
      : occasionLeadFor(occasionId, occasionList);
  const effectiveLeadDays = Math.max(vendorLead, occasionLead);

  const daysToEvent = daysUntil(eventDate);
  // Same day is open only until the vendor's cut-off time.
  const sameDayClosed =
    daysToEvent === 0 &&
    effectiveLeadDays === 0 &&
    stallNoticeProblem(
      { noticeDays: stallNoticeTerms?.noticeDays, cutoff: stallNoticeTerms?.sameDayCutoff },
      0,
    )?.kind === "cutoff";
  const dateMeetsLead =
    daysToEvent === null || (daysToEvent >= effectiveLeadDays && !sameDayClosed);
  const earliestDate = isoAfterDays(effectiveLeadDays);
  const leadOccasion =
    occasionLead > vendorLead ? resolveOccasion(occasionId) : undefined;
  const leadWarning =
    eventDate === "" || dateMeetsLead
      ? ""
      : sameDayClosed
        ? t(
            `${stall?.name ?? "This stall"} takes same-day orders until ${formatCutoff(stallNoticeTerms?.sameDayCutoff ?? DEFAULT_SAME_DAY_CUTOFF)}. Pick tomorrow or a later date.`,
            `${stall?.name ?? "यह स्टॉल"} उसी दिन के ऑर्डर ${formatCutoff(stallNoticeTerms?.sameDayCutoff ?? DEFAULT_SAME_DAY_CUTOFF)} तक लेते हैं। कल या उसके बाद की तारीख़ चुनें।`,
          )
      : leadOccasion
        ? t(
            `A ${leadOccasion.name} needs ${effectiveLeadDays} days' notice. Pick a date on or after ${formatEventDate(earliestDate)}.`,
            `${leadOccasion.nameHi} के लिए ${effectiveLeadDays} दिन का अग्रिम समय चाहिए। ${formatEventDate(earliestDate)} या उसके बाद की तारीख़ चुनें।`,
          )
        : t(
            `${stall?.name ?? "This stall"} needs ${effectiveLeadDays} ${effectiveLeadDays === 1 ? "day" : "days"}' notice. Pick a date on or after ${formatEventDate(earliestDate)}, or choose a same-day stall.`,
            `${stall?.name ?? "इस स्टॉल"} के लिए ${effectiveLeadDays} दिन का अग्रिम समय चाहिए। ${formatEventDate(earliestDate)} या उसके बाद की तारीख़ चुनें, या सेम-डे स्टॉल चुनें।`,
          );

  // The stall vendor's calendar: days off and meal periods already booked.
  // Checked the moment a stall and date are both in hand — not at payment.
  const [availabilityNonce, setAvailabilityNonce] = useState(0);
  const {
    av: stallAvailability,
    failed: stallAvailabilityFailed,
    retry: retryStallAvailability,
  } = useVendorAvailability(rawStall?.id, availabilityNonce, bookingId);

  useEffect(() => {
    if (!stallAvailabilityFailed || !rawStall) return;
    showError(
      availabilityLoadFailureSpec({ t, retry: () => retryStallAvailability() }),
    );
  }, [stallAvailabilityFailed, rawStall, retryStallAvailability, showError, t]);

  const slotReason = availabilityFor(stallAvailability, eventDate, mealTime);
  const availabilityWarning =
    slotReason && rawStall
      ? unavailableText(
          t,
          slotReason,
          rawStall.name,
          eventDate,
          slotReason === "slot" ? takenMeals(stallAvailability, eventDate) : [],
        )
      : "";
  const [availabilityOpen, setAvailabilityOpen] = useState(false);
  // Fully booked days and days the vendor switched off read differently in
  // the picker — "already booked" vs "not available".
  const stallOffDates = useMemo(
    () => stallAvailability?.blocked ?? [],
    [stallAvailability],
  );
  const stallBookedDates = useMemo(
    () => unavailableDates(stallAvailability).filter((d) => !stallOffDates.includes(d)),
    [stallAvailability, stallOffDates],
  );

  // An occasion carried in from the home bar or an old draft may be a big
  // function Single Stall doesn't offer (a wedding) — it must be re-chosen.
  const occasionOffered =
    occasionId === OTHER_OCCASION_ID ||
    occasionList.some((o) => o.id === occasionId);
  /** A big function (Feast only) carried in that Single Stall doesn't book. */
  const feastOnlyOccasion =
    occasionId && !occasionOffered
      ? feastOccasionList.find((o) => o.id === occasionId)
      : undefined;
  const feastOnlyOccasionText = feastOnlyOccasion
    ? t(
        `${feastOnlyOccasion.name} is booked as a full Feast, not a Single Stall — choose another occasion, or plan a Feast.`,
        `${feastOnlyOccasion.nameHi} पूरे फीस्ट के रूप में बुक होता है, सिंगल स्टॉल में नहीं — कोई और अवसर चुनें, या फीस्ट प्लान करें।`,
      )
    : "";

  /* ─── Validation per step ──────────────────────────────────────────── */
  const stepValid = (s: number): boolean => {
    switch (s) {
      case 1:
        return Boolean(stall) && pickedCount > 0;
      case 2:
        return (
          occasionOffered &&
          (occasionId !== OTHER_OCCASION_ID || customOccasion.trim() !== "") &&
          cityId !== "" &&
          (cityId !== OTHER_LOCATION_ID || customCity.trim() !== "") &&
          guests >= minGuests &&
          guests <= MAX_GUESTS &&
          eventDate !== "" &&
          // A meal period is required: without one an order would hold the
          // vendor's whole day.
          mealTime !== "" &&
          dateMeetsLead &&
          !slotReason
        );
      default:
        return true;
    }
  };
  // Ticked extras can't be priced until the stall vendor's own list has
  // answered — Continue / Pay wait (with a retry on failure) rather than bill
  // them against the wrong price list. Kept out of `stepValid` so a resumed
  // draft isn't sent back a step just because the list is still loading.
  const extrasBlocker: Blocker | null =
    addOnPicks.length > 0 && extrasStatus !== "ready"
      ? {
          text:
            extrasStatus === "error"
              ? t(
                  "We couldn't load this stall's extras — tap Retry in Extras & Counters",
                  "इस स्टॉल के एक्स्ट्रा लोड नहीं हो सके — एक्स्ट्रा और काउंटर में फिर से कोशिश करें",
                )
              : t("Loading this stall's extras…", "इस स्टॉल के एक्स्ट्रा लोड हो रहे हैं…"),
        }
      : null;
  const canNext = stepValid(step) && !(step === 2 && extrasBlocker);

  const blockersFor = (s: number): Blocker[] => {
    if (stepValid(s)) return [];
    if (s === 1) return [{ text: menuBlockerText() }];
    if (s === 2) {
      const out: Blocker[] = [];
      if (!occasionOffered)
        out.push({
          text: feastOnlyOccasionText || t("Choose an occasion", "अवसर चुनें"),
          field: "occasion",
        });
      else if (
        occasionId === OTHER_OCCASION_ID &&
        customOccasion.trim() === ""
      )
        out.push({
          text: t("Name your occasion", "अपने अवसर का नाम लिखें"),
          field: "occasion",
        });
      if (cityId === "")
        out.push({ text: t("Choose your city", "अपना शहर चुनें"), field: "city" });
      else if (cityId === OTHER_LOCATION_ID && customCity.trim() === "")
        out.push({
          text: t("Name your city", "अपने शहर का नाम लिखें"),
          field: "city",
        });
      if (eventDate === "")
        out.push({
          text: t("Pick an event date", "इवेंट की तारीख़ चुनें"),
          field: "date",
        });
      else if (!dateMeetsLead && leadWarning)
        out.push({ text: leadWarning, field: "date" });
      else if (availabilityWarning)
        out.push({ text: availabilityWarning, field: "date" });
      if (mealTime === "")
        out.push({
          text: t(
            "Pick a meal time — breakfast, lunch, hi-tea or dinner",
            "भोजन का समय चुनें — नाश्ता, लंच, हाई-टी या डिनर",
          ),
          field: "meal",
        });
      if (guests < minGuests || guests > MAX_GUESTS)
        out.push({
          text:
            minGuests > STALL_MIN_GUESTS && guests < minGuests
              ? t(
                  `${stall?.name ?? "This stall"} serves a minimum of ${inr.format(minGuests)} guests`,
                  `${stall?.name ?? "यह स्टॉल"} कम से कम ${inr.format(minGuests)} मेहमानों के लिए है`,
                )
              : t(
                  `Set guests between ${inr.format(minGuests)} and ${inr.format(MAX_GUESTS)}`,
                  `मेहमानों की संख्या ${inr.format(minGuests)} से ${inr.format(MAX_GUESTS)} के बीच रखें`,
                ),
          field: "guests",
        });
      return out;
    }
    return [];
  };
  const menuBlockerText = (): string => {
    if (!stall) return t("Choose a stall", "एक स्टॉल चुनें");
    if (stall.courses.length === 0)
      return t(
        "This stall has nothing your pure-veg plate can take — pick another brand, or adjust the plate in your event brief.",
        "इस स्टॉल में आपकी शुद्ध शाकाहारी थाली के लिए कुछ नहीं है — कोई और ब्रांड चुनें, या इवेंट ब्रीफ़ में थाली बदलें।",
      );
    return stall.allFixed
      ? t(
          "Tap ADD to include this set menu",
          "यह तय मेन्यू शामिल करने के लिए ADD दबाएँ",
        )
      : t(
          "Pick at least one dish from this stall's menu.",
          "इस स्टॉल के मेन्यू से कम से कम एक व्यंजन चुनें।",
        );
  };
  const nextBlockers = [
    ...blockersFor(step),
    ...(step === 2 && extrasBlocker ? [extrasBlocker] : []),
  ];
  // Review re-checks every earlier rule: the event brief is still editable
  // there, so a date pulled inside the notice window or a plate switched to
  // pure veg (emptying a set-menu stall) must block payment — otherwise the
  // advance is taken and the booking POST then rejects the order.
  const reviewBlocker =
    step === TOTAL_STEPS
      ? [...blockersFor(1), ...blockersFor(2), ...(extrasBlocker ? [extrasBlocker] : [])]
          .map((b) => b.text)
          .join(" • ")
      : "";

  // A resumed draft is re-checked once the live roster has answered: its date
  // may now sit inside the notice window, the stall's menu may have changed.
  // Land the guest on the first step that no longer holds rather than on a
  // Review that would only block at payment.
  const draftChecked = useRef(false);
  useEffect(() => {
    if (draftChecked.current || !hydrated.current || !menuSettled) return;
    if (pendingVendorId || (stallId && !stall)) return;
    draftChecked.current = true;
    const target =
      step > 1 && !stepValid(1) ? 1 : step > 2 && !stepValid(2) ? 2 : step;
    // Deferred a tick so the step change isn't a cascading in-effect render.
    if (target !== step) queueMicrotask(() => setStep(target));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuSettled, pendingVendorId, stallId, stall, step]);

  /* ─── Handlers ─────────────────────────────────────────────────────── */
  const openCartToast = useCallback(() => {
    actionToast(t("Opening your cart.", "आपका कार्ट खुल रहा है।"), "default");
  }, [actionToast, t]);

  const goToStep = useCallback(
    (next: number) => {
      if (next === TOTAL_STEPS && step !== TOTAL_STEPS) openCartToast();
      setStep(next);
    },
    [step, openCartToast],
  );

  // The toast fires here, not inside the setStep updater: updaters must be
  // pure (it updated ToastProvider mid-render and doubled under StrictMode).
  const goNext = () => {
    const next = Math.min(TOTAL_STEPS, step + 1);
    if (next === TOTAL_STEPS && step !== TOTAL_STEPS) openCartToast();
    setStep(next);
  };
  // Continue never greys out: a tap with something still missing opens the
  // "Before you continue" popup instead of moving on.
  const [blockersOpen, setBlockersOpen] = useState(false);
  const tryNext = () => (canNext ? goNext() : setBlockersOpen(true));
  const goBack = () => setStep((s) => Math.max(1, s - 1));
  // Leaving the menu step (the flow's first real screen): back to wherever the
  // guest came from on this site (a caterer's page, the catalogue), else the
  // Brands page for this stall type.
  const exitMenu = () => {
    const fromSite =
      typeof document !== "undefined" && document.referrer.startsWith(window.location.origin);
    if (fromSite && window.history.length > 1) window.history.back();
    else window.location.assign(brandsHref);
  };

  // Start over drops every pick — including the stall — so it lands back where
  // the flow begins: the stall-type grid.
  const startOver = () => {
    clearStallDraft();
    // A new order gets a new id — never the one an earlier checkout used.
    rotateBookingSalt();
    if (typeof window !== "undefined") window.location.assign("/book/stall");
  };

  const applyCouponCode = (raw: string) => {
    const code = raw.trim().toUpperCase();
    const found = liveCoupons.find((c) => c.code.toUpperCase() === code);
    if (found) {
      setAppliedCoupon(found);
      setCouponInput(found.code);
      setCouponError("");
    } else {
      setAppliedCoupon(null);
      setCouponError(
        couponsLoadFailed
          ? t(
              "We couldn't load the latest offers, so we can't check this code right now. Check your connection and reload the page to try again.",
              "हम ताज़ा ऑफ़र लोड नहीं कर सके, इसलिए अभी यह कोड जाँच नहीं सकते। कनेक्शन जाँचें और फिर से कोशिश करने के लिए पेज रीलोड करें।",
            )
          : t(
              "That coupon code doesn't look right — give it another try.",
              "यह कूपन कोड सही नहीं लग रहा — एक बार फिर से देख लें।",
            ),
      );
    }
  };
  const applyCoupon = () => applyCouponCode(couponInput);
  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput("");
    setCouponError("");
  };

  const buildEmiPlanForOrder = (paid: number = paidAmount): EmiPlan | undefined => {
    const total = Math.round(grandTotal);
    const balance = total - paid;
    if (emiCount <= 1 || paid <= 0 || balance <= 0) return undefined;
    if (!emiOptionsForEvent(eventDate).includes(emiCount)) return undefined;
    return buildEmiPlan(balance, emiCount, eventDate);
  };

  /** The chosen dishes grouped by course — the shape the receipt, invoice and
   *  WhatsApp summary all render from. */
  const menuGroups = useMemo(
    () =>
      (stall?.courses ?? [])
        .map((c) => {
          const picks = itemsFor(c.id);
          const names = c.items
            .filter((it) => picks.includes(it.id))
            .map((it) => it.name);
          return names.length ? { heading: c.name, items: names } : null;
        })
        .filter((g): g is { heading: string; items: string[] } => g !== null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stall, categoryItems],
  );
  // The cart's photo rows — each picked dish with its photo; a varied course
  // prices dish by dish, a set menu bills once for the whole spread.
  const cartMenu = useMemo<CartCourse[]>(
    () =>
      (stall?.courses ?? [])
        .map((c): CartCourse | null => {
          const picks = itemsFor(c.id);
          const items = c.items
            .filter((it) => picks.includes(it.id))
            .map((it) => ({
              id: it.id,
              name: displayDishName(it.name),
              photo: it.photo,
              price: c.fixed ? 0 : dishPrice(it, c),
            }));
          return items.length
            ? { id: c.id, name: c.name, fixed: c.fixed, perPlate: c.perPlate, items }
            : null;
        })
        .filter((c): c is CartCourse => c !== null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stall, categoryItems],
  );

  // The food line every order artifact prints — the canonical preference,
  // with the actual plate mix spelled out when it's mixed.
  const splitText = splitSummary(nonVegGuests, guests);
  const foodLabel =
    foodPreference === PREF_BOTH && splitText
      ? `${foodPreference} (${splitText})`
      : foodPreference;

  const buildReceipt = (): string => {
    const occ = resolveOccasion(occasionId);
    const cityObj = resolveCity(cityId);
    const menuLines = menuGroups
      .map((g) => `  • ${g.heading}: ${g.items.join(", ")}`)
      .join("\n");
    const addOnLines = stallAddOns
      .filter((a) => selectedAddOns.includes(a.id))
      .map((a) => {
        const v = addOnVendorName(a.id);
        return v ? `  • ${a.name} — ${v}` : `  • ${a.name}`;
      })
      .join("\n");

    const lines = [
      "BHOJPATRA — BOOKING RECEIPT",
      `Booking ID: ${bookingId}`,
      "",
      `Occasion: ${occ ? occ.name : "-"}`,
      `Plan:     Single Stall`,
      `Stall:    ${stall?.name ?? "-"}`,
      `Date:     ${eventDate || "-"}`,
      `Serving:  ${servingTimeLabel(mealTime, eventTime) || "-"}`,
      `Food:     ${foodLabel || "-"}`,
      `City:     ${cityObj ? cityObj.name : "-"}`,
      `Venue:    ${venue || "-"}`,
      `Guests:   ${guests}`,
      "",
      "Menu:",
      menuLines || "  -",
      "",
    ];
    if (addOnLines) lines.push("Extras:", addOnLines, "");
    lines.push(
      `Subtotal:    ${money(subtotal)}`,
      `Extras:      ${money(addOnsTotal)}`,
    );
    if (selectedService)
      lines.push(`Service:     ${selectedService.name} (${money(serviceTotal)})`);
    if (venueFee > 0) lines.push(`Venue Fee:   ${money(venueFee)}`);
    if (discount > 0) lines.push(`Discount:    - ${money(discount)}`);
    lines.push(`${gstLabel(foodGstRate)}:   ${money(gst)}`);
    if (guests > 0)
      lines.push(
        `Per Plate:   ≈ ${money(perPlateCost(grandTotal, guests))} × ${guests} guests`,
      );
    lines.push(`Grand Total: ${money(grandTotal)}`);
    const emiPlan = buildEmiPlanForOrder();
    if (emiPlan) {
      lines.push(
        "",
        `Advance Paid: ${money(paidAmount)}`,
        "Payment Plan (EMI):",
        formatEmiPlanText(emiPlan),
      );
    }
    return lines.join("\n");
  };

  const buildInvoice = (paid: number = paidAmount): InvoiceData => {
    const occ = resolveOccasion(occasionId);
    const cityObj = resolveCity(cityId);

    const lines: InvoiceData["lines"] = [];
    if (perPlate > 0) {
      lines.push({
        label: `${stall?.name ?? "Single Stall"} menu (${money(perPlate)}/plate × ${guests})`,
        amount: subtotal,
      });
    }
    stallAddOns
      .filter((a) => selectedAddOns.includes(a.id))
      .forEach((a) => {
        const v = addOnVendorName(a.id);
        const name = v ? `${a.name} — ${v}` : a.name;
        lines.push({
          label: a.perPlate
            ? `${name} (${money(a.price)}/plate × ${guests})`
            : name,
          amount: a.perPlate ? a.price * guests : a.price,
        });
      });
    if (selectedService) {
      lines.push({
        label: selectedService.perPlate
          ? `Service — ${selectedService.name} (${money(serviceRate(selectedService, guests))}/guest × ${guests})`
          : `Service — ${selectedService.name}`,
        amount: serviceTotal,
      });
    }
    if (venueFee > 0) {
      lines.push({
        label: `${venue || "Venue"} — venue booking fee`,
        amount: venueFee,
      });
    }

    return {
      id: bookingId,
      dateLabel: new Date().toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      customerName: customerName.trim() || undefined,
      customerPhone: customerPhone.trim() || undefined,
      customerEmail: customerEmail.trim() || undefined,
      occasion: occ?.name ?? "Feast",
      eventDate: eventDate ? formatEventDate(eventDate) : "-",
      servingTime: servingTimeLabel(mealTime, eventTime) || undefined,
      foodPreference: foodLabel || undefined,
      city: cityObj?.name ?? "-",
      venue: venue || "-",
      guests,
      packageName: stall ? `Single Stall — ${stall.name}` : "Single Stall",
      lines,
      menu: menuGroups.map((g) => ({
        heading: g.heading,
        items: g.items.join(", "),
      })),
      subtotal,
      addOnsTotal,
      discount,
      gst,
      gstLabel: gstLabel(foodGstRate),
      grandTotal,
      paid,
    };
  };

  const downloadMenu = () => downloadInvoice(buildInvoice());

  const buildWhatsAppMessage = (): string => {
    const occ = resolveOccasion(occasionId);
    const cityObj = resolveCity(cityId);
    const menuLines = menuGroups
      .map((g) => `${g.heading}: ${g.items.join(", ")}`)
      .join("\n");
    const addOnLines = stallAddOns
      .filter((a) => selectedAddOns.includes(a.id))
      .map((a) => {
        const v = addOnVendorName(a.id);
        return v ? `${a.name} (${v})` : a.name;
      })
      .join(", ");
    const advance = Math.round(grandTotal * ADVANCE_RATE);
    const balance = Math.max(0, Math.round(grandTotal) - paidAmount);
    const paymentLines =
      paidAmount > 0
        ? `\nPaid${paidAmount >= Math.round(grandTotal) ? " (full)" : " (advance)"}: ${money(paidAmount)}\nBalance Due: ${money(balance)}` +
          (paymentRef ? `\nTransaction Ref: ${paymentRef}` : "")
        : `\nAdvance to confirm (10%): ${money(advance)}`;
    const contactLines =
      (customerName.trim() ? `Name: ${customerName.trim()}\n` : "") +
      (customerPhone.trim() ? `Phone: ${customerPhone.trim()}\n` : "") +
      (customerEmail.trim() ? `Email: ${customerEmail.trim()}\n` : "");
    const emiPlan = buildEmiPlanForOrder();
    const emiLines = emiPlan
      ? `\nPayment Plan (EMI):\n${formatEmiPlanText(emiPlan)}`
      : "";
    return (
      `Bhojpatra Single Stall Booking (${bookingId})\n` +
      contactLines +
      `Payment: ${ORDER_PAYMENT_LABELS[payMethod].en}\n` +
      `Occasion: ${occ ? occ.name : "-"}\n` +
      `Stall: ${stall?.name ?? "-"}\n` +
      `Date: ${eventDate || "-"}\n` +
      (servingTimeLabel(mealTime, eventTime)
        ? `Serving: ${servingTimeLabel(mealTime, eventTime)}\n`
        : "") +
      (foodLabel ? `Food: ${foodLabel}\n` : "") +
      `City: ${cityObj ? cityObj.name : "-"}\n` +
      `Venue: ${venue || "-"}\n` +
      `Guests: ${guests}\n` +
      (menuLines ? `\nMenu:\n${menuLines}\n` : "") +
      (addOnLines ? `\nExtras: ${addOnLines}\n` : "") +
      (selectedService
        ? `\nService: ${selectedService.name} (${money(serviceTotal)})\n`
        : "") +
      (guests > 0
        ? `\nPer Plate: ≈ ${money(perPlateCost(grandTotal, guests))} × ${guests} guests`
        : "") +
      `\nGrand Total: ${money(grandTotal)}` +
      paymentLines +
      emiLines
    );
  };
  const whatsappHref = `https://wa.me/919918359017?text=${encodeURIComponent(
    buildWhatsAppMessage(),
  )}`;

  /** The checks every order submission repeats (the event brief is still
   *  editable on Review, so the earlier steps are re-validated here too).
   *  Returns the first problem, or "" when the order may go to the server. */
  const orderProblem = (): string => {
    if (reviewBlocker) return reviewBlocker;
    if (!customerName.trim())
      return t("Please enter your name.", "कृपया अपना नाम दर्ज करें।");
    if (customerPhone.replace(/\D/g, "").length < 10)
      return t("Please enter a valid phone number.", "कृपया सही फ़ोन नंबर दर्ज करें।");
    if (!isValidEmail(customerEmail))
      return t("Please enter a valid email address.", "कृपया सही ईमेल पता दर्ज करें।");
    return "";
  };

  /**
   * Send the order to the server. The server re-prices it from its own data,
   * validates the coupon, the vendor's terms and calendar, and decides `paid`
   * and `status` itself — this sends only what was ordered.
   *
   *  • "pay"   — checkout is about to open: the order is stored Pending (and
   *              hidden from the vendor) BEFORE any money moves, so the payment
   *              always lands on an order that exists; the payment itself then
   *              confirms it server-side.
   *  • "place" — pay-later (Connect), or a retry once a payment is in.
   *
   * The id is the frozen session id (`bookingId`), so a retry or a re-opened
   * checkout updates the same order instead of creating another.
   */
  const placeOrder = async (
    intent: "pay" | "place",
  ): Promise<
    | { ok: true; status: "Pending" | "Confirmed" }
    | { ok: false; error: string; info: FailureInfo }
  > => {
    const occ = resolveOccasion(occasionId);
    const cityObj = resolveCity(cityId);

    // The stall itself plus every counter vendor, deduped — retained on the
    // order so each can be rated individually later (My Bookings).
    const bookedVendors = Array.from(
      new Map(
        [
          ...(stall ? [{ id: stall.id, name: stall.name }] : []),
          ...selectedAddOns.flatMap((id) => {
            const v = extrasRoster.find((x) => x.id === addOnVendorId(id));
            return v ? [{ id: v.id, name: v.name }] : [];
          }),
        ].map((v) => [v.id, v] as const),
      ).values(),
    );
    const vendorLabel =
      bookedVendors.map((v) => v.name).join(", ") || "Bhojpatra";

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: bookingId,
          intent,
          customer: customerName.trim(),
          phone: customerPhone.trim(),
          email: customerEmail.trim(),
          occasion: occ?.name ?? "Feast",
          date: formatEventDate(eventDate),
          eventDateISO: eventDate,
          ...(mealTime ? { mealTime } : {}),
          ...(eventTime ? { eventTime } : {}),
          ...(foodPreference ? { foodPreference } : {}),
          packageId: STALL_PACKAGE_ID,
          guests,
          // Craft-my-plate split — structured, so admin / vendors see exactly
          // how many veg vs non-veg plates to cook.
          ...(nonVegGuests !== null
            ? { vegGuests: guests - nonVegGuests, nonVegGuests }
            : {}),
          vendor: vendorLabel,
          city: cityObj?.name ?? "—",
          venue: venue.trim() || undefined,
          amount: Math.round(grandTotal),
          paymentMethod: payMethod,
          // The server builds the EMI schedule itself from the count.
          ...(emiCount > 1 ? { emiCount } : {}),
          referralCode: selfReferral
            ? undefined
            : referralCode.trim() || undefined,
          referrerName: selfReferral ? undefined : referrerName || undefined,
          referrerType: selfReferral ? undefined : referrerType || undefined,
          ...(bookedVendors.length ? { vendors: bookedVendors } : {}),
          ...(selectedService
            ? {
                service: {
                  id: selectedService.id,
                  name: selectedService.name,
                  price: serviceTotal,
                },
              }
            : {}),
          receipt: buildReceipt(),
          invoice: buildInvoice(0),
          // What this total was built from — the server re-prices the order
          // from its own data and refuses a total that doesn't match.
          pricing: {
            stallId: stall?.id ?? stallId,
            picks: Object.fromEntries(
              (stall?.courses ?? [])
                .map((c) => [c.id, itemsFor(c.id)] as const)
                .filter(([, ids]) => ids.length > 0),
            ),
            addOnIds: selectedAddOns,
            serviceId: selectedService?.id ?? "",
            venueFee,
            couponCode: appliedCoupon?.code ?? "",
          },
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        code?: string;
        order?: { status?: string };
      } | null;
      if (!res.ok) {
        // A coupon the server won't honour comes off the order, so the guest
        // sees the corrected total before trying again.
        if (data?.code === "COUPON_INVALID") {
          setAppliedCoupon(null);
          setCouponError(data.error ?? "");
        }
        // Someone took the slot since the calendar was read — re-read it so
        // the date picker and the blockers show the clash too.
        if (data?.code === "SLOT_TAKEN") setAvailabilityNonce((n) => n + 1);
        return {
          ok: false,
          error:
            data?.error ??
            t(
              "Couldn't place your booking. Please try again.",
              "आपकी बुकिंग नहीं हो सकी। कृपया पुनः प्रयास करें।",
            ),
          info: { status: res.status, code: data?.code, message: data?.error },
        };
      }
      setOrderPlaced(true);
      return {
        ok: true,
        status: data?.order?.status === "Confirmed" ? "Confirmed" : "Pending",
      };
    } catch {
      return {
        ok: false,
        error: t(
          "Network error. Please check your connection and try again.",
          "नेटवर्क त्रुटि। कृपया अपना कनेक्शन जाँचें और पुनः प्रयास करें।",
        ),
        info: networkFailure,
      };
    }
  };

  /** Pop up the friendly, specific explanation for a failed order submit —
   *  what happened, what it means for their money, and the next action. */
  const reportOrderFailure = (info: FailureInfo, intent: "pay" | "place") =>
    showError(
      bookingFailureSpec({
        t,
        info,
        bookingId,
        intent,
        // A payment already recorded server-side (verified) — say it's safe.
        paid:
          paidAmount > 0 ? { amount: paidAmount, ref: paymentRef || bookingId } : null,
        // A "pay" attempt is retried by tapping Pay again (it re-runs this).
        retry: intent === "place" ? () => void handleConfirm() : undefined,
        editField: (field) => {
          setCartEventOpen(true);
          focusBrief(field);
        },
        reload: () => window.location.reload(),
        startNew: startOver,
        relogin: () => void refreshSession(),
        brandsHref,
      }),
    );

  /** Land on the success screen with what the server says about the order. */
  const finishOrder = (status: "Pending" | "Confirmed") => {
    setOrderStatus(status);
    setConfirmed(true);
    setConfirming(false);
    clearStallDraft();
    rotateBookingSalt();
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Right before checkout takes money: create (or refresh) the order on the
  // server, Pending and server-priced. Any rule it breaks — price changed,
  // slot taken, coupon expired, too-short notice — stops the payment here.
  const beforePay = async (): Promise<boolean> => {
    setConfirmError("");
    const problem = orderProblem();
    if (problem) {
      setConfirmError(problem);
      reportOrderFailure({ status: 400, message: problem }, "pay");
      return false;
    }
    const result = await placeOrder("pay");
    if (!result.ok) {
      setConfirmError(result.error);
      reportOrderFailure(result.info, "pay");
      return false;
    }
    return true;
  };

  // The payment is in (gateway-verified) or reported (manual UPI). The server
  // has already synced the order from the ledger — read its real status back.
  const afterPaid = async (amount: number, ref: string, verified = true) => {
    setPaymentRef(ref);
    if (verified) setPaidAmount(amount);
    else setPaymentVerifying(true);
    setConfirming(true);
    let status: "Pending" | "Confirmed" = "Pending";
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json().catch(() => null)) as {
        order?: { status?: string; paid?: number };
      } | null;
      if (data?.order?.status === "Confirmed") status = "Confirmed";
      if (typeof data?.order?.paid === "number" && data.order.paid > 0) {
        setPaidAmount(data.order.paid);
      }
    } catch {
      // The payment is safe either way; the screen just says Pending — and
      // the success screen tells them why, with their references.
      setStatusAttention(
        statusCheckFailureSpec({ t, bookingId, paid: amount, ref, verified }),
      );
    }
    finishOrder(status);
  };

  // The pay-later (Connect) submit, or a retry once a payment is in.
  const handleConfirm = async () => {
    actionToast(t("Confirming booking…", "बुकिंग की पुष्टि हो रही है…"));
    setConfirmError("");
    const problem = orderProblem();
    if (problem) {
      setConfirmError(problem);
      reportOrderFailure({ status: 400, message: problem }, "place");
      return;
    }
    setConfirming(true);
    const result = await placeOrder("place");
    if (!result.ok) {
      setConfirmError(result.error);
      setConfirming(false);
      reportOrderFailure(result.info, "place");
      return;
    }
    finishOrder(result.status);
  };

  /* ─── Render ───────────────────────────────────────────────────────── */
  const stepLabels = [
    t("Menu", "मेन्यू"),
    t("Extras & Essentials", "एक्स्ट्रा और ज़रूरी सामान"),
    t("Cart", "कार्ट"),
  ];

  // The event brief — the same always-editable card the tiered wizard carries,
  // so occasion / date / city / guests are gathered once and identically on
  // both flows instead of hiding inside a step.
  const renderEventBar = (mobileCollapse = false) => (
    <EventBar
      lang={lang}
      t={t}
      occasionId={occasionId}
      setOccasionId={pickOccasionId}
      customOccasion={customOccasion}
      setCustomOccasion={setCustomOccasion}
      occasionList={occasionList}
      eventDate={eventDate}
      setEventDate={setEventDate}
      mealTime={mealTime}
      setMealTime={setMealTime}
      mealRequired
      eventTime={eventTime}
      setEventTime={setEventTime}
      foodPreference={foodPreference}
      setFoodPreference={setFoodPreference}
      nonVegGuests={nonVegGuests}
      setNonVegMix={setNonVegMix}
      cityId={cityId}
      setCityId={setCityId}
      customCity={customCity}
      setCustomCity={setCustomCity}
      locations={locations}
      guests={guests}
      setGuests={setGuests}
      paxMin={minGuests}
      paxMax={MAX_GUESTS}
      leadWarning={leadWarning}
      bookedDates={stallBookedDates}
      offDates={stallOffDates}
      takenMeals={eventDate ? takenMeals(stallAvailability, eventDate) : []}
      availabilityWarning={availabilityWarning}
      onCheckAvailability={rawStall ? () => setAvailabilityOpen(true) : undefined}
      // Today is pickable only for a stall that takes same-day orders.
      minDaysAhead={stallNoticeTerms?.noticeDays === 0 ? 0 : 1}
      // Review locks the headcount and echoes it in the order summary, so the
      // editable field would be redundant there.
      showGuests={step !== TOTAL_STEPS}
      collapsible={mobileCollapse}
      collapseAt="sm"
      chipSummary
      dense
      focusRequest={briefFocus}
    />
  );

  if (confirmed) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <StepDone
          t={t}
          bookingId={bookingId}
          occasion={resolveOccasion(occasionId)}
          eventDate={eventDate ? formatEventDate(eventDate) : ""}
          city={resolveCity(cityId)}
          venue={venue}
          guests={guests}
          grandTotal={grandTotal}
          paidAmount={paidAmount}
          paymentRef={paymentRef}
          referrerName={selfReferral ? "" : referrerName}
          onDownload={downloadMenu}
          whatsappHref={whatsappHref}
          status={orderStatus}
          verifying={paymentVerifying}
          attention={statusAttention}
        />
      </div>
    );
  }

  // Only Review runs beside the order summary; every earlier step takes the
  // full width. The running total is shown on Review, not on the sticky bar.
  const showSummary = step === TOTAL_STEPS;
  // The stall-type grid owns the whole screen: it carries its own way onward
  // (a tile), so the wizard's step nav —
  // a disabled Continue over a duplicate back-link — would only be noise.
  // A stall named by the draft or the URL that the live roster hasn't answered
  // for yet — show a hold, not the stall-type grid (which would flash and then
  // vanish) and not the hand-off panel.
  const stallLoading =
    !menuSettled && !stall && Boolean(stallId || pendingVendorId);
  const showTypePicker =
    step === 1 && !stall && !stallLoading && !pendingVendorId && !missingBrand;

  // Phones: the steps as sticky tabs. On the menu step they sit under the
  // stall card; elsewhere they lead the step.
  const stepTabs = (
    <StepTabs
      t={t}
      step={step}
      labels={stepLabels}
      onPick={(n) => (n === step + 1 ? tryNext() : goToStep(n))}
      onStartOver={startOver}
    />
  );

  return (
    // overflow-x-clip, not -hidden: hidden would make this a scroll container
    // and pin the sticky step tabs to it instead of the page.
    <section className="app-bottom-safe relative mx-auto w-full max-w-[90rem] overflow-x-clip px-3 pb-4 pt-1 sm:px-6 sm:py-8 lg:px-8 lg:pb-12 lg:pt-3">
      {/* Same editorial opening the tiered flow leads with, so the Single Stall
          plan reads as a first-class plan rather than a stripped-down one.
          Phones drop it for a minimal, low-scroll flow. */}
      <WizardHero
        dense
        eyebrow={t("SINGLE STALL", "सिंगल स्टॉल")}
        title={t("One Stall, One Great Menu", "एक स्टॉल, एक बढ़िया मेन्यू")}
        sub={t(
          "One verified stall runs your whole order — their menu, their price, and nothing you didn't ask for.",
          "एक वेरिफाइड स्टॉल आपका पूरा ऑर्डर संभालता है — उनका मेन्यू, उनकी कीमत, और कुछ भी फ़ालतू नहीं।",
        )}
        chips={[
          t("3 guided steps", "3 आसान चरण"),
          t("One trusted caterer", "एक भरोसेमंद कैटरर"),
          t("Pay for what you pick", "जो चुनें उसी का भुगतान"),
        ]}
        aside={
          <a
            href="/book"
            className="whitespace-nowrap rounded-full border border-cream/35 bg-black/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-cream transition hover:bg-black/20 sm:text-xs"
          >
            {t("Want a full feast package?", "पूरा फीस्ट पैकेज चाहिए?")} →
          </a>
        }
      />

      {/* Phones: the step content (led by the sticky step tabs), then the
          event brief chip (flex order). From sm on, the stepper card and the
          brief sit up top. */}
      <div className="flex flex-col">
      <div className="mb-1 hidden sm:block">
        <ProgressRail
          t={t}
          step={step}
          totalSteps={TOTAL_STEPS}
          stepLabels={stepLabels}
          onStartOver={startOver}
          compact
          dense
        />
      </div>
      {/* The brief sits after the step on phones; while it's incomplete the
          chip itself turns red and names what to add. */}
      {/* The cart lists the event itself, so there the brief stays mounted
          but unseen — "Edit" opens its (portalled) sheet on phones and shows
          it inline from tablet up. */}
      <div
        className={
          step !== TOTAL_STEPS
            ? "order-2 sm:order-1"
            : cartEventOpen
              ? "hidden sm:order-1 sm:block"
              : "hidden"
        }
      >
        {feastOnlyOccasion && (
          <p
            role="status"
            className="mb-3 rounded-2xl border border-maroon/20 bg-cream/40 px-4 py-3 text-sm text-ink"
          >
            {feastOnlyOccasionText}{" "}
            <a
              href={`/book?occasion=${encodeURIComponent(feastOnlyOccasion.id)}`}
              className="font-semibold text-maroon underline underline-offset-4"
            >
              {t("Plan a Feast", "फीस्ट प्लान करें")} →
            </a>
          </p>
        )}
        {renderEventBar(true)}
      </div>

      <div
        className={
          "order-1 sm:order-2 " +
          (showSummary
            ? "grid gap-3 sm:mt-7 sm:gap-7 lg:mt-3 xl:grid-cols-[minmax(0,1fr)_21rem]"
            : "sm:mt-7 lg:mt-3")
        }
      >
        <div className="min-w-0">
          {/* The stall-type grid is a picker, not a step — no tabs over it. */}
          {!(step === 1 && (stall || showTypePicker)) && stepTabs}
          {/* Step 1 · the chosen stall's menu. Without a stall the guest picks a
              stall TYPE first, then the caterer who runs it on the Brands page
              — the only place stalls themselves are picked. A broken brand
              link skips the grid and shows live alternatives straight away. */}
          {step === 1 &&
            (stall ? (
              <>
              <BackLink onClick={exitMenu} label={t("Back", "पीछे")} className="mb-1 lg:-mb-1" />
              <StepStallMenu
                t={t}
                lang={lang}
                stall={stall}
                activeCat={activeCat}
                setActiveCat={setActiveCat}
                itemsFor={itemsFor}
                toggleItem={toggleItem}
                toggleCourse={toggleCourse}
                perPlate={perPlate}
                pickedCount={pickedCount}
                brandsHref={brandsHref}
                onBrandsNavigate={flashBrands}
                nonVegGuests={nonVegGuests}
                missingStallType={
                  missingStallType
                    ? lang === "hi"
                      ? missingStallType.nameHi
                      : missingStallType.name
                    : ""
                }
                hiddenDishes={dietView.hiddenDishes}
                blockedCourses={dietView.blockedCourses}
                stepTabs={stepTabs}
              />
              </>
            ) : stallLoading ? (
              <p className="text-sm text-ink-soft">{t("Loading…", "लोड हो रहा है…")}</p>
            ) : showTypePicker ? (
              <>
                {/* The picker is the flow's first screen and hides the step
                    nav, so it carries its own way out. */}
                <FlowBackLink href="/" label={t("Back to home", "होम पर वापस")} />
                <StallTypePicker
                  t={t}
                  lang={lang}
                  cityLabel={catalogCity}
                  counts={stallTypeCount}
                  // Both rosters feed the counts — until they answer, show
                  // placeholder tiles rather than a premature "No stalls".
                  loading={!menuSettled || !vendorsLoaded}
                  images={tileImages}
                  selectedId={counterType}
                  hrefFor={stallTypeHref}
                  onTypeNavigate={(typeId) => {
                    const st = stallTypeById(typeId);
                    flashBrands(
                      st ? (lang === "hi" ? st.nameHi : st.name) : undefined,
                    );
                  }}
                />
              </>
            ) : (
              <>
                <FlowBackLink href="/" label={t("Back to home", "होम पर वापस")} />
                <StallHandoff
                  t={t}
                  missingBrand={missingBrand}
                  brandsHref={brandsHref}
                  onBrowseBrands={() => flashBrands()}
                />
              </>
            ))}

          {step === 2 && (
            <StepStallDetails
              t={t}
              lang={lang}
              guests={guests}
              addOnItems={stallAddOns}
              extrasStatus={extrasStatus}
              onRetryExtras={() => {
                setVendorEssential(null);
                setExtrasRetry((n) => n + 1);
              }}
              selectedAddOns={selectedAddOns}
              toggleAddOn={toggleAddOn}
              addOnVendorId={addOnVendorId}
              setAddOnVendor={setAddOnVendor}
              services={services}
              serviceId={serviceId}
              setServiceId={pickService}
              counterVendors={extrasRoster}
              vendorsForCounter={vendorsForCounter}
              nonVegGuests={nonVegGuests}
            />
          )}

          {step === TOTAL_STEPS && (
              <StepStallConfirm
                t={t}
                resumePay={resumePay}
                onResumeSpent={setResumePay}
                sellers={orderSellers}
                stall={stall}
                cartMenu={cartMenu}
                guests={guests}
                occasion={resolveOccasion(occasionId)}
                eventDate={eventDate}
                servingLabel={servingTimeLabel(mealTime, eventTime)}
                foodPreference={foodLabel}
                city={resolveCity(cityId)}
                venue={venue}
                setVenue={setVenue}
                venueFee={venueFee}
                addOnItems={stallAddOns}
                selectedAddOns={selectedAddOns}
                addOnVendorName={addOnVendorName}
                serviceName={selectedService?.name ?? ""}
                serviceTotal={serviceTotal}
                couponInput={couponInput}
                setCouponInput={setCouponInput}
                appliedCoupon={appliedCoupon}
                couponError={couponError}
                applyCoupon={applyCoupon}
                applyCouponCode={applyCouponCode}
                removeCoupon={removeCoupon}
                preDiscount={preDiscount}
                couponDiscount={couponDiscount}
                referralDiscount={referralDiscount}
                referralPercent={referralCustomerPercent}
                referralCode={referralCode}
                setReferralCode={setReferralCode}
                referrerName={referrerName}
                selfReferral={selfReferral}
                customerName={customerName}
                setCustomerName={setCustomerName}
                customerPhone={customerPhone}
                setCustomerPhone={setCustomerPhone}
                customerEmail={customerEmail}
                setCustomerEmail={setCustomerEmail}
                knownContact={knownContact}
                bookingId={bookingId}
                grandTotal={grandTotal}
                paidAmount={paidAmount}
                payMethod={payMethod}
                setPayMethod={setPayMethod}
                emiCount={emiCount}
                setEmiCount={setEmiCount}
                onPaid={(amount, ref, verified) => {
                  void afterPaid(amount, ref, verified);
                }}
                onBeforePay={beforePay}
                couponList={liveCoupons}
                confirming={confirming}
                confirmError={confirmError}
                onConfirm={() => void handleConfirm()}
                onBrandsNavigate={flashBrands}
                onEditMenu={() => setStep(1)}
                onEditExtras={() => setStep(2)}
                onEditEvent={() => {
                  setCartEventOpen(true);
                  focusBrief("occasion");
                }}
                brandsHref={brandsHref}
                whatsappHref={whatsappHref}
                blocker={reviewBlocker}
                summary={
                  <StallSummary
                    expanded
                    t={t}
                    stall={stall}
                    guests={guests}
                    perPlate={perPlate}
                    subtotal={subtotal}
                    addOnsTotal={addOnsTotal}
                    serviceTotal={serviceTotal}
                    venueFee={venueFee}
                    discount={discount}
                    gst={gst}
                    gstLine={gstLine}
                    grandTotal={grandTotal}
                    pickedCount={pickedCount}
                  />
                }
                paySummary={
                  <BookingSummary
                    t={t}
                    stall={stall}
                    occasion={resolveOccasion(occasionId)}
                    eventDate={eventDate}
                    guests={guests}
                    city={resolveCity(cityId)}
                    perPlate={perPlate}
                    subtotal={subtotal}
                    addOnsTotal={addOnsTotal}
                    serviceTotal={serviceTotal}
                    venueFee={venueFee}
                    discount={discount}
                    gst={gst}
                    gstLine={gstLine}
                    grandTotal={grandTotal}
                  />
                }
              />
            )}
        </div>

        {/* Below xl the cart carries its own expanded copy, after the coupon. */}
        {showSummary && (
          <aside className="hidden xl:sticky xl:top-24 xl:block xl:self-start">
            <StallSummary
              t={t}
              stall={stall}
              guests={guests}
              perPlate={perPlate}
              subtotal={subtotal}
              addOnsTotal={addOnsTotal}
              serviceTotal={serviceTotal}
              venueFee={venueFee}
              discount={discount}
              gst={gst}
              gstLine={gstLine}
              grandTotal={grandTotal}
              pickedCount={pickedCount}
              onEditMenu={() => setStep(1)}
            />
          </aside>
        )}
      </div>
      </div>

      {/* Step nav — Back / Continue on desktop and a sticky bar on phones.
          The order total waits for Review. What still blocks Continue opens
          as a popup on tap. Review carries its own actions, so the nav stops
          before it. */}
      {step < TOTAL_STEPS && !showTypePicker && (
        <div className="md:mt-10">
          {/* "Availability" beside the date: the stall vendor's calendar.
              Picking an open day (and meal) writes it into the brief. */}
          {availabilityOpen &&
            rawStall &&
            createPortal(
              <VendorAvailabilitySheet
                open
                onClose={() => setAvailabilityOpen(false)}
                vendorId={rawStall.id}
                vendorName={rawStall.name}
                date={eventDate}
                mealTime={mealTime}
                continueLabel={t("Use this date", "यह तारीख़ चुनें")}
                onContinue={(date, meal) => {
                  setEventDate(date);
                  if (meal) setMealTime(meal);
                  setAvailabilityOpen(false);
                  setAvailabilityNonce((n) => n + 1);
                }}
              />,
              document.body,
            )}
          {blockersOpen && nextBlockers.length > 0 && (
            <BlockerPopup
              t={t}
              blockers={nextBlockers}
              onClose={() => setBlockersOpen(false)}
              onPick={(field) => {
                setBlockersOpen(false);
                focusBrief(field);
              }}
            />
          )}
          {/* Desktop nav — Back only once there's a step behind this one; the
              menu step's own way back is to the Brands page, in its header. */}
          <div className="hidden items-center justify-between md:flex">
            {step > 1 ? (
              <BackLink onClick={goBack} label={t("Back", "पीछे")} />
            ) : (
              <BackLink
                href={brandsHref}
                label={t("Back to all stalls", "सभी स्टॉल पर वापस")}
              />
            )}
            <Button
              onClick={tryNext}
              aria-disabled={!canNext}
              className={canNext ? undefined : "opacity-50"}
            >
              {`${
                step === 2 && selectedAddOns.length === 0 && !selectedService
                  ? t("Skip", "छोड़ें")
                  : t("Continue", "आगे")
              } · ${stepLabels[step]} →`}
            </Button>
          </div>
          {/* Mobile sticky chrome is navigation only. The order total
              waits for the review step, so nothing here quotes a price. */}
          <div ref={dockRef} className="app-sticky-cta md:hidden">
            <div className="mx-auto max-w-3xl rounded-2xl border border-maroon/10 bg-white/96 px-3 py-2.5 shadow-pop-up backdrop-blur-xl">
              {/* Why Continue is greyed — said up front instead of only after
                  a tap, so a faded button never reads as broken. */}
              {!canNext && nextBlockers[0] && (
                <p className="mb-1.5 truncate text-[11px] font-semibold leading-tight text-maroon">
                  {nextBlockers[0].text}
                </p>
              )}
              <div className="flex items-center gap-2">
                <BackLink
                  iconOnly
                  onClick={step > 1 ? goBack : exitMenu}
                  label={t("Back", "पीछे")}
                />
                <Button
                  onClick={tryNext}
                  aria-disabled={!canNext}
                  aria-label={`${
                    step === 2 && selectedAddOns.length === 0 && !selectedService
                      ? t("Skip", "छोड़ें")
                      : t("Continue", "आगे")
                  } · ${stepLabels[step]}`}
                  fullWidth
                  className={
                    "min-h-12 flex-1 shrink-0 rounded-xl px-4 text-[14px]" +
                    (canNext ? "" : " opacity-50")
                  }
                >
                  {`${
                    step === 2 && selectedAddOns.length === 0 && !selectedService
                      ? t("Skip", "छोड़ें")
                      : t("Continue", "आगे")
                  } →`}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/** A dish photo that falls back to the placeholder when its own URL fails —
 *  a dead link (e.g. an expired upload) otherwise shows Safari's "?" box. */
function DishPhoto({
  photo,
  id,
  alt,
  sizes,
}: {
  photo?: string;
  id: string;
  alt: string;
  sizes: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = photo && !failed ? photo : dummyDishPhoto(id);
  return (
    <Image
      src={src}
      alt={alt}
      unoptimized={photoNeedsUnoptimized(src)}
      fill
      sizes={sizes}
      className="object-cover"
      onError={() => setFailed(true)}
    />
  );
}

/* ─── Step 1 fallback · no stall chosen yet ───────────────────────────────
 * Stalls are browsed and compared on the Brands page, not in here — it already
 * carries every stall's photos, ratings, cuisine filters and full menu. So a
 * guest who reaches the wizard without one is handed straight back to it. This
 * panel is what they see on the way (and what a `?vendor=` we couldn't resolve
 * lands on, with the brand named).
 */
/** What still stops Continue. Each names the brief field that fixes it (when
 *  there is one), so the notice can jump the guest straight there. */
type Blocker = { text: string; field?: EventField };

/** "Before you continue" — what still blocks Continue, as a centred popup.
 *  A blocker tied to a brief field closes it and jumps to that field. */
function BlockerPopup({
  t,
  blockers,
  onClose,
  onPick,
}: {
  t: (en: string, hi: string) => string;
  blockers: Blocker[];
  onClose: () => void;
  onPick: (field: EventField) => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="blocker-popup-title"
      className="fixed inset-0 z-[90] flex items-center justify-center p-5"
    >
      <button
        type="button"
        aria-label={t("Close", "बंद करें")}
        onClick={onClose}
        className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]"
      />
      <div className="animate-rise relative w-full max-w-sm rounded-2xl bg-white p-5 shadow-pop">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-cream text-maroon"
          >
            ★
          </span>
          <div className="min-w-0 flex-1">
            <p id="blocker-popup-title" className="text-base font-semibold text-ink">
              {t("Before you continue:", "जारी रखने से पहले:")}
            </p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {blockers.map((b) => (
                <li key={b.text} className="text-maroon">
                  {b.field ? (
                    <button
                      type="button"
                      onClick={() => onPick(b.field!)}
                      className="text-left font-semibold underline decoration-maroon/40 underline-offset-2 transition hover:decoration-maroon"
                    >
                      {b.text}
                    </button>
                  ) : (
                    <span className="font-semibold">{b.text}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <Button fullWidth className="mt-5" onClick={onClose} autoFocus>
          {t("OK", "ठीक है")}
        </Button>
      </div>
    </div>,
    document.body,
  );
}

/* ─── Phone step tabs ──────────────────────────────────────────────────
 * Sticky, horizontally scrollable step tabs with an underline under the
 * current one. Steps behind are tappable (go back); the next one behaves like
 * Continue; anything further ahead waits its turn.
 */
function StepTabs({
  t,
  step,
  labels,
  onPick,
  onStartOver,
}: {
  t: (en: string, hi: string) => string;
  /** 1-based current step. */
  step: number;
  labels: string[];
  onPick: (n: number) => void;
  onStartOver: () => void;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  // Keep the current tab in view as the guest moves through the steps.
  useEffect(() => {
    const rail = railRef.current;
    const tab = rail?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!rail || !tab) return;
    rail.scrollTo({
      left: tab.offsetLeft - (rail.clientWidth - tab.offsetWidth) / 2,
      behavior: "smooth",
    });
  }, [step]);

  return (
    <nav
      aria-label={t(`Step ${step} of ${labels.length}`, `चरण ${step} / ${labels.length}`)}
      className="app-sticky-chrome -mx-3 mb-2 flex items-center gap-2 pl-1 pr-3 sm:hidden"
    >
      <div ref={railRef} className="no-scrollbar flex min-w-0 flex-1 overflow-x-auto">
        {labels.map((label, i) => {
          const n = i + 1;
          const done = n < step;
          const active = n === step;
          const reachable = n <= step + 1;
          return (
            <button
              key={label}
              type="button"
              aria-current={active ? "step" : undefined}
              disabled={!reachable}
              onClick={() => !active && onPick(n)}
              className={
                "relative flex flex-auto shrink-0 items-center justify-center gap-1 whitespace-nowrap px-1.5 py-3 text-[12px] font-semibold transition-colors disabled:cursor-default min-[390px]:text-[13px] " +
                (active ? "text-maroon" : done ? "text-ink" : "text-ink/45")
              }
            >
              <span
                aria-hidden="true"
                className={
                  "grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full text-[10px] font-bold leading-none " +
                  (active
                    ? "bg-maroon text-white"
                    : done
                      ? "bg-cream text-maroon"
                      : "bg-cream/50 text-ink/50")
                }
              >
                {done ? "✓" : n}
              </span>
              <span>{label}</span>
              {/* Active underline indicator. */}
              <span
                aria-hidden="true"
                className={
                  "absolute inset-x-1.5 bottom-0 h-[3px] rounded-t-full bg-maroon transition-opacity duration-200 " +
                  (active ? "opacity-100" : "opacity-0")
                }
              />
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={onStartOver}
        aria-label={t("Start over", "फिर से शुरू करें")}
        title={t("Start over", "फिर से शुरू करें")}
        className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-cream text-ink/55 transition-colors hover:border-maroon hover:text-maroon active:scale-95"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-3.5 w-3.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 12a9 9 0 1 0 3-6.7" />
          <path d="M3 3v5h5" />
        </svg>
      </button>
    </nav>
  );
}

/** Back link for screens that hide the wizard's step nav (shared BackLink). */
function FlowBackLink({ href, label }: { href: string; label: string }) {
  return <BackLink href={href} label={label} className="mb-1 lg:-mb-1" />;
}

function StallHandoff({
  t,
  missingBrand,
  brandsHref,
  onBrowseBrands,
}: {
  t: (en: string, hi: string) => string;
  missingBrand: string;
  brandsHref: string;
  onBrowseBrands?: () => void;
}) {
  return (
    <div>
      <SectionHead
        eyebrow={t("Single Stall", "सिंगल स्टॉल")}
        title={t("Choose your stall", "अपना स्टॉल चुनें")}
        sub={t(
          "Every verified stall lives on the Brands page — browse their photos, menus and ratings there, then hit Book Now on the one you want.",
          "हर वेरिफाइड स्टॉल ब्रांड्स पेज पर है — वहाँ उनकी तस्वीरें, मेन्यू और रेटिंग देखें, फिर जो पसंद आए उस पर बुक नाउ दबाएँ।",
        )}
      />

      {missingBrand && (
        <p className="mb-5 rounded-2xl border border-maroon/30 bg-cream/40 px-4 py-3 text-sm text-ink">
          <span aria-hidden="true" className="mr-1.5 text-maroon">
            ★
          </span>
          {t(
            `We couldn't find "${missingBrand}" in the booking roster right now — pick another stall from the Brands page.`,
            `हमें अभी "${missingBrand}" बुकिंग सूची में नहीं मिला — ब्रांड्स पेज से दूसरा स्टॉल चुनें।`,
          )}
        </p>
      )}

      <div className="rounded-[1.5rem] border border-cream bg-white p-6 text-center shadow-card sm:p-10">
        <p className="text-sm leading-relaxed text-ink-soft">
          {t(
            "Pick a stall to start building your menu.",
            "मेन्यू बनाना शुरू करने के लिए एक स्टॉल चुनें।",
          )}
        </p>
        <a
          href={brandsHref}
          onClick={() => onBrowseBrands?.()}
          className="btn-sheen mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-maroon px-6 text-sm font-bold text-cream shadow-card transition hover:-translate-y-0.5 hover:shadow-pop active:scale-95"
        >
          {t("Browse all stalls", "सभी स्टॉल देखें")} →
        </a>
      </div>
    </div>
  );
}


/* ─── Step 1 · Build the stall's menu ─────────────────────────────────── */
function StepStallMenu({
  t,
  lang,
  stall,
  activeCat,
  setActiveCat,
  itemsFor,
  toggleItem,
  toggleCourse,
  perPlate,
  pickedCount,
  brandsHref,
  onBrandsNavigate,
  nonVegGuests,
  missingStallType,
  hiddenDishes,
  blockedCourses,
  stepTabs,
}: {
  t: (en: string, hi: string) => string;
  lang: Lang;
  stall: StallOption;
  /** Phones: the sticky step tabs, placed under the stall card. */
  stepTabs: ReactNode;
  activeCat: number;
  setActiveCat: (n: number) => void;
  itemsFor: (catId: string) => string[];
  toggleItem: (catId: string, itemId: string) => void;
  /** Take or drop a whole set-menu course — the only choice a fixed one offers. */
  toggleCourse: (catId: string) => void;
  perPlate: number;
  pickedCount: number;
  /** Where a different stall is picked — the Brands page, not a step in here. */
  brandsHref: string;
  onBrandsNavigate?: (detail?: string) => void;
  /** The craft-my-plate split, plus what its strict filter took off this
   *  stall's menu — surfaced so the guest knows WHY dishes are missing. */
  nonVegGuests: NonVegCount;
  /** The stall type the guest picked, when this vendor has no menu for it. */
  missingStallType: string;
  hiddenDishes: number;
  blockedCourses: StallCourse[];
}) {
  const pureVeg = nonVegGuests === 0;
  // What the strict filter removed, told plainly. Only a pure-veg plate ever
  // hides anything (veg dishes always pass), so the copy can say so.
  const filterNote =
    pureVeg && (hiddenDishes > 0 || blockedCourses.length > 0)
      ? [
          hiddenDishes > 0
            ? t(
                `${hiddenDishes} non-veg ${hiddenDishes === 1 ? "dish" : "dishes"} hidden`,
                `${hiddenDishes} नॉन-वेज व्यंजन छुपाए गए`,
              )
            : "",
          blockedCourses.length > 0
            ? t(
                `${blockedCourses.length} set-menu ${blockedCourses.length === 1 ? "course" : "courses"} unavailable (spread includes non-veg): ${blockedCourses.map((c) => c.name).join(", ")}`,
                `${blockedCourses.length} तय-मेन्यू कोर्स उपलब्ध नहीं (इनमें नॉन-वेज है): ${blockedCourses.map((c) => c.nameHi).join(", ")}`,
              )
            : "",
        ]
          .filter(Boolean)
          .join(" · ")
      : "";
  const course = stall.courses[activeCat] ?? stall.courses[0];

  // The guest picked a stall type this vendor has no menu for. Say so, rather
  // than offering a stall they didn't ask for.
  if (!course && missingStallType) {
    return (
      <div>
        {stepTabs}
        <SectionHead
          eyebrow={t("Single Stall", "सिंगल स्टॉल")}
          title={t(
            `No ${missingStallType} menu yet`,
            `अभी ${missingStallType} मेन्यू नहीं है`,
          )}
          sub={t(
            `${stall.name} hasn't published a ${missingStallType} menu. Pick another brand for this stall.`,
            `${stall.name} ने ${missingStallType} का मेन्यू नहीं डाला है। इस स्टॉल के लिए कोई और ब्रांड चुनें।`,
          )}
        />
        <a
          href={brandsHref}
          onClick={() => onBrandsNavigate?.(missingStallType)}
          className="inline-flex items-center gap-2 rounded-full bg-maroon px-5 py-2.5 text-sm font-semibold text-cream shadow-soft transition hover:opacity-90"
        >
          {t(`See ${missingStallType} brands`, `${missingStallType} ब्रांड देखें`)}
        </a>
      </div>
    );
  }

  // Nothing on this stall survives a pure-veg plate (an all-non-veg kitchen).
  // Say so and route to veg-friendly brands rather than rendering a bare menu.
  if (!course) {
    return (
      <div>
        {stepTabs}
        <SectionHead
          eyebrow={t("Single Stall", "सिंगल स्टॉल")}
          title={t("This stall can't serve your plate", "यह स्टॉल आपकी थाली नहीं परोस सकता")}
          sub={t(
            `Your event is pure veg, but everything ${stall.name} serves includes non-veg. Pick another brand, or allow non-veg guests in your event brief above.`,
            `आपका इवेंट शुद्ध शाकाहारी है, पर ${stall.name} का पूरा मेन्यू नॉन-वेज के साथ आता है। कोई और ब्रांड चुनें, या ऊपर इवेंट ब्रीफ़ में नॉन-वेज मेहमान जोड़ें।`,
          )}
        />
        <a
          href={`${brandsHref}&diet=Veg`}
          onClick={() => onBrandsNavigate?.(t("veg-friendly", "वेज-फ्रेंडली"))}
          className="inline-flex items-center gap-2 rounded-full bg-maroon px-5 py-2.5 text-sm font-semibold text-cream shadow-soft transition hover:opacity-90"
        >
          {t("Browse veg-friendly brands", "वेज-फ्रेंडली ब्रांड देखें")}
        </a>
      </div>
    );
  }
  const picks = itemsFor(course.id);
  // A set-menu course is in the order whole or not at all, so "picked" is one
  // yes/no rather than a running tally of dishes.
  const courseTaken = course.fixed && picks.length > 0;

  return (
    <div>
      {/* Phones: the step rail already names this step, so the heading gives
          its room to the dishes. */}
      <div className="hidden sm:block">
      <SectionHead
        compact
        phoneMinimal
        dense
        eyebrow={t("Single Stall", "सिंगल स्टॉल")}
        title={
          stall.allFixed
            ? t("Choose Your Courses", "अपने कोर्स चुनें")
            : t("Build Your Menu", "अपना मेन्यू बनाएं")
        }
        sub={
          stall.allFixed
            ? t(
                `${stall.name} serves set menus — each course comes exactly as listed, at one rate per plate. Pick the courses you want; the dishes within them aren't changed.`,
                `${stall.name} तय मेन्यू परोसते हैं — हर कोर्स ठीक वैसा ही आता है जैसा लिखा है, एक ही प्रति-प्लेट दर पर। जो कोर्स चाहिए वे चुनें; उनके अंदर के व्यंजन बदले नहीं जाते।`,
              )
            : t(
                `Every dish ${stall.name} offers. Take as many or as few as you like — there are no package limits here.`,
                `${stall.name} के सारे व्यंजन। जितने चाहें उतने लें — यहाँ कोई पैकेज सीमा नहीं है।`,
              )
        }
      />
      </div>

      {/* Whose stall this is — the counterpart to the tiered flow's package
          rail. The guest picked this brand on the Brands page, so its identity
          rides along here, with the way back to change it. */}
      <div className="mb-2 flex items-center gap-2.5 rounded-xl border border-cream bg-white px-2 py-1.5 shadow-soft sm:mb-6 sm:gap-4 sm:rounded-[1.5rem] sm:p-4 sm:shadow-card lg:mb-3 lg:rounded-2xl lg:p-2.5">
        <span className="relative block h-11 w-16 shrink-0 overflow-hidden rounded-lg border border-cream bg-cream/40 sm:h-16 sm:w-16 sm:rounded-2xl">
          <Image
            src={stall.image} unoptimized={photoNeedsUnoptimized(stall.image)}
            alt={stall.name}
            fill
            sizes="(min-width: 640px) 64px, 56px"
            className="object-cover"
          />
        </span>
        <div className="min-w-0 flex-1">
          <p className="eyebrow hidden text-[10px] font-bold text-maroon sm:block">
            {t("YOUR STALL", "आपका स्टॉल")}
          </p>
          <p className="line-clamp-2 break-words font-sans text-sm font-semibold leading-snug text-ink sm:text-lg">
            {stall.name}
          </p>
          <p className="line-clamp-2 text-[11px] leading-snug text-ink-soft sm:mt-0.5 sm:text-xs">
            {/* No reviews of its own yet → the Google rating, else nothing —
                never a bare "★ 0.0". */}
            {[
              stall.reviews > 0
                ? `★ ${stall.rating.toFixed(1)}`
                : stall.googleRating
                  ? `★ ${stall.googleRating} ${t("Google", "गूगल")}`
                  : "",
              stall.city ?? "",
              stall.allFixed ? t("set menu", "तय मेन्यू") : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <a
          href={brandsHref}
          onClick={() => onBrandsNavigate?.()}
          aria-label={t("Change stall", "स्टॉल बदलें")}
          className="shrink-0 rounded-full border border-maroon px-2.5 py-1 text-[11px] font-semibold text-maroon transition hover:bg-maroon hover:text-cream sm:px-4 sm:py-1.5 sm:text-xs"
        >
          {/* Phones: one word, so the stall's name keeps the row. */}
          <span className="sm:hidden">{t("Change", "बदलें")}</span>
          <span className="hidden sm:inline">{t("Change stall", "स्टॉल बदलें")}</span>
        </a>
      </div>

      {stepTabs}

      {/* Course tabs — only the courses this stall actually publishes. */}
      <div
        className={
          "flex-nowrap gap-2 overflow-x-auto no-scrollbar sm:mt-5 sm:flex sm:flex-wrap " +
          // One course is nothing to switch between — on phones the bold
          // course heading below already names it.
          (stall.courses.length > 1 ? "flex" : "hidden")
        }
      >
        {stall.courses.map((c, i) => {
          const active = i === activeCat;
          const n = itemsFor(c.id).length;
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={active}
              onClick={() => setActiveCat(i)}
              className={
                "shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition sm:px-4 sm:py-2 " +
                (active
                  ? "border-maroon bg-maroon text-cream"
                  : "border-cream-3 bg-white text-ink hover:bg-cream-2")
              }
            >
              <LineIcon name={c.icon} className="mr-1 inline-block h-[1em] w-[1em] align-[-0.125em]" />{lang === "hi" ? c.nameHi : c.name}
              {n > 0 && (
                <span
                  className={
                    "ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] " +
                    (active ? "bg-cream text-maroon" : "bg-maroon text-cream")
                  }
                >
                  {n}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* What the craft-my-plate filter is doing here, so a shorter menu never
          reads as the stall having lost dishes. */}
      {filterNote && (
        <p className="mt-2 rounded-xl border border-maroon/30 bg-cream/35 px-3 py-1.5 text-xs text-ink sm:mt-4 sm:px-4 sm:py-2.5">
          <span className="font-bold uppercase tracking-[0.06em] text-maroon">
            {t("Pure veg plate", "शुद्ध शाकाहारी थाली")}
          </span>
          {" — "}
          {filterNote}
        </p>
      )}

      {/* A set-menu course: one control for the whole spread, and the dishes
          below listed rather than offered. Taking it adds every dish at the
          course's own per-plate rate. */}
      {/* Phones: a menu-section header, food-app style — the course title
          with its facts beneath, and a raised ADD button for a set menu. */}
      <div className="mt-3 border-b border-dashed border-cream pb-3 sm:hidden">
        <h3 className="break-words font-display text-3xl leading-tight text-ink">
          {lang === "hi" ? course.nameHi : course.name}
        </h3>
        {/* The facts and the ADD share one line, so the button sits level
            with the SET MENU label it acts on. */}
        <div className="mt-1.5 flex items-center justify-between gap-3">
          <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-[12px] leading-none text-ink/60">
            {course.fixed && (
              <span className="shrink-0 whitespace-nowrap rounded bg-cream px-1.5 py-[3px] text-[9.5px] font-bold uppercase tracking-[0.1em] text-maroon">
                {t("Set menu", "तय मेन्यू")}
              </span>
            )}
            <span className="whitespace-nowrap">
              {t(
                `${course.items.length} ${course.items.length === 1 ? "dish" : "dishes"}`,
                `${course.items.length} डिश`,
              )}
              {course.fixed && (
                <>
                  {" · "}
                  <span className="font-bold text-ink">{money(course.perPlate)}</span>
                  {t(" / plate", " / प्लेट")}
                </>
              )}
            </span>
          </p>
        {course.fixed && (
          <button
            type="button"
            aria-pressed={courseTaken}
            onClick={() => toggleCourse(course.id)}
            className={
              "inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-lg border px-3.5 text-[13px] font-extrabold uppercase leading-none tracking-[0.06em] shadow-card transition active:scale-95 " +
              (courseTaken
                ? "border-maroon bg-maroon text-white"
                : "border-maroon/25 bg-white text-maroon")
            }
          >
            {!courseTaken && (
              <span aria-hidden="true" className="text-[15px] font-bold leading-none">
                +
              </span>
            )}
            {courseTaken ? `✓ ${t("Added", "जोड़ा")}` : t("Add", "जोड़ें")}
          </button>
        )}
        </div>
      </div>
      {course.fixed && (
        <div className="hidden min-w-0 flex-1 items-center justify-between rounded-2xl border border-cream bg-cream/35 sm:mt-4 sm:flex sm:flex-wrap sm:gap-3 sm:px-4 sm:py-3">
          <span className="min-w-0 text-[11px] leading-tight text-ink sm:text-sm">
            <span className="font-semibold">
              {t("Set menu", "तय मेन्यू")}
            </span>
            <span>
              {" — "}
              {t(
                `all ${course.items.length} dishes below, ${money(course.perPlate)} per plate. Nothing to pick.`,
                `नीचे की सभी ${course.items.length} डिश, ${money(course.perPlate)} प्रति प्लेट। कुछ चुनना नहीं है।`,
              )}
            </span>
          </span>
          <button
            type="button"
            aria-pressed={courseTaken}
            onClick={() => toggleCourse(course.id)}
            className={
              "shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition sm:px-4 sm:py-2 sm:text-xs " +
              (courseTaken
                ? "border-maroon bg-cream text-maroon shadow-soft"
                : "border-maroon bg-white text-maroon hover:bg-cream")
            }
          >
            {courseTaken
              ? `✓ ${t("In your order", "आपके ऑर्डर में")}`
              : t("Add this course", "यह कोर्स जोड़ें")}
          </button>
        </div>
      )}

      <ul className="mt-3 grid grid-cols-2 gap-2 sm:mt-5 sm:gap-3">
        {course.items.map((it) => {
          const active = picks.includes(it.id);
          const price = dishPrice(it, course);
          // On a set menu the row states what's coming; only a varied course
          // turns it into a control.
          const body = (
            <>
              <span
                className="relative block h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-cream-2 sm:h-14 sm:w-14 sm:rounded-xl"
              >
                <DishPhoto
                  photo={it.photo}
                  id={it.id}
                  alt={displayDishName(it.name)}
                  sizes="56px"
                />
                {/* FSSAI veg / non-veg mark, sat on the photo the way a menu
                    card prints it — not floating out in the row. */}
                <DietMark
                  diet={it.diet}
                  className="absolute left-0.5 top-0.5 sm:left-1 sm:top-1 sm:h-4 sm:w-4"
                />
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className="block truncate text-sm font-semibold text-ink"
                >
                  <span className="sr-only">
                    {it.diet === "veg"
                      ? t("Veg", "शाकाहारी")
                      : t("Non-veg", "मांसाहारी")}
                    {" · "}
                  </span>
                  {displayDishName(it.name)}
                </span>
                {/* Only a varied course prices a dish, because only there does
                    the guest buy one: the price is the vendor's own per-plate
                    rate. The headcount total waits for review. A set menu sells
                    the spread at a single rate — dividing that rate by the dish
                    count would print a per-dish figure nobody is billed, and
                    leave the last dish wearing the rounding remainder. The rate
                    belongs to the course, so it is stated once, on the course. */}
                {!course.fixed && (
                  <span className="mt-0.5 block text-xs text-ink-soft">
                    <span className="font-semibold text-ink">
                      {money(price)}
                    </span>{" "}
                    / {t("plate", "प्लेट")}
                  </span>
                )}
              </span>
              <span
                className={
                  "shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition " +
                  (active
                    ? "border-maroon/40 bg-cream text-maroon"
                    : "border-cream-3 text-ink-soft")
                }
              >
                {course.fixed
                  ? active
                    ? t("Included", "शामिल")
                    : t("In set menu", "तय मेन्यू में")
                  : active
                    ? t("Added", "जोड़ा")
                    : t("Add", "जोड़ें")}
              </span>
            </>
          );
          const rowClass =
            "w-full items-center gap-2.5 rounded-xl border px-2 py-1.5 text-left transition sm:gap-3 sm:rounded-2xl sm:p-3 " +
            (active
              ? "border-maroon/40 bg-cream/35 shadow-soft"
              : "border-cream-3 bg-white" + (course.fixed ? "" : " hover:bg-cream/25"));
          // Phones: a photo-led card (Swiggy/Zomato style) carrying the same
          // facts and the same control as the row — status pill on a set menu,
          // price + Add on a varied course. No new per-dish choices.
          const card = (
            <>
              <span className="relative block aspect-[16/10] w-full shrink-0 overflow-hidden rounded-lg bg-cream-2">
                <DishPhoto
                  photo={it.photo}
                  id={it.id}
                  alt={displayDishName(it.name)}
                  sizes="50vw"
                />
                <DietMark diet={it.diet} className="absolute left-1 top-1 h-4 w-4" />
              </span>
              <span
                className={
                  "flex flex-1 flex-col justify-center px-1 " +
                  (course.fixed ? "py-1" : "pt-0.5")
                }
              >
                <span className="break-words text-[13px] font-bold leading-tight text-ink">
                  {displayDishName(it.name)}
                </span>
                {/* Set menus need no per-dish status — the bar above says it
                    all, and the card tint shows once the course is added. */}
                {!course.fixed && (
                  <span className="mt-0.5 flex items-center justify-between gap-1">
                    <span className="min-w-0 truncate text-[11px] text-ink-soft">
                      <span className="font-semibold text-ink">{money(price)}</span>
                      /{t("plate", "प्लेट")}
                    </span>
                    <span
                      className={
                        "shrink-0 rounded-full border px-2 py-px text-[10px] font-semibold " +
                        (active
                          ? "border-maroon/40 bg-cream text-maroon"
                          : "border-cream-3 text-ink-soft")
                      }
                    >
                      {active ? t("Added", "जोड़ा") : t("Add", "जोड़ें")}
                    </span>
                  </span>
                )}
              </span>
            </>
          );
          // Fixed height: photo on top, then the name (up to two lines) and, on
          // a varied course, the price + status line. The photo takes whatever
          // the text leaves, so a long name never gets cut mid-word.
          // The photo keeps a fixed ratio and the card grows with the name, so
          // a long dish name reads in full instead of eating the photo.
          const cardClass =
            "flex h-full w-full min-w-0 flex-col rounded-xl border p-1 text-left transition " +
            (active
              ? "border-maroon/40 bg-cream/35 shadow-soft"
              : "border-cream-3 bg-white");
          return (
            <li key={it.id}>
              {course.fixed ? (
                <>
                  <div className={cardClass + " sm:hidden"}>{card}</div>
                  <div className={rowClass + " hidden sm:flex"}>{body}</div>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleItem(course.id, it.id)}
                    className={cardClass + " sm:hidden"}
                  >
                    {card}
                  </button>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleItem(course.id, it.id)}
                    className={rowClass + " hidden sm:flex"}
                  >
                    {body}
                  </button>
                </>
              )}
            </li>
          );
        })}
      </ul>

      {/* Running per-plate — the number a Single Stall guest actually shops on. */}
      <div className="mt-6 hidden flex-wrap items-center justify-between gap-3 rounded-2xl border border-cream-3 bg-white px-4 py-3 sm:flex">
        <span className="text-sm text-ink-soft">
          {inr.format(pickedCount)}{" "}
          {stall.allFixed
            ? t("dishes included", "व्यंजन शामिल")
            : t("dishes selected", "व्यंजन चुने गए")}
        </span>
        <span className="text-right text-lg font-semibold text-maroon">
          {money(perPlate)}{" "}
          <span className="text-sm font-normal text-ink-soft">
            / {t("plate", "प्लेट")}
          </span>
        </span>
      </div>
    </div>
  );
}

/* ─── Step 2 · Extras & essentials ────────────────────────────────────────
 * The tiered flow's extras step, on the Single Stall plan: same counters, same
 * vendor rosters, same price bands (StepExtras is shared), with the optional
 * service package below it on the same page. Both halves are optional.
 */
function StepStallDetails({
  t,
  lang,
  guests,
  addOnItems,
  extrasStatus,
  onRetryExtras,
  selectedAddOns,
  toggleAddOn,
  addOnVendorId,
  setAddOnVendor,
  services,
  serviceId,
  setServiceId,
  counterVendors,
  vendorsForCounter,
  nonVegGuests,
}: {
  t: (en: string, hi: string) => string;
  lang: Lang;
  guests: number;
  /** What this stall sells as extras (`stallExtrasFor`). */
  addOnItems: AddOn[];
  /** Whether the stall vendor's own extras list has answered. Until it is
   *  "ready" nothing can be picked (the list isn't known yet). */
  extrasStatus: "loading" | "ready" | "error";
  onRetryExtras: () => void;
  selectedAddOns: string[];
  toggleAddOn: (id: string) => void;
  addOnVendorId: (id: string) => string;
  setAddOnVendor: (
    fn: (m: Record<string, string>) => Record<string, string>,
  ) => void;
  services: ReturnType<typeof useServices>;
  serviceId: string;
  setServiceId: (v: string) => void;
  /** Catalogue vendors already narrowed to kitchens that fit the plate. */
  counterVendors: VendorListing[];
  /** …and, per counter, to the ones who actually run it. */
  vendorsForCounter: (addOnId: string) => VendorListing[];
  nonVegGuests: NonVegCount;
}) {
  // "Skip" folds the whole extras block away, leaving one line to undo it.
  const [extrasSkipped, setExtrasSkipped] = useState(false);
  return (
    <div>
      {extrasSkipped && selectedAddOns.length === 0 ? (
        <button
          type="button"
          onClick={() => setExtrasSkipped(false)}
          className="text-xs font-semibold text-maroon underline underline-offset-4"
        >
          {t("+ Add extras & counters", "+ एक्स्ट्रा और काउंटर जोड़ें")}
        </button>
      ) : extrasStatus !== "ready" ? (
        <div
          role={extrasStatus === "error" ? "alert" : "status"}
          className="rounded-2xl border border-maroon/15 bg-cream/40 p-4 text-sm text-ink"
        >
          {extrasStatus === "error" ? (
            <>
              <p className="font-semibold">
                {t(
                  "We couldn't load this stall's extras & counters.",
                  "इस स्टॉल के एक्स्ट्रा और काउंटर लोड नहीं हो सके।",
                )}
              </p>
              <p className="mt-1">
                {t(
                  "Check your connection and try again — the prices depend on this caterer.",
                  "कनेक्शन जाँचें और फिर से कोशिश करें — कीमतें इसी कैटरर पर निर्भर हैं।",
                )}
              </p>
              <Button className="mt-3" size="sm" onClick={onRetryExtras}>
                {t("Retry", "फिर से कोशिश करें")}
              </Button>
            </>
          ) : (
            <p>{t("Loading this stall's extras & counters…", "इस स्टॉल के एक्स्ट्रा और काउंटर लोड हो रहे हैं…")}</p>
          )}
        </div>
      ) : (
      <>
      {/* Occasion / date / city / guests come from the event brief above, and
          the venue is asked for on Review beside the contact details — exactly
          where the tiered flow asks for it. What's left here is the extras.

          The tiered wizard's own extras step, verbatim. Single Stall opens the
          whole catalogue (no tier narrowing) and holds one vendor per counter,
          so the multi-vendor toggle is off and the id list is a single pick.
          Its "Skip" hops down to the essentials below, not past them. */}
      <StepExtras
        pageSize={5}
        compact
        collapsible
        onSkip={() => setExtrasSkipped(true)}
        lang={lang}
        t={t}
        guests={guests}
        items={addOnItems}
        selectedAddOns={selectedAddOns}
        toggleAddOn={toggleAddOn}
        packageName={t("Single Stall", "सिंगल स्टॉल")}
        multiVendor={false}
        eligibleVendors={counterVendors}
        eligibleVendorsFor={vendorsForCounter}
        vendorIdsFor={(id) => [addOnVendorId(id)].filter(Boolean)}
        onVendorToggle={(addOnId, vendorId) =>
          setAddOnVendor((m) => ({ ...m, [addOnId]: vendorId }))
        }
        fullFilter
        nonVegGuests={nonVegGuests}
      />
      </>
      )}

      {/* Service package — the same admin-managed tiers as the feast wizard's
          Essentials step, as a compact priced list (each row priced for this
          head-count from the admin's guest-band table). Optional here, unlike
          the tiered feast flow where a full-service crew is part of the package
          promise — a picked tile taps off. */}
      {services.length > 0 && (
        <section
          id="stall-essentials"
          className={
            "scroll-mt-24 " +
            (extrasSkipped && selectedAddOns.length === 0
              ? "mt-5"
              : "mt-10 border-t border-maroon/10 pt-8")
          }
        >
          {/* Same heading as "Add Extras & Counters" above — one font, one size. */}
          <SectionHead
            compact
            phoneMinimal
            title={t("Serving & Essentials", "सर्विस और ज़रूरी सामान")}
            sub={t(
              "Add serving crew, buffet setup and crockery — or skip it if your venue already covers this.",
              "सर्विस स्टाफ, बुफे सेटअप और क्रॉकरी जोड़ें — या छोड़ दें अगर वेन्यू पहले से दे रहा है।",
            )}
          />
          <div>
            <EssentialsPicker
              packages={services}
              selectedId={serviceId}
              onSelect={setServiceId}
              guests={guests}
              lang={lang}
              t={t}
            />
          </div>
        </section>
      )}
    </div>
  );
}

/* ─── Step 3 · Review & confirm ───────────────────────────────────────── */
function StepStallConfirm({
  t,
  stall,
  cartMenu,
  guests,
  occasion,
  eventDate,
  servingLabel,
  foodPreference,
  city,
  venue,
  addOnItems,
  selectedAddOns,
  addOnVendorName,
  serviceName,
  serviceTotal,
  setVenue,
  venueFee,
  couponInput,
  setCouponInput,
  appliedCoupon,
  couponError,
  applyCoupon,
  applyCouponCode,
  removeCoupon,
  preDiscount,
  couponDiscount,
  referralDiscount,
  referralPercent,
  referralCode,
  setReferralCode,
  referrerName,
  selfReferral,
  customerName,
  setCustomerName,
  customerPhone,
  setCustomerPhone,
  customerEmail,
  setCustomerEmail,
  knownContact,
  bookingId,
  grandTotal,
  paidAmount,
  payMethod,
  setPayMethod,
  emiCount,
  setEmiCount,
  onPaid,
  onBeforePay,
  couponList,
  confirming,
  confirmError,
  onConfirm,
  onEditMenu,
  onEditExtras,
  onEditEvent,
  brandsHref,
  onBrandsNavigate,
  whatsappHref,
  blocker,
  summary,
  paySummary,
  sellers,
  resumePay = false,
  onResumeSpent,
}: {
  /** Reopen on payment — the guest left it to create an account. */
  resumePay?: boolean;
  /** Called (with false) once this screen closes: "reopen on payment" is for
   *  the one return from sign-up, not every later visit to the cart. */
  onResumeSpent?: (v: boolean) => void;
  /** Opens the event brief (occasion, date, city) for editing. */
  onEditEvent: () => void;
  onBrandsNavigate?: (detail?: string) => void;
  /** Verified "Sold by" details of the stall + counter vendors. */
  sellers: SellerDetails[];
  /** The expanded order breakdown, shown on the cart after the coupon. */
  summary: ReactNode;
  /** The booking at a glance, beside the contact card on payment. */
  paySummary: ReactNode;
  t: (en: string, hi: string) => string;
  stall: StallOption | undefined;
  cartMenu: CartCourse[];
  guests: number;
  occasion: OccasionOption | undefined;
  eventDate: string;
  servingLabel: string;
  foodPreference: string;
  city: City | undefined;
  venue: string;
  addOnItems: AddOn[];
  selectedAddOns: string[];
  addOnVendorName: (id: string) => string;
  serviceName: string;
  serviceTotal: number;
  setVenue: (v: string) => void;
  venueFee: number;
  couponInput: string;
  setCouponInput: (v: string) => void;
  appliedCoupon: Coupon | null;
  couponError: string;
  applyCoupon: () => void;
  applyCouponCode: (code: string) => void;
  removeCoupon: () => void;
  preDiscount: number;
  couponDiscount: number;
  referralDiscount: number;
  referralPercent: number;
  referralCode: string;
  setReferralCode: (v: string) => void;
  referrerName: string;
  selfReferral: boolean;
  customerName: string;
  setCustomerName: (v: string) => void;
  customerPhone: string;
  setCustomerPhone: (v: string) => void;
  customerEmail: string;
  setCustomerEmail: (v: string) => void;
  knownContact: { name: string; email: string; phone: string };
  bookingId: string;
  grandTotal: number;
  paidAmount: number;
  payMethod: OrderPaymentMethod;
  setPayMethod: (m: OrderPaymentMethod) => void;
  emiCount: number;
  setEmiCount: (n: number) => void;
  onPaid: (amount: number, ref: string, verified?: boolean) => void;
  onBeforePay: () => Promise<boolean>;
  couponList: Coupon[];
  confirming: boolean;
  confirmError: string;
  onConfirm: () => void;
  /** Back to the menu builder (step 1). */
  onEditMenu: () => void;
  /** Back to venue & extras (step 2). */
  onEditExtras: () => void;
  /** The Brands page — where a different stall is chosen. */
  brandsHref: string;
  whatsappHref: string;
  /** An earlier step's rule the Review-time edits broke — blocks payment. */
  blocker: string;
}) {
  // Cart first (order, coupon, details), then payment on its own screen. An
  // order that already took money — or a guest back from signing up at the
  // payment step — reopens straight on payment.
  const [stage, setStage] = useState<"cart" | "pay">(
    paidAmount > 0 || resumePay ? "pay" : "cart",
  );
  useEffect(() => () => onResumeSpent?.(false), [onResumeSpent]);
  const sessionStatus = useSessionStatus();
  const payReady = sessionStatus != null;
  // Checkout on phones: the floating support button would sit on the totals.
  useHideChatFab();
  // "Powered by Razorpay" shows only once the pay box confirms the gateway.
  const [gatewayLive, setGatewayLive] = useState(false);
  const { toast } = useToast();
  const stallToast = (message: string, tone: "default" | "success" = "success") =>
    toast(message, { tone, durationMs: STALL_ACTION_TOAST_MS });
  const goStage = (next: "cart" | "pay") => {
    setStage(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  // LoginGate is its own <form> — must not sit inside the checkout form below.
  if (stage === "pay" && sessionStatus === null) {
    return (
      <>
        <BackLink
          onClick={() => goStage("cart")}
          label={t("Back to cart", "कार्ट पर वापस")}
          className="mb-1"
        />
        <LoginGate
          onBack={() => goStage("cart")}
          onLoginSubmit={() =>
            stallToast(t("Signing you in…", "आपको साइन इन किया जा रहा है…"))
          }
          onCreateAccountClick={() => {
            // The draft (courses, extras, service, step) is already saved;
            // mark that "Continue your booking" should land back on payment.
            patchStallDraft({ checkoutStage: "pay" });
            stallToast(
              t("Opening sign up…", "साइन अप खोला जा रहा है…"),
              "default",
            );
          }}
        />
      </>
    );
  }
  return (
    // A form, like the tiered wizard's review: the shared checkout panel's
    // pay-later CTA is a submit button, so the confirm handler hangs here.
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onConfirm();
      }}
    >
      {stage === "pay" && (
        <BackLink
          onClick={() => goStage("cart")}
          label={t("Back to cart", "कार्ट पर वापस")}
          className="mb-1"
        />
      )}
      {stage === "pay" && sessionStatus === undefined && (
        <p className="text-sm text-ink-soft">{t("Loading…", "लोड हो रहा है…")}</p>
      )}
      {stage === "cart" && (
        <BackLink
          onClick={onEditExtras}
          label={t("Back to extras & essentials", "एक्स्ट्रा और ज़रूरी सामान पर वापस")}
          className="mb-1"
        />
      )}
      {stage === "cart" && (
        <div className="mb-2 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-3xl leading-tight text-ink">
              {t("Your cart", "आपका कार्ट")}
            </h2>
            <p className="text-[12px] leading-snug text-ink-soft">
              {t("Review your selections before payment.", "भुगतान से पहले अपना चुनाव देख लें।")}
            </p>
          </div>
          <button
            type="button"
            onClick={onEditMenu}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-cream-3 bg-white px-3 py-1.5 text-[13px] font-semibold text-maroon shadow-soft"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 20h4L19 9l-4-4L4 16v4Z" />
              <path d="m13.5 6.5 4 4" />
            </svg>
            {t("Edit menu", "मेन्यू बदलें")}
          </button>
        </div>
      )}
      {stage === "pay" && payReady && (
      <SectionHead
        compact
        phoneMinimal
        eyebrow={t("Single Stall", "सिंगल स्टॉल")}
        title={t("Payment", "भुगतान")}
        sub={t("Complete your booking with a secure payment.", "सुरक्षित भुगतान के साथ अपनी बुकिंग पूरी करें।")}
        action={
          (
            <span className="inline-flex shrink-0 items-center gap-1.5 text-[12px] font-semibold text-ink">
              <svg viewBox="0 0 24 24" className="h-5 w-5 text-maroon" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3 5 6v5c0 4.5 3 8.3 7 9.5 4-1.2 7-5 7-9.5V6l-7-3Z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              <span className="leading-tight">
                {t("100% Secure", "100% सुरक्षित")}
                {gatewayLive && (
                  <span className="block text-[10px] font-normal text-ink-soft">
                    {t("Powered by Razorpay", "Razorpay द्वारा संचालित")}
                  </span>
                )}
              </span>
            </span>
          )
        }
      />
      )}

      {stage === "cart" && (
      <div className="space-y-1">
      {/* The stall and the event in one card — tap the stall to change it,
          the event line to edit it. */}
      <div className={CART_CARD}>
        <div className="flex items-center gap-3 px-2.5 py-2">
          <a
            href={brandsHref}
            onClick={() => onBrandsNavigate?.()}
            aria-label={t("Change stall", "स्टॉल बदलें")}
            className="relative block h-12 w-14 shrink-0 overflow-hidden rounded-xl bg-cream-2"
          >
            {stall?.image && (
              <Image
                src={stall.image}
                alt=""
                fill
                sizes="64px"
                unoptimized={photoNeedsUnoptimized(stall.image)}
                className="object-cover"
              />
            )}
          </a>
          <button
            type="button"
            onClick={onEditEvent}
            aria-label={t("Edit event details", "इवेंट की जानकारी बदलें")}
            className="min-w-0 flex-1 text-left"
          >
            <span className="block break-words text-[15px] font-semibold leading-tight text-ink">
              {stall?.name ?? "—"}
            </span>
            <span className="mt-0.5 block text-[12px] leading-snug text-ink/70">
              {occasion ? t(occasion.name, occasion.nameHi) : "—"} ·{" "}
              {eventDate ? formatEventDate(eventDate) : "—"}
            </span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] leading-snug text-ink">
              <span className="inline-flex items-center gap-1">
                <CartIcon path="M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM21 19v-1a3.5 3.5 0 0 0-2.6-3.4M15.5 4.2a3 3 0 0 1 0 5.6" />
                {inr.format(guests)} {t("guests", "मेहमान")}
              </span>
              <span aria-hidden="true" className="h-3 w-px bg-cream-3" />
              <span className="inline-flex items-center gap-1">
                <CartIcon path="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
                {city ? t(city.name, city.nameHi) : "—"}
              </span>
            </span>
            {(venue || servingLabel || foodPreference) && (
              <span className="mt-0.5 block text-[11px] leading-snug text-ink/60">
                {[venue, servingLabel, foodPreference].filter(Boolean).join(" · ")}
              </span>
            )}
          </button>
          <a
            href={brandsHref}
            onClick={() => onBrandsNavigate?.()}
            aria-label={t("Change stall", "स्टॉल बदलें")}
            className="shrink-0 p-1"
          >
            <CartChevron />
          </a>
        </div>
      </div>

      {/* The menu — one row per course: its dishes, plates × rate, total. */}
      <div className={CART_CARD}>
        <CartCardHead
          tight
          icon="M7 3v8a2 2 0 0 0 2 2v8M5 3v5M9 3v5M17 21V3c-2 1.5-3 4-3 7 0 1.5.8 3 3 3"
          title={(() => {
            const n = cartMenu.reduce((sum, c) => sum + c.items.length, 0);
            return t(
              `Selected menu (${n} ${n === 1 ? "dish" : "dishes"})`,
              `चुना हुआ मेन्यू (${n} डिश)`,
            );
          })()}
          action={t("Edit", "बदलें")}
          onAction={onEditMenu}
        />
        {cartMenu.length === 0 ? (
          <p className="border-t border-cream-3 px-3 py-2 text-sm text-ink-soft">—</p>
        ) : (
          <ul className="divide-y divide-cream-3/70 border-t border-cream-3">
            {cartMenu.map((c) => {
              const rate = c.fixed ? c.perPlate : c.items.reduce((n, it) => n + it.price, 0);
              return (
                <li key={c.id} className="flex items-center gap-3 px-2.5 py-1.5">
                  <span className="relative block h-10 w-14 shrink-0 overflow-hidden rounded-lg bg-cream-2">
                    <DishPhoto photo={c.items[0]?.photo} id={c.items[0]?.id ?? c.id} alt="" sizes="56px" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold leading-tight text-ink">
                      {c.name}
                      {c.fixed && (
                        <span className="ml-1.5 rounded bg-cream px-1.5 py-px align-middle text-[9px] font-bold uppercase tracking-[0.1em] text-maroon">
                          {t("Set menu", "तय मेन्यू")}
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block break-words text-[12px] leading-snug text-ink/70">
                      {c.items.map((it) => it.name).join(" / ")}
                    </span>
                    <span className="block text-[11px] text-ink/60">
                      {inr.format(guests)} {t("plates", "प्लेट")} × {money(rate)}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-bold text-ink">{money(rate * guests)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {(selectedAddOns.length > 0 || serviceName) && (
        <div className={CART_CARD}>
          <CartCardHead
            tight
            icon="M3 11h18a9 9 0 0 1-18 0ZM12 7V4M9 8l-1-2M15 8l1-2"
            title={(() => {
              const n = selectedAddOns.length + (serviceName ? 1 : 0);
              return t(
                `Extras & Essentials (${n} ${n === 1 ? "item" : "items"})`,
                `एक्स्ट्रा और ज़रूरी सामान (${n})`,
              );
            })()}
            action={t("Edit", "बदलें")}
            onAction={onEditExtras}
          />
          <ul className="divide-y divide-cream-3/70 border-t border-cream-3 text-[13px]">
            {addOnItems
              .filter((a) => selectedAddOns.includes(a.id))
              .map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 px-3 py-1">
                  <span className="min-w-0 leading-snug text-ink">
                    {a.name}
                    <span className="text-[11px] text-ink/60">
                      {addOnVendorName(a.id) ? ` · ${addOnVendorName(a.id)}` : ""}
                      {" · "}
                      {a.perPlate
                        ? `${inr.format(guests)} × ${money(a.price)}`
                        : t("One-time", "एकमुश्त")}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold text-ink">
                    {money(a.perPlate ? a.price * guests : a.price)}
                  </span>
                </li>
              ))}
            {serviceName && (
              <li className="flex items-center justify-between gap-3 px-3 py-1">
                <span className="min-w-0 text-ink">{serviceName}</span>
                <span className="shrink-0 font-semibold text-ink">{money(serviceTotal)}</span>
              </li>
            )}
          </ul>
        </div>
      )}
      </div>
      )}

      {/* Coupon, contact + venue, referral, the total and how to pay — the
          tiered wizard's own checkout, shared verbatim so settling a Single
          Stall order is the same screen as settling a feast. Payment (and
          login) only after "Proceed to payment"; the cart stage stays open
          while signed out. */}
      {(stage === "cart" || payReady) && (
      <CheckoutPanel
        t={t}
        venue={venue}
        setVenue={setVenue}
        venueFee={venueFee}
        guests={guests}
        eventDate={eventDate}
        couponInput={couponInput}
        setCouponInput={setCouponInput}
        applyCoupon={applyCoupon}
        applyCouponCode={applyCouponCode}
        removeCoupon={removeCoupon}
        preDiscount={preDiscount}
        appliedCoupon={appliedCoupon}
        couponError={couponError}
        couponDiscount={couponDiscount}
        referralCode={referralCode}
        setReferralCode={setReferralCode}
        referrerName={referrerName}
        selfReferral={selfReferral}
        referralDiscount={referralDiscount}
        referralPercent={referralPercent}
        customerName={customerName}
        setCustomerName={setCustomerName}
        customerPhone={customerPhone}
        setCustomerPhone={setCustomerPhone}
        customerEmail={customerEmail}
        setCustomerEmail={setCustomerEmail}
        knownContact={knownContact}
        bookingId={bookingId}
        grandTotal={grandTotal}
        paidAmount={paidAmount}
        payMethod={payMethod}
        setPayMethod={setPayMethod}
        emiCount={emiCount}
        setEmiCount={setEmiCount}
        onPaid={onPaid}
        onBeforePay={onBeforePay}
        couponList={couponList}
        confirming={confirming}
        confirmError={confirmError}
        whatsappHref={whatsappHref}
        blocker={blocker}
        stage={stage}
        afterCoupon={<div className="mt-1 xl:hidden">{summary}</div>}
        onProceed={() => {
          // Signed out, "pay" opens the login gate, not payment — so don't
          // announce payment over the sign-in form.
          if (sessionStatus) {
            stallToast(
              t("Proceeding to payment…", "भुगतान की ओर बढ़ रहे हैं…"),
            );
          }
          goStage("pay");
        }}
        paySummary={paySummary}
        onGateway={setGatewayLive}
        sellers={sellers}
        sellerNoGst={(stall?.gstRate ?? DEFAULT_VENDOR_GST_RATE) === 0}
      />
      )}

    </form>
  );
}

/* ─── Cart pieces ──────────────────────────────────────────────────────── */
const CART_CARD = "overflow-hidden rounded-2xl border border-cream-3/80 bg-white shadow-soft";

/** A 24px line glyph in brand red. */
function CartIcon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-maroon" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

function CartChevron() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-maroon" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

/** A cart card's heading: icon chip, title, and an "Edit ›" action. */
function CartCardHead({
  icon,
  title,
  action,
  onAction,
  tight = false,
}: {
  /** Half-width card on phones — smaller chip and title. */
  tight?: boolean;
  icon: string;
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className={"flex items-center px-3 sm:gap-3 sm:px-4 sm:py-2.5 " + (tight ? "gap-2 px-2.5 py-1.5" : "gap-3 py-2.5")}>
      <span className={"grid shrink-0 place-items-center rounded-full bg-cream/60 sm:h-9 sm:w-9 " + (tight ? "h-7 w-7" : "h-9 w-9")}>
        <CartIcon path={icon} />
      </span>
      <h3 className={"min-w-0 flex-1 font-sans font-semibold leading-tight text-ink sm:text-[15px] " + (tight ? "text-[14px]" : "text-[15px]")}>{title}</h3>
      {action && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex shrink-0 items-center gap-0.5 text-[13px] font-semibold text-maroon"
        >
          {action}
          <CartChevron />
        </button>
      )}
    </div>
  );
}

/** Payment's at-a-glance card: the stall, the event, and what it adds up to. */
function BookingSummary({
  t,
  stall,
  occasion,
  eventDate,
  guests,
  city,
  perPlate,
  subtotal,
  addOnsTotal,
  serviceTotal,
  venueFee,
  discount,
  gst,
  gstLine,
  grandTotal,
}: {
  t: (en: string, hi: string) => string;
  stall: StallOption | undefined;
  occasion: OccasionOption | undefined;
  eventDate: string;
  guests: number;
  city: City | undefined;
  perPlate: number;
  subtotal: number;
  addOnsTotal: number;
  serviceTotal: number;
  venueFee: number;
  discount: number;
  gst: number;
  /** "GST (5%)", "No GST"… — see `gstLabel`. */
  gstLine: string;
  grandTotal: number;
}) {
  return (
    <div className={CART_CARD + " flex h-full flex-col"}>
      <CartCardHead
        tight
        icon="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM14 3v5h5M9 13h6M9 17h4"
        title={t("Booking summary", "बुकिंग सारांश")}
      />
      <div className="flex items-center gap-2 px-2.5 pb-1.5 sm:gap-3 sm:px-4">
        <span className="relative block h-9 w-11 shrink-0 overflow-hidden rounded-lg bg-cream-2 sm:h-11 sm:w-14">
          {stall?.image && (
            <Image
              src={stall.image}
              alt=""
              fill
              sizes="64px"
              unoptimized={photoNeedsUnoptimized(stall.image)}
              className="object-cover"
            />
          )}
        </span>
        <span className="min-w-0">
          <span className="block break-words text-[13px] font-semibold leading-tight text-ink sm:text-sm">
            {stall?.name ?? "—"}
          </span>
          <span className="block text-[11px] text-ink/60">{t("Single Stall", "सिंगल स्टॉल")}</span>
        </span>
      </div>
      <dl className="space-y-1 px-2.5 pb-2 text-[12px] sm:px-4 sm:text-sm">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
          <dt className="flex items-center gap-1.5 text-ink sm:gap-2">
            <CartIcon path="M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" />
            {occasion ? t(occasion.name, occasion.nameHi) : "—"}
          </dt>
          <dd className="pl-5 text-ink sm:pl-0">{eventDate ? formatEventDate(eventDate) : "—"}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="flex items-center gap-2 text-ink">
            <CartIcon path="M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM21 19v-1a3.5 3.5 0 0 0-2.6-3.4M15.5 4.2a3 3 0 0 1 0 5.6" />
            {t("Guests", "मेहमान")}
          </dt>
          <dd className="text-ink">{inr.format(guests)}</dd>
        </div>
        <div className="flex items-center gap-2 text-ink">
          <CartIcon path="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
          {city ? t(city.name, city.nameHi) : "—"}
        </div>
      </dl>
      <div className="border-t border-cream-3 px-2.5 py-1 text-[12px] sm:px-4 sm:text-sm [&>div]:py-0.5 [&>div]:text-[12px] sm:[&>div]:text-sm">
        <SummaryRow
          label={`${t("Menu", "मेन्यू")} (${inr.format(guests)} ${t("guests", "मेहमान")} × ${money(perPlate)})`}
          value={money(subtotal)}
        />
        {addOnsTotal > 0 && (
          <SummaryRow label={t("Extra counters", "अतिरिक्त काउंटर")} value={money(addOnsTotal)} />
        )}
        {serviceTotal > 0 && <SummaryRow label={t("Service", "सर्विस")} value={money(serviceTotal)} />}
        {venueFee > 0 && <SummaryRow label={t("Venue fee", "वेन्यू शुल्क")} value={money(venueFee)} />}
        {discount > 0 && <SummaryRow label={t("Discount", "छूट")} value={`- ${money(discount)}`} />}
        <SummaryRow label={gstLine} value={money(gst)} />
      </div>
      {/* Per-plate leads — the all-in plate rate is the headline and the
          lump-sum grand total demotes to the small line under it. With no
          head-count there's no plate rate, so the total stays the headline. */}
      <div className="mt-auto bg-cream/35 px-2.5 py-2 sm:px-4">
        {guests > 0 && grandTotal > 0 ? (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="text-[13px] font-semibold text-ink sm:text-base">
                {t("Per plate (all-in)", "प्रति प्लेट (सब मिलाकर)")}
              </span>
              <span className="text-lg font-bold text-maroon sm:text-xl">
                ≈ {money(perPlateCost(grandTotal, guests))}
                <span className="text-xs font-medium"> / {t("plate", "प्लेट")}</span>
              </span>
            </div>
            <p className="mt-0.5 text-right text-xs text-ink/70">
              {t(
                `Grand total ${money(grandTotal)} for ${inr.format(guests)} guests`,
                `कुल राशि ${money(grandTotal)} — ${inr.format(guests)} मेहमान`,
              )}
            </p>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <span className="text-[13px] font-semibold text-ink sm:text-base">{t("Grand total", "कुल राशि")}</span>
            <span className="text-lg font-bold text-maroon sm:text-xl">{money(grandTotal)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Order summary rail ──────────────────────────────────────────────── */
function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1 text-sm">
      <span className="text-ink/70">{label}</span>
      <span className="text-ink">{value}</span>
    </div>
  );
}

function StallSummary({
  t,
  stall,
  guests,
  perPlate,
  subtotal,
  addOnsTotal,
  serviceTotal,
  venueFee,
  discount,
  gst,
  gstLine,
  grandTotal,
  pickedCount,
  onEditMenu,
  expanded = false,
}: {
  /** Always open, no toggle — the cart's own copy of the breakdown. */
  expanded?: boolean;
  t: (en: string, hi: string) => string;
  stall: StallOption | undefined;
  guests: number;
  perPlate: number;
  subtotal: number;
  addOnsTotal: number;
  serviceTotal: number;
  venueFee: number;
  discount: number;
  gst: number;
  /** "GST (5%)", "No GST"… — see `gstLabel`. */
  gstLine: string;
  grandTotal: number;
  pickedCount: number;
  onEditMenu?: () => void;
}) {
  // Below xl the summary is a secondary, one-row card — the sticky bar already
  // carries the total — and the breakdown opens on tap. The xl rail is always
  // expanded.
  const [toggled, setOpen] = useState(false);
  const open = expanded || toggled;
  return (
    <div
      className={
        expanded
          ? CART_CARD + " px-2.5 py-2 sm:px-4 sm:py-2.5"
          : "rounded-2xl border border-cream-3/70 bg-white px-3.5 py-3 xl:p-5 xl:shadow-soft"
      }
    >
      {expanded && (
        <div className="flex items-center gap-2 sm:gap-3">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-cream/60 sm:h-9 sm:w-9">
            <CartIcon path="M7 3h10a1 1 0 0 1 1 1v17l-3-2-3 2-3-2-3 2V4a1 1 0 0 1 1-1ZM9 8h6M9 12h6M9 16h3" />
          </span>
          <h3 className="font-sans text-[15px] font-semibold leading-tight text-ink">
            {t("Order total", "कुल ऑर्डर")}
          </h3>
        </div>
      )}
      {/* The cart's copy already lists the stall and dishes above it. */}
      <div className={expanded ? "hidden" : "flex items-start gap-3"}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          disabled={expanded}
          className="flex min-w-0 flex-1 items-start gap-2 text-left disabled:cursor-default xl:pointer-events-none"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-ink/50 xl:text-xs xl:text-maroon">
              {t("Your order", "आपका ऑर्डर")}
            </span>
            <span className="mt-0.5 block truncate text-[15px] font-semibold leading-tight text-ink xl:mt-1.5 xl:text-lg">
              {stall?.name ?? "—"}
            </span>
            <span className="mt-0.5 block truncate text-[12px] text-ink/60 xl:text-sm">
              {inr.format(pickedCount)} {t("dishes", "व्यंजन")} ·{" "}
              {inr.format(guests)} {t("guests", "मेहमान")}
              <span className="xl:hidden">
                {" "}· {money(perPlate)}/{t("plate", "प्लेट")}
              </span>
            </span>
          </span>
          <svg
            viewBox="0 0 24 24"
            className={"mt-3.5 h-4 w-4 shrink-0 text-ink/50 transition-transform xl:hidden " + (expanded ? "hidden " : "") + (open ? "rotate-180" : "")}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
        {onEditMenu && (
          <button
            type="button"
            onClick={onEditMenu}
            className="inline-flex shrink-0 items-center gap-1 text-[12px] text-maroon hover:underline xl:text-[13px]"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 20h4L19 9l-4-4L4 16v4Z" />
              <path d="m13.5 6.5 4 4" />
            </svg>
            {t("Edit menu", "मेन्यू बदलें")}
          </button>
        )}
      </div>

      <div className={open ? "" : "hidden xl:block"}>
      {/* Per-plate leads; the total is the smaller sub-line. (The cart's menu
          rows already carry the plate rate.) */}
      <div className={(expanded ? "hidden " : "") + "mt-3 flex items-center justify-between gap-3 rounded-xl bg-cream/35 px-4 py-2.5"}>
        <p className="whitespace-nowrap text-2xl font-semibold text-maroon">
          {money(perPlate)}
          <span className="text-sm font-normal text-ink">
            {" "}
            / {t("plate", "प्लेट")}
          </span>
        </p>
        <p className="max-w-[9rem] text-right text-xs leading-snug text-ink/70">
          {t("Menu price before extras & tax", "एक्स्ट्रा और टैक्स से पहले")}
        </p>
      </div>

      <div className={expanded ? "pl-9 sm:pl-12 [&>div]:py-0 [&>div]:leading-snug" : "mt-3"}>
        <SummaryRow
          label={`${t("Menu subtotal", "मेन्यू उप-योग")} (${inr.format(guests)} ${t("guests", "मेहमान")} × ${money(perPlate)})`}
          value={money(subtotal)}
        />
        {addOnsTotal > 0 && (
          <SummaryRow label={t("Extra counters", "अतिरिक्त काउंटर")} value={money(addOnsTotal)} />
        )}
        {serviceTotal > 0 && (
          <SummaryRow label={t("Service", "सर्विस")} value={money(serviceTotal)} />
        )}
        {venueFee > 0 && <SummaryRow label={t("Venue fee", "वेन्यू शुल्क")} value={money(venueFee)} />}
        {discount > 0 && (
          <SummaryRow label={t("Discount", "छूट")} value={`- ${money(discount)}`} />
        )}
        <SummaryRow label={gstLine} value={money(gst)} />
      </div>

      {/* Per-plate leads (big, maroon); the lump-sum grand total is the
          small sub-line. No head-count → no plate rate, so the total leads. */}
      {guests > 0 && grandTotal > 0 ? (
        <div className={(expanded ? "ml-9 mt-1 pt-1.5 sm:ml-12 " : "mt-2 pt-3 ") + "border-t border-cream-3"}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-base font-semibold leading-tight text-ink">
              {t("Per plate (all-in)", "प्रति प्लेट (सब मिलाकर)")}
            </span>
            <span className="text-xl font-bold text-maroon">
              ≈ {money(perPlateCost(grandTotal, guests))}
              <span className="text-sm font-medium"> / {t("plate", "प्लेट")}</span>
            </span>
          </div>
          <p className="mt-0.5 text-right text-xs text-ink/70">
            {t(
              `Grand total ${money(grandTotal)} for ${inr.format(guests)} guests`,
              `कुल राशि ${money(grandTotal)} — ${inr.format(guests)} मेहमान`,
            )}
          </p>
        </div>
      ) : (
        <div className={(expanded ? "ml-9 mt-1 pt-1.5 sm:ml-12 " : "mt-2 pt-3 ") + "flex items-center justify-between border-t border-cream-3"}>
          <span className="text-base font-semibold leading-tight text-ink">
            {t("Grand total", "कुल राशि")}
          </span>
          <span className="text-xl font-bold text-maroon">{money(grandTotal)}</span>
        </div>
      )}
      </div>
    </div>
  );
}
