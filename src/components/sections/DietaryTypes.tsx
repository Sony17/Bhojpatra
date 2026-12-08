"use client";

import TileCarousel, { type CarouselTile } from "@/components/sections/TileCarousel";

/**
 * Home "Section 12" — Dietary Type. The vendor catalogue only filters
 * Veg / Non-Veg, so the finer types add a keyword search on top of Veg.
 */

const U = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=800&q=75`;
const veg = (q?: string) => `/vendors?diet=Veg${q ? `&q=${encodeURIComponent(q)}` : ""}`;

const DIETS: CarouselTile[] = [
  { id: "veg", en: "Pure Vegetarian", hi: "शुद्ध शाकाहारी", subEn: "A wide variety of veg delights.", subHi: "शाकाहारी पकवानों की भरपूर वैरायटी।", icon: "leaf", image: U("1631452180519-c014fe946bc7"), href: veg() },
  { id: "jain", en: "Jain Food", hi: "जैन भोजन", subEn: "No onion, no garlic, full of flavour.", subHi: "बिना प्याज़-लहसुन, भरपूर स्वाद।", icon: "leaf", image: U("1630383249896-424e482df921"), href: veg("Jain") },
  { id: "vegan", en: "Vegan", hi: "वीगन", subEn: "Plant-based, delicious and nutritious.", subHi: "प्लांट-बेस्ड, स्वादिष्ट और पौष्टिक।", icon: "sprout", image: U("1585032226651-759b368d7246"), href: veg("Vegan") },
  { id: "gluten", en: "Gluten-Free", hi: "ग्लूटेन-फ़्री", subEn: "Tasty options without gluten.", subHi: "बिना ग्लूटेन के स्वादिष्ट विकल्प।", icon: "nogluten", image: U("1543339308-43e59d6b73a6"), href: `/vendors?q=${encodeURIComponent("Gluten-Free")}` },
  { id: "health", en: "Health & Low-Oil", hi: "हेल्दी और कम तेल", subEn: "Balanced, wholesome and lighter menus.", subHi: "संतुलित, पौष्टिक और हल्के मेन्यू।", icon: "heart", image: U("1567188040759-fb8a883dc6d8"), href: `/vendors?q=${encodeURIComponent("Healthy")}` },
  { id: "diabetic", en: "Diabetic-Friendly", hi: "डायबिटिक-फ़्रेंडली", subEn: "Thoughtfully curated low-sugar options.", subHi: "सोच-समझकर चुने कम-चीनी विकल्प।", icon: "nosugar", image: U("1473093295043-cdd812d0e601"), href: `/vendors?q=${encodeURIComponent("Sugar-Free")}` },
  { id: "satvik", en: "Satvik Food", hi: "सात्विक भोजन", subEn: "Simple, pure and sattvic meals.", subHi: "सादा, शुद्ध और सात्विक भोजन।", icon: "lotus", image: U("1546833999-b9f581a1996d"), href: veg("Satvik") },
  { id: "nonveg", en: "Non-Vegetarian", hi: "मांसाहारी", subEn: "A rich selection of non-veg specialities.", subHi: "नॉन-वेज खासियतों का शानदार चयन।", icon: "cloche", image: U("1633945274405-b6c8069047b0"), href: "/vendors?diet=Non-Veg" },
];

export default function DietaryTypes() {
  return (
    <TileCarousel
      id="dietary"
      eyebrow={{ en: "Dietary type", hi: "डाइट के प्रकार" }}
      title={{ en: "Catering for Every Preference", hi: "हर पसंद के लिए कैटरिंग" }}
      subtitle={{
        en: "Curated menu options for different dietary needs, without compromising on taste or variety.",
        hi: "अलग-अलग डाइट के लिए चुने हुए मेन्यू — स्वाद और वैरायटी से कोई समझौता नहीं।",
      }}
      tiles={DIETS}
      cta={{ en: "Explore Menu by Dietary Type", hi: "डाइट के हिसाब से मेन्यू देखें", href: "/vendors?diet=Veg" }}
    />
  );
}
