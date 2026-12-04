"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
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

/** Small pill select — event, guests, food preference sit side by side. */
function Pill({ icon, label, value, onChange, options }: { icon: FeatureIcon; label: string; value: string; onChange: (v: string) => void; options: { label: string; value: string }[] }) {
  return (
    <label className="flex min-w-0 flex-1 items-center gap-1.5 rounded-full border border-cream bg-white px-3 py-1 sm:py-1.5 lg:py-2">
      <Icon name={icon} className="hidden h-4 w-4 shrink-0 text-maroon sm:block" />
      <select aria-label={label} className="w-full min-w-0 truncate bg-transparent text-[12.5px] font-semibold leading-snug outline-none lg:text-[13.5px]" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{label}</option>
        {options.map((o) => (
          <option key={o.label} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

const asOptions = (xs: string[]) => xs.map((x) => ({ label: x, value: x }));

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
      className="relative z-[1] flex flex-col gap-2 rounded-[18px] border border-cream/70 bg-white p-2.5 shadow-card lg:flex-row lg:items-center lg:gap-2.5 lg:p-2.5"
    >
      {/* Search pill: location + button — the one thing most people type */}
      <div className="flex min-w-0 items-center gap-2 rounded-full border border-cream bg-white py-1 pl-3.5 pr-1 lg:flex-[1.4]">
        <Icon name="pin" className="h-[18px] w-[18px] shrink-0 text-maroon" />
        <input
          aria-label="City or area"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-[14px] outline-none placeholder:text-ink/60"
          placeholder="Search city or area"
          value={city}
          onChange={(e) => setCity(e.target.value)}
        />
        <button
          type="submit"
          className="focus-ring inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-maroon px-4 py-2 text-[13.5px] font-semibold text-white transition hover:-translate-y-px"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-4 w-4" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          Find
        </button>
      </div>
      <div className="flex gap-1.5 lg:flex-1 lg:gap-2.5">
        <Pill icon="calendar" label="Event" value={event} onChange={setEvent} options={asOptions(EVENTS)} />
        <Pill icon="users" label="Guests" value={guests} onChange={setGuests} options={asOptions(GUESTS)} />
        <Pill icon="leaf" label="Diet" value={diet} onChange={setDiet} options={DIETS} />
      </div>
    </form>
  );
}
