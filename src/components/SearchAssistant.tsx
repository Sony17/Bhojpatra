"use client";

import Link from "next/link";
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { headerNavLinks } from "@/lib/data";
import { useLang, type Lang } from "@/lib/i18n";

/* ── Search + AI assistant overlay ────────────────────────────────────
   Opens from the header search icon (or Ctrl/⌘ K). Typing shows matching
   pages instantly; pressing Enter (or tapping "Ask") sends the question to
   /api/assistant, which streams an answer. The mic dictates the question
   and the answer is read back aloud. Portalled to <body> so the hero's
   stacking context can't trap it under the header. */

interface PageHit {
  title: string;
  titleHi: string;
  subtitle: string;
  subtitleHi: string;
  href: string;
  section: string;
  sectionHi: string;
}

const PAGES: PageHit[] = headerNavLinks.flatMap((l) =>
  (l.items ?? []).map((i) => ({
    title: i.title,
    titleHi: i.titleHi ?? i.title,
    subtitle: i.subtitle ?? "",
    subtitleHi: i.subtitleHi ?? i.subtitle ?? "",
    href: i.href,
    section: l.label,
    sectionHi: l.labelHi,
  })),
);

const POPULAR_HREFS = ["/vendors", "/book/stall", "/venues", "/baina-box"];

const SUGGESTIONS: { en: string; hi: string }[] = [
  { en: "Caterers for 200 guests in Lucknow", hi: "लखनऊ में 200 मेहमानों के लिए कैटरर" },
  { en: "What does a Gold package include?", hi: "गोल्ड पैकेज में क्या शामिल है?" },
  { en: "How do I book a single food stall?", hi: "सिंगल फूड स्टॉल कैसे बुक करें?" },
  { en: "Baina box ideas for a wedding", hi: "शादी के लिए बैना बॉक्स आइडिया" },
];

interface Message {
  role: "user" | "assistant";
  content: string;
}

