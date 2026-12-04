"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useLang } from "@/lib/i18n";
import { useCompareTrayState } from "@/lib/compareTray";
import { useBookingBarState } from "@/lib/bookingBar";
import { Button, Chip } from "@/components/ui";
import { KNOWLEDGE, findAnswer } from "@/lib/assistantKnowledge";
import { CHAT_TOGGLE_EVENT, announceChatState } from "@/lib/chatLauncher";

/* Bhojpatra contact — mirrors the placeholder in the Footer. Swap for the
   real WhatsApp business number later. */
const WHATSAPP_NUMBER = "911234567890";

const waLink = (text: string) =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;

/* Collapsible FAQ shortcuts — tapping one drops the answer straight into chat.
   `kb` indexes into KNOWLEDGE so the answer follows the active language. */
const FAQS: { q: string; qHi: string; kb: number }[] = [
  { q: "What does it cost?", qHi: "इसकी कीमत क्या है?", kb: 0 },
  { q: "Which cities do you serve?", qHi: "आप किन शहरों में सेवा देते हैं?", kb: 1 },
  { q: "How does booking work?", qHi: "बुकिंग कैसे होती है?", kb: 3 },
  { q: "Are your caterers verified?", qHi: "क्या आपके कैटरर वेरिफाइड हैं?", kb: 4 },
];

interface Message {
  from: "bot" | "user";
  text: string;
}

/* ── Callback request ─────────────────────────────────────────────────
   The "Request a callback" view mirrors the in-app help sheet: a phone
   number, a "what do you need help with?" topic, and an optional note.
   The `en` label is the canonical value sent to /api/leads (it must match
   the server's CALLBACK_TOPICS whitelist); `hi` is display-only. */
const CALLBACK_TOPICS: { en: string; hi: string }[] = [
  { en: "Service assistance", hi: "सेवा सहायता" },
  { en: "Daily orders", hi: "रोज़ के ऑर्डर" },
  { en: "Multi occasion order", hi: "कई अवसरों का ऑर्डर" },
  { en: "App guidance", hi: "ऐप मार्गदर्शन" },
  { en: "Rewards & referrals", hi: "रिवॉर्ड्स और रेफरल" },
];

const PHONE_RE = /^[6-9]\d{9}$/;

const GREETING_EN =
  "Namaste! 🙏 I'm the Bhojpatra assistant. Ask me about pricing, occasions, cities or booking — or pick a question below.";
const GREETING_HI =
  "नमस्ते! 🙏 मैं भोजपत्र असिस्टेंट हूँ। मुझसे कीमत, अवसर, शहर या बुकिंग के बारे में पूछें — या नीचे से कोई सवाल चुनें।";

/** Bhojpatra's handi artwork (cream pot with a spoon, /bhoj7.png) — the same
 *  mark as the footer tagline band; the chat launcher's and avatar's icon.
 *  Always sits on the brand red, so the cream art reads as intended. */
function HandiIcon({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/bhoj7-sm.png" alt="" width={177} height={200} loading="lazy" draggable={false} className={`object-contain ${className ?? ""}`} aria-hidden />
  );
}

/** Official WhatsApp glyph. */
function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} fill="currentColor" aria-hidden>
      <path d="M16.04 4C9.93 4 4.98 8.95 4.98 15.06c0 1.95.51 3.86 1.48 5.54L4.9 27.1l6.66-1.74a11 11 0 0 0 5.29 1.35h.01c6.11 0 11.06-4.95 11.06-11.06C27.92 8.95 22.97 4 16.04 4Zm0 20.27h-.01a9.2 9.2 0 0 1-4.68-1.28l-.34-.2-3.95 1.03 1.05-3.85-.22-.35a9.16 9.16 0 0 1-1.41-4.89c0-5.07 4.13-9.2 9.21-9.2 2.46 0 4.77.96 6.51 2.7a9.13 9.13 0 0 1 2.7 6.51c0 5.08-4.13 9.21-9.2 9.21Zm5.05-6.89c-.28-.14-1.64-.81-1.89-.9-.25-.09-.43-.14-.62.14-.18.28-.71.9-.87 1.08-.16.18-.32.21-.6.07-.28-.14-1.17-.43-2.22-1.37-.82-.73-1.38-1.64-1.54-1.92-.16-.28-.02-.43.12-.57.13-.12.28-.32.41-.48.14-.16.18-.28.28-.46.09-.18.05-.35-.02-.49-.07-.14-.62-1.5-.85-2.05-.22-.54-.45-.46-.62-.47l-.53-.01c-.18 0-.48.07-.74.35-.25.28-.96.94-.96 2.3 0 1.36.99 2.67 1.13 2.85.14.18 1.95 2.98 4.73 4.18.66.29 1.18.46 1.58.59.66.21 1.27.18 1.74.11.53-.08 1.64-.67 1.87-1.32.23-.65.23-1.2.16-1.32-.07-.12-.25-.19-.53-.33Z" />
    </svg>
  );
}

