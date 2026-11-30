"use client";

import { useEffect } from "react";

/**
 * Scroll-in motion for a long marketing page, with no per-section markup.
 *
 * On mount it finds every top-level <section> inside `scope` (skipping the
 * hero, which has its own entrance), marks it `data-reveal`, and marks the
 * cards inside it — `ul > li` and the children of `grid-cols-*` grids — as
 * `data-reveal-item` with a staggered delay. An IntersectionObserver adds
 * `is-in` once each one scrolls into view, and it stays revealed.
 *
 * The hidden starting state only applies after `reveal-on` is set on the
 * scope, so without JS (or with reduced motion) everything is simply visible.
 * Styles live in globals.css (search "Scroll reveal").
 */
export default function ScrollReveal({ scope = ".chandan-page", skip = "#home" }: { scope?: string; skip?: string }) {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;
    const root = document.querySelector<HTMLElement>(scope);
    const main = root?.querySelector("main");
    if (!root || !main) return;

    const sections = [...main.querySelectorAll<HTMLElement>("section")].filter(
      (s) => !s.matches(skip) && !s.parentElement?.closest("main section"),
    );
    const targets: HTMLElement[] = [];
    for (const s of sections) {
      // Already on screen at load (e.g. a short viewport): leave it alone so
      // nothing visible blinks out and back in.
      if (s.getBoundingClientRect().top < window.innerHeight * 0.9) continue;
      s.setAttribute("data-reveal", "");
      targets.push(s);
      const items = s.querySelectorAll<HTMLElement>(':scope ul > li, :scope div[class*="grid-cols"] > *');
      items.forEach((el) => {
        const siblings = el.parentElement ? [...el.parentElement.children] : [el];
        const i = Math.min(siblings.indexOf(el), 6);
        el.setAttribute("data-reveal-item", "");
        el.style.setProperty("--reveal-delay", `${140 + i * 70}ms`);
      });
    }
    if (!targets.length) return;
    root.classList.add("reveal-on");

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.06 },
    );
    targets.forEach((t) => io.observe(t));

    return () => {
      io.disconnect();
      root.classList.remove("reveal-on");
      targets.forEach((t) => {
        t.removeAttribute("data-reveal");
        t.classList.remove("is-in");
        t.querySelectorAll<HTMLElement>("[data-reveal-item]").forEach((el) => {
          el.removeAttribute("data-reveal-item");
          el.style.removeProperty("--reveal-delay");
        });
      });
    };
  }, [scope, skip]);

  return null;
}
