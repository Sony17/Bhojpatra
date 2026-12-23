/**
 * The site's built-in FAQs (chat bubble, /partner, /partners), in English and
 * Hindi. One source for two jobs:
 *   1. The one-time seed that copies them into the admin-editable FAQ store.
 *   2. The public fallback shown on first paint and whenever the store can't
 *      be reached, so an FAQ section is never blank.
 *
 * Pure data + helpers: safe to import from client and server code.
 */
import type { ContentFaq, FaqPlacement } from "@/lib/admin/types";
import { KNOWLEDGE } from "@/lib/assistantKnowledge";
import { siteStats } from "@/lib/siteStats";

export const FAQ_PLACEMENTS: FaqPlacement[] = ["chat", "partner", "partners"];

export function isFaqPlacement(v: unknown): v is FaqPlacement {
  return v === "chat" || v === "partner" || v === "partners";
}

/** What the public pages get for one FAQ — no admin-only fields. */
export interface PublicFaq {
  id: string;
  question: string;
  questionHi?: string;
  answer: string;
  answerHi?: string;
}

/** A stored FAQ that is placed (and so editable / publishable). */
export type PlacedFaq = ContentFaq & { placement: FaqPlacement };

/** The /partner page FAQs (also the seed for that placement). */
export interface PartnerFaq {
  q: string;
  qHi: string;
  a: string;
  aHi: string;
}

export const partnerFaqs: PartnerFaq[] = [
  {
    q: "How much does it cost to join?",
    qHi: "जुड़ने में कितना खर्च आता है?",
    a: "Nothing. Listing is completely free — there is no joining fee, no subscription and no charge for leads. We earn a small commission only on bookings that actually confirm.",
    aHi: "कुछ नहीं। लिस्टिंग पूरी तरह मुफ़्त है — कोई जॉइनिंग फीस, सब्सक्रिप्शन या लीड शुल्क नहीं। हम केवल पुष्ट होने वाली बुकिंग पर छोटा कमीशन लेते हैं।",
  },
  {
    q: "How quickly do I get verified?",
    qHi: "वेरिफिकेशन में कितना समय लगता है?",
    a: "Upload your KYC documents (GST and FSSAI where applicable) and our team typically verifies your profile within 24–48 hours. You go live the moment verification completes.",
    aHi: "अपने KYC दस्तावेज़ (जहाँ लागू हो GST और FSSAI) अपलोड करें — हमारी टीम आमतौर पर 24–48 घंटों में आपकी प्रोफ़ाइल वेरिफाई कर देती है। वेरिफिकेशन पूरा होते ही आप लाइव हो जाते हैं।",
  },
  {
    q: "When and how do I get paid?",
    qHi: "भुगतान कब और कैसे मिलता है?",
    a: "Confirmed bookings turn payable the moment your event completes. Earnings, active payouts, due amounts and dates are all tracked live on your partner dashboard.",
    aHi: "इवेंट पूरा होते ही पुष्ट बुकिंग भुगतान-योग्य हो जाती है। कमाई, सक्रिय भुगतान, बकाया राशि और तिथियाँ — सब कुछ आपके पार्टनर डैशबोर्ड पर लाइव दिखता है।",
  },
  {
    q: "Who can become a partner?",
    qHi: "पार्टनर कौन बन सकता है?",
    a: "Caterers and food vendors, event planners, individual referrers and venue owners. Venue partnerships need a GST number; individual referrers just need a phone number to start.",
    aHi: "कैटरर और फूड वेंडर, इवेंट प्लानर, इंडिविजुअल रेफरर और वेन्यू मालिक। वेन्यू पार्टनरशिप के लिए GST नंबर चाहिए; इंडिविजुअल रेफरर को शुरू करने के लिए सिर्फ़ फ़ोन नंबर चाहिए।",
  },
  {
    q: "Do I have to work exclusively with Bhojpatra?",
    qHi: "क्या मुझे सिर्फ़ Bhojpatra के साथ ही काम करना होगा?",
    a: "No. There is no lock-in and no exclusivity clause — keep serving your own clients and channels. Bhojpatra simply becomes one more source of quality bookings.",
    aHi: "नहीं। कोई लॉक-इन या एक्सक्लूसिविटी शर्त नहीं है — अपने क्लाइंट और चैनल पहले की तरह चलाते रहें। Bhojpatra बस क्वालिटी बुकिंग का एक और ज़रिया बन जाता है।",
  },
];

const k = (i: number) => KNOWLEDGE[i];

const CHAT: Omit<PublicFaq, "id">[] = [
  { question: "What does it cost?", questionHi: "इसकी कीमत क्या है?", answer: k(0).answer, answerHi: k(0).answerHi },
  { question: "Which cities do you serve?", questionHi: "आप किन शहरों में सेवा देते हैं?", answer: k(1).answer, answerHi: k(1).answerHi },
  { question: "How does booking work?", questionHi: "बुकिंग कैसे होती है?", answer: k(3).answer, answerHi: k(3).answerHi },
  { question: "Are your caterers verified?", questionHi: "क्या आपके कैटरर वेरिफाइड हैं?", answer: k(4).answer, answerHi: k(4).answerHi },
];

