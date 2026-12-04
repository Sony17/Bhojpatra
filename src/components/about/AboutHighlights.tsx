"use client";

import type { ComponentType, SVGProps } from "react";
import Reveal from "@/components/Reveal";
import { Button, Card } from "@/components/ui";
import { ChefHat, Headset, PriceTag, ShieldCheck } from "@/components/icons";
import { useLang } from "@/lib/i18n";
import { siteStats } from "@/lib/siteStats";

/** Trust stats shown as a band beneath the About story (lib/siteStats). */
const STATS = [siteStats.caterers, siteStats.cities];

/** The four reasons families choose Bhojpatra, rendered as cards. */
const REASONS: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  titleHi: string;
  body: string;
  bodyHi: string;
}[] = [
  {
    icon: ChefHat,
    title: "The right cook for every dish",
    titleHi: "हर डिश के लिए सही कारीगर",
    body: "We curate the best chaat-walas, halwais and live counters instead of one-size catering.",
    bodyHi:
      "हम एक जैसी कैटरिंग के बजाय बेहतरीन चाट-वालों, हलवाइयों और लाइव काउंटरों को चुनते हैं।",
  },
  {
    icon: PriceTag,
    title: "Transparent pricing",
    titleHi: "पारदर्शी मूल्य",
    body: "Plate-level pricing across Silver, Gold and Platinum — no hidden surprises.",
    bodyHi:
      "Silver, Gold और Platinum में प्लेट-स्तर की कीमतें — कोई छिपा हुआ खर्च नहीं।",
  },
  {
    icon: Headset,
    title: "Dedicated curator",
    titleHi: "समर्पित क्यूरेटर",
    body: "A real human guides you from menu to last service.",
    bodyHi: "एक असली इंसान आपको मेन्यू से लेकर आख़िरी परोसने तक मार्गदर्शन देता है।",
  },
  {
    icon: ShieldCheck,
    title: "Trusted kitchens",
    titleHi: "भरोसेमंद रसोई",
    body: "Every kitchen is vetted on hygiene, taste, and celebration experience.",
    bodyHi:
      "हर रसोई को स्वच्छता, स्वाद और आयोजन के अनुभव पर परखा जाता है।",
  },
];

export default function AboutHighlights() {
  const { lang, t } = useLang();

  return (
    <section className="mx-auto max-w-6xl px-4 pb-8 pt-10 sm:px-6 sm:pb-12 sm:pt-14">
      {/* Trust stats */}
      <div className="grid grid-cols-2 gap-3 rounded-hero bg-maroon p-5 text-center shadow-card sm:p-7">
        {STATS.map((s) => (
          <div key={s.label}>
            <p className="font-sans text-3xl font-bold text-cream sm:text-4xl">{s.value}</p>
            <p className="mt-1 text-xs text-white sm:text-sm">
              {lang === "hi" ? s.labelHi : s.label}
            </p>
          </div>
        ))}
      </div>

      {/* Why families choose Bhojpatra */}
      <h2 className="mt-10 text-center font-sans text-2xl font-bold tracking-tight text-maroon sm:mt-14 sm:text-3xl">
        {t("Why families choose Bhojpatra", "परिवार Bhojpatra क्यों चुनते हैं")}
      </h2>

      <Reveal stagger from="up" className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {REASONS.map((r) => {
          const ReasonIcon = r.icon;
          return (
            <Card as="article" padding="lg" key={r.title}>
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-cream/50 text-maroon">
                <ReasonIcon className="h-6 w-6" />
              </span>
              <h3 className="mt-3 font-sans text-base font-bold text-ink">
                {lang === "hi" ? r.titleHi : r.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                {lang === "hi" ? r.bodyHi : r.body}
              </p>
            </Card>
          );
        })}
      </Reveal>

      {/* Closing CTA */}
      <div className="mt-10 flex flex-col items-center gap-3 rounded-hero bg-cream/40 px-5 py-7 text-center sm:mt-14">
        <p className="font-sans text-xl font-bold text-ink sm:text-2xl">
          {t("Planning a celebration?", "कोई उत्सव प्लान कर रहे हैं?")}
        </p>
        <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
          <Button href="/book" size="lg" className="w-full sm:w-auto">
            {t("Plan your feast", "अपना भोज प्लान करें")}
          </Button>
          <Button href="/contact" size="lg" variant="secondary" className="w-full bg-white sm:w-auto">
            {t("Talk to us", "हमसे बात करें")}
          </Button>
        </div>
      </div>
    </section>
  );
}
