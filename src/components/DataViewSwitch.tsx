"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { DATA_VIEW_COOKIE, parseDataView, type DataView } from "@/lib/testData";

/** This browser's Prod / Test view, read from the `bp_view` cookie. The server
 *  snapshot is Prod so hydration never mismatches. */
export function useDataView(): DataView {
  return useSyncExternalStore(
    () => () => {},
    () => {
      const m = document.cookie.match(new RegExp(`(?:^|; )${DATA_VIEW_COOKIE}=([^;]*)`));
      return parseDataView(m?.[1]);
    },
    () => "prod" as DataView,
  );
}

/** Switch view and reload, so every list and page re-reads in the new view. */
export function setDataView(view: DataView): void {
  document.cookie =
    view === "test"
      ? `${DATA_VIEW_COOKIE}=test; path=/; max-age=31536000; samesite=lax`
      : `${DATA_VIEW_COOKIE}=; path=/; max-age=0; samesite=lax`;
  window.location.reload();
}

/** Prod | Test segmented switch for the admin header. */
export default function DataViewSwitch() {
  const { t } = useLang();
  const view = useDataView();
  const options: { id: DataView; label: string }[] = [
    { id: "prod", label: t("Prod", "असली") },
    { id: "test", label: t("Test", "टेस्ट") },
  ];
  return (
    <div
      role="group"
      aria-label={t("Data shown", "कौन सा डेटा दिखे")}
      className="flex shrink-0 rounded-full border border-cream-3 bg-white p-0.5"
    >
      {options.map((o) => {
        const active = view === o.id;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={active}
            onClick={() => {
              if (!active) setDataView(o.id);
            }}
            className={
              // Compact on phones (the header is tight); still a 44px tap target.
              "min-h-11 min-w-11 rounded-full px-2.5 text-xs font-semibold transition-colors sm:px-4 sm:text-sm " +
              (active
                ? o.id === "test"
                  ? "bg-maroon text-white"
                  : "bg-ink text-white"
                : "text-ink hover:bg-cream-2")
            }
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Red strip shown while this browser is in the Test view — on the admin
 *  console and the public site — with a one-tap way back to Prod. */
export function TestViewBanner() {
  const { t } = useLang();
  const view = useDataView();
  const pathname = usePathname();
  if (view !== "test") return null;
  const inAdmin = pathname.startsWith("/admin");
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-maroon px-4 py-1.5 text-center text-sm font-semibold text-white"
    >
      <span>
        {inAdmin
          ? t("Test view — you are seeing test data only.", "टेस्ट व्यू — आप सिर्फ़ टेस्ट डेटा देख रहे हैं।")
          : t("Test view — test vendors and venues only.", "टेस्ट व्यू — सिर्फ़ टेस्ट वेंडर और वेन्यू।")}
      </span>
      <button
        type="button"
        onClick={() => setDataView("prod")}
        className="min-h-11 rounded-full border border-white px-3 text-sm font-semibold text-white hover:bg-white hover:text-maroon"
      >
        {t("Back to Prod", "असली डेटा पर लौटें")}
      </button>
    </div>
  );
}
