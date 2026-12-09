"use client";

/**
 * Vendor Portal (handover: vendor-registration-v2/index.html — desktop
 * dashboard shell + 390px mobile dashboard shell). Owns the full viewport: red
 * sidebar + sticky topbar on desktop, AppBar + fixed bottom nav on mobile.
 * Dashboard · My Services · Orders · Calendar are live; Finances and Reviews
 * ("Soon") are hidden for launch behind src/lib/vendorDashboardFlags.ts.
 * Wired to GET /api/vendor/menu (the vendor's live record),
 * GET/PATCH /api/vendor/orders and GET/POST /api/vendor/availability.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import CreamLogo from "@/components/CreamLogo";
import MenuBuilder from "@/components/vendor/MenuBuilder";
import AvailabilityTab from "@/components/vendor/AvailabilityTab";
import BainaBoxSpecial from "@/components/BainaBoxSpecial";
import type { LiveVendorRecord } from "@/lib/vendorMenus";
import { dishReviewKey } from "@/lib/contentReview";
import { stallMenuId } from "@/lib/stallTypes";
import type { VendorApplicationStage } from "@/lib/vendorOnboarding";
import {
  applyVendorOrderUpdate,
  vendorOrderBrief,
  vendorOrderStatusLabel,
  type VendorOrderSummary,
} from "@/lib/vendorOrders";
import { sortTiers } from "@/lib/admin/types";
import { isBainaOrder } from "@/lib/orderUnit";
import { cn } from "@/components/ui/cn";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import SegmentedControl from "@/components/ui/SegmentedControl";
import { logout } from "@/lib/session";
import { useLang } from "@/lib/i18n";
import LanguageToggle from "@/components/LanguageToggle";
import {
  SHOW_ADD_CONFIGURE_SERVICES_CTA,
  SHOW_EDIT_BUSINESS_PROFILE_LINK,
  SHOW_EDIT_MENU_SERVICES_LINK,
  SHOW_FINANCES_TAB,
  SHOW_MENU_BUILDER,
  SHOW_REVIEWS_TAB,
} from "@/lib/vendorDashboardFlags";
import {
  optedServices,
  serviceSummaries,
  splitCounters,
  VENDOR_SERVICE_NAMES,
  type ServiceSummary,
  type OptedServices,
  type VendorServiceId,
  type VendorServicesInput,
} from "@/lib/vendorServices";
import { BtnBack, BtnNext, DIET_NAMES, DIET_NAMES_HI, Sheet, stallCategoryName } from "@/components/vendor/portalUi";

type Tab = "dashboard" | "services" | "orders" | "calendar";
interface OrdersPayload {
  pending: VendorOrderSummary[];
  confirmed: VendorOrderSummary[];
  completed: VendorOrderSummary[];
  /** Orders this vendor declined, or the customer/team cancelled — kept for
   *  the vendor's records under the Orders "Declined" filter. */
  cancelled: VendorOrderSummary[];
  /** What Bhojpatra still owes this vendor (unsettled Completed bookings),
   *  already net of Bhojpatra's commission. */
  pendingPayout: number;
  /** This vendor's Bhojpatra commission % (their own, else the platform
   *  default). Absent when it couldn't be read — then nothing is shown. */
  commissionPercent?: number;
}

/** Read-only "Bhojpatra commission: 5% per booking" line. */
function CommissionNote({ percent, className }: { percent?: number; className?: string }) {
  const { t } = useLang();
  if (percent == null) return null;
  const pct = `${Number(percent.toFixed(2))}%`;
  return (
    <p className={cn("text-[12.5px] text-ink/65", className)}>
      {t("Bhojpatra commission: ", "Bhojpatra कमीशन: ")}
      <span className="font-bold text-ink">{t(`${pct} per booking`, `हर बुकिंग पर ${pct}`)}</span>
      {t(" — kept from each booking before your payout.", " — आपके भुगतान से पहले हर बुकिंग से काटा जाता है।")}
    </p>
  );
}

const inr = (n: number) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
/** ₹48,500 → ₹48.5k, ₹1,17,000 → ₹1.17L (mobile metric tiles). */
function inrCompact(n: number) {
  const v = Math.round(n || 0);
  const trim = (x: number, d: number) => String(Number(x.toFixed(d)));
  if (v >= 100000) return `₹${trim(v / 100000, 2)}L`;
  if (v >= 1000) return `₹${trim(v / 1000, 1)}k`;
  return `₹${v}`;
}
/** "19:30" → "7:30 PM". */
function time12(t?: string) {
  const m = t?.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return t || "";
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
}

function eventDate(o: VendorOrderSummary) {
  const d = o.eventDateISO ? new Date(o.eventDateISO) : new Date(o.date);
  return Number.isNaN(d.getTime()) ? null : d;
}
function fmtDate(o: VendorOrderSummary, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  const d = eventDate(o);
  return d ? d.toLocaleDateString("en-IN", opts) : o.date;
}
/** "Sat, 12 Dec 2026" (en-IN would add a comma before the year). */
function fmtLong(o: VendorOrderSummary) {
  const d = eventDate(o);
  if (!d) return o.date;
  const p = (opt: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-IN", opt);
  return `${p({ weekday: "short" })}, ${p({ day: "numeric" })} ${p({ month: "short" })} ${p({ year: "numeric" })}`;
}
const title = (o: VendorOrderSummary) => `${o.occasion} (${o.customer})`;
const place = (o: VendorOrderSummary) => [o.venue, o.city].filter(Boolean).join(", ") || o.city;
/** What was booked (stall / feast package) — never `service`, which is the
 *  Essentials add-on (see `vendorOrderBrief`). */
const pkg = (o: VendorOrderSummary) => vendorOrderBrief(o).packageName;
/** What the order's count means: boxes for a Baina order (its box count rides
 *  in `guests`), guests for everything else. */
function headcount(o: VendorOrderSummary, t: (en: string, hi: string) => string) {
  const n = o.guests;
  return isBainaOrder(o.occasion)
    ? t(`${n} ${n === 1 ? "box" : "boxes"}`, `${n} बॉक्स`)
    : t(`${n} ${n === 1 ? "Guest" : "Guests"}`, `${n} मेहमान`);
}

/* ── Icons (handover SVG paths, Material) ─────────────────────────────────── */
const ICONS = {
  dashboard: "M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z",
  services:
    "M8.1 13.34l2.83-2.83L3.91 3.5c-1.56 1.56-1.56 4.09 0 5.66l4.19 4.18zm6.78-1.81c1.53.71 3.68.21 5.27-1.38 1.91-1.91 2.28-4.65.81-6.12-1.46-1.46-4.2-1.1-6.12.81-1.59 1.59-2.09 3.74-1.38 5.27L3.7 19.87l1.41 1.41L12 14.41l6.88 6.88 1.41-1.41L13.41 13l1.47-1.47z",
  orders:
    "M19 3h-1V1h-2v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11zM7 10h5v5H7z",
  calendar:
    "M9 11H7v2h2v-2zm4 0h-2v2h2v-2zm4 0h-2v2h2v-2zm2-7h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V9h14v11z",
  wallet:
    "M21 18v1c0 1.1-.9 2-2 2H5c-1.11 0-2-.9-2-2V5c0-1.1.89-2 2-2h14c1.1 0 2 .9 2 2v1h-9c-1.11 0-2 .9-2 2v8c0 1.1.89 2 2 2h9zm-9-2h10V8H12v8zm4-2.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z",
  star: "M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z",
  shield: "M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 10.99h7c-.53 4.12-3.28 7.79-7 8.94V12H5V6.3l7-3.11v8.8z",
  help: "M12 2C6.48 2 2 6.48 2 12c0 1.82.49 3.53 1.34 5L2 22l5.25-1.38c1.45.79 3.08 1.25 4.75 1.25 5.52 0 10-4.48 10-10S17.52 2 12 2zm1 14h-2v-2h2v2zm0-4h-2V7h2v5z",
  edit: "M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z",
  bell: "M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z",
  alert: "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z",
  clock:
    "M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z",
  event: "M19 3h-1V1h-2v2H8V1H6v2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11z",
  pin: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z",
  people:
    "M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z",
  note: "M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-7 12h-2v-2h2v2zm0-4h-2V6h2v4z",
  print:
    "M19 8H5c-1.66 0-3 1.34-3 3v6h4v4h12v-4h4v-6c0-1.66-1.34-3-3-3zm-3 11H8v-5h8v5zm3-7c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm-1-9H6v4h12V3z",
  check: "M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z",
  logout: "M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z",
  more: "M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z",
  scale:
    "M12 3c-.55 0-1 .45-1 1v1H5.5L3 11c0 1.66 1.34 3 3 3s3-1.34 3-3L6.97 7H11v12H7v2h10v-2h-4V7h4.03L15 11c0 1.66 1.34 3 3 3s3-1.34 3-3l-2.5-6H13V4c0-.55-.45-1-1-1zM6 8.6 7.6 11H4.4L6 8.6zm12 0 1.6 2.4h-3.2L18 8.6z",
} as const;
type IconName = keyof typeof ICONS;
function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden className={cn("shrink-0", className)}>
      <path d={ICONS[name]} />
    </svg>
  );
}

/** "Coming Soon" nav entries (desktop sidebar + mobile More sheet). Finances
 *  and Reviews are hidden for launch — flip the flags in
 *  src/lib/vendorDashboardFlags.ts to bring one back (see
 *  docs/HIDDEN_SURFACES_BACKLOG.md). */
const SOON: { label: string; labelHi: string; icon: IconName; toast: string; toastHi: string }[] = [
  ...(SHOW_FINANCES_TAB ? [{ label: "Finances", labelHi: "वित्त", icon: "wallet" as IconName, toast: "Partner finances & payouts — Coming Soon", toastHi: "पार्टनर वित्त और भुगतान — जल्द आ रहा है" }] : []),
  ...(SHOW_REVIEWS_TAB ? [{ label: "Reviews", labelHi: "समीक्षाएं", icon: "star" as IconName, toast: "Customer reviews & ratings — Coming Soon", toastHi: "ग्राहक समीक्षाएं और रेटिंग — जल्द आ रहा है" }] : []),
];
/** Business profile + statutory KYC live in the onboarding wizard (steps 1–2),
 *  which reopens pre-filled for a registered vendor. */
const PROFILE_HREF = "/vendor/register";
const TIER_LABEL: Record<string, string> = { Silver: "Silver / Bhoj City", Gold: "Gold / Bhoj Signature", Platinum: "Platinum / Bhoj Royale" };
const BREADCRUMB: Record<Tab, [string, string]> = {
  dashboard: ["Dashboard Home", "डैशबोर्ड होम"],
  services: ["My Services", "मेरी सेवाएं"],
  orders: ["Orders", "ऑर्डर"],
  calendar: ["Calendar", "कैलेंडर"],
};

/* Shared surface styles (handover: .metric-card / .health-card / .feed-panel). */
const CARD = "rounded-card border border-cream/30 bg-white shadow-card";
const PILL = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold";

