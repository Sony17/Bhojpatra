import {
  effectiveGstRateOf,
  findVendorById,
  readVendorItemLimits,
  toPublicVendorProfile,
} from "@/lib/vendorMenus";
import { listPhotosByOwner, photoUrl } from "@/lib/vendorPhotos";
import { findApplicationForOwner } from "@/lib/vendorApplications";

export const dynamic = "force-dynamic";

// GET /api/vendors/[id] → { vendor: PublicVendorProfile & { gstRate } }
// Public detail-page payload for a live vendor: profile, gallery and the
// visible menu. 404 for seeds, taken-down vendors, or nothing published.
export async function GET(
  _request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;

  try {
    const record = await findVendorById(id);
    if (!record || !record.ownerUserId) {
      return Response.json({ error: "Vendor not found." }, { status: 404 });
    }
    // Only a vendor who picked a GST rate needs their application (the rate
    // applies once their GSTIN is verified) — one indexed lookup, not a scan.
    const [photos, limits, app] = await Promise.all([
      listPhotosByOwner(record.ownerUserId, "gallery"),
      readVendorItemLimits(),
      record.gstRate === undefined
        ? null
        : findApplicationForOwner({
            id: record.ownerUserId,
            email: record.ownerEmail ?? "",
          }).catch(() => null),
    ]);
    const gallery = photos.map(photoUrl);
    const vendor = toPublicVendorProfile(record, gallery, limits[record.id]);
    if (!vendor) {
      return Response.json({ error: "Vendor not found." }, { status: 404 });
    }
    // The GST rate this vendor's orders are actually billed at (the same rule
    // the booking API prices with) — the mobile app quotes from it.
    return Response.json({
      vendor: { ...vendor, gstRate: effectiveGstRateOf(app ? [app] : [], record) },
    });
  } catch (err) {
    console.error("Failed to load vendor profile", err);
    return Response.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}
