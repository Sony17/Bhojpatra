import { requireRole } from "@/lib/auth";
import { findVendorById } from "@/lib/vendorMenus";
import { findApplicationForOwner } from "@/lib/vendorApplications";
import { readVendorCommissionSettings } from "@/lib/settlements";

// GET /api/admin/vendor-commission?vendorId=<live vendor id>
//   → { applicationId, commissionPercent, defaultPercent }
// Resolves the admin vendor detail page's vendor to its application, which is
// where the vendor's own commission % lives. Editing goes through the existing
// admin-only PATCH /api/vendors/applications/[id] { commissionPercent }.
// `applicationId` is null for vendors with no application (curated catalog
// rows) — they always pay the platform default. Admin-only.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const guard = await requireRole("admin");
  if (guard instanceof Response) return guard;

  const vendorId = new URL(request.url).searchParams.get("vendorId")?.trim() ?? "";
  if (!vendorId) {
    return Response.json({ error: "vendorId is required." }, { status: 400 });
  }

  try {
    const [{ defaultPercent }, vendor] = await Promise.all([
      readVendorCommissionSettings(),
      findVendorById(vendorId),
    ]);
    const app = vendor?.ownerUserId
      ? await findApplicationForOwner({
          id: vendor.ownerUserId,
          email: vendor.ownerEmail ?? "",
        })
      : null;
    return Response.json({
      applicationId: app?.id ?? null,
      commissionPercent: app?.commissionPercent ?? null,
      defaultPercent,
    });
  } catch (err) {
    console.error("Failed to read vendor commission", err);
    return Response.json(
      { error: "Couldn't load this vendor's commission." },
      { status: 500 },
    );
  }
}
