"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { headerNavLinks, navLinks } from "@/lib/data";
import { useLang } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import AccountMenuPanel from "./AccountMenuPanel";
import MobileTabBar from "./MobileTabBar";
import PartnerMenuPanel from "./PartnerMenuPanel";
import SearchAssistant from "./SearchAssistant";
import { AppLocationBar } from "@/components/ui";
import { useWishlist } from "@/lib/wishlist";
import { useCartEntries } from "@/lib/cart";

/** Header icon link with an optional count badge (Wishlist, Cart). */
function HeaderIconLink({
  href,
  label,
  count,
  compact = false,
  children,
}: {
  href: string;
  label: string;
  count: number;
  compact?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={count > 0 ? `${label} (${count})` : label}
      title={label}
      className={
        "relative flex shrink-0 items-center justify-center rounded-full text-maroon transition-colors hover:bg-cream/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon " +
        "h-8 w-8"
      }
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
      {count > 0 && (
        <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-maroon px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </Link>
  );
}

const HEART_PATH = "M12 20.5s-7.5-4.6-9.2-9.4C1.6 7.6 3.9 4.5 7.2 4.5c2 0 3.6 1.1 4.8 2.8 1.2-1.7 2.8-2.8 4.8-2.8 3.3 0 5.6 3.1 4.4 6.6-1.7 4.8-9.2 9.4-9.2 9.4Z";

/** Wishlist + Cart icons, shared by the phone app bar and the desktop bar. */
function HeaderSavedActions({ compact = false }: { compact?: boolean }) {
  const { t } = useLang();
  const pathname = usePathname();
  const { count: saved } = useWishlist();
  const cart = useCartEntries(pathname);
  return (
    <>
      <HeaderIconLink href="/wishlist" label={t("Wishlist", "विशलिस्ट")} count={saved} compact={compact}>
        <path d={HEART_PATH} />
      </HeaderIconLink>
      <HeaderIconLink href="/cart" label={t("Cart", "कार्ट")} count={cart.length} compact={compact}>
        <path d="M3 4h2.2l2.1 10.4a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.2L20.5 8H6.1" />
        <circle cx="9.5" cy="19.5" r="1.2" />
        <circle cx="17" cy="19.5" r="1.2" />
      </HeaderIconLink>
    </>
  );
}

function LogoMark() {
  const { t } = useLang();
  return (
    <Link
      href="/"
      className="focus-ring flex shrink-0 items-center gap-1 rounded-xl transition-transform duration-200 hover:scale-[1.02] sm:gap-1.5"
      aria-label="Bhojpatra home"
    >
      {/* Icon cropped live from the lockup PNG so the two-tone mark stays pixel-identical */}
      <span className="block h-[50px] w-[47px] overflow-hidden max-[359px]:h-[44px] max-[359px]:w-[41px] lg:h-[64px] lg:w-[60px]">
        <Image
          src="/bhojpatra-logo.png"
          alt=""
          width={894}
          height={226}
          priority
          className="h-full w-auto max-w-none"
        />
      </span>
      {/* Wordmark + tagline column matches the icon height exactly */}
      <span className="flex h-[50px] flex-col justify-between py-[2px] max-[359px]:h-[44px] lg:h-[64px]">
        <span className="font-display text-[30px] leading-none text-maroon max-[359px]:text-[26px] lg:text-[39px]">
          bhojpatra
        </span>
        <span className="font-sans text-[9px] leading-none tracking-[0.08em] text-maroon lg:text-[12px]">
          {t("Feast Booking Platform", "भोज बुकिंग प्लेटफॉर्म")}
        </span>
      </span>
    </Link>
  );
}

/**
 * Desktop header profile menu — avatar pill → AccountMenuPanel.
 * Mobile account lives in the bottom tab bar.
 */
function ProfileMenu({ onLight = false }: { onLight?: boolean }) {
  const { t } = useLang();
  const session = useSession();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const name = session?.name?.trim();
  const typeLabel = session
    ? session.type === "vendor"
      ? t("Vendor", "वेंडर")
      : session.type === "partner"
        ? t("Partner", "पार्टनर")
        : t("Customer", "ग्राहक")
    : "";
  const displayName = name || typeLabel || t("Account", "अकाउंट");
  const initial = displayName.charAt(0).toUpperCase();

  // Logged out: one clear call to action instead of an anonymous avatar.
  if (!session) {
    return (
      <Link
        href="/login"
        className="focus-ring inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full bg-maroon px-4 text-[12px] font-semibold tracking-[0.2px] text-white shadow-soft transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-95"
      >
        {t("Login", "लॉगिन")}
      </Link>
    );
  }

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("Account menu", "अकाउंट मेन्यू")}
        className={
          "focus-ring flex items-center gap-1.5 rounded-full p-0.5 pr-2 text-sm font-medium transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.02] active:translate-y-0 active:scale-95 " +
          (onLight
            ? "border border-maroon/10 bg-white text-ink shadow-soft hover:border-maroon/20 hover:bg-cream/30"
            : "border border-white/20 bg-white/15 text-white hover:border-white/30 hover:bg-white/25")
        }
      >
        <span
          className={
            "flex h-7 w-7 items-center justify-center rounded-full " +
            (onLight
              ? "bg-maroon text-cream"
              : "bg-white text-maroon ring-1 ring-white/30")
          }
        >
          {session ? (
            <span className="text-xs font-semibold">{initial}</span>
          ) : (
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="8" r="3.5" />
              <path d="M5.5 19.5a6.5 6.5 0 0 1 13 0" />
            </svg>
          )}
        </span>
        <span className={"max-w-[9rem] truncate " + (onLight ? "hidden" : "")}>
          {session ? displayName : t("Account", "अकाउंट")}
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 12 12"
          className={"h-3 w-3 transition-transform duration-200 " + (open ? "-rotate-180" : "")}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="M3 4.5 6 7.5 9 4.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-60">
          <AccountMenuPanel onClose={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}

/**
 * Sticky app chrome — Swiggy/Zomato style on mobile (location + logo),
 * desktop keeps full nav. Bottom tabs render via MobileTabBar.
 *
 * On home the bar overlays the hero (transparent + soft scrim) so the first
 * viewport is one continuous composition — no solid white slab.
 */
export type NavLink = (typeof navLinks)[number];

/**
 * `links` overrides the desktop nav (headerNavLinks by default). Phones use
 * the bottom tab bar, which carries the same sections.
 */
export default function Header({ links }: { links?: NavLink[] }) {
  const nav = links ?? headerNavLinks;
  const { lang } = useLang();
  const pathname = usePathname();
  const isHome = pathname === "/" || pathname === "/ui-backup";
  // Pages whose full-bleed hero runs up under the floating header (no gap).
  const overlayHeader =
    isHome || ["/catering", "/baina-gifts", "/event-venues", "/partners"].includes(pathname);
  const session = useSession();
  const [scrolled, setScrolled] = useState(false);
  const [visible, setVisible] = useState(true);
  const prevScrollY = useRef(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  // Ctrl/⌘ K opens the search + assistant from anywhere.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    prevScrollY.current = typeof window !== "undefined" ? window.scrollY : 0;
    setVisible(true);
    setScrolled(window.scrollY > 24);

    const threshold = 12; // Minimum scroll delta before toggling
    const topBuffer = 50;  // Always show when within 50px of page top

    const onScroll = () => {
      const currentScrollY = window.scrollY;
      setScrolled(currentScrollY > 24);

      if (currentScrollY <= topBuffer) {
        setVisible(true);
        prevScrollY.current = currentScrollY;
        return;
      }

      const delta = currentScrollY - prevScrollY.current;

      if (Math.abs(delta) < threshold) {
        return;
      }

      if (delta > 0) {
        // Scrolling DOWN -> hide top bar
        setVisible(false);
      } else {
        // Scrolling UP -> show top bar
        setVisible(true);
      }

      prevScrollY.current = currentScrollY;
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      if (visible) {
        document.documentElement.classList.remove("header-hidden");
      } else {
        document.documentElement.classList.add("header-hidden");
      }
    }
  }, [visible]);

  useEffect(() => {
    return () => {
      if (typeof document !== "undefined") {
        document.documentElement.classList.remove("header-hidden");
      }
    };
  }, []);

  /* Detail / AppBar screens skip the location chrome. */
  const isDetail =
    /^\/(vendors|venues|baina-box)\/[^/]+/.test(pathname) ||
    pathname.startsWith("/bookings/invoice") ||
    pathname === "/compare" ||
    pathname === "/contact" ||
    pathname === "/dashboard" ||
    pathname.startsWith("/partner/dashboard");

  const navSurface =
    "border border-white/60 shadow-[0_12px_40px_rgba(0,0,0,0.25)] backdrop-blur-[20px] transition-[background-color,border-color,box-shadow] duration-300 " +
    (scrolled ? "bg-white/80" : "bg-white/65");

  const isNavActive = (href: string) =>
    href === "/" ? isHome : pathname === href || pathname.startsWith(`${href}/`);
  // A service heading stays highlighted on any page its drop-down leads to
  // (e.g. Catering on /vendors), not just on its own landing page.
  const isSectionActive = (link: NavLink): boolean =>
    isNavActive(link.href) ||
    (link.items ?? []).some((item) => {
      const path = item.href.split("?")[0];
      // /services is the all-services hub (catering, venues, baina,
      // essentials), so it must not light up the Catering heading it sits under.
      return (
        path !== "/" &&
        path !== "/contact" &&
        path !== "/services" &&
        isNavActive(path)
      );
    });

  return (
    <>
      <header
        className={
          (overlayHeader ? "fixed " : "sticky ") +
          "inset-x-0 top-[calc(20px+var(--safe-top))] z-50 transition-transform duration-300 ease-in-out " +
          (visible ? "translate-y-0" : "-translate-y-[200%]")
        }
      >
        {/* Mobile app bar — location + mark (hidden on detail; AppBar takes over) */}
        {!isDetail && (
          <div
            className={
              "animate-fade mx-4 flex h-[58px] items-center justify-between gap-5 max-[359px]:gap-2 rounded-[16px] pl-3.5 pr-2.5 max-[389px]:mx-2.5 max-[389px]:pl-2.5 max-[389px]:pr-1.5 lg:hidden " +
              navSurface
            }
          >
            <div className="flex min-w-0 items-center gap-1">

              <LogoMark />
            </div>
            {/* Search · location (pin only) · account, as on desktop. */}
            <div className="flex shrink-0 items-center [&>a]:!h-7 [&>a]:!w-7 [&>button]:!h-7 [&>button]:!w-7">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-haspopup="dialog"
                aria-label={lang === "hi" ? "खोजें या असिस्टेंट से पूछें" : "Search or ask the assistant"}
                className="flex h-8 w-8 items-center justify-center rounded-full text-maroon hover:bg-cream/50 focus-visible:outline-2 focus-visible:outline-maroon"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
              </button>
              <HeaderSavedActions compact />
              <AppLocationBar compact bare onDark={false} className="h-8 w-8 shrink-0 justify-center" labelClassName="hidden" />
              <Link
                // `/account` itself has no page — open the profile.
                href={session ? "/account/profile" : "/login"}
                aria-label={
                  session
                    ? lang === "hi" ? "अकाउंट" : "Account"
                    : lang === "hi" ? "लॉगिन / साइन अप" : "Login / Sign Up"
                }
                className="flex h-8 w-8 items-center justify-center rounded-full text-maroon focus-visible:outline-2 focus-visible:outline-maroon"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-maroon text-white">
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[15px] w-[15px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
                    <circle cx="12" cy="8" r="3.5" />
                    <path d="M5.5 19.5a6.5 6.5 0 0 1 13 0" />
                  </svg>
                </span>
              </Link>
            </div>
          </div>
        )}

        {/* Desktop nav bar */}
        <div
          className={
            "animate-fade relative mx-auto hidden h-[68px] w-[calc(100%-40px)] max-w-[1240px] grid-cols-[1fr_auto_1fr] items-center gap-6 rounded-[18px] px-7 lg:grid " +
            navSurface
          }
        >
          <div className="flex min-w-0 items-center justify-self-start">
            <LogoMark />
          </div>

          <nav className="flex items-center justify-center gap-5 xl:gap-8">
            {/* Home is dropped on desktop — the logo already links home. */}
            {nav.filter((link) => link.href !== "/").map((link) => {
              const active = isSectionActive(link);
              return (
                <div key={link.label} className="group relative">
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={
                      "flex items-center gap-0.5 whitespace-nowrap py-2 text-[12px] font-medium xl:gap-1 xl:text-[13px] tracking-[0.3px] transition-colors duration-200 " +
                      (active ? "text-maroon" : "text-ink hover:text-maroon")
                    }
                  >
                    {/* Underline sits on the label only, not under the chevron. */}
                    <span
                      className={
                        "relative after:absolute after:inset-x-0 after:-bottom-2.5 after:h-px after:origin-left after:bg-maroon after:transition-transform after:duration-200 " +
                        (active ? "after:scale-x-100" : "after:scale-x-0 group-hover:after:scale-x-100")
                      }
                    >
                      {lang === "hi" ? link.labelHi : link.label}
                    </span>
                    {link.hasDropdown && (
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 12 12"
                        className="h-3 w-3 transition-transform duration-200 group-hover:-rotate-180"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                      >
                        <path d="M3 4.5 6 7.5 9 4.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </Link>

                  {link.items && (
                    <div className="invisible absolute left-1/2 top-full z-50 w-80 -translate-x-1/2 translate-y-2 pt-5 opacity-0 transition-all duration-200 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">
                      <PartnerMenuPanel items={link.items} heading={link.label} headingHi={link.labelHi} />
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <div className="flex items-center justify-self-end gap-1">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-haspopup="dialog"
              aria-label={lang === "hi" ? "खोजें या असिस्टेंट से पूछें" : "Search or ask the assistant"}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-maroon transition-colors hover:bg-cream/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </button>
            <HeaderSavedActions />
            <AppLocationBar
              compact
              onDark={false}
              bare
              className="hidden h-8 w-8 shrink-0 justify-center lg:flex"
              labelClassName="hidden"
              labelText={lang === "hi" ? "वेन्यू" : "Venue"}
            />
            <span
              aria-hidden="true"
              className="mx-1.5 hidden h-5 w-px shrink-0 bg-maroon/15 lg:block"
            />
            <ProfileMenu onLight />
          </div>
        </div>
      </header>

      <MobileTabBar />
      <SearchAssistant open={searchOpen} onClose={closeSearch} />
    </>
  );
}
