import {
  ENQUIRY_DOC_MAX_BYTES,
  enquiryDocUrl,
  looksLikePdf,
  saveEnquiryDoc,
} from "@/lib/enquiryDocs";
import { addEnquiry, newEnquiryId, type EnquiryRecord } from "@/lib/enquiries";
import { sendEnquiryAlert } from "@/lib/email";
import {
  BUDGET_BANDS,
  CALL_TIMES,
  FOOD_PREFS,
  MEAL_TIMES,
  SERVICE_STYLES,
  SPECIAL_MAX_GUESTS,
  SPECIAL_MIN_GUESTS,
  isChoice,
  type SpecialChoice,
} from "@/lib/specialEnquiry";
import { isValidEmail, isValidPhone, normalizePhone } from "@/lib/validate";

// Uploads happen at request time — never prerender or cache.
export const dynamic = "force-dynamic";

/**
 * POST /api/leads/enquiry-doc → upload the menu & budget PDF for a
 * custom-package WhatsApp enquiry.
 *
 * multipart/form-data: the guest's "name" and "phone" (always required), an
 * optional "file" (PDF, ≤5 MB) and "message", and the event details. With
 * `form=special` (the full Bhojpatra Special form) occasion, eventDate (or
 * dateFlexible=1), city, guests, mealTime, foodPreference and budgetPerPlate
 * are required too; choice fields must match lib/specialEnquiry. No session — the guest hasn't signed in when they reach out from the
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

  // Event details. Capped so the open endpoint can't store essays.
  const field = (k: string, max = 120) =>
    String(form.get(k) ?? "").trim().slice(0, max) || undefined;
  const bad = (error: string) => Response.json({ error }, { status: 400 });

  const note = field("message", 1000);
  const occasion = field("occasion");
  const city = field("city");
  const venue = field("venue", 200);
  const email = field("email", 160);
  if (email && !isValidEmail(email)) return bad("Please enter a valid email address.");

  // Older callers (and the inline Packages box) post only name + phone; the
  // full Bhojpatra Special form marks itself with `form=special`, and then
  // every launch-required field must be present and valid.
  const full = form.get("form") === "special";

  const dateFlexible = form.get("dateFlexible") === "1";
  const rawDate = field("eventDate", 20);
  let eventDate: string | undefined;
  if (rawDate && !dateFlexible) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) return bad("Please pick a valid event date.");
    const todayIst = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
    if (full && rawDate < todayIst) return bad("The event date can't be in the past.");
    eventDate = rawDate;
  }

  const guestsNum = Number(field("guests", 8));
  const guests = Number.isInteger(guestsNum) && guestsNum > 0 ? guestsNum : undefined;

  const pick = (k: string, list: SpecialChoice[]) => {
    const v = field(k, 40);
    return isChoice(list, v) ? v : undefined;
  };
  const mealTime = pick("mealTime", MEAL_TIMES);
  const foodPreference = pick("foodPreference", FOOD_PREFS);
  const budgetPerPlate = pick("budgetPerPlate", BUDGET_BANDS);
  const callTime = pick("callTime", CALL_TIMES);
  const serviceStyles = form
    .getAll("serviceStyles")
    .filter((v): v is string => isChoice(SERVICE_STYLES, v))
    .filter((v, i, all) => all.indexOf(v) === i);

  if (full) {
    if (!occasion) return bad("Please choose the occasion.");
    if (!eventDate && !dateFlexible) return bad("Please pick the event date, or tick “Date not fixed yet”.");
    if (!city) return bad("Please choose the city.");
    if (!guests || guests < SPECIAL_MIN_GUESTS || guests > SPECIAL_MAX_GUESTS)
      return bad(`Please enter a guest count between ${SPECIAL_MIN_GUESTS} and ${SPECIAL_MAX_GUESTS.toLocaleString("en-IN")}.`);
    if (!mealTime) return bad("Please choose the meal.");
    if (!foodPreference) return bad("Please choose the food preference.");
    if (!budgetPerPlate) return bad("Please choose a budget per plate.");
  }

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
      // Optional on the form; the admin table renders "" as "—".
      email: email ?? "",
      phone: normalizePhone(rawPhone),
      subject: "Bhojpatra Special",
      message:
        note ??
        (url
          ? "Bhojpatra Special request, with a custom menu & budget PDF attached."
          : "Bhojpatra Special request."),
      source: "custom-package",
      createdAt: new Date().toISOString(),
      ...(url ? { documentUrl: url, documentName } : {}),
      ...(occasion ? { occasion } : {}),
      ...(city ? { city } : {}),
      ...(venue ? { venue } : {}),
      ...(eventDate ? { eventDate } : {}),
      ...(dateFlexible ? { dateFlexible } : {}),
      ...(guests ? { guests } : {}),
      ...(mealTime ? { mealTime } : {}),
      ...(foodPreference ? { foodPreference } : {}),
      ...(budgetPerPlate ? { budgetPerPlate } : {}),
      ...(serviceStyles.length ? { serviceStyles } : {}),
      ...(callTime ? { callTime } : {}),
    };
    await addEnquiry(record);

    // Owner alert — the enquiry is already saved, so a mail failure only logs.
    try {
      await sendEnquiryAlert(record);
    } catch (err) {
      console.error("Bhojpatra Special alert email failed", err);
    }

    return Response.json({ ok: true, id: record.id, url }, { status: 201 });
  } catch (err) {
    console.error("Failed to store enquiry document", err);
    return Response.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}
