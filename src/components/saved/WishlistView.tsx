"use client";

import Image from "next/image";
import Link from "next/link";
import { Button, Container, EmptyState } from "@/components/ui";
import { useLang } from "@/lib/i18n";
import { photoNeedsUnoptimized } from "@/lib/photoLinks";
import { useWishlist, type WishlistItem } from "@/lib/wishlist";

/** /wishlist — the caterers and venues saved with the heart, newest first. */
export default function WishlistView() {
  const { t } = useLang();
  const { items, remove } = useWishlist();

  const groups: { kind: WishlistItem["kind"]; title: string }[] = [
    { kind: "vendor", title: t("Caterers", "कैटरर") },
    { kind: "venue", title: t("Venues", "वेन्यू") },
  ];

  return (
    <Container size="md" className="py-8 sm:py-12">
      <h1 className="font-display text-[32px] leading-tight text-maroon sm:text-[42px]">
        {t("your wishlist", "आपकी विशलिस्ट")}
      </h1>
      <p className="mt-1 text-sm text-black/70">
        {t(
          "Saved on this device. Tap the heart on any caterer or venue to add it here.",
          "इस डिवाइस पर सेव। किसी भी कैटरर या वेन्यू पर दिल दबाकर यहाँ जोड़ें।",
        )}
      </p>

      {items.length === 0 ? (
        <EmptyState
          className="mt-8"
          title={t("Nothing saved yet", "अभी कुछ सेव नहीं है")}
          message={t(
            "Browse caterers and venues and tap the heart to keep your favourites here.",
            "कैटरर और वेन्यू देखें और पसंदीदा को यहाँ रखने के लिए दिल दबाएँ।",
          )}
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button href="/vendors">{t("Explore Caterers", "कैटरर देखें")}</Button>
              <Button href="/venues" variant="secondary">{t("Find Venues", "वेन्यू खोजें")}</Button>
            </div>
          }
        />
      ) : (
        groups.map(({ kind, title }) => {
          const list = items.filter((i) => i.kind === kind);
          if (list.length === 0) return null;
          return (
            <section key={kind} className="mt-8">
              <h2 className="font-sans text-lg font-bold text-black">
                {title} <span className="font-semibold text-black/50">({list.length})</span>
              </h2>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {list.map((item) => (
                  <li
                    key={item.key}
                    className="relative flex items-center gap-3 rounded-2xl bg-white p-2.5 shadow-[0_1px_3px_rgba(0,0,0,0.05),0_12px_28px_-18px_rgba(0,0,0,0.3)] ring-1 ring-cream"
                  >
                    <Link
                      href={item.href}
                      className="flex min-w-0 flex-1 items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon"
                    >
                      <span className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-cream">
                        {item.image && (
                          <Image
                            src={item.image}
                            unoptimized={photoNeedsUnoptimized(item.image)}
                            alt=""
                            fill
                            sizes="80px"
                            className="object-cover"
                          />
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="line-clamp-1 font-bold text-black">{item.name}</span>
                        {item.subtitle && (
                          <span className="line-clamp-1 text-sm text-black/60">{item.subtitle}</span>
                        )}
                        <span className="mt-0.5 inline-flex items-center gap-1 text-sm font-bold text-maroon">
                          {t("View", "देखें")}
                          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-3.5 w-3.5">
                            <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                      </span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => remove(item.key)}
                      aria-label={t(`Remove ${item.name}`, `${item.name} हटाएँ`)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-maroon text-white transition-transform active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon"
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
                        <path d="M12 20.5s-7.5-4.6-9.2-9.4C1.6 7.6 3.9 4.5 7.2 4.5c2 0 3.6 1.1 4.8 2.8 1.2-1.7 2.8-2.8 4.8-2.8 3.3 0 5.6 3.1 4.4 6.6-1.7 4.8-9.2 9.4-9.2 9.4Z" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}
    </Container>
  );
}
