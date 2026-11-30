"use client";

import TileRow, { TileIntro, type TileIcon } from "@/components/sections/TileRow";
import { useLang } from "@/lib/i18n";

/**
 * Venues row for /home-recreate: one tile per venue type, in the same tile
 * style as occasions. Each tile opens /venues pre-searched by its type (the
 * explorer's search matches venue type), so `q` must stay a substring of the
 * VENUE_TYPES label it stands for.
 */
const VENUE_TILES: { id: string; name: string; nameHi: string; q: string; image: string; icon: TileIcon }[] = [
  { id: "banquet", name: "Banquet Halls", nameHi: "बैंक्वेट हॉल", q: "Banquet Hall", image: "/landing/ven_ty1.jpg", icon: "hall" },
  { id: "lawn", name: "Open Lawns", nameHi: "खुले लॉन", q: "Open Lawn", image: "/landing/ven_ty2.jpg", icon: "lawn" },
  { id: "resort", name: "Resorts", nameHi: "रिज़ॉर्ट", q: "Resort", image: "/services/venue-peepals-retreat.jpg", icon: "resort" },
  { id: "convention", name: "Convention Centres", nameHi: "कन्वेंशन सेंटर", q: "Convention Center", image: "/landing/ven_ev3.jpg", icon: "columns" },
  { id: "heritage", name: "Heritage Venues", nameHi: "हेरिटेज वेन्यू", q: "Heritage", image: "/landing/ven_ev2.jpg", icon: "fort" },
];

export default function HomeVenues() {
  const { lang, t } = useLang();
  const tiles = VENUE_TILES.map((v) => ({
    id: v.id,
    name: lang === "hi" ? v.nameHi : v.name,
    image: v.image,
    icon: v.icon,
    href: `/venues?q=${encodeURIComponent(v.q)}`,
  }));

  return (
    <section id="venues" className="relative mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
      <TileIntro
        eyebrow={t("Explore venues", "वेन्यू देखें")}
        viewAll={{ href: "/venues", label: t("More", "और देखें") }}
        title={t("Find the perfect venue.", "सही वेन्यू चुनें।")}
        subtitle={t(
          "Banquet halls, lawns and resorts — book the space right alongside your feast.",
          "बैंक्वेट हॉल, लॉन और रिज़ॉर्ट — अपने भोज के साथ ही जगह भी बुक करें।",
        )}
      />
      <TileRow tiles={tiles} viewAll={{ href: "/venues", lead: t("View All", "सभी"), label: t("Venues", "वेन्यू") }} />
    </section>
  );
}
