"use client";

import Image from "next/image";
import Link from "next/link";
import SectionIntro from "@/components/SectionIntro";
import Button from "@/components/ui/Button";
import { addOns, type AddOn } from "@/lib/data";
import { useLang } from "@/lib/i18n";
import { money } from "@/lib/money";

/**
 * /event-essentials — every add-on Bhojpatra sells beside the food: decor,
 * service staff and tableware first, then the live counters. Prices come from
 * the same `addOns` list the Single Stall checkout and `/api/bookings` price
 * from, and Book Now opens that checkout with the add-on already in the basket
 * (`/book/stall?addons=<id>`): add-ons are sold with a stall, not on their own.
 */
export default function EventEssentialsExplorer() {
  const { lang, t } = useLang();
  const services = addOns.filter((a) => a.category === "service");
  const counters = addOns.filter((a) => a.category !== "service");

  return (
    <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
      <SectionIntro
        eyebrow={t("Event Essentials", "इवेंट ज़रूरतें")}
        title={t("Everything Beyond the Plate", "थाली के आगे की हर ज़रूरत")}
        subtitle={t(
          "Decor, staff, tableware and live counters, priced upfront and booked with your stall.",
          "सजावट, स्टाफ, टेबलवेयर और लाइव काउंटर — पहले से तय कीमत, आपके स्टॉल के साथ बुक।",
        )}
      />

      <Group title={t("Decor & Event Services", "सजावट और इवेंट सेवाएं")} items={services} lang={lang} t={t} />
      <Group title={t("Live Counters", "लाइव काउंटर")} items={counters} lang={lang} t={t} />

      <p className="mt-10 text-center text-[14px] text-ink">
        {t("Need a serving crew and buffet setup?", "सर्विंग स्टाफ और बुफे सेटअप चाहिए?")}{" "}
        <Link href="/service-packages" className="focus-ring font-semibold text-maroon underline underline-offset-2">
          {t("See service packages", "सर्विस पैकेज देखें")}
        </Link>
      </p>
    </section>
  );
}

function Group({
  title,
  items,
  lang,
  t,
}: {
  title: string;
  items: AddOn[];
  lang: "en" | "hi";
  t: (en: string, hi: string) => string;
}) {
  if (!items.length) return null;
  return (
    <div className="mt-10">
      <h2 className="font-display text-[24px] leading-tight text-maroon sm:text-[30px]">{title}</h2>
      <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((a) => (
          <li key={a.id}>
            <article className="flex h-full flex-col overflow-hidden rounded-[18px] bg-white shadow-card ring-1 ring-cream">
              <div className="relative aspect-[16/9] bg-cream">
                <Image
                  src={a.image}
                  alt={lang === "hi" ? a.nameHi : a.name}
                  fill
                  sizes="(min-width:1024px) 30vw, (min-width:640px) 45vw, 100vw"
                  className="object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col p-4">
                <h3 className="text-[17px] font-bold leading-tight text-maroon">
                  {lang === "hi" ? a.nameHi : a.name}
                </h3>
                <p className="mt-1 text-[13px] text-ink">{a.description}</p>
                <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                  <p className="whitespace-nowrap">
                    <span className="text-[18px] font-bold text-maroon">{money(a.price)}</span>
                    <span className="ml-1 text-[12px] text-ink">
                      {a.perPlate ? t("/ guest", "/ मेहमान") : t("flat", "एकमुश्त")}
                    </span>
                  </p>
                  <Button href={`/book/stall?addons=${encodeURIComponent(a.id)}`} size="sm">
                    {t("Book Now", "अभी बुक करें")}
                  </Button>
                </div>
              </div>
            </article>
          </li>
        ))}
      </ul>
    </div>
  );
}
