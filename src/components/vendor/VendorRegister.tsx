"use client";

import { LineIcon } from "@/components/glyphs";
import { useState, useEffect } from "react";
import Image from "next/image";
import {
  cateringCategories,
  cities,
  indianStates,
  registrationCuisines,
  registrationCounters,
  servicePackages,
} from "@/lib/data";
import { useLang } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { isValidGst } from "@/lib/validate";
import ThemedSelect from "@/components/ThemedSelect";
import { Badge, Button, Card, Chip as UIChip } from "@/components/ui";
import { FIXED_PRIMARY_KITCHEN_CITY } from "@/lib/vendorDashboardFlags";

const WHATSAPP = "https://wa.me/919918359017";

const inputClass =
  "w-full rounded-control border border-cream-3 bg-cream/40 px-3.5 py-2.5 text-ink placeholder:text-ink-soft/60 outline-none transition-colors focus:border-maroon focus:ring-1 focus:ring-maroon/30";

const labelClass = "text-sm text-ink-soft";

/* ── Types ───────────────────────────────────────────────────────────── */

interface MenuPackage {
  name: string;
  dishes: string;
  price: string;
}

interface RegBoxSize {
  /** Size label (e.g. "250 g", "2 kg"). */
  label: string;
  price: string;
}

interface RegBainaBox {
  name: string;
  contents: string;
  /** ½ kg box price (₹) — the base booking size. */
  price: string;
  /** 1 kg box price (₹), optional — blank when the vendor sells ½ kg only. */
  price1kg: string;
  /** Extra vendor-defined sizes beyond ½ kg / 1 kg (max 4). */
  customSizes: RegBoxSize[];
  /** Same-origin `/api/vendor/photo/<id>` URL once uploaded. */
  photo?: string;
}

/** Max extra custom sizes per box (matches the server-side cap). */
const MAX_BOX_CUSTOM_SIZES = 4;

/** The platform Essential tier's checklist — suggestion chips for the
 *  vendor's own Essential Service offer. */
const ESSENTIAL_SUGGESTIONS: string[] =
  servicePackages.find((p) => p.id === "essential")?.includes ?? [];

type DocKey = "gst" | "fssai" | "ownerId" | "businessProof";

type DocStatus = "idle" | "uploading" | "done" | "error";

interface DocUploadState {
  fileName: string;
  status: DocStatus;
  /** Server id once the file is stored (`/api/vendors/kyc`). */
  id?: string;
  error?: string;
}

const emptyDoc = (): DocUploadState => ({ fileName: "", status: "idle" });

const STEPS = [
  "Business",
  "KYC & Documents",
  "Menu & Pricing",
  "Photos & Coverage",
  "Review",
] as const;

/* ── Chip ────────────────────────────────────────────────────────────── */

function Chip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <UIChip
      selected={active}
      onClick={onClick}
      className="shrink-0 whitespace-nowrap"
    >
      {label}
    </UIChip>
  );
}

/* ── Free-text adder for chip groups (extra cities / counters) ───────── */

function CustomAdder({
  placeholder,
  onAdd,
}: {
  placeholder: string;
  onAdd: (value: string) => void;
}) {
  const { t } = useLang();
  const [draft, setDraft] = useState<string>("");

  const submit = () => {
    const value = draft.trim();
    if (!value) return;
    onAdd(value);
    setDraft("");
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            submit();
          }
        }}
        placeholder={placeholder}
        className={inputClass + " max-w-xs"}
      />
      <Button
        type="button"
        variant="secondary"
        onClick={submit}
        disabled={!draft.trim()}
      >
        + {t("Add", "जोड़ें")}
      </Button>
    </div>
  );
}

/* ── Deterministic vendor id (no Math.random / Date.now) ─────────────── */

function deriveVendorId(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 1000000;
  }
  return `VND-${String(hash).padStart(6, "0")}`;
}

