"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { headerNavLinks } from "@/lib/data";
import { useLang } from "@/lib/i18n";

/**
 * Phone menu opened from the ☰ button in the mobile header: Home plus the same
 * four service sections as the desktop nav, each expanding to its sub-options.
 * Rendered beside <header> (not inside it) — the header slides with a
 * transform, which would otherwise trap this fixed panel inside it.
 */
export default function MobileNavDrawer({
  open,
  onClose,
  isActive,
}: {
  open: boolean;
  onClose: () => void;
  /** Same "is this section current" rule the desktop nav uses. */
  isActive: (link: (typeof headerNavLinks)[number]) => boolean;
}) {
  const { lang, t } = useLang();
  const [expanded, setExpanded] = useState<string | null>(null);

  // Lock page scroll and close on Escape while open.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label={t("Menu", "मेन्यू")}>
      <button type="button" aria-label={t("Close menu", "मेन्यू बंद करें")} onClick={onClose} className="animate-fade absolute inset-0 bg-black/45" />
      <nav className="absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col overflow-y-auto bg-white pb-[calc(var(--safe-bottom)+1rem)] pt-[calc(var(--safe-top)+1rem)] shadow-pop [animation:bp-drawer-in_220ms_cubic-bezier(0,0,0.2,1)]">
        <div className="flex items-center justify-between px-5 pb-3">
          <p className="text-[13px] font-semibold uppercase tracking-[0.2em] text-maroon">{t("Menu", "मेन्यू")}</p>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close menu", "मेन्यू बंद करें")}
            className="flex h-10 w-10 items-center justify-center rounded-full text-maroon hover:bg-cream/50 focus-visible:outline-2 focus-visible:outline-maroon"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <ul className="border-t border-maroon/10">
          {headerNavLinks.map((link) => {
            const label = lang === "hi" ? link.labelHi : link.label;
            const active = isActive(link);
            const isOpen = expanded === link.label;
            return (
              <li key={link.label} className="border-b border-maroon/10">
                <div className="flex items-center">
                  <Link
                    href={link.href}
                    onClick={onClose}
                    aria-current={active ? "page" : undefined}
                    className={`flex-1 px-5 py-4 text-[16px] font-semibold ${active ? "text-maroon" : "text-ink"}`}
                  >
                    {label}
                  </Link>
                  {link.items && (
                    <button
                      type="button"
                      onClick={() => setExpanded(isOpen ? null : link.label)}
                      aria-expanded={isOpen}
                      aria-label={isOpen ? t(`Hide ${label} options`, `${label} विकल्प छिपाएं`) : t(`Show ${label} options`, `${label} विकल्प दिखाएं`)}
                      className="mr-2 flex h-11 w-11 items-center justify-center rounded-full text-maroon hover:bg-cream/50"
                    >
                      <svg viewBox="0 0 12 12" className={`h-3.5 w-3.5 transition-transform duration-200 ${isOpen ? "-rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                        <path d="M3 4.5 6 7.5 9 4.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                  )}
                </div>
                {link.items && isOpen && (
                  <ul className="bg-cream/25 pb-2">
                    {link.items.map((item) => (
                      <li key={item.title}>
                        <Link href={item.href} onClick={onClose} className="block px-7 py-2.5">
                          <span className="block text-[14.5px] font-semibold text-maroon">{lang === "hi" ? item.titleHi : item.title}</span>
                          <span className="block text-[12.5px] text-ink/65">{lang === "hi" ? item.subtitleHi : item.subtitle}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
