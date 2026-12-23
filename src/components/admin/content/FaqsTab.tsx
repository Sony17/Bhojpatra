"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, Input, Select, Textarea } from "@/components/ui";
import WidgetCard from "@/components/admin/shared/WidgetCard";
import EmptyState from "@/components/admin/shared/EmptyState";
import LoadErrorNotice from "@/components/admin/shared/LoadErrorNotice";
import Modal from "@/components/admin/shared/Modal";
import ConfirmDialog from "@/components/admin/shared/ConfirmDialog";
import SaveStatus from "@/components/admin/shared/SaveStatus";
import { Field, Toggle } from "@/components/admin/shared/FormControls";
import { useSaveAction } from "@/components/admin/shared/useSaveAction";
import { useLang } from "@/lib/i18n";
import { saveErrorMessage } from "@/lib/saveErrors";
import { sortFaqs, type PlacedFaq } from "@/lib/faqDefaults";
import type { FaqPlacement } from "@/lib/admin/types";

const ENDPOINT = "/api/content";

interface Draft {
  id?: string;
  question: string;
  questionHi: string;
  answer: string;
  answerHi: string;
  placement: FaqPlacement;
  visible: boolean;
}

const LIMITS = { question: 200, answer: 1000 };

async function send(url: string, method: string, body?: unknown): Promise<unknown> {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(await saveErrorMessage(res));
  return res.json().catch(() => ({}));
}

const itemUrl = (id: string) => `${ENDPOINT}/${encodeURIComponent(id)}`;

/**
 * Admin editor for the site FAQs (chat bubble, /partner, /partners): add, edit,
 * reorder, hide and delete, in English and Hindi. Saves go through the
 * admin-guarded /api/content routes; the public pages read the same store.
 */
