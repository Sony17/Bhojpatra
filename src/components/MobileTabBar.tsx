"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n";
import { setAccountMenuState } from "@/lib/accountMenu";
import PartnerMenuPanel from "./PartnerMenuPanel";
import { headerNavLinks } from "@/lib/data";

/** Same Partner menu as the header (Explore Caterers first). */
const partnerItems = headerNavLinks.find((l) => l.href === "/landing/partners")?.items;

/** App-style bottom tabs — always visible, active state highlighted.
 *  The service sections (Catering, Venues, Baina, Essentials, Partner menu);
 *  Account lives in the mobile top bar. */
const tabs: { label: string; labelHi: string; href: string; icon: React.ReactNode; also?: string[] }[] = [
  {
    label: "Home",
    labelHi: "होम",
    href: "/",
    icon: <path d="M4 11.5 12 4l8 7.5M6 10v9h12v-9M9.5 19v-5h5v5" />,
  },
  {
    label: "Catering",
    labelHi: "कैटरिंग",
    href: "/landing/catering",
    also: ["/book", "/vendors", "/service-packages"],
    icon: (
      <>
        <path d="M5 3v6a2 2 0 0 0 2 2 2 2 0 0 0 2-2V3" />
        <path d="M7 11v10" />
        <path d="M19 14V3a4 4 0 0 0-4 4v5a2 2 0 0 0 2 2h2Zm0 0v7" />
      </>
    ),
  },
  {
    label: "Venues",
    labelHi: "वेन्यू",
    href: "/venues",
    icon: (
      <>
        <path d="M5 20V6.5L12 4l7 2.5V20" />
        <path d="M3.5 20h17M9 20v-4h6v4M9 9h1.5M13.5 9H15M9 12.5h1.5M13.5 12.5H15" />
      </>
    ),
  },
  {
    label: "Baina",
    labelHi: "बैना",
    href: "/baina-box",
    icon: (
      <>
        <rect x="3.5" y="8" width="17" height="4" rx="1" />
        <path d="M5 12v8.5h14V12M12 8v12.5M12 8c-1.5-3-5-3.5-5-1.2C7 8 9 8 12 8Zm0 0c1.5-3 5-3.5 5-1.2C17 8 15 8 12 8Z" />
      </>
    ),
  },
  {
    label: "Essentials",
    labelHi: "ज़रूरी",
    href: "/categories",
    also: ["/services"],
    icon: <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />,
  },
];

function tabActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function MobileTabBar() {
  const pathname = usePathname();
  const { t, lang } = useLang();
  // One popup at a time — opening a tab's menu hides whichever is already open.
  const [openMenu, setOpenMenu] = useState<"partner" | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    function onPointerDown(e: PointerEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenMenu(null);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu]);

  useEffect(() => {
    if (openMenu && popupRef.current) {
      setAccountMenuState(true, popupRef.current.offsetHeight);
    } else {
      setAccountMenuState(false);
    }
  }, [openMenu]);

  useEffect(() => () => setAccountMenuState(false), []);

  return (
    <nav
      ref={navRef}
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-maroon/8 bg-white/96 pb-[var(--safe-bottom)] shadow-pop-up backdrop-blur-xl lg:hidden"
    >
      {openMenu === "partner" && (
        <div
          ref={popupRef}
          className="absolute bottom-full right-3 z-50 mb-2 w-80 max-w-[calc(100vw-1.5rem)]"
        >
          <PartnerMenuPanel items={partnerItems} onClose={() => setOpenMenu(null)} />
        </div>
      )}


      <ul className="mx-auto flex max-w-lg items-stretch justify-around px-1">
        {tabs.map((tab) => {
          const active = [tab.href, ...(tab.also ?? [])].some((h) => tabActive(pathname, h));
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                onClick={() => setOpenMenu(null)}
                aria-current={active ? "page" : undefined}
                className={
                  "focus-ring tap relative flex min-h-12 flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold transition duration-200 active:scale-95 touch-manipulation " +
                  (active ? "text-maroon" : "text-ink/55 hover:text-maroon")
                }
              >
                {active && (
                  <span
                    aria-hidden
                    className="absolute top-0 h-0.5 w-8 rounded-full bg-maroon"
                  />
                )}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-[22px] w-[22px]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={active ? "2" : "1.6"}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {tab.icon}
                </svg>
                {lang === "hi" ? tab.labelHi : tab.label}
              </Link>
            </li>
          );
        })}

        <li className="flex-1">
          <button
            type="button"
            onClick={() => setOpenMenu((v) => (v === "partner" ? null : "partner"))}
            aria-haspopup="menu"
            aria-expanded={openMenu === "partner"}
            className={`focus-ring tap relative flex min-h-12 w-full flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold transition duration-200 active:scale-95 touch-manipulation ${
              openMenu === "partner" ? "text-maroon" : "text-ink/55 hover:text-maroon"
            }`}
          >
            {openMenu === "partner" && (
              <span
                aria-hidden
                className="absolute top-0 h-0.5 w-8 rounded-full bg-maroon"
              />
            )}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-[22px] w-[22px]"
              fill="none"
              stroke="currentColor"
              strokeWidth={openMenu === "partner" ? "2" : "1.6"}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="9" cy="8.5" r="3" />
              <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
              <path d="M15.5 5.8a3 3 0 0 1 0 5.4M17.5 13.9a5.5 5.5 0 0 1 3 5.1" />
            </svg>
            {t("Partner", "पार्टनर")}
          </button>
        </li>

      </ul>
    </nav>
  );
}
