import { randomUUID } from "node:crypto";
import { sendVendorApplicationAlert } from "@/lib/email";
import { EMAIL_RE, normalizePhone, PHONE_RE } from "@/lib/validate";
import { cleanCateringCategories, type VendorDietaryOffering } from "@/lib/vendorMenus";
import { sellsFood } from "@/lib/vendorListingRules";
import { FIXED_PRIMARY_KITCHEN_CITY } from "@/lib/vendorDashboardFlags";
import { parseSetupCall } from "@/lib/vendorSetupCall";
import {
  FAST_TRACK_BRAND_KINDS,
  FAST_TRACK_IMAGE_TYPES,
  FAST_TRACK_FILE_KINDS,
  FAST_TRACK_MAX_BYTES,
  FAST_TRACK_MAX_FILES,
  FAST_TRACK_TYPES,
  saveFastTrackFile,
  sniffType,
  type FastTrackAttachment,
  type FastTrackFileKind,
} from "@/lib/vendorFastTrackFiles";
import {
  readVendorApplications,
  saveVendorApplication,
  withHistory,
  type VendorApplicationRecord,
} from "@/lib/vendorApplications";

export const dynamic = "force-dynamic";

const DIETS: VendorDietaryOffering[] = ["veg", "non-veg", "both"];

const SERVICE_LABELS: Record<string, string> = {
  "full-catering": "Feast / Catering",
  "single-stall": "Single Stall",
  "live-stall": "Live Counters",
  "baina-box": "Baina Gift Boxes",
  essential: "Event Essentials",
};

/** Basic spam guard: at most RATE_MAX submissions per RATE_WINDOW_MS from one
 *  client IP (per server instance; best-effort, not a hard quota). */
const RATE_MAX = 5;
const RATE_WINDOW_MS = 10 * 60_000;
const recent = new Map<string, number[]>();
function rateLimited(ip: string, now: number): boolean {
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (hits.length >= RATE_MAX) {
    recent.set(ip, hits);
    return true;
  }
  hits.push(now);
  recent.set(ip, hits);
  if (recent.size > 5000) recent.clear();
  return false;
}
function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  return (fwd ? fwd.split(",")[0] : request.headers.get("x-real-ip") ?? "unknown").trim();
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * POST /api/vendor/fast-track — the public, no-login vendor form
 * (/vendor/fast-track). Creates (or, for the same mobile, refreshes) ONE
 * ownerless Pending application tagged `source: "fast-track"` that shows in
 * Admin → Vendor Approvals. Approval stays blocked until the vendor has an
 * account with menu, prices and KYC; signing up at /vendor/register with the
 * same email links this application to that account automatically.
 */