export default function VendorRegister() {
  const { t } = useLang();
  // The caterer reaches this wizard already signed in (it's step 2 of the
  // vendor sign-up), so identity comes from their account — no re-entered
  // credentials. Email is bound to the account (it links the application to
  // their login); the owner name is prefilled but editable.
  const session = useSession();

  const stepLabels = [
    t("Business", "बिज़नेस"),
    t("KYC & Documents", "केवाईसी और दस्तावेज़"),
    t("Menu & Pricing", "मेन्यू और मूल्य"),
    t("Photos & Coverage", "फ़ोटो और सेवा क्षेत्र"),
    t("Review", "समीक्षा"),
  ];

  const docConfigs: { key: DocKey; label: string; hint: string }[] = [
    {
      key: "gst",
      label: t("GST Certificate", "जीएसटी प्रमाणपत्र"),
      hint: t("PDF, JPG or PNG", "पीडीएफ, जेपीजी या पीएनजी"),
    },
    {
      key: "fssai",
      label: t("FSSAI Licence", "एफएसएसएआई लाइसेंस"),
      hint: t("PDF, JPG or PNG", "पीडीएफ, जेपीजी या पीएनजी"),
    },
    {
      key: "ownerId",
      label: t("Owner ID Proof", "मालिक का पहचान प्रमाण"),
      hint: t("Aadhaar, PAN or Passport", "आधार, पैन या पासपोर्ट"),
    },
    {
      key: "businessProof",
      label: t("Business Proof", "बिज़नेस प्रमाण"),
      hint: t("Registration / Shop Act", "रजिस्ट्रेशन / शॉप एक्ट"),
    },
  ];

  const [step, setStep] = useState<number>(0);
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Each step (and the final success screen) should open at the top — the
  // Next/Back buttons sit low on long steps, so the next step would otherwise
  // render already scrolled to the bottom.
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  }, [step, submitted]);
  /** Application id returned by the server once persisted. */
  const [serverVendorId, setServerVendorId] = useState<string>("");

  // Step 1 — business
  const [businessName, setBusinessName] = useState<string>("");
  // Owner name defaults to the account holder but stays editable — `ownerTouched`
  // switches from the session default to the vendor's own edit.
  const [ownerName, setOwnerName] = useState<string>("");
  const [ownerTouched, setOwnerTouched] = useState<boolean>(false);
  const [mobile, setMobile] = useState<string>("");
  /** Launch scope: primary kitchen city is always Lucknow (read-only in UI). */
  const city = FIXED_PRIMARY_KITCHEN_CITY;
  const [state, setState] = useState<string>("");
  const [cuisines, setCuisines] = useState<string[]>([]);

  // Identity comes from the signed-in account (the wizard is step 2 of sign-up):
  // email is read-only and bound to the login; owner name is prefilled from it.
  const email = session?.email ?? "";
  const ownerNameValue = ownerTouched ? ownerName : (session?.name ?? "");
  // Optional Google reputation the caterer imports so their card doesn't read
  // "New" before their first Bhojpatra review — shown as a "Google" badge.
  const [googleRating, setGoogleRating] = useState<string>("");
  const [googleReviews, setGoogleReviews] = useState<string>("");

  // Step 2 — KYC
  const [gstNumber, setGstNumber] = useState<string>("");
  const [fssaiNumber, setFssaiNumber] = useState<string>("");
  const [docFiles, setDocFiles] = useState<Record<DocKey, DocUploadState>>({
    gst: emptyDoc(),
    fssai: emptyDoc(),
    ownerId: emptyDoc(),
    businessProof: emptyDoc(),
  });

  // Step 3 — menu & pricing
  // Catering categories the vendor serves — the same offering types customers
  // browse on the frontend (full catering, single stall, live stall, …).
  const [cateringCats, setCateringCats] = useState<string[]>([]);
  const [packages, setPackages] = useState<MenuPackage[]>([
    {
      name: "Silver Veg Package",
      dishes: "Paneer Tikka, Dal Makhani, Veg Biryani, Gulab Jamun",
      price: "799",
    },
  ]);
  const [minGuests, setMinGuests] = useState<string>("");
  const [maxGuests, setMaxGuests] = useState<string>("");
  const [maxEventsPerDay, setMaxEventsPerDay] = useState<string>("");
  // Baina Box menu — shown when the baina-box category is picked.
  const [bainaBoxes, setBainaBoxes] = useState<RegBainaBox[]>([]);
  const [boxPhotoError, setBoxPhotoError] = useState<string>("");
  // Essential Service offer — shown when the essential category is picked.
  const [essentialRate, setEssentialRate] = useState<string>("");
  const [essentialIncludes, setEssentialIncludes] = useState<string[]>([]);

  // Step 4 — photos & coverage
  const [galleryNames, setGalleryNames] = useState<string[]>([]);
  const [serviceCities, setServiceCities] = useState<string[]>([]);
  const [counters, setCounters] = useState<string[]>([]);

  const [error, setError] = useState<string>("");

  /* ── helpers ───────────────────────────────────────────────────────── */

  const toggle = (
    value: string,
    list: string[],
    setList: (next: string[]) => void,
  ) => {
    setList(
      list.includes(value)
        ? list.filter((v) => v !== value)
        : [...list, value],
    );
  };

  // Add a serviceable city the vendor typed in. If it matches a preset city we
  // reuse that city's id (so the chip lights up instead of duplicating); an
  // unlisted city is stored by its literal name (cityName() falls back to it).
  const addCustomCity = (raw: string) => {
    const name = raw.trim();
    if (!name) return;
    const match = cities.find(
      (c) => c.name.toLowerCase() === name.toLowerCase(),
    );
    const value = match ? match.id : name;
    setServiceCities((prev) => (prev.includes(value) ? prev : [...prev, value]));
  };

  // Add an add-on counter the vendor typed in — counters are stored by label,
  // so a custom one is just a label not present in the preset list.
  const addCustomCounter = (raw: string) => {
    const name = raw.trim();
    if (!name) return;
    const match = registrationCounters.find(
      (c) => c.toLowerCase() === name.toLowerCase(),
    );
    const value = match ?? name;
    setCounters((prev) => (prev.includes(value) ? prev : [...prev, value]));
  };

  // Add a cuisine speciality the vendor typed in — same label-based storage as
  // counters, so a preset match lights up the existing chip instead of duplicating.
  const addCustomCuisine = (raw: string) => {
    const name = raw.trim();
    if (!name) return;
    const match = registrationCuisines.find(
      (c) => c.toLowerCase() === name.toLowerCase(),
    );
    const value = match ?? name;
    setCuisines((prev) => (prev.includes(value) ? prev : [...prev, value]));
  };

  // Vendor-typed entries not covered by the preset chip lists — rendered as
  // their own removable chips beneath the presets.
  const customServiceCities = serviceCities.filter(
    (v) => !cities.some((c) => c.id === v),
  );
  const customCounters = counters.filter(
    (c) => !registrationCounters.includes(c),
  );
  const customCuisines = cuisines.filter(
    (c) => !registrationCuisines.includes(c),
  );

  const updatePackage = (
    index: number,
    field: keyof MenuPackage,
    value: string,
  ) => {
    setPackages((prev) =>
      prev.map((pkg, i) => (i === index ? { ...pkg, [field]: value } : pkg)),
    );
  };

  const addPackage = () => {
    setPackages((prev) => [...prev, { name: "", dishes: "", price: "" }]);
  };

  const removePackage = (index: number) => {
    setPackages((prev) => prev.filter((_, i) => i !== index));
  };

  const addBainaBox = () => {
    setBainaBoxes((prev) =>
      prev.length >= 12
        ? prev
        : [
            ...prev,
            { name: "", contents: "", price: "", price1kg: "", customSizes: [] },
          ],
    );
  };

  const updateBainaBox = (index: number, patch: Partial<RegBainaBox>) => {
    setBainaBoxes((prev) =>
      prev.map((b, i) => (i === index ? { ...b, ...patch } : b)),
    );
  };

  const removeBainaBox = (index: number) => {
    setBainaBoxes((prev) => prev.filter((_, i) => i !== index));
  };

  const addBoxSize = (boxIndex: number) => {
    setBainaBoxes((prev) =>
      prev.map((b, i) =>
        i === boxIndex && b.customSizes.length < MAX_BOX_CUSTOM_SIZES
          ? { ...b, customSizes: [...b.customSizes, { label: "", price: "" }] }
          : b,
      ),
    );
  };

  const updateBoxSize = (
    boxIndex: number,
    sizeIndex: number,
    patch: Partial<RegBoxSize>,
  ) => {
    setBainaBoxes((prev) =>
      prev.map((b, i) =>
        i === boxIndex
          ? {
              ...b,
              customSizes: b.customSizes.map((s, j) =>
                j === sizeIndex ? { ...s, ...patch } : s,
              ),
            }
          : b,
      ),
    );
  };

  const removeBoxSize = (boxIndex: number, sizeIndex: number) => {
    setBainaBoxes((prev) =>
      prev.map((b, i) =>
        i === boxIndex
          ? {
              ...b,
              customSizes: b.customSizes.filter((_, j) => j !== sizeIndex),
            }
          : b,
      ),
    );
  };

  /* Upload a box photo — the caterer is already signed in (vendor role), so
     it goes to the same photo store the dashboard menu builder uses. */
  const uploadBoxPhoto = async (index: number, file: File) => {
    setBoxPhotoError("");
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", "dish");
    try {
      const res = await fetch("/api/vendor/photo", { method: "POST", body: fd });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setBoxPhotoError(
          data.error ??
            t("Upload failed. Please try again.", "अपलोड विफल। कृपया पुनः प्रयास करें।"),
        );
        return;
      }
      updateBainaBox(index, { photo: data.url });
    } catch {
      setBoxPhotoError(
        t("Network error. Please try again.", "नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।"),
      );
    }
  };

  /* Upload a KYC document the moment it's selected — the file is stored
     server-side and we keep its returned id for the application. */
  const uploadDoc = async (key: DocKey, file: File) => {
    setDocFiles((prev) => ({
      ...prev,
      [key]: { fileName: file.name, status: "uploading" },
    }));

    const body = new FormData();
    body.append("file", file);
    body.append("docKey", key);
    body.append("business", businessName);
    body.append("email", email);

    try {
      const res = await fetch("/api/vendors/kyc", { method: "POST", body });
      const data = (await res.json()) as {
        document?: { id: string };
        error?: string;
      };
      if (!res.ok) {
        setDocFiles((prev) => ({
          ...prev,
          [key]: {
            fileName: file.name,
            status: "error",
            error:
              data.error ??
              t("Upload failed. Please try again.", "अपलोड विफल। कृपया पुनः प्रयास करें।"),
          },
        }));
        return;
      }
      setDocFiles((prev) => ({
        ...prev,
        [key]: { fileName: file.name, status: "done", id: data.document?.id },
      }));
    } catch {
      setDocFiles((prev) => ({
        ...prev,
        [key]: {
          fileName: file.name,
          status: "error",
          error: t(
            "Network error. Please try again.",
            "नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।",
          ),
        },
      }));
    }
  };

  const cityName = (id: string) =>
    cities.find((c) => c.id === id)?.name ?? id;

  /* ── validation per step ───────────────────────────────────────────── */

  const validateStep = (): string => {
    if (step === 0) {
      if (
        !businessName.trim() ||
        !ownerNameValue.trim() ||
        !mobile.trim() ||
        !email.trim()
      ) {
        return t(
          "Please fill in all required business details.",
          "कृपया सभी आवश्यक बिज़नेस विवरण भरें।",
        );
      }
      if (!state) return t("Please select your state.", "कृपया अपना राज्य चुनें।");
      if (cuisines.length === 0) {
        return t(
          "Select at least one cuisine speciality.",
          "कम से कम एक व्यंजन विशेषज्ञता चुनें।",
        );
      }
    }
    if (step === 1) {
      if (!gstNumber.trim()) {
        return t(
          "Please enter your GST number.",
          "कृपया अपना जीएसटी नंबर दर्ज करें।",
        );
      }
      if (!isValidGst(gstNumber)) {
        return t(
          "Please enter a valid 15-digit GST number.",
          "कृपया एक मान्य 15-अंकीय जीएसटी नंबर दर्ज करें।",
        );
      }
      if (!fssaiNumber.trim()) {
        return t(
          "Please enter your FSSAI number.",
          "कृपया अपना एफएसएसएआई नंबर दर्ज करें।",
        );
      }
      if (Object.values(docFiles).some((d) => d.status === "uploading")) {
        return t(
          "Please wait for your documents to finish uploading.",
          "कृपया अपने दस्तावेज़ अपलोड होने तक प्रतीक्षा करें।",
        );
      }
    }
    if (step === 2) {
      if (cateringCats.length === 0) {
        return t(
          "Select at least one catering category you offer.",
          "कम से कम एक कैटरिंग श्रेणी चुनें जो आप देते हैं।",
        );
      }
      if (packages.length === 0) {
        return t("Add at least one menu package.", "कम से कम एक मेन्यू पैकेज जोड़ें।");
      }
      const incomplete = packages.some(
        (p) => !p.name.trim() || !p.price.trim(),
      );
      if (incomplete) {
        return t(
          "Each package needs a name and a per-plate price.",
          "हर पैकेज के लिए एक नाम और प्रति-प्लेट मूल्य आवश्यक है।",
        );
      }
      if (!minGuests.trim() || !maxGuests.trim() || !maxEventsPerDay.trim()) {
        return t(
          "Please set your guest capacity and max events per day.",
          "कृपया अपनी मेहमान क्षमता और प्रति-दिन अधिकतम इवेंट निर्धारित करें।",
        );
      }
      const badBox = bainaBoxes.some(
        (b) =>
          (b.name.trim() || b.contents.trim() || b.photo) &&
          (!b.name.trim() || !(Number(b.price) > 0)),
      );
      if (badBox) {
        return t(
          "Each Baina Box needs a name and a ½ kg box price.",
          "हर बैना बॉक्स के लिए एक नाम और ½ किलो बॉक्स मूल्य आवश्यक है।",
        );
      }
      const badSize = bainaBoxes.some((b) =>
        b.customSizes.some(
          (s) =>
            (s.label.trim() || s.price.trim()) &&
            (!s.label.trim() || !(Number(s.price) > 0)),
        ),
      );
      if (badSize) {
        return t(
          "Each custom box size needs a label and a price.",
          "हर कस्टम बॉक्स साइज़ के लिए एक लेबल और मूल्य आवश्यक है।",
        );
      }
    }
    if (step === 3) {
      if (serviceCities.length === 0) {
        return t(
          "Select at least one serviceable city.",
          "कम से कम एक सेवा योग्य शहर चुनें।",
        );
      }
    }
    return "";
  };

  const next = () => {
    const message = validateStep();
    if (message) {
      setError(message);
      return;
    }
    setError("");
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const back = () => {
    setError("");
    setStep((s) => Math.max(s - 1, 0));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    const message = validateStep();
    if (message) {
      setError(message);
      return;
    }

    setSubmitting(true);
    setError("");

    // Only forward documents that finished uploading; their server ids let the
    // admin pull the actual files during review.
    const docIds: Partial<Record<DocKey, string>> = {};
    (Object.keys(docFiles) as DocKey[]).forEach((key) => {
      const id = docFiles[key].id;
      if (id) docIds[key] = id;
    });

    const payload = {
      business: businessName,
      owner: ownerNameValue,
      email,
      phone: mobile,
      city: FIXED_PRIMARY_KITCHEN_CITY,
      state,
      cuisines,
      gstNumber,
      fssaiNumber,
      googleRating,
      googleReviews,
      docIds,
      cateringCategories: cateringCats,
      bainaBoxes: bainaBoxes
        .filter((b) => b.name.trim() || b.contents.trim())
        .map((b) => {
          const customSizes = b.customSizes
            .filter((s) => s.label.trim() || s.price.trim())
            .map((s) => ({
              label: s.label.trim(),
              price: Number(s.price) || 0,
            }));
          return {
            name: b.name.trim(),
            contents: b.contents.trim(),
            price: Number(b.price) || 0,
            ...(Number(b.price1kg) > 0
              ? { price1kg: Number(b.price1kg) }
              : {}),
            ...(customSizes.length ? { customSizes } : {}),
            ...(b.photo ? { photo: b.photo } : {}),
          };
        }),
      essentialService: {
        perGuest: Number(essentialRate) || 0,
        includes: essentialIncludes,
      },
      packages,
      minGuests,
      maxGuests,
      maxEventsPerDay,
      serviceCities: serviceCities.map(cityName),
      counters,
    };

    try {
      const res = await fetch("/api/vendors/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok) {
        setError(
          data.error ??
            t(
              "Couldn't submit your application. Please try again.",
              "आपका आवेदन सबमिट नहीं हो सका। कृपया पुनः प्रयास करें।",
            ),
        );
        return;
      }
      if (data.id) setServerVendorId(data.id);
      setSubmitted(true);
    } catch {
      setError(
        t(
          "Network error. Please try again.",
          "नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const vendorId =
    serverVendorId ||
    deriveVendorId(`${businessName}|${email}|${city}|${packages.length}`);

  /* ── success screen ────────────────────────────────────────────────── */

  if (submitted) {
    return (
      <section className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
        <Card padding="none" className="p-8 text-center sm:p-12">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-maroon/10 text-3xl text-maroon">
            ✓
          </div>
          <h1 className="font-display mt-6 text-2xl text-ink sm:text-3xl">
            {t("Application submitted!", "आवेदन सबमिट हो गया!")}
          </h1>
          <p className="mt-3 text-base text-ink-soft">
            {t(
              "Your account is pending verification. We'll WhatsApp you once approved.",
              "आपका खाता वेरिफिकेशन के लिए लंबित है। स्वीकृत होने पर हम आपको व्हाट्सएप करेंगे।",
            )}
          </p>
          <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-cream-2 px-4 py-2 text-sm text-ink">
            {t("Vendor ID", "वेंडर आईडी")}
            <span className="font-display font-semibold text-maroon">
              {vendorId}
            </span>
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button href="/vendor/dashboard" variant="primary" size="lg">
              {t("Go to Dashboard", "डैशबोर्ड पर जाएं")}
            </Button>
            <Button
              href={WHATSAPP}
              target="_blank"
              rel="noreferrer"
              variant="secondary"
              size="lg"
            >
              {t("Contact Support on WhatsApp", "व्हाट्सएप पर सहायता से संपर्क करें")}
            </Button>
          </div>
        </Card>
      </section>
    );
  }

  /* ── wizard ────────────────────────────────────────────────────────── */

  return (
    <section className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
      <header className="max-w-2xl">
        <p className="eyebrow text-sm font-medium text-gold">
          {t("Partner With Us", "हमारे साथ जुड़ें")}
        </p>
        <h1 className="font-display mt-2 text-3xl text-ink sm:text-4xl">
          {t("Vendor Registration", "वेंडर रजिस्ट्रेशन")}
        </h1>
        <p className="font-script mt-3 text-xl text-ink-soft">
          {t(
            "List your catering business and start receiving bookings.",
            "अपना कैटरिंग बिज़नेस सूचीबद्ध करें और बुकिंग प्राप्त करना शुरू करें।",
          )}
        </p>
      </header>

      {/* Free / admin-controlled note */}
      <div className="mt-6 rounded-card border border-cream-3 bg-surface-beige p-5 shadow-card">
        <p className="font-display text-sm font-semibold text-ink">
          {t("Registration is free", "रजिस्ट्रेशन निःशुल्क है")}
        </p>
        <p className="mt-1 text-sm text-ink-soft">
          {t(
            "There's no cost to list your business. Approval is admin-controlled — our team reviews your KYC documents before your profile goes live.",
            "अपना बिज़नेस सूचीबद्ध करने का कोई शुल्क नहीं है। स्वीकृति एडमिन द्वारा नियंत्रित है — हमारी टीम आपकी प्रोफ़ाइल लाइव होने से पहले आपके केवाईसी दस्तावेज़ों की समीक्षा करती है।",
          )}
        </p>
      </div>

      {/* Step progress */}
      <ol className="-mx-5 mt-8 flex flex-nowrap gap-1 overflow-x-auto px-5 no-scrollbar sm:gap-2 md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
        {stepLabels.map((label, i) => {
          const done = i < step;
          const current = i === step;
          return (
            <li key={label} className="flex shrink-0 items-center gap-2 whitespace-nowrap">
              <span
                className={
                  "flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold transition-colors " +
                  (current
                    ? "bg-maroon text-cream"
                    : done
                      ? "bg-maroon/15 text-maroon"
                      : "bg-cream-2 text-ink-soft")
                }
              >
                {done ? "✓" : i + 1}
              </span>
              <span
                className={
                  "text-xs sm:text-sm " +
                  (current
                    ? "font-semibold text-ink"
                    : "text-ink-soft")
                }
              >
                {label}
              </span>
              {i < STEPS.length - 1 && (
                <span aria-hidden="true" className="text-cream-3">
                  ›
                </span>
              )}
            </li>
          );
        })}
      </ol>

      <form
        onSubmit={handleSubmit}
        className="mt-8 rounded-card border border-cream-3 bg-white p-4 shadow-card sm:p-6 lg:p-8"
      >
        {/* ── STEP 1 ── */}
        {step === 0 && (
          <div className="flex flex-col gap-4">
            <div>
              <h2 className="font-display text-xl text-ink">
                {t("Business Details", "बिज़नेस विवरण")}
              </h2>
              <p className="mt-1 text-sm text-ink-soft">
                {t(
                  "Signed in to your Bhojpatra account — no need to set a password again. Just add your business details below.",
                  "आपके भोजपत्र खाते में साइन इन — पासवर्ड फिर से सेट करने की ज़रूरत नहीं। बस नीचे अपने बिज़नेस विवरण जोड़ें।",
                )}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="businessName" className={labelClass}>
                  {t("Business Name", "बिज़नेस का नाम")}
                </label>
                <input
                  id="businessName"
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder={t("e.g. Awadhi Royal Caterers", "उदा. अवधी रॉयल कैटरर्स")}
                  className={inputClass}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="ownerName" className={labelClass}>
                  {t("Owner Name", "मालिक का नाम")}
                </label>
                <input
                  id="ownerName"
                  type="text"
                  value={ownerNameValue}
                  onChange={(e) => {
                    setOwnerTouched(true);
                    setOwnerName(e.target.value);
                  }}
                  placeholder={t("Full name", "पूरा नाम")}
                  className={inputClass}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="mobile" className={labelClass}>
                  {t("Contact Number", "संपर्क नंबर")}
                </label>
                <input
                  id="mobile"
                  type="tel"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder={t("10-digit mobile number", "10-अंकों का मोबाइल नंबर")}
                  className={inputClass}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="email" className={labelClass}>
                  {t("Account Email", "खाता ईमेल")}
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  readOnly
                  aria-describedby="email-note"
                  placeholder="business@example.com"
                  className={`${inputClass} cursor-not-allowed bg-cream-2/60 text-ink-soft`}
                />
                <span id="email-note" className="text-xs text-ink-soft/70">
                  {t(
                    "Your application is linked to this signed-in account.",
                    "आपका आवेदन इसी साइन-इन खाते से जुड़ा है।",
                  )}
                </span>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="city" className={labelClass}>
                  {t("Primary Kitchen City", "प्राथमिक किचन शहर")}{" "}
                  <span className="text-maroon">*</span>
                </label>
                <input
                  id="city"
                  type="text"
                  value={FIXED_PRIMARY_KITCHEN_CITY}
                  readOnly
                  aria-readonly="true"
                  className={`${inputClass} cursor-not-allowed bg-cream-2/60 text-ink-soft`}
                />
                <span
                  aria-disabled="true"
                  className="inline-flex w-fit cursor-not-allowed select-none items-center gap-1 rounded-full border border-dashed border-cream-3 px-2.5 py-0.5 text-[11px] font-semibold text-ink-soft/70"
                >
                  + {t("Add more cities — coming soon", "और शहर जोड़ें — जल्द आ रहा है")}
                </span>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="state" className={labelClass}>
                  {t("State", "राज्य")}
                </label>
                <ThemedSelect
                  id="state"
                  value={state}
                  onChange={setState}
                  placeholder={t("Select a state", "एक राज्य चुनें")}
                  ariaLabel={t("State", "राज्य")}
                  buttonClassName={inputClass}
                  options={indianStates.map((s) => ({ value: s, label: s }))}
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className={labelClass}>
                {t("Cuisine Specialities", "व्यंजन विशेषज्ञता")}
              </span>
              <div className="-mx-4 flex flex-nowrap items-center gap-2 overflow-x-auto px-4 no-scrollbar sm:-mx-6 sm:px-6 md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
                {registrationCuisines.map((c) => (
                  <Chip
                    key={c}
                    label={c}
                    active={cuisines.includes(c)}
                    onClick={() => toggle(c, cuisines, setCuisines)}
                  />
                ))}
                {customCuisines.map((c) => (
                  <Chip
                    key={c}
                    label={c}
                    active
                    onClick={() => toggle(c, cuisines, setCuisines)}
                  />
                ))}
              </div>
              <CustomAdder
                placeholder={t(
                  "Add another cuisine…",
                  "एक और व्यंजन शैली जोड़ें…",
                )}
                onAdd={addCustomCuisine}
              />
            </div>

            {/* Optional Google reputation — surfaced as a "Google" badge on the
                caterer's card so a new listing isn't a blank "New". */}
            <div className="flex flex-col gap-2 rounded-card border border-cream-3 bg-cream/30 p-4">
              <span className={labelClass}>
                {t("Google Reviews (optional)", "गूगल रिव्यू (वैकल्पिक)")}
              </span>
              <p className="text-xs text-ink-soft/80">
                {t(
                  "Already rated on Google? Add it and we'll show a Google badge on your card while your Bhojpatra reviews build up.",
                  "गूगल पर पहले से रेटिंग है? इसे जोड़ें और जब तक आपके भोजपत्र रिव्यू बनते हैं, हम आपके कार्ड पर गूगल बैज दिखाएंगे।",
                )}
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="googleRating" className={labelClass}>
                    {t("Google Rating (0–5)", "गूगल रेटिंग (0–5)")}
                  </label>
                  <input
                    id="googleRating"
                    type="number"
                    min={0}
                    max={5}
                    step={0.1}
                    inputMode="decimal"
                    value={googleRating}
                    onChange={(e) => setGoogleRating(e.target.value)}
                    placeholder="4.6"
                    className={inputClass}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="googleReviews" className={labelClass}>
                    {t("Number of Google Reviews", "गूगल रिव्यू की संख्या")}
                  </label>
                  <input
                    id="googleReviews"
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={googleReviews}
                    onChange={(e) => setGoogleReviews(e.target.value)}
                    placeholder="230"
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── STEP 2 ── */}
        {step === 1 && (
          <div className="flex flex-col gap-5">
            <h2 className="font-display text-xl text-ink">
              {t("KYC & Documents", "केवाईसी और दस्तावेज़")}
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              {docConfigs.map((doc) => {
                const state = docFiles[doc.key];
                const uploading = state.status === "uploading";
                const done = state.status === "done";
                const failed = state.status === "error";
                return (
                  <div key={doc.key} className="flex flex-col gap-1.5">
                    <span className={labelClass}>{doc.label}</span>
                    <label
                      htmlFor={`doc-${doc.key}`}
                      className={
                        "flex cursor-pointer flex-col items-center justify-center gap-1 rounded-control border border-dashed px-4 py-6 text-center transition-colors hover:border-maroon hover:bg-cream/60 " +
                        (failed
                          ? "border-maroon bg-maroon/5"
                          : "border-cream-3 bg-cream/40")
                      }
                    >
                      <span aria-hidden="true" className="text-2xl text-maroon">
                        {done ? "✓" : uploading ? "…" : <LineIcon name="upload" className="h-[1em] w-[1em]" />}
                      </span>
                      <span className="max-w-full truncate text-sm font-medium text-ink">
                        {state.fileName || t("Click to upload", "अपलोड करने के लिए क्लिक करें")}
                      </span>
                      <span className="text-xs text-ink-soft/70">
                        {uploading
                          ? t("Uploading…", "अपलोड हो रहा है…")
                          : done
                            ? t("Uploaded ✓", "अपलोड हो गया ✓")
                            : failed
                              ? state.error
                              : doc.hint}
                      </span>
                      <input
                        id={`doc-${doc.key}`}
                        type="file"
                        accept="application/pdf,image/jpeg,image/png"
                        className="sr-only"
                        disabled={uploading}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void uploadDoc(doc.key, file);
                        }}
                      />
                    </label>
                  </div>
                );
              })}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="gstNumber" className={labelClass}>
                  {t("GST Number", "जीएसटी नंबर")} *
                </label>
                <input
                  id="gstNumber"
                  type="text"
                  required
                  autoCapitalize="characters"
                  value={gstNumber}
                  onChange={(e) => setGstNumber(e.target.value)}
                  placeholder="22AAAAA0000A1Z5"
                  className={inputClass}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="fssaiNumber" className={labelClass}>
                  {t("FSSAI Number", "एफएसएसएआई नंबर")}
                </label>
                <input
                  id="fssaiNumber"
                  type="text"
                  value={fssaiNumber}
                  onChange={(e) => setFssaiNumber(e.target.value)}
                  placeholder={t("14-digit licence number", "14-अंकों का लाइसेंस नंबर")}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="flex flex-col gap-2 rounded-card bg-cream/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
              <p className="text-sm text-ink-soft">
                {t(
                  "Your documents are reviewed by the Bhojpatra admin for verification.",
                  "वेरिफिकेशन के लिए आपके दस्तावेज़ों की समीक्षा भोजपत्र एडमिन द्वारा की जाती है।",
                )}
              </p>
              <Badge tone="soft" className="shrink-0">
                {t("Verification Status: Pending", "वेरिफिकेशन स्थिति: पेंडिंग")}
              </Badge>
            </div>
            <p className="text-xs text-ink-soft/70">
              {t(
                "Flow: Pending → Verified → Rejected (you'll be notified on WhatsApp at each step).",
                "प्रक्रिया: पेंडिंग → वेरिफाइड → अस्वीकृत (हर चरण पर आपको व्हाट्सएप पर सूचित किया जाएगा)।",
              )}
            </p>
          </div>
        )}

        {/* ── STEP 3 ── */}
        {step === 2 && (
          <div className="flex flex-col gap-5">
            <h2 className="font-display text-xl text-ink">
              {t("Menu & Pricing", "मेन्यू और मूल्य")}
            </h2>

            {/* Catering categories — the same offering types customers browse
                on the frontend, declared here so the marketplace can match
                this vendor to what a guest is booking. */}
            <div className="flex flex-col gap-2">
              <span className={labelClass}>
                {t("Catering Categories", "कैटरिंग श्रेणियां")}
              </span>
              <p className="text-xs text-ink-soft/80">
                {t(
                  "Pick everything you offer — customers browse and book by these categories.",
                  "जो भी आप देते हैं उसे चुनें — ग्राहक इन्हीं श्रेणियों से ब्राउज़ और बुक करते हैं।",
                )}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {cateringCategories.map((c) => {
                  const on = cateringCats.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(c.id, cateringCats, setCateringCats)}
                      className={
                        "flex items-start gap-3 rounded-control border px-3.5 py-3 text-left transition-colors " +
                        (on
                          ? "border-maroon bg-maroon/5"
                          : "border-cream-3 bg-cream/40 hover:border-maroon")
                      }
                    >
                      <span aria-hidden="true" className="text-xl text-maroon">
                        <LineIcon name={c.icon} className="h-[1em] w-[1em]" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-ink">
                          {t(c.name, c.nameHi)}
                        </span>
                        <span className="mt-0.5 block text-xs text-ink-soft">
                          {t(c.blurb, c.blurbHi)}
                        </span>
                      </span>
                      <span
                        aria-hidden="true"
                        className={
                          "ml-auto shrink-0 text-base " +
                          (on ? "text-maroon" : "text-cream-3")
                        }
                      >
                        ✓
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-4">
              {packages.map((pkg, i) => (
                <div
                  key={i}
                  className="rounded-card border border-cream-3 bg-cream/30 p-4"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-ink">
                      {t("Package", "पैकेज")} {i + 1}
                    </p>
                    <button
                      type="button"
                      onClick={() => removePackage(i)}
                      aria-label={t(
                        `Remove package ${i + 1}`,
                        `पैकेज ${i + 1} हटाएं`,
                      )}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-maroon/10 hover:text-maroon"
                    >
                      ×
                    </button>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <label className={labelClass}>
                        {t("Package Name", "पैकेज का नाम")}
                      </label>
                      <input
                        type="text"
                        value={pkg.name}
                        onChange={(e) =>
                          updatePackage(i, "name", e.target.value)
                        }
                        placeholder={t("e.g. Gold Non-Veg Package", "उदा. गोल्ड नॉन-वेज पैकेज")}
                        className={inputClass}
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className={labelClass}>
                        {t("Per-Plate Price (₹)", "प्रति-प्लेट मूल्य (₹)")}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={pkg.price}
                        onChange={(e) =>
                          updatePackage(i, "price", e.target.value)
                        }
                        placeholder="799"
                        className={inputClass}
                      />
                    </div>
                    <div className="flex flex-col gap-1.5 sm:col-span-2">
                      <label className={labelClass}>
                        {t("Dishes (comma separated)", "व्यंजन (अल्पविराम से अलग)")}
                      </label>
                      <input
                        type="text"
                        value={pkg.dishes}
                        onChange={(e) =>
                          updatePackage(i, "dishes", e.target.value)
                        }
                        placeholder="Paneer Tikka, Dal Makhani, Biryani, Gulab Jamun"
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>
              ))}

              <Button
                type="button"
                variant="secondary"
                onClick={addPackage}
                className="self-start"
              >
                {t("+ Add Package", "+ पैकेज जोड़ें")}
              </Button>
            </div>

            <div className="flex flex-col gap-2">
              <span className={labelClass}>
                {t("Capacity", "क्षमता")}
              </span>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="minGuests" className={labelClass}>
                    {t("Min Guests", "न्यूनतम मेहमान")}
                  </label>
                  <input
                    id="minGuests"
                    type="number"
                    min={0}
                    value={minGuests}
                    onChange={(e) => setMinGuests(e.target.value)}
                    placeholder="50"
                    className={inputClass}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="maxGuests" className={labelClass}>
                    {t("Max Guests / Event", "अधिकतम मेहमान / इवेंट")}
                  </label>
                  <input
                    id="maxGuests"
                    type="number"
                    min={0}
                    value={maxGuests}
                    onChange={(e) => setMaxGuests(e.target.value)}
                    placeholder="2000"
                    className={inputClass}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="maxEventsPerDay" className={labelClass}>
                    {t("Max Events / Day", "अधिकतम इवेंट / दिन")}
                  </label>
                  <input
                    id="maxEventsPerDay"
                    type="number"
                    min={0}
                    value={maxEventsPerDay}
                    onChange={(e) => setMaxEventsPerDay(e.target.value)}
                    placeholder="3"
                    className={inputClass}
                  />
                </div>
              </div>
              <p className="text-xs text-ink-soft/70">
                {t(
                  "How many guests you can serve at one event, and how many events you can cater in a single day.",
                  "आप एक इवेंट में कितने मेहमानों को सेवा दे सकते हैं, और एक ही दिन में कितने इवेंट संभाल सकते हैं।",
                )}
              </p>
            </div>

            {/* Baina Box menu — appears when the baina-box category is picked;
                photo-led boxes exactly as customers will see them. */}
            {cateringCats.includes("baina-box") && (
              <div className="flex flex-col gap-2 rounded-card border border-cream-3 bg-cream/30 p-4">
                <span className={labelClass}>
                  {t("Your Baina Boxes", "आपके बैना बॉक्स")}
                </span>
                <p className="text-xs text-ink-soft/80">
                  {t(
                    "Add each box with a photo, contents and ½ kg / 1 kg / custom size prices — shown to customers browsing Baina Boxes.",
                    "हर बॉक्स को फ़ोटो, सामग्री और ½ किलो / 1 किलो / कस्टम साइज़ मूल्य के साथ जोड़ें — बैना बॉक्स ब्राउज़ करने वाले ग्राहकों को दिखेगा।",
                  )}
                </p>
                {bainaBoxes.map((b, i) => (
                  <div
                    key={i}
                    className="rounded-card border border-cream-3 bg-white p-4"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-ink">
                        {t("Box", "बॉक्स")} {i + 1}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeBainaBox(i)}
                        aria-label={t(
                          `Remove box ${i + 1}`,
                          `बॉक्स ${i + 1} हटाएं`,
                        )}
                        className="flex h-7 w-7 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-maroon/10 hover:text-maroon"
                      >
                        ×
                      </button>
                    </div>
                    <div className="mt-3 flex gap-3">
                      <label
                        className="relative flex h-[6.5rem] w-[6.5rem] shrink-0 cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-control border border-dashed border-cream-3 bg-cream/40 text-center transition-colors hover:border-maroon"
                        aria-label={t(
                          `Box ${i + 1} photo`,
                          `बॉक्स ${i + 1} फ़ोटो`,
                        )}
                      >
                        {b.photo ? (
                          <Image
                            src={b.photo}
                            alt=""
                            fill
                            sizes="104px"
                            className="object-cover"
                          />
                        ) : (
                          <>
                            <span
                              aria-hidden="true"
                              className="text-xl text-maroon"
                            >
                              <LineIcon name="upload" className="h-[1em] w-[1em]" />
                            </span>
                            <span className="px-1 text-[11px] leading-tight text-ink-soft">
                              {t("Add photo", "फ़ोटो जोड़ें")}
                            </span>
                          </>
                        )}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void uploadBoxPhoto(i, file);
                            e.target.value = "";
                          }}
                        />
                      </label>
                      <div className="grid flex-1 gap-3 sm:grid-cols-2">
                        <input
                          type="text"
                          value={b.name}
                          onChange={(e) =>
                            updateBainaBox(i, { name: e.target.value })
                          }
                          placeholder={t(
                            "e.g. Royal Baina Box",
                            "उदा. रॉयल बैना बॉक्स",
                          )}
                          aria-label={t("Box name", "बॉक्स का नाम")}
                          className={inputClass + " sm:col-span-2"}
                        />
                        <input
                          type="number"
                          min={0}
                          value={b.price}
                          onChange={(e) =>
                            updateBainaBox(i, { price: e.target.value })
                          }
                          placeholder={t(
                            "½ kg box price (₹)",
                            "½ किलो बॉक्स मूल्य (₹)",
                          )}
                          aria-label={t("½ kg box price", "½ किलो बॉक्स मूल्य")}
                          className={inputClass}
                        />
                        <input
                          type="number"
                          min={0}
                          value={b.price1kg}
                          onChange={(e) =>
                            updateBainaBox(i, { price1kg: e.target.value })
                          }
                          placeholder={t(
                            "1 kg box price (₹, optional)",
                            "1 किलो बॉक्स मूल्य (₹, वैकल्पिक)",
                          )}
                          aria-label={t("1 kg box price", "1 किलो बॉक्स मूल्य")}
                          className={inputClass}
                        />
                        {/* Extra vendor-defined sizes (250 g, 2 kg, …), each
                            with its own price. */}
                        {b.customSizes.map((s, si) => (
                          <div
                            key={si}
                            className="flex items-center gap-3 sm:col-span-2"
                          >
                            <input
                              type="text"
                              value={s.label}
                              onChange={(e) =>
                                updateBoxSize(i, si, { label: e.target.value })
                              }
                              placeholder={t(
                                "Size — e.g. 250 g, 2 kg",
                                "साइज़ — उदा. 250 ग्राम, 2 किलो",
                              )}
                              aria-label={t("Custom size", "कस्टम साइज़")}
                              className={inputClass + " flex-1"}
                            />
                            <input
                              type="number"
                              min={0}
                              value={s.price}
                              onChange={(e) =>
                                updateBoxSize(i, si, { price: e.target.value })
                              }
                              placeholder={t("Price (₹)", "मूल्य (₹)")}
                              aria-label={t(
                                "Custom size price",
                                "कस्टम साइज़ मूल्य",
                              )}
                              className={inputClass + " w-32 flex-none sm:w-40"}
                            />
                            <button
                              type="button"
                              onClick={() => removeBoxSize(i, si)}
                              aria-label={t(
                                "Remove custom size",
                                "कस्टम साइज़ हटाएं",
                              )}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-maroon/10 hover:text-maroon"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                        {b.customSizes.length < MAX_BOX_CUSTOM_SIZES && (
                          <button
                            type="button"
                            onClick={() => addBoxSize(i)}
                            className="justify-self-start text-left text-xs font-semibold text-maroon hover:underline sm:col-span-2"
                          >
                            +{" "}
                            {t(
                              "Add custom size (250 g, 2 kg…)",
                              "कस्टम साइज़ जोड़ें (250 ग्राम, 2 किलो…)",
                            )}
                          </button>
                        )}
                        <input
                          type="text"
                          value={b.contents}
                          onChange={(e) =>
                            updateBainaBox(i, { contents: e.target.value })
                          }
                          placeholder={t(
                            "Contents — e.g. Kaju Katli, Motichoor Ladoo, Dry Fruits",
                            "सामग्री — उदा. काजू कतली, मोतीचूर लड्डू, ड्राई फ्रूट्स",
                          )}
                          aria-label={t("Box contents", "बॉक्स सामग्री")}
                          className={inputClass + " sm:col-span-2"}
                        />
                      </div>
                    </div>
                  </div>
                ))}
                {boxPhotoError && (
                  <p role="alert" className="text-xs font-semibold text-maroon">
                    {boxPhotoError}
                  </p>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  onClick={addBainaBox}
                  disabled={bainaBoxes.length >= 12}
                  className="self-start"
                >
                  + {t("Add Box", "बॉक्स जोड़ें")}
                </Button>
              </div>
            )}

            {/* Essential Service offer — appears when the essential category
                is picked; rate + what's included. */}
            {cateringCats.includes("essential") && (
              <div className="flex flex-col gap-2 rounded-card border border-cream-3 bg-cream/30 p-4">
                <span className={labelClass}>
                  {t("Your Essential Service", "आपकी एसेंशियल सर्विस")}
                </span>
                <p className="text-xs text-ink-soft/80">
                  {t(
                    "Serving crew, buffet setup & essentials at your own per-guest rate.",
                    "आपकी अपनी प्रति-मेहमान दर पर सर्विस स्टाफ, बुफे सेटअप और ज़रूरी सामान।",
                  )}
                </p>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-ink-soft">₹</span>
                  <input
                    type="number"
                    min={0}
                    value={essentialRate}
                    onChange={(e) => setEssentialRate(e.target.value)}
                    placeholder="40"
                    aria-label={t("Per-guest rate", "प्रति-मेहमान दर")}
                    className={inputClass + " w-24"}
                  />
                  <span className="text-sm text-ink-soft">
                    / {t("guest", "मेहमान")}
                  </span>
                </div>
                <span className={labelClass}>
                  {t("What you include", "आप क्या शामिल करते हैं")}
                </span>
                <div className="flex flex-wrap gap-2">
                  {Array.from(
                    new Set([...ESSENTIAL_SUGGESTIONS, ...essentialIncludes]),
                  ).map((item) => (
                    <Chip
                      key={item}
                      label={item}
                      active={essentialIncludes.includes(item)}
                      onClick={() =>
                        toggle(item, essentialIncludes, setEssentialIncludes)
                      }
                    />
                  ))}
                </div>
                <CustomAdder
                  placeholder={t("Add your own item…", "अपना आइटम जोड़ें…")}
                  onAdd={(value) =>
                    setEssentialIncludes((prev) =>
                      prev.some(
                        (x) => x.toLowerCase() === value.toLowerCase(),
                      )
                        ? prev
                        : [...prev, value],
                    )
                  }
                />
              </div>
            )}
          </div>
        )}

        {/* ── STEP 4 ── */}
        {step === 3 && (
          <div className="flex flex-col gap-5">
            <h2 className="font-display text-xl text-ink">
              {t("Photos & Coverage", "फ़ोटो और सेवा क्षेत्र")}
            </h2>

            <div className="flex flex-col gap-2">
              <span className={labelClass}>{t("Photo Gallery", "फ़ोटो गैलरी")}</span>
              <label
                htmlFor="gallery"
                className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-control border border-dashed border-cream-3 bg-cream/40 px-4 py-8 text-center transition-colors hover:border-maroon hover:bg-cream/60"
              >
                <span aria-hidden="true" className="text-2xl text-maroon">
                  <LineIcon name="image" className="h-[1em] w-[1em]" />
                </span>
                <span className="text-sm font-medium text-ink">
                  {galleryNames.length > 0
                    ? t(
                        `${galleryNames.length} photo${galleryNames.length === 1 ? "" : "s"} selected`,
                        `${galleryNames.length} फ़ोटो चुनी गईं`,
                      )
                    : t(
                        "Click to upload food & event photos",
                        "खाने और इवेंट की फ़ोटो अपलोड करने के लिए क्लिक करें",
                      )}
                </span>
                <span className="text-xs text-ink-soft/70">
                  {t("Multiple images, JPG or PNG", "कई छवियां, जेपीजी या पीएनजी")}
                </span>
                <input
                  id="gallery"
                  type="file"
                  multiple
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) =>
                    setGalleryNames(
                      e.target.files
                        ? Array.from(e.target.files).map((f) => f.name)
                        : [],
                    )
                  }
                />
              </label>
              {galleryNames.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-2">
                  {galleryNames.map((name, i) => (
                    <span
                      key={`${name}-${i}`}
                      className="inline-flex max-w-full items-center gap-2 truncate rounded-lg bg-cream-2 px-3 py-1.5 text-xs text-ink sm:max-w-[14rem]"
                    >
                      <span
                        aria-hidden="true"
                        className="h-6 w-6 shrink-0 rounded bg-cream-3"
                      />
                      <span className="truncate">{name}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <span className={labelClass}>
                {t("Serviceable Cities", "सेवा योग्य शहर")}
              </span>
              <div className="-mx-4 flex flex-nowrap items-center gap-2 overflow-x-auto px-4 no-scrollbar sm:-mx-6 sm:px-6 md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
                {cities.map((c) => (
                  <Chip
                    key={c.id}
                    label={c.name}
                    active={serviceCities.includes(c.id)}
                    onClick={() =>
                      toggle(c.id, serviceCities, setServiceCities)
                    }
                  />
                ))}
                {customServiceCities.map((name) => (
                  <Chip
                    key={name}
                    label={name}
                    active
                    onClick={() =>
                      toggle(name, serviceCities, setServiceCities)
                    }
                  />
                ))}
              </div>
              <CustomAdder
                placeholder={t(
                  "Add another city…",
                  "एक और शहर जोड़ें…",
                )}
                onAdd={addCustomCity}
              />
            </div>

            <div className="flex flex-col gap-2">
              <span className={labelClass}>
                {t("Available Add-On Counters", "उपलब्ध ऐड-ऑन काउंटर")}
              </span>
              <div className="-mx-4 flex flex-nowrap items-center gap-2 overflow-x-auto px-4 no-scrollbar sm:-mx-6 sm:px-6 md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
                {registrationCounters.map((c) => (
                  <Chip
                    key={c}
                    label={c}
                    active={counters.includes(c)}
                    onClick={() => toggle(c, counters, setCounters)}
                  />
                ))}
                {customCounters.map((c) => (
                  <Chip
                    key={c}
                    label={c}
                    active
                    onClick={() => toggle(c, counters, setCounters)}
                  />
                ))}
              </div>
              <CustomAdder
                placeholder={t(
                  "Add another counter…",
                  "एक और काउंटर जोड़ें…",
                )}
                onAdd={addCustomCounter}
              />
            </div>
          </div>
        )}

        {/* ── STEP 5 ── */}
        {step === 4 && (
          <div className="flex flex-col gap-5">
            <h2 className="font-display text-xl text-ink">
              {t("Review & Submit", "समीक्षा करें और सबमिट करें")}
            </h2>

            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <ReviewItem
                label={t("Business Name", "बिज़नेस का नाम")}
                value={businessName || "—"}
              />
              <ReviewItem
                label={t("City / State", "शहर / राज्य")}
                value={`${FIXED_PRIMARY_KITCHEN_CITY} · ${state || "—"}`}
              />
              <ReviewItem
                label={t("Cuisine Specialities", "व्यंजन विशेषज्ञता")}
                value={cuisines.length ? cuisines.join(", ") : "—"}
              />
              <ReviewItem
                label={t("Catering Categories", "कैटरिंग श्रेणियां")}
                value={
                  cateringCats.length
                    ? cateringCategories
                        .filter((c) => cateringCats.includes(c.id))
                        .map((c) => t(c.name, c.nameHi))
                        .join(", ")
                    : "—"
                }
              />
              {cateringCats.includes("baina-box") && (
                <ReviewItem
                  label={t("Baina Boxes", "बैना बॉक्स")}
                  value={
                    bainaBoxes.filter((b) => b.name.trim()).length
                      ? bainaBoxes
                          .filter((b) => b.name.trim())
                          .map((b) => `${b.name.trim()} (₹${b.price})`)
                          .join(", ")
                      : "—"
                  }
                />
              )}
              {cateringCats.includes("essential") && (
                <ReviewItem
                  label={t("Essential Service", "एसेंशियल सर्विस")}
                  value={
                    essentialRate.trim() || essentialIncludes.length
                      ? t(
                          `₹${essentialRate.trim() || "0"}/guest · ${essentialIncludes.length} items`,
                          `₹${essentialRate.trim() || "0"}/मेहमान · ${essentialIncludes.length} आइटम`,
                        )
                      : "—"
                  }
                />
              )}
              <ReviewItem
                label={t("Menu Packages", "मेन्यू पैकेज")}
                value={t(
                  `${packages.length} package${packages.length === 1 ? "" : "s"}`,
                  `${packages.length} पैकेज`,
                )}
              />
              <ReviewItem
                label={t("Capacity", "क्षमता")}
                value={
                  minGuests || maxGuests || maxEventsPerDay
                    ? t(
                        `${minGuests || "—"}–${maxGuests || "—"} guests · ${maxEventsPerDay || "—"} events/day`,
                        `${minGuests || "—"}–${maxGuests || "—"} मेहमान · ${maxEventsPerDay || "—"} इवेंट/दिन`,
                      )
                    : "—"
                }
              />
              <ReviewItem
                label={t("Serviceable Cities", "सेवा योग्य शहर")}
                value={
                  serviceCities.length
                    ? serviceCities.map(cityName).join(", ")
                    : "—"
                }
              />
              <ReviewItem
                label={t("Add-On Counters", "ऐड-ऑन काउंटर")}
                value={counters.length ? counters.join(", ") : "—"}
              />
              <ReviewItem
                label={t("Google Reviews", "गूगल रिव्यू")}
                value={
                  googleRating.trim()
                    ? t(
                        `${googleRating}★ · ${googleReviews.trim() || "0"} reviews`,
                        `${googleRating}★ · ${googleReviews.trim() || "0"} रिव्यू`,
                      )
                    : "—"
                }
              />
            </dl>

            <div className="rounded-card bg-cream/40 px-4 py-3">
              <p className="text-sm text-ink-soft">
                {t("By submitting, your application enters the admin review queue. Verification status starts as", "सबमिट करने पर, आपका आवेदन एडमिन समीक्षा कतार में आ जाता है। वेरिफिकेशन स्थिति शुरू होती है")}{" "}
                <span className="font-semibold text-ink">
                  {t("Pending", "पेंडिंग")}
                </span>
                .
              </p>
            </div>
          </div>
        )}

        {/* error */}
        {error && (
          <p className="mt-5 rounded-control bg-maroon/10 px-4 py-2.5 text-sm font-medium text-maroon">
            {error}
          </p>
        )}

        {/* nav */}
        <div className="mt-8 flex flex-col gap-2 border-t border-cream-3 pt-6 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <Button
            type="button"
            variant="secondary"
            size="lg"
            fullWidth
            onClick={back}
            disabled={step === 0}
            className="sm:w-auto"
          >
            {t("Back", "पीछे")}
          </Button>

          {step < STEPS.length - 1 ? (
            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              onClick={next}
              className="sm:w-auto"
            >
              {t("Next", "आगे")}
            </Button>
          ) : (
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={submitting}
              className="sm:w-auto"
            >
              {submitting
                ? t("Submitting…", "सबमिट हो रहा है…")
                : t("Submit Application", "आवेदन सबमिट करें")}
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}

function ReviewItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
        {label}
      </dt>
      <dd className="mt-1 text-sm text-ink">{value}</dd>
    </div>
  );
}
