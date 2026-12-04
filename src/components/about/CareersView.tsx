"use client";

import Image from "next/image";
import { useLang } from "@/lib/i18n";
import { useSiteContent, useSitePage } from "@/lib/sitePages";
import { Button, Card } from "@/components/ui";
import { ArrowRight, Briefcase, Mail, MapPin } from "@/components/icons";

/**
 * Careers page, read live from the admin-editable "careers" page but laid out
 * as structure instead of plain text:
 *   hero → "Life at" copy + photo → "Why" bullets → role cards (one Apply
 *   button each) → general application CTA.
 * Sections are recognised by heading ("roles", "why", "apply"); anything else
 * renders as plain paragraphs. Applications go by email to the company
 * address shown in the footer (Admin → Content Control → Contact).
 */

const EMAIL_RE = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;

/** Drop a short trailing fragment that only carries an address (e.g.
 *  "… at Bhojpatra. Write to x@y.in") — the address is on the button. */
function dropEmailTail(raw: string): string {
  // Swap the address for a dot-free token so sentence splitting ignores it.
  const line = raw.replace(EMAIL_RE, "EMAILADDR");
  const m = line.match(/^(.*[.!?])\s+([^.!?]*)$/);
  if (m && m[2].includes("EMAILADDR") && m[2].replace("EMAILADDR", "").trim().split(/\s+/).length <= 3) return m[1];
  if (line.includes("EMAILADDR") && line.replace("EMAILADDR", "").trim().split(/\s+/).length <= 3) return "";
  return raw;
}

