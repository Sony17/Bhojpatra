import PublicShell from "@/components/app/PublicShell";

import CampaignPopup from "@/components/CampaignPopup";
import ScrollReveal from "@/components/ScrollReveal";
import Hero from "@/components/sections/Hero";
import PromoBanner from "@/components/sections/PromoBanner";
import ChooseOccasion from "@/components/sections/ChooseOccasion";
import TopCategories from "@/components/sections/TopCategories";
import ServiceCards from "@/components/sections/ServiceCards";
import CateringOptions from "@/components/sections/CateringOptions";
import Packages from "@/components/sections/Packages";
import HomeVenues from "@/components/sections/HomeVenues";
import GalleryCoverflow from "@/components/sections/GalleryCoverflow";
import BrandRibbon from "@/components/sections/BrandRibbon";
import Testimonials from "@/components/sections/Testimonials";
import PromoLeadCapture from "@/components/sections/PromoLeadCapture";

// Featured brands and reviews are hidden for now (not removed): flip to true
// to bring both back.
const SHOW_BRANDS_AND_REVIEWS = false;

/**
 * Conversion-first home funnel:
 * 1. Hero — location + book / find caterers
 * 2. Baina → order path (directly under the hero)
 * 3. Promo offer banner (art) — below Baina
 * 4. Occasions → /book
 * 5. Categories → /vendors
 * 5b. Venue types → /venues?q=<type>
 * 6. Packages → Book opens Feast interest popup until 2027
 * 7. Social proof
 * 8. Promo lead capture — post-testimonials
 */
export default function HomeRecreate() {
  return (
    <PublicShell hero className="chandan-page">
      <Hero trustBadges={false} headlineTop={false} browseVenues giftBoxes cta={{ en: "Plan your feast", hi: "अपना भोज प्लान करें" }} />
      {/* Baina strip hidden here; three service cards take its place. */}
      <ServiceCards />
      {/* Packages stay hidden until Multi-Brand Feast Booking is tapped */}
      <CateringOptions multiBrandPackages={<Packages compactSubtitle singleStallBanner={false} curatedEnquiry={false} />} />
      <PromoBanner />
      <ChooseOccasion
        tiles
        eyebrow={false}
        title={{ en: "Every occasion, beautifully served.", hi: "हर मौका, खूबसूरती से परोसा गया।" }}
        subtitle={{ en: "From festive home gatherings to grand wedding feasts.", hi: "त्योहारी घरेलू महफ़िलों से भव्य शादी के भोज तक।" }}
      />
      <div className="home-band-cream">
        <TopCategories tiles title={{ en: "Discover the flavours you love.", hi: "अपने पसंदीदा स्वाद खोजें।" }} />
      </div>
      <HomeVenues />
      <GalleryCoverflow />
      {SHOW_BRANDS_AND_REVIEWS && <BrandRibbon />}
      {SHOW_BRANDS_AND_REVIEWS && <Testimonials compact />}
      <PromoLeadCapture />
      <CampaignPopup />
      <ScrollReveal />
    </PublicShell>
  );
}