/* ── Minimal Web Speech API typings (not in every lib.dom) ── */
interface SpeechResultEvent {
  results: ArrayLike<{ 0: { transcript: string } }>;
}
interface Recognizer {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognizerCtor = new () => Recognizer;

function getRecognizer(): RecognizerCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognizerCtor;
    webkitSpeechRecognition?: RecognizerCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Strip link markup so the voice reads "Explore Caterers", not the URL. */
function plainText(text: string) {
  return text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*_`#]/g, "");
}

function speak(text: string, lang: Lang) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(plainText(text));
  u.lang = lang === "hi" ? "hi-IN" : "en-IN";
  window.speechSynthesis.speak(u);
}

/** Render the assistant's [label](/path) links as in-app links. */
function RichText({ text, onNavigate }: { text: string; onNavigate: () => void }) {
  const parts: ReactNode[] = [];
  const re = /\[([^\]]+)\]\((\/[^)\s]*)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push(
      <Link
        key={m.index}
        href={m[2]}
        onClick={onNavigate}
        className="font-semibold text-maroon underline decoration-maroon/40 underline-offset-2 hover:decoration-maroon"
      >
        {m[1]}
      </Link>,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts.map((p, i) => <Fragment key={i}>{p}</Fragment>)}</>;
}

function SearchGlyph({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function MicGlyph({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  );
}

function SparkGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M12 2l1.8 5.6L19.5 9.5l-5.7 1.9L12 17l-1.8-5.6L4.5 9.5l5.7-1.9L12 2zM19 15l.9 2.6 2.6.9-2.6.9L19 22l-.9-2.6-2.6-.9 2.6-.9L19 15z" />
    </svg>
  );
}

function SpeakerGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 5 6 9H3v6h3l5 4V5z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
    </svg>
  );
}

export default function SearchAssistant({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { lang, t } = useLang();
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceReplies, setVoiceReplies] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const recognizerRef = useRef<Recognizer | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const transcriptRef = useRef("");

  // Focus the field, lock page scroll, and close on Escape while open.
  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => inputRef.current?.focus(), 30);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(id);
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
      recognizerRef.current?.abort();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, [open, onClose]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const hits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PAGES.filter((p) => POPULAR_HREFS.includes(p.href));
    const words = q.split(/\s+/);
    return PAGES.filter((p) => {
      const hay = `${p.title} ${p.titleHi} ${p.subtitle} ${p.subtitleHi} ${p.section} ${p.sectionHi}`.toLowerCase();
      return words.some((w) => w.length > 1 && hay.includes(w));
    }).slice(0, 5);
  }, [query]);

  const ask = useCallback(
    async (question: string, viaVoice = false) => {
      const text = question.trim();
      if (!text || busy) return;
      const history: Message[] = [...messages, { role: "user", content: text }];
      setMessages([...history, { role: "assistant", content: "" }]);
      setQuery("");
      setBusy(true);
      const speakIt = viaVoice || voiceReplies;
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      let answer = "";
      try {
        const res = await fetch("/api/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: history, lang }),
          signal: ctrl.signal,
        });
        if (!res.ok || !res.body) throw new Error(String(res.status));
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          answer += decoder.decode(value, { stream: true });
          setMessages([...history, { role: "assistant", content: answer }]);
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        answer = t(
          "Sorry, I couldn't reach the assistant just now. Please try again in a moment.",
          "माफ़ कीजिए, अभी असिस्टेंट से जुड़ नहीं पाए। थोड़ी देर में फिर कोशिश करें।",
        );
        setMessages([...history, { role: "assistant", content: answer }]);
      } finally {
        setBusy(false);
        abortRef.current = null;
      }
      if (speakIt && answer) speak(answer, lang);
    },
    [busy, messages, voiceReplies, lang, t],
  );

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void ask(query);
  }

  function toggleMic() {
    if (listening) {
      recognizerRef.current?.stop();
      return;
    }
    const Ctor = getRecognizer();
    if (!Ctor) return;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    const rec = new Ctor();
    rec.lang = lang === "hi" ? "hi-IN" : "en-IN";
    rec.interimResults = true;
    rec.continuous = false;
    transcriptRef.current = "";
    rec.onresult = (e) => {
      let text = "";
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
      transcriptRef.current = text;
      setQuery(text);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => {
      setListening(false);
      recognizerRef.current = null;
      const said = transcriptRef.current.trim();
      if (said) void ask(said, true);
    };
    recognizerRef.current = rec;
    setListening(true);
    rec.start();
  }

  function close() {
    abortRef.current?.abort();
    onClose();
  }

  if (!open || typeof document === "undefined") return null;

  const hasChat = messages.length > 0;
  // Only rendered after a click, so reading `window` here is hydration-safe.
  const micSupported = getRecognizer() !== null;

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex justify-center bg-black/45 backdrop-blur-sm sm:items-start sm:px-4 sm:pt-[8vh]"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("Search and assistant", "खोज और असिस्टेंट")}
        className="animate-fade flex h-full w-full flex-col overflow-hidden bg-white shadow-[0_24px_60px_rgba(0,0,0,0.25)] sm:h-auto sm:max-h-[80vh] sm:max-w-[680px] sm:rounded-[22px]"
      >
        {/* ── Search / ask field ── */}
        <form onSubmit={onSubmit} className="flex items-center gap-2 border-b border-maroon/10 px-3 py-3 sm:px-4">
          <span className="pl-1 text-maroon">
            <SearchGlyph />
          </span>
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            enterKeyHint="send"
            aria-label={t("Search or ask anything", "कुछ भी खोजें या पूछें")}
            placeholder={
              listening
                ? t("Listening…", "सुन रहे हैं…")
                : t("Search or ask anything…", "कुछ भी खोजें या पूछें…")
            }
            className="min-w-0 flex-1 bg-transparent py-2 text-[16px] text-ink outline-none placeholder:text-ink/45 [&::-webkit-search-cancel-button]:appearance-none"
          />
          {micSupported && (
            <button
              type="button"
              onClick={toggleMic}
              aria-pressed={listening}
              aria-label={listening ? t("Stop listening", "सुनना बंद करें") : t("Ask by voice", "बोलकर पूछें")}
              className={
                "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-maroon " +
                (listening ? "bg-maroon text-white" : "text-maroon hover:bg-cream/60")
              }
            >
              {listening && <span aria-hidden="true" className="absolute inset-0 animate-ping rounded-full bg-maroon/40" />}
              <MicGlyph className="relative h-5 w-5" />
            </button>
          )}
          <button
            type="submit"
            disabled={!query.trim() || busy}
            aria-label={t("Ask the assistant", "असिस्टेंट से पूछें")}
            className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-maroon px-3 text-[14px] sm:px-4 font-semibold text-white transition-opacity disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon"
          >
            <SparkGlyph />
            <span className="hidden sm:inline">{t("Ask", "पूछें")}</span>
          </button>
          <button
            type="button"
            onClick={close}
            aria-label={t("Close", "बंद करें")}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink/60 hover:bg-cream/60 hover:text-maroon focus-visible:outline-2 focus-visible:outline-maroon"
          >
            <span aria-hidden="true" className="text-2xl leading-none">×</span>
          </button>
        </form>

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {/* ── Conversation with the assistant ── */}
          {hasChat && (
            <div className="mb-5 space-y-3" aria-live="polite">
              {messages.map((m, i) =>
                m.role === "user" ? (
                  <div key={i} className="flex justify-end">
                    <p className="max-w-[85%] rounded-[18px] rounded-br-md bg-maroon px-4 py-2.5 text-[14.5px] text-white">
                      {m.content}
                    </p>
                  </div>
                ) : (
                  <div key={i} className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cream text-maroon">
                      <SparkGlyph />
                    </span>
                    <div className="max-w-[85%] rounded-[18px] rounded-tl-md bg-cream/40 px-4 py-2.5 text-[14.5px] leading-relaxed text-ink">
                      {m.content ? (
                        <p className="whitespace-pre-line">
                          <RichText text={m.content} onNavigate={close} />
                        </p>
                      ) : (
                        <span className="inline-flex gap-1 py-1" aria-label={t("Thinking", "सोच रहे हैं")}>
                          <span className="h-2 w-2 animate-bounce rounded-full bg-maroon/60" />
                          <span className="h-2 w-2 animate-bounce rounded-full bg-maroon/60 [animation-delay:120ms]" />
                          <span className="h-2 w-2 animate-bounce rounded-full bg-maroon/60 [animation-delay:240ms]" />
                        </span>
                      )}
                      {m.content && !(busy && i === messages.length - 1) && (
                        <button
                          type="button"
                          onClick={() => speak(m.content, lang)}
                          className="mt-1.5 flex items-center gap-1 text-[12px] font-semibold text-maroon/80 hover:text-maroon"
                        >
                          <SpeakerGlyph className="h-3.5 w-3.5" />
                          {t("Listen", "सुनें")}
                        </button>
                      )}
                    </div>
                  </div>
                ),
              )}
            </div>
          )}

          {/* ── Ask row for what's being typed ── */}
          {query.trim() && (
            <button
              type="button"
              onClick={() => void ask(query)}
              disabled={busy}
              className="mb-4 flex w-full items-center gap-3 rounded-2xl border border-maroon/15 bg-cream/30 px-4 py-3 text-left transition-colors hover:border-maroon/35 disabled:opacity-50"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-maroon text-white">
                <SparkGlyph />
              </span>
              <span className="min-w-0">
                <span className="block text-[12px] font-semibold uppercase tracking-wide text-maroon">
                  {t("Ask the Bhojpatra assistant", "भोजपत्र असिस्टेंट से पूछें")}
                </span>
                <span className="block truncate text-[15px] text-ink">“{query.trim()}”</span>
              </span>
            </button>
          )}

          {/* ── Suggested questions (before the first question) ── */}
          {!hasChat && !query.trim() && (
            <section className="mb-5">
              <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-ink/55">
                {t("Try asking", "ऐसे पूछें")}
              </p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s.en}
                    type="button"
                    onClick={() => void ask(lang === "hi" ? s.hi : s.en)}
                    className="rounded-full border border-maroon/15 bg-white px-3.5 py-2 text-[13.5px] text-ink transition-colors hover:border-maroon/40 hover:bg-cream/40"
                  >
                    {lang === "hi" ? s.hi : s.en}
                  </button>
                ))}
              </div>
              {micSupported && (
                <p className="mt-3 flex items-center gap-1.5 text-[13px] text-ink/60">
                  <MicGlyph className="h-4 w-4 text-maroon" />
                  {t("Tap the mic to ask out loud — we'll answer out loud too.", "माइक दबाकर बोलकर पूछें — जवाब भी सुनाई देगा।")}
                </p>
              )}
            </section>
          )}

          {/* ── Page results ── */}
          {hits.length > 0 && (
            <section>
              <p className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-ink/55">
                {query.trim() ? (
                  t("Pages", "पेज")
                ) : (
                  <>
                    {/* Trending arrow — the only label on phones; desktop adds the word. */}
                    <svg
                      viewBox="0 0 24 24"
                      className="h-4 w-4 text-maroon"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      role="img"
                      aria-label={t("Trending", "ट्रेंडिंग")}
                    >
                      <polyline points="3 17 9 11 13 15 21 7" />
                      <polyline points="15 7 21 7 21 13" />
                    </svg>
                    <span className="hidden lg:inline" aria-hidden="true">
                      {t("Trending", "ट्रेंडिंग")}
                    </span>
                  </>
                )}
              </p>
              <ul className="divide-y divide-maroon/10 overflow-hidden rounded-2xl border border-maroon/10">
                {hits.map((p) => (
                  <li key={p.href + p.title}>
                    <Link
                      href={p.href}
                      onClick={close}
                      className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-cream/35"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cream/60 text-maroon">
                        <SearchGlyph className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14.5px] font-semibold text-ink">
                          {lang === "hi" ? p.titleHi : p.title}
                        </span>
                        <span className="block truncate text-[12.5px] text-ink/60">
                          {lang === "hi" ? p.sectionHi : p.section} · {lang === "hi" ? p.subtitleHi : p.subtitle}
                        </span>
                      </span>
                      <span aria-hidden="true" className="text-maroon/60">→</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* ── Footer: voice replies toggle ── */}
        <div className="flex items-center justify-between gap-3 border-t border-maroon/10 px-4 py-2.5 text-[12.5px] text-ink/60 sm:px-5">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={voiceReplies}
              onChange={(e) => setVoiceReplies(e.target.checked)}
              className="h-4 w-4 accent-maroon"
            />
            {t("Read answers aloud", "जवाब बोलकर सुनाएं")}
          </label>
          <span className="hidden sm:inline">
            {t("Enter to ask · Esc to close", "पूछने के लिए Enter · बंद करने के लिए Esc")}
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
