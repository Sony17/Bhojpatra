import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import FastTrackForm from "@/components/vendor/fast-track/FastTrackForm";

export const metadata: Metadata = {
  title: "Fast-track Vendor Sign-up",
  description:
    "Join Bhojpatra in 2 minutes, no login needed: your name, business and what you sell. Our team WhatsApps you within 24 hours to set up your storefront.",
};

export default function VendorFastTrackPage() {
  // Public form, no sign-up or login. The full wizard stays at /vendor/register.
  return (
    <PublicShell footer={false} chat={false} mainClassName="vob-main">
      <FastTrackForm />
    </PublicShell>
  );
}