const PARTNER: Omit<PublicFaq, "id">[] = partnerFaqs.map((f) => ({
  question: f.q,
  questionHi: f.qHi,
  answer: f.a,
  answerHi: f.aHi,
}));

const PARTNERS: Omit<PublicFaq, "id">[] = [
  {
    question: "Does it cost anything to join?",
    questionHi: "क्या जुड़ने में कोई खर्च है?",
    answer: `The joining fee is ${siteStats.joiningFee.value.toLowerCase()}. You can list your business and menu for free.`,
    answerHi: `जॉइनिंग फीस ${siteStats.joiningFee.valueHi} है। आप अपना बिज़नेस और मेन्यू मुफ़्त में लिस्ट कर सकते हैं।`,
  },
  {
    question: "Who sets my prices?",
    questionHi: "मेरी कीमतें कौन तय करता है?",
    answer: "You do. Set your per-plate rates, packages, counters, days off and the notice you need.",
    answerHi: "आप। अपने प्रति-प्लेट रेट, पैकेज, काउंटर, छुट्टी के दिन और ज़रूरी नोटिस खुद तय करें।",
  },
  {
    question: "How do I get paid?",
    questionHi: "मुझे भुगतान कैसे मिलता है?",
    answer: "Customers pay an advance online when they book. Payouts go to the bank account or UPI you add at sign-up.",
    answerHi: "ग्राहक बुकिंग करते समय ऑनलाइन एडवांस देते हैं। भुगतान साइन-अप के समय जोड़े गए बैंक खाते या UPI में जाता है।",
  },
  {
    question: "Can I list a venue?",
    questionHi: "क्या मैं वेन्यू लिस्ट कर सकता/सकती हूँ?",
    answer: "Yes. Venue owners sign up as partners, add their spaces and prices, and go live after our team approves the listing.",
    answerHi: "हाँ। वेन्यू मालिक पार्टनर के रूप में साइन अप करें, अपनी जगहें और कीमतें जोड़ें, और हमारी टीम की मंज़ूरी के बाद लाइव हो जाएँ।",
  },
];

const ID_PREFIX: Record<FaqPlacement, string> = {
  chat: "FQ-CHAT",
  partner: "FQ-PTR",
  partners: "FQ-PTRS",
};

const SOURCE: Record<FaqPlacement, Omit<PublicFaq, "id">[]> = {
  chat: CHAT,
  partner: PARTNER,
  partners: PARTNERS,
};

/** Today's FAQs for one place, with their stable seed ids. */
export function defaultFaqs(placement: FaqPlacement): PublicFaq[] {
  return SOURCE[placement].map((f, i) => ({ id: `${ID_PREFIX[placement]}-${i + 1}`, ...f }));
}

/** All 13 defaults as store rows (visible, placed, ordered) — the seed. */
export function defaultFaqRecords(): PlacedFaq[] {
  return FAQ_PLACEMENTS.flatMap((placement) =>
    defaultFaqs(placement).map((f, i) => ({
      id: f.id,
      question: f.question,
      questionHi: f.questionHi,
      answer: f.answer,
      answerHi: f.answerHi,
      visible: true,
      placement,
      order: i + 1,
    })),
  );
}

/** A row the site may use: placed with a known placement. Legacy sample rows
 *  (no placement) fail this and are kept out of the site and the admin list. */
export function isPlacedFaq(f: ContentFaq): f is PlacedFaq {
  return isFaqPlacement(f.placement);
}

/** Sort placed FAQs by their admin order (stable for ties). */
export function sortFaqs<T extends ContentFaq>(rows: T[]): T[] {
  return [...rows].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

/** The public view of one place: visible, placed there, in admin order. */
export function publicFaqs(rows: ContentFaq[], placement: FaqPlacement): PublicFaq[] {
  return sortFaqs(rows.filter((r) => r.visible && r.placement === placement)).map((r) => ({
    id: r.id,
    question: r.question,
    questionHi: r.questionHi,
    answer: r.answer,
    answerHi: r.answerHi,
  }));
}

/**
 * Id of the hidden marker row written with the seed. It has no placement, so
 * like the legacy sample rows it is never shown or listed — it only records
 * that the seed ran, so deleting every FAQ does not bring the defaults back.
 */
export const FAQ_SEED_MARKER_ID = "FQ-SEEDED";

export function faqSeedMarker(): ContentFaq {
  return { id: FAQ_SEED_MARKER_ID, question: "seeded", answer: "seeded", visible: false };
}

/** The FAQ seed is needed only while no FAQ row carries a placement and the
 *  seed marker is absent. */
export function needsFaqSeed(rows: ContentFaq[]): boolean {
  return !rows.some((r) => r.id === FAQ_SEED_MARKER_ID || isPlacedFaq(r));
}

/**
 * Public loader: reads the stored FAQs and returns one place's visible list;
 * any failure (store down, bad data) falls back to today's built-in FAQs.
 */
export async function loadPublicFaqs(
  placement: FaqPlacement,
  readFaqs: () => Promise<ContentFaq[]>,
): Promise<{ items: PublicFaq[]; fallback: boolean }> {
  try {
    const rows = await readFaqs();
    return { items: publicFaqs(rows, placement), fallback: false };
  } catch {
    return { items: defaultFaqs(placement), fallback: true };
  }
}