export default function FaqsTab() {
  const { t } = useLang();
  const [faqs, setFaqs] = useState<PlacedFaq[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [placement, setPlacement] = useState<FaqPlacement>("chat");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [formError, setFormError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const action = useSaveAction();
  const formSave = useSaveAction();

  const PLACES: { value: FaqPlacement; label: string; href: string }[] = [
    { value: "chat", label: t("Chat bubble", "चैट बबल"), href: "/" },
    { value: "partner", label: t("Partner page (/partner)", "पार्टनर पेज (/partner)"), href: "/partner" },
    { value: "partners", label: t("Partner Programs (/partners)", "पार्टनर प्रोग्राम (/partners)"), href: "/partners" },
  ];

  useEffect(() => {
    let active = true;
    fetch(`${ENDPOINT}?kind=faq`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((json) => {
        if (active) setFaqs(Array.isArray(json?.items) ? (json.items as PlacedFaq[]) : []);
      })
      .catch(() => active && setLoadError(true))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const retryLoad = () => {
    setLoadError(false);
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  const list = useMemo(
    () => sortFaqs(faqs.filter((f) => f.placement === placement)),
    [faqs, placement],
  );

  const replace = (next: PlacedFaq[]) =>
    setFaqs((all) => all.map((f) => next.find((n) => n.id === f.id) ?? f));

  /** Move one FAQ up / down; renumbers the place 1..n and saves what changed. */
  const move = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= list.length) return;
    const reordered = [...list];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    const changed = reordered
      .map((f, i) => ({ ...f, order: i + 1 }))
      .filter((f, i) => reordered[i].order !== f.order);
    const prev = faqs;
    const ok = await action.run(async () => {
      replace(changed);
      await Promise.all(changed.map((f) => send(itemUrl(f.id), "PATCH", { order: f.order })));
    });
    if (!ok) setFaqs(prev);
  };

  const setVisible = async (faq: PlacedFaq, visible: boolean) => {
    const prev = faqs;
    const ok = await action.run(async () => {
      replace([{ ...faq, visible }]);
      await send(itemUrl(faq.id), "PATCH", { visible });
    });
    if (!ok) setFaqs(prev);
  };

  const openNew = () => {
    formSave.reset();
    setFormError("");
    setDraft({ question: "", questionHi: "", answer: "", answerHi: "", placement, visible: true });
  };

  const openEdit = (f: PlacedFaq) => {
    formSave.reset();
    setFormError("");
    setDraft({
      id: f.id,
      question: f.question,
      questionHi: f.questionHi ?? "",
      answer: f.answer,
      answerHi: f.answerHi ?? "",
      placement: f.placement,
      visible: f.visible,
    });
  };

  const patchDraft = (patch: Partial<Draft>) => {
    setDraft((d) => (d ? { ...d, ...patch } : d));
    setFormError("");
    formSave.reset();
  };

  /** Bilingual check before sending (the server re-checks the same rules). */
  const validate = (d: Draft): string => {
    if (!d.question.trim()) return t("A question is required.", "सवाल ज़रूरी है।");
    if (!d.questionHi.trim()) return t("A Hindi question is required.", "हिंदी में सवाल ज़रूरी है।");
    if (!d.answer.trim()) return t("An answer is required.", "जवाब ज़रूरी है।");
    if (!d.answerHi.trim()) return t("A Hindi answer is required.", "हिंदी में जवाब ज़रूरी है।");
    if (d.question.trim().length > LIMITS.question || d.questionHi.trim().length > LIMITS.question)
      return t("Keep the question under 200 characters.", "सवाल 200 अक्षरों से छोटा रखें।");
    if (d.answer.trim().length > LIMITS.answer || d.answerHi.trim().length > LIMITS.answer)
      return t("Keep the answer under 1000 characters.", "जवाब 1000 अक्षरों से छोटा रखें।");
    return "";
  };

  const save = async () => {
    if (!draft) return;
    const err = validate(draft);
    if (err) {
      setFormError(err);
      return;
    }
    const { id, ...fields } = draft;
    const existing = id ? faqs.find((f) => f.id === id) : undefined;
    const body: Record<string, unknown> = { kind: "faq", ...fields };
    // Moving to another place puts it at the end there.
    if (!existing || existing.placement !== fields.placement) {
      body.order =
        faqs
          .filter((f) => f.placement === fields.placement)
          .reduce((m, f) => Math.max(m, f.order ?? 0), 0) + 1;
    }
    const ok = await formSave.run(async () => {
      if (id) {
        const json = (await send(itemUrl(id), "PATCH", body)) as { item?: PlacedFaq };
        if (json.item) replace([json.item]);
      } else {
        const json = (await send(ENDPOINT, "POST", body)) as { item?: PlacedFaq };
        if (json.item) setFaqs((all) => [...all, json.item as PlacedFaq]);
      }
    });
    if (ok) {
      setPlacement(fields.placement);
      setDraft(null);
      action.reset();
    }
  };

  const remove = async () => {
    if (!draft?.id) return;
    const id = draft.id;
    setConfirmDelete(false);
    const ok = await formSave.run(() => send(itemUrl(id), "DELETE"));
    if (ok) {
      setFaqs((all) => all.filter((f) => f.id !== id));
      setDraft(null);
    }
  };

  const place = PLACES.find((p) => p.value === placement) ?? PLACES[0];
  const addButton = (
    <Button onClick={openNew} className="w-full sm:w-auto">
      {t("+ Add FAQ", "+ FAQ जोड़ें")}
    </Button>
  );

  return (
    <WidgetCard>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:max-w-xs">
          <Field label={t("Show on", "कहाँ दिखाएँ")}>
            <Select
              value={placement}
              onChange={(v) => setPlacement(v as FaqPlacement)}
              options={PLACES.map(({ value, label }) => ({ value, label }))}
              ariaLabel={t("Show on", "कहाँ दिखाएँ")}
            />
          </Field>
        </div>
        <a
          href={place.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-maroon hover:underline"
        >
          {t("View on site", "साइट पर देखें")}
        </a>
      </div>
      <p className="mt-2 text-xs text-ink-soft">
        {t(
          "Visitors see the visible FAQs in this order, in their language. If every FAQ here is hidden, the FAQ section is not shown.",
          "लोग दिखने वाले FAQ इसी क्रम में, अपनी भाषा में देखते हैं। अगर यहाँ के सारे FAQ छिपे हों, तो FAQ हिस्सा नहीं दिखता।",
        )}
      </p>

      {action.state === "error" && (
        <p className="mt-4 rounded-xl border border-maroon/30 bg-cream-2 px-4 py-3">
          <SaveStatus state={action.state} message={action.message} />
        </p>
      )}
      {loadError && (
        <div className="mt-4">
          <LoadErrorNotice what="FAQs" onRetry={retryLoad} />
        </div>
      )}

      <div className="mt-4">
        {loading ? (
          <p className="text-sm text-ink-soft">{t("Loading…", "लोड हो रहा है…")}</p>
        ) : loadError && list.length === 0 ? null : list.length === 0 ? (
          <EmptyState
            title={t("No FAQs here yet", "यहाँ अभी कोई FAQ नहीं")}
            action={addButton}
          />
        ) : (
          <>
            <ol className="divide-y divide-cream-3 rounded-xl border border-cream-3">
              {list.map((f, i) => (
                <li key={f.id} className={"p-3 sm:p-4 " + (f.visible ? "" : "bg-cream/40")}>
                  <p className="break-words text-sm font-semibold text-ink">
                    {i + 1}. {f.question}
                  </p>
                  {f.questionHi && (
                    <p className="mt-0.5 break-words text-sm text-ink-soft">{f.questionHi}</p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="min-h-11 min-w-11 px-0"
                      onClick={() => void move(i, -1)}
                      disabled={i === 0 || action.saving}
                      aria-label={t("Move up", "ऊपर करें")}
                    >
                      ↑
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="min-h-11 min-w-11 px-0"
                      onClick={() => void move(i, 1)}
                      disabled={i === list.length - 1 || action.saving}
                      aria-label={t("Move down", "नीचे करें")}
                    >
                      ↓
                    </Button>
                    <label className="flex min-h-11 items-center gap-2 px-1 text-xs font-medium text-ink">
                      <Toggle
                        checked={f.visible}
                        onChange={(v) => void setVisible(f, v)}
                        label={t("Visible", "दिख रहा है")}
                      />
                      {f.visible ? t("Visible", "दिख रहा है") : t("Hidden", "छिपा है")}
                    </label>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="ml-auto min-h-11"
                      onClick={() => openEdit(f)}
                    >
                      {t("Edit", "बदलें")}
                    </Button>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-4">{addButton}</div>
          </>
        )}
      </div>

      <Modal
        open={!!draft}
        onClose={() => setDraft(null)}
        title={draft?.id ? t("Edit FAQ", "FAQ बदलें") : t("Add FAQ", "FAQ जोड़ें")}
        footer={
          draft && (
            <>
              {/* Validation errors live in the always-visible footer so they are
                  never hidden below the form's scroll area on a phone. */}
              {formError ? (
                <p role="alert" className="mr-auto self-center text-sm font-semibold text-maroon">
                  {formError}
                </p>
              ) : (
                <SaveStatus state={formSave.state} message={formSave.message} className="mr-auto self-center" />
              )}
              {draft.id && (
                <Button
                  variant="ghost"
                  onClick={() => setConfirmDelete(true)}
                  disabled={formSave.saving}
                >
                  {t("Delete", "हटाएँ")}
                </Button>
              )}
              <Button onClick={() => void save()} loading={formSave.saving}>
                {t("Save", "सेव करें")}
              </Button>
            </>
          )
        }
      >
        {draft && (
          <div className="space-y-4">
            <Field label={t("Question (English)", "सवाल (अंग्रेज़ी)")} required>
              <Input
                value={draft.question}
                maxLength={LIMITS.question}
                onChange={(e) => patchDraft({ question: e.target.value })}
              />
            </Field>
            <Field label={t("Question (Hindi)", "सवाल (हिंदी)")} required>
              <Input
                value={draft.questionHi}
                maxLength={LIMITS.question}
                lang="hi"
                onChange={(e) => patchDraft({ questionHi: e.target.value })}
              />
            </Field>
            <Field label={t("Answer (English)", "जवाब (अंग्रेज़ी)")} required>
              <Textarea
                value={draft.answer}
                maxLength={LIMITS.answer}
                onChange={(e) => patchDraft({ answer: e.target.value })}
              />
            </Field>
            <Field label={t("Answer (Hindi)", "जवाब (हिंदी)")} required>
              <Textarea
                value={draft.answerHi}
                maxLength={LIMITS.answer}
                lang="hi"
                onChange={(e) => patchDraft({ answerHi: e.target.value })}
              />
            </Field>
            <Field label={t("Show on", "कहाँ दिखाएँ")}>
              <Select
                value={draft.placement}
                onChange={(v) => patchDraft({ placement: v as FaqPlacement })}
                options={PLACES.map(({ value, label }) => ({ value, label }))}
                ariaLabel={t("Show on", "कहाँ दिखाएँ")}
              />
            </Field>
            <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-ink">
              <Toggle
                checked={draft.visible}
                onChange={(v) => patchDraft({ visible: v })}
                label={t("Visible", "दिखाएँ")}
              />
              {t("Visible on the site", "साइट पर दिखाएँ")}
            </label>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        title={t("Delete this FAQ?", "यह FAQ हटाएँ?")}
        message={t(
          "It will be removed from the site. This can't be undone.",
          "यह साइट से हट जाएगा। इसे वापस नहीं लाया जा सकता।",
        )}
        confirmLabel={t("Delete", "हटाएँ")}
        cancelLabel={t("Cancel", "रद्द करें")}
        tone="danger"
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
      />
    </WidgetCard>
  );
}
