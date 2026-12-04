"use client";

import Image from "next/image";
import { useLang } from "@/lib/i18n";
import { useSitePage } from "@/lib/sitePages";
import { Card } from "@/components/ui";
import { Sparkle, UserHeart } from "@/components/icons";

/**
 * About page body, read live from the admin-editable "about" page
 * (Admin → Content Control → Pages) but laid out as short sections with
 * photos instead of one wall of text:
 *   hero (title + tagline + photo) → intro → story in three image-led
 *   chunks → Vision & Mission cards.
 * Photos are the real event shots already in /public/gallery.
 */

const STORY_IMAGES = [
  { src: "/gallery/event-1.jpg", alt: "Food stalls lined up at an evening celebration" },
  { src: "/gallery/event-5.jpg", alt: "A catered buffet set up for guests" },
  { src: "/gallery/event-3.jpg", alt: "Live food counters lit up at a wedding" },
];

/** Split a CMS body into paragraphs (blank-line or single-line breaks). */
function paragraphs(body: string): string[] {
  return body
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** Split paragraphs into `n` roughly equal, in-order groups. */
function chunk<T>(items: T[], n: number): T[][] {
  const size = Math.ceil(items.length / n);
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** Fix the stored "Out Mission" heading typo without touching the CMS row. */
function cleanHeading(h: string): string {
  return h.trim().replace(/^out mission$/i, "Our Mission");
}

export default function AboutStory() {
  const page = useSitePage("about");
  const { lang } = useLang();
  if (!page) return null;

  const hi = lang === "hi";
  // Hindi copy falls back to English when the admin left it blank.
  const pick = (en: string, hiText: string) => (hi && hiText?.trim() ? hiText : en);
  const title = pick(page.title, page.titleHi).trim();
  const introParas = paragraphs(pick(page.intro, page.introHi));
  // A first intro line wrapped in quotes is the brand tagline.
  const tagline = introParas[0] && /^['"“‘]/.test(introParas[0]) ? introParas[0].replace(/^['"“‘]|['"”’]$/g, "") : "";
  const intro = tagline ? introParas.slice(1) : introParas;

  const [story, ...rest] = page.sections;
  const storyParas = story ? paragraphs(pick(story.body, story.bodyHi)) : [];
  const storyGroups = chunk(storyParas, 3);

  return (
    <div className="text-ink">
      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-6 px-4 pt-4 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:pt-2">
        <div>
          <p className="text-caption font-semibold uppercase tracking-[0.18em] text-maroon">
            {pick(page.eyebrow, page.eyebrowHi)}
          </p>
          <h1 className="mt-2 font-sans text-[1.75rem] font-bold leading-tight tracking-tight text-ink sm:text-4xl">
            {title}
          </h1>
          {tagline && (
            <p className="mt-3 border-l-4 border-maroon pl-3 text-base font-semibold leading-snug text-maroon sm:text-lg">
              {tagline}
            </p>
          )}
        </div>
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-hero shadow-card">
          <Image
            src="/gallery/event-4.jpg"
            alt="Food counters set up for a family celebration"
            fill
            priority
            sizes="(min-width: 1024px) 560px, 100vw"
            className="object-cover"
          />
        </div>
      </section>

      {/* Intro */}
      {intro.length > 0 && (
        <section className="mx-auto max-w-3xl px-4 pt-8 sm:px-6 sm:pt-12">
          <div className="space-y-3 text-[15px] leading-relaxed text-ink/80 sm:text-base">
            {intro.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </section>
      )}

      {/* Story, in three image-led chunks */}
      {story && (
        <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 sm:pt-14">
          <h2 className="text-center font-sans text-2xl font-bold tracking-tight text-maroon sm:text-3xl">
            {cleanHeading(pick(story.heading, story.headingHi))}
          </h2>
          <div className="mt-6 space-y-8 sm:mt-8 sm:space-y-10">
            {storyGroups.map((group, gi) => {
              const img = STORY_IMAGES[gi % STORY_IMAGES.length];
              return (
                <div
                  key={gi}
                  className="grid items-center gap-4 sm:gap-8 md:grid-cols-2"
                >
                  <div className={`relative aspect-[4/3] w-full overflow-hidden rounded-hero shadow-card ${gi % 2 ? "md:order-2" : ""}`}>
                    <Image src={img.src} alt={img.alt} fill sizes="(min-width: 768px) 520px, 100vw" className="object-cover" />
                  </div>
                  <div className="space-y-2.5 text-[15px] leading-relaxed text-ink/80 sm:text-base">
                    {group.map((p, i) =>
                      /\?$/.test(p) ? (
                        <p key={i} className="text-lg font-semibold leading-snug text-maroon sm:text-xl">
                          {p}
                        </p>
                      ) : (
                        <p key={i}>{p}</p>
                      ),
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Vision & Mission (and any further sections) */}
      {rest.length > 0 && (
        <section className="mx-auto grid max-w-6xl gap-4 px-4 pt-10 sm:px-6 sm:pt-14 md:grid-cols-2">
          {rest.map((s, i) => (
            <Card key={s.id} padding="lg" className={rest.length % 2 === 1 && i === rest.length - 1 ? "md:col-span-2" : ""}>
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-cream/50 text-maroon">
                {i % 2 ? <UserHeart className="h-6 w-6" /> : <Sparkle className="h-6 w-6" />}
              </span>
              <h2 className="mt-3 font-sans text-xl font-bold text-maroon">
                {cleanHeading(pick(s.heading, s.headingHi))}
              </h2>
              <div className="mt-2 space-y-2 text-[15px] leading-relaxed text-ink/80">
                {paragraphs(pick(s.body, s.bodyHi)).map((p, j) => (
                  <p key={j}>{p}</p>
                ))}
              </div>
            </Card>
          ))}
        </section>
      )}
    </div>
  );
}
