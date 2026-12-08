import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import ServiceBookingWizard from "@/components/booking/ServiceBookingWizard";
import { loadServiceVendor } from "@/lib/orderPricingServer";

export const metadata: Metadata = {
  title: "Book a service",
  description:
    "Book a vendor's event service — crew, setup, décor — on its own: pick your date and guests, see the price for your guest band, and pay a 10% advance.",
};

// Reads the vendor's live profile and pricing — never prerender or cache.
export const dynamic = "force-dynamic";

/** `/book/service?vendor=<id>&city=…` — a vendor's own service booked on its
 *  own. The vendor (and its guest-band prices) is read here, from the same
 *  loader the booking POST re-prices with, so the first frame is final. */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const vendorId = one("vendor");
  const loaded = vendorId
    ? await loadServiceVendor(vendorId).catch((err) => {
        console.error("Service booking: failed to load vendor", err);
        return null;
      })
    : null;
  return (
    <PublicShell>
      <ServiceBookingWizard
        vendorId={vendorId}
        vendor={loaded?.brief ?? null}
        seller={loaded?.seller}
        initialCity={one("city")}
        initialLoc={one("loc")}
        initialOccasion={one("occasion")}
        initialDate={one("date")}
        initialGuests={Number(one("guests")) || undefined}
      />
    </PublicShell>
  );
}
