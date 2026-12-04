/**
 * Home (bhojpatra.co.in/). The previous home is preserved 1:1 at /ui-backup.
 */
import PublicShell from "@/components/app/PublicShell";

import CampaignPopup from "@/components/CampaignPopup";
import ScrollReveal from "@/components/ScrollReveal";
import Hero from "@/components/sections/Hero";
import PromoBanner from "@/components/sections/PromoBanner";
import ChooseOccasion from "@/components/sections/ChooseOccasion";
import DiscoverOfferings from "@/components/sections/DiscoverOfferings";
import ExploreCuisines from "@/components/sections/ExploreCuisines";
import ServiceStyles from "@/components/sections/ServiceStyles";
import LiveCounters from "@/components/sections/LiveCounters";
import DietaryTypes from "@/components/sections/DietaryTypes";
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

// Hero slider art, in display order. Add more files under
// public/hero-slides/ and list them here; 2+ slides auto-rotate with dots.
// The first four follow the hero's service tabs, in tab order — Catering,
// Venue, Baina, Essentials — in both lists, so picking a tab shows its photo.
const HERO_SLIDES = [
  "/hero-slides/catering-copper.jpg",
  "/hero-slides/venue-mandap-lawn.jpg",
  "/hero-slides/baina-box.jpg",
  "/hero-slides/lantern-walkway.jpg",
  "/hero-slides/corporate-buffet.jpg",
  "/hero-slides/table-service.jpg",
];

// Desktop slides nudged 20% right so the photo clears the headline.
const HERO_SLIDES_SHIFTED = [
  "/hero-slides/catering-copper.jpg",
  "/hero-slides/baina-box.jpg",
];

// Portrait versions for phones (shown below the sm breakpoint).
const HERO_SLIDES_MOBILE = [
  "/hero-slides/m-chef-buffet.jpg",
  "/hero-slides/m-venue-night.jpg",
  "/hero-slides/m-baina-gifts.jpg",
  "/hero-slides/m-lantern-arch.jpg",
  "/hero-slides/m-live-counters.jpg",
  "/hero-slides/m-table-service.jpg",
  "/hero-slides/m-corporate-buffet.jpg",
];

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
export default function Home() {
  return (
    <PublicShell hero footerPromo className="chandan-page" mainClassName="home-type-3">
      <Hero slides={HERO_SLIDES} mobileSlides={HERO_SLIDES_MOBILE} shiftedSlides={HERO_SLIDES_SHIFTED} trustBadges={false} headlineTop={false} browseVenues giftBoxes serviceTabs popularSearches
        cta={{ en: "Plan your feast", hi: "अपना भोज प्लान करें" }}
        headline={{
          line1: { en: "Har Celebration,", hi: "हर सेलिब्रेशन," },
          before: { en: "Ek ", hi: "एक " },
          accent: { en: "Bhojpatra", hi: "भोजपत्र" },
          after: { en: " Experience.", hi: " अनुभव।" },
        }}
        eyebrow={{ en: "Plan • Book • Celebrate", hi: "प्लान • बुक • सेलिब्रेट" }}
        lede={{
          en: "Caterers, venues, baina boxes & décor — booked in one place, verified & transparent.",
          hi: "कैटरर्स, वेन्यू, बैना बॉक्स और डेकोर — एक ही जगह बुक करें, वेरिफाइड और पारदर्शी।",
        }}
      />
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
        <DiscoverOfferings />
      </div>
      <ExploreCuisines />
      <div className="home-band-cream">
        <ServiceStyles />
      </div>
      <LiveCounters />
      <div className="home-band-cream">
        <DietaryTypes />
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