/** Phone-handset glyph — used on the "Request a callback" tab. */
function PhoneIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M6.62 10.79a15.53 15.53 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24 11.36 11.36 0 0 0 3.57.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2Z" />
    </svg>
  );
}

export default function FloatingChat() {
  const { lang, t } = useLang();
  const compareTray = useCompareTrayState();
  const bookingBar = useBookingBarState();
  // Lift the floating chat launcher when a sticky dock (compare tray or booking
  // bar) is visible so it stays clear of the CTA button on both mobile & desktop.
  const dockLift = Math.max(
    compareTray.visible ? compareTray.height : 0,
    bookingBar.visible ? bookingBar.height : 0,
  );
  const [isDesktop, setIsDesktop] = useState(false);
  const [launcherPosition, setLauncherPosition] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    width: number;
    height: number;
    moved: boolean;
  } | null>(null);
  const suppressLauncherClick = useRef(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  const [open, setOpen] = useState(false);

  // On phones the launcher lives in the tab bar (centre handi button).
  useEffect(() => {
    const onToggle = () => setOpen((v) => !v);
    window.addEventListener(CHAT_TOGGLE_EVENT, onToggle);
    return () => window.removeEventListener(CHAT_TOGGLE_EVENT, onToggle);
  }, []);
  useEffect(() => announceChatState(open), [open]);

  // ── Keep the launcher off the page's own controls ──────────────────
  // The bubble floats over the page, so a button/link can scroll under it
  // (hero "Explore", footer links…). Plain text that must stay readable can
  // opt in with `data-fab-avoid`. Whenever that happens, lift it
  // the smallest distance that leaves every control fully visible.
  const fabRef = useRef<HTMLDivElement>(null);
  const avoidLiftRef = useRef(0);
  const [avoidLift, setAvoidLift] = useState(0);
  useEffect(() => {
    if (open || launcherPosition) return;
    const GAP = 6;
    const INTERACTIVE =
      "a[href],button,input,select,textarea,[role='button'],[role='tab'],[role='link'],[data-fab-avoid]";
    let raf = 0;
    const measure = () => {
      raf = 0;
      const btn = fabRef.current?.querySelector<HTMLElement>("button[aria-expanded]");
      if (!btn) return;
      const r = btn.getBoundingClientRect();
      // Rect of the bubble at its resting spot. Undo the translate it is
      // showing right now (read live, so a half-finished slide doesn't skew
      // it), then re-apply only the sticky-dock lift.
      const shown = new DOMMatrixReadOnly(getComputedStyle(fabRef.current!).transform).m42;
      const dockShift = dockLift > 0 ? dockLift + 8 : 0;
      const restTop = r.top - shown - dockShift;
      const base = {
        left: r.left,
        right: r.right,
        top: restTop,
        bottom: restTop + r.height,
      };
      const obstacles: DOMRect[] = [];
      document.querySelectorAll<HTMLElement>(INTERACTIVE).forEach((el) => {
        if (fabRef.current?.contains(el)) return;
        const o = el.getBoundingClientRect();
        if (o.width === 0 || o.height === 0) return;
        // Only real controls (buttons, fields, text links). Whole-card links
        // are bigger than any gap, so dodging them would just send the
        // bubble flying up the screen.
        if (o.height > 96) return;
        if (o.right <= base.left - GAP || o.left >= base.right + GAP) return;
        if (o.bottom <= 0 || o.top >= base.bottom + GAP) return;
        // Ignore controls painted underneath something else (closed menus,
        // off-screen carousels) — only what the user can actually see.
        const cx = Math.min(Math.max((o.left + o.right) / 2, 0), window.innerWidth - 1);
        const cy = Math.min(Math.max((o.top + o.bottom) / 2, 0), window.innerHeight - 1);
        const top = document.elementFromPoint(cx, cy);
        if (top && !el.contains(top) && !top.contains(el) && !fabRef.current?.contains(top)) return;
        if (getComputedStyle(el).visibility === "hidden") return;
        obstacles.push(o);
      });
      const clashes = (lift: number) =>
        obstacles.some(
          (o) => o.bottom > base.top - lift - GAP && o.top < base.bottom - lift + GAP,
        );
      // Candidate lifts: resting spot, or just above each obstacle.
      const candidates = [0, ...obstacles.map((o) => base.bottom - o.top + GAP)]
        .filter((l) => l >= 0 && base.top - l >= 80) // stay below the header
        .sort((a, b) => a - b);
      const next = candidates.find((l) => !clashes(l)) ?? 0;
      if (Math.abs(next - avoidLiftRef.current) > 0.5) {
        avoidLiftRef.current = next;
        setAvoidLift(next);
      }
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    schedule();
    const settle = window.setTimeout(schedule, 800);
    document.addEventListener("scroll", schedule, { capture: true, passive: true });
    window.addEventListener("resize", schedule);
    const mo = new MutationObserver(schedule);
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden"] });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.clearTimeout(settle);
      document.removeEventListener("scroll", schedule, { capture: true });
      window.removeEventListener("resize", schedule);
      mo.disconnect();
    };
  }, [open, launcherPosition, dockLift]);
  const [view, setView] = useState<"chat" | "callback">("chat");
  const [messages, setMessages] = useState<Message[]>([
    { from: "bot", text: GREETING_EN },
  ]);
  const [draft, setDraft] = useState("");
  const [faqOpen, setFaqOpen] = useState(false);

  // ── "Request a callback" form ──────────────────────────────────────
  const [phone, setPhone] = useState("");
  const [topic, setTopic] = useState("");
  const [showDesc, setShowDesc] = useState(false);
  const [note, setNote] = useState("");
  const [cbSubmitting, setCbSubmitting] = useState(false);
  const [cbError, setCbError] = useState("");
  const [cbDone, setCbDone] = useState(false);
  const validPhone = PHONE_RE.test(phone);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function submitCallback(e: FormEvent) {
    e.preventDefault();
    if (!validPhone || cbSubmitting) return;
    setCbSubmitting(true);
    setCbError("");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          source: "support-callback",
          topic: topic || undefined,
          note: note.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;
      // Surface the server's specific reason (e.g. an invalid number) instead
      // of a generic failure, matching the promo/contact forms.
      if (!res.ok || !data?.ok) {
        setCbError(
          data?.error ??
            t(
              "Couldn't send your request. Please try again.",
              "आपका अनुरोध नहीं भेजा जा सका। कृपया फिर से प्रयास करें।",
            ),
        );
        return;
      }
      setCbDone(true);
    } catch {
      setCbError(
        t(
          "Couldn't send your request. Please check your connection.",
          "आपका अनुरोध नहीं भेजा जा सका। कृपया अपना कनेक्शन जांचें।",
        ),
      );
    } finally {
      setCbSubmitting(false);
    }
  }

  function resetCallback() {
    setCbDone(false);
    setPhone("");
    setTopic("");
    setNote("");
    setShowDesc(false);
    setCbError("");
  }

  // Keep the latest message in view as the conversation grows.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, open]);

  // Keep the opening greeting in the active language while the chat is still
  // pristine (only the greeting shown). Once the user engages, leave history be.
  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].from === "bot"
        ? [{ from: "bot", text: lang === "hi" ? GREETING_HI : GREETING_EN }]
        : prev,
    );
  }, [lang]);

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    setMessages((prev) => [
      ...prev,
      { from: "user", text: trimmed },
      { from: "bot", text: findAnswer(trimmed, lang) },
    ]);
    setDraft("");
    inputRef.current?.focus();
  }

  function askFaq(faq: { q: string; qHi: string; kb: number }) {
    const k = KNOWLEDGE[faq.kb];
    setMessages((prev) => [
      ...prev,
      { from: "user", text: lang === "hi" ? faq.qHi : faq.q },
      { from: "bot", text: lang === "hi" ? k.answerHi : k.answer },
    ]);
    // Collapse the shortcuts once one is picked so the answer takes focus.
    setFaqOpen(false);
  }

  function startLauncherDrag(e: ReactPointerEvent<HTMLButtonElement>) {
    if (isDesktop || open || e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: rect.left,
      originY: rect.top,
      width: rect.width,
      height: rect.height,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function moveLauncher(e: ReactPointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const deltaX = e.clientX - drag.startX;
    const deltaY = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(deltaX, deltaY) < 5) return;
    drag.moved = true;
    e.preventDefault();

    const edge = 8;
    setLauncherPosition({
      x: Math.min(
        Math.max(edge, drag.originX + deltaX),
        window.innerWidth - drag.width - edge,
      ),
      y: Math.min(
        Math.max(edge, drag.originY + deltaY),
        window.innerHeight - drag.height - edge,
      ),
    });
  }

  function finishLauncherDrag(e: ReactPointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    suppressLauncherClick.current = drag.moved;
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  }

  return (
    <div
      ref={fabRef}
      className="chat-fab fixed bottom-[calc(var(--tab-bar-h)+var(--safe-bottom)+0.6rem)] right-3 z-[60] flex flex-col-reverse items-end gap-3 transition-transform duration-200 ease-out lg:bottom-[1.2rem] lg:right-6"
      style={
        !isDesktop && launcherPosition
          ? {
              left: launcherPosition.x,
              top: launcherPosition.y,
              right: "auto",
              bottom: "auto",
            }
          : dockLift > 0 || avoidLift > 0
          ? {
              transform: `translateY(-${(dockLift > 0 ? dockLift + 8 : 0) + avoidLift}px)`,
            }
          : undefined
      }
    >
      {/* ── Chat panel — scaled to 96% from the launcher's corner. On mobile the
          launcher sits top-right, so the panel grows DOWNWARD from the top-right
          (capped clear of the bottom tab bar); on desktop it sits bottom-right
          and grows up. ── */}
      {open && (
        <div className="animate-rise fixed inset-x-3 bottom-[calc(var(--tab-bar-h)+var(--safe-bottom)+4.5rem)] flex h-[28rem] max-h-[calc(100dvh-var(--tab-bar-h)-var(--safe-bottom)-6rem)] w-auto origin-bottom-right scale-[0.96] flex-col overflow-hidden rounded-hero border border-maroon/8 bg-white shadow-modal [animation-duration:0.25s] sm:left-auto sm:right-3 sm:h-[32rem] sm:w-[22rem] lg:static lg:inset-auto lg:max-h-[calc(100dvh-7rem)]">
          {/* Header */}
          <div className="flex items-center gap-3 bg-maroon px-4 py-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cream/20 text-cream ring-1 ring-cream/40">
              <HandiIcon className="h-6 w-6" />
            </span>
            <div className="flex-1 leading-tight">
              <p className="font-display text-base text-cream">{t("Bhojpatra Assistant", "भोजपत्र असिस्टेंट")}</p>
              <p className="flex items-center gap-1.5 text-xs text-cream/80">
                <span className="h-2 w-2 rounded-full bg-cream" /> {t("Online · replies instantly", "ऑनलाइन · तुरंत जवाब")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("Close chat", "चैट बंद करें")}
              className="flex h-8 w-8 items-center justify-center rounded-full text-cream/80 transition-colors hover:bg-cream/15 hover:text-cream"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          {/* View switch — Chat ⇄ Request a callback */}
          <div className="bg-white px-3 pt-2.5 pb-1">
            <div className="flex rounded-full bg-cream-2 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setView("chat")}
                aria-pressed={view === "chat"}
                className={`flex-1 rounded-full py-1.5 transition-colors ${
                  view === "chat"
                    ? "bg-maroon text-cream shadow-sm"
                    : "text-maroon hover:bg-cream-3"
                }`}
              >
                {t("Chat", "चैट")}
              </button>
              <button
                type="button"
                onClick={() => setView("callback")}
                aria-pressed={view === "callback"}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 transition-colors ${
                  view === "callback"
                    ? "bg-maroon text-cream shadow-sm"
                    : "text-maroon hover:bg-cream-3"
                }`}
              >
                <PhoneIcon className="h-3.5 w-3.5" />
                {t("Ask us to call you", "कॉलबैक चाहिए")}
              </button>
            </div>
          </div>

          {view === "chat" && (
          <>
          {/* Messages */}
          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-surface-beige px-3.5 py-4">
            {messages.map((m, i) => (
              <div key={i} className={m.from === "user" ? "flex justify-end" : "flex justify-start"}>
                <p
                  className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm shadow-sm ${
                    m.from === "user"
                      ? "rounded-br-sm bg-maroon text-cream"
                      : "rounded-bl-sm border border-cream-3 bg-white text-ink"
                  }`}
                >
                  {m.text}
                </p>
              </div>
            ))}
          </div>

          {/* Pinned FAQ quick-replies — stacked above the input, WhatsApp-style.
              Collapsed to a single pill; tapping expands the full list. */}
          <div className="border-t border-cream-3 bg-white px-3 pt-2.5">
            {faqOpen && (
              <div className="animate-rise flex flex-col gap-1.5 pb-2 [animation-duration:0.25s]">
                {FAQS.map((faq) => (
                  <button
                    key={faq.q}
                    type="button"
                    onClick={() => askFaq(faq)}
                    className="rounded-full border border-cream-3 bg-surface-beige px-4 py-2 text-left text-sm text-ink transition-colors hover:border-maroon hover:bg-cream-2"
                  >
                    {lang === "hi" ? faq.qHi : faq.q}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => setFaqOpen((v) => !v)}
              aria-expanded={faqOpen}
              className="flex w-full items-center justify-between rounded-full bg-cream-2 px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-maroon transition-colors hover:bg-cream-3"
            >
              {t("Frequently asked", "अक्सर पूछे जाने वाले")}
              <svg
                viewBox="0 0 24 24"
                className={`h-4 w-4 transition-transform ${faqOpen ? "" : "rotate-180"}`}
                fill="none"
                stroke="currentColor"
                strokeWidth={2.2}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
          </div>

          {/* Input + WhatsApp handoff */}
          <div className="bg-white px-3 pb-3 pt-2.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(draft);
              }}
              className="flex items-center gap-2"
            >
              <input
                ref={inputRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={t("Type your question…", "अपना सवाल लिखें…")}
                aria-label={t("Type your question", "अपना सवाल लिखें")}
                className="min-w-0 flex-1 rounded-full border border-cream-3 bg-surface-beige px-4 py-2.5 text-sm text-ink outline-none placeholder:text-ink-soft focus:border-maroon"
              />
              <button
                type="submit"
                aria-label="Send message"
                disabled={!draft.trim()}
                className="focus-ring flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-maroon text-cream shadow-brand transition-transform hover:scale-105 active:scale-95 disabled:opacity-40"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z" />
                </svg>
              </button>
            </form>
            <a
              href={waLink("Hi Bhojpatra! I'd like help planning my feast booking.")}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 flex items-center justify-center gap-2 text-xs font-semibold text-maroon transition-colors hover:text-maroon-dark"
            >
              <WhatsAppIcon className="h-4 w-4" />
              {t("Prefer to talk? Chat on WhatsApp", "बात करना चाहते हैं? WhatsApp पर चैट करें")}
            </a>
          </div>
          </>
          )}

          {/* ── Request a callback ─────────────────────────────────────── */}
          {view === "callback" && (
            <div className="flex-1 overflow-y-auto bg-surface-beige px-4 py-4">
              {cbDone ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-maroon text-cream">
                    <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 13l4 4L19 7" />
                    </svg>
                  </span>
                  <p className="mt-4 font-display text-lg text-ink">
                    {t("We're on it!", "हो गया!")}
                  </p>
                  <p className="mt-1.5 max-w-[15rem] text-sm text-ink-soft">
                    {t(
                      `We'll call you on +91 ${phone} within 10 minutes.`,
                      `हम आपको +91 ${phone} पर 10 मिनट के भीतर कॉल करेंगे।`,
                    )}
                  </p>
                  <Button
                    variant="secondary"
                    onClick={resetCallback}
                    className="mt-5"
                  >
                    {t("Ask for another call", "एक और कॉल माँगें")}
                  </Button>
                </div>
              ) : (
                <form onSubmit={submitCallback} className="space-y-4">
                  <div>
                    <h3 className="font-display text-lg text-ink">
                      {t("Need help?", "मदद चाहिए?")}
                    </h3>
                    <p className="mt-1 text-sm text-ink-soft">
                      {t(
                        "Tell us what's blocking you — we'll call within 10 mins.",
                        "बताएं क्या रुकावट है — हम 10 मिनट में कॉल करेंगे।",
                      )}
                    </p>
                  </div>

                  {/* Phone */}
                  <div>
                    <label
                      htmlFor="cb-phone"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-soft"
                    >
                      {t("We'll call you on", "हम आपको इस नंबर पर कॉल करेंगे")}
                    </label>
                    <div className="flex items-center overflow-hidden rounded-control border border-cream-3 bg-white focus-within:border-maroon focus-within:ring-2 focus-within:ring-maroon/25">
                      <span className="pl-3.5 pr-2 text-sm font-semibold text-ink-soft">+91</span>
                      <input
                        id="cb-phone"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) =>
                          setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                        }
                        placeholder={t("10-digit mobile number", "10 अंकों का मोबाइल नंबर")}
                        aria-label={t("Your mobile number", "आपका मोबाइल नंबर")}
                        className="min-w-0 flex-1 bg-transparent py-2.5 pr-3.5 text-sm text-ink outline-none placeholder:text-ink-soft"
                      />
                    </div>
                  </div>

                  {/* Topic */}
                  <div className="rounded-2xl border border-cream-3 bg-white p-3.5">
                    <p className="mb-2.5 text-sm font-semibold text-ink">
                      {t("What do you need help with?", "आपको किसमें मदद चाहिए?")}
                    </p>
                    <div className="no-scrollbar -mx-3.5 flex flex-nowrap items-center gap-2 overflow-x-auto px-3.5 md:mx-0 md:flex-wrap md:px-0">
                      {CALLBACK_TOPICS.map((tp) => {
                        const active = topic === tp.en;
                        return (
                          <Chip
                            key={tp.en}
                            selected={active}
                            onClick={() => setTopic(active ? "" : tp.en)}
                            className="shrink-0 whitespace-nowrap"
                          >
                            {lang === "hi" ? tp.hi : tp.en}
                          </Chip>
                        );
                      })}
                    </div>
                  </div>

                  {/* Optional description */}
                  {showDesc ? (
                    <textarea
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      rows={3}
                      maxLength={500}
                      placeholder={t("Tell us a little more (optional)", "थोड़ा और बताएं (वैकल्पिक)")}
                      aria-label={t("Description", "विवरण")}
                      className="w-full resize-none rounded-control border border-cream-3 bg-white px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-soft focus:border-maroon focus:ring-2 focus:ring-maroon/25"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowDesc(true)}
                      className="flex items-center gap-1.5 text-sm font-semibold text-maroon transition-colors hover:text-maroon-dark"
                    >
                      <span className="text-base leading-none">+</span>
                      {t("Add a note", "नोट जोड़ें")}
                    </button>
                  )}

                  {cbError && (
                    <p
                      role="alert"
                      className="rounded-control border border-maroon/30 bg-cream-2 px-3.5 py-2.5 text-sm text-maroon"
                    >
                      {cbError}
                    </p>
                  )}

                  <Button
                    type="submit"
                    fullWidth
                    size="lg"
                    loading={cbSubmitting}
                    disabled={!validPhone}
                  >
                    {cbSubmitting
                      ? t("Sending…", "भेजा जा रहा है…")
                      : t("Call me back", "मुझे कॉल करें")}
                  </Button>
                </form>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── Launcher bubble ─────────────────────────────────────────── */}
      <div className={"hidden lg:block " + (open ? "" : "animate-float lg:animate-none")}>
        <button
          type="button"
          onClick={() => {
            if (suppressLauncherClick.current) {
              suppressLauncherClick.current = false;
              return;
            }
            setOpen((v) => !v);
          }}
          onPointerDown={startLauncherDrag}
          onPointerMove={moveLauncher}
          onPointerUp={finishLauncherDrag}
          onPointerCancel={finishLauncherDrag}
          aria-expanded={open}
          aria-label={open ? t("Close chat", "चैट बंद करें") : t("Chat with Bhojpatra", "भोजपत्र से चैट करें")}
          className="relative flex h-[2.7rem] w-[2.7rem] cursor-grab touch-none items-center justify-center rounded-2xl bg-maroon text-cream shadow-[0_8px_24px_rgba(185,32,37,0.45)] ring-2 ring-cream transition-transform hover:scale-105 active:cursor-grabbing active:scale-95 sm:h-[2.8rem] sm:w-[2.8rem] lg:cursor-pointer"
        >
          {!open && <span className="absolute inset-0 animate-ping rounded-2xl bg-maroon/40" />}
          {open ? (
            <svg viewBox="0 0 24 24" className="relative h-4 w-4 sm:h-[1.2rem] sm:w-[1.2rem]" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          ) : (
            <HandiIcon className="relative h-[1.85rem] w-[1.85rem] sm:h-[2rem] sm:w-[2rem]" />
          )}
        </button>
      </div>
    </div>
  );
}
