/**
 * Editable "Company" pages (About Us, Careers, Terms & Privacy, Refund Policy)
 * and the Contact-page business details — types, seed defaults and reconcile.
 *
 * SERVER-SAFE (no "use client", no browser APIs) so both the client hook
 * (`sitePages.ts`) and the API route (`/api/content/pages`) share it. The
 * content is persisted in the database (the `settings` singleton table) via
 * that route; this module owns only the shape + defaults.
 */

export interface SiteSection {
  id: string;
  heading: string;
  headingHi: string;
  body: string;
  bodyHi: string;
}

export interface SitePage {
  slug: string; // public route, e.g. "about" → /about
  navLabel: string; // footer / admin label
  eyebrow: string;
  eyebrowHi: string;
  title: string;
  titleHi: string;
  intro: string;
  introHi: string;
  sections: SiteSection[];
}

export interface ContactInfo {
  eyebrow: string;
  title: string;
  intro: string;
  phoneDisplay: string;
  whatsapp: string; // digits only, e.g. "919918359017"
  email: string;
  address: string;
  hours: string;
  instagram: string; // handle without the URL
  website: string; // domain without protocol
}

export interface SiteContent {
  pages: SitePage[];
  contact: ContactInfo;
}

/* ── Defaults (seed content) ──────────────────────────────────────────────── */

