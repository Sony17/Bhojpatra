"use client";

import CollectionGrid, {
  type CollectionTile,
} from "@/components/collections/CollectionGrid";
import { useLang } from "@/lib/i18n";
import { useHomeContent } from "@/lib/homeContent";
import { serviceCategoryHref } from "@/lib/homeLinks";
import { formatTierPrice } from "@/lib/tierPrice";

/** "View all" listing for the home Categories rail — every category with imagery. */
export default function CategoriesExplorer() {
  const { lang, t } = useLang();
  const { services } = useHomeContent();

  const showPrices = services.showPrices;
  // Admins type prices freely ("Starts from just 99₹/person", "799/person",
  // "₹599 / box"); show one form: "From ₹99/person".
  const priceSub = (priceFrom?: string): string | undefined => {
    if (!showPrices || !priceFrom?.trim()) return undefined;
    const amount = formatTierPrice(priceFrom);
    const unit = priceFrom.match(/\/\s*([\p{L} ]+?)\s*$/u)?.[1];
    const price = unit ? `${amount}/${unit}` : amount;
    return lang === "hi" ? `${price} से` : `From ${price}`;
  };

  const tiles: CollectionTile[] = services.categories.map((c) => ({
    id: c.id,
    name: lang === "hi" ? c.nameHi : c.name,
    image: c.image,
    href: serviceCategoryHref(c.id, c.name),
    cta: t("Explore", "देखें"),
    sub: priceSub(c.priceFrom),
  }));

  const baina = services.bainaBox;
  tiles.push({
    id: baina.id,
    name: lang === "hi" ? baina.nameHi : baina.name,
    image: baina.image,
    href: "/vendors?q=Baina+Box",
    cta: t("Explore", "देखें"),
    sub: priceSub(baina.priceFrom),
  });

  return (
    <CollectionGrid
      eyebrow={t("Categories", "कैटेगरी")}
      title={t(
        "Every Craving, One Bhojpatra Experience",
        "हर स्वाद, एक भोजपत्र अनुभव",
      )}
      subtitle={t(
        "Handpicked menus. Trusted caterers. Easy booking.",
        "चुने हुए मेन्यू। भरोसेमंद कैटरर। आसान बुकिंग।",
      )}
      tiles={tiles}
    />
  );
}
