"use client";

import { LineIcon } from "@/components/glyphs";
import type { VendorGstRate } from "@/lib/bookingPricing";
import { useEffect, useRef, useState, useCallback } from "react";
import { useSession } from "@/lib/session";
import { useLang } from "@/lib/i18n";
import type {
  LiveVendorRecord,
  VendorBadgesState,
  VendorCustomOffering,
  VendorDietaryOffering,
  VendorMenuSection,
  VendorCounter,
  VendorEssentialService,
  CutleryTierOption,
  SingleStallConfig,
  VendorBainaDetails,
  VendorBainaBox,
  CateringComponentsSelection,
  VendorOnboardingDraft,
  VendorOnboardingBranch,
} from "@/lib/vendorMenus";
import type { SubmissionField, VendorApplicationStage } from "@/lib/vendorOnboarding";
import {
  continueTarget,
  CONTINUE_BUTTON_SELECTOR,
  createSaveGate,
  isRepeatClick,
  STEP_AFTER_IDENTITY,
  STEP_BEFORE_OFFERINGS,
  visibleIndexOfStep,
  phoneForSave,
  pickStoredPhone,
  resumePointForSave,
  type ResumePoint,
} from "@/lib/vendorOnboardingWizard";
import VendorContextHeader from "./VendorContextHeader";
import Step1IdentityOps from "./steps/Step1IdentityOps";
import Step2KycCompliance, { type PayoutForm } from "./steps/Step2KycCompliance";
import Step3Offerings from "./steps/Step3Offerings";
import CateringBuilder from "./builders/catering/CateringBuilder";
import SingleStallBuilder from "./builders/stall/SingleStallBuilder";
import BainaBuilder from "./builders/baina/BainaBuilder";
import ServiceAddonsBuilder from "./builders/services/ServiceAddonsBuilder";
import type { CourseQuotas } from "./builders/catering/Step5BPricingQuotas";
import { activeCateringSections } from "./builders/catering/CateringBuilder";
import Step8MasterReview, { submissionFieldTarget, type ReviewJump } from "./steps/Step8MasterReview";
import Step9Complete from "./steps/Step9Complete";
import StorefrontPreviewModal from "./components/StorefrontPreviewModal";
import { FinishSetupBar, PhaseStepper } from "./OnboardingChrome";
import { ShellSlots } from "./ui";
import { readDraft } from "./draft";
import { isStockVendorImage } from "@/lib/photoLinks";
import { FIXED_PRIMARY_KITCHEN_CITY } from "@/lib/vendorDashboardFlags";
import { impliedServiceCategories, sellsFood } from "@/lib/vendorListingRules";
import "./onboarding.css";

export interface OnboardingState {
  // Step 1: Identity & Operations
  ownerName: string;
  businessName: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  serviceCities: string[];
  cuisines: string[];
  dietaryOffering?: VendorDietaryOffering;
  /** Special diets the kitchen cooks (Jain, Vegan, … — lib/dietarySpecialities). */
  dietarySpecialities: string[];
  googleRating?: number;
  googleReviews?: number;
  /** Google Maps link backing the rating (checked by the admin reviewer). */
  googlePlaceUrl?: string;
  /** Brand logo for the storefront hero (own upload or https link). */
  logo?: string;

  // Step 2: KYC & Compliance
  gstNumber: string;
  /** GST on food billed to customers (18 / 5 / 0). Undefined until picked. */
  gstRate?: VendorGstRate;
  panNumber: string;
  aadhaarNumber: string;
  fssaiNumber: string;
  payout: PayoutForm;
  documents: Record<
    string,
    { fileName: string; status: "idle" | "uploading" | "done" | "error"; id?: string }
  >;
  badges: VendorBadgesState;

  // Step 3: Service Offerings Scope
  serviceCategories: string[];
  customOfferings: VendorCustomOffering[];
  cateringComponents: CateringComponentsSelection;

  // Stage 4 Part 1: Catering Builder (5A–5H)
  packageName: string;
  about: string;
  bestFor: string[];
  minPax: number;
  maxCapacity: number;
  leadHours: number;
  image?: string;
  priceFrom: number;
  goldRate: number;
  goldSpecialization: string;
  silverQuotas: CourseQuotas;
  goldQuotas: CourseQuotas;
  menu: VendorMenuSection[];
  featured: string[];
  counters: VendorCounter[];
  essentialService: VendorEssentialService;
  cutleryTier: CutleryTierOption;

  // Stage 4 Part 2: Single Stall Builder (6A–6B)
  stallConfig: SingleStallConfig;

  // Stage 4 Part 3: Baina Box Builder (7A–7C)
  bainaDetails: VendorBainaDetails;
  bainaBoxes: VendorBainaBox[];

  /** Single Stall booking notice in days (0 = same day). Saved through the
   *  availability route; undefined = the platform default. */
  stallNoticeDays?: number;

  // Existing vendor ID if editing
  existingVendorId?: string;
}

/** One service builder in the Service Setup phase, in the order they run. */
type Branch = VendorOnboardingBranch;

/** Idle time after the last edit before it autosaves (every step). */
const AUTOSAVE_MS = 1200;
/** A failed background save is retried after this long. */
const RETRY_MS = 5000;

/** The vendor's own application, as GET/POST /api/vendor/application report it. */
interface ApplicationInfo {
  id: string;
  status: string;
  stage: VendorApplicationStage;
  reviewReason?: string;
  /** KYC still to add from "Finish setup" — approval waits for it. */
  kycMissing?: string[];
}

/** Empty builder defaults — a new vendor starts with NO sample content, so
 *  nothing fake can be saved as their real menu. Only operational settings
 *  (component toggles, quota counts, packaging style) carry a default. */
const EMPTY_STALL: SingleStallConfig = { categories: [], categoryPricing: {}, equipment: [] };


/** True when two form states differ only in the listing id. */
function sameExceptId(a: OnboardingState, b: OnboardingState): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof OnboardingState>;
  for (const k of keys) {
    if (k === "existingVendorId") continue;
    if (a[k] !== b[k]) return false;
  }
  return true;
}

/** The payout account to save / submit — everything but the wizard-only
 *  confirm field. */
