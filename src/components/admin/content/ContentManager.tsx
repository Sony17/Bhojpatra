"use client";

import { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/admin/shared/PageHeader";
import WidgetCard from "@/components/admin/shared/WidgetCard";
import Tabs, { type TabItem } from "@/components/admin/shared/Tabs";
import EmptyState from "@/components/admin/shared/EmptyState";
import LoadErrorNotice from "@/components/admin/shared/LoadErrorNotice";
import SaveStatus from "@/components/admin/shared/SaveStatus";
import { useSaveAction } from "@/components/admin/shared/useSaveAction";
import { StarSolid } from "@/components/admin/shared/icons";
import { Button } from "@/components/ui";
import {
  useHomeContent,
  useHomeContentLoaded,
  saveHomeContent,
} from "@/lib/homeContent";
import { saveErrorMessage } from "@/lib/saveErrors";
import PagesTab from "./PagesTab";
import ContactInfoTab from "./ContactInfoTab";
import HomePageTab from "./HomePageTab";
import StallTilesTab from "./StallTilesTab";
import FaqsTab from "./FaqsTab";
import { useLang } from "@/lib/i18n";

const TABS: TabItem[] = [
  { id: "home", label: "Home Page" },
  { id: "pages", label: "Pages" },
  { id: "contact", label: "Contact Info" },
  { id: "stalls", label: "Single Stall Tiles" },
  { id: "testimonials", label: "Reviews & Testimonials" },
];

export default function ContentManager() {
  const { t } = useLang();
  const [tab, setTab] = useState("home");
  const tabs: TabItem[] = [...TABS, { id: "faqs", label: t("FAQs", "FAQ") }];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin Panel"
        title="Content Control"
        subtitle="Edit the home page, site pages, contact details, Single Stall tile photos, customer reviews, home-page testimonials and FAQs."
      />
      <Tabs tabs={tabs} active={tab} onChange={setTab} />
      {tab === "home" && <HomePageTab />}
      {tab === "pages" && <PagesTab />}
      {tab === "contact" && <ContactInfoTab />}
      {tab === "stalls" && <StallTilesTab />}
      {tab === "testimonials" && <TestimonialsTab />}
      {tab === "faqs" && <FaqsTab />}
    </div>
  );
}

/* ── Testimonials (mirrors the public home page) ──────────────────────────── */

// A customer review row as returned by GET /api/admin/reviews — the subset of
// the public `StoredReview` shape this tab renders.
interface AdminReview {
  id: string;
  vendor: string;
  name: string;
  occasion: string;
  city: string;
  rating: number;
  comment: string;
  createdAt: string;
  hidden?: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** Two rows of the two-column customer-reviews grid. */
const REVIEWS_PER_PAGE = 4;

type ReviewPeriod = "week" | "month" | "all";
const REVIEW_PERIODS: { id: ReviewPeriod; label: string }[] = [
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "all", label: "All time" },
];

/** Filled maroon stars, clamped to 0–5. */
function Stars({ rating }: { rating: number }) {
  return (
    <div className="mt-0.5 flex items-center gap-0.5 text-maroon">
      {Array.from({ length: Math.max(0, Math.min(5, Math.round(rating))) }).map(
        (_, i) => (
          <StarSolid key={i} className="h-3.5 w-3.5" />
        ),
      )}
    </div>
  );
}

/**
 * Everything shown in the home-page testimonials carousel, gathered in one place
 * so an admin can take any of it down. The carousel reads two sources and this
 * tab mirrors both:
 *   1. Live customer reviews (the `reviews` table) — hide / restore per review.
 *   2. Curated testimonials (the home-content store, also editable under the
 *      Home Page tab) — remove per item.
 */
