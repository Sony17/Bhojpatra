import {
  isContentKind,
  newContentId,
  readContent,
  readPublicFaqs,
  upsertContent,
  validateContent,
  type ContentKind,
  type ContentRecord,
} from "@/lib/content";
import { requireRole } from "@/lib/auth";
import { isFaqPlacement } from "@/lib/faqDefaults";

export const dynamic = "force-dynamic";

// GET /api/content?kind=banner|testimonial|faq → { items }
// GET /api/content?kind=faq&placement=chat|partner|partners → public FAQ list
//   (visible only, in admin order, built-in FAQs if the store fails)
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const kindParam = params.get("kind");
  if (kindParam && !isContentKind(kindParam)) {
    return Response.json({ error: "Unknown content kind." }, { status: 400 });
  }
  const placement = params.get("placement");
  if (placement !== null) {
    if (kindParam !== "faq" || !isFaqPlacement(placement)) {
      return Response.json({ error: "Unknown FAQ placement." }, { status: 400 });
    }
    return Response.json(await readPublicFaqs(placement));
  }
  const items = await readContent((kindParam as ContentKind) ?? undefined);
  return Response.json({ items });
}

// POST /api/content { kind, ... } → create a content item
export async function POST(request: Request) {
  const guard = await requireRole("admin");
  if (guard instanceof Response) return guard;
  let body: Record<string, unknown>;
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!isContentKind(body.kind)) {
    return Response.json(
      { error: "A valid content kind is required." },
      { status: 400 },
    );
  }
  const kind = body.kind;
  const check = validateContent(kind, body);
  if (!check.ok || !check.value) {
    return Response.json({ error: check.error ?? "Invalid content." }, { status: 400 });
  }

  const record = { kind, id: newContentId(kind), ...check.value } as ContentRecord;

  try {
    // A new FAQ without an explicit order goes to the end of its place.
    if (record.kind === "faq" && record.order === undefined) {
      const placed = (await readContent("faq")).filter(
        (r) => r.kind === "faq" && r.placement === record.placement,
      );
      record.order =
        placed.reduce((m, r) => Math.max(m, r.kind === "faq" ? (r.order ?? 0) : 0), 0) + 1;
    }
    await upsertContent(record);
  } catch (err) {
    console.error("Failed to create content item", err);
    return Response.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }

  return Response.json({ ok: true, item: record }, { status: 201 });
}
