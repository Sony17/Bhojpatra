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
import MobileNavDrawer from "./MobileNavDrawer";
import { AppLocationBar } from "@/components/ui";

function LogoMark() {
  const { t } = useLang();
  return (
    <Link
      href="/"
      className="focus-ring flex shrink-0 items-center gap-1 rounded-xl transition-transform duration-200 hover:scale-[1.02] sm:gap-1.5"
      aria-label="Bhojpatra home"
    >
      {/* Icon cropped live from the lockup PNG so the two-tone mark stays pixel-identical */}
      <span className="block h-[43px] w-[40px] overflow-hidden sm:h-[53px] sm:w-[50px] lg:h-[58px] lg:w-[54px]">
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
      <span className="flex h-[43px] flex-col justify-between py-[2px] sm:h-[53px] lg:h-[58px]">
        <span className="font-display text-[26px] leading-none text-maroon sm:text-[32px] lg:text-[35px]">
          bhojpatra
        </span>
        <span className="font-sans text-[9px] leading-none tracking-[0.08em] text-maroon lg:text-[11px]">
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

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("Account menu", "अकाउंट मेन्यू")}
        className={
          "focus-ring flex min-h-11 items-center gap-2.5 rounded-full py-1 pl-1 pr-3.5 text-sm font-medium transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.02] active:translate-y-0 active:scale-95 " +
          (onLight
            ? "border border-maroon/10 bg-white text-ink shadow-soft hover:border-maroon/20 hover:bg-cream/30"
            : "border border-white/20 bg-white/15 text-white hover:border-white/30 hover:bg-white/25")
        }
      >
        <span
          className={
            "flex h-8 w-8 items-center justify-center rounded-full " +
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
        <span className={"max-w-[9rem] truncate " + (onLight ? "hidden xl:inline" : "")}>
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
  const isHome = pathname === "/" || pathname === "/home-recreate" || pathname === "/ui-backup";
  const session = useSession();
  // Phone ☰ menu (MobileNavDrawer).
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const [scrolled, setScrolled] = useState(false);
  const [visible, setVisible] = useState(true);
  const prevScrollY = useRef(0);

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
    pathname === "/about" ||
    pathname === "/careers" ||
    pathname === "/terms" ||
    pathname === "/refund" ||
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
      return path !== "/" && path !== "/contact" && isNavActive(path);
    });

  return (
    <>
      <header
        className={
          (isHome ? "fixed " : "sticky ") +
          "inset-x-0 top-[calc(20px+var(--safe-top))] z-50 transition-transform duration-300 ease-in-out " +
          (visible ? "translate-y-0" : "-translate-y-[200%]")
        }
      >
        {/* Light top veil blends the floating white glass into the hero. */}
        {isHome && (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-40 bg-gradient-to-b from-white/70 via-cream/25 to-transparent"
          />
        )}

        {/* Mobile app bar — location + mark (hidden on detail; AppBar takes over) */}
        {!isDetail && (
          <div
            className={
              "animate-fade mx-4 flex h-16 items-center justify-between gap-2 rounded-[18px] px-4 max-[389px]:mx-2.5 max-[389px]:px-2.5 lg:hidden " +
              navSurface
            }
          >
            <div className="flex min-w-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label={lang === "hi" ? "मेन्यू खोलें" : "Open menu"}
                aria-expanded={menuOpen}
                className="-ml-2 flex h-10 w-10 shrink-0 max-[389px]:-ml-1 max-[389px]:w-8 items-center justify-center rounded-full text-maroon hover:bg-cream/50 focus-visible:outline-2 focus-visible:outline-maroon"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              </button>
              <LogoMark />
            </div>
            {/* Search · location (pin only) · account, as on desktop. */}
            <div className="flex shrink-0 items-center gap-1 max-[389px]:gap-0">
              <Link
                href="/vendors"
                aria-label={lang === "hi" ? "खोजें" : "Search caterers, stalls and more"}
                className="flex h-10 w-10 items-center justify-center rounded-full text-maroon hover:bg-cream/50 focus-visible:outline-2 focus-visible:outline-maroon max-[389px]:h-9 max-[389px]:w-9"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
              </Link>
              <AppLocationBar compact onDark={false} className="shrink-0" labelClassName="hidden" />
              <Link
                href={session ? "/account" : "/login"}
                aria-label={lang === "hi" ? "अकाउंट" : "Account"}
                className="flex h-10 w-10 items-center justify-center rounded-full text-maroon hover:bg-cream/50 focus-visible:outline-2 focus-visible:outline-maroon max-[389px]:h-9 max-[389px]:w-9"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-maroon text-white">
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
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
            "animate-fade relative mx-auto hidden h-[72px] w-[calc(100%-40px)] max-w-[1240px] items-center rounded-[18px] px-6 lg:flex " +
            navSurface
          }
        >
          <div className="flex shrink-0 items-center">
            <LogoMark />
          </div>

          <nav className="flex min-w-0 flex-1 items-center justify-center gap-4 px-3 xl:gap-7">
            {nav.map((link) => {
              const active = isSectionActive(link);
              return (
                <div key={link.label} className="group relative">
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={
                      "relative flex items-center gap-1 whitespace-nowrap py-2 text-[14px] font-medium xl:gap-1.5 xl:text-[15px] tracking-[0.3px] transition-colors duration-200 after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:transition-transform after:duration-200 " +
                      (active
                        ? "text-maroon after:scale-x-100 after:bg-maroon"
                        : "text-ink after:scale-x-0 after:bg-maroon hover:text-maroon hover:after:scale-x-100")
                    }
                  >
                    {lang === "hi" ? link.labelHi : link.label}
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
                      <PartnerMenuPanel items={link.items} />
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center justify-end gap-2 xl:gap-3">
            <Link
              href="/vendors"
              aria-label={lang === "hi" ? "खोजें" : "Search caterers, stalls and more"}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-maroon transition-colors hover:bg-cream/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </Link>
            <AppLocationBar
              compact
              onDark={false}
              className="hidden min-w-0 lg:flex xl:max-w-[11rem]"
              labelClassName="hidden xl:flex"
            />
            <span
              aria-hidden="true"
              className="hidden h-8 w-px shrink-0 bg-maroon/10 lg:block"
            />
            <ProfileMenu onLight />
          </div>
        </div>
      </header>

      <MobileNavDrawer open={menuOpen} onClose={closeMenu} isActive={isSectionActive} />
      <MobileTabBar />
    </>
  );
}
