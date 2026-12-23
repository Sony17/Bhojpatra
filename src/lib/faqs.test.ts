import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  FAQ_PLACEMENTS,
  defaultFaqRecords,
  defaultFaqs,
  isPlacedFaq,
  loadPublicFaqs,
  needsFaqSeed,
  FAQ_SEED_MARKER_ID,
  faqSeedMarker,
  publicFaqs,
  sortFaqs,
} from "./faqDefaults";
import { ensureFaqSeed, validateContent, type ContentRecord } from "./content";
import type { ContentFaq } from "./admin/types";
import { KNOWLEDGE } from "./assistantKnowledge";
import { partnerFaqs as partnerFaqsFromData } from "./data";

const LEGACY: ContentFaq = {
  id: "FQ-01",
  question: "How do I book a caterer?",
  answer: "Choose your occasion…",
  visible: true,
};

describe("FAQ defaults", () => {
  it("has 13 FAQs (4 chat + 5 partner + 4 partners), all bilingual", () => {
    assert.equal(defaultFaqs("chat").length, 4);
    assert.equal(defaultFaqs("partner").length, 5);
    assert.equal(defaultFaqs("partners").length, 4);
    const all = defaultFaqRecords();
    assert.equal(all.length, 13);
    for (const f of all) {
      for (const key of ["question", "questionHi", "answer", "answerHi"] as const) {
        assert.ok(f[key]?.trim(), `${f.id} has ${key}`);
      }
      assert.equal(f.visible, true);
    }
  });

  it("uses stable, unique seed ids", () => {
    const ids = defaultFaqRecords().map((f) => f.id);
    assert.equal(new Set(ids).size, 13);
    assert.ok(ids.includes("FQ-CHAT-1") && ids.includes("FQ-PTR-5") && ids.includes("FQ-PTRS-4"));
  });

  it("keeps the chat price answer's line breaks", () => {
    assert.match(defaultFaqs("chat")[0].answer, /\n/);
  });
});

describe("public FAQ read", () => {
  const rows: ContentFaq[] = [
    LEGACY,
    { id: "a", question: "A", answer: "a", visible: true, placement: "partners", order: 2 },
    { id: "b", question: "B", answer: "b", visible: true, placement: "partners", order: 1 },
    { id: "c", question: "C", answer: "c", visible: false, placement: "partners", order: 0 },
    { id: "d", question: "D", answer: "d", visible: true, placement: "chat", order: 0 },
  ];

  it("returns only visible rows of that place, in order, never legacy rows", () => {
    assert.deepEqual(publicFaqs(rows, "partners").map((f) => f.id), ["b", "a"]);
    for (const p of FAQ_PLACEMENTS) {
      assert.ok(!publicFaqs(rows, p).some((f) => f.id === LEGACY.id));
    }
  });

  it("strips admin-only fields", () => {
    const [f] = publicFaqs(rows, "chat");
    assert.deepEqual(Object.keys(f).sort(), ["answer", "answerHi", "id", "question", "questionHi"]);
  });

  it("is empty when admin hides everything there", () => {
    assert.deepEqual(publicFaqs([rows[3]], "partners"), []);
  });

  it("falls back to the built-in FAQs when the store throws", async () => {
    for (const p of FAQ_PLACEMENTS) {
      const res = await loadPublicFaqs(p, async () => {
        throw new Error("db down");
      });
      assert.equal(res.fallback, true);
      assert.deepEqual(res.items, defaultFaqs(p));
      assert.ok(res.items.length > 0);
    }
  });
});

describe("FAQ seed", () => {
  const legacyRec: ContentRecord = { kind: "faq", ...LEGACY };

  it("seeds the 13 defaults once when only legacy rows exist, leaving them alone", async () => {
    const written: ContentRecord[][] = [];
    const out = await ensureFaqSeed([legacyRec], async (r) => {
      written.push(r);
    });
    assert.equal(written.length, 1);
    // 13 placed defaults + 1 hidden seed marker (no placement, never shown).
    assert.equal(written[0].length, 14);
    assert.equal(written[0].filter((r) => r.kind === "faq" && isPlacedFaq(r)).length, 13);
    assert.ok(written[0].some((r) => r.id === FAQ_SEED_MARKER_ID));
    assert.ok(!written[0].some((r) => r.id === LEGACY.id));
    assert.ok(out.some((r) => r.id === LEGACY.id));
    assert.equal(out.length, 15);
  });

  it("does not re-seed after admin deletes every FAQ (marker remains)", async () => {
    let calls = 0;
    const marker: ContentRecord = { kind: "faq", ...faqSeedMarker() };
    await ensureFaqSeed([legacyRec, marker], async () => {
      calls++;
    });
    assert.equal(calls, 0);
    assert.equal(isPlacedFaq(faqSeedMarker()), false);
  });

  it("is idempotent — skips when placed FAQs already exist", async () => {
    let calls = 0;
    const seeded = await ensureFaqSeed([legacyRec], async () => {});
    await ensureFaqSeed(seeded, async () => {
      calls++;
    });
    assert.equal(calls, 0);
    assert.equal(needsFaqSeed([{ ...LEGACY, id: "x", placement: "chat" }]), false);
  });

  it("does not re-seed after admin deletes some FAQs", async () => {
    let calls = 0;
    const one: ContentRecord = { kind: "faq", ...defaultFaqRecords()[0] };
    await ensureFaqSeed([legacyRec, one], async () => {
      calls++;
    });
    assert.equal(calls, 0);
  });
});

