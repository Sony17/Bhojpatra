"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight } from "@/components/icons";

/**
 * Sideways row of big circle links: ~3½ visible on phones (swipe), 5 on
 * desktop with prev/next buttons that appear only when there's more to see.
 */
export default function CircleRail({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () =>
      setEdge({
        start: el.scrollLeft <= 4,
        end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
      });
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const page = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  const btn =
    "focus-ring absolute top-[38%] z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-cream bg-white text-maroon shadow-card transition hover:bg-maroon hover:text-white lg:flex";

  return (
    <div className="relative">
      <div
        ref={ref}
        className="-mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:gap-6 lg:mx-0 lg:gap-8 lg:px-0 lg:scroll-px-0 [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
      {!edge.start && (
        <button type="button" aria-label="Previous" onClick={() => page(-1)} className={`${btn} -left-5`}>
          <ArrowRight className="h-4 w-4 rotate-180" />
        </button>
      )}
      {!edge.end && (
        <button type="button" aria-label="Next" onClick={() => page(1)} className={`${btn} -right-5`}>
          <ArrowRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
