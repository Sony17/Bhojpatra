"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

// Short on purpose: the splash sits on top of a page that is already ready.
const FADE_MS = 400;
const REMOVE_MS = 800;

/**
 * Brand splash on the first page load of a session. React timers remove it
 * shortly after hydration; CSS `site-loader-auto-hide` still fades it out if
 * the client bundle never runs. Later loads (html.splash-seen) skip it.
 */
export default function SiteLoader() {
  const [done, setDone] = useState(false);
  const [removed, setRemoved] = useState(false);

  useEffect(() => {
    try {
      sessionStorage.setItem("bp-splash-seen", "1");
    } catch {}
    // Already hidden by CSS on later loads: just drop it from the DOM.
    const seen = document.documentElement.classList.contains("splash-seen");
    // The home hero's entrance waits (paused) under the splash; release it
    // as the splash starts to fade so the visitor actually sees it.
    const release = () => document.documentElement.classList.remove("hero-hold");
    const fade = window.setTimeout(() => {
      setDone(true);
      release();
    }, seen ? 0 : FADE_MS);
    const drop = window.setTimeout(() => setRemoved(true), seen ? 0 : REMOVE_MS);
    return () => {
      window.clearTimeout(fade);
      window.clearTimeout(drop);
      release();
    };
  }, []);

  if (removed) return null;

  return (
    <div
      id="site-loader"
      className={`site-loader${done ? " is-done" : ""}`}
      aria-hidden
      onAnimationEnd={(e) => {
        if (e.animationName === "site-loader-auto-hide") setRemoved(true);
      }}
      onTransitionEnd={(e) => {
        if (done && e.propertyName === "opacity") setRemoved(true);
      }}
    >
      <div className="site-loader__art">
        {/* next/image: a resized WebP/AVIF instead of the 139 KB PNG. */}
        <Image
          src="/bhojpatra-loader.png"
          alt=""
          width={493}
          height={506}
          sizes="(max-width: 550px) 60vw, 330px"
          loading="eager"
          fetchPriority="high"
          className="site-loader__logo"
        />
        <div className="site-loader__dots">
          <span />
          <span />
          <span />
        </div>
      </div>
    </div>
  );
}
