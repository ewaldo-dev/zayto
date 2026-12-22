import { SentenceRow, WordRow } from "../../../src/db/schema";
import { planAnchorGuidedBatch } from "../../../src/engine/anchorBatchPlanner";
import { SentenceWordLink } from "../../../src/engine/dialogueSelector";

function makeWord(id: string, lat: string, priorityTier = 2): WordRow {
  return {
    id,
    lessonId: "lesson_03_slomo",
    sourceSection: "1.3",
    suraytLat: lat,
    suraytLatSearch: lat.toLowerCase(),
    suraytSerto: "ܫܠܳܡܐ",
    suraytSertoUnvocalized: "ܫܠܡܐ",
    rootRadicals: null,
    partOfSpeech: "noun",
    gender: null,
    pluralLat: null,
    pluralSerto: null,
    translationNl: lat,
    translationEn: lat,
    translationDe: lat,
    audioUrl: `${id}.mp3`,
    audioAltUrl: null,
    audioVerified: 1,
    audioLocal: null,
    cefrLevel: "A1",
    category: "alledaags",
    priorityTier,
  };
}

function makeSentence(id: string, lat: string, buildChunksJson: string | null = null): SentenceRow {
  return {
    id,
    lessonId: "lesson_03_slomo",
    sourceSection: "1.3",
    suraytLat: lat,
    suraytSerto: "ܫܠܳܡܐ ܐܳܢܐ ܐܷܫܡܝ ܐܰܦܪܶܡ ܝܐ.",
    suraytSertoUnvocalized: "ܫܠܡܐ ܐܢܐ ܐܫܡܝ ܐܦܪܡ ܝܐ",
    translationNl: "Vertaling",
    translationEn: "Translation",
    translationDe: "Uebersetzung",
    cefrLevel: "A1",
    category: "dialoog",
    audioUrl: `${id}.mp3`,
    audioAltUrl: null,
    audioVerified: 1,
    audioLocal: null,
    wordTokensJson: JSON.stringify(lat.toLowerCase().split(/\s+/)),
    sentenceKind: "conversation",
    audioBytes: 9000,
    buildChunksJson,
    sourceOrder: 0,
  };
}