function lines(body: string): string[] {
  return body
    .split(/\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

/** "Title\nMeta\n\nTitle\nMeta" → [{ title, meta }] */
function parseRoles(body: string): { title: string; meta: string }[] {
  return body
    .split(/\n\s*\n/)
    .map((block) => lines(block))
    .filter((b) => b.length > 0)
    .map(([title, ...meta]) => ({ title, meta: meta.join(" · ") }));
}

export default function CareersView() {
  const page = useSitePage("careers");
  const { contact } = useSiteContent();
  const { lang, t } = useLang();
  if (!page) return null;

  const hi = lang === "hi";
  const pick = (en: string, hiText: string) => (hi && hiText?.trim() ? hiText : en);
  const email = contact.email;
  const mailto = (subject: string) =>
    `mailto:${email}?subject=${encodeURIComponent(subject)}`;
  const withEmail = (text: string) => text.replace(EMAIL_RE, email);

  const title = pick(page.title, page.titleHi).trim().replace(/^["“]+|["”]+$/g, "");
  const intro = lines(pick(page.intro, page.introHi));

  const find = (re: RegExp) => page.sections.find((s) => re.test(s.heading));
  const rolesSec = find(/role|position|opening/i);
  const whySec = find(/why/i);
  const applySec = find(/apply/i);
  const others = page.sections.filter((s) => s !== rolesSec && s !== whySec && s !== applySec);
  const roles = rolesSec ? parseRoles(rolesSec.body) : [];

  return (
    <div className="text-ink">
      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 lg:pt-2">
        <p className="text-caption font-semibold uppercase tracking-[0.18em] text-maroon">
          {pick(page.eyebrow, page.eyebrowHi)}
        </p>
        <h1 className="mt-2 max-w-3xl font-sans text-[1.75rem] font-bold leading-tight tracking-tight text-ink sm:text-4xl">
          {title}
        </h1>
        <div className="mt-3 max-w-2xl space-y-2 text-[15px] leading-relaxed text-ink/80 sm:text-base">
          {intro.map((p, i) => (
            <p key={i} className={i === intro.length - 1 && intro.length > 1 ? "font-semibold text-maroon" : ""}>
              {p}
            </p>
          ))}
        </div>
        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          {roles.length > 0 && (
            <Button href="#open-roles" size="lg" className="w-full sm:w-auto" rightIcon={<ArrowRight className="h-4 w-4" />}>
              {t("See open roles", "खुले पद देखें")}
            </Button>
          )}
          <Button href={mailto("General application")} size="lg" variant="secondary" className="w-full bg-white sm:w-auto">
            {t("Send your CV", "अपना CV भेजें")}
          </Button>
        </div>
      </section>

      {/* Life at + other prose sections, beside a photo */}
      {others.length > 0 && (
        <section className="mx-auto grid max-w-6xl items-center gap-5 px-4 pt-10 sm:px-6 sm:pt-14 md:grid-cols-2 md:gap-10">
          <div className="space-y-6">
            {others.map((s) => (
              <div key={s.id}>
                <h2 className="font-sans text-2xl font-bold tracking-tight text-maroon">
                  {pick(s.heading, s.headingHi).trim()}
                </h2>
                <div className="mt-2 space-y-2 text-[15px] leading-relaxed text-ink/80">
                  {lines(withEmail(pick(s.body, s.bodyHi))).map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-hero shadow-card">
            <Image
              src="/gallery/event-1.jpg"
              alt="Food stalls at a celebration served by Bhojpatra partners"
              fill
              sizes="(min-width: 768px) 520px, 100vw"
              className="object-cover"
            />
          </div>
        </section>
      )}

      {/* Why Bhojpatra — one short line per bullet */}
      {whySec && (
        <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 sm:pt-14">
          <h2 className="font-sans text-2xl font-bold tracking-tight text-maroon">
            {pick(whySec.heading, whySec.headingHi).trim()}
          </h2>
          <ul className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {lines(pick(whySec.body, whySec.bodyHi)).map((l) => (
              <li key={l} className="flex items-start gap-2.5 rounded-control border border-cream bg-white px-3.5 py-3 text-[15px] text-ink">
                <span aria-hidden className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-maroon" />
                {l}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Open roles */}
      {rolesSec && (
        <section id="open-roles" className="mx-auto max-w-6xl scroll-mt-28 px-4 pt-10 sm:px-6 sm:pt-14">
          <h2 className="font-sans text-2xl font-bold tracking-tight text-maroon">
            {pick(rolesSec.heading, rolesSec.headingHi).trim()}
          </h2>
          <ul className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {roles.map((r, i) => (
              <li key={r.title} className={roles.length % 3 === 1 && i === roles.length - 1 ? "lg:col-span-3" : ""}>
                <Card padding="md" className="flex h-full flex-col">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cream/50 text-maroon">
                    <Briefcase className="h-5 w-5" />
                  </span>
                  <h3 className="mt-3 font-sans text-base font-bold leading-snug text-ink">{r.title}</h3>
                  {r.meta && (
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-soft">
                      <MapPin className="h-4 w-4 shrink-0 text-maroon" />
                      {r.meta}
                    </p>
                  )}
                  <div className="mt-auto pt-4">
                    <Button href={mailto(`Application: ${r.title}`)} size="md" className="w-full sm:w-auto">
                      {t("Apply", "आवेदन करें")}
                    </Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* General application */}
      <section className="mx-auto max-w-6xl px-4 pb-10 pt-10 sm:px-6 sm:pb-14 sm:pt-14">
        <div className="flex flex-col gap-4 rounded-hero bg-maroon p-5 text-white sm:p-8 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <h2 className="font-sans text-xl font-bold text-cream sm:text-2xl">
              {applySec ? pick(applySec.heading, applySec.headingHi).trim() : t("How to apply", "आवेदन कैसे करें")}
            </h2>
            <div className="mt-2 space-y-1.5 text-[15px] leading-relaxed text-white">
              {applySec &&
                lines(pick(applySec.body, applySec.bodyHi))
                  // The address is shown on the button below.
                  .map((l) => withEmail(dropEmailTail(l)))
                  .filter(Boolean)
                  .map((p, i) => <p key={i}>{p}</p>)}
            </div>
          </div>
          <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row md:flex-col">
            <Button href={mailto("General application")} variant="inverse" size="lg" leftIcon={<Mail className="h-4 w-4" />}>
              {email}
            </Button>
            <Button href="/contact" size="lg" variant="secondary" className="border-cream! text-cream! hover:bg-cream/10!">
              {t("Contact us", "संपर्क करें")}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
