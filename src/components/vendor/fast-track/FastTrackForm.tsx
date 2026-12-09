"use client";

import { useEffect, useMemo, useState } from "react";
import { getImageProps } from "next/image";
import { useLang } from "@/lib/i18n";
import { formatSetupCall } from "@/lib/vendorSetupCall";
import FastTrackFields, { type QuickEnrollData, type SetupCallChoice } from "./FastTrackFields";
import { ChoiceChip, ContentCard, FieldError, FieldHint, FormLabel, ShellSlots, StepHeading } from "../onboarding/ui";
import {
  FAST_TRACK_FILE_KINDS,
  FAST_TRACK_FILE_KIND_LABELS,
  FAST_TRACK_IMAGE_TYPES,
  FAST_TRACK_MAX_BYTES,
  FAST_TRACK_MAX_FILES,
  type FastTrackFileKind,
} from "@/lib/vendorFastTrackFileTypes";

// Banner art direction: desktop wide photo, phone crop — each resized by next/image.
const BANNER_DESKTOP = getImageProps({
  src: "/hero-slides/catering-copper.jpg",
  alt: "",
  width: 2487,
  height: 913,
  sizes: "(min-width: 1024px) 960px, 100vw",
}).props;
const BANNER_PHONE = getImageProps({
  src: "/hero-slides/m-chef-buffet.jpg",
  alt: "",
  width: 1156,
  height: 2408,
  sizes: "100vw",
  fetchPriority: "high",
  loading: "eager",
}).props;

const ACCEPT = "application/pdf,image/jpeg,image/png,image/webp";
const KIND_HI: Record<FastTrackFileKind, string> = {
  logo: "लोगो",
  cover: "कवर फ़ोटो",
  menu: "मेन्यू",
  venue: "वेन्यू",
  "gift-box": "गिफ़्ट बॉक्स",
  other: "अन्य",
};
type BrandKind = "logo" | "cover";

/** A first guess at what a file is, from its name. */
function guessKind(name: string): FastTrackFileKind {
  const n = name.toLowerCase();
  if (/menu|rate|price/.test(n)) return "menu";
  if (/venue|hall|lawn|banquet/.test(n)) return "venue";
  if (/gift|baina|box|hamper|sweet/.test(n)) return "gift-box";
  return "other";
}
import "../onboarding/onboarding.css";
import "./fast-track.css";

/**
 * /vendor/fast-track — the public, no-login vendor form. The same one-screen
 * Join form as Quick enroll, posted to /api/vendor/fast-track, which files a
 * Pending application in Admin → Vendor Approvals. No account is created.
 */