export async function POST(request: Request) {
  if (rateLimited(clientIp(request), Date.now())) {
    return Response.json(
      { error: "Too many submissions. Please wait a few minutes and try again." },
      { status: 429 },
    );
  }
  // multipart/form-data: a JSON `data` field + up to 10 `file` parts, each
  // with a matching `fileKind` (menu / venue / gift-box / other).
  let body: Record<string, unknown>;
  let files: File[] = [];
  let fileKinds: string[] = [];
  try {
    const form = await request.formData();
    body = (JSON.parse(String(form.get("data") ?? "{}")) ?? {}) as Record<string, unknown>;
    files = form.getAll("file").filter((f): f is File => typeof f === "object" && f !== null && "arrayBuffer" in f);
    fileKinds = form.getAll("fileKind").map(String);
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }
  // Up to 10 attachments + one logo + one cover photo.
  if (files.length > FAST_TRACK_MAX_FILES + FAST_TRACK_BRAND_KINDS.length)
    return Response.json({ error: `Attach up to ${FAST_TRACK_MAX_FILES} files.` }, { status: 400 });
  const uploads: { bytes: Buffer; name: string; kind: FastTrackFileKind; type: string }[] = [];
  for (const [i, f] of files.entries()) {
    if (f.size > FAST_TRACK_MAX_BYTES)
      return Response.json({ error: `${f.name} is over 5 MB. Attach a smaller file.` }, { status: 400 });
    const bytes = Buffer.from(await f.arrayBuffer());
    const type = sniffType(bytes);
    if (!type || !FAST_TRACK_TYPES[type])
      return Response.json({ error: `${f.name}: only PDF, JPG, PNG or WebP files.` }, { status: 400 });
    const kind = ([...FAST_TRACK_FILE_KINDS, ...FAST_TRACK_BRAND_KINDS] as readonly string[]).includes(fileKinds[i])
      ? (fileKinds[i] as FastTrackFileKind)
      : "other";
    if ((FAST_TRACK_BRAND_KINDS as readonly string[]).includes(kind) && !FAST_TRACK_IMAGE_TYPES.includes(type))
      return Response.json({ error: `${f.name}: the logo and cover photo must be JPG, PNG or WebP.` }, { status: 400 });
    uploads.push({ bytes, name: f.name, kind, type });
  }
  const brandCount = (k: string) => uploads.filter((u) => u.kind === k).length;
  if (brandCount("logo") > 1 || brandCount("cover") > 1)
    return Response.json({ error: "Add one logo and one cover photo at most." }, { status: 400 });
  if (uploads.length - brandCount("logo") - brandCount("cover") > FAST_TRACK_MAX_FILES)
    return Response.json({ error: `Attach up to ${FAST_TRACK_MAX_FILES} files.` }, { status: 400 });

  // Honeypot: a hidden "website" field real people never see or fill.
  if (str(body.website, 200)) return Response.json({ ok: true, id: "VND-OK" }, { status: 201 });

  const owner = str(body.ownerName, 80);
  const business = str(body.businessName, 120);
  const phone = normalizePhone(str(body.phone, 20));
  const rawEmail = str(body.email, 120).toLowerCase();
  const services = cleanCateringCategories(body.serviceCategories);
  const offersVenue = Array.isArray(body.serviceCategories) && body.serviceCategories.includes("venue");
  const locality = str(body.locality, 80);
  const startingPrice = Math.round(Number(str(body.startingPrice, 10)));
  const maxGuestsNum = Math.round(Number(str(body.maxGuests, 8)));
  const fssai = str(body.fssaiNumber, 20).replace(/\s/g, "");
  let socialLink = str(body.socialLink, 300);
  if (socialLink && !/^https?:\/\//i.test(socialLink)) socialLink = `https://${socialLink}`;
  const HEARD = ["instagram", "facebook", "google", "whatsapp", "friend", "team", "other"];
  const heardFrom = HEARD.find((h) => h === body.heardFrom);
  const notes = str(body.notes, 1000);
  const otherOfferings = (Array.isArray(body.otherOfferings) ? body.otherOfferings : [])
    .filter((o): o is string => typeof o === "string")
    .map((o) => o.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 5);
  const diet = DIETS.find((d) => d === body.dietaryOffering);

  if (owner.length < 2) return Response.json({ error: "Enter your name." }, { status: 400 });
  if (business.length < 2)
    return Response.json({ error: "Enter your business or brand name." }, { status: 400 });
  if (!PHONE_RE.test(phone))
    return Response.json({ error: "Enter a valid 10-digit WhatsApp mobile number." }, { status: 400 });
  if (!EMAIL_RE.test(rawEmail))
    return Response.json({ error: "Enter a valid email address." }, { status: 400 });
  if (!services.length && !offersVenue && !otherOfferings.length)
    return Response.json({ error: "Pick at least one thing you offer." }, { status: 400 });
  if (locality.length < 2) return Response.json({ error: "Enter your area or locality." }, { status: 400 });
  if (!(startingPrice > 0) || startingPrice > 10_000_000)
    return Response.json({ error: "Enter your starting price in ₹." }, { status: 400 });
  if (str(body.maxGuests, 8) && !(maxGuestsNum > 0))
    return Response.json({ error: "Enter a number of guests, or leave it blank." }, { status: 400 });
  if (fssai && !/^\d{14}$/.test(fssai))
    return Response.json({ error: "FSSAI licence numbers are 14 digits." }, { status: 400 });
  if (socialLink) {
    try {
      const u = new URL(socialLink);
      if (!/^https?:$/.test(u.protocol)) throw new Error("protocol");
    } catch {
      return Response.json({ error: "Paste a full link, e.g. instagram.com/yourpage" }, { status: 400 });
    }
  }
  if (body.consent !== true)
    return Response.json({ error: "Please agree so our team can contact you." }, { status: 400 });
  if (sellsFood(services) && !diet)
    return Response.json({ error: "Is your kitchen veg, non-veg or both?" }, { status: 400 });

  const now = new Date();
  const call = parseSetupCall(body.setupCall, now);
  if (!call.ok) return Response.json({ error: call.error }, { status: 400 });

  let apps: VendorApplicationRecord[];
  try {
    apps = await readVendorApplications();
  } catch (err) {
    console.error("Failed to read vendor applications", err);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }

  // Already a vendor with an account → send them to log in instead of
  // creating a second, unlinked application.
  const owned = apps.find(
    (a) => a.ownerUserId && (a.phone === phone || a.email.trim().toLowerCase() === rawEmail),
  );
  if (owned) {
    return Response.json(
      { error: "This number or email is already registered. Log in at /vendor/register to continue.", registered: true },
      { status: 409 },
    );
  }
  // A repeat fast-track submission from the same mobile refreshes its row.
  const existing = apps.find((a) => !a.ownerUserId && a.source === "fast-track" && a.phone === phone) ?? null;

  let attachments: FastTrackAttachment[] = [];
  try {
    for (const u of uploads) attachments.push(await saveFastTrackFile(u.bytes, u.name, u.kind, u.type));
  } catch (err) {
    console.error("Failed to store fast-track attachment", err);
    return Response.json({ error: "Couldn't upload your files. Please try again." }, { status: 500 });
  }
  // A repeat submission keeps earlier files (capped at the limit).
  // A new logo / cover replaces the old one; other files add up to the limit.
  const isBrand = (a: FastTrackAttachment) => (FAST_TRACK_BRAND_KINDS as readonly string[]).includes(a.kind);
  const prev = existing?.attachments ?? [];
  const brand = FAST_TRACK_BRAND_KINDS.flatMap((k) => {
    const pick = attachments.find((a) => a.kind === k) ?? prev.find((a) => a.kind === k);
    return pick ? [pick] : [];
  });
  attachments = [
    ...brand,
    ...[...prev.filter((a) => !isBrand(a)), ...attachments.filter((a) => !isBrand(a))].slice(-FAST_TRACK_MAX_FILES),
  ];

  const iso = now.toISOString();
  const record: VendorApplicationRecord = {
    ...(existing ?? {}),
    id: existing?.id ?? `VND-${randomUUID().slice(0, 6).toUpperCase()}`,
    source: "fast-track",
    business,
    owner,
    email: rawEmail,
    phone,
    city: FIXED_PRIMARY_KITCHEN_CITY,
    state: "Uttar Pradesh",
    cuisines: existing?.cuisines ?? [],
    speciality: [...services.map((s) => SERVICE_LABELS[s] ?? s), ...(offersVenue ? ["Venue / Banquet hall"] : []), ...otherOfferings].join(", "),
    requestedTiers: existing?.requestedTiers ?? [],
    gstNumber: existing?.gstNumber ?? "",
    fssaiNumber: fssai || existing?.fssaiNumber || "",
    documents: existing?.documents ?? [],
    packages: existing?.packages ?? [],
    minGuests: existing?.minGuests ?? "",
    maxGuests: maxGuestsNum > 0 ? String(maxGuestsNum) : (existing?.maxGuests ?? ""),
    maxEventsPerDay: existing?.maxEventsPerDay ?? "",
    serviceCities: existing?.serviceCities ?? [FIXED_PRIMARY_KITCHEN_CITY],
    counters: existing?.counters ?? [],
    cateringCategories: services,
    fastTrack: {
      locality,
      startingPrice,
      priceUnit: sellsFood(services)
        ? "per plate"
        : services.includes("baina-box")
          ? "per box"
          : offersVenue
            ? "per event"
            : "per guest",
      ...(offersVenue ? { offersVenue: true } : {}),
      ...(socialLink ? { socialLink } : {}),
      ...(heardFrom ? { heardFrom } : {}),
      ...(otherOfferings.length ? { otherOfferings } : {}),
      ...(notes ? { notes } : {}),
      consentAt: now.toISOString(),
    },
    ...(attachments.length ? { attachments } : {}),
    ...(diet ? { dietaryOffering: diet } : {}),
    setupCall: call.value,
    status: existing?.status === "Verified" ? "Verified" : "Pending",
    changesRequested: undefined,
    submitted: iso.slice(0, 10),
    submittedAt: iso,
  };
  if (!call.value) delete record.setupCall;
  record.history = existing
    ? withHistory(existing, { at: iso, by: "vendor", action: "resubmitted" })
    : [{ at: iso, by: "vendor", action: "submitted" }];

  try {
    await saveVendorApplication(record);
  } catch (err) {
    console.error("Failed to persist fast-track application", err);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
  if (record.status === "Pending") await sendVendorApplicationAlert(record);

  return Response.json({ ok: true, id: record.id }, { status: 201 });
}
