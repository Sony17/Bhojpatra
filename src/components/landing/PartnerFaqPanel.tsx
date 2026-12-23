"use client";

import Link from "next/link";
import { Panel } from "@/components/landing/LandingKit";
import { useLang } from "@/lib/i18n";
import { usePublicFaqs } from "@/lib/usePublicFaqs";

/**
 * The /partners "Partner Questions, Answered" panel — a client island so the
 * FAQs come from the admin store (Content Control → FAQs) in the visitor's
 * language. Hidden entirely when admin hides every FAQ for this place.
 */
export default function PartnerFaqPanel({ talkHref }: { talkHref: string }) {
  const { t } = useLang();
  const faqs = usePublicFaqs("partners");
  if (faqs.length === 0) return null;
  return (
    <Panel title={t("Partner Questions, Answered", "पार्टनर के सवाल, जवाब के साथ")}>
      <div className="divide-y divide-cream rounded-[14px] border border-cream">
        {faqs.map((f) => (
          <details key={f.id} className="group px-3.5 py-3">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-[14px] font-semibold">
              {t(f.question, f.questionHi || f.question)}
              <span aria-hidden className="text-[20px] leading-none text-maroon transition group-open:rotate-45">
                +
              </span>
            </summary>
            <p className="mt-1.5 whitespace-pre-line text-[13px] leading-relaxed">
              {t(f.answer, f.answerHi || f.answer)}
            </p>
          </details>
        ))}
      </div>
      <Link
        href={talkHref}
        className="focus-ring mt-3 inline-flex min-h-11 items-center gap-1.5 text-[13.5px] font-semibold text-maroon underline underline-offset-4"
      >
        {t("Another question? Ask our partner team", "कोई और सवाल? हमारी पार्टनर टीम से पूछें")}
      </Link>
    </Panel>
  );
}
