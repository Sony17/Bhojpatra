import { getSessionUser, requireRole } from "@/lib/auth";
import { forDataView } from "@/lib/testDataServer";
import { newFeedbackId, readFeedback, saveFeedback } from "@/lib/feedback";
import {
  FEEDBACK_MESSAGE_MAX,
  FEEDBACK_SOURCES,
  HEARD_FROM_VALUES,
  type FeedbackRecord,
  type FeedbackSource,
} from "@/lib/feedbackOptions";
import { isValidEmail } from "@/lib/validate";

export const dynamic = "force-dynamic";

const str = (v: unknown, max: number) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

// POST /api/feedback → platform-experience rating + "how did you hear about
// us" (+ optional note). Open to everyone, signed in or not; when there is a
// session, identity comes from it rather than from the body.
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  // Honeypot: real forms leave this hidden field empty. Pretend success.
  if (str(body.website, 200)) return Response.json({ ok: true }, { status: 201 });

  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return Response.json(
      { error: "Please rate your experience from 1 to 5." },
      { status: 400 },
    );
  }
  const heardFrom = str(body.heardFrom, 60);
  if (!HEARD_FROM_VALUES.includes(heardFrom)) {
    return Response.json(
      { error: "Please tell us how you heard about Bhojpatra." },
      { status: 400 },
    );
  }
  const heardFromOther = heardFrom === "Other" ? str(body.heardFromOther, 120) : "";
  const message = str(body.message, FEEDBACK_MESSAGE_MAX);
  const source: FeedbackSource = (FEEDBACK_SOURCES as readonly string[]).includes(
    String(body.source),
  )
    ? (body.source as FeedbackSource)
    : "web";
  const appVersion = source === "web" ? "" : str(body.appVersion, 30);

  const user = await getSessionUser().catch(() => null);
  const typedEmail = str(body.email, 200).toLowerCase();
  if (!user && typedEmail && !isValidEmail(typedEmail)) {
    return Response.json(
      { error: "Please enter a valid email address, or leave it blank." },
      { status: 400 },
    );
  }

  const record: FeedbackRecord = {
    id: newFeedbackId(),
    createdAt: new Date().toISOString(),
    rating,
    heardFrom,
    ...(heardFromOther ? { heardFromOther } : {}),
    ...(message ? { message } : {}),
    source,
    ...(appVersion ? { appVersion } : {}),
    ...(user
      ? {
          userId: user.id,
          email: user.email,
          role: user.role,
          ...(user.name?.trim() ? { name: user.name.trim() } : {}),
        }
      : {
          ...(str(body.name, 100) ? { name: str(body.name, 100) } : {}),
          ...(typedEmail ? { email: typedEmail } : {}),
        }),
  };

  try {
    await saveFeedback(record);
  } catch (err) {
    console.error("Failed to save feedback", err);
    return Response.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
  return Response.json({ ok: true, id: record.id }, { status: 201 });
}

// GET /api/feedback → every feedback entry, newest first (admin).
export async function GET() {
  const guard = await requireRole("admin");
  if (guard instanceof Response) return guard;
  return Response.json({
    feedback: await forDataView(await readFeedback(), (t, f) => t.contact(f)),
  });
}
