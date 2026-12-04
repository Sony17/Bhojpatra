"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import WidgetCard from "@/components/admin/shared/WidgetCard";
import { Field, inputClass } from "@/components/admin/shared/FormControls";
import SaveStatus from "@/components/admin/shared/SaveStatus";
import { useSaveAction } from "@/components/admin/shared/useSaveAction";
import { useUnsavedChangesWarning } from "@/components/admin/shared/useUnsavedChangesWarning";
import {
  useSiteContent,
  saveSiteContent,
  type ContactInfo,
} from "@/lib/sitePages";

/**
 * Admin editor for the Contact page's business details. Edits are saved to the
 * shared site-content store and reflected on the public /contact page.
 */
export default function ContactInfoTab() {
  const content = useSiteContent();
  const [draft, setDraft] = useState<ContactInfo>(content.contact);
  const [dirty, setDirty] = useState(false);
  const saveAction = useSaveAction();
  useUnsavedChangesWarning(dirty);

  const set = (patch: Partial<ContactInfo>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setDirty(true);
    if (!saveAction.saving) saveAction.reset();
  };

  // "Saved" only after the server confirms; on failure the edits stay put.
  const save = async () => {
    const ok = await saveAction.run(() =>
      saveSiteContent({ ...content, contact: draft }),
    );
    if (ok) setDirty(false);
  };

  return (
    <WidgetCard>
      <div className="flex items-center justify-between">
        <a
          href="/contact"
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm font-semibold text-ink-soft hover:underline"
        >
          View contact page
        </a>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Eyebrow">
          <input
            className={inputClass}
            value={draft.eyebrow}
            onChange={(e) => set({ eyebrow: e.target.value })}
          />
        </Field>
        <Field label="Heading">
          <input
            className={inputClass}
            value={draft.title}
            onChange={(e) => set({ title: e.target.value })}
          />
        </Field>
      </div>

      <div className="mt-4">
        <Field label="Intro">
          <textarea
            rows={2}
            className={inputClass + " resize-y"}
            value={draft.intro}
            onChange={(e) => set({ intro: e.target.value })}
          />
        </Field>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Phone (display)">
          <input
            className={inputClass}
            value={draft.phoneDisplay}
            onChange={(e) => set({ phoneDisplay: e.target.value })}
          />
        </Field>
        <Field label="WhatsApp number" hint="Digits only, with country code.">
          <input
            className={inputClass}
            value={draft.whatsapp}
            onChange={(e) => set({ whatsapp: e.target.value })}
          />
        </Field>
        <Field label="Email">
          <input
            className={inputClass}
            value={draft.email}
            onChange={(e) => set({ email: e.target.value })}
          />
        </Field>
        <Field label="Hours">
          <input
            className={inputClass}
            value={draft.hours}
            onChange={(e) => set({ hours: e.target.value })}
          />
        </Field>
        <Field label="Instagram handle">
          <input
            className={inputClass}
            value={draft.instagram}
            onChange={(e) => set({ instagram: e.target.value })}
          />
        </Field>
        <Field label="Website" hint="Domain only, without https://">
          <input
            className={inputClass}
            value={draft.website}
            onChange={(e) => set({ website: e.target.value })}
          />
        </Field>
      </div>

      <div className="mt-4">
        <Field label="Address">
          <input
            className={inputClass}
            value={draft.address}
            onChange={(e) => set({ address: e.target.value })}
          />
        </Field>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        <SaveStatus state={saveAction.state} message={saveAction.message} />
        <Button
          type="button"
          variant="primary"
          onClick={save}
          disabled={saveAction.saving}
          loading={saveAction.saving}
        >
          Save changes
        </Button>
      </div>
    </WidgetCard>
  );
}
