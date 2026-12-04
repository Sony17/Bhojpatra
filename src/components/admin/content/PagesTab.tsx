"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import WidgetCard from "@/components/admin/shared/WidgetCard";
import Modal from "@/components/admin/shared/Modal";
import { Field, inputClass } from "@/components/admin/shared/FormControls";
import SaveStatus from "@/components/admin/shared/SaveStatus";
import { useSaveAction, type SaveState } from "@/components/admin/shared/useSaveAction";
import { useUnsavedChangesWarning } from "@/components/admin/shared/useUnsavedChangesWarning";
import {
  useSiteContent,
  saveSiteContent,
  type SitePage,
  type SiteSection,
} from "@/lib/sitePages";

/**
 * Admin editor for the public "Company" pages (About Us, Careers,
 * Terms & Privacy). Edits are saved to the shared site-content store, so the
 * matching public page reflects them immediately.
 */
export default function PagesTab() {
  const content = useSiteContent();
  const [draft, setDraft] = useState<SitePage | null>(null);
  const saveAction = useSaveAction();
  // An open editor counts as unsaved work.
  useUnsavedChangesWarning(draft !== null);

  const open = (page: SitePage | null) => {
    saveAction.reset();
    setDraft(page);
  };

  // The editor stays open until the server confirms, so a failed save keeps
  // the edits and says why.
  const save = async (page: SitePage) => {
    const ok = await saveAction.run(() =>
      saveSiteContent({
        ...content,
        pages: content.pages.map((p) => (p.slug === page.slug ? page : p)),
      }),
    );
    if (ok) setDraft(null);
  };

  return (
    <div className="space-y-4">
      {content.pages.map((page) => (
        <WidgetCard key={page.slug}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="font-medium text-ink">{page.navLabel}</p>
                <span className="rounded-full bg-cream-2 px-2.5 py-0.5 text-[11px] font-medium text-ink-soft">
                  /{page.slug}
                </span>
              </div>
              <p className="mt-0.5 truncate text-sm text-ink-soft">
                {page.title} · {page.sections.length} section
                {page.sections.length === 1 ? "" : "s"}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-4">
              <Button
                variant="ghost"
                size="sm"
                href={`/${page.slug}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                View page
              </Button>
              <Button
                variant="ghost"
                size="sm"
                type="button"
                onClick={() => open(structuredClone(page))}
              >
                Edit
              </Button>
            </div>
          </div>
        </WidgetCard>
      ))}

      <Modal
        open={!!draft}
        onClose={() => {
          if (!saveAction.saving) open(null);
        }}
        title={draft ? `Edit ${draft.navLabel}` : "Edit Page"}
        footer={
          draft && (
            <SaveCancel
              onCancel={() => open(null)}
              onSave={() => void save(draft)}
              state={saveAction.state}
              message={saveAction.message}
            />
          )
        }
      >
        {draft && <PageForm draft={draft} setDraft={setDraft} />}
      </Modal>
    </div>
  );
}

function PageForm({
  draft,
  setDraft,
}: {
  draft: SitePage;
  setDraft: (p: SitePage) => void;
}) {
  const set = (patch: Partial<SitePage>) => setDraft({ ...draft, ...patch });

  const setSection = (id: string, patch: Partial<SiteSection>) =>
    set({
      sections: draft.sections.map((s) =>
        s.id === id ? { ...s, ...patch } : s,
      ),
    });

  const addSection = () =>
    set({
      sections: [
        ...draft.sections,
        {
          id: `${draft.slug}-${Date.now()}`,
          heading: "New section",
          headingHi: "नया अनुभाग",
          body: "",
          bodyHi: "",
        },
      ],
    });

  const removeSection = (id: string) =>
    set({ sections: draft.sections.filter((s) => s.id !== id) });

  return (
    <div className="space-y-5">
      <Field label="Eyebrow">
        <input
          className={inputClass}
          value={draft.eyebrow}
          onChange={(e) => set({ eyebrow: e.target.value })}
        />
      </Field>
      <Field label="Title">
        <input
          className={inputClass}
          value={draft.title}
          onChange={(e) => set({ title: e.target.value })}
        />
      </Field>
      <Field label="Intro">
        <textarea
          rows={2}
          className={inputClass + " resize-y"}
          value={draft.intro}
          onChange={(e) => set({ intro: e.target.value })}
        />
      </Field>

      <div className="space-y-4 border-t border-cream-3 pt-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
            Sections
          </p>
          <Button
            variant="ghost"
            size="sm"
            type="button"
            onClick={addSection}
          >
            + Add section
          </Button>
        </div>

        {draft.sections.map((section, i) => (
          <div
            key={section.id}
            className="space-y-3 rounded-card border border-cream-3 bg-cream/30 p-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-ink-soft">
                Section {i + 1}
              </span>
              <Button
                variant="ghost"
                size="sm"
                type="button"
                onClick={() => removeSection(section.id)}
              >
                Remove
              </Button>
            </div>
            <Field label="Heading">
              <input
                className={inputClass}
                value={section.heading}
                onChange={(e) =>
                  setSection(section.id, { heading: e.target.value })
                }
              />
            </Field>
            <Field label="Body" hint="Use a new line to start a new paragraph.">
              <textarea
                rows={4}
                className={inputClass + " resize-y"}
                value={section.body}
                onChange={(e) =>
                  setSection(section.id, { body: e.target.value })
                }
              />
            </Field>
          </div>
        ))}
      </div>
    </div>
  );
}

function SaveCancel({
  onCancel,
  onSave,
  state,
  message,
}: {
  onCancel: () => void;
  onSave: () => void;
  state: SaveState;
  message: string;
}) {
  const saving = state === "saving";
  return (
    <>
      {state === "error" && <SaveStatus state={state} message={message} className="mr-auto" />}
      <Button variant="secondary" type="button" onClick={onCancel} disabled={saving}>
        Cancel
      </Button>
      <Button variant="primary" type="button" onClick={onSave} disabled={saving} loading={saving}>
        {saving ? "Saving…" : "Save changes"}
      </Button>
    </>
  );
}
