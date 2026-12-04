import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import CampaignPopup from "@/components/CampaignPopup";
import PromoBanner from "@/components/sections/PromoBanner";
import BainaBoxes from "@/components/sections/BainaBoxes";
import BrandRibbon from "@/components/sections/BrandRibbon";
import PromoLeadCapture from "@/components/sections/PromoLeadCapture";
import { navLinks } from "@/lib/data";
// Frozen copies of the sections as they were on the live home (main 2cfa97b),
// so later edits to the shared sections can't change this page.
import Hero from "@/components/ui-backup/Hero";
import ChooseOccasion from "@/components/ui-backup/ChooseOccasion";
import TopCategories from "@/components/ui-backup/TopCategories";
import Packages from "@/components/ui-backup/Packages";
import Gallery from "@/components/ui-backup/Gallery";
import Testimonials from "@/components/ui-backup/Testimonials";
import Footer from "@/components/ui-backup/Footer";

export const metadata: Metadata = {
  title: { absolute: "Bhojpatra — previous home (UI backup)" },
  robots: { index: false, follow: false },
};

/**
 * UI backup: a 1:1 copy of the home page that was live on bhojpatra.co.in
 * before the redesigned home replaced it (main @ 2cfa97b) — same sections in
 * the same order, the old header nav and the old footer. Not linked anywhere
 * and not indexed; kept so the previous design can be compared or restored.
 */
export default function UiBackupHome() {
  return (
    <PublicShell hero navLinks={navLinks} footerNode={<Footer />}>
      <Hero />
      <BainaBoxes />
      <PromoBanner />
      <ChooseOccasion />
      <div className="home-band-cream">
        <TopCategories />
      </div>
      <Packages />
      <div className="home-band-cream">
        <Gallery />
      </div>
      <BrandRibbon />
      <Testimonials />
      <PromoLeadCapture />
      <CampaignPopup />
    </PublicShell>
  );
}
