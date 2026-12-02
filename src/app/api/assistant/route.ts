import Anthropic from "@anthropic-ai/sdk";
import { headerNavLinks } from "@/lib/data";
import { KNOWLEDGE, findAnswer } from "@/lib/assistantKnowledge";

export const dynamic = "force-dynamic";

const MODEL = "claude-opus-5-5";
const MAX_TURNS = 12;
const MAX_CHARS = 1200;

/* The site map the assistant may link to — built from the header menus so
   it never points at a page that doesn't exist. */
const SITE_MAP = headerNavLinks
  .flatMap((l) => [
    `- ${l.label}: ${l.href}`,
    ...(l.items ?? []).map((i) => `  - ${i.title} (${i.subtitle}): ${i.href}`),
  ])
  .join("\n");

const FACTS = KNOWLEDGE.map((k) => `- ${k.answer.replace(/\n+/g, " ")}`).join("\n");

const SYSTEM = `You are the Bhojpatra assistant, inside the search bar of bhojpatra, an Indian feast booking platform (caterers, single food stalls, venues, Baina boxes and gift hampers, and event essentials).

Help visitors find what they need and answer their questions. Keep replies short: two to four sentences, plain text, no markdown headings or tables. Reply in the language the visitor writes in (English, Hindi, or Hinglish).

When a page on the site would help, link it as a relative path from this site map, written like [Explore Caterers](/vendors). Only use paths from this list:
${SITE_MAP}

Facts you can rely on:
${FACTS}

If you don't know something specific (a vendor's exact availability, a final quote, the status of someone's order), say so and suggest the relevant page, or the WhatsApp/callback help in the chat button at the bottom of the screen. Never invent prices, vendors, or policies.`;

type Turn = { role: "user" | "assistant"; content: string };

function cleanHistory(raw: unknown): Turn[] | null {
  if (!Array.isArray(raw)) return null;
  const turns = raw
    .filter(
      (m): m is Turn =>
        !!m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim() !== "",
    )
    .slice(-MAX_TURNS)
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }));
  // The conversation must start with the visitor and end on their question.
  while (turns.length && turns[0].role !== "user") turns.shift();
  if (!turns.length || turns[turns.length - 1].role !== "user") return null;
  return turns;
}

function textResponse(text: string, mode: "ai" | "basic") {
  return new Response(text, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "X-Assistant-Mode": mode },
  });
}

// POST /api/assistant → { messages: [{role, content}], lang } → streamed text.
// With no ANTHROPIC_API_KEY set, it answers from the scripted knowledge base.
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }
  const messages = cleanHistory(body.messages);
  if (!messages) {
    return Response.json({ error: "Please type a question." }, { status: 400 });
  }
  const lang = body.lang === "hi" ? "hi" : "en";
  const question = messages[messages.length - 1].content;

  if (!process.env.ANTHROPIC_API_KEY) {
    return textResponse(findAnswer(question, lang), "basic");
  }

  const client = new Anthropic();
  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 2048,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low" },
    system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
    messages,
  });

  const encoder = new TextEncoder();
  const body$ = new ReadableStream<Uint8Array>({
    async start(controller) {
      let sent = false;
      stream.on("text", (delta) => {
        sent = true;
        controller.enqueue(encoder.encode(delta));
      });
      try {
        const final = await stream.finalMessage();
        if (!sent || final.stop_reason === "refusal") {
          controller.enqueue(encoder.encode(sent ? "" : findAnswer(question, lang)));
        }
      } catch (error) {
        if (error instanceof Anthropic.APIError) {
          console.error(`[assistant] API error ${error.status}:`, error.message);
        } else {
          console.error("[assistant]", error);
        }
        if (!sent) controller.enqueue(encoder.encode(findAnswer(question, lang)));
      } finally {
        controller.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(body$, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Assistant-Mode": "ai",
    },
  });
}