describe("planAnchorGuidedBatch", () => {
  test("selects missing core words of the best unlockable anchor sentence into a 4-word batch", () => {
    const words = [
      makeWord("w1", "alpha", 1),
      makeWord("w2", "beta", 1),
      makeWord("w3", "gamma", 1),
      makeWord("w4", "delta", 1),
      makeWord("w5", "tawwo", 1),
      makeWord("w6", "ste", 1),
    ];
    const unlearned = words.map((w, idx) => ({ word: w, orderIndex: idx + 1 }));
    const anchor = makeSentence(
      "s_anchor",
      "U Gabriyel ste tawwo yo.",
      JSON.stringify([
        { serto: "ܐܘ ܓܰܒܪܝـܝܶܠ", latin: "u Gabriyel" },
        { serto: "ܣܬܶܐ", latin: "ste" },
        { serto: "ܛܰܘܘܐ", latin: "tawwo" },
        { serto: "ܝܐ", latin: "yo" },
      ])
    );
    const links: Record<string, SentenceWordLink[]> = {
      s_anchor: [
        { tokenNorm: "ste", wordId: "w6", isCore: true },
        { tokenNorm: "tawwo", wordId: "w5", isCore: true },
      ],
    };

    const plan = planAnchorGuidedBatch({
      unlearned,
      learned: [],
      priorKnownWordIds: [],
      dialogueSentences: [anchor],
      sentenceWordLinks: links,
      sentenceSrsStates: {},
    });

    expect(plan.anchorSentenceId).toBe("s_anchor");
    expect(plan.batchWords).toHaveLength(4);
    const batchIds = plan.batchWords.map((w) => w.id);
    expect(batchIds).toContain("w5");
    expect(batchIds).toContain("w6");
    // Remaining 2 slots filled in priority_tier, order_index order
    expect(batchIds).toContain("w1");
    expect(batchIds).toContain("w2");
  });

  test("expands batch to 5 words when anchor sentence needs exactly 5 unlearned core words", () => {
    const words = [
      makeWord("w1", "one", 1),
      makeWord("w2", "two", 1),
      makeWord("w3", "three", 1),
      makeWord("w4", "four", 1),
      makeWord("w5", "five", 1),
      makeWord("w6", "six", 1),
    ];
    const unlearned = words.map((w, idx) => ({ word: w, orderIndex: idx + 1 }));
    const anchor = makeSentence(
      "s_five",
      "one two three four five",
      JSON.stringify([
        { serto: "ܚܰܕ", latin: "one" },
        { serto: "ܬܪܶܝ", latin: "two" },
        { serto: "ܬܠܳܬܐ", latin: "three" },
        { serto: "ܐܰܪܒܥܐ", latin: "four" },
        { serto: "ܚܰܡܫܐ", latin: "five" },
      ])
    );
    const links: Record<string, SentenceWordLink[]> = {
      s_five: ["w1", "w2", "w3", "w4", "w5"].map((wid, i) => ({
        tokenNorm: `tok${i}`,
        wordId: wid,
        isCore: true,
      })),
    };

    const plan = planAnchorGuidedBatch({
      unlearned,
      learned: [],
      priorKnownWordIds: [],
      dialogueSentences: [anchor],
      sentenceWordLinks: links,
      sentenceSrsStates: {},
      baseBatchSize: 4,
      maxAnchorBatchSize: 5,
    });

    expect(plan.anchorSentenceId).toBe("s_five");
    expect(plan.batchWords).toHaveLength(5);
  });

  test("strictly protects unlearned priority_tier = 1 words from being bypassed by a tier-2 anchor", () => {
    const words = [
      makeWord("t1_a", "slomo", 1),
      makeWord("t1_b", "tawdi", 1),
      makeWord("t2_a", "kefe", 2),
      makeWord("t2_b", "arco", 2),
      makeWord("t2_c", "bayto", 2),
    ];
    const unlearned = words.map((w, idx) => ({ word: w, orderIndex: idx + 1 }));
    const tier2Sentence = makeSentence("s_t2", "kefe arco bayto");
    const links: Record<string, SentenceWordLink[]> = {
      s_t2: [
        { tokenNorm: "kefe", wordId: "t2_a", isCore: true },
        { tokenNorm: "arco", wordId: "t2_b", isCore: true },
        { tokenNorm: "bayto", wordId: "t2_c", isCore: true },
      ],
    };

    const plan = planAnchorGuidedBatch({
      unlearned,
      learned: [],
      priorKnownWordIds: [],
      dialogueSentences: [tier2Sentence],
      sentenceWordLinks: links,
      sentenceSrsStates: {},
    });

    // Must fall back to standard priority_tier order rather than letting tier-2 push tier-1 back
    expect(plan.anchorSentenceId).toBeNull();
    expect(plan.batchWords.map((w) => w.id)).toEqual(["t1_a", "t1_b", "t2_a", "t2_b"]);
  });

  test("skips unrenderable anchor sentences with malformed buildChunksJson and no D1 distractor pool", () => {
    const words = [
      makeWord("w1", "one", 1),
      makeWord("w2", "two", 1),
      makeWord("w3", "three", 1),
      makeWord("w4", "four", 1),
      makeWord("w5", "five", 1),
      makeWord("w6", "six", 1),
    ];
    const unlearned = words.map((w, idx) => ({ word: w, orderIndex: idx + 1 }));
    const unrenderableAnchor = makeSentence("s_bad", "one two three four five", "{bad-json");
    const links: Record<string, SentenceWordLink[]> = {
      s_bad: ["w1", "w2", "w3", "w4", "w5"].map((wid, i) => ({
        tokenNorm: `tok${i}`,
        wordId: wid,
        isCore: true,
      })),
    };

    const plan = planAnchorGuidedBatch({
      unlearned,
      learned: [],
      priorKnownWordIds: [],
      dialogueSentences: [unrenderableAnchor],
      sentenceWordLinks: links,
      sentenceSrsStates: {},
      baseBatchSize: 4,
      maxAnchorBatchSize: 5,
    });

    expect(plan.anchorSentenceId).toBeNull();
    expect(plan.batchWords).toHaveLength(4);
    expect(plan.batchWords.map((w) => w.id)).toEqual(["w1", "w2", "w3", "w4"]);
  });
});