export default function FastTrackForm() {
  const { t } = useLang();
  const [footerSlot, setFooterSlot] = useState<HTMLElement | null>(null);
  const [data, setData] = useState<QuickEnrollData>({
    ownerName: "",
    phone: "",
    businessName: "",
    serviceCategories: [],
    contactEmail: "",
  });
  const [call, setCall] = useState<SetupCallChoice | null | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ id: string; call?: SetupCallChoice; files: number } | null>(null);
  const [files, setFiles] = useState<{ file: File; kind: FastTrackFileKind }[]>([]);
  const [fileError, setFileError] = useState("");
  /** Hidden spam trap (bots fill every field). */
  const [honeypot, setHoneypot] = useState("");
  const [brand, setBrand] = useState<Partial<Record<BrandKind, File>>>({});
  const [brandError, setBrandError] = useState("");
  /** Local previews of the picked logo / cover (revoked when replaced). */
  const previews = useMemo(
    () => ({
      logo: brand.logo ? URL.createObjectURL(brand.logo) : "",
      cover: brand.cover ? URL.createObjectURL(brand.cover) : "",
    }),
    [brand],
  );
  useEffect(
    () => () => {
      if (previews.logo) URL.revokeObjectURL(previews.logo);
      if (previews.cover) URL.revokeObjectURL(previews.cover);
    },
    [previews],
  );

  const pickBrand = (kind: BrandKind, f: File | undefined) => {
    if (!f) return;
    if (!FAST_TRACK_IMAGE_TYPES.includes(f.type)) {
      setBrandError(t("Use a JPG, PNG or WebP photo.", "JPG, PNG या WebP फ़ोटो डालें।"));
      return;
    }
    if (f.size > FAST_TRACK_MAX_BYTES) {
      setBrandError(t(`${f.name} is over 5 MB.`, `${f.name} 5 MB से बड़ी है।`));
      return;
    }
    setBrandError("");
    setBrand((prev) => ({ ...prev, [kind]: f }));
  };

  const brandCard = (
    <ContentCard id="field-brand">
      <FormLabel>{t("Your logo and a cover photo (optional)", "आपका लोगो और एक कवर फ़ोटो (वैकल्पिक)")}</FormLabel>
      <FieldHint className="qe-hint">
        {t(
          "The cover photo is the first thing customers see: your best dish, spread or venue. JPG, PNG or WebP, 5 MB each.",
          "कवर फ़ोटो ग्राहक सबसे पहले देखते हैं: आपकी सबसे अच्छी डिश, स्प्रेड या वेन्यू। JPG, PNG या WebP, 5 MB तक।",
        )}
      </FieldHint>
      <div className="form-grid-2" style={{ marginTop: 12 }}>
        {(["logo", "cover"] as BrandKind[]).map((kind) => (
          <div key={kind} className="form-group">
            <FormLabel>{t(FAST_TRACK_FILE_KIND_LABELS[kind], KIND_HI[kind])}</FormLabel>
            <div className="flex items-center gap-3">
              <div
                className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-maroon bg-white ${
                  kind === "logo" ? "h-20 w-20" : "h-20 w-32"
                }`}
              >
                {previews[kind] ? (
                  // eslint-disable-next-line @next/next/no-img-element -- local blob preview
                  <img
                    src={previews[kind]}
                    alt={t(`Your ${kind}`, KIND_HI[kind])}
                    className={`h-full w-full ${kind === "logo" ? "object-contain" : "object-cover"}`}
                  />
                ) : (
                  <span className="text-xs text-ink-soft">{t("No photo", "फ़ोटो नहीं")}</span>
                )}
              </div>
              <div className="flex flex-col items-start gap-1">
                <label className="inline-flex cursor-pointer items-center rounded-full border border-maroon px-4 py-2 text-sm font-semibold text-maroon">
                  {brand[kind] ? t("Change", "बदलें") : t("Upload", "अपलोड करें")}
                  <input
                    type="file"
                    accept={FAST_TRACK_IMAGE_TYPES.join(",")}
                    className="sr-only"
                    data-testid={`fast-track-${kind}-input`}
                    onChange={(e) => {
                      pickBrand(kind, e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
                {brand[kind] && (
                  <button
                    type="button"
                    className="text-xs font-semibold text-maroon underline"
                    onClick={() => setBrand((prev) => ({ ...prev, [kind]: undefined }))}
                  >
                    {t("Remove", "हटाएँ")}
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      <FieldError>{brandError}</FieldError>
    </ContentCard>
  );

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const next = [...files];
    const problems: string[] = [];
    for (const f of Array.from(list)) {
      if (next.length >= FAST_TRACK_MAX_FILES) {
        problems.push(t(`Only ${FAST_TRACK_MAX_FILES} files allowed.`, `सिर्फ़ ${FAST_TRACK_MAX_FILES} फ़ाइलें।`));
        break;
      }
      if (!ACCEPT.split(",").includes(f.type)) {
        problems.push(t(`${f.name}: use PDF, JPG, PNG or WebP.`, `${f.name}: PDF, JPG, PNG या WebP डालें।`));
        continue;
      }
      if (f.size > FAST_TRACK_MAX_BYTES) {
        problems.push(t(`${f.name} is over 5 MB.`, `${f.name} 5 MB से बड़ी है।`));
        continue;
      }
      next.push({ file: f, kind: guessKind(f.name) });
    }
    setFiles(next);
    setFileError(problems.join(" "));
  };

  const uploader = (
    <ContentCard id="field-files">
      <FormLabel>{t("Upload your menu, venue or gift box details (optional)", "अपना मेन्यू, वेन्यू या गिफ़्ट बॉक्स की जानकारी डालें (वैकल्पिक)")}</FormLabel>
      <FieldHint className="qe-hint">
        {t(
          `Rate cards, menus, venue photos, gift box catalogues. Up to ${FAST_TRACK_MAX_FILES} files, PDF or photos, 5 MB each. Our team uses these to set up your storefront.`,
          `रेट कार्ड, मेन्यू, वेन्यू की फ़ोटो, गिफ़्ट बॉक्स कैटलॉग। ${FAST_TRACK_MAX_FILES} फ़ाइलें तक, PDF या फ़ोटो, हर एक 5 MB तक।`,
        )}
      </FieldHint>
      {files.length > 0 && (
        <ul className="mt-3 space-y-2" data-testid="fast-track-files">
          {files.map((f, i) => (
            <li key={`${f.file.name}-${i}`} className="rounded-xl border border-cream p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-semibold text-ink">{f.file.name}</span>
                <button
                  type="button"
                  className="shrink-0 text-sm font-semibold text-maroon underline"
                  onClick={() => setFiles(files.filter((_, j) => j !== i))}
                  aria-label={t(`Remove ${f.file.name}`, `${f.file.name} हटाएँ`)}
                >
                  {t("Remove", "हटाएँ")}
                </button>
              </div>
              <div className="also-supply-chips mt-2" role="group" aria-label={t("What is this file?", "यह फ़ाइल किसकी है?")}>
                {FAST_TRACK_FILE_KINDS.map((k) => (
                  <ChoiceChip
                    key={k}
                    active={f.kind === k}
                    onClick={() => setFiles(files.map((x, j) => (j === i ? { ...x, kind: k } : x)))}
                  >
                    {t(FAST_TRACK_FILE_KIND_LABELS[k], KIND_HI[k])}
                  </ChoiceChip>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
      {files.length < FAST_TRACK_MAX_FILES && (
        <label className="mt-3 inline-flex cursor-pointer items-center rounded-full border border-maroon px-4 py-2 text-sm font-semibold text-maroon">
          {t(`+ Add files (${files.length}/${FAST_TRACK_MAX_FILES})`, `+ फ़ाइलें जोड़ें (${files.length}/${FAST_TRACK_MAX_FILES})`)}
          <input
            type="file"
            multiple
            accept={ACCEPT}
            className="sr-only"
            data-testid="fast-track-file-input"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
      )}
      <FieldError>{fileError}</FieldError>
    </ContentCard>
  );

  const submit = async () => {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const form = new FormData();
      for (const kind of ["logo", "cover"] as BrandKind[]) {
        const f = brand[kind];
        if (f) {
          form.append("file", f, f.name);
          form.append("fileKind", kind);
        }
      }
      for (const f of files) {
        form.append("file", f.file, f.file.name);
        form.append("fileKind", f.kind);
      }
      form.append("data", JSON.stringify({
          ownerName: data.ownerName,
          businessName: data.businessName,
          phone: data.phone,
          email: data.contactEmail,
          serviceCategories: data.serviceCategories,
          dietaryOffering: data.dietaryOffering,
          setupCall: call ?? null,
          locality: data.locality,
          startingPrice: data.startingPrice,
          maxGuests: data.maxGuests,
          fssaiNumber: data.fssaiNumber,
          socialLink: data.socialLink,
          heardFrom: data.heardFrom,
          otherOfferings: data.otherOfferings ?? [],
          notes: data.notes ?? "",
          website: honeypot,
          consent: data.consent === true,
        }));
      const res = await fetch("/api/vendor/fast-track", { method: "POST", body: form });
      const json = (await res.json().catch(() => null)) as { id?: string; error?: string } | null;
      if (!res.ok || !json?.id) {
        setError(json?.error ?? t("Something went wrong. Please try again.", "कुछ गड़बड़ हुई। फिर से कोशिश करें।"));
        return;
      }
      setDone({ id: json.id, files: files.length + (brand.logo ? 1 : 0) + (brand.cover ? 1 : 0), ...(call ? { call } : {}) });
      window.scrollTo({ top: 0 });
    } catch {
      setError(t("No connection. Check your internet and try again.", "इंटरनेट नहीं है। जाँच कर फिर से कोशिश करें।"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ShellSlots.Provider value={{ footer: footerSlot, subnav: null, savingLabel: t("Sending…", "भेज रहे हैं…") }}>
      <div className="vob vob-shell">
        <div className="wizard-body">
        <article className="step-container active">
        {done ? (
          <div className="animate-in fade-in duration-200" data-testid="fast-track-done">
            <StepHeading
              eyebrow={t("Received", "मिल गया")}
              heading={t("Thank you! You're on the list.", "धन्यवाद! आप जुड़ गए।")}
              subtext={t(
                `Our team will WhatsApp you on +91 ${data.phone} within 24 hours to set up your storefront.`,
                `हमारी टीम 24 घंटे में +91 ${data.phone} पर व्हाट्सएप करेगी और आपका स्टोरफ़्रंट सेट करेगी।`,
              )}
            />
            <ContentCard>
              <p className="text-sm text-ink">
                {t("Reference", "संदर्भ")}: <strong>{done.id}</strong>
              </p>
              {done.files > 0 && (
                <p className="mt-2 text-sm text-ink">
                  {t(`Files received: ${done.files}`, `मिली फ़ाइलें: ${done.files}`)}
                </p>
              )}
              {done.call && (
                <p className="mt-2 text-sm text-ink">
                  {t("Your setup call", "आपकी सेटअप कॉल")}: <strong>{formatSetupCall(done.call)}</strong>
                </p>
              )}
              <p className="mt-4 text-sm text-ink-soft">
                {t(
                  "Want to add your menu and prices yourself now? Create your vendor login",
                  "अभी खुद मेन्यू और दाम जोड़ना चाहते हैं? अपना वेंडर लॉगिन बनाएँ",
                )}
                {data.contactEmail ? t(" with the same email", " उसी ईमेल से") : ""}:{" "}
                <a href="/vendor/register" className="font-semibold text-maroon underline">
                  {t("Set up myself →", "खुद सेट करें →")}
                </a>
              </p>
            </ContentCard>
          </div>
        ) : (
          <>
          <div
            className="relative mb-6 overflow-hidden rounded-2xl bg-white sm:bg-transparent"
            data-testid="fast-track-banner"
          >
            {/* One <picture>: the phone downloads only its own crop, resized by
                next/image, instead of both full-size JPGs (~660 KB). */}
            <picture>
              <source media="(min-width: 640px)" srcSet={BANNER_DESKTOP.srcSet} sizes={BANNER_DESKTOP.sizes} />
              <img {...BANNER_PHONE} alt="" className="h-36 w-full object-cover sm:h-56 sm:object-right" />
            </picture>
            <div className="p-4 sm:absolute sm:inset-0 sm:flex sm:max-w-[48%] sm:flex-col sm:justify-center sm:p-10">
              <p className="font-display text-2xl text-maroon sm:text-4xl">{t("Grow with Bhojpatra", "भोजपत्र के साथ आगे बढ़ें")}</p>
              <p className="mt-1 text-sm text-ink sm:mt-2 sm:text-base">
                {t(
                  "Caterers, stalls, gift boxes and venues in Lucknow: get wedding and event bookings. No login, 2 minutes.",
                  "लखनऊ के कैटरर्स, स्टॉल, गिफ़्ट बॉक्स और वेन्यू: शादी और इवेंट की बुकिंग पाएँ। लॉगिन नहीं, 2 मिनट।",
                )}
              </p>
            </div>
          </div>
          <FastTrackFields
            data={data}
            call={call}
            onChange={(patch) => setData((prev) => ({ ...prev, ...patch }))}
            onCallChange={setCall}
            onSubmit={submit}
            saving={saving}
            publicForm
            serverError={error}
            extra={
              <>
                {brandCard}
                {uploader}
              </>
            }
          />
          </>
        )}
        </article>
        </div>
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="sr-only"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
        <div ref={setFooterSlot} className="vob-footer-slot" />
      </div>
    </ShellSlots.Provider>
  );
}
