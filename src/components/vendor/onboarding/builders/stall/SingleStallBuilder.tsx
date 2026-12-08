"use client";

import { useState } from "react";
import { SubnavPills } from "../../ui";
import Step6AStallWorkspace from "./Step6AStallWorkspace";
import Step6BStallSetup from "./Step6BStallSetup";
import QuickStallConfigure from "./QuickStallConfigure";
import StallNoticeCard from "./StallNoticeCard";
import type { SingleStallConfig, VendorDietaryOffering, VendorMenuSection } from "@/lib/vendorMenus";

export interface SingleStallBuilderData {
  stallConfig: SingleStallConfig;
  menu: VendorMenuSection[];
  /** Single Stall booking notice (days) — undefined = platform default. */
  stallNoticeDays?: number;
}

interface SingleStallBuilderProps {
  data: SingleStallBuilderData;
  /** The kitchen's dietary offering — a pure-veg kitchen can only add veg dishes. */
  dietaryOffering?: VendorDietaryOffering;
  onChange: (patch: Partial<SingleStallBuilderData>) => void;
  onBackToPreviousService: () => void;
  onFinishStall: () => void;
  /** Saves the draft; given the section the vendor is moving to so a resume
   *  reopens it. Resolves false when the save failed (the move is blocked). */
  onSaveDraft?: (nextSection?: string) => Promise<boolean> | void;
  saving?: boolean;
  section?: string;
  onSectionChange?: (id: string) => void;
  /** Single-stall-only vendor: render the one-card "Quick Configure" layout
   *  (6A + 6B folded together) instead of the two-section workspace. */
  compact?: boolean;
}

/** Handover breadcrumb: Menus › Live & Cutlery. */
export const STALL_SECTIONS = [
  { id: "6A", label: "Menus", short: "Menus" },
  { id: "6B", label: "Live & Cutlery", short: "Live" },
];

export default function SingleStallBuilder({
  data,
  dietaryOffering,
  onChange,
  onBackToPreviousService,
  onFinishStall,
  onSaveDraft,
  saving = false,
  section,
  onSectionChange,
  compact = false,
}: SingleStallBuilderProps) {
  const [localSection, setLocalSection] = useState<string>("6A");
  const activeSection = section ?? localSection;
  const setActiveSection = (id: string) => {
    setLocalSection(id);
    onSectionChange?.(id);
  };

  const currentIndex = STALL_SECTIONS.findIndex((s) => s.id === activeSection);

  // Every section Continue saves the draft (as BuilderNav promises) — work
  // in an early section is never only in memory until the builder's end.
  const handleNextSection = async () => {
    if (currentIndex < STALL_SECTIONS.length - 1) {
      const next = STALL_SECTIONS[currentIndex + 1].id;
      if (onSaveDraft && (await onSaveDraft(next)) === false) return;
      setActiveSection(next);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      onFinishStall();
    }
  };

  const handlePrevSection = () => {
    if (currentIndex > 0) {
      setActiveSection(STALL_SECTIONS[currentIndex - 1].id);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      onBackToPreviousService();
    }
  };

  // Single-stall-only vendors get the whole stall config as ONE compact card
  // (no 6A/6B breadcrumb) — same data, validations, and autosave behaviour.
  const notice = (
    <StallNoticeCard value={data.stallNoticeDays} onChange={(stallNoticeDays) => onChange({ stallNoticeDays })} />
  );

  if (compact) {
    return (
      <>
      <QuickStallConfigure
        stallConfig={data.stallConfig}
        menu={data.menu}
        dietaryOffering={dietaryOffering}
        onChangeStallConfig={(stallConfig) => onChange({ stallConfig })}
        onChangeMenu={(menu) => onChange({ menu })}
        onBack={onBackToPreviousService}
        onFinish={onFinishStall}
        onSaveDraft={onSaveDraft}
        saving={saving}
      />
      {notice}
      </>
    );
  }

  return (
    <div>
      <SubnavPills
        items={STALL_SECTIONS}
        active={activeSection}
        disabled={saving}
        onSelect={(id) => {
          setActiveSection(id);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />

      {activeSection === "6A" && (
        <Step6AStallWorkspace
          stallConfig={data.stallConfig}
          menu={data.menu}
          dietaryOffering={dietaryOffering}
          onChangeStallConfig={(stallConfig) => onChange({ stallConfig })}
          onChangeMenu={(menu) => onChange({ menu })}
          onBack={handlePrevSection}
          onContinue={handleNextSection}
          onSaveDraft={onSaveDraft}
          saving={saving}
        />
      )}

      {activeSection === "6B" && (
        <Step6BStallSetup
          stallConfig={data.stallConfig}
          onChangeStallConfig={(stallConfig) => onChange({ stallConfig })}
          onBack={handlePrevSection}
          onFinishStall={onFinishStall}
          onSaveDraft={onSaveDraft}
          saving={saving}
        />
      )}
      {activeSection === "6B" && notice}
    </div>
  );
}
