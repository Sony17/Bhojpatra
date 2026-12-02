"use client";

import { partnerOptions, type DropdownItem } from "@/lib/data";
import { useLang } from "@/lib/i18n";

/** Icons for the header drop-down options (partner roles and service sub-options). */
const partnerIcons: Record<string, React.ReactNode> = {
  caterers: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.4-4.4M8.5 11h5M11 8.5v5" />
    </>
  ),
  vendor: (
    <path d="M7 14v4.5h10V14m-9 0a3.5 3.5 0 0 1-1-6.86A3.5 3.5 0 0 1 12 4a3.5 3.5 0 0 1 5 3.14A3.5 3.5 0 0 1 16 14H8Z" />
  ),
  planner: (
    <>
      <path d="M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v12A1.5 1.5 0 0 1 18.5 20h-13A1.5 1.5 0 0 1 4 18.5v-12Z" />
      <path d="M8 3v4M16 3v4M4 9.5h16M9 14.5l2 2 4-4" />
    </>
  ),
  individual: (
    <>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5.5 19.5a6.5 6.5 0 0 1 13 0" />
    </>
  ),
  venue: (
    <>
      <path d="M5 20V6.5L12 4l7 2.5V20" />
      <path d="M3.5 20h17M9 20v-4h6v4M9 9h1.5M13.5 9H15M9 12.5h1.5M13.5 12.5H15" />
    </>
  ),
  feast: <path d="M3 17.5h18M4.5 17.5a7.5 7.5 0 0 1 15 0M12 10V8M10.5 8h3M4 20h16" />,
  stall: <path d="M3 9h18l-1.5-5h-15ZM3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M5 12v8h14v-8M9 20v-4.5h6V20" />,
  packages: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M8 9h8M8 12.5h8M8 16h5" />
    </>
  ),
  hall: <path d="M3 20.5h18M4.5 20.5V9.5L12 4l7.5 5.5v11M9.5 20.5v-6h5v6M7 12h1.5M15.5 12H17" />,
  lawn: <path d="M3 20h18M12 20v-5M12 15c-3.5 0-5.5-2.2-5.5-5S9 4 12 4s5.5 3 5.5 6-2 5-5.5 5ZM4 20l1-3M20 20l-1-3" />,
  resort: <path d="M12 20V9M12 9C10 6 6.5 5.5 4 7c2.7.2 5.3 1 8 2Zm0 0c2-3 5.5-3.5 8-2-2.7.2-5.3 1-8 2Zm0 0c-1.5-2.5-1-5 .5-6.5.5 2.2.2 4.4-.5 6.5ZM3 20.5h18" />,
  box: <path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73zM12 22V12M3.29 7 12 12l8.71-5" />,
  gift: (
    <>
      <rect x="3.5" y="8" width="17" height="4" rx="1" />
      <path d="M5 12v8h14v-8M12 8v12M12 8c-1-3-5-4-5-1.5S10 8 12 8Zm0 0c1-3 5-4 5-1.5S14 8 12 8Z" />
    </>
  ),
  essentials: <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />,
  crew: (
    <>
      <circle cx="12" cy="6.5" r="3" />
      <path d="M6 21v-3a6 6 0 0 1 12 0v3M10 14.5l2 2 2-2" />
    </>
  ),
  corporate: (
    <>
      <rect x="3.5" y="7" width="17" height="12.5" rx="2" />
      <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3.5 12.5h17" />
    </>
  ),
};

/**
 * The "Partner With Us" options list shared by the desktop header dropdown and
 * the mobile bottom-bar partner tab. The trigger + positioning live in each
 * caller; this is just the panel so both entry points stay in visual sync.
 *
 * `onClose` is invoked when an option is chosen so the caller can dismiss the
 * popup (the desktop hover dropdown simply omits it).
 */
export default function PartnerMenuPanel({
  onClose,
  items = partnerOptions,
  heading,
  headingHi,
}: {
  onClose?: () => void;
  /** Options to list; defaults to the partner sign-up options. */
  items?: DropdownItem[];
  /** Optional section label over the list (the desktop nav passes its tab). */
  heading?: string;
  headingHi?: string;
}) {
  const { lang } = useLang();

  return (
    <div className="relative">
      {/* Pointer nub — ties the panel to its nav label. */}
      <span
        aria-hidden="true"
        className="absolute -top-1.5 left-1/2 z-10 h-3 w-3 -translate-x-1/2 rotate-45 rounded-[2px] border-l border-t border-cream bg-white"
      />
      <div className="relative overflow-hidden rounded-2xl border border-cream bg-white shadow-pop">
        <span aria-hidden="true" className="block h-1 bg-maroon" />
        {heading && (
          <p className="flex items-center gap-2 px-5 pb-1 pt-3.5 text-[10px] font-bold uppercase tracking-[0.18em] text-maroon">
            <span aria-hidden="true" className="h-px w-5 bg-maroon" />
            {lang === "hi" && headingHi ? headingHi : heading}
          </p>
        )}
        <ul className="p-2">
          {items.map((item) => (
            <li key={item.title}>
              <a
                href={item.href}
                onClick={onClose}
                className="group/item relative flex items-center gap-3.5 rounded-xl px-3 py-2.5 transition-colors duration-200 hover:bg-cream/25"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cream/50 text-maroon ring-1 ring-cream transition-all duration-200 group-hover/item:bg-maroon group-hover/item:text-white group-hover/item:ring-maroon">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="h-[22px] w-[22px]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    {partnerIcons[item.iconKey]}
                  </svg>
                </span>
                <span className="flex min-w-0 flex-1 flex-col leading-tight">
                  <span className="text-[14.5px] font-semibold text-ink transition-colors group-hover/item:text-maroon">
                    {lang === "hi" ? item.titleHi : item.title}
                  </span>
                  <span className="mt-0.5 text-[12.5px] font-normal text-ink/60">
                    {lang === "hi" ? item.subtitleHi : item.subtitle}
                  </span>
                </span>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-4 w-4 shrink-0 -translate-x-1 text-maroon opacity-0 transition-all duration-200 group-hover/item:translate-x-0 group-hover/item:opacity-100"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