function payoutOf(form: PayoutForm) {
  const account = { ...form };
  delete account.confirmAccountNumber;
  return account;
}
export default function VendorOnboarding() {
  const { t } = useLang();
  const session = useSession();
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [branchIndex, setBranchIndex] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  /** A background (debounced) builder autosave is in flight. */
  const [autoSaving, setAutoSaving] = useState<boolean>(false);
  /** Edits made since the last successful save (drives autosave + the
   *  leave-page warning). Versions, so an edit made DURING a save stays dirty. */
  const [dirty, setDirty] = useState<boolean>(false);
  const editVersionRef = useRef(0);
  const savedVersionRef = useRef(0);
  const hydratedRef = useRef(false);
  const prevFormRef = useRef<unknown>(null);
  /** Saves run one at a time, in call order — an autosave that started first
   *  can never land after (and overwrite) a later Continue save. */
  const saveChainRef = useRef<Promise<unknown>>(Promise.resolve());
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string>("");
  /** The field a failed Submit pointed at (server `field`), shown with a
   *  "Fix" jump on Review. */
  const [submitIssue, setSubmitIssue] = useState<{ error: string; field?: SubmissionField } | null>(null);
  /** Navigation saves (Continue / Submit) in flight — counted from the moment
   *  they are QUEUED, so Continue is disabled even while an earlier autosave
   *  still holds the save chain. */
  const loudSavesRef = useRef(0);
  /** Single-flight gate: a second Continue during a slow save is ignored
   *  instead of queuing a second navigation (the "bounce back a step"). */
  const [navGate] = useState(createSaveGate);
  /** Bumped to retry a failed background save. */
  const [retryTick, setRetryTick] = useState(0);
  /** The last background save failed (shown in the save status): the
   *  server's own reason when it answered, "" for a network failure. */
  const [saveFailed, setSaveFailed] = useState(false);
  const [saveFailReason, setSaveFailReason] = useState("");
  /** The resume point last recorded by a navigation save (or loaded). Quiet
   *  autosaves re-send it instead of where the UI happened to be. */
  const resumeRef = useRef<ResumePoint | null>(null);
  /** The vendor opened an earlier step from Review: Continue saves and goes
   *  straight back to Review, later steps stay completed. */
  const [returnToReview, setReturnToReview] = useState(false);
  /** Builders active when the Review edit started (Offerings may add one). */
  const reviewBranchesRef = useRef<string>("");
  /** A field to scroll to + focus once its step has rendered. */
  const pendingFocusRef = useRef<string[] | null>(null);
  /** 1–3 = Identity/KYC/Offerings, 4 = service builders, 5 = review, 6 = complete. */
  const [maxPhase, setMaxPhase] = useState<number>(0);
  const [catSection, setCatSection] = useState<string>("5A");
  const [stallSection, setStallSection] = useState<string>("6A");
  const [bainaSection, setBainaSection] = useState<string>("7A");
  const [footerSlot, setFooterSlot] = useState<HTMLElement | null>(null);
  const [subnavSlot, setSubnavSlot] = useState<HTMLElement | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  /** The vendor's submitted application (null until they submit). */
  const [application, setApplication] = useState<ApplicationInfo | null>(null);
  /** A verified vendor's live listing — they're offered the dashboard first. */
  const [isLive, setIsLive] = useState(false);
  const [editingLive, setEditingLive] = useState(false);
  const loadedRef = useRef(false);
  /** The Single Stall notice last stored on the server (saved separately). */
  const savedNoticeRef = useRef<number | undefined>(undefined);

  const [formData, setFormData] = useState<OnboardingState>({
    ownerName: session?.name || "",
    businessName: "",
    email: session?.email || "",
    phone: "",
    // Launch scope: primary kitchen city is always Lucknow (Step 1 read-only).
    city: FIXED_PRIMARY_KITCHEN_CITY,
    state: "",
    serviceCities: [],
    cuisines: [],
    dietaryOffering: undefined,
    dietarySpecialities: [],
    googleRating: undefined,
    googleReviews: undefined,
    gstNumber: "",
    panNumber: "",
    aadhaarNumber: "",
    fssaiNumber: "",
    payout: {},
    documents: {},
    badges: { applied: [], granted: [], applications: [] },
    serviceCategories: [],
    customOfferings: [],
    cateringComponents: { counters: true, extras: true, essentials: true, addons: true },
    // Catering
    packageName: "",
    about: "",
    bestFor: [],
    minPax: 10,
    maxCapacity: 0,
    leadHours: 48,
    image: undefined,
    priceFrom: 0,
    goldRate: 0,
    goldSpecialization: "",
    silverQuotas: { welcome: 1, starters: 2, main: 3, breads: 1, sweets: 1 },
    goldQuotas: { welcome: 1, starters: 5, main: 5, breads: 2, sweets: 3 },
    menu: [],
    featured: [],
    counters: [],
    essentialService: { perGuest: 0, includes: [] },
    cutleryTier: "essential",
    // Single Stall
    stallConfig: EMPTY_STALL,
    // Baina Box
    bainaDetails: {
      studioName: "",
      story: "",
      minOrderBoxes: 25,
      leadDays: 3,
      packaging: "velvet",
    },
    bainaBoxes: [],
    existingVendorId: undefined,
  });

  // Calculate active builder branches. Live Counters / Event Essentials get
  // their own builder only when the Feast builder isn't already covering them.
  const getActiveBranches = useCallback(
    (categories: string[], comps: CateringComponentsSelection = {}): Branch[] => {
      const feast = categories.includes("full-catering");
      const branches: Branch[] = [];
      if (feast) branches.push("catering");
      if (categories.includes("single-stall")) branches.push("stall");
      if (categories.includes("live-stall") && !(feast && comps.counters !== false)) branches.push("counters");
      if (categories.includes("essential") && !(feast && comps.essentials !== false)) branches.push("essentials");
      if (categories.includes("baina-box")) branches.push("baina");
      return branches;
    },
    [],
  );

  const activeBranches = getActiveBranches(formData.serviceCategories, formData.cateringComponents);
  /** Food services picked? undefined until services are chosen (Step 3) —
   *  dietary offering + FSSAI are only required for food. */
  const foodServices = formData.serviceCategories.length ? sellsFood(formData.serviceCategories) : undefined;
  const currentBranch = activeBranches[branchIndex] || activeBranches[0] || "catering";

  // Load the saved draft (or application prefill) ONCE. A later session
  // refresh must never re-run this and overwrite unsaved edits.
  useEffect(() => {
    if (loadedRef.current || !session) return;
    loadedRef.current = true;
    async function fetchInitial() {
      try {
        const [res, appRes] = await Promise.all([
          fetch("/api/vendor/menu"),
          fetch("/api/vendor/application").catch(() => null),
        ]);
        const appData = appRes?.ok ? await appRes.json().catch(() => null) : null;
        const app = (appData?.application ?? null) as ApplicationInfo | null;
        setApplication(app);
        if (!res.ok) return;
        const data = await res.json();

        const record = data.vendor as LiveVendorRecord | null;
        const prefill = data.prefill || {};
        const draft: VendorOnboardingDraft = record?.onboarding ?? {};
        savedNoticeRef.current = record?.stallNoticeDays;

        // Live vendors are offered their dashboard before re-entering the wizard.
        setIsLive(
          app?.stage === "verified" &&
            (record?.moderation === "Approved" || Boolean(record?.approvedSnapshot)),
        );

        // Resume where they left off. A submitted (pending) application lands
        // on the confirmation; otherwise the saved step, capped at Review.
        // KYC (step 2) is no longer part of sign-up: a draft saved there
        // resumes on What you sell. `?setup=kyc` (Done screen / dashboard
        // "Finish setup") opens KYC once there is an application.
        const wantsKyc =
          typeof window !== "undefined" &&
          new URLSearchParams(window.location.search).get("setup") === "kyc";
        const savedStep = draft.step === 2 ? 3 : (draft.step ?? 1);
        const resumeStep =
          app && wantsKyc ? 2 : app?.stage === "pending" ? 6 : Math.min(Math.max(savedStep, 1), 5);
        setCurrentStep(resumeStep);
        setMaxPhase(Math.max(draft.maxPhase ?? 0, Math.min(resumeStep === 2 ? 6 : resumeStep, 5) - 1));
        resumeRef.current = {
          step: Math.min(savedStep, 5),
          ...(draft.branch ? { branch: draft.branch } : {}),
          ...(draft.section ? { section: draft.section } : {}),
        };

        // The services the restored form will carry (same rule as below) —
        // needed to put a Service Setup resume back on the right builder.
        const restoredCategories: string[] = record?.serviceCategories?.length
          ? impliedServiceCategories(record)
          : (prefill.serviceCategories ?? []);
        const restoredComponents: CateringComponentsSelection =
          record?.cateringComponents ?? prefill.cateringComponents ?? {};
        if (resumeStep === 4 && draft.branch) {
          const idx = getActiveBranches(restoredCategories, restoredComponents).indexOf(draft.branch);
          if (idx >= 0) {
            setBranchIndex(idx);
            if (draft.section) {
              if (draft.branch === "catering" && activeCateringSections(restoredComponents).some((sec) => sec.id === draft.section)) {
                setCatSection(draft.section);
              } else if (draft.branch === "stall" && /^6[AB]$/.test(draft.section)) {
                setStallSection(draft.section);
              } else if (draft.branch === "baina" && /^7[A-C]$/.test(draft.section)) {
                setBainaSection(draft.section);
              }
            }
          }
        }

        setFormData((prev) => {
          // Extract quotas from existing menu sections if present
          const existingSilverQuotas = { ...prev.silverQuotas };
          const existingGoldQuotas = { ...prev.goldQuotas };
          if (record?.menu?.length) {
            for (const sec of record.menu) {
              if (sec.tierItems?.Silver !== undefined && sec.categoryId in existingSilverQuotas) {
                existingSilverQuotas[sec.categoryId as keyof CourseQuotas] = sec.tierItems.Silver;
              }
              if (sec.tierItems?.Gold !== undefined && sec.categoryId in existingGoldQuotas) {
                existingGoldQuotas[sec.categoryId as keyof CourseQuotas] = sec.tierItems.Gold;
              }
            }
          }

          return {
            ...prev,
            ownerName: draft.ownerName || session?.name || prev.ownerName,
            businessName: record?.business || prefill.business || prev.businessName,
            email: record?.ownerEmail || session?.email || prev.email,
            // Accounts don't store a phone; signup hands it over via the browser
            // draft. The first VALID candidate wins (normalised to 10 digits);
            // an invalid one is kept as typed for Identity to flag — never cut.
            phone: pickStoredPhone(draft.phone, prefill.phone, readDraft(session?.email).phone, prev.phone),
            gstNumber: draft.gstNumber || prev.gstNumber,
            panNumber: draft.panNumber || prev.panNumber,
            gstRate: record?.gstRate ?? prev.gstRate,
            aadhaarNumber: draft.aadhaarNumber || prev.aadhaarNumber,
            fssaiNumber: draft.fssaiNumber || prev.fssaiNumber,
            // A saved account was already confirmed when it was typed.
            payout: draft.payout
              ? { ...draft.payout, confirmAccountNumber: draft.payout.accountNumber }
              : prev.payout,
            documents: Object.fromEntries(
              Object.entries(draft.docs ?? {}).map(([k, d]) => [
                k,
                { fileName: d!.fileName, status: "done" as const, id: d!.id },
              ]),
            ),
            goldRate: record?.goldRate || draft.goldRate || prev.goldRate,
            city: FIXED_PRIMARY_KITCHEN_CITY,
            state: record?.state || prefill.state || prev.state,
            serviceCities: record?.serviceCities?.length
              ? record.serviceCities
              : (prefill.serviceCities?.length ? prefill.serviceCities : prev.serviceCities),
            cuisines: record?.cuisines?.length ? record.cuisines : (prefill.cuisines?.length ? prefill.cuisines : prev.cuisines),
            dietaryOffering: record?.dietaryOffering || prefill.dietaryOffering || prev.dietaryOffering,
            dietarySpecialities: record?.dietarySpecialities?.length ? record.dietarySpecialities : prev.dietarySpecialities,
            googleRating: record?.googleRating || prefill.googleRating || prev.googleRating,
            googleReviews: record?.googleReviews || prefill.googleReviews || prev.googleReviews,
            googlePlaceUrl: record?.googlePlaceUrl || prev.googlePlaceUrl,
            logo: record?.logo || prev.logo,
            stallNoticeDays: record?.stallNoticeDays ?? prev.stallNoticeDays,
            badges: record?.badges || prev.badges,
            // Data a vendor already has for a service they never declared on
            // its own (counters / crew from before those could be picked)
            // shows up as that service, so a save never drops it.
            serviceCategories: restoredCategories.length ? restoredCategories : prev.serviceCategories,
            customOfferings: record?.customOfferings?.length
              ? record.customOfferings
              : (prefill.customOfferings?.length ? prefill.customOfferings : prev.customOfferings),
            cateringComponents: {
              counters: record?.cateringComponents?.counters ?? prefill.cateringComponents?.counters ?? prev.cateringComponents.counters,
              extras: record?.cateringComponents?.extras ?? prefill.cateringComponents?.extras ?? prev.cateringComponents.extras,
              essentials: record?.cateringComponents?.essentials ?? prefill.cateringComponents?.essentials ?? prev.cateringComponents.essentials,
              addons: record?.cateringComponents?.addons ?? prefill.cateringComponents?.addons ?? prev.cateringComponents.addons,
            },
            // Catering
            packageName: record?.packageName || prev.packageName,
            about: record?.about || prefill.about || prev.about,
            bestFor: record?.bestFor?.length ? record.bestFor : prev.bestFor,
            minPax: record?.minPax || prev.minPax,
            maxCapacity: record?.maxCapacity || prefill.maxCapacity || prev.maxCapacity,
            leadHours: record?.leadHours || prev.leadHours,
            // The stock placeholder isn't the vendor's photo — leave the field empty.
            image: record?.image && !isStockVendorImage(record.image) ? record.image : prev.image,
            priceFrom: record?.priceFrom || prev.priceFrom,
            goldSpecialization: record?.goldSpecialization || prev.goldSpecialization,
            silverQuotas: existingSilverQuotas,
            goldQuotas: existingGoldQuotas,
            menu: record?.menu?.length ? record.menu : prev.menu,
            featured: record?.featured?.length ? record.featured : prev.featured,
            counters: record?.counters?.length ? record.counters : (prefill.counters?.length ? prefill.counters : prev.counters),
            essentialService: record?.essentialService || prefill.essentialService || prev.essentialService,
            cutleryTier: record?.cutleryTier || prev.cutleryTier,
            // Stall
            stallConfig: record?.stallConfig || prev.stallConfig,
            // Baina
            bainaDetails: {
              ...prev.bainaDetails,
              studioName: record?.bainaDetails?.studioName || record?.business || prev.bainaDetails.studioName,
              story: record?.bainaDetails?.story || prev.bainaDetails.story,
              minOrderBoxes: record?.bainaDetails?.minOrderBoxes || prev.bainaDetails.minOrderBoxes,
              leadDays: record?.bainaDetails?.leadDays || prev.bainaDetails.leadDays,
              packaging: record?.bainaDetails?.packaging || prev.bainaDetails.packaging,
            },
            bainaBoxes: record?.bainaBoxes?.length ? record.bainaBoxes : (prefill.bainaBoxes?.length ? prefill.bainaBoxes : prev.bainaBoxes),
            existingVendorId: record?.id,
          };
        });
      } catch (err) {
        console.error("Failed to load initial vendor data", err);
      } finally {
        setLoading(false);
      }
    }

    fetchInitial();
  }, [session, getActiveBranches]);

  // Persist draft to PUT /api/vendor/menu
  const persistDraft = useCallback(
    (
      overrideData?: Partial<OnboardingState>,
      nav?: { step?: number; branch?: Branch; section?: string },
      opts?: {
        /** Content-only autosave: keeps the last recorded resume point. */
        quiet?: boolean;
        /** A navigation's save running BEHIND the move: no spinner, no
         *  disabled buttons, but it records where the vendor is headed. */
        background?: boolean;
      },
    ): Promise<boolean> => {
      const target = { ...formData, ...overrideData };
      const step = nav?.step ?? currentStep;
      // Where inside Service Setup the vendor is (or is headed) — saved so a
      // resume reopens that builder section.
      const branch = step === 4 ? (nav?.branch ?? currentBranch) : undefined;
      const section =
        nav?.section ??
        (nav?.branch && nav.branch !== currentBranch
          ? undefined
          : branch === "catering"
            ? catSection
            : branch === "stall"
              ? stallSection
              : branch === "baina"
                ? bainaSection
                : undefined);
      const version = editVersionRef.current;
      const background = Boolean(opts?.background);
      /** Not a blocking save — the vendor carries on while it runs. */
      const quiet = Boolean(opts?.quiet) || background;
      /** Only a pure autosave keeps the last recorded resume point. */
      const keepPoint = Boolean(opts?.quiet) && !background;
      if (!quiet) {
        // Disable Continue from the moment the save is queued.
        loudSavesRef.current += 1;
        setSaving(true);
      }

      const run = async (): Promise<boolean> => {
      if (quiet) setAutoSaving(true);
      else setSaveError("");
      /** A failed save: a blocking one shows its error; a background one is
       *  flagged in the save status and retried shortly. */
      const fail = (msg: string, opts: { network?: boolean } = {}) => {
        if (quiet) {
          setSaveFailed(true);
          // The server's answer is shown as-is ("Business name is required.");
          // only a network / server failure is worth retrying on its own —
          // a refused save is retried by the vendor's next edit.
          setSaveFailReason(opts.network ? "" : msg);
          if (opts.network) window.setTimeout(() => setRetryTick((n) => n + 1), RETRY_MS);
        } else setSaveError(msg);
        return false;
      };
      // A background autosave persists content only — it re-sends the last
      // recorded resume point, so one landing after "Continue to Review"
      // can't drag a refresh back into a builder.
      const point = resumePointForSave({
        quiet: keepPoint,
        requested: {
          step: Math.min(step, 5),
          ...(branch ? { branch } : {}),
          ...(branch && section ? { section } : {}),
        },
        lastRecorded: resumeRef.current,
      });

      try {
        // Reconcile tierItems in menu based on silverQuotas and goldQuotas
        const reconciledMenu = (target.menu || []).map((sec) => {
          const sQ = target.silverQuotas?.[sec.categoryId as keyof CourseQuotas];
          const gQ = target.goldQuotas?.[sec.categoryId as keyof CourseQuotas];
          if (sQ !== undefined || gQ !== undefined) {
            return {
              ...sec,
              tierItems: {
                ...(sec.tierItems || {}),
                ...(sQ !== undefined ? { Silver: sQ } : {}),
                ...(gQ !== undefined ? { Gold: gQ } : {}),
              },
            };
          }
          return sec;
        });

        // Ensure signature dishes are <= 4 and only contain valid dishes
        const allDishNames = new Set(reconciledMenu.flatMap((s) => s.items.map((i) => i.name)));
        const validFeatured = (target.featured || []).filter((name) => allDishNames.has(name)).slice(0, 4);

        // Only a SELECTED service's builder data is sent — anything filled in
        // for a service the vendor later dropped never reaches their listing.
        const has = (id: string) => target.serviceCategories.includes(id);
        const catering = has("full-catering");
        const sellsCounters = catering || has("live-stall");
        const sellsEssentials = catering || has("essential");
        const docs = Object.fromEntries(
          Object.entries(target.documents)
            .filter(([, d]) => d.status === "done" && d.id)
            .map(([k, d]) => [k, { id: d.id, fileName: d.fileName }]),
        );
        const payload = {
          business: target.businessName,
          city: FIXED_PRIMARY_KITCHEN_CITY,
          state: target.state,
          cuisines: target.cuisines,
          about: target.about,
          priceFrom: catering ? target.priceFrom || 0 : 0,
          ...(catering ? { goldRate: target.goldRate || 0 } : {}),
          // Sent even when empty so clearing a logo / link sticks.
          logo: target.logo ?? null,
          googlePlaceUrl: target.googlePlaceUrl ?? "",
          maxCapacity: target.maxCapacity,
          leadHours: target.leadHours,
          minPax: target.minPax,
          serviceCities: target.serviceCities,
          dietaryOffering: target.dietaryOffering,
          // Sent even when empty so un-ticking the last one sticks.
          dietarySpecialities: target.dietarySpecialities,
          // GST on food — the server forces No GST without a GSTIN.
          ...(target.gstRate !== undefined ? { gstRate: target.gstRate } : {}),
          googleRating: target.googleRating,
          googleReviews: target.googleReviews,
          serviceCategories: target.serviceCategories,
          // Cover photo: an own upload URL or a pasted https link; null clears a
          // previously pasted link (the server then falls back to an upload / stock).
          image: target.image ?? null,
          customOfferings: target.customOfferings,
          cateringComponents: target.cateringComponents,
          // The stall builder mirrors its platform dishes into menu[], so the
          // menu travels whenever either service is on.
          menu: catering || has("single-stall") ? reconciledMenu : [],
          ...(catering
            ? {
                bestFor: target.bestFor,
                packageName: target.packageName,
                goldSpecialization: target.goldSpecialization,
                // What Tableware shows as selected is what is saved.
                cutleryTier: target.cutleryTier || "essential",
                featured: validFeatured,
              }
            : {}),
          ...(sellsCounters ? { counters: target.counters } : {}),
          ...(sellsEssentials ? { essentialService: target.essentialService } : {}),
          ...(has("single-stall") ? { stallConfig: target.stallConfig } : {}),
          ...(has("baina-box")
            ? {
                // The studio name defaults to the business name (Step 1).
                bainaDetails: {
                  ...target.bainaDetails,
                  studioName: target.bainaDetails.studioName?.trim() || target.businessName.trim(),
                },
                bainaBoxes: target.bainaBoxes,
              }
            : {}),
          // Private wizard progress — restores identity/KYC and the step on
          // refresh. Never shown to customers.
          onboarding: {
            ownerName: target.ownerName,
            phone: phoneForSave(target.phone),
            gstNumber: target.gstNumber,
            panNumber: target.panNumber,
            aadhaarNumber: target.aadhaarNumber,
            fssaiNumber: target.fssaiNumber,
            payout: payoutOf(target.payout),
            docs,
            step: point.step,
            maxPhase: Math.max(maxPhase, point.step - 1),
            ...(point.branch ? { branch: point.branch } : {}),
            ...(point.branch && point.section ? { section: point.section } : {}),
            goldRate: target.goldRate,
          },
        };

        const res = await fetch("/api/vendor/menu", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => null);
          return fail(errData?.error || "Failed to save draft.", { network: res.status >= 500 });
        }

        const saved = await res.json().catch(() => null);
        if (saved?.vendor?.id) {
          setFormData((prev) => (prev.existingVendorId ? prev : { ...prev, existingVendorId: saved.vendor.id }));
        }
        // The stall's booking notice lives on the operational calendar
        // settings (same route as Vendor Portal → Calendar), saved only when
        // it changed.
        if (
          has("single-stall") &&
          target.stallNoticeDays !== undefined &&
          target.stallNoticeDays !== savedNoticeRef.current
        ) {
          const nr = await fetch("/api/vendor/availability", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ notice: { days: target.stallNoticeDays } }),
          }).catch(() => null);
          if (!nr?.ok) {
            return fail("Saved, but your stall's booking notice didn't save. Please try again.");
          }
          savedNoticeRef.current = target.stallNoticeDays;
        }
        if (!keepPoint) resumeRef.current = point;
        setSaveFailed(false);
        setSaveFailReason("");
        setLastSavedAt(new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
        // Only overrides-free saves capture the form as it is on screen.
        if (!overrideData) {
          savedVersionRef.current = Math.max(savedVersionRef.current, version);
          setDirty(editVersionRef.current !== savedVersionRef.current);
        }
        return true;
      } catch (err) {
        console.error("Failed to save draft", err);
        return fail("Network error while saving draft.", { network: true });
      } finally {
        if (quiet) setAutoSaving(false);
        else {
          loudSavesRef.current = Math.max(0, loudSavesRef.current - 1);
          if (loudSavesRef.current === 0) setSaving(false);
        }
      }
      };

      const result = saveChainRef.current.then(run, run);
      saveChainRef.current = result.catch(() => false);
      return result;
    },
    [formData, currentStep, maxPhase, currentBranch, catSection, stallSection, bainaSection],
  );

  // Every edit after the initial load bumps the edit version (the first
  // render with loaded data is the baseline, not an edit).
  useEffect(() => {
    if (loading) return;
    if (!hydratedRef.current) {
      hydratedRef.current = true;
      prevFormRef.current = formData;
      return;
    }
    if (prevFormRef.current === formData) return;
    const prev = prevFormRef.current as OnboardingState | null;
    prevFormRef.current = formData;
    // The server handing back the new listing id isn't a vendor edit — it
    // must not trigger a second save.
    if (prev && prev.existingVendorId !== formData.existingVendorId && sameExceptId(prev, formData)) return;
    editVersionRef.current += 1;
    setDirty(true);
  }, [formData, loading]);

  // Debounced autosave on every step: nothing a vendor types waits for a
  // Continue, and a failed save is retried (retryTick) until it lands.
  const persistRef = useRef(persistDraft);
  useEffect(() => {
    persistRef.current = persistDraft;
  }, [persistDraft]);
  useEffect(() => {
    if (!dirty || currentStep >= 6) return;
    // The listing can't be saved without a business name (the server refuses
    // it) — wait for one instead of failing on the vendor's first tap.
    if (!formData.businessName.trim()) return;
    const timer = window.setTimeout(() => {
      void persistRef.current(undefined, undefined, { quiet: true });
    }, AUTOSAVE_MS);
    return () => window.clearTimeout(timer);
  }, [dirty, currentStep, formData, retryTick]);

  // Continue moves on at once, so a double-click's second click would land on
  // the NEXT screen's Continue and skip it (B4). Swallow every repeat click of
  // a multi-click on the wizard's Continue buttons, before React sees it.
  useEffect(() => {
    const swallow = (e: MouseEvent) => {
      if (!isRepeatClick(e.detail)) return;
      const target = e.target instanceof Element ? e.target : null;
      if (!target?.closest(CONTINUE_BUTTON_SELECTOR)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener("click", swallow, true);
    return () => window.removeEventListener("click", swallow, true);
  }, []);

  // Unsaved edits: warn before the tab closes / reloads.
  useEffect(() => {
    if (!dirty || currentStep >= 6) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      // Legacy browsers need returnValue set to show the prompt.
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, currentStep]);

  /** Submit (and the post-submit KYC save) run single-flight: a second click
   *  while one is saving is ignored instead of queuing a second save + move. */
  const runNav = <T,>(fn: () => Promise<T>) => navGate.run(fn);
  /** Every other move (stepper, builder pills, Back, Review "Edit", "Edit
   *  details") checks this first: ignored while a Submit is in flight. */
  const navBusy = () => navGate.busy;
  /** Continue-style moves are instant — the save runs behind them. Ignored
   *  while a Submit is in flight (a double-click's 2nd click never gets
   *  here: see the repeat-click guard). */
  const canMove = () => !navGate.busy;
  /** Save behind a move, recording where the vendor is headed. A failure is
   *  shown in the save status and retried; the vendor's edits stay on screen. */
  const saveBehind = (
    nav: { step: number; branch?: Branch; section?: string },
    override?: Partial<OnboardingState>,
  ) => void persistDraft(override, nav, { background: true });

  /** Section Continue inside a builder: move on at once, saving behind.
   *  False (a double-click / Submit in flight) keeps the section. */
  const saveBuilderSection = async (branch: Branch, section?: string) => {
    if (!canMove()) return false;
    saveBehind({ step: 4, branch, section });
    return true;
  };

  const top = () => window.scrollTo({ top: 0, behavior: "smooth" });

  const goStep = (step: number) => {
    setCurrentStep(step);
    setMaxPhase((m) => Math.max(m, Math.min(step, 5) - 1));
    if (step >= 5) setReturnToReview(false);
    top();
  };

  const branchKey = (cats: string[], comps: CateringComponentsSelection) =>
    getActiveBranches(cats, comps).join(",");

  const handleStep1Continue = () => {
    if (!canMove()) return;
    // About you → What you sell (KYC is no longer part of sign-up).
    const to = continueTarget({ step: 1, returnToReview }) === "review" ? 5 : STEP_AFTER_IDENTITY;
    saveBehind({ step: to });
    goStep(to);
  };
  // KYC ("Finish setup") — reached after Submit, or early from Review. Once
  // there is an application the KYC goes to the admin straight away (a live
  // vendor's listing stays live meanwhile; a pending one becomes approvable).
  const handleStep2Continue = () => runNav(async () => {
    const back = returnToReview ? 5 : application ? 6 : 3;
    if (!(await persistDraft(undefined, { step: Math.min(back, 5) }))) return;
    if (application && !(await postApplication())) return;
    goStep(back);
  });

  const handleStep3Finish = () => {
    if (!canMove()) return;
    const branches = getActiveBranches(formData.serviceCategories, formData.cateringComponents);
    // Editing Offerings from Review: unless a new builder now needs filling,
    // go straight back to Review.
    if (
      continueTarget({
        step: 3,
        returnToReview,
        branchesChanged:
          branchKey(formData.serviceCategories, formData.cateringComponents) !== reviewBranchesRef.current,
      }) === "review"
    ) {
      saveBehind({ step: 5 });
      goStep(5);
      return;
    }
    const first = branches[0];
    const firstSection =
      first === "catering" ? "5A" : first === "stall" ? "6A" : first === "baina" ? "7A" : undefined;
    // Baina studio name starts as the business name (typed in Step 1).
    const studioDefault =
      formData.serviceCategories.includes("baina-box") &&
      !formData.bainaDetails.studioName?.trim() &&
      formData.businessName.trim()
        ? { bainaDetails: { ...formData.bainaDetails, studioName: formData.businessName.trim() } }
        : undefined;
    saveBehind(first ? { step: 4, branch: first, section: firstSection } : { step: 5 }, studioDefault);
    if (studioDefault) setFormData((prev) => ({ ...prev, ...studioDefault }));
    setBranchIndex(0);
    setCatSection("5A");
    setStallSection("6A");
    setBainaSection("7A");
    goStep(branches.length > 0 ? 4 : 5);
  };

  const handleFinishBranch = () => {
    if (!canMove()) return;
    const hasNext = branchIndex < activeBranches.length - 1;
    const nextBranch = hasNext ? activeBranches[branchIndex + 1] : undefined;
    const firstSection =
      nextBranch === "catering"
        ? activeCateringSections(formData.cateringComponents)[0]?.id
        : nextBranch === "stall"
          ? "6A"
          : nextBranch === "baina"
            ? "7A"
            : undefined;
    saveBehind(hasNext ? { step: 4, branch: nextBranch, section: firstSection } : { step: 5 });
    if (hasNext) {
      if (nextBranch === "catering" && firstSection) setCatSection(firstSection);
      if (nextBranch === "stall") setStallSection("6A");
      if (nextBranch === "baina") setBainaSection("7A");
      setBranchIndex(branchIndex + 1);
      top();
    } else {
      goStep(5);
    }
  };

  /** Editing a builder from Review: save behind and go straight back. */
  const handleBackToReview = () => {
    if (!canMove()) return;
    saveBehind({ step: 5 });
    goStep(5);
  };

  const handleBackFromBranch = () => {
    if (navBusy()) return;
    if (branchIndex > 0) {
      const prevIdx = branchIndex - 1;
      const prevBranch = activeBranches[prevIdx];
      // land on the last section of the previous builder
      if (prevBranch === "catering") {
        const secs = activeCateringSections(formData.cateringComponents);
        setCatSection(secs[secs.length - 1].id);
      } else if (prevBranch === "stall") setStallSection("6B");
      else if (prevBranch === "baina") setBainaSection("7C");
      // counters / essentials are single-screen builders — nothing to set.
      setBranchIndex(prevIdx);
      top();
    } else {
      goStep(3);
    }
  };

  const handleBackFromReview = () => {
    if (navBusy()) return;
    if (activeBranches.length === 0) return goStep(3);
    const last = activeBranches.length - 1;
    const b = activeBranches[last];
    if (b === "catering") {
      const secs = activeCateringSections(formData.cateringComponents);
      setCatSection(secs[secs.length - 1].id);
    } else if (b === "stall") setStallSection("6B");
    else if (b === "baina") setBainaSection("7C");
    setBranchIndex(last);
    goStep(4);
  };

  /** Leaving Review to edit: remember to come back, keep later steps done. */
  const startReviewEdit = () => {
    if (currentStep !== 5) return;
    setReturnToReview(true);
    reviewBranchesRef.current = branchKey(formData.serviceCategories, formData.cateringComponents);
  };

  const handleReviewEdit = (to: ReviewJump, focusIds?: string[]) => {
    if (navBusy()) return;
    startReviewEdit();
    pendingFocusRef.current = focusIds?.length ? focusIds : null;
    if (to.step === "details") return goStep(1);
    if (to.step === "kyc") return goStep(2);
    if (to.step === "offerings") return goStep(3);
    const idx = activeBranches.indexOf(to.step);
    if (idx === -1) return;
    if (to.step === "catering") setCatSection(to.section);
    if (to.step === "stall") setStallSection(to.section);
    if (to.step === "baina") setBainaSection(to.section);
    // counters / essentials: single screen, the branch index is enough.
    setBranchIndex(idx);
    goStep(4);
  };

  // Opening the Baina builder by ANY route (Offerings, Review edit, resume)
  // starts the studio name as the business name — once, so a vendor who
  // clears it to type their own isn't overridden.
  const studioDefaultedRef = useRef(false);
  useEffect(() => {
    if (currentStep !== 4 || currentBranch !== "baina" || studioDefaultedRef.current) return;
    studioDefaultedRef.current = true;
    setFormData((prev) =>
      prev.bainaDetails.studioName?.trim() || !prev.businessName.trim()
        ? prev
        : { ...prev, bainaDetails: { ...prev.bainaDetails, studioName: prev.businessName.trim() } },
    );
  }, [currentStep, currentBranch]);

  // After a "Fix" jump, scroll to + focus the named field once it renders
  // (the first of the candidate ids that is visible — desktop vs phone).
  useEffect(() => {
    const ids = pendingFocusRef.current;
    if (!ids) return;
    const timer = window.setTimeout(() => {
      pendingFocusRef.current = null;
      const el = ids
        .map((id) => document.getElementById(id))
        .find((e): e is HTMLElement => Boolean(e && e.offsetParent !== null));
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
        el.focus({ preventScroll: true });
      }
    }, 150);
    return () => window.clearTimeout(timer);
  }, [currentStep, branchIndex, catSection, stallSection, bainaSection]);

  // Create / resubmit the ONE application bound to this account from the
  // identity + KYC fields. False (with saveError set) when it didn't go through.
  const postApplication = async (): Promise<boolean> => {
    loudSavesRef.current += 1;
    setSaving(true);
    setSaveError("");
    setSubmitIssue(null);
    try {
      const res = await fetch("/api/vendor/application", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ownerName: formData.ownerName || session?.name || "",
          phone: phoneForSave(formData.phone),
          gstNumber: formData.gstNumber,
          panNumber: formData.panNumber,
          aadhaarNumber: formData.aadhaarNumber,
          fssaiNumber: formData.fssaiNumber,
          payout: payoutOf(formData.payout),
          docIds: Object.fromEntries(
            Object.entries(formData.documents)
              .filter(([, d]) => d.status === "done" && d.id)
              .map(([k, d]) => [k, d.id]),
          ),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const error: string = data?.error || "Couldn't submit your application. Please try again.";
        const field = typeof data?.field === "string" ? (data.field as SubmissionField) : undefined;
        // On Review the issue renders with a "Fix" jump to the field; on
        // other steps the banner still says which field is wrong.
        setSubmitIssue({ error, field });
        if (currentStep !== 5) setSaveError(error);
        return false;
      }
      setApplication(data?.application ?? null);
      return true;
    } catch {
      setSaveError("Network error while submitting. Please try again.");
      return false;
    } finally {
      loudSavesRef.current = Math.max(0, loudSavesRef.current - 1);
      if (loudSavesRef.current === 0) setSaving(false);
    }
  };

  // Final submit: save the draft, then create / resubmit the application.
  // The server re-validates the saved listing.
  const handleSubmit = () => runNav(async () => {
    if (!(await persistDraft(undefined, { step: 5 }))) return;
    if (await postApplication()) goStep(6);
  });

  /** "Fix" on a failed Submit: open the step that owns the field and focus it. */
  const fixSubmitIssue = (field: SubmissionField) => {
    const { jump, focusIds } = submissionFieldTarget(field, formData);
    setSubmitIssue(null);
    handleReviewEdit(jump, focusIds);
  };

  /** The 4 visible steps: 0 About you · 1 What you sell · 2 Menu & prices ·
   *  3 Check & submit (internal steps 1 · 3 · 4 · 5). */
  const visibleMax = visibleIndexOfStep(Math.min(maxPhase + 1 === 2 ? 1 : maxPhase + 1, 5));
  const jumpToPhase = (idx: number) => {
    if (navBusy()) return;
    if (idx > visibleMax || idx > 3) return;
    const step = [1, 3, 4, 5][idx];
    if (step === 4) {
      if (!activeBranches.length) return;
      setBranchIndex(0);
    }
    if (step < 5) startReviewEdit();
    goStep(step);
  };

  if (loading) {
    return (
      <div className="vob vob-shell">
        <div className="wizard-body" style={{ justifyContent: "center" }}>
          <p className="step-subtext">
            {t("Loading your vendor registration workspace...", "आपका वेंडर रजिस्ट्रेशन लोड हो रहा है...")}
          </p>
        </div>
      </div>
    );
  }

  // A live vendor re-entering the wizard: offer the dashboard first.
  if (isLive && !editingLive) {
    return (
      <div className="vob vob-shell">
        <div className="wizard-body" style={{ justifyContent: "center" }}>
          <div className="content-card" style={{ textAlign: "center", padding: "40px 20px", maxWidth: 560, margin: "0 auto" }}>
            <h1 className="step-heading" style={{ fontSize: 24 }}>
              You&apos;re live on Bhojpatra
            </h1>
            <p className="step-subtext" style={{ margin: "8px auto 20px auto" }}>
              Your kitchen is verified and visible to customers. Manage bookings and menus from your dashboard. If you
              edit your listing here, your current listing stays live while the changes are reviewed.
            </p>
            <div style={{ display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
              <a href="/vendor/dashboard" className="btn-next" style={{ textDecoration: "none" }}>
                Go to Vendor Dashboard →
              </a>
              <button type="button" className="btn-back" onClick={() => setEditingLive(true)}>
                Edit my listing
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const builderTag = (() => {
    if (currentStep !== 4) return "Onboarding";
    if (currentBranch === "catering") return ["5E", "5F", "5G", "5H"].includes(catSection) ? "Feast Extras" : "Feast Builder";
    if (currentBranch === "stall") return "Stall Builder";
    if (currentBranch === "counters") return "Live Counters";
    if (currentBranch === "essentials") return "Event Essentials";
    return "Baina Builder";
  })();

  const servicePills = [
    ...(formData.serviceCategories.includes("full-catering") ? ["Feast Booking"] : []),
    ...(formData.serviceCategories.includes("single-stall") ? ["Stall"] : []),
    ...(formData.serviceCategories.includes("live-stall") ? ["Live Counters"] : []),
    ...(formData.serviceCategories.includes("essential") ? ["Essentials"] : []),
    ...(formData.serviceCategories.includes("baina-box") ? ["Baina Boxes"] : []),
  ];

  const phase = visibleIndexOfStep(currentStep);
  /** What the save status line says (stepper / Finish setup bar). */
  const saveState = {
    saving: saving || autoSaving,
    failed: saveFailed,
    reason: saveFailReason,
    waiting: !formData.businessName.trim(),
    savedAt: lastSavedAt,
    dirty,
  };

  /** Continue's progress text while a save runs. */
  const savingLabel =
    currentStep === 5
      ? t("Submitting your registration…", "आपका रजिस्ट्रेशन भेजा जा रहा है…")
      : currentStep === 4
        ? currentBranch === "catering"
          ? t("Saving your feast menu…", "आपका दावत मेन्यू सेव हो रहा है…")
          : currentBranch === "stall"
            ? t("Saving your stall menu…", "आपका स्टॉल मेन्यू सेव हो रहा है…")
            : currentBranch === "baina"
              ? t("Saving your Baina boxes…", "आपके बैना बॉक्स सेव हो रहे हैं…")
              : currentBranch === "counters"
                ? t("Saving your live counters…", "आपके लाइव काउंटर सेव हो रहे हैं…")
                : t("Saving your crew details…", "आपकी क्रू जानकारी सेव हो रही है…")
        : t("Saving your details…", "आपकी जानकारी सेव हो रही है…");
  /** Continue's label on Identity / KYC / Offerings when editing from Review. */
  const reviewContinueLabel = returnToReview
    ? t("Save & return to Review →", "सेव करें और रिव्यू पर लौटें →")
    : undefined;
  /** Builder onChange: a patch, or an updater run against the latest form. */
  const patchForm = <P extends Partial<OnboardingState>>(patch: P | ((prev: OnboardingState) => P)) =>
    setFormData((prev) => ({ ...prev, ...(typeof patch === "function" ? patch(prev) : patch) }));

  return (
    <ShellSlots.Provider value={{ footer: footerSlot, subnav: subnavSlot, savingLabel }}>
    <div className="vob vob-shell">
      {currentStep === 2 || currentStep === 6 ? (
        <FinishSetupBar
          title={
            currentStep === 2
              ? t("Finish setup: KYC & payout", "सेटअप पूरा करें: KYC और भुगतान")
              : t("Submitted", "भेज दिया गया")
          }
          saveState={saveState}
        />
      ) : (
        <PhaseStepper
          phase={phase}
          maxReached={visibleMax}
          onJump={jumpToPhase}
          disabled={saving}
          saveState={saveState}
        />
      )}

      {currentStep > 1 && (
        <VendorContextHeader
          businessName={formData.businessName}
          city={formData.city}
          state={formData.state}
          googleRating={formData.googleRating}
          googleReviews={formData.googleReviews}
          services={servicePills}
          dietaryOffering={formData.dietaryOffering}
          builderTag={builderTag}
          onEditDetails={() => !navBusy() && goStep(1)}
          isSaving={saving || autoSaving}
          lastSavedAt={lastSavedAt}
        />
      )}

      {/* Builder breadcrumb pills portal in here (SubnavPills). */}
      <div ref={setSubnavSlot} />

      <div className="wizard-body">
      <article className="step-container active">
      {saveError && (
        <div role="alert" className="vob-save-error">
          <span><LineIcon name="alert" className="mr-1 inline-block h-[1em] w-[1em] align-[-0.125em]" />{saveError}</span>
          <button type="button" onClick={() => setSaveError("")} aria-label="Dismiss">
            ✕
          </button>
        </div>
      )}

      {(application?.stage === "changes-requested" || application?.stage === "rejected") && currentStep < 6 && (
        <div role="status" className="vob-save-error">
          <span>
            {application.stage === "changes-requested"
              ? "Changes requested by our review team"
              : "Your application was not approved"}
            {application.reviewReason ? `: ${application.reviewReason}` : "."}
            {application.stage === "changes-requested" ? " Update your details and submit again." : ""}
          </span>
        </div>
      )}

      {currentStep === 1 && (
        <Step1IdentityOps
          data={{
            ownerName: formData.ownerName,
            businessName: formData.businessName,
            email: formData.email,
            phone: formData.phone,
            city: formData.city,
            state: formData.state,
            serviceCities: formData.serviceCities,
            cuisines: formData.cuisines,
            dietaryOffering: formData.dietaryOffering,
            dietarySpecialities: formData.dietarySpecialities,
            googleRating: formData.googleRating,
            googleReviews: formData.googleReviews,
            googlePlaceUrl: formData.googlePlaceUrl,
            logo: formData.logo,
            image: formData.image,
            // The real application id once there is one — never a made-up code.
            accountId: application?.id,
          }}
          foodServices={foodServices}
          onChange={(patch) =>
            setFormData((prev) => ({ ...prev, ...patch, city: FIXED_PRIMARY_KITCHEN_CITY }))
          }
          onContinue={handleStep1Continue}
          saving={saving}
          continueLabel={reviewContinueLabel}
        />
      )}

      {currentStep === 2 && (
        <Step2KycCompliance
          data={{
            gstNumber: formData.gstNumber,
            panNumber: formData.panNumber,
            aadhaarNumber: formData.aadhaarNumber,
            fssaiNumber: formData.fssaiNumber,
            gstRate: formData.gstRate,
            payout: formData.payout,
            documents: formData.documents,
            badges: formData.badges,
          }}
          businessName={formData.businessName}
          email={formData.email}
          onChange={(patch) => setFormData((prev) => ({ ...prev, ...patch }))}
          onDocChange={(key, doc) =>
            setFormData((prev) => ({ ...prev, documents: { ...prev.documents, [key]: doc } }))
          }
          foodServices={foodServices}
          onBack={() => !navBusy() && goStep(returnToReview ? 5 : application ? 6 : 1)}
          onContinue={handleStep2Continue}
          saving={saving}
          continueLabel={
            reviewContinueLabel ??
            (application ? t("Save & send for approval →", "सेव करें और मंज़ूरी के लिए भेजें →") : undefined)
          }
        />
      )}

      {currentStep === 3 && (
        <Step3Offerings
          data={{
            serviceCategories: formData.serviceCategories,
            customOfferings: formData.customOfferings,
            cateringComponents: formData.cateringComponents,
            badges: formData.badges,
          }}
          onChange={(patch) => setFormData((prev) => ({ ...prev, ...patch }))}
          onBack={() => !navBusy() && goStep(STEP_BEFORE_OFFERINGS)}
          onFinishStep3={handleStep3Finish}
          continueLabel={reviewContinueLabel}
          checkBeforeFinish={(cats) => {
            if (!sellsFood(cats)) return null;
            // FSSAI is a KYC item now — added after Submit, before approval.
            return formData.dietaryOffering
              ? null
              : "Food services need your kitchen's food type (Pure Veg, or Veg + Non-veg). Go back to About you and pick one.";
          }}
          saving={saving}
        />
      )}

      {currentStep === 4 && returnToReview && (
        <div role="status" className="vob-save-error" style={{ alignItems: "center" }}>
          <span>
            {t(
              "Editing from Review — your other steps stay complete.",
              "रिव्यू से बदलाव — आपके बाकी चरण पूरे रहेंगे।",
            )}
          </span>
          <button
            type="button"
            className="btn-review-edit"
            onClick={() => void handleBackToReview()}
            disabled={saving}
            aria-label={t("Save and return to Review", "सेव करें और रिव्यू पर लौटें")}
          >
            {saving ? savingLabel : t("Save & return to Review →", "सेव करें और रिव्यू पर लौटें →")}
          </button>
        </div>
      )}

      {currentStep === 4 && currentBranch === "catering" && (
        <CateringBuilder
          dietaryOffering={formData.dietaryOffering}
          data={{
            packageName: formData.packageName,
            about: formData.about,
            bestFor: formData.bestFor,
            minPax: formData.minPax,
            maxCapacity: formData.maxCapacity,
            leadHours: formData.leadHours,
            image: formData.image,
            priceFrom: formData.priceFrom,
            goldRate: formData.goldRate,
            goldSpecialization: formData.goldSpecialization,
            silverQuotas: formData.silverQuotas,
            goldQuotas: formData.goldQuotas,
            menu: formData.menu,
            featured: formData.featured,
            counters: formData.counters,
            essentialService: formData.essentialService,
            cutleryTier: formData.cutleryTier,
            cateringComponents: formData.cateringComponents,
          }}
          onChange={patchForm}
          onBackToPreviousService={handleBackFromBranch}
          onFinishCatering={handleFinishBranch}
          onSaveDraft={(section?: string) => saveBuilderSection("catering", section)}
          saving={saving}
          section={catSection}
          onSectionChange={(id) => !navBusy() && setCatSection(id)}
        />
      )}

      {currentStep === 4 && currentBranch === "stall" && (
        <SingleStallBuilder
          data={{ stallConfig: formData.stallConfig, menu: formData.menu, stallNoticeDays: formData.stallNoticeDays }}
          // Vendors who opted into ONLY Single Stall get the one-card
          // "Quick Configure" layout; multi-service vendors keep the
          // two-section workspace their breadcrumb flow expects.
          compact={activeBranches.length === 1 && activeBranches[0] === "stall"}
          dietaryOffering={formData.dietaryOffering}
          onChange={(patch) => setFormData((prev) => ({ ...prev, ...patch }))}
          onBackToPreviousService={handleBackFromBranch}
          onFinishStall={handleFinishBranch}
          onSaveDraft={(section?: string) => saveBuilderSection("stall", section)}
          saving={saving}
          section={stallSection}
          onSectionChange={(id) => !navBusy() && setStallSection(id)}
        />
      )}

      {currentStep === 4 && (currentBranch === "counters" || currentBranch === "essentials") && (
        <ServiceAddonsBuilder
          key={currentBranch}
          kind={currentBranch}
          dietaryOffering={formData.dietaryOffering}
          counters={formData.counters}
          essentialService={formData.essentialService}
          onChange={patchForm}
          onBack={handleBackFromBranch}
          onFinish={handleFinishBranch}
          onSaveDraft={() => void persistDraft()}
          saving={saving}
        />
      )}

      {currentStep === 4 && currentBranch === "baina" && (
        <BainaBuilder
          data={{ bainaDetails: formData.bainaDetails, bainaBoxes: formData.bainaBoxes }}
          onChange={(patch) => setFormData((prev) => ({ ...prev, ...patch }))}
          onBackToPreviousService={handleBackFromBranch}
          onFinishBaina={handleFinishBranch}
          onSaveDraft={(section?: string) => saveBuilderSection("baina", section)}
          saving={saving}
          section={bainaSection}
          onSectionChange={(id) => !navBusy() && setBainaSection(id)}
        />
      )}

      {currentStep === 5 && isLive && (
        <p className="step-subtext" role="note" style={{ marginBottom: 12 }}>
          ℹ️ You&apos;re live. Submitting sends these changes for review — customers keep seeing your current approved
          listing until they&apos;re approved.
        </p>
      )}

      {currentStep === 5 && (
        <Step8MasterReview
          data={formData}
          onEdit={handleReviewEdit}
          onBack={handleBackFromReview}
          onSubmit={handleSubmit}
          submitIssue={submitIssue}
          onFixIssue={fixSubmitIssue}
          onPreview={() => setPreviewOpen(true)}
          saving={saving}
        />
      )}

      {currentStep === 6 && (
        <Step9Complete
          vendorId={formData.existingVendorId}
          applicationId={application?.id}
          kycMissing={application?.kycMissing ?? []}
          onFinishSetup={() => !navBusy() && goStep(2)}
          onPreview={() => setPreviewOpen(true)} onBack={() => goStep(5)} />
      )}

      <StorefrontPreviewModal open={previewOpen} onClose={() => setPreviewOpen(false)} data={formData} />
      </article>
      </div>

      {/* Each step's Back / Continue footer portals in here (FlowFooter). */}
      <div ref={setFooterSlot} className="vob-footer-slot" />
    </div>
    </ShellSlots.Provider>
  );
}
