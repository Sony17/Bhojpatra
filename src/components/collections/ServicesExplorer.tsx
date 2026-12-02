"use client";

import Image from "next/image";
import SectionIntro from "@/components/SectionIntro";
import Button from "@/components/ui/Button";
import { useServices } from "@/components/sections/ServiceCards";
import { useLang } from "@/lib/i18n";

type T = (en: string, hi: string) => string;

/** Where each service is bought and where it is browsed. A service missing
 *  here falls back to its own href for both. */
function actionsFor(id: string, href: string, t: T) {
  switch (id) {
    case "catering":
      return {
        book: { href: "/book/stall", label: t("Book a Stall", "स्टॉल बुक करें"), short: t("Book", "बुक करें") },
        explore: { href: "/vendors", label: t("Browse Caterers", "कैटरर देखें") },
      };
    case "venues":
      return {
        book: { href: "/venues", label: t("Book a Venue", "वेन्यू बुक करें"), short: t("Book", "बुक करें") },
        explore: { href: "/landing/venues", label: t("Learn More", "और जानें") },
      };
    case "baina":
      return {
        book: { href: "/baina-box", label: t("Order Now", "अभी ऑर्डर करें"), short: t("Order", "ऑर्डर करें") },
        explore: { href: "/landing/baina-gifts", label: t("Learn More", "और जानें") },
      };
    case "essentials":
      return {
        book: { href: "/event-essentials", label: t("Book Essentials", "ज़रूरतें बुक करें"), short: t("Book", "बुक करें") },
        explore: { href: "/service-packages", label: t("Service Packages", "सर्विस पैकेज") },
      };
    default:
      return { book: { href, label: t("Book Now", "अभी बुक करें"), short: t("Book", "बुक करें") }, explore: null };
  }
}

/** "All services" — every service Bhojpatra offers (the same list the
 *  homepage uses), each with a direct way to book or order it. */
export default function ServicesExplorer() {
  const { t } = useLang();
  const services = useServices();

  return (
    <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
      <SectionIntro
        eyebrow={t("Services", "सेवाएं")}
        title={t("Everything Your Celebration Needs", "आपके उत्सव की हर ज़रूरत")}
        subtitle={t(
          "Every service for your event, planned and booked in one place.",
          "आपके आयोजन की हर सेवा, एक ही जगह प्लान और बुक करें।",
        )}
      />

      {/* Phones: compact horizontal cards (photo left, copy + actions right).
          Tablet and up: the tall photo-on-top cards in a 2 / 4 column grid. */}
      <ul className="mt-6 grid grid-cols-1 gap-2.5 sm:mt-10 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        {services.map((s) => {
          const { book, explore } = actionsFor(s.id, s.href, t);
          return (
            <li key={s.id}>
              <article className="flex h-full flex-row overflow-hidden rounded-card bg-white shadow-card ring-1 ring-cream sm:flex-col sm:rounded-[18px]">
                <div className="relative w-[30%] shrink-0 bg-cream sm:aspect-[16/10] sm:w-full">
                  <Image
                    src={s.img}
                    alt={s.alt}
                    fill
                    sizes="(min-width:1024px) 24vw, (min-width:640px) 45vw, 30vw"
                    className="object-cover"
                  />
                </div>
                <div className="flex min-w-0 flex-1 flex-col px-3 py-3 sm:p-4">
                  <h2 className="font-sans text-[15px] font-bold leading-tight text-maroon sm:font-display sm:text-[18px]">{s.title}</h2>
                  <p className="mt-0.5 truncate text-[11px] leading-snug text-ink sm:mt-1 sm:whitespace-normal sm:text-[13px]">{s.text}</p>
                  <div className="mt-auto flex flex-row gap-1.5 pt-2.5 sm:flex-col sm:gap-2 sm:pt-4">
                    <Button href={book.href} size="sm" fullWidth className="flex-1 max-sm:min-h-8! max-sm:px-2! max-sm:py-1! max-sm:text-[11px]!">
                      {/* Phones: one short word so it never clips beside the
                          second button; full label from sm up. */}
                      <span className="sm:hidden">{book.short}</span>
                      <span className="hidden sm:inline">{book.label}</span>
                    </Button>
                    {explore && (
                      <Button href={explore.href} size="sm" variant="secondary" fullWidth className="flex-1 max-sm:min-h-8! max-sm:px-2! max-sm:py-1! max-sm:text-[11px]!">
                        {explore.label}
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
