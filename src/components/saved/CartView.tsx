"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button, Container, EmptyState } from "@/components/ui";
import { useCartEntries, type CartEntry } from "@/lib/cart";
import { useLang } from "@/lib/i18n";
import { formatEventDate } from "@/lib/bookingPricing";

/** /cart — bookings started in this tab and not yet placed, to resume. */
export default function CartView() {
  const { t } = useLang();
  const entries = useCartEntries(usePathname());

  const copy: Record<CartEntry["id"], { title: string; text: string }> = {
    feast: {
      title: t("Feast booking", "भोज बुकिंग"),
      text: t("Multi-brand feast you started planning", "आपके द्वारा शुरू की गई मल्टी-ब्रांड भोज योजना"),
    },
    stall: {
      title: t("Single food stall", "सिंगल फूड स्टॉल"),
      text: t("One stall from one trusted brand", "एक भरोसेमंद ब्रांड का एक स्टॉल"),
    },
  };

  return (
    <Container size="sm" className="py-8 sm:py-12">
      <h1 className="font-display text-[32px] leading-tight text-maroon sm:text-[42px]">
        {t("your cart", "आपका कार्ट")}
      </h1>
      <p className="mt-1 text-sm text-black/70">
        {t(
          "Bookings you've started. Pick up right where you left off.",
          "आपकी शुरू की गई बुकिंग। जहाँ छोड़ा था, वहीं से जारी रखें।",
        )}
      </p>

      {entries.length === 0 ? (
        <EmptyState
          className="mt-8"
          title={t("Your cart is empty", "आपका कार्ट खाली है")}
          message={t(
            "Start a booking and it will wait here until you place it.",
            "बुकिंग शुरू करें, वह यहाँ तब तक रहेगी जब तक आप उसे पूरा न करें।",
          )}
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button href="/book">{t("Plan a Feast", "भोज प्लान करें")}</Button>
              <Button href="/book/stall" variant="secondary">{t("Book a Stall", "स्टॉल बुक करें")}</Button>
            </div>
          }
        />
      ) : (
        <ul className="mt-8 space-y-3">
          {entries.map((e) => {
            const facts = [
              e.items > 0 ? t(`${e.items} dishes picked`, `${e.items} व्यंजन चुने`) : t("Menu not picked yet", "मेन्यू अभी नहीं चुना"),
              e.guests ? t(`${e.guests} guests`, `${e.guests} मेहमान`) : "",
              e.eventDate ? formatEventDate(e.eventDate) : "",
            ].filter(Boolean);
            return (
              <li key={e.id}>
                <Link
                  href={e.href}
                  className="group flex items-center gap-4 rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.05),0_12px_28px_-18px_rgba(0,0,0,0.3)] ring-1 ring-cream transition-shadow hover:shadow-[0_2px_6px_rgba(0,0,0,0.06),0_18px_34px_-18px_rgba(0,0,0,0.35)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-cream text-maroon">
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 8V6M10 6h4" />
                    </svg>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold text-black">{copy[e.id].title}</span>
                    <span className="block text-sm text-black/60">{copy[e.id].text}</span>
                    <span className="mt-1 block text-sm font-semibold text-black/80">{facts.join(" · ")}</span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-maroon">
                    {t("Continue", "जारी रखें")}
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-4 w-4 transition-transform group-hover:translate-x-1">
                      <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Container>
  );
}
