"use client";

import Image from "next/image";
import SectionIntro from "@/components/SectionIntro";
import Button from "@/components/ui/Button";
import { addOns, type AddOn } from "@/lib/data";
import { useLang } from "@/lib/i18n";
import { money } from "@/lib/money";

const unsplash = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=600&q=70`;

/** Event rentals — quoted per event (quantity, venue and dates vary), so each
 *  asks for a quote through the contact form rather than showing a price. */
const RENTALS: { id: string; name: string; nameHi: string; description: string; image: string }[] = [
  { id: "cutlery", name: "Cutlery & Crockery", nameHi: "कटलरी और क्रॉकरी", description: "Plates, bowls, spoons and forks in steel, ceramic or bone china.", image: unsplash("photo-1522413452208-996ff3f3e740") },
  { id: "glassware", name: "Glassware", nameHi: "ग्लासवेयर", description: "Water, juice and mocktail glasses, jugs and tumblers.", image: unsplash("photo-1511795409834-ef04bbd61622") },
  { id: "furniture", name: "Tables & Chairs", nameHi: "टेबल और कुर्सियाँ", description: "Round banquet tables, dining sets and chiavari or cushioned chairs.", image: unsplash("photo-1519167758481-83f550bb49b3") },
  { id: "linen", name: "Linen & Table Covers", nameHi: "लिनन और टेबल कवर", description: "Tablecloths, runners, napkins and chair covers in your theme.", image: unsplash("photo-1464366400600-7168b8af9bc3") },
  { id: "buffet", name: "Buffet & Chafing Setup", nameHi: "बुफे और चेफिंग सेटअप", description: "Chafing dishes, buffet counters, serving spoons and burners.", image: "/landing/catering/svc_buffet.jpg" },
  { id: "dispensers", name: "Beverage Dispensers", nameHi: "बेवरेज डिस्पेंसर", description: "Glass juice dispensers, urns and tea and coffee stations.", image: "/landing/catering/svc_bev.jpg" },
  { id: "tent", name: "Tent & Shamiana", nameHi: "टेंट और शामियाना", description: "Shamiana, canopies and pandal cover for open-air events.", image: "/gallery/event-4.jpg" },
  { id: "lighting", name: "Lighting", nameHi: "लाइटिंग", description: "Fairy lights, chandeliers, uplighting and pathway lights.", image: "/landing/ven_ev4.jpg" },
  { id: "stage", name: "Stage & Backdrop", nameHi: "स्टेज और बैकड्रॉप", description: "Mandap, stage platforms and photo backdrops.", image: "/landing/cat_ev1.jpg" },
  { id: "av", name: "Sound, Screen & AV", nameHi: "साउंड, स्क्रीन और AV", description: "PA system, mics, projector and LED screens.", image: unsplash("photo-1505373877841-8d25f7d46678") },
];

/**
 * /event-essentials — everything Bhojpatra supplies beside the food: the
 * priced add-ons (tableware, decor) and live counters, then event rentals
 * that are quoted per event. Services (staff, crews) live under Catering. Prices come from
 * the same `addOns` list the Single Stall checkout and `/api/bookings` price
 * from, and Book Now opens that checkout with the add-on already in the basket
 * (`/book/stall?addons=<id>`): add-ons are sold with a stall, not on their own.
 */
export default function EventEssentialsExplorer() {
  const { lang, t } = useLang();
  // Staff is a service (it lives under Catering), not an essential.
  const services = addOns.filter((a) => a.category === "service" && a.id !== "staff");
  const counters = addOns.filter((a) => a.category !== "service");

  return (
    <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
      <SectionIntro
        eyebrow={t("Event Essentials", "इवेंट ज़रूरतें")}
        title={t("Everything Beyond the Plate", "थाली के आगे की हर ज़रूरत")}
        subtitle={t(
          "Tableware, decor, rentals and live counters: everything your event needs beyond the food.",
          "टेबलवेयर, सजावट, रेंटल और लाइव काउंटर — खाने के अलावा आपके इवेंट की हर ज़रूरत।",
        )}
      />

      <Group title={t("Tableware & Decor", "टेबलवेयर और सजावट")} items={services} lang={lang} t={t} />
      <Rentals lang={lang} t={t} />
      <Group title={t("Live Counters", "लाइव काउंटर")} items={counters} lang={lang} t={t} />
    </section>
  );
}

function Rentals({ lang, t }: { lang: "en" | "hi"; t: (en: string, hi: string) => string }) {
  return (
    <div className="mt-10">
      <h2 className="font-display text-[24px] leading-tight text-maroon sm:text-[30px]">
        {t("Event Rentals", "इवेंट रेंटल")}
      </h2>
      <p className="mt-1 text-[13px] text-ink sm:text-[14px]">
        {t(
          "Quoted for your guest count, venue and dates. Tell us what you need and we'll send a quote.",
          "आपके मेहमानों, वेन्यू और तारीख़ के हिसाब से कोटेशन। बताइए क्या चाहिए, हम कोटेशन भेजेंगे।",
        )}
      </p>
      <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
        {RENTALS.map((r) => (
          <li key={r.id}>
            {/* Phones: a horizontal row (photo left); sm+: a stacked card. */}
            <article className="flex h-full overflow-hidden rounded-[16px] bg-white shadow-card ring-1 ring-cream sm:flex-col sm:rounded-[18px]">
              <div className="relative w-[112px] shrink-0 bg-cream sm:aspect-[4/3] sm:w-auto">
                <Image
                  src={r.image}
                  alt={lang === "hi" ? r.nameHi : r.name}
                  fill
                  sizes="(min-width:1024px) 19vw, (min-width:640px) 32vw, 112px"
                  className="object-cover"
                />
              </div>
              <div className="flex min-w-0 flex-1 flex-col p-3 sm:p-4">
                <h3 className="text-[14px] font-bold leading-tight text-maroon sm:text-[16px]">
                  {lang === "hi" ? r.nameHi : r.name}
                </h3>
                <p className="mt-1 line-clamp-2 text-[12px] text-ink sm:text-[13px]">{r.description}</p>
                <div className="mt-auto flex justify-end pt-2 sm:block sm:pt-3">
                  <Button
                    href={`/contact?topic=essentials&item=${encodeURIComponent(r.name)}`}
                    size="sm"
                    variant="secondary"
                    className="sm:w-full"
                  >
                    {t("Get a quote", "कोटेशन लें")}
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
      <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {items.map((a) => (
          <li key={a.id}>
            {/* Phones: a horizontal row (photo left); sm+: a stacked card. */}
            <article className="flex h-full overflow-hidden rounded-[16px] bg-white shadow-card ring-1 ring-cream sm:flex-col sm:rounded-[18px]">
              <div className="relative w-[112px] shrink-0 bg-cream sm:aspect-[16/9] sm:w-auto">
                <Image
                  src={a.image}
                  alt={lang === "hi" ? a.nameHi : a.name}
                  fill
                  sizes="(min-width:1024px) 30vw, (min-width:640px) 45vw, 112px"
                  className="object-cover"
                />
              </div>
              <div className="flex min-w-0 flex-1 flex-col p-3 sm:p-4">
                <h3 className="text-[15px] font-bold leading-tight text-maroon sm:text-[17px]">
                  {lang === "hi" ? a.nameHi : a.name}
                </h3>
                <p className="mt-1 line-clamp-2 text-[12px] text-ink sm:line-clamp-none sm:text-[13px]">{a.description}</p>
                <div className="mt-auto flex items-center justify-between gap-2 pt-2 sm:gap-3 sm:pt-4">
                  <p className="whitespace-nowrap">
                    <span className="text-[16px] font-bold text-maroon sm:text-[18px]">{money(a.price)}</span>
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