describe("validateContent('faq')", () => {
  const good = {
    question: " How? ",
    questionHi: "कैसे?",
    answer: "Like this.",
    answerHi: "ऐसे।",
    placement: "partner",
    visible: true,
  };

  it("accepts a full bilingual FAQ and trims it", () => {
    const res = validateContent("faq", good);
    assert.equal(res.ok, true);
    assert.equal(res.value?.question, "How?");
    assert.equal(res.value?.placement, "partner");
  });

  it("requires the Hindi question and answer on create, with a bilingual error", () => {
    const noQHi = validateContent("faq", { ...good, questionHi: " " });
    assert.equal(noQHi.ok, false);
    assert.match(noQHi.error ?? "", /हिंदी/);
    assert.equal(validateContent("faq", { ...good, answerHi: undefined }).ok, false);
    assert.match(validateContent("faq", { ...good, question: "" }).error ?? "", /सवाल ज़रूरी है/);
  });

  it("rejects an unknown or missing placement", () => {
    assert.equal(validateContent("faq", { ...good, placement: "home" }).ok, false);
    assert.equal(validateContent("faq", { ...good, placement: undefined }).ok, false);
    assert.equal(validateContent("faq", { placement: "nowhere" }, true).ok, false);
  });

  it("enforces the length limits", () => {
    assert.equal(validateContent("faq", { ...good, question: "q".repeat(201) }).ok, false);
    assert.equal(validateContent("faq", { ...good, answerHi: "a".repeat(1001) }).ok, false);
    assert.equal(validateContent("faq", { ...good, answer: "a".repeat(1000) }).ok, true);
  });

  it("accepts a partial order / visibility update and rejects a bad order", () => {
    assert.deepEqual(validateContent("faq", { order: 3 }, true).value, { order: 3 });
    assert.deepEqual(validateContent("faq", { visible: false }, true).value, { visible: false });
    assert.equal(validateContent("faq", { order: "3" }, true).ok, false);
    assert.equal(validateContent("faq", { order: Infinity }, true).ok, false);
  });
});

// ── Tester additions (iteration 1) ─────────────────────────────────────────

describe("FAQ defaults = today's site content (nothing changes until admin edits)", () => {
  it("chat defaults reuse the old chat questions and KNOWLEDGE[0,1,3,4] answers", () => {
    const chat = defaultFaqs("chat");
    assert.deepEqual(
      chat.map((f) => f.question),
      ["What does it cost?", "Which cities do you serve?", "How does booking work?", "Are your caterers verified?"],
    );
    [0, 1, 3, 4].forEach((kb, i) => {
      assert.equal(chat[i].answer, KNOWLEDGE[kb].answer);
      assert.equal(chat[i].answerHi, KNOWLEDGE[kb].answerHi);
    });
  });

  it("/partner defaults are the partnerFaqs (still re-exported from data.ts)", () => {
    const partner = defaultFaqs("partner");
    assert.equal(partnerFaqsFromData.length, 5);
    partnerFaqsFromData.forEach((f, i) => {
      assert.equal(partner[i].question, f.q);
      assert.equal(partner[i].questionHi, f.qHi);
      assert.equal(partner[i].answer, f.a);
      assert.equal(partner[i].answerHi, f.aHi);
    });
  });

  it("/partners defaults keep the old English and use the approved Hindi draft", () => {
    const p = defaultFaqs("partners");
    assert.deepEqual(
      p.map((f) => f.question),
      ["Does it cost anything to join?", "Who sets my prices?", "How do I get paid?", "Can I list a venue?"],
    );
    assert.equal(p[0].answer, "The joining fee is zero. You can list your business and menu for free.");
    assert.equal(p[0].answerHi, "जॉइनिंग फीस शून्य है। आप अपना बिज़नेस और मेन्यू मुफ़्त में लिस्ट कर सकते हैं।");
    assert.equal(p[3].questionHi, "क्या मैं वेन्यू लिस्ट कर सकता/सकती हूँ?");
  });

  it("Hindi text actually differs from English on all 13 (no copy-paste placeholders)", () => {
    for (const f of defaultFaqRecords()) {
      assert.notEqual(f.questionHi, f.question, f.id);
      assert.notEqual(f.answerHi, f.answer, f.id);
      assert.match(f.questionHi ?? "", /[ऀ-ॿ]/, `${f.id} questionHi is Devanagari`);
      assert.match(f.answerHi ?? "", /[ऀ-ॿ]/, `${f.id} answerHi is Devanagari`);
    }
  });

  it("seed rows are ordered 1..n within each place with the matching id prefix", () => {
    const prefix = { chat: "FQ-CHAT-", partner: "FQ-PTR-", partners: "FQ-PTRS-" } as const;
    for (const p of FAQ_PLACEMENTS) {
      const rows = defaultFaqRecords().filter((r) => r.placement === p);
      assert.deepEqual(rows.map((r) => r.order), rows.map((_, i) => i + 1));
      assert.ok(rows.every((r) => r.id === `${prefix[p]}${r.order}`));
    }
  });

  it("defaultFaqs returns fresh copies (mutating one does not poison the fallback)", () => {
    const a = defaultFaqs("partners");
    a[0].question = "mutated";
    assert.notEqual(defaultFaqs("partners")[0].question, "mutated");
  });
});

