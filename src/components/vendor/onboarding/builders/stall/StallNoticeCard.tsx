"use client";

import { STALL_NOTICE_OPTIONS } from "@/lib/stallNotice";
import { CardTitle, ChoiceChip, ContentCard, FieldHint, R } from "../../ui";

/**
 * How far ahead customers must book this vendor's Single Stall — the same
 * setting as Vendor Portal → Calendar (saved through /api/vendor/availability),
 * offered here so a new vendor's storefront shows their own "book ahead"
 * number from day one instead of the platform default.
 */
export default function StallNoticeCard({
  value,
  onChange,
}: {
  value?: number;
  onChange: (days: number) => void;
}) {
  return (
    <ContentCard>
      <CardTitle>
        <R d="⏰ Booking Notice for Your Stall" m="⏰ Booking Notice" />
      </CardTitle>
      <div className="review-pills-row" role="radiogroup" aria-label="Single Stall booking notice">
        {STALL_NOTICE_OPTIONS.map((o) => (
          <ChoiceChip key={o.days} active={value === o.days} onClick={() => onChange(o.days)}>
            {o.label}
          </ChoiceChip>
        ))}
      </div>
      <FieldHint>
        {value === undefined
          ? "Not set — the platform default notice applies. Customers see this as “book ahead” on your storefront."
          : value === 0
            ? "Same-day orders close at 12:00 PM — change the cut-off any time in Vendor Portal → Calendar."
            : "Customers see this as “book ahead” on your storefront, and can't book a date sooner than this."}
      </FieldHint>
    </ContentCard>
  );
}