export const DEFAULT_SITE_CONTENT: SiteContent = {
  pages: [
    {
      slug: "about",
      navLabel: "About Us",
      eyebrow: "About Us",
      eyebrowHi: "हमारे बारे में",
      title: "India's Feast Booking Platform",
      titleHi: "भारत का दावत बुकिंग प्लेटफ़ॉर्म",
      intro:
        "Bhojpatra is India's feast booking platform, helping families create memorable celebrations through trusted specialists. From the first chaat counter to the final pan, every craft is curated, vetted and orchestrated into one unforgettable evening.",
      introHi:
        "Bhojpatra भारत का दावत बुकिंग प्लेटफ़ॉर्म है, जो परिवारों को भरोसेमंद विशेषज्ञों के ज़रिए यादगार आयोजन रचने में मदद करता है। पहले चाट काउंटर से लेकर आख़िरी पान तक, हर कला को चुना, परखा और एक अविस्मरणीय शाम में पिरोया जाता है।",
      sections: [
        {
          id: "about-story",
          heading: "Our Story",
          headingHi: "हमारी कहानी",
          body: "Bhojpatra was born from a simple idea: booking the right caterer for a celebration should be as joyful as the feast itself. We connect families and businesses with trusted, verified specialists across the country — from grand wedding spreads to intimate corporate gatherings.",
          bodyHi:
            "Bhojpatra एक सरल विचार से जन्मा: किसी आयोजन के लिए सही कैटरर बुक करना उतना ही आनंददायक होना चाहिए जितनी दावत स्वयं। हम परिवारों और व्यवसायों को देशभर के भरोसेमंद, सत्यापित विशेषज्ञों से जोड़ते हैं — भव्य शादी के भोज से लेकर छोटे कॉर्पोरेट आयोजनों तक।",
        },
        {
          id: "about-mission",
          heading: "Our Mission",
          headingHi: "हमारा उद्देश्य",
          body: "To make great food accessible for every occasion. We bring transparency to pricing, quality to every kitchen we list, and ease to the booking process — so you can focus on the celebration, not the logistics.",
          bodyHi:
            "हर अवसर के लिए बेहतरीन भोजन सुलभ बनाना। हम कीमतों में पारदर्शिता, हर सूचीबद्ध रसोई में गुणवत्ता और बुकिंग प्रक्रिया में आसानी लाते हैं — ताकि आप व्यवस्था की नहीं, बल्कि आयोजन की चिंता करें।",
        },
      ],
    },
    {
      slug: "careers",
      navLabel: "Careers",
      eyebrow: "Careers",
      eyebrowHi: "करियर",
      title: "Build the Future of Feasts",
      titleHi: "दावतों का भविष्य बनाएँ",
      intro:
        "We're a small team with a big appetite for impact. If you love food, hospitality and great products, we'd love to hear from you.",
      introHi:
        "हम एक छोटी टीम हैं जिसकी प्रभाव डालने की भूख बड़ी है। यदि आपको भोजन, आतिथ्य और बेहतरीन उत्पाद पसंद हैं, तो हम आपसे ज़रूर सुनना चाहेंगे।",
      sections: [
        {
          id: "careers-life",
          heading: "Life at Bhojpatra",
          headingHi: "Bhojpatra में जीवन",
          body: "We move fast, care deeply about our customers and vendors, and celebrate the wins (often over a shared meal). Expect ownership from day one, a flat structure, and teammates who have your back.",
          bodyHi:
            "हम तेज़ी से काम करते हैं, अपने ग्राहकों और विक्रेताओं की गहराई से परवाह करते हैं, और जीत का जश्न मनाते हैं (अक्सर एक साझा भोजन पर)। पहले दिन से ज़िम्मेदारी, एक सरल संरचना, और ऐसे साथी जो हमेशा आपके साथ खड़े रहें।",
        },
        {
          id: "careers-open",
          heading: "Open Roles",
          headingHi: "उपलब्ध पद",
          body: "Operations Associate · Lucknow — Onboard and support catering partners.\nFull-Stack Engineer · Remote — Build the platform powering every booking.\nVendor Success Manager · Lucknow — Help our specialists grow on Bhojpatra.",
          bodyHi:
            "ऑपरेशन्स एसोसिएट · Lucknow — कैटरिंग पार्टनर्स को जोड़ें और सहयोग दें।\nफ़ुल-स्टैक इंजीनियर · Remote — हर बुकिंग को संचालित करने वाला प्लेटफ़ॉर्म बनाएँ।\nवेंडर सक्सेस मैनेजर · Lucknow — हमारे विशेषज्ञों को Bhojpatra पर आगे बढ़ने में मदद करें।",
        },
        {
          id: "careers-apply",
          heading: "How to Apply",
          headingHi: "आवेदन कैसे करें",
          body: "Don't see your exact role? We still want to meet great people. Email your resume and a short note about why you're excited to careers@bhojpatra.co.in.",
          bodyHi:
            "अपना सटीक पद नहीं दिख रहा? फिर भी हम बेहतरीन लोगों से मिलना चाहते हैं। अपना रिज़्यूमे और यह बताते हुए एक छोटा नोट कि आप क्यों उत्साहित हैं, careers@bhojpatra.co.in पर ईमेल करें।",
        },
      ],
    },
    {
      "slug": "terms",
      "navLabel": "Terms & Privacy",
      "eyebrow": "Legal",
      "eyebrowHi": "कानूनी",
      "title": "Terms & Privacy",
      "titleHi": "नियम और गोपनीयता",
      "intro": "Last updated: 3 December 2026. These terms govern your use of the Bhojpatra website and app and every booking made through them. By browsing, creating an account or placing a booking, you agree to these terms and to our Privacy Policy below.",
      "introHi": "अंतिम अपडेट: 3 दिसंबर 2026। ये नियम Bhojpatra वेबसाइट और ऐप के उपयोग तथा उनके माध्यम से की गई हर बुकिंग पर लागू होते हैं। साइट देखने, खाता बनाने या बुकिंग करने पर आप इन नियमों और नीचे दी गई गोपनीयता नीति से सहमत होते हैं।",
      "sections": [
        {
          "id": "terms-about",
          "heading": "About Bhojpatra",
          "headingHi": "Bhojpatra के बारे में",
          "body": "Bhojpatra is an online platform that connects customers with independent caterers, food-stall brands, venues, sweet houses and event-service partners (\"vendors\"). We help you discover, compare, book and pay for these services in one place, and we coordinate with the vendor on your behalf.\nUnless a listing states otherwise, the food, venue or service itself is provided by the vendor named on your booking and invoice.",
          "bodyHi": "Bhojpatra एक ऑनलाइन प्लेटफ़ॉर्म है जो ग्राहकों को स्वतंत्र कैटरर्स, फ़ूड-स्टॉल ब्रांड, वेन्यू, मिठाई की दुकानों और इवेंट-सेवा पार्टनर्स (\"वेंडर\") से जोड़ता है। हम आपको ये सेवाएँ एक ही जगह खोजने, तुलना करने, बुक करने और भुगतान करने में मदद करते हैं, और आपकी ओर से वेंडर के साथ तालमेल करते हैं।\nजब तक किसी लिस्टिंग में अलग से न लिखा हो, खाना, वेन्यू या सेवा आपकी बुकिंग और इनवॉइस पर लिखे वेंडर द्वारा दी जाती है।"
        },
        {
          "id": "terms-accounts",
          "heading": "Using the Platform",
          "headingHi": "प्लेटफ़ॉर्म का उपयोग",
          "body": "You must be at least 18 years old to place a booking. Please give accurate names, phone numbers, addresses, event dates and guest counts — we and our vendors rely on them to plan your event.\nYou are responsible for keeping your login details safe and for activity on your account. Do not misuse the platform, post false reviews, attempt to access other accounts, or use it for any unlawful purpose. We may suspend accounts that do.",
          "bodyHi": "बुकिंग करने के लिए आपकी आयु कम से कम 18 वर्ष होनी चाहिए। कृपया सही नाम, फ़ोन नंबर, पता, कार्यक्रम की तारीख और मेहमानों की संख्या दें — आपके आयोजन की योजना हम और हमारे वेंडर इन्हीं के आधार पर बनाते हैं।\nअपने लॉगिन विवरण सुरक्षित रखना और अपने खाते की गतिविधि आपकी ज़िम्मेदारी है। प्लेटफ़ॉर्म का दुरुपयोग न करें, झूठे रिव्यू न डालें, दूसरों के खाते खोलने की कोशिश न करें या इसे किसी गैरकानूनी उद्देश्य के लिए उपयोग न करें। ऐसा करने वाले खाते हम निलंबित कर सकते हैं।"
        },
        {
          "id": "terms-bookings",
          "heading": "Bookings, Prices & Payment",
          "headingHi": "बुकिंग, कीमत और भुगतान",
          "body": "Prices are shown per plate or per package and include the taxes stated at checkout. Final amounts may change if you change the guest count, menu, date or venue after booking.\nA booking is confirmed only once the required advance (or full payment, where stated) is received and you receive a confirmation from us. Any balance is payable as shown on your booking, before or on the event day.\nPayments are accepted through our payment partners (such as Razorpay) and UPI. When you pay by UPI, you may be asked for the transaction reference (UTR) and a screenshot so we can verify the payment. We never ask for your card PIN, UPI PIN or OTP.",
          "bodyHi": "कीमतें प्रति प्लेट या प्रति पैकेज दिखाई जाती हैं और इनमें चेकआउट पर बताए गए कर शामिल होते हैं। बुकिंग के बाद मेहमानों की संख्या, मेन्यू, तारीख या वेन्यू बदलने पर अंतिम राशि बदल सकती है।\nबुकिंग की पुष्टि तभी होती है जब आवश्यक अग्रिम (या जहाँ बताया गया हो, पूरा भुगतान) प्राप्त हो जाए और आपको हमारी ओर से पुष्टि मिल जाए। बाकी राशि बुकिंग में बताए अनुसार, कार्यक्रम से पहले या उसी दिन देय होती है।\nभुगतान हमारे पेमेंट पार्टनर्स (जैसे Razorpay) और UPI के माध्यम से स्वीकार किए जाते हैं। UPI से भुगतान करने पर भुगतान की पुष्टि के लिए आपसे ट्रांज़ैक्शन रेफ़रेंस (UTR) और स्क्रीनशॉट माँगा जा सकता है। हम कभी भी आपका कार्ड PIN, UPI PIN या OTP नहीं माँगते।"
        },
        {
          "id": "terms-event",
          "heading": "On the Event Day",
          "headingHi": "कार्यक्रम के दिन",
          "body": "Please make sure the vendor's team can access the venue at the agreed time, with the space, power, water and permissions the booking needs. Delays or extra costs caused by access problems at the venue may be charged to you.\nMenus, presentation and serving staff are provided as described on your booking. Minor changes to garnish, crockery or presentation may happen; ingredients of equal quality may be substituted if an item is unavailable. Please tell us about any food allergies in advance.",
          "bodyHi": "कृपया सुनिश्चित करें कि वेंडर की टीम तय समय पर वेन्यू तक पहुँच सके, और बुकिंग के लिए ज़रूरी जगह, बिजली, पानी और अनुमतियाँ उपलब्ध हों। वेन्यू पर पहुँच की समस्या से होने वाली देरी या अतिरिक्त खर्च आपसे लिया जा सकता है।\nमेन्यू, प्रस्तुति और सर्विस स्टाफ़ आपकी बुकिंग में बताए अनुसार दिए जाते हैं। सजावट, बर्तन या प्रस्तुति में छोटे बदलाव हो सकते हैं; कोई आइटम उपलब्ध न होने पर समान गुणवत्ता की सामग्री का उपयोग किया जा सकता है। किसी भी खाद्य एलर्जी के बारे में कृपया पहले से बताएँ।"
        },
        {
          "id": "terms-cancellation",
          "heading": "Cancellations & Changes",
          "headingHi": "रद्दीकरण और बदलाव",
          "body": "Cancellations, rescheduling and refunds follow our Refund & Cancellation Policy. If a vendor cannot fulfil your booking, we will try to arrange a comparable replacement; if that isn't possible, you will receive a full refund of the amount paid for that service.",
          "bodyHi": "रद्दीकरण, तारीख बदलना और रिफंड हमारी रिफंड और रद्दीकरण नीति के अनुसार होते हैं। यदि कोई वेंडर आपकी बुकिंग पूरी नहीं कर पाता, तो हम समान विकल्प की व्यवस्था करने की कोशिश करेंगे; यदि यह संभव न हो, तो उस सेवा के लिए भुगतान की गई पूरी राशि वापस की जाएगी।"
        },
        {
          "id": "terms-liability",
          "heading": "Our Responsibility",
          "headingHi": "हमारी ज़िम्मेदारी",
          "body": "We take care to list only verified vendors, but each vendor is responsible for the quality, hygiene and safety of what they provide. To the extent permitted by law, Bhojpatra's total liability for any booking is limited to the amount you paid for that booking. We are not liable for indirect losses, or for delays or failures caused by events beyond reasonable control, such as extreme weather, government restrictions or natural disasters.",
          "bodyHi": "हम केवल सत्यापित वेंडर्स को सूचीबद्ध करने का ध्यान रखते हैं, लेकिन जो वे देते हैं उसकी गुणवत्ता, स्वच्छता और सुरक्षा की ज़िम्मेदारी हर वेंडर की होती है। कानून द्वारा अनुमत सीमा तक, किसी भी बुकिंग के लिए Bhojpatra की कुल ज़िम्मेदारी उस बुकिंग के लिए आपके द्वारा भुगतान की गई राशि तक सीमित है। अप्रत्यक्ष नुकसान, या उचित नियंत्रण से बाहर की घटनाओं — जैसे खराब मौसम, सरकारी प्रतिबंध या प्राकृतिक आपदा — से होने वाली देरी या विफलता के लिए हम ज़िम्मेदार नहीं हैं।"
        },
        {
          "id": "terms-privacy",
          "heading": "Privacy Policy",
          "headingHi": "गोपनीयता नीति",
          "body": "What we collect: your name, phone number, email, address, event details (date, venue, guest count, menu choices), payment references, and any documents you choose to upload, such as a menu or budget PDF.\nHow we use it: to process enquiries and bookings, coordinate with vendors, send booking updates, provide support, prevent fraud, and improve our services. We may send occasional offers; you can opt out at any time.\nWho we share it with: only the vendors fulfilling your booking (the details they need to serve you), our payment partners, and service providers who host or operate the platform — or authorities where the law requires. We never sell your personal data.\nYour choices: you can ask us to access, correct or delete your personal data by writing to info@bhojpatra.co.in. We keep booking and payment records for as long as tax and accounting laws require.",
          "bodyHi": "हम क्या एकत्र करते हैं: आपका नाम, फ़ोन नंबर, ईमेल, पता, कार्यक्रम का विवरण (तारीख, वेन्यू, मेहमानों की संख्या, मेन्यू), भुगतान रेफ़रेंस, और आपके द्वारा अपलोड किए गए दस्तावेज़, जैसे मेन्यू या बजट PDF।\nहम इसका उपयोग कैसे करते हैं: पूछताछ और बुकिंग संसाधित करने, वेंडर्स से तालमेल, बुकिंग अपडेट भेजने, सहायता देने, धोखाधड़ी रोकने और अपनी सेवाएँ बेहतर बनाने के लिए। हम कभी-कभी ऑफ़र भेज सकते हैं; आप कभी भी इन्हें बंद कर सकते हैं।\nहम किसके साथ साझा करते हैं: केवल आपकी बुकिंग पूरी करने वाले वेंडर्स (उतना ही विवरण जितना सेवा के लिए ज़रूरी है), हमारे पेमेंट पार्टनर्स, और प्लेटफ़ॉर्म चलाने वाले सेवा प्रदाता — या जहाँ कानून की आवश्यकता हो, अधिकारी। हम आपका निजी डेटा कभी नहीं बेचते।\nआपके विकल्प: info@bhojpatra.co.in पर लिखकर आप अपने निजी डेटा को देखने, सुधारने या हटाने का अनुरोध कर सकते हैं। बुकिंग और भुगतान के रिकॉर्ड हम उतने समय तक रखते हैं जितना कर और लेखा कानून के अनुसार आवश्यक है।"
        },
        {
          "id": "terms-cookies",
          "heading": "Cookies",
          "headingHi": "कुकीज़",
          "body": "We use essential cookies to keep you signed in and the site working, and basic analytics to understand how the site is used. You can block or clear cookies in your browser settings, though some features may then stop working.",
          "bodyHi": "आपको साइन-इन रखने और साइट चालू रखने के लिए हम आवश्यक कुकीज़, और साइट के उपयोग को समझने के लिए बुनियादी एनालिटिक्स का उपयोग करते हैं। आप अपने ब्राउज़र सेटिंग्स में कुकीज़ ब्लॉक या साफ़ कर सकते हैं, हालाँकि तब कुछ सुविधाएँ काम करना बंद कर सकती हैं।"
        },
        {
          "id": "terms-law",
          "heading": "Governing Law & Changes",
          "headingHi": "लागू कानून और बदलाव",
          "body": "These terms are governed by the laws of India, and any dispute is subject to the jurisdiction of the courts at Lucknow, Uttar Pradesh. We may update these terms from time to time; the date at the top shows the latest version, and continued use of the platform means you accept the updated terms.",
          "bodyHi": "ये नियम भारत के कानूनों के अधीन हैं, और किसी भी विवाद पर लखनऊ, उत्तर प्रदेश के न्यायालयों का क्षेत्राधिकार होगा। हम समय-समय पर इन नियमों को अपडेट कर सकते हैं; ऊपर दी गई तारीख नवीनतम संस्करण दिखाती है, और प्लेटफ़ॉर्म का उपयोग जारी रखने का अर्थ है कि आप अपडेट किए गए नियम स्वीकार करते हैं।"
        },
        {
          "id": "terms-contact",
          "heading": "Questions?",
          "headingHi": "प्रश्न हैं?",
          "body": "For any questions about these terms or your data, write to info@bhojpatra.co.in or reach us through the Contact page, and we'll be happy to help.",
          "bodyHi": "इन नियमों या आपके डेटा के बारे में किसी भी प्रश्न के लिए info@bhojpatra.co.in पर लिखें या संपर्क पेज के माध्यम से हमसे जुड़ें — हमें मदद करके खुशी होगी।"
        }
      ]
    },
    {
      "slug": "refund",
      "navLabel": "Refund Policy",
      "eyebrow": "Legal",
      "eyebrowHi": "कानूनी",
      "title": "Refund & Cancellation Policy",
      "titleHi": "रिफंड और रद्दीकरण नीति",
      "intro": "Last updated: 3 December 2026. We want every celebration to go smoothly. This policy explains how cancellations, changes and refunds work for catering, food-stall, venue, Baina & gift and event-essentials bookings made through Bhojpatra.",
      "introHi": "अंतिम अपडेट: 3 दिसंबर 2026। हम चाहते हैं कि हर आयोजन सहजता से हो। यह नीति बताती है कि Bhojpatra के माध्यम से की गई कैटरिंग, फ़ूड-स्टॉल, वेन्यू, बैना और गिफ्ट तथा इवेंट-एसेंशियल्स बुकिंग के लिए रद्दीकरण, बदलाव और रिफंड कैसे काम करते हैं।",
      "sections": [
        {
          "id": "refund-cancellation",
          "heading": "How to Cancel",
          "headingHi": "रद्द कैसे करें",
          "body": "To cancel, contact us with your booking ID by WhatsApp, phone or email at info@bhojpatra.co.in. The cancellation date is the day we receive your request, and we will confirm it in writing. The refund you receive depends on how far ahead of the event date you cancel.",
          "bodyHi": "रद्द करने के लिए अपनी बुकिंग ID के साथ WhatsApp, फ़ोन या info@bhojpatra.co.in पर ईमेल से हमसे संपर्क करें। रद्दीकरण की तारीख वह दिन मानी जाती है जिस दिन हमें आपका अनुरोध मिलता है, और हम इसकी लिखित पुष्टि करेंगे। आपको मिलने वाला रिफंड इस पर निर्भर करता है कि आप कार्यक्रम की तारीख से कितने पहले रद्द करते हैं।"
        },
        {
          "id": "refund-timelines",
          "heading": "Refunds for Catering & Stall Bookings",
          "headingHi": "कैटरिंग और स्टॉल बुकिंग के लिए रिफंड",
          "body": "Cancelled 7 or more days before the event: full refund of the amount paid, less payment-gateway charges.\nCancelled 3 to 6 days before the event: 50% of the amount paid is refunded.\nCancelled less than 3 days before the event, or a no-show: no refund, as ingredients have been bought and staff scheduled.\nSome packages, peak-season dates or custom menus may carry different terms; if so, they are shown before you pay and apply in place of the above.",
          "bodyHi": "कार्यक्रम से 7 या अधिक दिन पहले रद्द: भुगतान की गई पूरी राशि वापस, पेमेंट-गेटवे शुल्क घटाकर।\nकार्यक्रम से 3 से 6 दिन पहले रद्द: भुगतान की गई राशि का 50% वापस।\nकार्यक्रम से 3 दिन से कम समय पहले रद्द, या कार्यक्रम न होने पर: कोई रिफंड नहीं, क्योंकि सामग्री खरीदी जा चुकी होती है और स्टाफ़ तय हो चुका होता है।\nकुछ पैकेज, पीक-सीज़न की तारीखों या कस्टम मेन्यू पर अलग शर्तें हो सकती हैं; ऐसा होने पर वे भुगतान से पहले दिखाई जाती हैं और ऊपर दी गई शर्तों की जगह लागू होती हैं।"
        },
        {
          "id": "refund-changes",
          "heading": "Changing Your Booking",
          "headingHi": "बुकिंग में बदलाव",
          "body": "You can ask to change the date, guest count or menu at no charge up to 7 days before the event, subject to the vendor's availability; any price difference is added or refunded. Guest-count reductions within 3 days of the event are not refunded. A date change is counted as a cancellation if the vendor cannot serve the new date and you choose not to pick another.",
          "bodyHi": "कार्यक्रम से 7 दिन पहले तक आप बिना शुल्क के तारीख, मेहमानों की संख्या या मेन्यू बदलने का अनुरोध कर सकते हैं, बशर्ते वेंडर उपलब्ध हो; कीमत में अंतर जोड़ा या वापस किया जाता है। कार्यक्रम से 3 दिन के भीतर मेहमानों की संख्या कम करने पर रिफंड नहीं मिलता। यदि वेंडर नई तारीख पर सेवा नहीं दे सकता और आप कोई और तारीख नहीं चुनते, तो तारीख बदलने को रद्दीकरण माना जाता है।"
        },
        {
          "id": "refund-by-us",
          "heading": "If We or the Vendor Cancel",
          "headingHi": "यदि हम या वेंडर रद्द करें",
          "body": "If Bhojpatra or the vendor has to cancel your booking for any reason other than your request, we will first offer a comparable replacement. If you decline it, or none is available, you receive a 100% refund of everything paid for that service, with no deductions.",
          "bodyHi": "यदि आपके अनुरोध के अलावा किसी अन्य कारण से Bhojpatra या वेंडर को आपकी बुकिंग रद्द करनी पड़ती है, तो हम पहले एक समान विकल्प देंगे। यदि आप उसे स्वीकार नहीं करते या कोई विकल्प उपलब्ध नहीं है, तो उस सेवा के लिए भुगतान की गई पूरी राशि, बिना किसी कटौती के, 100% वापस की जाएगी।"
        },
        {
          "id": "refund-venues",
          "heading": "Venues & Event Essentials",
          "headingHi": "वेन्यू और इवेंट एसेंशियल्स",
          "body": "Venue bookings follow the cancellation terms set by the venue, shown on the venue page and at checkout. Where a venue has not set its own terms, the catering timelines above apply. Rentals and event essentials (décor, tents, sound and similar) follow the same timelines as catering.",
          "bodyHi": "वेन्यू बुकिंग पर वेन्यू द्वारा तय की गई रद्दीकरण शर्तें लागू होती हैं, जो वेन्यू पेज और चेकआउट पर दिखाई जाती हैं। जहाँ वेन्यू ने अपनी शर्तें तय नहीं की हैं, वहाँ ऊपर दी गई कैटरिंग की समय-सीमा लागू होती है। रेंटल और इवेंट एसेंशियल्स (सजावट, टेंट, साउंड आदि) पर भी कैटरिंग वाली समय-सीमा लागू होती है।"
        },
        {
          "id": "refund-baina",
          "heading": "Baina & Gift Boxes",
          "headingHi": "बैना और गिफ्ट बॉक्स",
          "body": "Sweets and gift boxes are perishable and often personalised, so they can be cancelled for a full refund only before they are prepared or dispatched; after that, they cannot be returned.\nIf your order arrives damaged, incomplete or incorrect, tell us within 24 hours of delivery with photos, and we will replace the affected items or refund their value.",
          "bodyHi": "मिठाइयाँ और गिफ्ट बॉक्स जल्दी खराब होने वाले और अक्सर व्यक्तिगत होते हैं, इसलिए इन्हें तैयार या भेजे जाने से पहले ही पूरे रिफंड के साथ रद्द किया जा सकता है; उसके बाद इन्हें वापस नहीं किया जा सकता।\nयदि आपका ऑर्डर क्षतिग्रस्त, अधूरा या गलत पहुँचता है, तो डिलीवरी के 24 घंटे के भीतर फ़ोटो के साथ हमें बताएँ — हम प्रभावित आइटम बदल देंगे या उनकी कीमत वापस करेंगे।"
        },
        {
          "id": "refund-complaints",
          "heading": "Service Complaints",
          "headingHi": "सेवा से जुड़ी शिकायतें",
          "body": "If something is not as booked on the event day — such as missing items, a late arrival or a quality issue — please tell our team on the spot or within 24 hours of the event. We will review it with the vendor and, where the complaint is valid, offer a partial refund or credit in proportion to the shortfall.",
          "bodyHi": "यदि कार्यक्रम के दिन कुछ भी बुकिंग के अनुसार नहीं है — जैसे आइटम कम होना, देर से पहुँचना या गुणवत्ता की समस्या — तो कृपया उसी समय या कार्यक्रम के 24 घंटे के भीतर हमारी टीम को बताएँ। हम वेंडर के साथ इसकी जाँच करेंगे और शिकायत सही पाए जाने पर कमी के अनुपात में आंशिक रिफंड या क्रेडिट देंगे।"
        },
        {
          "id": "refund-process",
          "heading": "How Refunds Are Paid",
          "headingHi": "रिफंड कैसे दिया जाता है",
          "body": "Approved refunds are started within 3 business days and usually reach you within 7–10 business days, depending on your bank. Online payments are refunded to the original card, UPI or bank account; UPI-QR payments are refunded to the UPI ID or bank account you paid from. You will receive a confirmation, with a reference number, once the refund is sent.",
          "bodyHi": "स्वीकृत रिफंड 3 कार्य दिवसों के भीतर शुरू किए जाते हैं और आपके बैंक के अनुसार आमतौर पर 7–10 कार्य दिवसों में आप तक पहुँच जाते हैं। ऑनलाइन भुगतान मूल कार्ड, UPI या बैंक खाते में वापस किए जाते हैं; UPI-QR भुगतान उसी UPI ID या बैंक खाते में वापस किए जाते हैं जिससे आपने भुगतान किया था। रिफंड भेजे जाने पर आपको रेफ़रेंस नंबर के साथ पुष्टि मिलेगी।"
        },
        {
          "id": "refund-contact",
          "heading": "Need Help?",
          "headingHi": "मदद चाहिए?",
          "body": "For any cancellation or refund request, write to info@bhojpatra.co.in or message us on WhatsApp with your booking ID, and our team will guide you through it.",
          "bodyHi": "किसी भी रद्दीकरण या रिफंड अनुरोध के लिए अपनी बुकिंग ID के साथ info@bhojpatra.co.in पर लिखें या WhatsApp पर संदेश भेजें — हमारी टीम पूरी प्रक्रिया में आपका मार्गदर्शन करेगी।"
        }
      ]
    },
  ],
  contact: {
    eyebrow: "Contact Us",
    title: "Let's Plan Your Feast",
    intro:
      "Reach out and our team will help you book the perfect celebration.",
    phoneDisplay: "+91 99183 59017",
    whatsapp: "919918359017",
    email: "ankit23690@gmail.com",
    address: "C-59, Sec K, Aliganj, Lucknow",
    hours: "10 AM – 7 PM (Open all days)",
    instagram: "@bhojpatraofficial",
    website: "www.bhojpatra.co.in",
  },
};

/* ── Reconcile (merge stored content over defaults) ───────────────────────── */

/** Merge stored content over defaults so newly-added fields keep a value. */
export function reconcile(stored: Partial<SiteContent> | null): SiteContent {
  if (!stored) return DEFAULT_SITE_CONTENT;
  const storedPages = stored.pages ?? [];
  // Keep the admin's edited pages, but append any default pages that were
  // added after this store was last saved (e.g. a newly-introduced policy page)
  // so they always surface on the public site and in the admin editor.
  const missingDefaults = DEFAULT_SITE_CONTENT.pages.filter(
    (def) => !storedPages.some((p) => p.slug === def.slug),
  );
  return {
    pages: storedPages.length
      ? [...storedPages, ...missingDefaults]
      : DEFAULT_SITE_CONTENT.pages,
    contact: { ...DEFAULT_SITE_CONTENT.contact, ...stored.contact },
  };
}
