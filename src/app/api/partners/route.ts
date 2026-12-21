import { getSessionUser, requireRole } from "@/lib/auth";
import { forDataView } from "@/lib/testDataServer";
import type { PartnerRole } from "@/lib/session";
import { createStore } from "@/lib/store";
import { isValidGst, normalizeGst, parseListQuery } from "@/lib/validate";
import { sendPartnerAlert } from "@/lib/email";
import { effectiveRole, listUsers } from "@/lib/users";

// Referral partners are written at signup to Postgres (Neon) so the booking
// wizard can resolve a referral code to a name and the admin can see who's
// referring — never prerender or cache this.
export const dynamic = "force-dynamic";

export interface PartnerRecord {
  code: string;
  name: string;
  type: PartnerRole;
  businessName?: string;
  phone?: string;
  email?: string;
  city?: string;
  /** GST number — collected from Venue Owner partners. */
  gst?: string;
  createdAt: string;
  /** Soft-deleted by the admin; hidden from lookups and lists. */
  deleted?: boolean;
}

const store = createStore<PartnerRecord>({
  table: "partners",
  idField: "code",
});

function isPartnerRole(v: unknown): v is PartnerRole {
  return v === "planner" || v === "individual" || v === "venue";
}

const str = (v: unknown): string | undefined =>
  typeof v === "string" && v.trim() ? v.trim() : undefined;

// Resolve a single partner by ?code=… (used by the booking wizard to label a
// referred order), or list every partner (used by the admin). Backward-compatible
// `{ partner }` / `{ partners }`; adds a `Paginated` envelope when filtered.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const all = await store.list();
  const live = all.filter((p) => !p.deleted);
  if (code) {
    // Public: the booking wizard only needs the label for a referral code —
    // never the partner's phone, email or GST.
    const found = live.find((p) => p.code === code);
    const partner = found
      ? {
          code: found.code,
          name: found.name,
          type: found.type,
          ...(found.businessName ? { businessName: found.businessName } : {}),
        }
      : null;
    return Response.json({ partner });
  }
  const guard = await requireRole("admin");
  if (guard instanceof Response) return guard;
  // The partners row is written by a best-effort call AFTER signup; if that
  // call failed the person still has a partner account (users.partnerRoles)
  // but no row here, and the admin never saw them. Fill those gaps from the
  // user record. Codes that have a row at all (soft-deleted included) are
  // left alone, so an admin delete stays deleted.
  const known = new Set(all.map((p) => p.code));
  const fromUsers: PartnerRecord[] = [];
  for (const u of await listUsers()) {
    if (u.deletedAt || effectiveRole(u) !== "partner") continue;
    const m = u.partnerRoles?.[0];
    if (!m?.referralCode || known.has(m.referralCode)) continue;
    known.add(m.referralCode);
    fromUsers.push({
      code: m.referralCode,
      name: u.name ?? u.email,
      type: m.type,
      email: u.email,
      ...(u.phone ? { phone: u.phone } : {}),
      createdAt: u.createdAt,
    });
  }
  const partners = await forDataView(
    [...live, ...fromUsers].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    (t, p) => t.partnerCode(p.code) || t.email(p.email),
  );
  const { q, type, page, pageSize, hasQuery } = parseListQuery(request.url);
  if (!hasQuery) return Response.json({ partners });

  const needle = q.trim().toLowerCase();
  const filtered = partners.filter((p) => {
    const matchesQ =
      !needle ||
      p.code.toLowerCase().includes(needle) ||
      p.name.toLowerCase().includes(needle) ||
      (p.businessName ?? "").toLowerCase().includes(needle);
    const matchesType = type === "All" || p.type === type;
    return matchesQ && matchesType;
  });
  const start = (page - 1) * pageSize;
  return Response.json({
    partners,
    data: filtered.slice(start, start + pageSize),
    page,
    pageSize,
    total: filtered.length,
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const { code, name, type, businessName, phone, email, city, gst } = (body ??
    {}) as Record<string, unknown>;

  if (typeof code !== "string" || !/^REF-/.test(code)) {
    return Response.json({ error: "Missing referral code." }, { status: 400 });
  }
  // Only the signed-in partner holding this code (set at signup, just before
  // this call) or an admin may write it — the code itself is public.
  const user = await getSessionUser();
  const holds =
    user?.role === "admin" ||
    (user?.partnerRoles ?? []).some((m) => m.referralCode === code);
  if (!holds) {
    return Response.json({ error: "Not allowed." }, { status: 403 });
  }
  if (!isPartnerRole(type)) {
    return Response.json({ error: "Invalid partner type." }, { status: 400 });
  }

  const gstValue = gst !== undefined ? normalizeGst(str(gst) ?? "") : undefined;
  if (type === "venue" && !isValidGst(gstValue ?? "")) {
    return Response.json(
      { error: "Please enter a valid 15-digit GST number." },
      { status: 400 },
    );
  }

  const partner: PartnerRecord = {
    code,
    name: str(name) ?? "Bhojpatra Partner",
    type,
    businessName: str(businessName),
    phone: str(phone),
    email: str(email),
    city: str(city),
    gst: gstValue,
    createdAt: new Date().toISOString(),
  };

  // Idempotent on the referral code so a re-submit updates the existing record
  // rather than duplicating it.
  const existing = await store.get(partner.code);
  const merged = existing ? { ...existing, ...partner } : partner;
  try {
    await store.upsert(merged);
  } catch (err) {
    console.error("Failed to persist partner", err);
    return Response.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }

  // Alert the owners on a brand-new partner (not on idempotent re-submits).
  if (!existing) await sendPartnerAlert(merged);

  return Response.json(
    { ok: true, partner: merged },
    { status: existing ? 200 : 201 },
  );
}
