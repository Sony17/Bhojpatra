"use client";

import { LineIcon } from "@/components/glyphs";
import Link from "next/link";
import type { MouseEvent } from "react";
import Drawer from "@/components/ui/Drawer";
import { useLang } from "@/lib/i18n";
import { inr } from "@/lib/money";
import type { BookOption } from "@/lib/vendorStorefront";

type T = (en: string, hi: string) => string;

/** Name, one-liner and icon for each bookable service. */
export function bookOptionInfo(kind: BookOption["kind"], t: T): { title: string; blurb: string; icon: string } {
  switch (kind) {
    case "stall":
      return {
        title: t("Single Stall", "सिंगल स्टॉल"),
        blurb: t("One stall from this caterer, priced per plate", "इस कैटरर का एक स्टॉल, प्रति प्लेट"),
        icon: "flame",
      };
    case "feast":
      return {
        title: t("Feast Booking", "फ़ीस्ट बुकिंग"),
        blurb: t("Full multi-course feast: Silver, Gold or Platinum", "पूरा मल्टी-कोर्स भोज: सिल्वर, गोल्ड या प्लैटिनम"),
        icon: "bowl",
      };
    case "live":
      return {
        title: t("Live Stall", "लाइव स्टॉल"),
        blurb: t("Made-to-order counters cooked in front of guests", "मेहमानों के सामने बनने वाले लाइव काउंटर"),
        icon: "chef",
      };
    case "baina":
      return {
        title: t("Baina Box", "बैना बॉक्स"),
        blurb: t("Sweet and gifting boxes, ordered per box", "मिठाई और गिफ्ट बॉक्स, प्रति बॉक्स"),
        icon: "gift",
      };
    default:
      return {
        title: t("Essentials", "एसेंशियल्स"),
        blurb: t("Serving crew, buffet setup and event essentials", "सर्विस स्टाफ, बुफे सेटअप और ज़रूरी सामान"),
        icon: "cutlery",
      };
  }
}

/**
 * "What would you like to book?" — a vendor who sells more than one service
 * lists only the services they opted into; each row goes to that service's
 * own booking page. `onPick` runs first (the Single Stall availability gate,
 * or switching to an on-page panel) and may `preventDefault` the navigation.
 */
export default function BookServiceSheet({
  open,
  onClose,
  vendorName,
  options,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  vendorName: string;
  options: BookOption[];
  onPick?: (option: BookOption, e: MouseEvent<HTMLElement>) => void;
}) {
  const { t } = useLang();
  return (
    <Drawer open={open} onClose={onClose} title={t("What would you like to book?", "आप क्या बुक करना चाहेंगे?")}>
      <p className="-mt-1 mb-3 text-[13px] text-ink/60">
        {t(`Services ${vendorName} offers`, `${vendorName} की सेवाएँ`)}
      </p>
      <ul className="space-y-2">
        {options.map((o) => {
          const info = bookOptionInfo(o.kind, t);
          return (
            <li key={o.kind}>
              <Link
                href={o.href}
                onClick={(e) => {
                  onPick?.(o, e);
                  onClose();
                }}
                className="flex items-center gap-3 rounded-2xl border border-cream bg-white px-3.5 py-3 transition hover:border-maroon active:scale-[0.99]"
              >
                <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cream/50 text-xl text-maroon">
                  <LineIcon name={info.icon} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-bold leading-tight text-ink">{info.title}</span>
                  <span className="mt-0.5 block text-[12px] leading-snug text-ink/60">{info.blurb}</span>
                </span>
                {o.price != null && (
                  <span className="shrink-0 text-right text-[13px] font-bold text-maroon">
                    ₹{inr.format(o.price)}
                    <span className="block text-[10px] font-normal text-ink/50">{t("/ plate", "/ प्लेट")}</span>
                  </span>
                )}
                <span aria-hidden="true" className="shrink-0 text-maroon">→</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Drawer>
  );
}
