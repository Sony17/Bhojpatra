import {
  addEnquiry,
  newEnquiryId,
  readEnquiries,
  type EnquiryRecord,
} from "@/lib/enquiries";
import { isValidEmail, isValidPhone, normalizePhone } from "@/lib/validate";
import { sendEnquiryAlert } from "@/lib/email";
import { requireRole } from "@/lib/auth";
import { forDataView } from "@/lib/testDataServer";

export const dynamic = "force-dynamic";

// POST /api/contact → capture a contact-form enquiry
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!name) {
    return Response.json({ error: "Please enter your name." }, { status: 400 });
  }
  // Email is optional on the contact form — validate only when one is given.
  const email = typeof body.email === "string" ? body.email.trim() : "";
  if (email && !isValidEmail(email)) {
    return Response.json(
      { error: "Please enter a valid email address." },
      { status: 400 },
    );
  }
  const subject =
    typeof body.subject === "string" && body.subject.trim()
      ? body.subject.trim()
      : "General";
  // An account-deletion request (the /delete-account page, the apps'
  // fallback) may come without a phone, but then needs an email to verify.
  const deletionRequest = /^account deletion/i.test(subject);
  const hasPhone = isValidPhone(body.phone);
  if (!hasPhone && !(deletionRequest && email && !body.phone)) {
    return Response.json(
      {
        error: deletionRequest
          ? "Please enter a valid 10-digit mobile number or your account email."
          : "Please enter a valid 10-digit mobile number.",
      },
      { status: 400 },
    );
  }
  if (!message) {
    return Response.json({ error: "Please enter a message." }, { status: 400 });
  }

  const record: EnquiryRecord = {
    id: newEnquiryId(),
    name,
    email: email.toLowerCase(),
    phone: hasPhone ? normalizePhone((body.phone as string).trim()) : "",
    subject,
    message,
    source: "contact-page",
    createdAt: new Date().toISOString(),
  };

  try {
    await addEnquiry(record);
    // Alert the owners so a new enquiry is actioned promptly (best-effort).
    await sendEnquiryAlert(record);
  } catch (err) {
    console.error("Failed to persist enquiry", err);
    return Response.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }

  return Response.json({ ok: true }, { status: 201 });
}

// GET /api/contact → list enquiries (newest first) for the admin.
export async function GET() {
  const guard = await requireRole("admin");
  if (guard instanceof Response) return guard;
  const enquiries = await forDataView(await readEnquiries(), (t, e) => t.email(e.email));
  enquiries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return Response.json({ enquiries });
}