function TestimonialsTab() {
  const home = useHomeContent();
  const homeLoaded = useHomeContentLoaded();
  const curated = home.testimonials.items;

  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  // Outcome of the last hide / restore / remove, shown above both lists.
  const action = useSaveAction();

  // Narrow the (potentially long) review list to a recent window, then page
  // through it two rows at a time so the section never dumps everything at once.
  const [period, setPeriod] = useState<ReviewPeriod>("month");
  const [page, setPage] = useState(0);
  // "Now" is stamped once when the list loads (in an async callback, never during
  // render) so the week / month windows have a stable reference point.
  const [loadedAt, setLoadedAt] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/reviews", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((json) => {
        // Only reviews with a written comment surface as testimonials.
        if (active && json?.reviews) {
          setReviews(
            (json.reviews as AdminReview[]).filter((r) => r.comment?.trim()),
          );
        }
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) {
          setLoadedAt(Date.now());
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const retryLoad = () => {
    setLoadError(false);
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  // Switch window and jump back to the first page in one user action (avoids a
  // page-resetting effect).
  const selectPeriod = (next: ReviewPeriod) => {
    setPeriod(next);
    setPage(0);
  };

  // Reviews within the selected window (week / month / all), newest first.
  const filtered = useMemo(() => {
    if (period === "all" || !loadedAt) return reviews;
    const windowMs = period === "week" ? 7 * DAY_MS : 30 * DAY_MS;
    const cutoff = loadedAt - windowMs;
    return reviews.filter((r) => {
      const t = new Date(r.createdAt).getTime();
      return Number.isFinite(t) && t >= cutoff;
    });
  }, [reviews, period, loadedAt]);

  // Two rows of the two-column grid per page.
  const pageCount = Math.max(1, Math.ceil(filtered.length / REVIEWS_PER_PAGE));
  const clampedPage = Math.min(page, pageCount - 1);
  const visible = filtered.slice(
    clampedPage * REVIEWS_PER_PAGE,
    clampedPage * REVIEWS_PER_PAGE + REVIEWS_PER_PAGE,
  );

  // Optimistically hide / restore a customer review; roll back on failure.
  const setHidden = async (id: string, hidden: boolean) => {
    const prev = reviews;
    const ok = await action.run(async () => {
      setReviews((rs) => rs.map((r) => (r.id === id ? { ...r, hidden } : r)));
      const res = await fetch(`/api/admin/reviews/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hidden }),
      });
      if (!res.ok) throw new Error(await saveErrorMessage(res));
    });
    if (!ok) setReviews(prev);
  };

  // Drop a curated testimonial from the home content and persist. Guarded on
  // `homeLoaded` so a click before the fetch lands can't save the seed defaults
  // over the stored content.
  const removeCurated = (id: string) => {
    if (!homeLoaded) return;
    if (!window.confirm("Remove this testimonial from the home page?")) return;
    const nextItems = curated.filter((t) => t.id !== id);
    // On failure the shared home cache rolls back, so the card reappears.
    void action.run(() =>
      saveHomeContent({
        ...home,
        testimonials: { ...home.testimonials, items: nextItems },
      }),
    );
  };

  return (
    <div className="space-y-8">
      {action.state === "error" && (
        <p className="rounded-xl border border-maroon/30 bg-cream-2 px-4 py-3">
          <SaveStatus state={action.state} message={action.message} />
        </p>
      )}
      {loadError && <LoadErrorNotice what="customer reviews" onRetry={retryLoad} />}
      {/* Live customer reviews */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-ink">Customer reviews</h3>
            <p className="mt-0.5 max-w-2xl text-sm text-ink-soft">
              Real reviews left by customers. These show in the home-page
              testimonials carousel (one per order). Remove any you don&rsquo;t
              want shown — it&rsquo;s hidden from the whole site and stops counting
              toward the vendor&rsquo;s rating. You can restore it later.
            </p>
          </div>
          <div className="flex shrink-0 rounded-full border border-cream-3 bg-cream/40 p-0.5">
            {REVIEW_PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => selectPeriod(p.id)}
                aria-pressed={period === p.id}
                className={
                  "rounded-full px-3 py-1 text-xs font-medium transition-colors " +
                  (period === p.id
                    ? "bg-maroon text-cream"
                    : "text-ink-soft hover:text-ink")
                }
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title={
              loading
                ? "Loading reviews…"
                : reviews.length === 0
                  ? "No customer reviews yet"
                  : "No reviews in this period"
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {visible.map((r) => (
              <WidgetCard
                key={r.id}
                className={r.hidden ? "opacity-60" : undefined}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">
                      {r.name}
                      {(r.occasion || r.city) && (
                        <span className="text-xs font-normal text-ink-soft">
                          {" · "}
                          {[r.occasion, r.city].filter(Boolean).join(" · ")}
                        </span>
                      )}
                    </p>
                    <Stars rating={r.rating} />
                  </div>
                  <span
                    className={
                      "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium " +
                      (r.hidden
                        ? "bg-cream-2 text-ink-soft"
                        : "bg-maroon/10 text-maroon")
                    }
                  >
                    {r.hidden ? "Hidden" : "On home page"}
                  </span>
                </div>
                <p className="mt-2 text-sm text-ink-soft">
                  &ldquo;{r.comment}&rdquo;
                </p>
                <p className="mt-2 text-xs text-ink-soft">
                  {r.vendor} · {new Date(r.createdAt).toLocaleDateString()}
                </p>
                {r.hidden ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setHidden(r.id, false)}
                    className="mt-3"
                  >
                    Restore
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setHidden(r.id, true)}
                    className="mt-3"
                  >
                    Remove from site
                  </Button>
                )}
              </WidgetCard>
            ))}
          </div>
        )}

        {pageCount > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-ink-soft">
              Showing {clampedPage * REVIEWS_PER_PAGE + 1}–
              {clampedPage * REVIEWS_PER_PAGE + visible.length} of{" "}
              {filtered.length}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={clampedPage === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                Previous
              </Button>
              <span className="text-xs font-medium text-ink-soft">
                Page {clampedPage + 1} of {pageCount}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={clampedPage >= pageCount - 1}
                onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </section>

      {/* Curated testimonials */}
      <section className="space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-ink">Curated testimonials</h3>
          <p className="mt-0.5 text-sm text-ink-soft">
            Hand-written testimonials that also appear in the carousel. Add or edit
            them under the{" "}
            <a
              href="/admin/content"
              className="font-semibold text-maroon hover:underline"
            >
              Home Page
            </a>{" "}
            tab; remove one here to take it off the home page.
          </p>
        </div>

        {curated.length === 0 ? (
          <EmptyState title="No curated testimonials" />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {curated.map((t) => (
              <WidgetCard key={t.id}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">
                      {t.name}
                      {t.role && (
                        <span className="text-xs font-normal text-ink-soft">
                          {" · "}
                          {t.role}
                        </span>
                      )}
                    </p>
                    <Stars rating={t.rating} />
                  </div>
                  <span className="shrink-0 rounded-full bg-cream-2 px-2.5 py-0.5 text-[11px] font-medium text-ink-soft">
                    Curated
                  </span>
                </div>
                <p className="mt-2 text-sm text-ink-soft">
                  &ldquo;{t.quote}&rdquo;
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => removeCurated(t.id)}
                  disabled={!homeLoaded}
                  className="mt-3"
                >
                  Remove from site
                </Button>
              </WidgetCard>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
