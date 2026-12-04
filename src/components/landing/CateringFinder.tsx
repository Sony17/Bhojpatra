"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Icon, type FeatureIcon } from "@/components/landing/LandingParts";

/**
 * "Find the Right Caterer for Your Event" bar on /catering.
 * Location and food preference become the caterer list's own filters
 * (/vendors?city=…&diet=…; Jain maps to Veg). The caterer list has no event
 * or guest filter, so those two only help the visitor frame the search.
 */
const EVENTS = ["Wedding", "Engagement", "Reception", "Birthday", "Corporate", "Puja & Festival", "Social & Family"];
const GUESTS = ["Up to 50", "50 – 100", "100 – 250", "250 – 500", "500+"];
const DIETS = [
  { label: "Veg", value: "Veg" },
  { label: "Non-Veg", value: "Non-Veg" },
  { label: "Jain", value: "Veg" },
];

function Field({ icon, label, children }: { icon: FeatureIcon; label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-cream bg-white px-2.5 py-1.5 lg:gap-2.5 lg:px-3 lg:py-2">
      <Icon name={icon} className="h-4 w-4 shrink-0 text-maroon lg:h-5 lg:w-5" />
      <span className="min-w-0 flex-1">
        <span className="block text-[10.5px] font-semibold leading-tight lg:text-[11px]">{label}</span>
        {children}
      </span>
    </label>
  );
}

const control = "w-full min-w-0 truncate bg-transparent text-[13.5px] leading-snug outline-none lg:text-[13px]";

export default function CateringFinder() {
  const router = useRouter();
  const [event, setEvent] = useState("");
  const [city, setCity] = useState("");
  const [guests, setGuests] = useState("");
  const [diet, setDiet] = useState("");

  const submit = () => {
    const q = new URLSearchParams();
    if (city.trim()) q.set("city", city.trim());
    if (diet) q.set("diet", diet);
    router.push(`/vendors${q.size ? `?${q}` : ""}`);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="relative z-[1] flex flex-col gap-2.5 rounded-[18px] border border-cream/70 bg-white p-3 shadow-card lg:flex-row lg:items-center lg:gap-3 lg:p-3"
    >
      <div className="hidden items-center gap-3 lg:flex lg:w-[220px] lg:shrink-0 lg:pl-2">
        <Icon name="utensils" className="h-8 w-8 shrink-0 text-maroon" />
        <p className="text-[17px] font-bold leading-tight text-maroon lg:text-[16px]">
          Find the Right Caterer <br className="hidden lg:inline" />
          for Your Event
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 lg:flex lg:gap-2.5 lg:min-w-0 lg:flex-1">
        <Field icon="calendar" label="Event Type">
          <select className={control} value={event} onChange={(e) => setEvent(e.target.value)}>
            <option value="">Select</option>
            {EVENTS.map((e) => (
              <option key={e}>{e}</option>
            ))}
          </select>
        </Field>
        <Field icon="pin" label="Location">
          <input className={control} placeholder="City / area" value={city} onChange={(e) => setCity(e.target.value)} />
        </Field>
        <Field icon="users" label="Guests">
          <select className={control} value={guests} onChange={(e) => setGuests(e.target.value)}>
            <option value="">Select</option>
            {GUESTS.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </Field>
        <Field icon="leaf" label="Food Preference">
          <select className={control} value={diet} onChange={(e) => setDiet(e.target.value)}>
            <option value="">Select</option>
            {DIETS.map((d) => (
              <option key={d.label} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <button
        type="submit"
        className="focus-ring inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-maroon px-5 py-2.5 text-[14px] lg:py-3 font-semibold text-white shadow-card transition hover:-translate-y-px"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-4 w-4" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        Find Caterers
      </button>
    </form>
  );
}
