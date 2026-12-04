import type { Lang } from "@/lib/i18n";
import { siteStats } from "@/lib/siteStats";

/* ── Knowledge base ───────────────────────────────────────────────────
   Self-contained, scripted answers (EN + HI). Each entry matches on
   keywords (matched in either script); the first match wins. Anything
   unmatched falls back to a WhatsApp handoff. */
export interface Knowledge {
  keywords: string[];
  answer: string;
  answerHi: string;
}

export const KNOWLEDGE: Knowledge[] = [
  {
    keywords: ["price", "cost", "plate", "package", "budget", "rate", "charge", "fee", "कीमत", "पैकेज", "रेट", "प्लेट"],
    answer:
      "Our per-plate packages:\n• Silver — ₹799\n• Gold — ₹1299 (most popular)\n• Platinum — ₹1999\n\nEvery package is fully customizable to your menu and guest count.",
    answerHi:
      "हमारे प्रति-प्लेट पैकेज:\n• सिल्वर — ₹799\n• गोल्ड — ₹1299 (सबसे लोकप्रिय)\n• प्लैटिनम — ₹1999\n\nहर पैकेज आपके मेन्यू और मेहमानों की संख्या के अनुसार पूरी तरह कस्टमाइज़ किया जा सकता है।",
  },
  {
    keywords: ["city", "cities", "location", "where", "area", "serve", "available", "near", "शहर", "लोकेशन", "कहाँ", "कहां"],
    answer:
      `We cover ${siteStats.cities.value} cities across India — including Lucknow, Delhi, Mumbai, Bengaluru, Kolkata, Hyderabad, Jaipur and Pune. Tell us your city and we'll match you with trusted local caterers.`,
    answerHi:
      `हम पूरे भारत में ${siteStats.cities.value} शहरों में सेवा देते हैं — लखनऊ, दिल्ली, मुंबई, बेंगलुरु, कोलकाता, हैदराबाद, जयपुर और पुणे सहित। अपना शहर बताएं और हम आपको भरोसेमंद स्थानीय कैटरर से जोड़ देंगे।`,
  },
  {
    keywords: ["occasion", "wedding", "haldi", "mehndi", "tilak", "engagement", "reception", "birthday", "corporate", "event", "party", "अवसर", "शादी", "हल्दी", "मेहंदी", "बर्थडे", "पार्टी"],
    answer:
      "We cater every celebration — Weddings, Engagements, Tilak, Haldi, Mehndi, Receptions, Birthday Parties and Corporate Events. Which one are you planning?",
    answerHi:
      "हम हर उत्सव के लिए कैटरिंग करते हैं — शादी, सगाई, तिलक, हल्दी, मेहंदी, रिसेप्शन, बर्थडे पार्टी और कॉर्पोरेट इवेंट। आप कौन-सा प्लान कर रहे हैं?",
  },
  {
    keywords: ["book", "booking", "process", "step", "how", "start", "begin", "बुक", "बुकिंग", "प्रोसेस", "कैसे", "शुरू"],
    answer:
      "Booking takes 4 easy steps:\n1. Choose your occasion\n2. Pick a package\n3. Choose your caterers\n4. Take one last look & confirm\n\nYou'll hear from us right away — we're with you the whole way.",
    answerHi:
      "बुकिंग सिर्फ़ 4 आसान चरणों में:\n1. अपना अवसर चुनें\n2. पैकेज चुनें\n3. अपने कैटरर चुनें\n4. एक आख़िरी नज़र डालें और कन्फ़र्म करें\n\nआपको तुरंत पुष्टि मिलेगी — हम शुरू से अंत तक साथ हैं।",
  },
  {
    keywords: ["vendor", "specialist", "caterer", "verified", "trust", "safe", "quality", "review", "वेंडर", "स्पेशलिस्ट", "वेरिफाइड", "समीक्षा", "भरोसा"],
    answer:
      `Every one of our ${siteStats.caterers.value} caterers and stalls is verified, and you can see ratings from real customers. You can compare menus and reviews before you choose.`,
    answerHi:
      `हमारे ${siteStats.caterers.value} कैटरर और स्टॉल में से हर एक वेरिफाइड है, और आप असली ग्राहकों की रेटिंग देख सकते हैं। चुनने से पहले आप मेन्यू और समीक्षाओं की तुलना कर सकते हैं।`,
  },
  {
    keywords: ["contact", "call", "phone", "human", "talk", "agent", "support", "whatsapp", "help", "संपर्क", "कॉल", "बात", "मदद", "सहायता"],
    answer:
      "Happy to connect you with our team! Tap “Chat on WhatsApp” below and we'll reply instantly. 🙏",
    answerHi:
      "हम आपको हमारी टीम से जोड़कर खुश होंगे! नीचे “WhatsApp पर चैट करें” दबाएं और हम तुरंत जवाब देंगे। 🙏",
  },
];

export function findAnswer(input: string, lang: Lang): string {
  const text = input.toLowerCase();
  const hit = KNOWLEDGE.find((k) => k.keywords.some((w) => text.includes(w)));
  if (hit) return lang === "hi" ? hit.answerHi : hit.answer;
  return lang === "hi"
    ? "हमारी टीम तुरंत मदद कर सकती है। नीचे “WhatsApp पर चैट करें” दबाएं। 🙏"
    : "Our team can help right away. Tap “Chat on WhatsApp” below and we'll get you sorted. 🙏";
}