describe("public FAQ read — edge cases", () => {
  it("an empty list from a healthy store stays empty (section hidden), not defaults", async () => {
    const hidden: ContentFaq[] = defaultFaqRecords().map((f) => ({ ...f, visible: false }));
    for (const p of FAQ_PLACEMENTS) {
      const res = await loadPublicFaqs(p, async () => hidden);
      assert.equal(res.fallback, false);
      assert.deepEqual(res.items, []);
    }
  });

  it("a healthy store's edits win over the defaults", async () => {
    const rows = defaultFaqRecords().map((f) =>
      f.id === "FQ-PTRS-2" ? { ...f, question: "E2E edited?" } : f,
    );
    const res = await loadPublicFaqs("partners", async () => rows);
    assert.equal(res.items[1].question, "E2E edited?");
    assert.equal(res.items.length, 4);
  });

  it("a row with an unknown placement is never public and not 'placed'", () => {
    const bad = { id: "z", question: "Z", answer: "z", visible: true, placement: "home" } as unknown as ContentFaq;
    assert.equal(isPlacedFaq(bad), false);
    for (const p of FAQ_PLACEMENTS) assert.deepEqual(publicFaqs([bad], p), []);
    assert.equal(needsFaqSeed([bad]), true);
  });

  it("keeps a missing Hindi field undefined so the page can fall back to English", () => {
    const [f] = publicFaqs(
      [{ id: "e", question: "Q", answer: "A", visible: true, placement: "chat", order: 1 }],
      "chat",
    );
    assert.equal(f.questionHi, undefined);
    assert.equal(f.answerHi, undefined);
  });

  it("sortFaqs is stable for ties and does not mutate its input", () => {
    const rows: ContentFaq[] = [
      { id: "1", question: "", answer: "", visible: true, placement: "chat", order: 2 },
      { id: "2", question: "", answer: "", visible: true, placement: "chat", order: 1 },
      { id: "3", question: "", answer: "", visible: true, placement: "chat", order: 2 },
    ];
    assert.deepEqual(sortFaqs(rows).map((r) => r.id), ["2", "1", "3"]);
    assert.deepEqual(rows.map((r) => r.id), ["1", "2", "3"]);
  });
});

describe("validateContent('faq') — edits", () => {
  it("rejects blanking a Hindi field on a partial update", () => {
    assert.equal(validateContent("faq", { questionHi: "  " }, true).ok, false);
    assert.equal(validateContent("faq", { answerHi: "" }, true).ok, false);
  });

  it("trims Hindi text and allows exactly 200-char questions", () => {
    const v = validateContent("faq", { questionHi: "  सवाल  " }, true);
    assert.equal(v.value?.questionHi, "सवाल");
    assert.equal(validateContent("faq", { question: "q".repeat(200) }, true).ok, true);
    assert.equal(validateContent("faq", { questionHi: "क".repeat(201) }, true).ok, false);
  });

  it("keeps line breaks inside answers", () => {
    const v = validateContent("faq", { answer: "Line 1\nLine 2" }, true);
    assert.equal(v.value?.answer, "Line 1\nLine 2");
  });

  it("does not pass unknown fields through", () => {
    const v = validateContent("faq", { visible: true, id: "hijack", kind: "banner", seq: 1 }, true);
    assert.deepEqual(v.value, { visible: true });
  });
});
