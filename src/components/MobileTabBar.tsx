"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n";
import { setAccountMenuState } from "@/lib/accountMenu";
import PartnerMenuPanel from "./PartnerMenuPanel";
import { headerNavLinks } from "@/lib/data";
import { CHAT_STATE_EVENT, toggleChat } from "@/lib/chatLauncher";

/** Sub-options for a tab, from the same list as the header drop-downs. */
const menuItems = (sectionHref: string) =>
  headerNavLinks.find((l) => l.href === sectionHref)?.items;
const PARTNER_SECTION = "/landing/partners";

/** App-style bottom tabs — always visible, active state highlighted.
 *  The service sections (Catering, Venues, Baina, Essentials, Partner menu);
 *  Account lives in the mobile top bar. */
const tabs: {
  label: string;
  labelHi: string;
  href: string;
  icon: React.ReactNode;
  also?: string[];
  /** Header section whose sub-options this tab opens (instead of navigating). */
  section?: string;
}[] = [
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
    section: "/landing/catering",
    also: ["/book", "/vendors", "/services"],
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
    section: "/landing/venues",
    also: ["/landing/venues"],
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
    section: "/landing/baina-gifts",
    also: ["/landing/baina-gifts"],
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
    href: "/event-essentials",
    // Opens the header's Essentials menu (Event Essentials, Service Packages).
    section: "/event-essentials",
    also: ["/categories", "/service-packages"],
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
  // Holds the open section's href (a key of headerNavLinks).
  const [openMenu, setOpenMenu] = useState<string | null>(null);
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

  // Mirror the chat panel's open state so the centre button can show ×.
  const [chatOpen, setChatOpen] = useState(false);
  useEffect(() => {
    const onState = (e: Event) => setChatOpen((e as CustomEvent<boolean>).detail);
    window.addEventListener(CHAT_STATE_EVENT, onState);
    return () => window.removeEventListener(CHAT_STATE_EVENT, onState);
  }, []);

  return (
    <nav
      ref={navRef}
      aria-label="Primary"
      className="mobile-tab-bar fixed inset-x-0 bottom-0 z-50 border-t border-maroon/8 bg-white/96 pb-[var(--safe-bottom)] shadow-pop-up backdrop-blur-xl lg:hidden"
    >
      {openMenu && menuItems(openMenu) && (
        <div
          ref={popupRef}
          className={
            "absolute bottom-full z-50 mb-2 w-80 max-w-[calc(100vw-1.5rem)] " +
            (openMenu === PARTNER_SECTION ? "right-3" : "left-1/2 -translate-x-1/2")
          }
        >
          <PartnerMenuPanel items={menuItems(openMenu)} onClose={() => setOpenMenu(null)} />
        </div>
      )}


      <ul className="mx-auto flex max-w-lg items-stretch justify-around px-1">
        {tabs.map((tab, i) => {
          const expanded = !!tab.section && openMenu === tab.section;
          const active =
            expanded ||
            (!openMenu &&
              // A sweet house's baina listing (/vendors/:id/baina) belongs to
              // the Baina tab, not Catering's /vendors prefix.
              (/^\/vendors\/[^/]+\/baina\/?$/.test(pathname)
                ? tab.href === "/baina-box"
                : [tab.href, ...(tab.also ?? [])].some((h) => tabActive(pathname, h))));
          const tabClass =
            "focus-ring tap relative flex min-h-12 w-full flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold transition duration-200 active:scale-95 touch-manipulation " +
            (active ? "text-maroon" : "text-ink/55 hover:text-maroon");
          const tabInner = (
            <>
              {active && (
                <span aria-hidden className="absolute top-0 h-0.5 w-8 rounded-full bg-maroon" />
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
            </>
          );
          return (
            <Fragment key={tab.href}>
            {i === 3 && (
              <li className="tab-chat flex flex-1 justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    toggleChat();
                  }}
                  aria-expanded={chatOpen}
                  aria-label={chatOpen ? t("Close chat", "चैट बंद करें") : t("Chat with Bhojpatra", "भोजपत्र से चैट करें")}
                  className="focus-ring tap relative -mt-2 flex h-[2.7rem] w-[2.7rem] items-center justify-center rounded-2xl bg-maroon text-cream shadow-[0_8px_20px_rgba(185,32,37,0.4)] ring-4 ring-white transition-transform duration-200 active:scale-95 touch-manipulation"
                >
                  {/* Same pulsing ring as the floating launcher (FloatingChat). */}
                  {!chatOpen && <span aria-hidden="true" className="absolute inset-0 animate-ping rounded-2xl bg-maroon/40" />}
                  {chatOpen ? (
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="relative h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src="/bhoj7.png" alt="" width={424} height={538} draggable={false} className="relative h-[1.85rem] w-[1.85rem] object-contain" aria-hidden />
                  )}
                </button>
              </li>
            )}
            <li className="flex-1">
              {tab.section ? (
                <button
                  type="button"
                  onClick={() => setOpenMenu((v) => (v === tab.section ? null : tab.section!))}
                  aria-haspopup="menu"
                  aria-expanded={expanded}
                  className={tabClass}
                >
                  {tabInner}
                </button>
              ) : (
                <Link
                  href={tab.href}
                  onClick={() => setOpenMenu(null)}
                  aria-current={active ? "page" : undefined}
                  className={tabClass}
                >
                  {tabInner}
                </Link>
              )}
            </li>
            </Fragment>
          );
        })}

        <li className="flex-1">
          <button
            type="button"
            onClick={() => setOpenMenu((v) => (v === PARTNER_SECTION ? null : PARTNER_SECTION))}
            aria-haspopup="menu"
            aria-expanded={openMenu === PARTNER_SECTION}
            className={`focus-ring tap relative flex min-h-12 w-full flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold transition duration-200 active:scale-95 touch-manipulation ${
              openMenu === PARTNER_SECTION ? "text-maroon" : "text-ink/55 hover:text-maroon"
            }`}
          >
            {openMenu === PARTNER_SECTION && (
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
              strokeWidth={openMenu === PARTNER_SECTION ? "2" : "1.6"}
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
