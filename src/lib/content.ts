/**
 * CMS content store.
 *
 * Banners, testimonials and FAQs all live in one `content_items` table,
 * discriminated by a `kind` field. Backs the admin "Content Manager" tabs.
 * Items are hard-deletable. Seeded from the former mock lists on first empty
 * read.
 */
import { randomUUID } from "crypto";
import { createStore } from "@/lib/store";
import type {
  ContentBanner,
  ContentTestimonial,
  ContentFaq,
} from "@/lib/admin/types";
import {
  contentBanners as SEED_BANNERS,
  contentFaqs as SEED_FAQS,
} from "@/lib/admin/mockData";
import {
  defaultFaqRecords,
  faqSeedMarker,
  isFaqPlacement,
  isPlacedFaq,
  loadPublicFaqs,
  needsFaqSeed,
  type PublicFaq,
} from "@/lib/faqDefaults";
import type { FaqPlacement } from "@/lib/admin/types";

export type ContentKind = "banner" | "testimonial" | "faq";

export const CONTENT_KINDS: ContentKind[] = ["banner", "testimonial", "faq"];

export type ContentRecord =
  | ({ kind: "banner" } & ContentBanner)
  | ({ kind: "testimonial" } & ContentTestimonial)
  | ({ kind: "faq" } & ContentFaq);
const store = createStore<ContentRecord>({
  table: "content_items",
  idField: "id",
});

const ID_PREFIX: Record<ContentKind, string> = {
  banner: "BN",
  testimonial: "TS",
  faq: "FQ",
};

export function isContentKind(v: unknown): v is ContentKind {
  return v === "banner" || v === "testimonial" || v === "faq";
}

export function newContentId(kind: ContentKind): string {
  return `${ID_PREFIX[kind]}-${randomUUID().slice(0, 6).toUpperCase()}`;
}

/** One content item by id. FAQ rows without a placement (old sample rows and
 *  the seed marker) are treated as not found, so the [id] routes can never
 *  read, edit, publish or delete them. */
export async function getContent(id: string): Promise<ContentRecord | null> {
  const rec = await store.get(id);
  if (rec && rec.kind === "faq" && !isPlacedFaq(rec)) return null;
  return rec;
}

export function upsertContent(rec: ContentRecord): Promise<void> {
  return store.upsert(rec);
}

export function removeContent(id: string): Promise<void> {
  return store.remove(id);
}

/** Every content item, seeding all three kinds the first time the store is
 *  empty. Filter by `kind` in the caller. */
export async function ensureSeededContent(): Promise<ContentRecord[]> {
  const rows = await store.list();
  if (rows.length) return rows;
  const seeded: ContentRecord[] = [
    ...SEED_BANNERS.map((b) => ({ kind: "banner" as const, ...b })),
    ...SEED_FAQS.map((f) => ({ kind: "faq" as const, ...f })),
  ];
  await store.upsertMany(seeded);
  return seeded;
}

/**
 * One-time FAQ seed. `ensureSeededContent` only seeds an empty table, so on a
 * live database the built-in FAQs are copied in here instead: while no FAQ row
 * has a placement, upsert the 13 defaults under stable ids. Idempotent (same
 * ids every time) and never touches legacy rows (they keep no placement).
 */
export async function ensureFaqSeed(
  rows: ContentRecord[],
  upsertMany: (recs: ContentRecord[]) => Promise<void> = (recs) => store.upsertMany(recs),
): Promise<ContentRecord[]> {
  const faqs = rows.filter((r): r is Extract<ContentRecord, { kind: "faq" }> => r.kind === "faq");
  if (!needsFaqSeed(faqs)) return rows;
  const seeded: ContentRecord[] = [
    ...defaultFaqRecords().map((f) => ({ kind: "faq" as const, ...f })),
    { kind: "faq" as const, ...faqSeedMarker() },
  ];
  await upsertMany(seeded);
  const ids = new Set(seeded.map((r) => r.id));
  return [...rows.filter((r) => !ids.has(r.id)), ...seeded];
}

/** Every content item of a kind. FAQ rows without a placement (old sample
 *  rows) are left in the table but never returned. */
export async function readContent(kind?: ContentKind): Promise<ContentRecord[]> {
  let rows = await ensureSeededContent();
  if (!kind || kind === "faq") rows = await ensureFaqSeed(rows);
  rows = rows.filter((r) => r.kind !== "faq" || isPlacedFaq(r));
  return kind ? rows.filter((r) => r.kind === kind) : rows;
}

