"use client";

import TileCarousel, { type CarouselTile } from "@/components/sections/TileCarousel";

/** Home "Section 11" — Popular Live Food Counters. */

const U = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=800&q=75`;
const live = (q: string) => `/vendors?category=live-stall&q=${encodeURIComponent(q)}`;

const COUNTERS: CarouselTile[] = [
  { id: "chaat", en: "Chaat Counter", hi: "चाट काउंटर", subEn: "Crowd-favourite street flavours", subHi: "सबके पसंदीदा स्ट्रीट स्वाद", icon: "store", image: U("1601050690597-df0568f70950"), href: live("Chaat") },
  { id: "pasta", en: "Pasta Counter", hi: "पास्ता काउंटर", subEn: "Live, freshly tossed pasta", subHi: "लाइव, ताज़ा बना पास्ता", icon: "noodles", image: U("1473093295043-cdd812d0e601"), href: live("Pasta") },
  { id: "chinese", en: "Chinese Counter", hi: "चाइनीज़ काउंटर", subEn: "Popular Indo-Chinese dishes", subHi: "लोकप्रिय इंडो-चाइनीज़ पकवान", icon: "bowl", image: U("1585032226651-759b368d7246"), href: live("Chinese") },
  { id: "dosa", en: "Dosa Counter", hi: "डोसा काउंटर", subEn: "Crispy dosas made live", subHi: "लाइव बने कुरकुरे डोसे", icon: "dosa", image: U("1630383249896-424e482df921"), href: live("Dosa") },
  { id: "tandoor", en: "Tandoor Counter", hi: "तंदूर काउंटर", subEn: "Smoky & flavourful tandoori specials", subHi: "धुएँदार और ज़ायकेदार तंदूरी", icon: "flame", image: U("1626074353765-517a681e40be"), href: live("Tandoor") },
  { id: "pavbhaji", en: "Pav Bhaji Counter", hi: "पाव भाजी काउंटर", subEn: "Mumbai's iconic favourite", subHi: "मुंबई का मशहूर स्वाद", icon: "cloche", image: U("1606491956689-2ea866880c84"), href: live("Pav Bhaji") },
  { id: "beverage", en: "Beverage Counter", hi: "बेवरेज काउंटर", subEn: "Refreshing drinks & mocktails", subHi: "ताज़गी भरे ड्रिंक और मॉकटेल", icon: "glass", image: U("1544145945-f90425340c7e"), href: live("Beverage") },
  { id: "cake", en: "Cake & Dessert", hi: "केक और डेज़र्ट", subEn: "Cakes, pastries & sweet treats", subHi: "केक, पेस्ट्री और मिठास", icon: "cake", image: U("1578985545062-69928b1d9587"), href: live("Dessert") },
];

export default function LiveCounters() {
  return (
    <TileCarousel
      id="live-counters"
      eyebrow={{ en: "Popular live food counters", hi: "लोकप्रिय लाइव फ़ूड काउंटर" }}
      title={{ en: "Live Food Counters Your Guests Will Love", hi: "लाइव काउंटर जो मेहमानों को भाएँ" }}
      subtitle={{
        en: "Freshly prepared, made-to-order delights that add flavour, fun and a premium experience to your event.",
        hi: "ऑर्डर पर ताज़ा बने पकवान, जो आपके आयोजन में स्वाद, मज़ा और प्रीमियम अनुभव जोड़ें।",
      }}
      tiles={COUNTERS}
      cta={{ en: "View All Live Counters", hi: "सभी लाइव काउंटर देखें", href: "/vendors?category=live-stall" }}
    />
  );
}
