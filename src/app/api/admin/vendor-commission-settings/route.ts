import {
  VENDOR_COMMISSION_SETTINGS_KEY,
  commissionPercentError,
  parseCommissionPercent,
  type VendorCommissionSettings,
} from "@/lib/vendorCommission";
import { writeSingleton } from "@/lib/store";
import { readVendorCommissionSettings } from "@/lib/settlements";
import { requireRole } from "@/lib/auth";

// Platform-default Bhojpatra commission (% of every booking) — applies to every
// vendor without their own rate. Persisted to Postgres (Neon) as the
// `vendorCommission` settings singleton; 5% until an admin changes it.
// Admin-only both ways.
export const dynamic = "force-dynamic";

export async function GET() {
  const guard = await requireRole("admin");
  if (guard instanceof Response) return guard;
  return Response.json(await readVendorCommissionSettings());
}

export async function POST(request: Request) {
  const guard = await requireRole("admin");
  if (guard instanceof Response) return guard;

  let body: Record<string, unknown>;
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  // Reject out-of-range values instead of clamping, so a fat-finger (e.g. 500)
  // surfaces as an error the admin can correct.
  const error = commissionPercentError(body.defaultPercent);
  if (error) return Response.json({ error }, { status: 400 });

  const settings: VendorCommissionSettings = {
    defaultPercent: parseCommissionPercent(body.defaultPercent)!,
  };
  try {
    await writeSingleton(VENDOR_COMMISSION_SETTINGS_KEY, settings);
  } catch (err) {
    console.error("Failed to persist vendor commission settings", err);
    return Response.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
  return Response.json({ ok: true, ...settings });
}
