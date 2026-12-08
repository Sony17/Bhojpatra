"use client";

/**
 * Partner Portal — the dashboard for every partner lane (Event Planner,
 * Individual Referrer, Venue Owner). Owns the full viewport like the Vendor
 * Portal: red sidebar + sticky topbar on desktop, app bar + fixed bottom nav on
 * phones. Referrers get Home · Share & Earn · Referrals · Payouts; a Venue Owner
 * gets Home · My Venues · Bookings · Payouts.
 *
 * Wired to GET /api/bookings (orders tagged with this partner's code),
 * GET /api/admin/referral-settings (reward %), and — for venue owners —
 * GET/POST /api/venues?owner=CODE (their listings, via VenuePanel).
 *
 * Deep links: /partner/dashboard?tab=overview|share|referrals|venues|payouts.
 */

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import CreamLogo from "@/components/CreamLogo";
import { useLang } from "@/lib/i18n";
import {
  logout,
  partnerMemberships,
  useSession,
  type PartnerRole,
} from "@/lib/session";
import {
  PARTNER_ROLE_LABEL,
  referralLink,
  referralPayoutHref,
} from "@/lib/referral";
import {
  DEFAULT_REFERRAL_RATES,
  referrerPercentFor,
  type ReferralRates,
} from "@/lib/referralRates";
import type { BookingStatus } from "@/lib/data";
import type { VenueRecord } from "@/lib/venues";
import VenuePanel from "@/components/partner/VenuePanel";
import { Sheet } from "@/components/vendor/portalUi";
import { Badge, Button, EmptyState, type BadgeTone } from "@/components/ui";
import { cn } from "@/components/ui/cn";
import { money } from "@/lib/money";

/**
 * Completed referred bookings a partner must reach before they become a
 * Verified Bhojpatra Partner and their payout unlocks. Referrer roles only —
 * venue owners are paid on their venue's bookings and are never gated. Only
 * fully "Completed" orders count.
 */
const VERIFY_THRESHOLD = 3;

/** Referred order shape, as returned by GET /api/bookings for a partner —
 *  a privacy-trimmed view: the customer is a first name only, and there is
 *  no phone, email, address, vendor or payment detail. */
interface ReferredOrder {
  id: string;
  customer: string;
  occasion: string;
  date: string;
  guests: number;
  city: string;
  amount: number;
  status: BookingStatus;
  referralCode?: string;
  venueOwnerCode?: string;
  referrerName?: string;
  referrerType?: string;
}

type Tab = "overview" | "share" | "referrals" | "venues" | "payouts";
const TAB_IDS: Tab[] = ["overview", "share", "referrals", "venues", "payouts"];

/* ── Icons (Material paths, same set as the Vendor Portal) ───────────────── */
const ICONS = {
  home: "M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z",
  share:
    "M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92 1.61 0 2.92-1.31 2.92-2.92s-1.31-2.92-2.92-2.92z",
  list: "M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z",
  venue: "M4 10v7h3v-7H4zm6 0v7h3v-7h-3zM2 22h19v-3H2v3zm14-12v7h3v-7h-3zm-4.5-9L2 6v2h19V6l-9.5-5z",
  wallet:
    "M21 18v1c0 1.1-.9 2-2 2H5c-1.11 0-2-.9-2-2V5c0-1.1.89-2 2-2h14c1.1 0 2 .9 2 2v1h-9c-1.11 0-2 .9-2 2v8c0 1.1.89 2 2 2h9zm-9-2h10V8H12v8zm4-2.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z",
  help: "M12 2C6.48 2 2 6.48 2 12c0 1.82.49 3.53 1.34 5L2 22l5.25-1.38c1.45.79 3.08 1.25 4.75 1.25 5.52 0 10-4.48 10-10S17.52 2 12 2zm1 14h-2v-2h2v2zm0-4h-2V7h2v5z",
  person:
    "M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z",
  logout: "M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z",
  copy: "M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z",
  check: "M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z",
  lock: "M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z",
  arrow: "M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z",
  plus: "M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z",
  more: "M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z",
} as const;
type IconName = keyof typeof ICONS;

function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden className={cn("shrink-0", className)}>
      <path d={ICONS[name]} />
    </svg>
  );
}

/* Shared surface styles — same card language as the Vendor Portal. */
const CARD = "rounded-card border border-cream/40 bg-white shadow-card";

interface NavItem {
  id: Tab;
  en: string;
  hi: string;
  icon: IconName;
  count?: number;
}