export default function VendorDashboard() {
  const { t } = useLang();
  const [vendor, setVendor] = useState<LiveVendorRecord | null>(null);
  /** The registration application's offerings, used to resolve the opted
   *  services until a live catalog record exists (GET /api/vendor/menu prefill). */
  const [prefill, setPrefill] = useState<VendorServicesInput | null>(null);
  const [fallbackName, setFallbackName] = useState("");
  const [gallery, setGallery] = useState<{ id: string }[]>([]);
  const [orders, setOrders] = useState<OrdersPayload>({ pending: [], confirmed: [], completed: [], cancelled: [], pendingPayout: 0 });
  const [loading, setLoading] = useState(true);
  /** True when the last /api/vendor/orders fetch failed — so a failure never
   *  looks like "no orders yet". */
  const [ordersError, setOrdersError] = useState(false);
  const [tab, setTab] = useState<Tab>("dashboard");
  const [review, setReview] = useState<VendorOrderSummary | null>(null);
  const [prep, setPrep] = useState<VendorOrderSummary | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [now] = useState(() => Date.now());
  /** The vendor's own KYC application (undefined while loading, null if none). */
  const [application, setApplication] = useState<VendorApplicationView | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    fetch("/api/vendor/application")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active) setApplication(d?.application ?? null);
      })
      .catch(() => {
        if (active) setApplication(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }, []);

  // Each fetch takes a ticket; only the newest one may write state, so a slow
  // earlier load (e.g. the initial one on a cold Neon) can never land after an
  // accept/decline and put the answered request back on screen.
  const ordersSeq = useRef(0);
  const loadOrders = useCallback(async () => {
    const seq = ++ordersSeq.current;
    const r = await fetch("/api/vendor/orders", { cache: "no-store" }).catch(() => null);
    const d = r?.ok ? await r.json().catch(() => null) : null;
    if (seq !== ordersSeq.current) return;
    if (!d) {
      setOrdersError(true);
      return;
    }
    setOrders({
      pending: d.pending ?? [],
      confirmed: d.confirmed ?? [],
      completed: d.completed ?? [],
      cancelled: d.cancelled ?? [],
      pendingPayout: Number(d.pendingPayout) || 0,
      ...(Number.isFinite(d.commissionPercent) ? { commissionPercent: Number(d.commissionPercent) } : {}),
    });
    setOrdersError(false);
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      const r = await fetch("/api/vendor/menu").catch(() => null);
      if (r?.ok && live) {
        const d = await r.json();
        if (d.vendor) setVendor(d.vendor);
        else {
          setFallbackName(d.prefill?.business ?? "");
          setPrefill(d.prefill ?? null);
        }
        setGallery(d.gallery ?? []);
      }
      await loadOrders();
      if (live) setLoading(false);
    })();
    return () => {
      live = false;
    };
  }, [loadOrders]);

  const act = async (o: VendorOrderSummary, action: "accept" | "decline", reason?: string): Promise<boolean> => {
    const r = await fetch(`/api/vendor/orders/${encodeURIComponent(o.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...(reason ? { reason } : {}) }),
    }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    flash(
      r?.ok
        ? action === "accept"
          ? t("Booking accepted & capacity confirmed.", "बुकिंग स्वीकार हो गई और क्षमता पक्की हो गई।")
          : t("Booking declined — the customer has been told and the Bhojpatra team will follow up.", "बुकिंग मना कर दी गई — ग्राहक को बता दिया गया है और Bhojpatra टीम आगे संपर्क करेगी।")
        : d?.error || t("Could not update booking.", "बुकिंग अपडेट नहीं हो सकी।"),
    );
    if (r?.ok) {
      setReview(null);
      setDeclining(null);
      // Move the order into its new bucket right away from the PATCH response
      // (accepted → Confirmed list, declined → out of the pipeline), and
      // invalidate any load still in flight — the refetch below only confirms.
      ordersSeq.current++;
      const updated: VendorOrderSummary =
        d?.order && typeof d.order === "object"
          ? (d.order as VendorOrderSummary)
          : action === "accept"
            ? { ...o, vendorAcknowledged: true, acknowledgedAt: new Date().toISOString() }
            : { ...o, vendorDeclined: true, declinedAt: new Date().toISOString(), ...(reason ? { vendorNotes: reason } : {}) };
      setOrders((prev) => applyVendorOrderUpdate(prev, updated));
    }
    await loadOrders();
    return Boolean(r?.ok);
  };
  // Decline is never one tap: it opens a confirm sheet asking for the reason
  // the customer will be told.
  const [declining, setDeclining] = useState<VendorOrderSummary | null>(null);

  const name = vendor?.business || fallbackName || t("Your Business", "आपका बिज़नेस");
  // What the vendor opted into at onboarding drives every service-specific
  // surface below; the rest is hidden (see src/lib/vendorServices.ts).
  const opted = useMemo(() => optedServices(vendor ?? prefill), [vendor, prefill]);
  // Feast bands (Silver / Gold / Platinum) only exist for a Feast vendor.
  // Every band the vendor is approved for (not just the highest) — a
  // Silver+Gold caterer taking a Silver order must not read as "Gold".
  const tier = opted.ids.includes("feast") && vendor?.tiers?.length ? sortTiers(vendor.tiers).join(" · ") : undefined;
  const diet = vendor?.dietaryOffering ? t(DIET_NAMES[vendor.dietaryOffering], DIET_NAMES_HI[vendor.dietaryOffering]) : undefined;
  // Live = approved, or a live vendor's edit pending review while their last
  // approved listing stays up (same rule as `publishedView` on the server).
  const live =
    vendor?.moderation === "Approved" ||
    (vendor?.moderation === "Pending" && Boolean(vendor?.approvedSnapshot) && Boolean(vendor?.verified));
  const status = vendorStatus(vendor, live, application);
  const services = useMemo(() => buildServices(vendor, opted), [vendor, opted]);
  const initials = (vendor?.business || fallbackName || "Your Business").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  // Upcoming = confirmed events from today onward, soonest first.
  const today = new Date(now).setHours(0, 0, 0, 0);
  const upcoming = orders.confirmed
    .filter((o) => (eventDate(o)?.getTime() ?? today) >= today)
    .sort((a, b) => (eventDate(a)?.getTime() ?? 0) - (eventDate(b)?.getTime() ?? 0));
  const next = upcoming[0];
  const days = next && eventDate(next) ? Math.max(0, Math.ceil((eventDate(next)!.getTime() - now) / 86400000)) : null;
  const pending = orders.pending[0];

  const go = (t: Tab) => {
    setTab(t);
    setMoreOpen(false);
    window.scrollTo({ top: 0 });
  };
  // Menus & services are edited in the in-page builder on My Services (when
  // SHOW_MENU_BUILDER is on). Otherwise just open the services summary.
  const editServices = () => {
    go("services");
    if (!SHOW_MENU_BUILDER) return;
    setTimeout(() => document.getElementById(BUILDER_ID)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
  const signOut = async () => {
    await logout();
    window.location.href = "/";
  };
  const openNotifications = () => (pending ? setReview(pending) : flash(t("No new booking notifications.", "कोई नई बुकिंग सूचना नहीं।")));

  // The Calendar shows every vendor's booked dates; its day-off and notice
  // controls (which only govern Single Stall orders) are there for a vendor
  // who opted into Single Stall.
  const nav: { id: Tab; label: string; icon: IconName; count?: number; soft?: boolean }[] = [
    { id: "dashboard", label: t("Dashboard", "डैशबोर्ड"), icon: "dashboard" },
    { id: "services", label: t("My Services", "मेरी सेवाएं"), icon: "services", count: services.length, soft: true },
    { id: "orders", label: t("Orders", "ऑर्डर"), icon: "orders", count: orders.pending.length },
    { id: "calendar" as Tab, label: t("Calendar", "कैलेंडर"), icon: "calendar" as IconName },
  ];
  // A tab the vendor can't see is never rendered, however `tab` got set (a
  // stale selection, a future ?tab= link): fall back to the first visible one.
  const activeTab: Tab = nav.some((n) => n.id === tab) ? tab : nav[0].id;

  const ctx: HomeCtx = {
    vendor,
    opted,
    tier,
    diet,
    live,
    orders,
    upcoming,
    next,
    days,
    pending,
    services,
    galleryCount: gallery.length,
    application,
    status,
    onReview: setReview,
    onDecline: (o) => setDeclining(o),
    onPrep: setPrep,
    go,
    flash,
  };

  return (
    <div className="flex min-h-dvh w-full bg-cream/10 text-ink">
      {/* ── Sidebar (desktop) ── */}
      <aside className="sticky top-0 hidden h-dvh w-[260px] shrink-0 flex-col border-r border-cream/20 bg-maroon text-cream lg:flex">
        <div className="border-b border-cream/15 px-[18px] py-[22px]">
          <Link href="/" aria-label="Bhojpatra home" className="block">
            <CreamLogo className="h-9 w-[142px]" />
          </Link>
          <span className="mt-1.5 inline-block rounded bg-ink/30 px-[7px] py-0.5 text-[9.5px] font-bold uppercase tracking-[1.5px] text-white">
            {t("Vendor Portal", "वेंडर पोर्टल")}
          </span>
          <div className="mt-3.5 rounded-lg border border-cream/20 bg-ink/20 px-3 py-2.5">
            <div className="truncate text-sm font-bold text-white">{name}</div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-cream">
              <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-cream shadow-[0_0_0_2px_rgba(240,208,158,0.4)]" />
              {live ? t("Active Partner", "सक्रिय पार्टनर") : t(status.label, status.labelHi)}
            </div>
            {(diet || tier) && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {diet && <span className="rounded-[3px] bg-white/20 px-1.5 py-px text-[9.5px] font-bold text-white">{diet}</span>}
                {tier && (
                  <span className="rounded-[3px] bg-cream px-1.5 py-px text-[9px] font-extrabold uppercase tracking-[0.5px] text-maroon">
                    {t(`${tier} ${tier.includes("·") ? "Tiers" : "Tier"}`, `${tier} टियर`)}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4" aria-label="Vendor portal">
          {nav.map((n) => {
            const active = activeTab === n.id;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => go(n.id)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-control px-3 py-[9px] text-left text-[13.5px] transition-colors",
                  active ? "bg-cream font-bold text-maroon shadow-card" : "font-semibold text-cream/90 hover:bg-white/10 hover:text-white",
                )}
              >
                <Icon name={n.icon} />
                <span className="flex-1">{n.label}</span>
                {n.count !== undefined && (n.soft || n.count > 0) && (
                  <span
                    className={cn(
                      "rounded-full px-[7px] py-px text-[11px] font-extrabold",
                      active ? "bg-maroon text-cream" : n.soft ? "bg-cream text-maroon" : "bg-white text-maroon",
                    )}
                  >
                    {n.count}
                  </span>
                )}
              </button>
            );
          })}
          {SOON.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => flash(t(s.toast, s.toastHi))}
              className="flex items-center gap-3 rounded-control px-3 py-[9px] text-left text-[13.5px] font-semibold text-cream/90 hover:bg-white/10 hover:text-white"
            >
              <Icon name={s.icon} />
              <span className="flex-1">{t(s.label, s.labelHi)}</span>
              <span className="rounded-[3px] bg-ink/25 px-[5px] py-0.5 text-[9px] font-bold uppercase tracking-[0.5px] text-cream/80">{t("Soon", "जल्द")}</span>
            </button>
          ))}
          <Link
            href={PROFILE_HREF}
            className="flex items-center gap-3 rounded-control px-3 py-[9px] text-left text-[13.5px] font-semibold text-cream/90 hover:bg-white/10 hover:text-white"
          >
            <Icon name="shield" />
            <span className="flex-1">{t("Profile & KYC", "प्रोफ़ाइल और KYC")}</span>
          </Link>
        </nav>

        <div className="flex flex-col gap-1.5 border-t border-cream/15 px-3 py-3.5">
          <a href="/contact" className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-xs font-semibold text-cream hover:bg-white/10 hover:text-white">
            <Icon name="help" size={16} />
            {t("Partner Helpdesk", "पार्टनर हेल्पडेस्क")}
          </a>
          {SHOW_EDIT_MENU_SERVICES_LINK && (
            <button type="button" onClick={editServices} className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-xs font-semibold text-cream hover:bg-white/10 hover:text-white">
              <Icon name="edit" size={16} />
              {t("Edit Menu & Services", "मेन्यू और सेवाएं बदलें")}
            </button>
          )}
          {SHOW_EDIT_BUSINESS_PROFILE_LINK && (
            <Link href={PROFILE_HREF} className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-xs font-semibold text-cream hover:bg-white/10 hover:text-white">
              <Icon name="note" size={16} />
              {t("Edit Business Profile", "बिज़नेस प्रोफ़ाइल बदलें")}
            </Link>
          )}
          <button type="button" onClick={signOut} className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-xs font-semibold text-cream hover:bg-white/10 hover:text-white">
            <Icon name="logout" size={16} />
            {t("Sign out", "साइन आउट")}
          </button>
        </div>
      </aside>

      {/* ── Canvas ── */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Desktop topbar */}
        <header className="sticky top-0 z-20 hidden h-[60px] items-center justify-between border-b border-cream/30 bg-white/95 px-6 backdrop-blur-md lg:flex">
          <div className="flex items-center gap-2 text-[13.5px]">
            <span className="text-ink/60">{t("Vendor Portal", "वेंडर पोर्टल")}</span>
            <span className="text-cream">/</span>
            <span className="font-bold">{t(...BREADCRUMB[activeTab])}</span>
          </div>
          <div className="flex items-center gap-3">
            <LanguageToggle />
            <BellButton dot={orders.pending.length > 0} onClick={openNotifications} />
            <a
              href="/account/profile"
              title={t("Account", "खाता")}
              className="flex items-center gap-2 rounded-full border border-cream/30 bg-white py-[3px] pl-[5px] pr-3"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-maroon text-[11px] font-bold text-cream">{initials}</span>
              <span className="text-[12.5px] font-semibold">{name}</span>
            </a>
          </div>
        </header>

        {/* Mobile AppBar */}
        <header className="sticky top-0 z-20 flex h-[52px] items-center justify-between border-b border-cream/30 bg-white px-3.5 lg:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/bhojpatra-logo.png" alt="Bhojpatra" className="h-6 w-auto shrink-0" />
            <span className="truncate border-l border-cream/60 pl-2.5 text-[13px] font-bold">{name}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <LanguageToggle />
            <BellButton dot={orders.pending.length > 0} onClick={openNotifications} bare />
          </div>
        </header>

        {toast && (
          <div role="status" className="fixed left-1/2 top-4 z-[60] w-[min(92vw,420px)] -translate-x-1/2 rounded-control bg-ink px-4 py-3 text-center text-[13px] font-semibold text-white shadow-pop">
            {toast}
          </div>
        )}

        <main className="flex-1 p-3 pb-[84px] lg:p-6">
          {application && application.stage !== "verified" && (application.kycMissing?.length ?? 0) > 0 && (
            <div
              role="status"
              data-testid="finish-setup-banner"
              className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-maroon bg-white px-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-maroon">
                  {t("Finish setup to get approved", "मंज़ूरी के लिए सेटअप पूरा करें")}
                </p>
                <p className="text-xs text-ink">
                  {t(
                    `Add your KYC and payout details. Still needed: ${application.kycMissing!.join(", ")}.`,
                    `अपनी KYC और भुगतान जानकारी जोड़ें। अभी चाहिए: ${application.kycMissing!.join(", ")}।`,
                  )}
                </p>
              </div>
              <a
                href="/vendor/register?setup=kyc"
                className="rounded-full bg-maroon px-4 py-2 text-sm font-semibold text-white"
              >
                {t("Finish setup →", "सेटअप पूरा करें →")}
              </a>
            </div>
          )}
          {loading ? (
            <div className="flex min-h-[40vh] items-center justify-center">
              <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-maroon border-t-transparent" />
            </div>
          ) : activeTab === "dashboard" ? (
            <>
              <div className="hidden lg:block">
                <DesktopHome {...ctx} />
              </div>
              <div className="lg:hidden">
                <MobileHome {...ctx} />
              </div>
            </>
          ) : activeTab === "services" ? (
            <ServicesHub services={services} opted={opted} onEdit={editServices} />
          ) : activeTab === "calendar" ? (
            <AvailabilityTab
              orders={[...orders.pending, ...orders.confirmed]}
              flash={flash}
              stallControls={opted.ids.includes("stall")}
            />
          ) : (
            <OrdersPipeline
              orders={orders}
              upcoming={upcoming}
              error={ordersError}
              onRetry={() => void loadOrders()}
              // Single Stall vendors manage their days on the Calendar; other
              // live vendors are sent to My Services to improve the listing.
              nextAction={!live ? "services" : opted.ids.includes("stall") ? "calendar" : "improve"}
              go={go}
              onReview={setReview}
              onDecline={(o) => setDeclining(o)}
              onPrep={setPrep}
            />
          )}
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex h-[58px] items-stretch border-t border-cream/30 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Vendor portal">
        {nav.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => go(n.id)}
            aria-current={activeTab === n.id ? "page" : undefined}
            className={cn("relative flex flex-1 flex-col items-center justify-center gap-[3px] text-[10px] font-bold", activeTab === n.id ? "text-maroon" : "text-ink/60")}
          >
            <span className="relative">
              <Icon name={n.icon} size={20} />
              {n.id === "orders" && orders.pending.length > 0 && (
                <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-maroon px-1 text-[9px] font-extrabold text-white">
                  {orders.pending.length}
                </span>
              )}
            </span>
            {n.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={cn("flex flex-1 flex-col items-center justify-center gap-[3px] text-[10px] font-bold", moreOpen ? "text-maroon" : "text-ink/60")}
        >
          <Icon name="more" size={20} />
          {t("More", "और")}
        </button>
      </nav>

      <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} onSoon={(m) => (setMoreOpen(false), flash(m))} onEdit={editServices} onSignOut={signOut} />
      <BookingReviewModal order={review} onClose={() => setReview(null)} onAccept={(o) => void act(o, "accept")} onDecline={(o) => setDeclining(o)} />
      <DeclineOrderSheet order={declining} onClose={() => setDeclining(null)} onConfirm={(o, reason) => act(o, "decline", reason)} />
      <PrepSheetModal order={prep} onClose={() => setPrep(null)} />
    </div>
  );
}

function BellButton({ dot, onClick, bare }: { dot: boolean; onClick: () => void; bare?: boolean }) {
  const { t } = useLang();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={dot ? t("New booking notification", "नई बुकिंग की सूचना") : t("Notifications", "सूचनाएं")}
      className={cn(
        "relative flex items-center justify-center text-ink",
        bare ? "h-10 w-10" : "h-[38px] w-[38px] rounded-control border border-cream/30 bg-white hover:bg-cream/15",
      )}
    >
      <Icon name="bell" />
      {dot && <span className={cn("absolute h-2 w-2 rounded-full bg-maroon shadow-[0_0_0_2px_#ffffff]", bare ? "right-2 top-2" : "right-[7px] top-[7px]")} />}
    </button>
  );
}

function MoreSheet({
  open,
  onClose,
  onSoon,
  onEdit,
  onSignOut,
}: {
  open: boolean;
  onClose: () => void;
  onSoon: (msg: string) => void;
  onEdit: () => void;
  onSignOut: () => void;
}) {
  const { t, lang, setLang } = useLang();
  if (!open) return null;
  const row = "flex min-h-[48px] w-full items-center gap-3 border-b border-cream/30 px-1 text-left text-sm font-semibold text-ink";
  return (
    <Sheet open onClose={onClose} eyebrow={t("Vendor Portal", "वेंडर पोर्टल")} title={t("More", "और")}>
      {/* Language: a segmented switch (a dropdown would be clipped by the sheet's scroll area). */}
      <div className={cn(row, "justify-between")}>
        <span>{t("Language", "भाषा")}</span>
        <span role="group" aria-label={t("Language", "भाषा")} className="flex overflow-hidden rounded-full border border-maroon/40">
          {(
            [
              ["en", "English"],
              ["hi", "हिंदी"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              lang={id}
              aria-pressed={lang === id}
              onClick={() => setLang(id)}
              className={cn("min-h-[40px] px-4 text-[13px] font-bold", lang === id ? "bg-maroon text-cream" : "bg-white text-maroon")}
            >
              {label}
            </button>
          ))}
        </span>
      </div>
      {SOON.map((s) => (
        <button key={s.label} type="button" onClick={() => onSoon(t(s.toast, s.toastHi))} className={row}>
          <Icon name={s.icon} className="text-maroon" />
          <span className="flex-1">{t(s.label, s.labelHi)}</span>
          <span className="rounded-[3px] bg-cream/40 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.5px] text-ink/70">{t("Soon", "जल्द")}</span>
        </button>
      ))}
      <Link href={PROFILE_HREF} className={row}>
        <Icon name="shield" className="text-maroon" />
        {t("Profile & KYC", "प्रोफ़ाइल और KYC")}
      </Link>
      <a href="/contact" className={row}>
        <Icon name="help" className="text-maroon" />
        {t("Partner Helpdesk", "पार्टनर हेल्पडेस्क")}
      </a>
      {SHOW_EDIT_MENU_SERVICES_LINK && (
        <button type="button" onClick={onEdit} className={row}>
          <Icon name="edit" className="text-maroon" />
          {t("Edit Menu & Services", "मेन्यू और सेवाएं बदलें")}
        </button>
      )}
      {SHOW_EDIT_BUSINESS_PROFILE_LINK && (
        <Link href={PROFILE_HREF} className={row}>
          <Icon name="note" className="text-maroon" />
          {t("Edit Business Profile", "बिज़नेस प्रोफ़ाइल बदलें")}
        </Link>
      )}
      <button type="button" onClick={onSignOut} className={cn(row, "border-b-0 text-maroon")}>
        {t("Sign out", "साइन आउट")}
      </button>
    </Sheet>
  );
}

/* ── Services model (the 7 V2 services, in handover order) ────────────────── */
interface ServiceCard extends ServiceSummary {
  titleHi: string;
}

/** The vendor's services — ONLY the ones they opted into at onboarding, each
 *  summarised from the exact data the wizard saved (`serviceSummaries` in
 *  src/lib/vendorServices.ts — the one source for the Catalog Health panel,
 *  My Services and the sidebar count). */
function buildServices(v: LiveVendorRecord | null, opted: OptedServices): ServiceCard[] {
  return serviceSummaries(v, opted, stallCategoryName).map((s) => ({ ...s, titleHi: VENDOR_SERVICE_NAMES[s.key].hi }));
}

/* ── Dashboard Home ───────────────────────────────────────────────────────── */
/** GET /api/vendor/application's vendor-facing view. */
interface VendorApplicationView {
  stage: VendorApplicationStage;
  reviewReason?: string;
  /** KYC still to add (sign-up no longer asks for it) — approval waits. */
  kycMissing?: string[];
}

interface HomeCtx {
  vendor: LiveVendorRecord | null;
  /** Services the vendor opted into at onboarding. */
  opted: OptedServices;
  tier?: string;
  diet?: string;
  live: boolean;
  orders: OrdersPayload;
  upcoming: VendorOrderSummary[];
  next?: VendorOrderSummary;
  days: number | null;
  pending?: VendorOrderSummary;
  services: ServiceCard[];
  galleryCount: number;
  /** The vendor's KYC application (undefined while loading, null if none). */
  application?: VendorApplicationView | null;
  /** Application / listing status shown in the banner. */
  status: VendorStatus;
  onReview: (o: VendorOrderSummary) => void;
  onDecline: (o: VendorOrderSummary) => void;
  onPrep: (o: VendorOrderSummary) => void;
  go: (t: Tab) => void;
  flash: (msg: string) => void;
}

/** Whether an opted service has real content saved (what "published" means for
 *  the completeness checklist — never judged by a service the vendor skipped). */
function serviceHasContent(v: LiveVendorRecord | null, id: VendorServiceId): boolean {
  switch (id) {
    case "feast":
      return (v?.menu || []).some((s) => ["welcome", "starters", "main", "breads", "sweets"].includes(s.categoryId) && s.items.length > 0);
    case "stall":
      return Boolean(v?.stallConfig?.categories?.length);
    case "baina":
      return Boolean(v?.bainaBoxes?.length);
    // counters[] also holds Feast Extras (mocktail, hi-tea…) — split it the
    // way the wizard does so this agrees with serviceSummaries.
    case "counters":
      return splitCounters(v?.counters).live.length > 0;
    case "extras":
      return splitCounters(v?.counters).extras.some((c) => !c.hidden) || Boolean(v?.customOfferings?.length);
    case "addons":
      return Boolean(v?.cutleryTier);
    case "essentials":
      return Boolean(v?.essentialService);
  }
}

function useHomeStats({
  vendor,
  orders,
  galleryCount,
  opted,
  application,
  live,
}: Pick<HomeCtx, "vendor" | "orders" | "galleryCount" | "opted" | "application" | "live">) {
  const { t } = useLang();
  const payout = orders.pendingPayout;
  const rating = vendor?.rating || vendor?.googleRating;
  const reviews = vendor?.reviews || vendor?.googleReviews || 0;
  // Name only what the vendor opted into: the headline services if any, else
  // whichever add-on services they have.
  const headline = opted.ids.filter((id) => id === "feast" || id === "stall" || id === "baina");
  const named = (headline.length ? headline : opted.ids).map((id) => VENDOR_SERVICE_NAMES[id]);
  // "Published" means customers can see it: content saved AND the listing
  // approved (live) — a listing still waiting for review says so instead.
  const hasContent = opted.ids.some((id) => serviceHasContent(vendor, id));
  const serviceNames = {
    en: named.map((n) => n.en).join(" & "),
    hi: named.map((n) => n.hi).join(" और "),
  };
  const packagesLabel = !named.length
    ? t("Choose your services & publish them", "अपनी सेवाएं चुनें और प्रकाशित करें")
    : hasContent && live
      ? t(`${serviceNames.en} published`, `${serviceNames.hi} प्रकाशित`)
      : hasContent
        ? t(`${serviceNames.en} saved · goes live after approval`, `${serviceNames.hi} सेव · स्वीकृति के बाद लाइव`)
        : t(`Add your ${serviceNames.en} menu`, `अपना ${serviceNames.hi} मेन्यू जोड़ें`);
  // KYC ticks once submitted (the application exists); the label tells
  // "under review" from "verified".
  const kycSubmitted = Boolean(
    application && application.stage !== "not-submitted" && !application.kycMissing?.length,
  );
  const kycLabel =
    application?.stage === "verified" || vendor?.verified
      ? t("GST & FSSAI documents verified", "GST और FSSAI दस्तावेज़ सत्यापित")
      : application?.stage === "changes-requested"
        ? t("GST & FSSAI submitted · changes requested", "GST और FSSAI जमा · बदलाव मांगे गए")
        : kycSubmitted
          ? t("GST & FSSAI submitted · under review", "GST और FSSAI जमा · समीक्षा में")
          : application?.kycMissing?.length
            ? t("Finish setup: add KYC & payout details", "सेटअप पूरा करें: KYC और भुगतान जानकारी")
            : t("Submit GST & FSSAI documents", "GST और FSSAI दस्तावेज़ जमा करें");
  const checklist: { done: boolean; label: string; weight: number }[] = [
    { done: Boolean(vendor?.about && vendor?.business), label: t("Business bio & contact phone verified", "बिज़नेस परिचय और फ़ोन नंबर सत्यापित"), weight: 30 },
    { done: kycSubmitted || Boolean(vendor?.verified), label: kycLabel, weight: 25 },
    { done: hasContent && live, label: packagesLabel, weight: 25 },
    { done: galleryCount >= 3, label: t("Upload 3 kitchen gallery photos (+20%)", "किचन की 3 फ़ोटो अपलोड करें (+20%)"), weight: 20 },
  ];
  const completeness = checklist.reduce((n, c) => n + (c.done ? c.weight : 0), 0);
  return { payout, rating, reviews, checklist, completeness };
}

/** Event date / time sub-line: "Dinner Service · 7:30 PM Buffet". */
function servingLine(o: VendorOrderSummary) {
  return [o.mealTime && `${o.mealTime} Service`, o.eventTime && `${time12(o.eventTime)} Buffet`].filter(Boolean).join(" · ");
}

/** Dishes the customer picked (invoice menu), each tagged veg / non-veg from the vendor's own menu. */
function menuSpread(o: VendorOrderSummary, vendor: LiveVendorRecord | null) {
  const diets = new Map<string, string>();
  for (const s of vendor?.menu || []) for (const it of s.items) diets.set(String(it.name).toLowerCase(), it.diet);
  for (const list of Object.values(vendor?.stallConfig?.menus || {})) for (const it of list) diets.set(String(it.name).toLowerCase(), it.diet);
  const dishes = (o.invoice?.menu || [])
    .flatMap((g) => g.items.split(/[,·]/))
    .map((d) => d.trim())
    .filter(Boolean)
    .map((d) => ({ name: d, diet: diets.get(d.toLowerCase()) }));
  const counters = (o.invoice?.lines || []).map((l) => l.label).filter((l) => /counter/i.test(l));
  return { dishes, counters };
}

/** Banner status. `label` (English) is also what the code compares against;
 *  `labelHi` / `noteHi` are display-only. */
interface VendorStatus {
  label: string;
  note: string;
  labelHi: string;
  noteHi: string;
}

/** The vendor's real onboarding outcome (not a perpetual "under review"). */
function vendorStatus(vendor: LiveVendorRecord | null, live: boolean, app: VendorApplicationView | null | undefined): VendorStatus {
  const city = vendor?.city || "your city";
  const cityHi = vendor?.city || "आपके शहर";
  const reason = app?.reviewReason ? ` Reviewer note: “${app.reviewReason}”` : "";
  const reasonHi = app?.reviewReason ? ` समीक्षक की टिप्पणी: “${app.reviewReason}”` : "";
  if (live) {
    return vendor?.moderation === "Pending"
      ? {
          label: "Live · Edits in Review",
          note: `Your approved listing stays live in ${city} while your latest changes are reviewed.`,
          labelHi: "लाइव · बदलाव समीक्षा में",
          noteHi: `आपके नए बदलावों की समीक्षा होने तक आपकी स्वीकृत लिस्टिंग ${cityHi} में लाइव रहेगी।`,
        }
      : {
          label: "Live on Marketplace",
          note: `Your kitchen profile is active and discoverable for bookings in ${city}.`,
          labelHi: "मार्केटप्लेस पर लाइव",
          noteHi: `आपकी किचन प्रोफ़ाइल सक्रिय है और ${cityHi} में बुकिंग के लिए दिख रही है।`,
        };
  }
  if (vendor?.moderation === "Hidden") {
    return {
      label: "Hidden by Admin",
      note: "Your listing has been taken down. Please contact the Bhojpatra team.",
      labelHi: "एडमिन ने छिपाया",
      noteHi: "आपकी लिस्टिंग हटा दी गई है। कृपया Bhojpatra टीम से संपर्क करें।",
    };
  }
  switch (app?.stage) {
    case "changes-requested":
      return {
        label: "Changes Requested",
        note: `Our team needs a few updates before you can go live.${reason} Edit your registration and resubmit.`,
        labelHi: "बदलाव मांगे गए",
        noteHi: `लाइव होने से पहले हमारी टीम को कुछ बदलाव चाहिए।${reasonHi} अपना रजिस्ट्रेशन बदलें और फिर से जमा करें।`,
      };
    case "rejected":
      return {
        label: "Application Not Approved",
        note: `Your application was not approved.${reason}`,
        labelHi: "आवेदन स्वीकृत नहीं हुआ",
        noteHi: `आपका आवेदन स्वीकृत नहीं हुआ।${reasonHi}`,
      };
    case "verified":
      return {
        label: "Verified · Menu in Review",
        note: "Your KYC is verified. Your menu goes live once it's approved.",
        labelHi: "सत्यापित · मेन्यू समीक्षा में",
        noteHi: "आपका KYC सत्यापित है। मेन्यू स्वीकृत होते ही आप लाइव हो जाएंगे।",
      };
    case "pending":
      return {
        label: "Pending Review",
        note: "Your application is under review (12–24h). You'll go live once KYC and menus are verified.",
        labelHi: "समीक्षा बाकी",
        noteHi: "आपके आवेदन की समीक्षा चल रही है (12–24 घंटे)। KYC और मेन्यू सत्यापित होते ही आप लाइव हो जाएंगे।",
      };
    default:
      return {
        label: "Registration Incomplete",
        note: "Finish and submit your registration to be reviewed and listed on Bhojpatra.",
        labelHi: "रजिस्ट्रेशन अधूरा",
        noteHi: "Bhojpatra पर समीक्षा और लिस्टिंग के लिए अपना रजिस्ट्रेशन पूरा करके जमा करें।",
      };
  }
}

/** Stalls & dishes the Bhojpatra team disapproved — kept off the marketplace
 *  while the rest of the listing stays live. Names come from the vendor's own
 *  menu (the stored dish key is lowercased). */
function DisapprovedNotice({ vendor, opted }: { vendor: LiveVendorRecord | null; opted: OptedServices }) {
  const { t } = useLang();
  const review = vendor?.contentReview;
  if (!vendor || !review) return null;
  // Only what the vendor actually sells: stalls & stall dishes need Single
  // Stall; the plated course dishes are shared by Feast and Single Stall, and
  // live-station dishes by Live Counters.
  const hasStall = opted.ids.includes("stall");
  const hasDishes = hasStall || opted.ids.includes("feast") || opted.ids.includes("counters");
  const stalls = hasStall ? Object.entries(review.stalls ?? {}).map(([id, m]) => ({ name: stallCategoryName(id), reason: m.reason })) : [];
  const named = new Map<string, string>();
  if (hasDishes) for (const s of vendor.menu) for (const it of s.items) named.set(dishReviewKey(s.categoryId, it.name), it.name);
  if (hasStall) {
    for (const [stall, list] of Object.entries(vendor.stallConfig?.menus ?? {})) {
      for (const it of list) named.set(dishReviewKey(stallMenuId(stall), it.name), it.name);
    }
  }
  const dishes = Object.entries(review.dishes ?? {}).flatMap(([key, m]) => {
    const name = named.get(key);
    return name ? [{ name, reason: m.reason }] : [];
  });
  const rows = [...stalls.map((x) => ({ ...x, kind: t("Stall", "स्टॉल") })), ...dishes.map((x) => ({ ...x, kind: t("Dish", "डिश") }))];
  if (!rows.length) return null;
  return (
    <div className="mt-2.5 rounded-lg border border-maroon/40 bg-white px-3 py-2.5">
      <p className="text-[12.5px] font-bold text-maroon">
        {t("Not approved by Bhojpatra", "Bhojpatra ने स्वीकृत नहीं किया")} ({rows.length})
      </p>
      <p className="text-[11.5px] text-ink/65">
        {t(
          "Hidden from customers. Update them in My Services and our team will review again.",
          "ये ग्राहकों से छिपे हैं। इन्हें मेरी सेवाएं में बदलें, हमारी टीम फिर से समीक्षा करेगी।",
        )}
      </p>
      <ul className="mt-1.5 space-y-1">
        {rows.map((r) => (
          <li key={`${r.kind}:${r.name}`} className="text-[12px] text-ink">
            <span className="font-semibold">{r.kind}: {r.name}</span>
            {r.reason && <span className="text-ink/65"> — {r.reason}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function StatusPills({ label, tier, diet }: { label: string; tier?: string; diet?: string }) {
  // `label` arrives already translated.
  return (
    <>
      <span className={cn(PILL, "border border-maroon bg-white text-maroon")}>
        <span className="h-[7px] w-[7px] rounded-full bg-maroon" />
        {label}
      </span>
      {tier && <span className={cn(PILL, "bg-maroon text-cream")}>{TIER_LABEL[tier] ?? tier}</span>}
      {diet && (
        <span className={cn(PILL, "border border-cream bg-cream/20 text-ink")}>
          <Icon name="scale" size={13} />
          {diet}
        </span>
      )}
    </>
  );
}

function DesktopHome(ctx: HomeCtx) {
  const { vendor, tier, diet, live, orders, upcoming, next, days, pending, services, onReview, onDecline, onPrep, go } = ctx;
  const { payout, rating, reviews, checklist, completeness } = useHomeStats(ctx);
  const { t } = useLang();
  const events = (n: number) => t(`${n} Event${n === 1 ? "" : "s"}`, `${n} इवेंट`);
  const metrics: [string, IconName, string, string][] = [
    [
      t("Upcoming Bookings", "आने वाली बुकिंग"),
      "event",
      events(upcoming.length),
      upcoming[0] ? t(`Next: ${fmtDate(upcoming[0])}`, `अगला: ${fmtDate(upcoming[0])}`) : t("No events scheduled", "कोई इवेंट तय नहीं"),
    ],
    [t("Completed Events", "पूरे हुए इवेंट"), "check", events(orders.completed.length), t("Lifetime events", "अब तक के इवेंट")],
    ...(SHOW_REVIEWS_TAB
      ? [
          [
            t("Average Rating", "औसत रेटिंग"),
            "star",
            rating ? `★ ${rating}` : "★ —",
            reviews ? t(`Based on ${reviews} reviews`, `${reviews} समीक्षाओं के आधार पर`) : t("No reviews yet", "अभी कोई समीक्षा नहीं"),
          ] as [string, IconName, string, string],
        ]
      : []),
    ...(SHOW_FINANCES_TAB
      ? [[t("Pending Payout", "बाकी भुगतान"), "wallet", inr(payout), orders.commissionPercent != null
            ? t(`Completed events, after ${Number(orders.commissionPercent.toFixed(2))}% Bhojpatra commission`, `पूरे हुए इवेंट, ${Number(orders.commissionPercent.toFixed(2))}% Bhojpatra कमीशन के बाद`)
            : t("Completed events, awaiting settlement", "पूरे हुए इवेंट, भुगतान बाकी")] as [string, IconName, string, string]]
      : []),
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* 1. Operational status banner */}
      <section className={cn(CARD, "px-[18px] py-3")}>
        <div className="flex flex-wrap items-center gap-2">
          <StatusPills label={t(ctx.status.label, ctx.status.labelHi)} tier={tier} diet={diet} />
        </div>
        <p className="mt-2 text-[12.5px] text-ink/65">{t(ctx.status.note, ctx.status.noteHi)}</p>
        <CommissionNote percent={orders.commissionPercent} className="mt-1" />
        <DisapprovedNotice vendor={vendor} opted={ctx.opted} />
        {!live && ctx.status.label !== "Pending Review" && ctx.status.label !== "Hidden by Admin" && (
          <Link href="/vendor/register" className="mr-5 mt-1 inline-block text-[12.5px] font-bold text-maroon hover:underline">
            {t("Open registration →", "रजिस्ट्रेशन खोलें →")}
          </Link>
        )}
        <Link href={PROFILE_HREF} className="mt-2 inline-block text-[12.5px] font-bold text-maroon hover:underline">
          {vendor?.verified ? t("Profile & Compliance →", "प्रोफ़ाइल और अनुपालन →") : t("Complete Profile & KYC →", "प्रोफ़ाइल और KYC पूरा करें →")}
        </Link>
      </section>

      {/* 2. Action required */}
      {pending && (
        <section className={cn(CARD, "flex items-center justify-between gap-4 border-l-4 border-l-maroon px-5 py-4")}>
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-maroon/10 text-maroon">
              <Icon name="alert" size={22} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[14.5px] font-bold">
                {t(
                  `${orders.pending.length} new booking request${orders.pending.length > 1 ? "s" : ""} require${orders.pending.length > 1 ? "" : "s"} kitchen confirmation`,
                  `${orders.pending.length} नए बुकिंग अनुरोध पर किचन की पुष्टि चाहिए`,
                )}
                <span className="rounded-full bg-maroon px-[7px] py-px text-[10.5px] font-extrabold uppercase text-cream">{t("Action Needed in 24h", "24 घंटे में जवाब दें")}</span>
              </div>
              <p className="mt-0.5 text-[12.5px] text-ink/65">
                {[title(pending), fmtDate(pending), headcount(pending, t), place(pending), pkg(pending)].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <button type="button" onClick={() => onReview(pending)} className="rounded-control bg-maroon px-4 py-2 text-[13px] font-bold text-cream hover:shadow-brand">
              {t("Review Booking", "बुकिंग देखें")}
            </button>
            <button type="button" onClick={() => onDecline(pending)} className="rounded-control border border-cream/60 px-3.5 py-2 text-[13px] font-semibold hover:bg-cream/15">
              {t("Decline", "मना करें")}
            </button>
          </div>
        </section>
      )}

      {/* 3. Next upcoming event (focal point) */}
      <NextEventSpotlight next={next} days={days} vendor={vendor} onPrep={onPrep} go={go} />

      {/* 4. Metrics — the Rating (Reviews) and Pending Payout (Finances) cards
          are hidden for launch (src/lib/vendorDashboardFlags.ts). */}
      <section className={cn("grid gap-4", metrics.length === 4 ? "grid-cols-4" : metrics.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
        {metrics.map(([label, icon, value, sub]) => (
          <div key={label} className={cn(CARD, "flex flex-col gap-1 p-[18px]")}>
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-[0.5px] text-ink/55">
              <span>{label}</span>
              <Icon name={icon} size={16} />
            </div>
            <div className="mt-1 text-2xl font-extrabold">{value}</div>
            <div className="mt-0.5 text-[11.5px] text-ink/60">{sub}</div>
          </div>
        ))}
      </section>

      {/* 5. Bottom split */}
      <section className="grid grid-cols-[1.6fr_1fr] items-start gap-5">
        <div className={cn(CARD, "flex flex-col gap-4 p-5")}>
          <PanelHeader title={t("Active Booking Pipeline", "चालू बुकिंग")} action={t("View Orders & Archives →", "ऑर्डर और पुराने रिकॉर्ड देखें →")} onAction={() => go("orders")} />
          <BookingList list={upcoming.slice(0, 5)} onOpen={onPrep} />
        </div>

        <div className="flex flex-col gap-4">
          <div className={cn(CARD, "flex flex-col gap-2.5 p-[18px]")}>
            <PanelHeader
              title={t("Services & Catalog Health", "सेवाएं और कैटलॉग")}
              action={t(`Manage (${services.length}) →`, `प्रबंधित करें (${services.length}) →`)}
              onAction={() => go("services")}
            />
            {services.map((s, i) => (
              <div key={s.key} className="flex items-center justify-between gap-3 border-b border-cream/20 pb-[7px] text-[12.5px] last:border-b-0 last:pb-0">
                <span className="shrink-0">
                  {i + 1}. {t(s.title, s.titleHi)}
                </span>
                <strong className={cn("truncate text-right", !s.configured ? "font-semibold text-ink/50" : s.key === "feast" ? "text-maroon" : "text-ink")}>
                  {s.configured ? s.detail : t("Not Configured · Add +", "सेट नहीं · जोड़ें +")}
                </strong>
              </div>
            ))}
          </div>

          <div className={cn(CARD, "flex flex-col gap-2.5 p-[18px]")}>
            <div className="flex items-center justify-between">
              <h2 className="font-sans text-base font-extrabold">{t("Profile Completeness", "प्रोफ़ाइल कितनी पूरी है")}</h2>
              <strong className="text-sm text-maroon">{completeness}%</strong>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-cream/30">
              <div className="h-full rounded-full bg-maroon" style={{ width: `${completeness}%` }} />
            </div>
            <ul className="mt-1.5 flex flex-col gap-[7px] text-xs">
              {checklist.map((c) => (
                <li key={c.label} className={cn("flex items-center gap-2", !c.done && "text-ink/55")}>
                  {c.done ? <span className="font-extrabold text-maroon">✓</span> : <span>○</span>}
                  {c.label}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

function PanelHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="font-sans text-base font-extrabold">{title}</h2>
      {action && (
        <button type="button" onClick={onAction} className="shrink-0 text-[12.5px] font-bold text-maroon hover:underline">
          {action}
        </button>
      )}
    </div>
  );
}

function NextEventSpotlight({
  next,
  days,
  vendor,
  onPrep,
  go,
}: {
  next?: VendorOrderSummary;
  days: number | null;
  vendor: LiveVendorRecord | null;
  onPrep: (o: VendorOrderSummary) => void;
  go: (t: Tab) => void;
}) {
  const { t } = useLang();
  const shell = "relative flex flex-col gap-[18px] overflow-hidden rounded-hero border border-cream bg-white p-6 shadow-card";
  const bar = <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-maroon to-cream" aria-hidden />;
  const eyebrow = (
    <div className="mb-1 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[1.2px] text-maroon">
      <Icon name="star" size={12} />
      {t("Next Upcoming Event Commitment", "अगला पक्का इवेंट")}
    </div>
  );
  if (!next) {
    return (
      <section className={shell}>
        {bar}
        <div>
          {eyebrow}
          <p className="text-sm text-ink/60">{t("No confirmed events yet. New booking requests will appear here.", "अभी कोई पक्का इवेंट नहीं। नए बुकिंग अनुरोध यहाँ दिखेंगे।")}</p>
        </div>
      </section>
    );
  }
  const { dishes, counters } = menuSpread(next, vendor);
  const shown = dishes.slice(0, 5);
  const logistics: [IconName, string, string, string][] = [
    ["event", t("Event Date & Time", "इवेंट की तारीख और समय"), fmtLong(next), servingLine(next)],
    ["pin", t("Serving Venue", "परोसने की जगह"), next.venue || next.city, next.venue ? next.city : ""],
    ["people", t("Headcount & Format", "मेहमान और फ़ॉर्मेट"), t(`${headcount(next, t)} Confirmed`, `${headcount(next, t)} पक्के`), pkg(next)],
  ];
  return (
    <section className={shell}>
      {bar}
      <div className="flex items-start justify-between gap-4">
        <div>
          {eyebrow}
          <h1 className="font-sans text-[22px] font-extrabold leading-tight">{title(next)}</h1>
        </div>
        {days !== null && (
          <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-maroon/10 px-3 py-[5px] text-xs font-extrabold text-maroon">
            <Icon name="clock" size={14} />
            {days === 0 ? t("Next Event Today", "अगला इवेंट आज") : t(`Next Event in ${days} Day${days === 1 ? "" : "s"}`, `अगला इवेंट ${days} दिन में`)}
          </span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-4 rounded-card border border-cream/30 bg-cream/10 p-4">
        {logistics.map(([icon, label, value, sub]) => (
          <div key={label} className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cream/30 bg-white text-maroon">
              <Icon name={icon} />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-[0.5px] text-ink/55">{label}</div>
              <div className="mt-0.5 text-sm font-bold">{value}</div>
              {sub && <div className="mt-px text-[11.5px] text-ink/60">{sub}</div>}
            </div>
          </div>
        ))}
      </div>

      {(dishes.length > 0 || counters.length > 0) && (
        <div className="flex flex-col gap-2">
          <div className="text-xs font-bold uppercase tracking-[0.5px] text-ink/65">{t("Itemized Menu Spread Assigned to Your Kitchen:", "आपकी किचन को दिया गया मेन्यू:")}</div>
          <div className="flex flex-wrap gap-2">
            {shown.map((d) => (
              <span key={d.name} className="inline-flex items-center gap-1.5 rounded-md border border-cream/30 bg-white px-2.5 py-[5px] text-xs text-ink/80">
                {d.diet && <span className={cn("h-2 w-2 rounded-full", d.diet === "non-veg" ? "bg-maroon" : "bg-ink")} />}
                {d.name}
              </span>
            ))}
            {dishes.length > shown.length && (
              <span className="inline-flex items-center rounded-md border border-cream/30 bg-cream/30 px-2.5 py-[5px] text-xs font-bold text-ink/80">
                {t(`+${dishes.length - shown.length} More Dishes`, `+${dishes.length - shown.length} और डिश`)}
              </span>
            )}
            {counters.map((c) => (
              <span key={c} className="inline-flex items-center rounded-md border border-maroon bg-white px-2.5 py-[5px] text-xs font-bold text-maroon">
                + {c}
              </span>
            ))}
          </div>
        </div>
      )}

      {next.note && (
        <div className="flex items-start gap-2 rounded-md border-l-[3px] border-l-maroon bg-cream/20 px-3.5 py-2.5 text-[12.5px] text-ink/80">
          <Icon name="note" size={16} className="mt-px" />
          <div>
            <strong>{t("Host Special Instructions:", "मेज़बान के खास निर्देश:")}</strong> &ldquo;{next.note}&rdquo;
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5 border-t border-cream/30 pt-2">
        <button type="button" onClick={() => go("orders")} className="rounded-control border border-cream/60 px-3.5 py-2 text-[13px] font-semibold hover:bg-cream/15">
          {t("View All Orders", "सभी ऑर्डर देखें")}
        </button>
        <button
          type="button"
          onClick={() => onPrep(next)}
          className="inline-flex items-center gap-2 rounded-control bg-maroon px-[18px] py-[9px] text-[13px] font-bold text-cream shadow-brand hover:-translate-y-px"
        >
          <Icon name="print" size={16} />
          {t("View Kitchen Prep Sheet", "किचन प्रेप शीट देखें")}
        </button>
      </div>
    </section>
  );
}

function MobileHome(ctx: HomeCtx) {
  const { tier, diet, orders, upcoming, next, days, pending, onReview, onPrep } = ctx;
  const { t } = useLang();
  // Same destinations as the desktop status card ("Open registration" /
  // "Complete Profile & KYC"), as one full-width button on phones.
  const needsRegistration = !ctx.live && ctx.status.label !== "Pending Review" && ctx.status.label !== "Hidden by Admin";
  const { payout, rating, reviews } = useHomeStats(ctx);
  const line = "flex items-start gap-1.5";

  return (
    <div className="flex flex-col gap-3">
      {/* Status strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-cream/30 bg-white px-2.5 py-2 text-[11px] font-bold">
        <span className="flex items-center gap-1 text-maroon">
          <span className="h-[7px] w-[7px] rounded-full bg-maroon" />
          {t(ctx.status.label, ctx.status.labelHi)}
        </span>
        {diet && (
          <span className="flex items-center gap-1">
            <Icon name="scale" size={12} />
            {diet}
          </span>
        )}
        {tier && <span className="rounded-[3px] bg-cream px-1.5 py-px text-[9px] font-extrabold uppercase tracking-[0.5px] text-maroon">{tier}</span>}
      </div>
      <DisapprovedNotice vendor={ctx.vendor} opted={ctx.opted} />
      <CommissionNote percent={orders.commissionPercent} />
      {needsRegistration && (
        <Button href="/vendor/register" fullWidth>
          {t("Finish my registration →", "मेरा रजिस्ट्रेशन पूरा करें →")}
        </Button>
      )}
      {/* Like desktop, the KYC link is always there while unverified — even
          next to "Finish my registration". */}
      {needsRegistration && !ctx.vendor?.verified ? (
        <Link href={PROFILE_HREF} className="tap self-start text-[12.5px] font-bold text-maroon hover:underline">
          {t("Complete Profile & KYC →", "प्रोफ़ाइल और KYC पूरा करें →")}
        </Link>
      ) : needsRegistration ? null : !ctx.vendor?.verified ? (
        <Button href={PROFILE_HREF} fullWidth>
          {t("Complete Profile & KYC →", "प्रोफ़ाइल और KYC पूरा करें →")}
        </Button>
      ) : (
        <Link href={PROFILE_HREF} className="tap self-start text-[12.5px] font-bold text-maroon hover:underline">
          {t("Profile & Compliance →", "प्रोफ़ाइल और अनुपालन →")}
        </Link>
      )}

      {/* Urgent alert */}
      {pending && (
        <div className="flex flex-col gap-2 rounded-[10px] border border-l-[3.5px] border-cream/30 border-l-maroon bg-white p-3">
          <div className="flex items-center gap-1.5 text-[13px] font-extrabold">
            <Icon name="alert" className="text-maroon" />
            {t(`${orders.pending.length} Booking Request${orders.pending.length > 1 ? "s" : ""} Pending`, `${orders.pending.length} बुकिंग अनुरोध बाकी`)}
          </div>
          <p className="text-[11.5px] leading-snug text-ink/65">
            {[title(pending), fmtDate(pending, { day: "numeric", month: "short" }), headcount(pending, t), pending.city].filter(Boolean).join(" · ")}
          </p>
          <button type="button" onClick={() => onReview(pending)} className="w-full rounded-control bg-maroon py-2.5 text-[13px] font-bold text-cream">
            {t("Review Booking (Action Needed)", "बुकिंग देखें (जवाब ज़रूरी)")}
          </button>
        </div>
      )}

      {/* Spotlight */}
      <div className="flex flex-col gap-2.5 rounded-[14px] border border-cream bg-white p-3.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-extrabold uppercase tracking-[1.2px] text-maroon">{t("Next Commitment", "अगला इवेंट")}</span>
          {next && days !== null && (
            <span className="rounded-full bg-maroon/10 px-2 py-[3px] text-[10.5px] font-extrabold text-maroon">{days === 0 ? t("Today", "आज") : t(`In ${days} Day${days === 1 ? "" : "s"}`, `${days} दिन में`)}</span>
          )}
        </div>
        {next ? (
          <>
            <div className="text-base font-extrabold leading-snug">{title(next)}</div>
            <div className="flex flex-col gap-[5px] text-[12.5px] text-ink/80">
              <div className={line}>
                <Icon name="event" size={15} className="mt-px text-maroon" />
                <span>
                  <strong>{fmtLong(next)}</strong>
                  {next.eventTime ? ` (${time12(next.eventTime)})` : next.mealTime ? ` (${next.mealTime})` : ""}
                </span>
              </div>
              <div className={line}>
                <Icon name="pin" size={15} className="mt-px text-maroon" />
                <span>
                  <strong>{next.venue || next.city}</strong>
                  {next.venue ? `, ${next.city}` : ""}
                </span>
              </div>
              <div className={line}>
                <Icon name="people" size={15} className="mt-px text-maroon" />
                <span>
                  <strong>{headcount(next, t)}</strong>
                  {pkg(next) ? ` (${pkg(next)})` : ""}
                </span>
              </div>
            </div>
            {next.note && (
              <div className="rounded-md bg-cream/20 px-2.5 py-2 text-[11.5px]">
                <strong>{t("Special:", "खास:")}</strong> {next.note}
              </div>
            )}
            <button
              type="button"
              onClick={() => onPrep(next)}
              className="flex w-full items-center justify-center gap-2 rounded-control bg-maroon py-2.5 text-[13px] font-bold text-cream shadow-brand"
            >
              <Icon name="print" size={15} />
              {t("View Kitchen Prep Sheet", "किचन प्रेप शीट देखें")}
            </button>
          </>
        ) : (
          <p className="text-[12.5px] text-ink/60">{t("No confirmed events yet. New booking requests will appear here.", "अभी कोई पक्का इवेंट नहीं। नए बुकिंग अनुरोध यहाँ दिखेंगे।")}</p>
        )}
      </div>

      {/* Metrics 2×2 — the Pending Payout (Finances) and Rating (Reviews)
          tiles are hidden for launch (src/lib/vendorDashboardFlags.ts). */}
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            [
              t("Active Orders", "चालू ऑर्डर"),
              String(upcoming.length),
              upcoming[0]
                ? t(`Next: ${fmtDate(upcoming[0], { day: "numeric", month: "short" })}`, `अगला: ${fmtDate(upcoming[0], { day: "numeric", month: "short" })}`)
                : t("None scheduled", "कुछ तय नहीं"),
              false,
            ],
            ...(SHOW_FINANCES_TAB ? [[t("Pending Payout", "बाकी भुगतान"), inrCompact(payout), orders.commissionPercent != null ? t(`After ${Number(orders.commissionPercent.toFixed(2))}% commission`, `${Number(orders.commissionPercent.toFixed(2))}% कमीशन के बाद`) : t("Awaiting settlement", "भुगतान बाकी"), true] as [string, string, string, boolean]] : []),
            ...(SHOW_REVIEWS_TAB
              ? [
                  [
                    t("Rating", "रेटिंग"),
                    rating ? `★ ${rating}` : "★ —",
                    reviews ? t(`${reviews} reviews`, `${reviews} समीक्षाएं`) : t("No reviews yet", "अभी कोई समीक्षा नहीं"),
                    false,
                  ] as [string, string, string, boolean],
                ]
              : []),
            [t("Completed", "पूरे हुए"), String(orders.completed.length), t("Lifetime events", "अब तक के इवेंट"), false],
          ] as [string, string, string, boolean][]
        ).map(([label, value, sub, red]) => (
          <div key={label} className="flex flex-col gap-0.5 rounded-lg border border-cream/30 bg-white p-2.5">
            <div className="text-[10.5px] font-semibold uppercase text-ink/55">{label}</div>
            <div className={cn("text-lg font-extrabold", red && "text-maroon")}>{value}</div>
            <div className="text-[10px] text-ink/55">{sub}</div>
          </div>
        ))}
      </div>

      {/* Upcoming schedule */}
      <div className="rounded-card border border-cream/30 bg-white p-3.5">
        <div className="mb-2 text-[13.5px] font-extrabold">{t("Upcoming Schedule", "आने वाला शेड्यूल")}</div>
        {upcoming.length ? (
          <ul className="flex flex-col gap-2">
            {upcoming.slice(0, 5).map((o) => (
              <li key={o.id}>
                <button
                  type="button"
                  onClick={() => onPrep(o)}
                  className="flex w-full items-center justify-between gap-2 border-b border-cream/20 pb-1.5 text-left text-xs"
                >
                  <span className="min-w-0 truncate">
                    <strong>{fmtDate(o, { day: "numeric", month: "short" })}</strong> · {o.occasion} ({headcount(o, t)})
                  </span>
                  <span
                    className={cn(
                      "shrink-0 rounded-[3px] px-1.5 py-px text-[9px] font-extrabold uppercase tracking-[0.5px]",
                      o.status === "Confirmed" ? "bg-maroon text-cream" : "border border-maroon bg-white text-maroon",
                    )}
                  >
                    {vendorOrderStatusLabel(o)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-ink/55">{t("No confirmed bookings yet.", "अभी कोई पक्की बुकिंग नहीं।")}</p>
        )}
      </div>
    </div>
  );
}

function BookingList({ list, onOpen }: { list: VendorOrderSummary[]; onOpen?: (o: VendorOrderSummary) => void }) {
  const { t } = useLang();
  if (!list.length) return <p className="text-sm text-ink/55">{t("No confirmed bookings yet.", "अभी कोई पक्की बुकिंग नहीं।")}</p>;
  return (
    <ul className="flex flex-col gap-2.5">
      {list.map((o) => (
        <li key={o.id}>
          <button
            type="button"
            onClick={() => onOpen?.(o)}
            className="flex w-full items-center justify-between gap-3 rounded-control border border-cream/30 bg-cream/10 px-3.5 py-3 text-left transition-colors hover:border-cream hover:bg-white hover:shadow-card"
          >
            <span className="min-w-12 rounded-lg border border-cream bg-white px-2 py-1.5 text-center">
              <span className="block text-[17px] font-extrabold leading-none text-maroon">{fmtDate(o, { day: "numeric" })}</span>
              <span className="block text-[10px] font-bold uppercase">{fmtDate(o, { month: "short" })}</span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-bold">{title(o)}</span>
              <span className="mt-0.5 block text-[11.5px] text-ink/60">{[place(o), headcount(o, t), pkg(o)].filter(Boolean).join(" · ")}</span>
            </span>
            <span className={cn(PILL, "shrink-0", o.status === "Confirmed" ? "bg-maroon text-cream" : "border border-maroon bg-white text-maroon")}>
              {vendorOrderStatusLabel(o)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/* ── My Services ──────────────────────────────────────────────────────────── */
const BUILDER_ID = "vendor-menu-builder";

function ServicesHub({ services, opted, onEdit }: { services: ServiceCard[]; opted: OptedServices; onEdit: () => void }) {
  const active = services.filter((s) => s.configured).length;
  const canConfigure = SHOW_ADD_CONFIGURE_SERVICES_CTA && SHOW_MENU_BUILDER;
  const { t } = useLang();
  if (services.length === 0) {
    return (
      <EmptyState
        title={t("No services yet", "अभी कोई सेवा नहीं")}
        message={t(
          "Pick what you offer — catering, live stalls, Baina boxes and more — so customers can find and book you.",
          "चुनें कि आप क्या देते हैं — कैटरिंग, लाइव स्टॉल, बैना बॉक्स और बहुत कुछ — ताकि ग्राहक आपको ढूंढकर बुक कर सकें।",
        )}
        action={<Button href="/vendor/register">{t("Set up your services", "अपनी सेवाएं सेट करें")}</Button>}
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-sans text-xl font-extrabold">My Services & Offerings{services.length > 1 ? ` (${services.length} Independent Services)` : ""}</h1>
          <p className="mt-0.5 text-[12.5px] text-ink/60">
            {SHOW_MENU_BUILDER
              ? "Your live offerings. Edit them in the menu builder below — changes go to admin review before they appear to customers."
              : "Your offerings from onboarding. Use “Edit in onboarding” to change one — your live listing stays up while the edit is reviewed."}
          </p>
        </div>
        {SHOW_ADD_CONFIGURE_SERVICES_CTA && (
          <button type="button" onClick={onEdit} className="inline-flex shrink-0 items-center justify-center rounded-control bg-maroon px-4 py-2 text-[13px] font-bold text-cream">
            + Add / Configure Services
          </button>
        )}
      </div>
      <p className="text-xs font-semibold text-ink/60">
        {active} of {services.length} services active
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {services.map((s) => {
          const body = (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-bold">{s.title}</span>
                <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", s.configured ? "bg-maroon text-cream" : "bg-cream/40 text-ink/70")}>
                  {s.configured ? "Active Service" : "Not Configured"}
                </span>
              </div>
              <p className="mt-1 text-xs text-ink/60">
                {s.configured
                  ? s.detail
                  : canConfigure
                    ? "Add this service in the builder."
                    : "Not configured yet."}
              </p>
              {canConfigure && (
                <span className="mt-2 inline-block text-xs font-bold text-maroon">
                  {s.configured ? "Edit in builder →" : "Add +"}
                </span>
              )}
            </>
          );
          return canConfigure ? (
            <button key={s.key} type="button" onClick={onEdit} className={cn(CARD, "p-4 text-left hover:border-maroon/40")}>
              {body}
            </button>
          ) : (
            <div key={s.key} className={cn(CARD, "flex flex-col p-4")}>
              {body}
              <Link href={PROFILE_HREF} className="mt-2 self-start text-xs font-bold text-maroon hover:underline">
                {s.configured ? "Edit in onboarding →" : "Set up in onboarding →"}
              </Link>
            </div>
          );
        })}
      </div>
      {SHOW_MENU_BUILDER && (
        <div id={BUILDER_ID} className="flex scroll-mt-20 flex-col gap-4">
          {opted.ids.includes("baina") && <BainaBoxSpecial variant="dashboard" />}
          <MenuBuilder />
        </div>
      )}
    </div>
  );
}

/* ── Orders ───────────────────────────────────────────────────────────────── */
function OrdersPipeline({
  orders,
  upcoming,
  error,
  onRetry,
  nextAction,
  go,
  onReview,
  onDecline,
  onPrep,
}: {
  orders: OrdersPayload;
  upcoming: VendorOrderSummary[];
  error: boolean;
  onRetry: () => void;
  nextAction: "services" | "calendar" | "improve";
  go: (t: Tab) => void;
  onReview: (o: VendorOrderSummary) => void;
  onDecline: (o: VendorOrderSummary) => void;
  onPrep: (o: VendorOrderSummary) => void;
}) {
  const { t } = useLang();
  // Declined / cancelled orders stay on record under their own filter rather
  // than vanishing from the pipeline.
  const [view, setView] = useState<"active" | "declined">("active");
  const hasAnyOrders = Boolean(
    orders.pending.length || orders.confirmed.length || orders.completed.length || orders.cancelled.length,
  );
  // Full-page error only when nothing has loaded yet; a failed refetch (e.g.
  // after accept/decline) keeps the loaded orders on screen with a banner.
  if (error && !hasAnyOrders) {
    return (
      <EmptyState
        icon={<Icon name="alert" size={24} />}
        title={t("Couldn't load your orders", "आपके ऑर्डर लोड नहीं हो सके")}
        message={t("Check your internet and try again.", "अपना इंटरनेट जांचें और फिर से कोशिश करें।")}
        action={<Button onClick={onRetry}>{t("Try again", "फिर से कोशिश करें")}</Button>}
      />
    );
  }
  if (!hasAnyOrders) {
    return (
      <EmptyState
        icon={<Icon name="orders" size={24} />}
        title={t("No orders yet", "अभी कोई ऑर्डर नहीं")}
        message={t(
          "When a customer books you, the request will show up here for you to accept.",
          "जब कोई ग्राहक आपको बुक करेगा, तो अनुरोध यहाँ दिखेगा और आप उसे स्वीकार कर सकेंगे।",
        )}
        action={
          nextAction === "calendar" ? (
            <Button onClick={() => go("calendar")}>{t("Check my calendar", "मेरा कैलेंडर देखें")}</Button>
          ) : nextAction === "improve" ? (
            <Button onClick={() => go("services")}>{t("Improve my listing", "मेरी लिस्टिंग बेहतर करें")}</Button>
          ) : (
            <Button onClick={() => go("services")}>{t("Set up my services", "मेरी सेवाएं सेट करें")}</Button>
          )
        }
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-l-4 border-maroon bg-white px-4 py-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Icon name="alert" size={18} className="shrink-0 text-maroon" />
            {t("Couldn't refresh your orders.", "आपके ऑर्डर रीफ़्रेश नहीं हो सके।")}
          </p>
          <Button variant="secondary" onClick={onRetry}>
            {t("Try again", "फिर से कोशिश करें")}
          </Button>
        </div>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-sans text-xl font-extrabold">Orders & Booking Pipeline</h1>
          <p className="mt-0.5 text-[12.5px] text-ink/60">
            Review incoming booking requests, manage event commitments, and access kitchen production sheets.
          </p>
        </div>
        {upcoming[0] && (
          <button type="button" onClick={() => onPrep(upcoming[0])} className="inline-flex shrink-0 items-center justify-center rounded-control bg-maroon px-4 py-2 text-[13px] font-bold text-cream">
            Open Next Event Prep Sheet
          </button>
        )}
      </div>
      <SegmentedControl
        ariaLabel={t("Order filter", "ऑर्डर फ़िल्टर")}
        value={view}
        onChange={setView}
        className="self-start"
        options={[
          { value: "active", label: t(`Active (${orders.pending.length + upcoming.length})`, `सक्रिय (${orders.pending.length + upcoming.length})`) },
          { value: "declined", label: t(`Declined (${orders.cancelled.length})`, `मना किए (${orders.cancelled.length})`) },
        ]}
      />
      {view === "declined" ? (
        <div className={cn(CARD, "flex flex-col gap-3 p-5")}>
          <h2 className="font-sans text-base font-extrabold">{t("Declined & cancelled", "मना किए और रद्द")}</h2>
          {orders.cancelled.length === 0 ? (
            <p className="text-sm text-ink/55">{t("Nothing declined or cancelled.", "कुछ भी मना या रद्द नहीं।")}</p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {orders.cancelled.map((o) => (
                <li key={o.id} className="rounded-control border border-cream/30 bg-cream/10 px-3.5 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[13.5px] font-bold">{title(o)}</span>
                    <span className={cn(PILL, "border border-ink/30 bg-white text-ink")}>
                      {o.vendorDeclined ? t("Declined by you", "आपने मना किया") : t("Cancelled", "रद्द")}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-ink/60">
                    {[fmtDate(o), headcount(o, t), place(o), inr(o.amount)].filter(Boolean).join(" · ")}
                  </p>
                  {o.vendorDeclined && o.vendorNotes && (
                    <p className="mt-1 text-[11.5px] text-ink/70">
                      {t("Your reason", "आपका कारण")}: {o.vendorNotes}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (<>
      {orders.pending.map((o) => (
        <div key={o.id} className={cn(CARD, "border-l-4 border-l-maroon p-4")}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold">Incoming: {title(o)}</span>
            <span className="rounded-full bg-maroon px-2 py-0.5 text-[10px] font-bold uppercase text-cream">Awaiting Confirmation</span>
          </div>
          <p className="mt-1 text-xs text-ink/65">
            {fmtDate(o)}
            {o.mealTime ? ` (${o.mealTime})` : ""} · {headcount(o, t)} · {place(o)}
            {pkg(o) ? ` · ${pkg(o)}` : ""} · {inr(o.amount)}
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => onReview(o)} className="rounded-control bg-maroon px-4 py-2 text-[13px] font-bold text-cream">
              Review Request
            </button>
            <button type="button" onClick={() => onDecline(o)} className="rounded-control border border-cream/60 px-3.5 py-2 text-[13px] font-semibold">
              Decline
            </button>
          </div>
        </div>
      ))}
      <div className={cn(CARD, "flex flex-col gap-4 p-5")}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-sans text-base font-extrabold">Accepted Event Orders ({upcoming.length})</h2>
          <span className="text-[11px] text-ink/55">Sorted chronologically</span>
        </div>
        <BookingList list={upcoming} onOpen={onPrep} />
      </div>
      </>)}
    </div>
  );
}

/* ── Modals ───────────────────────────────────────────────────────────────── */
/** Confirm a decline and capture the reason the customer is emailed. */
function DeclineOrderSheet({
  order,
  onClose,
  onConfirm,
}: {
  order: VendorOrderSummary | null;
  onClose: () => void;
  onConfirm: (o: VendorOrderSummary, reason: string) => Promise<boolean>;
}) {
  const { t } = useLang();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  if (!order) return null;
  const ok = reason.trim().length >= 3;
  const close = () => {
    setReason("");
    onClose();
  };
  return (
    <Sheet
      open
      onClose={close}
      eyebrow="Decline booking"
      title={`Decline ${order.id}?`}
      footer={
        <>
          <BtnBack onClick={close}>Keep booking</BtnBack>
          <BtnNext
            onClick={async () => {
              if (!ok || busy) return;
              setBusy(true);
              const done = await onConfirm(order, reason.trim());
              setBusy(false);
              if (done) setReason("");
            }}
          >
            {busy ? "Declining…" : "Yes, decline"}
          </BtnNext>
        </>
      }
    >
      <p className="text-sm text-ink">
        {order.customer} · {fmtDate(order)} · {headcount(order, t)}. The customer will be emailed that you can&apos;t take
        this booking, with your reason, and the Bhojpatra team will arrange another vendor or a refund. This can&apos;t be undone.
      </p>
      <label className="mt-4 block text-sm font-semibold text-ink">
        Reason for the customer
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          maxLength={500}
          placeholder="e.g. Already booked for another event that day"
          className="mt-1.5 w-full resize-none rounded-control border border-cream-3 bg-white p-3 text-sm font-normal text-ink focus:border-maroon focus:outline-none"
        />
      </label>
      {!ok && <p className="mt-1 text-xs text-ink-soft">A short reason is required.</p>}
    </Sheet>
  );
}

/** What the kitchen has to cook and serve: the booked package / stall at its
 *  per-plate rate, every dish, the extras and the service packages — with
 *  per-plate, per-guest and total amounts labelled as what they are. */
function OrderBriefBlock({ order }: { order: VendorOrderSummary }) {
  const brief = vendorOrderBrief(order);
  const priced = (l: { rate?: number; unit?: "plate" | "guest"; total: number }) =>
    l.rate != null && l.unit ? `${inr(l.rate)}/${l.unit} × ${order.guests} = ${inr(l.total)}` : `${inr(l.total)} total`;
  return (
    <div className="mt-3 space-y-3 text-sm">
      {brief.packageName && (
        <p>
          <span className="font-semibold">Package:</span> {brief.packageName}
          {brief.perPlate != null ? ` (${inr(brief.perPlate)}/plate)` : ""}
        </p>
      )}
      <div>
        <p className="font-semibold">Menu to prepare</p>
        {brief.menu.length ? (
          <ul className="mt-1 space-y-1 text-xs text-ink/80">
            {brief.menu.map((g, i) => (
              <li key={`${g.heading}-${i}`}>
                {g.heading && <strong>{g.heading}: </strong>}
                {g.dishes.join(", ")}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-xs text-ink/60">No dishes were listed on this order — call the customer to confirm the menu.</p>
        )}
      </div>
      {brief.extras.length > 0 && (
        <div>
          <p className="font-semibold">Extras</p>
          <ul className="mt-1 space-y-0.5 text-xs text-ink/80">
            {brief.extras.map((l, i) => (
              <li key={`${l.name}-${i}`}>
                {l.name} · {priced(l)}
              </li>
            ))}
          </ul>
        </div>
      )}
      {brief.services.length > 0 && (
        <div>
          <p className="font-semibold">Services</p>
          <ul className="mt-1 space-y-0.5 text-xs text-ink/80">
            {brief.services.map((l, i) => (
              <li key={`${l.name}-${i}`}>
                {l.name} · {priced(l)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function BookingReviewModal({
  order,
  onClose,
  onAccept,
  onDecline,
}: {
  order: VendorOrderSummary | null;
  onClose: () => void;
  onAccept: (o: VendorOrderSummary) => void;
  onDecline: (o: VendorOrderSummary) => void;
}) {
  const { t } = useLang();
  if (!order) return null;
  const row = (icon: IconName, children: ReactNode) => (
    <li className="flex items-start gap-2">
      <Icon name={icon} size={16} className="mt-0.5 text-maroon" />
      <span>{children}</span>
    </li>
  );
  return (
    <Sheet
      open
      onClose={onClose}
      eyebrow="Incoming Booking Request"
      title={`Review Order: ${order.id}`}
      footer={
        <>
          <BtnBack onClick={() => onDecline(order)}>Decline (Busy / Unavailable)</BtnBack>
          <BtnNext onClick={() => onAccept(order)}>Accept & Confirm Capacity</BtnNext>
        </>
      }
    >
      <span className={cn(PILL, "border border-maroon bg-white text-maroon")}>Awaiting Acceptance</span>
      <ul className="mt-3 space-y-1.5 text-sm">
        {row("event", <>Date: {fmtDate(order)}{order.mealTime ? ` (${order.mealTime})` : ""}</>)}
        {row(
          "people",
          <>
            {isBainaOrder(order.occasion) ? "Quantity" : "Guest Count"}: {headcount(order, t)}
            {order.vegGuests != null || order.nonVegGuests != null ? ` (Veg ${order.vegGuests ?? 0} · Non-Veg ${order.nonVegGuests ?? 0})` : ""}
          </>,
        )}
        {row("pin", <>Venue: {place(order)}</>)}
        {row("wallet", <>Estimated Catering Total: {inr(order.amount)}</>)}
      </ul>
      <OrderBriefBlock order={order} />
      <p className="mt-4 rounded-control bg-cream/20 p-3 text-xs text-ink/80">
        <strong>Capacity Confirmation:</strong> Acknowledging confirms that your kitchen has adequate ingredient inventory,
        chefs, and service crew to cater this event on {fmtDate(order, { day: "numeric", month: "short" })}. Once accepted,
        the customer is notified.
      </p>
    </Sheet>
  );
}

function PrepSheetModal({ order, onClose }: { order: VendorOrderSummary | null; onClose: () => void }) {
  const { t } = useLang();
  if (!order) return null;
  return (
    <Sheet
      open
      onClose={onClose}
      eyebrow="Kitchen Production Brief"
      title={`Chef Prep Sheet: ${order.occasion}`}
      wide
      footer={
        <>
          <BtnBack onClick={() => window.print()}>Print A4 Kitchen Sheet</BtnBack>
          <BtnNext onClick={onClose}>Done</BtnNext>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-control bg-cream/15 p-2.5">Order ID: <strong>{order.id}</strong></div>
        <div className="rounded-control bg-cream/15 p-2.5">
          Event Date: <strong>{fmtDate(order)}{order.mealTime ? ` (${order.mealTime})` : ""}</strong>
        </div>
        <div className="rounded-control bg-cream/15 p-2.5">
          Plating Deadline: <strong>{order.eventTime ? time12(order.eventTime) : "—"}</strong>
        </div>
        <div className="rounded-control bg-cream/15 p-2.5">
          <strong>{headcount(order, t)}</strong>
          {order.vegGuests != null ? ` · Veg ${order.vegGuests}` : ""}
          {order.nonVegGuests != null ? ` · Non-Veg ${order.nonVegGuests}` : ""}
        </div>
      </div>
      <p className="mt-3 text-xs text-ink/80">Venue: {place(order)}</p>
      <OrderBriefBlock order={order} />
      {order.note && (
        <p className="mt-3 rounded-control border border-cream bg-cream/10 p-3 text-xs text-ink/80">
          <strong>Host Special Instructions:</strong> {order.note}
        </p>
      )}
    </Sheet>
  );
}
