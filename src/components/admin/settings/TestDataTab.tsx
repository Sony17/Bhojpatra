"use client";

import { useCallback, useEffect, useState } from "react";
import WidgetCard from "@/components/admin/shared/WidgetCard";
import { Field, inputClass } from "@/components/admin/shared/FormControls";
import LoadErrorNotice from "@/components/admin/shared/LoadErrorNotice";
import { Button } from "@/components/ui";
import { useLang } from "@/lib/i18n";
import type { TestAccount, TestDataCounts, TestDataSettings } from "@/lib/testData";

/** What POST /api/admin/test-data accepts: email lists as an array or the
 *  raw textarea text (the server cleans either). */
type SettingsPatch = {
  extraEmails?: string | string[];
  keepEmails?: string | string[];
};

interface Snapshot {
  settings: TestDataSettings;
  counts: TestDataCounts;
  accounts: TestAccount[];
}

/**
 * Settings → Test data: which accounts count as test. The Prod | Test switch
 * in the admin header picks which side every list and the website shows;
 * nothing is ever deleted. Rules live in src/lib/testData.ts.
 */
export default function TestDataTab() {
  const { t } = useLang();
  const [data, setData] = useState<Snapshot | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [extra, setExtra] = useState("");
  const [keep, setKeep] = useState("");
  const [showList, setShowList] = useState(false);

  const apply = useCallback((d: Snapshot) => {
    setData(d);
    setExtra(d.settings.extraEmails.join("\n"));
    setKeep(d.settings.keepEmails.join("\n"));
  }, []);

  const [reloadKey, setReloadKey] = useState(0);
  useEffect(() => {
    let active = true;
    fetch("/api/admin/test-data", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: Snapshot) => {
        if (active) apply(d);
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
    };
  }, [apply, reloadKey]);

  const load = () => {
    setLoadError(false);
    setReloadKey((k) => k + 1);
  };

  const save = async (patch: SettingsPatch, done: string) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/test-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const d = (await res.json().catch(() => ({}))) as Snapshot & { error?: string };
      if (!res.ok) throw new Error(d.error || "save failed");
      apply(d);
      setNotice(done);
    } catch {
      setError(t("Couldn’t save. Please try again.", "सेव नहीं हो सका। फिर से कोशिश करें।"));
    } finally {
      setBusy(false);
    }
  };

  const title = t("Test data", "टेस्ट डेटा");
  if (loadError) {
    return (
      <WidgetCard title={title}>
        <LoadErrorNotice what={t("test data settings", "टेस्ट डेटा सेटिंग")} onRetry={load} />
      </WidgetCard>
    );
  }
  if (!data) {
    return (
      <WidgetCard title={title}>
        <p className="text-sm text-ink-soft">{t("Loading…", "लोड हो रहा है…")}</p>
      </WidgetCard>
    );
  }

  const c = data.counts;
  const countRows: { label: string; value: number }[] = [
    { label: t("Test accounts", "टेस्ट अकाउंट"), value: c.accounts },
    { label: t("Vendors", "वेंडर"), value: c.vendors },
    { label: t("Bookings", "बुकिंग"), value: c.bookings },
    { label: t("Venues", "वेन्यू"), value: c.venues },
    { label: t("Referral codes", "रेफ़रल कोड"), value: c.partners },
  ];

  const keepOne = (email: string) => {
    const list = [...data.settings.keepEmails, email];
    void save({ keepEmails: list }, t(`${email} now counts as real.`, `${email} अब असली माना जाएगा।`));
  };

  return (
    <div className="space-y-6">
      <WidgetCard title={title}>
        <p className="max-w-2xl text-sm text-ink-soft">
          {t(
            "Use the Prod | Test switch at the top of every admin page. Prod shows only real customers, vendors and bookings. Test shows only test data — in the admin and on the website in this browser — so you can test without real data getting in the way. Nothing is ever deleted. Ordinary visitors always see Prod.",
            "हर एडमिन पेज के ऊपर असली | टेस्ट स्विच इस्तेमाल करें। असली में सिर्फ़ असली ग्राहक, वेंडर और बुकिंग दिखती हैं। टेस्ट में सिर्फ़ टेस्ट डेटा दिखता है — इस ब्राउज़र में एडमिन और वेबसाइट दोनों पर — ताकि असली डेटा बीच में न आए। कुछ भी डिलीट नहीं होता। आम विज़िटर हमेशा असली डेटा देखते हैं।",
          )}
        </p>
        <p className="mt-2 max-w-2xl text-sm text-ink-soft">
          {t(
            "Test accounts are emails on test domains (like @bhojpatra-e2e.test, @bhojpatra-demo.test, @example.com, anything ending .test) or starting with qa+ / qa. / e2e+, plus the “Also test” list below. Admin logins are never test.",
            "टेस्ट अकाउंट वे ईमेल हैं जो टेस्ट डोमेन पर हैं (जैसे @bhojpatra-e2e.test, @bhojpatra-demo.test, @example.com, या .test पर खत्म होने वाले) या qa+ / qa. / e2e+ से शुरू होते हैं, साथ में नीचे की “ये भी टेस्ट हैं” सूची। एडमिन लॉगिन कभी टेस्ट नहीं होते।",
          )}
        </p>

        <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {countRows.map((r) => (
            <div key={r.label} className="rounded-card border border-cream-3 bg-white px-4 py-3">
              <dt className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{r.label}</dt>
              <dd className="mt-1 text-2xl font-semibold text-ink">{r.value}</dd>
            </div>
          ))}
        </dl>

        {error && <p role="alert" className="mt-4 text-sm font-medium text-maroon">{error}</p>}
        {notice && !error && <p role="status" className="mt-4 text-sm font-medium text-ink">{notice}</p>}

        <p className="mt-3 text-xs text-ink-soft">
          {t(
            "List changes reach every open page within a minute.",
            "सूची में बदलाव एक मिनट में हर खुले पेज पर पहुँच जाते हैं।",
          )}
        </p>
      </WidgetCard>

      <WidgetCard title={t("Which accounts count as test", "कौन से अकाउंट टेस्ट माने जाते हैं")}>
        <Button type="button" variant="secondary" onClick={() => setShowList((v) => !v)}>
          {showList
            ? t("Hide the list", "सूची छिपाएँ")
            : t(`See the ${data.accounts.length} accounts`, `${data.accounts.length} अकाउंट देखें`)}
        </Button>
        {showList && (
          <ul className="mt-4 max-h-96 divide-y divide-cream-3 overflow-y-auto rounded-card border border-cream-3">
            {data.accounts.length === 0 && (
              <li className="px-4 py-3 text-sm text-ink-soft">
                {t("No test accounts found.", "कोई टेस्ट अकाउंट नहीं मिला।")}
              </li>
            )}
            {data.accounts.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
                <span className="min-w-0 break-all text-sm text-ink">
                  {a.email} <span className="text-ink-soft">· {a.role}</span>
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => keepOne(a.email)}
                  aria-label={t(`Count ${a.email} as real`, `${a.email} को असली मानें`)}
                >
                  {t("This is real", "यह असली है")}
                </Button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label={t("Also test — these emails", "ये ईमेल भी टेस्ट हैं")}
            hint={t("One per line — e.g. team accounts used for trials.", "हर लाइन में एक — जैसे ट्रायल के लिए टीम अकाउंट।")}
          >
            <textarea
              className={inputClass + " min-h-32"}
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
            />
          </Field>
          <Field
            label={t("Always real — these emails", "ये ईमेल हमेशा असली हैं")}
            hint={t("Real people whose email looks like a test one.", "असली लोग जिनका ईमेल टेस्ट जैसा दिखता है।")}
          >
            <textarea
              className={inputClass + " min-h-32"}
              value={keep}
              onChange={(e) => setKeep(e.target.value)}
            />
          </Field>
        </div>
        <div className="mt-4">
          <Button
            type="button"
            disabled={busy}
            onClick={() =>
              save({ extraEmails: extra, keepEmails: keep }, t("Lists saved.", "सूचियाँ सेव हो गईं।"))
            }
          >
            {busy ? t("Saving…", "सेव हो रहा है…") : t("Save lists", "सूचियाँ सेव करें")}
          </Button>
        </div>
      </WidgetCard>
    </div>
  );
}