export default function PartnerDashboard() {
  const { t } = useLang();
  const session = useSession();
  // `null` = no explicit choice yet → the Home tab.
  const [tab, setTab] = useState<Tab | null>(null);
  const [orders, setOrders] = useState<ReferredOrder[]>([]);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [rates, setRates] = useState<ReferralRates>(DEFAULT_REFERRAL_RATES);
  const [venues, setVenues] = useState<VenueRecord[]>([]);
  const [venuesLoading, setVenuesLoading] = useState(true);
  const [moreOpen, setMoreOpen] = useState(false);
  const [toast, setToast] = useState("");

  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2500);
  }, []);

  // Deep link: ?tab=… opens straight on that section. The server snapshot is
  // null, so hydration matches and React re-renders with the URL's tab.
  const urlTab = useSyncExternalStore(noopSubscribe, readTabParam, () => null);

  // One email ↔ one role: a partner account holds exactly one partner lane.
  const memberships = partnerMemberships(session);
  const active = memberships[0] ?? null;
  const code = active?.referralCode ?? "";
  const isVenue = active?.type === "venue";
  const roleLabel = active ? PARTNER_ROLE_LABEL[active.type] : t("Partner", "पार्टनर");

  // Every recorded order, kept to the ones booked with this partner's code.
  useEffect(() => {
    if (!code) return;
    let live = true;
    fetch("/api/bookings")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!live) return;
        const all = (data?.orders ?? []) as ReferredOrder[];
        // A venue owner's own-venue bookings are linked by `venueOwnerCode`
        // (not referral credit); older ones carried their code as referral.
        setOrders(all.filter((o) => o.referralCode === code || o.venueOwnerCode === code));
      })
      .catch(() => {
        /* offline — empty states */
      })
      .finally(() => live && setOrdersLoaded(true));
    return () => {
      live = false;
    };
  }, [code]);

  // Live referral rates, so the reward figure reflects the admin's settings.
  useEffect(() => {
    let live = true;
    fetch("/api/admin/referral-settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: ReferralRates | null) => {
        if (live && d) setRates(d);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  // A venue owner's listings — shared by Home (status summary), the nav count
  // and the My Venues tab, so they're loaded once here.
  useEffect(() => {
    if (!code || !isVenue) return;
    let live = true;
    fetch(`/api/venues?owner=${encodeURIComponent(code)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (live) setVenues((data?.venues ?? []) as VenueRecord[]);
      })
      .catch(() => {})
      .finally(() => live && setVenuesLoading(false));
    return () => {
      live = false;
    };
  }, [code, isVenue]);

  const onVenueSaved = useCallback((v: VenueRecord) => {
    setVenues((prev) => [v, ...prev.filter((x) => x.id !== v.id)]);
  }, []);

  // ── Earnings ────────────────────────────────────────────────────────────
  // Guard a malformed settings row so money never renders as ₹NaN.
  const rewardPercent = Number(referrerPercentFor(rates, active?.type)) || 0;
  const confirmed = orders.filter((o) => o.status === "Confirmed" || o.status === "Completed");
  const completedOrders = orders.filter((o) => o.status === "Completed");
  const completedCount = completedOrders.length;
  const verified = isVenue || completedCount >= VERIFY_THRESHOLD;
  const referredValue = orders.reduce((s, o) => s + o.amount, 0);
  // Referrers earn their type's % of booking value; a Venue Owner's earning
  // basis is the booking value itself (they carry no referral %).
  const earningsOf = (list: ReferredOrder[]) => {
    const value = list.reduce((s, o) => s + o.amount, 0);
    return isVenue ? value : Math.round((value * rewardPercent) / 100);
  };
  const activePayout = earningsOf(orders.filter((o) => o.status === "Confirmed"));
  const dueAmount = earningsOf(completedOrders);
  // Settles a couple of days after the latest completed event. Derived from
  // booking dates (no clock in render → no hydration mismatch).
  const dueDate = (() => {
    if (dueAmount <= 0) return "—";
    const times = completedOrders.map((o) => Date.parse(o.date)).filter((n) => !Number.isNaN(n));
    if (!times.length) return "—";
    return new Date(Math.max(...times) + 2 * 86_400_000).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  })();
  const payout: Payout = {
    total: activePayout + dueAmount,
    active: activePayout,
    due: dueAmount,
    dueDate,
  };

  // ── Navigation ──────────────────────────────────────────────────────────
  const nav: NavItem[] = isVenue
    ? [
        { id: "overview", en: "Home", hi: "होम", icon: "home" },
        { id: "venues", en: "My Venues", hi: "मेरे वेन्यू", icon: "venue", count: venues.length },
        { id: "referrals", en: "Bookings", hi: "बुकिंग", icon: "list", count: orders.length },
        { id: "payouts", en: "Payouts", hi: "भुगतान", icon: "wallet" },
      ]
    : [
        { id: "overview", en: "Home", hi: "होम", icon: "home" },
        { id: "share", en: "Share & Earn", hi: "शेयर करें", icon: "share" },
        { id: "referrals", en: "Referrals", hi: "रेफ़रल", icon: "list", count: orders.length },
        { id: "payouts", en: "Payouts", hi: "भुगतान", icon: "wallet" },
      ];
  // A tab this role doesn't have (stale ?tab=share on a venue account) falls
  // back to Home.
  const wanted = tab ?? urlTab;
  const activeTab: Tab = wanted && nav.some((n) => n.id === wanted) ? wanted : "overview";
  const activeNav = nav.find((n) => n.id === activeTab)!;

  const go = (next: Tab) => {
    setTab(next);
    setMoreOpen(false);
    window.scrollTo({ top: 0 });
  };
  const signOut = async () => {
    await logout();
    window.location.assign("/");
  };

  const name = session?.name || t("Partner", "पार्टनर");
  const initials =
    name
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "P";
  const portalLabel = isVenue ? t("Venue Partner", "वेन्यू पार्टनर") : t("Partner Portal", "पार्टनर पोर्टल");

  return (
    <div className="flex min-h-dvh w-full bg-cream/10 text-ink">
      {/* ── Sidebar (desktop) ── */}
      <aside className="sticky top-0 hidden h-dvh w-[260px] shrink-0 flex-col border-r border-cream/20 bg-maroon text-cream lg:flex">
        <div className="border-b border-cream/15 px-[18px] py-[22px]">
          <Link href="/" aria-label="Bhojpatra home" className="block">
            <CreamLogo className="h-9 w-[142px]" />
          </Link>
          <span className="mt-1.5 inline-block rounded bg-ink/30 px-[7px] py-0.5 text-[9.5px] font-bold uppercase tracking-[1.5px] text-white">
            {portalLabel}
          </span>
          <div className="mt-3.5 rounded-lg border border-cream/20 bg-ink/20 px-3 py-2.5">
            <div className="truncate text-sm font-bold text-white">{name}</div>
            <div className="mt-1 text-[11px] text-cream">{roleLabel}</div>
            <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-cream">
              <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-cream shadow-[0_0_0_2px_rgba(240,208,158,0.4)]" />
              {isVenue
                ? t("Active Partner", "सक्रिय पार्टनर")
                : verified
                  ? t("Verified Partner", "सत्यापित पार्टनर")
                  : t(
                      `Verification ${Math.min(completedCount, VERIFY_THRESHOLD)}/${VERIFY_THRESHOLD}`,
                      `सत्यापन ${Math.min(completedCount, VERIFY_THRESHOLD)}/${VERIFY_THRESHOLD}`,
                    )}
            </div>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4" aria-label={portalLabel}>
          {nav.map((n) => {
            const on = activeTab === n.id;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => go(n.id)}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-control px-3 py-[9px] text-left text-[13.5px] transition-colors",
                  on ? "bg-cream font-bold text-maroon shadow-card" : "font-semibold text-cream/90 hover:bg-white/10 hover:text-white",
                )}
              >
                <Icon name={n.icon} />
                <span className="flex-1">{t(n.en, n.hi)}</span>
                {n.count !== undefined && n.count > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-[7px] py-px text-[11px] font-extrabold",
                      on ? "bg-maroon text-cream" : "bg-cream text-maroon",
                    )}
                  >
                    {n.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex flex-col gap-1.5 border-t border-cream/15 px-3 py-3.5">
          <Link href="/contact" className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-xs font-semibold text-cream hover:bg-white/10 hover:text-white">
            <Icon name="help" size={16} />
            {t("Partner Helpdesk", "पार्टनर हेल्पडेस्क")}
          </Link>
          <Link href="/account/profile" className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-xs font-semibold text-cream hover:bg-white/10 hover:text-white">
            <Icon name="person" size={16} />
            {t("My Account", "मेरा खाता")}
          </Link>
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
            <span className="text-ink/60">{portalLabel}</span>
            <span className="text-cream">/</span>
            <span className="font-bold">{t(activeNav.en, activeNav.hi)}</span>
          </div>
          <div className="flex items-center gap-3">
            {code && (
              <button
                type="button"
                onClick={() => copyText(code).then((ok) => flash(ok ? t("Code copied", "कोड कॉपी हुआ") : t("Couldn't copy", "कॉपी नहीं हुआ")))}
                className="flex items-center gap-2 rounded-full border border-cream/40 bg-cream/15 px-3 py-1.5 text-[12px] font-bold tracking-wider text-maroon hover:bg-cream/30"
                title={t("Copy your code", "अपना कोड कॉपी करें")}
              >
                {code}
                <Icon name="copy" size={14} />
              </button>
            )}
            <Link
              href="/account/profile"
              title={t("Account", "खाता")}
              className="flex items-center gap-2 rounded-full border border-cream/30 bg-white py-[3px] pl-[5px] pr-3"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-maroon text-[11px] font-bold text-cream">{initials}</span>
              <span className="text-[12.5px] font-semibold">{name}</span>
            </Link>
          </div>
        </header>

        {/* Mobile app bar */}
        <header className="sticky top-0 z-20 flex h-[52px] items-center justify-between border-b border-cream/30 bg-white px-3.5 lg:hidden">
          <Link href="/" className="flex min-w-0 items-center gap-2.5" aria-label="Bhojpatra home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/bhojpatra-logo.png" alt="Bhojpatra" className="h-6 w-auto shrink-0" />
            <span className="truncate border-l border-cream/60 pl-2.5 text-[13px] font-bold">{name}</span>
          </Link>
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-label={t("Account menu", "खाता मेनू")}
            className="flex h-10 w-10 items-center justify-center rounded-full"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-maroon text-[11px] font-bold text-cream">{initials}</span>
          </button>
        </header>

        {toast && (
          <div role="status" className="fixed left-1/2 top-4 z-[60] w-[min(92vw,420px)] -translate-x-1/2 rounded-control bg-ink px-4 py-3 text-center text-[13px] font-semibold text-white shadow-pop">
            {toast}
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 p-3 pb-[84px] sm:p-4 sm:pb-[84px] lg:p-6">
          {!session ? (
            <div className="flex min-h-[40vh] items-center justify-center">
              <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-maroon border-t-transparent" />
            </div>
          ) : activeTab === "overview" ? (
            <HomePanel
              name={name}
              code={code}
              isVenue={isVenue}
              roleType={active?.type ?? null}
              roleLabel={roleLabel}
              verified={verified}
              completedCount={completedCount}
              orders={orders}
              ordersLoaded={ordersLoaded}
              confirmedCount={confirmed.length}
              referredValue={referredValue}
              payout={payout}
              venues={venues}
              venuesLoading={venuesLoading}
              go={go}
              flash={flash}
            />
          ) : activeTab === "share" ? (
            <SharePanel code={code} name={session.name} flash={flash} rewardPercent={rewardPercent} />
          ) : activeTab === "referrals" ? (
            <ReferralsPanel orders={orders} isVenue={isVenue} onEmptyAction={() => go(isVenue ? "venues" : "share")} />
          ) : activeTab === "venues" ? (
            <VenuePanel
              code={code}
              name={session.name}
              venues={venues}
              loading={venuesLoading && Boolean(code)}
              onSaved={onVenueSaved}
            />
          ) : (
            <PayoutsPanel
              code={code}
              name={session.name}
              isVenue={isVenue}
              verified={verified}
              completedCount={completedCount}
              rewardPercent={rewardPercent}
              payout={payout}
            />
          )}
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 flex h-[58px] items-stretch border-t border-cream/30 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
        aria-label={portalLabel}
      >
        {nav.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => go(n.id)}
            aria-current={activeTab === n.id ? "page" : undefined}
            className={cn(
              "relative flex flex-1 flex-col items-center justify-center gap-[3px] text-[10px] font-bold",
              activeTab === n.id ? "text-maroon" : "text-ink/60",
            )}
          >
            <Icon name={n.icon} size={20} />
            {t(n.en, n.hi)}
          </button>
        ))}
      </nav>

      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} eyebrow={portalLabel} title={name}>
        {code && (
          <button
            type="button"
            onClick={() => copyText(code).then((ok) => flash(ok ? t("Code copied", "कोड कॉपी हुआ") : t("Couldn't copy", "कॉपी नहीं हुआ")))}
            className="flex min-h-[48px] w-full items-center gap-3 border-b border-cream/30 px-1 text-left text-sm font-semibold text-ink"
          >
            <Icon name="copy" className="text-maroon" />
            <span className="flex-1">{isVenue ? t("Venue code", "वेन्यू कोड") : t("Referral code", "रेफ़रल कोड")}</span>
            <span className="font-bold tracking-wider text-maroon">{code}</span>
          </button>
        )}
        <Link href="/account/profile" className="flex min-h-[48px] w-full items-center gap-3 border-b border-cream/30 px-1 text-sm font-semibold text-ink">
          <Icon name="person" className="text-maroon" />
          {t("My Account", "मेरा खाता")}
        </Link>
        <Link href="/contact" className="flex min-h-[48px] w-full items-center gap-3 border-b border-cream/30 px-1 text-sm font-semibold text-ink">
          <Icon name="help" className="text-maroon" />
          {t("Partner Helpdesk", "पार्टनर हेल्पडेस्क")}
        </Link>
        <button type="button" onClick={signOut} className="flex min-h-[48px] w-full items-center gap-3 px-1 text-left text-sm font-semibold text-maroon">
          <Icon name="logout" />
          {t("Sign out", "साइन आउट")}
        </button>
      </Sheet>
    </div>
  );
}

const noopSubscribe = () => () => {};
function readTabParam(): Tab | null {
  const p = new URLSearchParams(window.location.search).get("tab");
  return p && (TAB_IDS as string[]).includes(p) ? (p as Tab) : null;
}

/** Clipboard write that reports success instead of throwing. */
function copyText(text: string): Promise<boolean> {
  if (!text || !navigator.clipboard) return Promise.resolve(false);
  return navigator.clipboard.writeText(text).then(
    () => true,
    () => false,
  );
}

interface Payout {
  total: number;
  active: number;
  due: number;
  dueDate: string;
}

/* ── Shared bits ────────────────────────────────────────────────────────── */

function PanelHeader({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-xl text-ink sm:text-2xl">{title}</h1>
        {sub && <p className="mt-1 max-w-2xl text-sm text-ink-soft">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="font-sans text-[15px] font-bold text-ink">{children}</h2>
      {action}
    </div>
  );
}

function Metric({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className={cn(CARD, "p-4")}>
      <p className="text-[11px] font-bold uppercase tracking-wide text-ink-soft">{label}</p>
      <p className={cn("mt-1.5 font-display text-2xl font-bold sm:text-[26px]", accent ? "text-maroon" : "text-ink")}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-ink-soft">{sub}</p>}
    </div>
  );
}

function VerifyBadge({ verified }: { verified: boolean }) {
  const { t } = useLang();
  return verified ? (
    <Badge tone="solid">
      <span aria-hidden="true">✓</span> {t("Verified Bhojpatra Partner", "सत्यापित Bhojpatra पार्टनर")}
    </Badge>
  ) : (
    <Badge tone="outline">{t("Pending Verification", "सत्यापन लंबित")}</Badge>
  );
}

/** Progress toward the verification threshold (referrer roles only). */
function VerificationProgress({ completed, onLight }: { completed: number; onLight?: boolean }) {
  const { t } = useLang();
  const done = Math.min(completed, VERIFY_THRESHOLD);
  return (
    <div>
      <div className={cn("flex items-center justify-between text-xs font-semibold", onLight ? "text-ink-soft" : "text-cream")}>
        <span>{t("Verification", "सत्यापन")}</span>
        <span>
          {t(`${done}/${VERIFY_THRESHOLD} bookings completed`, `${done}/${VERIFY_THRESHOLD} बुकिंग पूर्ण`)}
        </span>
      </div>
      <div
        className={cn("mt-1.5 flex gap-1.5")}
        role="progressbar"
        aria-valuenow={done}
        aria-valuemin={0}
        aria-valuemax={VERIFY_THRESHOLD}
      >
        {Array.from({ length: VERIFY_THRESHOLD }, (_, i) => (
          <span
            key={i}
            className={cn(
              "h-2 flex-1 rounded-full",
              i < done ? (onLight ? "bg-maroon" : "bg-cream") : onLight ? "bg-cream/50" : "bg-white/20",
            )}
          />
        ))}
      </div>
    </div>
  );
}

function OrderStatusBadge({ status }: { status: BookingStatus }) {
  const { t } = useLang();
  const tones: Record<BookingStatus, BadgeTone> = {
    Confirmed: "solid",
    Completed: "solid",
    Pending: "outline",
    Cancelled: "muted",
  };
  const label: Record<BookingStatus, string> = {
    Confirmed: t("Confirmed", "पुष्ट"),
    Completed: t("Completed", "पूर्ण"),
    Pending: t("Pending", "पेंडिंग"),
    Cancelled: t("Cancelled", "रद्द"),
  };
  return <Badge tone={tones[status]}>{label[status]}</Badge>;
}

function OrderRow({ o }: { o: ReferredOrder }) {
  const { t } = useLang();
  return (
    <li className="flex items-center gap-3 py-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cream/40 text-sm font-bold text-maroon">
        {(o.customer || "?").slice(0, 1).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ink">{o.customer}</p>
        <p className="truncate text-xs text-ink-soft">
          {[o.occasion, o.date, o.guests ? `${o.guests} ${t("pax", "मेहमान")}` : "", o.city].filter(Boolean).join(" · ")}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="font-display text-sm font-semibold text-ink">{money(o.amount)}</span>
        <OrderStatusBadge status={o.status} />
      </div>
    </li>
  );
}

/* ── Home ───────────────────────────────────────────────────────────────── */

function HomePanel({
  name,
  code,
  isVenue,
  roleType,
  roleLabel,
  verified,
  completedCount,
  orders,
  ordersLoaded,
  confirmedCount,
  referredValue,
  payout,
  venues,
  venuesLoading,
  go,
  flash,
}: {
  name: string;
  code: string;
  isVenue: boolean;
  roleType: PartnerRole | null;
  roleLabel: string;
  verified: boolean;
  completedCount: number;
  orders: ReferredOrder[];
  ordersLoaded: boolean;
  confirmedCount: number;
  referredValue: number;
  payout: Payout;
  venues: VenueRecord[];
  venuesLoading: boolean;
  go: (t: Tab) => void;
  flash: (m: string) => void;
}) {
  const { t } = useLang();
  const firstName = name.split(/\s+/)[0];
  const recent = orders.slice(0, 5);
  const liveVenues = venues.filter((v) => v.status !== "Pending" && v.status !== "Hidden").length;
  const pendingVenues = venues.filter((v) => v.status === "Pending").length;

  // The one next step this partner should take, in priority order.
  const nextStep: { title: string; body: string; cta: string; onClick: () => void } = isVenue
    ? venues.length === 0 && !venuesLoading
      ? {
          title: t("List your first venue", "अपना पहला वेन्यू लिस्ट करें"),
          body: t(
            "Add your halls, lawns and rooms with prices and photos. Our team reviews it, then customers can book and pay for it on Bhojpatra.",
            "अपने हॉल, लॉन और कमरे कीमत और फ़ोटो के साथ जोड़ें। हमारी टीम समीक्षा करेगी, फिर ग्राहक Bhojpatra पर इसे बुक और भुगतान कर सकेंगे।",
          ),
          cta: t("Add a venue", "वेन्यू जोड़ें"),
          onClick: () => go("venues"),
        }
      : pendingVenues > 0
        ? {
            title: t("Your venue is under review", "आपका वेन्यू समीक्षा में है"),
            body: t(
              "Our team is checking the details. It goes live on the Venues page as soon as it's approved — you can still edit it meanwhile.",
              "हमारी टीम विवरण जाँच रही है। मंज़ूरी मिलते ही यह वेन्यू पेज पर लाइव होगा — तब तक आप इसे संपादित कर सकते हैं।",
            ),
            cta: t("View my venues", "मेरे वेन्यू देखें"),
            onClick: () => go("venues"),
          }
        : {
            title: t("Keep your listing fresh", "अपनी लिस्टिंग ताज़ा रखें"),
            body: t(
              "Good photos and up-to-date space prices win more bookings. Every booking at your venue is credited to your code.",
              "अच्छी फ़ोटो और सही कीमतें ज़्यादा बुकिंग लाती हैं। आपके वेन्यू की हर बुकिंग आपके कोड में जुड़ती है।",
            ),
            cta: t("Manage venues", "वेन्यू प्रबंधित करें"),
            onClick: () => go("venues"),
          }
    : {
        title: orders.length === 0
          ? t("Share your link to get started", "शुरू करने के लिए अपना लिंक साझा करें")
          : t("Keep sharing, keep earning", "शेयर करते रहें, कमाते रहें"),
        body: t(
          "Send your booking link to anyone planning a feast. Every booking made with it is credited to you.",
          "भोज प्लान करने वाले किसी को भी अपना बुकिंग लिंक भेजें। इससे की गई हर बुकिंग आपके नाम जुड़ती है।",
        ),
        cta: t("Share & Earn", "शेयर करें और कमाएं"),
        onClick: () => go("share"),
      };

  return (
    <div className="space-y-4 lg:space-y-5">
      {/* Welcome hero */}
      <section className="overflow-hidden rounded-card bg-maroon text-cream shadow-card">
        <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[1.4fr_1fr] lg:items-center">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[1.5px] text-cream/80">
              {roleType === "venue" ? "🏛️ " : roleType === "planner" ? "📋 " : "🙋 "}
              {roleLabel}
            </p>
            <h1 className="mt-1.5 font-display text-2xl text-white sm:text-3xl">
              {t(`Namaste, ${firstName}`, `नमस्ते, ${firstName}`)}
            </h1>
            <p className="mt-2 max-w-lg text-sm text-cream/90">
              {isVenue
                ? t(
                    "List your venues, track their bookings and settle your earnings — all in one place.",
                    "अपने वेन्यू लिस्ट करें, बुकिंग ट्रैक करें और अपनी कमाई पाएं — सब एक जगह।",
                  )
                : t(
                    "Refer feasts, track every booking made with your code and settle your earnings.",
                    "भोज रेफ़र करें, अपने कोड से हुई हर बुकिंग ट्रैक करें और अपनी कमाई पाएं।",
                  )}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="inverse" size="sm" onClick={nextStep.onClick} rightIcon={<Icon name="arrow" size={16} />}>
                {nextStep.cta}
              </Button>
              {code && (
                <button
                  type="button"
                  onClick={() => copyText(code).then((ok) => flash(ok ? t("Code copied", "कोड कॉपी हुआ") : t("Couldn't copy", "कॉपी नहीं हुआ")))}
                  className="inline-flex items-center gap-2 rounded-control border border-cream/40 px-3 py-2 text-sm font-bold tracking-wider text-cream hover:bg-white/10"
                >
                  {code}
                  <Icon name="copy" size={14} />
                </button>
              )}
            </div>
          </div>
          <div className="rounded-control border border-cream/25 bg-ink/15 p-4">
            {isVenue ? (
              <div className="grid grid-cols-3 gap-3 text-center">
                <HeroStat label={t("Listed", "लिस्टेड")} value={venuesLoading ? "…" : String(venues.length)} />
                <HeroStat label={t("Live", "लाइव")} value={venuesLoading ? "…" : String(liveVenues)} />
                <HeroStat label={t("In review", "समीक्षा में")} value={venuesLoading ? "…" : String(pendingVenues)} />
              </div>
            ) : verified ? (
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cream text-maroon">
                  <Icon name="check" size={20} />
                </span>
                <div>
                  <p className="text-sm font-bold text-white">{t("Verified Bhojpatra Partner", "सत्यापित Bhojpatra पार्टनर")}</p>
                  <p className="text-xs text-cream/85">{t("Your payouts are unlocked.", "आपके भुगतान अनलॉक हैं।")}</p>
                </div>
              </div>
            ) : (
              <>
                <VerificationProgress completed={completedCount} />
                <p className="mt-2.5 text-xs text-cream/85">
                  {t(
                    `Complete ${VERIFY_THRESHOLD} referred bookings to become a Verified Partner and unlock payouts.`,
                    `सत्यापित पार्टनर बनने और भुगतान अनलॉक करने के लिए ${VERIFY_THRESHOLD} रेफ़र बुकिंग पूरी करें।`,
                  )}
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric
          label={isVenue ? t("Bookings", "बुकिंग") : t("Referrals", "रेफ़रल")}
          value={String(orders.length)}
          sub={isVenue ? t("at your venue", "आपके वेन्यू पर") : t("booked with your code", "आपके कोड से")}
        />
        <Metric label={t("Confirmed", "पुष्ट")} value={String(confirmedCount)} sub={t("confirmed or completed", "पुष्ट या पूर्ण")} />
        <Metric label={t("Booking value", "बुकिंग मूल्य")} value={money(referredValue)} sub={t("all bookings", "सभी बुकिंग")} />
        <Metric
          label={t("Due to you", "आपकी बकाया राशि")}
          value={money(payout.due)}
          sub={payout.due > 0 ? t(`by ${payout.dueDate}`, `${payout.dueDate} तक`) : t("nothing due yet", "अभी कुछ बकाया नहीं")}
          accent
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
        {/* Recent activity */}
        <section className={cn(CARD, "p-4 sm:p-5 lg:col-span-2")}>
          <SectionTitle
            action={
              orders.length > 0 ? (
                <Button variant="ghost" size="sm" onClick={() => go("referrals")}>
                  {t("See all", "सभी देखें")}
                </Button>
              ) : undefined
            }
          >
            {isVenue ? t("Recent bookings", "हाल की बुकिंग") : t("Recent referrals", "हाल के रेफ़रल")}
          </SectionTitle>
          {!ordersLoaded && code ? (
            <div className="mt-4 space-y-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-control bg-cream/30" />
              ))}
            </div>
          ) : recent.length === 0 ? (
            <EmptyState
              className="mt-3 border-0 bg-cream/20 py-8 shadow-none"
              title={isVenue ? t("No bookings yet", "अभी कोई बुकिंग नहीं") : t("No referrals yet", "अभी कोई रेफ़रल नहीं")}
              message={
                isVenue
                  ? t("Bookings at your venue will show up here.", "आपके वेन्यू की बुकिंग यहाँ दिखेंगी।")
                  : t("Bookings made with your link will show up here.", "आपके लिंक से हुई बुकिंग यहाँ दिखेंगी।")
              }
            />
          ) : (
            <ul className="mt-1 divide-y divide-cream/40">
              {recent.map((o) => (
                <OrderRow key={o.id} o={o} />
              ))}
            </ul>
          )}
        </section>

        {/* Next step + payout snapshot */}
        <div className="flex flex-col gap-4 lg:gap-5">
          <section className={cn(CARD, "p-4 sm:p-5")}>
            <p className="text-[11px] font-bold uppercase tracking-wide text-maroon">{t("Next step", "अगला कदम")}</p>
            <h2 className="mt-1 font-sans text-[15px] font-bold text-ink">{nextStep.title}</h2>
            <p className="mt-1.5 text-sm text-ink-soft">{nextStep.body}</p>
            <Button size="sm" className="mt-3.5" onClick={nextStep.onClick} rightIcon={<Icon name="arrow" size={16} />}>
              {nextStep.cta}
            </Button>
          </section>

          <section className={cn(CARD, "p-4 sm:p-5")}>
            <SectionTitle
              action={
                <Button variant="ghost" size="sm" onClick={() => go("payouts")}>
                  {t("Details", "विवरण")}
                </Button>
              }
            >
              {t("Payouts", "भुगतान")}
            </SectionTitle>
            <dl className="mt-2 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-soft">{t("Total earning", "कुल कमाई")}</dt>
                <dd className="font-semibold text-ink">{money(payout.total)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-soft">{t("Active (upcoming events)", "सक्रिय (आगामी इवेंट)")}</dt>
                <dd className="font-semibold text-ink">{money(payout.active)}</dd>
              </div>
              <div className="flex justify-between border-t border-cream/40 pt-2">
                <dt className="font-semibold text-ink">{t("Due now", "अभी बकाया")}</dt>
                <dd className="font-bold text-maroon">{money(payout.due)}</dd>
              </div>
            </dl>
            {!verified && (
              <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-maroon">
                <Icon name="lock" size={14} />
                {t("Unlocks once you're verified", "सत्यापन के बाद अनलॉक होगा")}
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-display text-2xl font-bold text-white">{value}</p>
      <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-cream/85">{label}</p>
    </div>
  );
}

/* ── Share & Earn ───────────────────────────────────────────────────────── */

function SharePanel({
  code,
  name,
  rewardPercent,
  flash,
}: {
  code: string;
  name?: string;
  rewardPercent: number;
  flash: (m: string) => void;
}) {
  const { t } = useLang();
  const link = code ? referralLink(code) : "";
  const message = t(
    `Planning a feast? Book catering, stalls and more on Bhojpatra: ${link}`,
    `भोज की योजना? Bhojpatra पर कैटरिंग, स्टॉल और बहुत कुछ बुक करें: ${link}`,
  );
  const waHref = `https://wa.me/?text=${encodeURIComponent(message)}`;
  const copy = (text: string, ok: string) =>
    copyText(text).then((done) => flash(done ? ok : t("Couldn't copy", "कॉपी नहीं हुआ")));

  const steps = [
    { en: "Share your link or code", hi: "अपना लिंक या कोड शेयर करें", sub: { en: "With friends, clients, anyone planning an event.", hi: "दोस्तों, क्लाइंट्स, किसी भी इवेंट प्लानर के साथ।" } },
    { en: "They book on Bhojpatra", hi: "वे Bhojpatra पर बुक करते हैं", sub: { en: "The booking is tagged to you automatically.", hi: "बुकिंग अपने-आप आपके नाम टैग होती है।" } },
    {
      en: "You earn on completion",
      hi: "पूरा होने पर आप कमाते हैं",
      sub: rewardPercent > 0
        ? { en: `${rewardPercent}% of the booking value, once the event is done.`, hi: `इवेंट पूरा होने पर बुकिंग मूल्य का ${rewardPercent}%।` }
        : { en: "Your commission is paid once the event is done.", hi: "इवेंट पूरा होने पर आपका कमीशन मिलता है।" },
    },
  ];

  return (
    <div className="space-y-4 lg:space-y-5">
      <PanelHeader
        title={t("Share & Earn", "शेयर करें और कमाएं")}
        sub={t(
          "Send your link to anyone planning a feast. When they book with it, the order is credited to you.",
          "भोज प्लान करने वाले किसी को अपना लिंक भेजें। जब वे इससे बुक करेंगे, ऑर्डर आपके नाम जुड़ेगा।",
        )}
      />

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr] lg:gap-5">
        <section className={cn(CARD, "p-4 sm:p-5")}>
          <p className="text-[11px] font-bold uppercase tracking-wide text-ink-soft">{t("Your referral code", "आपका रेफ़रल कोड")}</p>
          <div className="mt-2 flex items-center justify-between gap-3 rounded-control border border-maroon/30 bg-cream/20 px-4 py-3">
            <span className="font-display text-2xl font-bold tracking-wider text-maroon sm:text-3xl">{code || "—"}</span>
            <Button variant="secondary" size="sm" disabled={!code} onClick={() => copy(code, t("Code copied", "कोड कॉपी हुआ"))} leftIcon={<Icon name="copy" size={14} />}>
              {t("Copy", "कॉपी")}
            </Button>
          </div>

          <p className="mt-5 text-[11px] font-bold uppercase tracking-wide text-ink-soft">{t("Your booking link", "आपका बुकिंग लिंक")}</p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              readOnly
              value={link}
              aria-label={t("Your booking link", "आपका बुकिंग लिंक")}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full min-w-0 rounded-control border border-cream/60 bg-cream/10 px-4 py-2.5 text-sm text-ink outline-none sm:flex-1"
            />
            <Button variant="secondary" disabled={!link} onClick={() => copy(link, t("Link copied", "लिंक कॉपी हुआ"))} className="shrink-0">
              {t("Copy link", "लिंक कॉपी करें")}
            </Button>
          </div>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Button href={link ? waHref : undefined} disabled={!link} target="_blank" rel="noopener noreferrer" leftIcon={<span aria-hidden="true">💬</span>} className="sm:flex-1">
              {t("Share on WhatsApp", "WhatsApp पर शेयर करें")}
            </Button>
            <Button
              variant="secondary"
              href={referralPayoutHref(code || "—", name)}
              target="_blank"
              rel="noopener noreferrer"
              className="sm:flex-1"
            >
              {t("Talk to the Bhojpatra team", "Bhojpatra टीम से बात करें")}
            </Button>
          </div>
        </section>

        <section className={cn(CARD, "p-4 sm:p-5")}>
          <SectionTitle>{t("How it works", "यह कैसे काम करता है")}</SectionTitle>
          <ol className="mt-3 space-y-4">
            {steps.map((s, i) => (
              <li key={s.en} className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-maroon text-sm font-bold text-cream">{i + 1}</span>
                <div>
                  <p className="text-sm font-bold text-ink">{t(s.en, s.hi)}</p>
                  <p className="mt-0.5 text-xs text-ink-soft">{t(s.sub.en, s.sub.hi)}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

/* ── Referrals / Bookings ───────────────────────────────────────────────── */

type Filter = "all" | BookingStatus;

function ReferralsPanel({
  orders,
  isVenue,
  onEmptyAction,
}: {
  orders: ReferredOrder[];
  isVenue: boolean;
  onEmptyAction: () => void;
}) {
  const { t } = useLang();
  const [filter, setFilter] = useState<Filter>("all");
  const total = useMemo(() => orders.reduce((s, o) => s + o.amount, 0), [orders]);
  const shown = filter === "all" ? orders : orders.filter((o) => o.status === filter);
  const filters: { id: Filter; en: string; hi: string }[] = [
    { id: "all", en: "All", hi: "सभी" },
    { id: "Pending", en: "Pending", hi: "पेंडिंग" },
    { id: "Confirmed", en: "Confirmed", hi: "पुष्ट" },
    { id: "Completed", en: "Completed", hi: "पूर्ण" },
    { id: "Cancelled", en: "Cancelled", hi: "रद्द" },
  ];
  const countOf = (f: Filter) => (f === "all" ? orders.length : orders.filter((o) => o.status === f).length);

  return (
    <div className="space-y-4">
      <PanelHeader
        title={isVenue ? t("Bookings", "बुकिंग") : t("My Referrals", "मेरे रेफ़रल")}
        sub={
          isVenue
            ? t("Every booking made at your venue.", "आपके वेन्यू पर हुई हर बुकिंग।")
            : t("Every feast booked with your code or link.", "आपके कोड या लिंक से बुक हर भोज।")
        }
        action={
          orders.length > 0 ? (
            <div className="text-right">
              <p className="text-[11px] font-bold uppercase tracking-wide text-ink-soft">{t("Total value", "कुल मूल्य")}</p>
              <p className="font-display text-xl font-bold text-maroon">{money(total)}</p>
            </div>
          ) : undefined
        }
      />

      {orders.length === 0 ? (
        <EmptyState
          title={isVenue ? t("No bookings yet", "अभी कोई बुकिंग नहीं") : t("No referrals yet", "अभी कोई रेफ़रल नहीं")}
          message={
            isVenue
              ? t("Once your venue is live, its bookings show up here.", "आपका वेन्यू लाइव होते ही उसकी बुकिंग यहाँ दिखेंगी।")
              : t("Share your link or code — referred bookings show up here.", "अपना लिंक या कोड साझा करें — रेफ़र की गई बुकिंग यहाँ दिखेंगी।")
          }
          action={
            <Button size="sm" onClick={onEmptyAction}>
              {isVenue ? t("Manage venues", "वेन्यू प्रबंधित करें") : t("Share & Earn", "शेयर करें और कमाएं")}
            </Button>
          }
        />
      ) : (
        <>
          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            {filters.map((f) => {
              const on = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  aria-pressed={on}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors",
                    on ? "border-maroon bg-maroon text-cream" : "border-cream/60 bg-white text-ink-soft hover:bg-cream/20",
                  )}
                >
                  {t(f.en, f.hi)}
                  <span className={cn("text-[11px]", on ? "text-cream/85" : "text-ink-soft")}>{countOf(f.id)}</span>
                </button>
              );
            })}
          </div>

          <section className={cn(CARD, "overflow-hidden")}>
            <div className="hidden grid-cols-12 gap-3 border-b border-cream/40 bg-cream/15 px-5 py-3 text-[11px] font-bold uppercase tracking-wide text-ink-soft md:grid">
              <span className="col-span-4">{t("Customer", "ग्राहक")}</span>
              <span className="col-span-3">{t("Occasion", "अवसर")}</span>
              <span className="col-span-2">{t("Date", "तारीख")}</span>
              <span className="col-span-2 text-right">{t("Value", "मूल्य")}</span>
              <span className="col-span-1 text-right">{t("Status", "स्थिति")}</span>
            </div>
            {shown.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-soft">{t("Nothing here.", "यहाँ कुछ नहीं।")}</p>
            ) : (
              <>
                {/* Phone: compact rows */}
                <ul className="divide-y divide-cream/40 px-4 md:hidden">
                  {shown.map((o) => (
                    <OrderRow key={o.id} o={o} />
                  ))}
                </ul>
                {/* Desktop: table */}
                <ul className="hidden divide-y divide-cream/40 md:block">
                  {shown.map((o) => (
                    <li key={o.id} className="grid grid-cols-12 items-center gap-3 px-5 py-3.5">
                      <div className="col-span-4 min-w-0">
                        <p className="truncate font-semibold text-ink">{o.customer}</p>
                        <p className="text-xs text-ink-soft">{o.id}</p>
                      </div>
                      <span className="col-span-3 truncate text-sm text-ink-soft">
                        {o.occasion} · {o.city}
                      </span>
                      <span className="col-span-2 text-sm text-ink-soft">{o.date}</span>
                      <span className="col-span-2 text-right font-display font-semibold text-ink">{money(o.amount)}</span>
                      <span className="col-span-1 justify-self-end">
                        <OrderStatusBadge status={o.status} />
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}

/* ── Payouts ────────────────────────────────────────────────────────────── */

function PayoutsPanel({
  code,
  name,
  isVenue,
  verified,
  completedCount,
  rewardPercent,
  payout,
}: {
  code: string;
  name?: string;
  isVenue: boolean;
  verified: boolean;
  completedCount: number;
  rewardPercent: number;
  payout: Payout;
}) {
  const { t } = useLang();
  return (
    <div className="space-y-4 lg:space-y-5">
      <PanelHeader
        title={t("Payouts", "भुगतान")}
        sub={
          isVenue
            ? t(
                "Send your venue bookings through Bhojpatra and get instant-payout partner benefits.",
                "अपनी वेन्यू बुकिंग Bhojpatra से भेजें और तुरंत भुगतान पार्टनर लाभ पाएं।",
              )
            : rewardPercent > 0
              ? t(
                  `You earn ${rewardPercent}% of the value of every referred booking once the event is completed.`,
                  `इवेंट पूरा होने पर आप हर रेफ़र बुकिंग के मूल्य का ${rewardPercent}% कमाते हैं।`,
                )
              : t(
                  "Your commission is calculated on confirmed bookings and paid once the event is completed.",
                  "आपका कमीशन पुष्ट बुकिंग पर तय होता है और इवेंट पूरा होने पर मिलता है।",
                )
        }
        action={!isVenue ? <VerifyBadge verified={verified} /> : undefined}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label={t("Total earning", "कुल कमाई")} value={money(payout.total)} />
        <Metric label={t("Active payout", "सक्रिय भुगतान")} value={money(payout.active)} sub={t("confirmed, event upcoming", "पुष्ट, इवेंट आगामी")} />
        <Metric label={t("Due amount", "बकाया राशि")} value={money(payout.due)} sub={t("event completed", "इवेंट पूरा")} accent />
        <Metric label={t("Due date", "भुगतान तिथि")} value={payout.dueDate} />
      </div>

      {!isVenue && !verified && (
        <section className={cn(CARD, "p-4 sm:p-5")}>
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cream/40 text-maroon">
              <Icon name="lock" size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-ink">{t("Payouts are locked for now", "भुगतान अभी लॉक हैं")}</p>
              <p className="mt-0.5 text-sm text-ink-soft">
                {t(
                  `Complete ${VERIFY_THRESHOLD} referred bookings to become a Verified Bhojpatra Partner. Your earnings keep adding up meanwhile.`,
                  `सत्यापित Bhojpatra पार्टनर बनने के लिए ${VERIFY_THRESHOLD} रेफ़र बुकिंग पूरी करें। तब तक आपकी कमाई जुड़ती रहती है।`,
                )}
              </p>
              <div className="mt-3">
                <VerificationProgress completed={completedCount} onLight />
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="rounded-card border border-maroon/30 bg-maroon-soft/30 p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-sans text-[15px] font-bold text-ink">{t("Settle your payout", "अपना भुगतान पाएं")}</h2>
            <p className="mt-1 max-w-xl text-sm text-ink-soft">
              {!verified
                ? t(
                    "Payouts unlock once you're a Verified Bhojpatra Partner.",
                    "पेआउट तब अनलॉक होगा जब आप सत्यापित Bhojpatra पार्टनर बनेंगे।",
                  )
                : payout.due > 0
                  ? t(
                      `Your due amount settles by ${payout.dueDate}. Message the Bhojpatra team on WhatsApp to withdraw.`,
                      `आपकी बकाया राशि ${payout.dueDate} तक सेटल होगी। निकालने के लिए WhatsApp पर Bhojpatra टीम को संदेश भेजें।`,
                    )
                  : t(
                      "Confirmed bookings become payable the moment the event completes.",
                      "इवेंट पूरा होते ही पुष्ट बुकिंग भुगतान-योग्य हो जाती है।",
                    )}
            </p>
          </div>
          <Button
            href={verified ? referralPayoutHref(code || "—", name) : undefined}
            disabled={!verified}
            target="_blank"
            rel="noopener noreferrer"
            leftIcon={verified ? <span aria-hidden="true">💬</span> : <Icon name="lock" size={16} />}
            className="w-full shrink-0 sm:w-auto"
          >
            {verified ? t("Settle on WhatsApp", "WhatsApp पर पाएं") : t("Payouts locked", "पेआउट लॉक")}
          </Button>
        </div>
      </section>

      <section className={cn(CARD, "p-4 sm:p-5")}>
        <SectionTitle>{t("How payouts work", "भुगतान कैसे होता है")}</SectionTitle>
        <ol className="mt-3 grid gap-3 sm:grid-cols-3">
          {[
            {
              en: "Booking confirmed",
              hi: "बुकिंग पुष्ट",
              sub: { en: "Counts toward your active payout.", hi: "आपके सक्रिय भुगतान में जुड़ती है।" },
            },
            {
              en: "Event completed",
              hi: "इवेंट पूरा",
              sub: { en: "Moves to your due amount.", hi: "आपकी बकाया राशि में आ जाती है।" },
            },
            {
              en: "Settled to you",
              hi: "आपको भुगतान",
              sub: { en: "Paid out by the Bhojpatra team.", hi: "Bhojpatra टीम द्वारा भुगतान।" },
            },
          ].map((s, i) => (
            <li key={s.en} className="rounded-control border border-cream/50 bg-cream/10 p-3.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-maroon text-xs font-bold text-cream">{i + 1}</span>
              <p className="mt-2 text-sm font-bold text-ink">{t(s.en, s.hi)}</p>
              <p className="mt-0.5 text-xs text-ink-soft">{t(s.sub.en, s.sub.hi)}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