/** The public FAQ list for one place (visible, ordered, no admin fields);
 *  falls back to the built-in FAQs if the store fails. */
export function readPublicFaqs(
  placement: FaqPlacement,
): Promise<{ items: PublicFaq[]; fallback: boolean }> {
  return loadPublicFaqs(placement, async () =>
    (await readContent("faq")).filter((r) => r.kind === "faq"),
  );
}

export interface ContentValidation {
  ok: boolean;
  error?: string;
  value?: Record<string, unknown>;
}

/**
 * Validate a content create/update body for the given kind. `partial` allows an
 * update carrying only some fields.
 */
export function validateContent(
  kind: ContentKind,
  body: Record<string, unknown>,
  partial = false,
): ContentValidation {
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const need = (v: unknown) => typeof v === "string" && v.trim().length > 0;

  if (kind === "banner") {
    const out: Partial<ContentBanner> = {};
    if (body.title !== undefined || !partial) {
      if (!need(body.title))
        return { ok: false, error: "Banner title is required." };
      out.title = str(body.title);
    }
    if (body.subtitle !== undefined || !partial) out.subtitle = str(body.subtitle);
    if (body.placement !== undefined || !partial)
      out.placement = str(body.placement) || "Homepage";
    if (body.active !== undefined || !partial) out.active = Boolean(body.active);
    return { ok: true, value: out };
  }

  if (kind === "testimonial") {
    const out: Partial<ContentTestimonial> = {};
    if (body.name !== undefined || !partial) {
      if (!need(body.name))
        return { ok: false, error: "Reviewer name is required." };
      out.name = str(body.name);
    }
    if (body.quote !== undefined || !partial) {
      if (!need(body.quote))
        return { ok: false, error: "A quote is required." };
      out.quote = str(body.quote);
    }
    if (body.city !== undefined || !partial) out.city = str(body.city);
    if (body.rating !== undefined || !partial) {
      const r = Number(body.rating);
      out.rating = Number.isFinite(r) ? Math.min(5, Math.max(1, Math.round(r))) : 5;
    }
    if (body.visible !== undefined || !partial) out.visible = Boolean(body.visible);
    return { ok: true, value: out };
  }

  // faq — every message is bilingual ("English / हिंदी") for the admin form.
  const out: Partial<ContentFaq> = {};
  const text = (
    key: "question" | "questionHi" | "answer" | "answerHi",
    max: number,
    missing: string,
    tooLong: string,
  ): string | null => {
    if (body[key] === undefined && partial) return null;
    if (!need(body[key])) return missing;
    const v = str(body[key]);
    if (v.length > max) return tooLong;
    out[key] = v;
    return null;
  };
  const err =
    text("question", 200, "A question is required. / सवाल ज़रूरी है।",
      "Keep the question under 200 characters. / सवाल 200 अक्षरों से छोटा रखें।") ??
    text("questionHi", 200, "A Hindi question is required. / हिंदी में सवाल ज़रूरी है।",
      "Keep the Hindi question under 200 characters. / हिंदी सवाल 200 अक्षरों से छोटा रखें।") ??
    text("answer", 1000, "An answer is required. / जवाब ज़रूरी है।",
      "Keep the answer under 1000 characters. / जवाब 1000 अक्षरों से छोटा रखें।") ??
    text("answerHi", 1000, "A Hindi answer is required. / हिंदी में जवाब ज़रूरी है।",
      "Keep the Hindi answer under 1000 characters. / हिंदी जवाब 1000 अक्षरों से छोटा रखें।");
  if (err) return { ok: false, error: err };
  if (body.placement !== undefined || !partial) {
    if (!isFaqPlacement(body.placement))
      return { ok: false, error: "Choose where this FAQ shows. / FAQ कहाँ दिखे, चुनें।" };
    out.placement = body.placement;
  }
  if (body.order !== undefined) {
    const o = Number(body.order);
    if (typeof body.order !== "number" || !Number.isFinite(o))
      return { ok: false, error: "Invalid order. / गलत क्रम।" };
    out.order = o;
  }
  if (body.visible !== undefined || !partial) out.visible = Boolean(body.visible);
  return { ok: true, value: out };
}
