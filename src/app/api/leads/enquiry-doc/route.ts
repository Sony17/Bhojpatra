import {
  ENQUIRY_DOC_MAX_BYTES,
  enquiryDocUrl,
  looksLikePdf,
  saveEnquiryDoc,
} from "@/lib/enquiryDocs";
import { addEnquiry, newEnquiryId, type EnquiryRecord } from "@/lib/enquiries";
import { isValidPhone, normalizePhone } from "@/lib/validate";

// Uploads happen at request time — never prerender or cache.
export const dynamic = "force-dynamic";

/**
 * POST /api/leads/enquiry-doc → upload the menu & budget PDF for a
 * custom-package WhatsApp enquiry.
 *
 * multipart/form-data: the guest's "name" and "phone" (required), plus an
 * optional "file" (PDF, ≤5 MB), "message" and event details ("occasion",
 * "city", "eventDate", "guests"). No session — the guest hasn't signed in when they reach out from the
 * homepage (same posture as the lead-capture POST), so the name and number are
 * what identify them; PDF-only with a magic-byte check keeps the open endpoint
 * from becoming a general file-hosting sink.
 *
 * The upload also files an enquiry (`source: "custom-package"`) so the request
 * lands in the admin Enquiries console with the PDF linked — the admin sees it
 * even if the guest never sends the WhatsApp message. The returned same-origin
 * URL is what the client appends to that message.
 */
export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Expected a file upload." }, { status: 400 });
  }

  const name = String(form.get("name") ?? "").trim();
  const rawPhone = String(form.get("phone") ?? "").trim();
  if (!name) {
    return Response.json({ error: "Please enter your name." }, { status: 400 });
  }
  if (!isValidPhone(rawPhone)) {
    return Response.json(
      { error: "Please enter a valid 10-digit mobile number." },
      { status: 400 },
    );
  }

  // Optional extras: a free-text note and the event details the hero bar
  // already collected. Capped so the open endpoint can't store essays.
  const field = (k: string, max = 120) =>
    String(form.get(k) ?? "").trim().slice(0, max) || undefined;
  const note = field("message", 1000);
  const occasion = field("occasion");
  const city = field("city");
  const eventDate = field("eventDate", 20);
  const guestsNum = Number(field("guests", 8));
  const guests = Number.isFinite(guestsNum) && guestsNum > 0 ? guestsNum : undefined;

  // The PDF is optional — the enquiry is filed either way.
  const raw = form.get("file");
  const file = raw instanceof File && raw.size > 0 ? raw : null;
  if (file && file.type && file.type !== "application/pdf") {
    return Response.json(
      { error: "Unsupported format. Upload a PDF." },
      { status: 415 },
    );
  }
  if (file && file.size > ENQUIRY_DOC_MAX_BYTES) {
    return Response.json(
      { error: "File is too large. Maximum size is 5 MB." },
      { status: 413 },
    );
  }

  try {
    let url: string | undefined;
    let documentName: string | undefined;
    if (file) {
      const bytes = Buffer.from(await file.arrayBuffer());
      if (!looksLikePdf(bytes)) {
        return Response.json(
          { error: "That file doesn't look like a PDF." },
          { status: 415 },
        );
      }
      const doc = await saveEnquiryDoc(bytes, file.name);
      url = enquiryDocUrl(doc);
      documentName = doc.fileName;
    }

    const record: EnquiryRecord = {
      id: newEnquiryId(),
      name,
      // Not collected — the home-page form asks only for a name and number
      // so it stays one step. The admin table renders this as "—".
      email: "",
      phone: normalizePhone(rawPhone),
      subject: "Bhojpatra Special",
      message:
        note ??
        (url
          ? "Bhojpatra Special request from the home page, with a custom menu & budget PDF attached."
          : "Bhojpatra Special request from the home page."),
      source: "custom-package",
      createdAt: new Date().toISOString(),
      ...(url ? { documentUrl: url, documentName } : {}),
      ...(occasion ? { occasion } : {}),
      ...(city ? { city } : {}),
      ...(eventDate ? { eventDate } : {}),
      ...(guests ? { guests } : {}),
    };
    await addEnquiry(record);

    return Response.json({ ok: true, url }, { status: 201 });
  } catch (err) {
    console.error("Failed to store enquiry document", err);
    return Response.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}
