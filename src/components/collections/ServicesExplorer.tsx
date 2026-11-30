"use client";

import CollectionGrid from "@/components/collections/CollectionGrid";
import { useServices } from "@/components/sections/ServiceCards";
import { useLang } from "@/lib/i18n";

/** "All services" listing for the home services row — every service Bhojpatra
 *  offers, from the same list the homepage uses. */
export default function ServicesExplorer() {
  const { t } = useLang();
  const tiles = useServices().map((s) => ({
    id: s.id,
    name: s.title,
    image: s.img,
    href: s.href,
    cta: t("Explore", "देखें"),
  }));

  return (
    <CollectionGrid
      eyebrow={t("Services", "सेवाएं")}
      title={t("Everything Your Celebration Needs", "आपके उत्सव की हर ज़रूरत")}
      subtitle={t(
        "Every service for your event, planned and booked in one place.",
        "आपके आयोजन की हर सेवा, एक ही जगह प्लान और बुक करें।",
      )}
      tiles={tiles}
    />
  );
}
