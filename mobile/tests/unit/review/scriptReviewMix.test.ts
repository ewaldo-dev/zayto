import {
  AlphabetLetterItem,
  AlphabetVowelItem,
  DueReviewCard,
  DueScriptReviewCard,
} from "../../../src/core/db/repositories";
import {
  formatDueCountsNl,
  MAX_MIXED_SCRIPT_STEPS,
  MAX_SCRIPT_ONLY_STEPS,
  resolvePlannedReviewCounts,
} from "../../../src/features/review/model/reviewDueModel";
import {
  buildMixedReviewBatch,
  getReviewStepItemId,
  interleaveReviewSteps,
  isScriptReviewStep,
} from "../../../src/features/review/model/reviewBatchBuilder";
import { buildScriptReviewStep } from "../../../src/features/review/model/scriptReviewStepBuilder";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

function makeLetters(): AlphabetLetterItem[] {
  return [1, 2, 3, 4, 5].map((order) => ({
    id: `letter_${order}`,
    orderSyriac: order,
    orderLatin: order,
    nameLat: `Letter${order}`,
    latinChar: `c${order}`,
    latinUpper: `C${order}`,
    phoneticValue: `c${order}`,
    sertoIsolated: order === 1 ? "ܐ" : order === 2 ? "ܒ" : order === 3 ? "ܒ݂" : "ܓ",
    sertoInitial: "ܐ",
    sertoMedial: order === 3 ? "ـܒ݂ـ" : "ـܒـ",
    sertoFinal: "ـܒ",
    joiningType: order === 1 ? "right_only" : "dual",
    exampleInitialSerto: "",
    exampleMedialSerto: "",
    exampleFinalSerto: "",
    isBegadkefat: order === 3,
    begadkefatExamples: [],
    pronunciationNoteNl: "",
    examples: [],
    audioUrl: order === 3 ? null : `audio_${order}.mp3`,
    audioAltUrl: null,
    audioVerified: order !== 3,
    audioKind: order === 3 ? "none" : "letter_name",
    audioExampleLabel: "",
  }));
}

function makeVowels(): AlphabetVowelItem[] {
  return ["a", "o", "e", "i", "u"].map((value, idx) => ({
    id: `vowel_${idx + 1}`,
    orderIndex: idx + 1,
    system: "surayt",
    nameLat: `Vowel${idx + 1}`,
    latinValue: value,
    symbolSerto: "ܰ",
    position: "above",
    isShort: false,
    explanationNl: "",
    examples: [],
    audioUrl: null,
    audioAltUrl: null,
    audioVerified: false,
  }));
}

function makeWordCard(idx: number): DueReviewCard {
  return {
    word: SAMPLE_WORDS[idx % SAMPLE_WORDS.length],
    status: "review",
    correctStreak: 2,
    intervalDays: 4,
    repetitions: 2,
    lapses: 0,
    avgResponseMs: 1500,
    passedPillars: ["vocabulary"],
  };
}

function makeScriptCard(
  itemId: string,
  itemType: "letter" | "vowel",
  letters: AlphabetLetterItem[],
  vowels: AlphabetVowelItem[],
  overrides: Partial<DueScriptReviewCard> = {}
): DueScriptReviewCard {
  const letter = letters.find((candidate) => candidate.id === itemId);
  const vowel = vowels.find((candidate) => candidate.id === itemId);
  return {
    itemId,
    itemType,
    itemKind: itemType === "vowel" ? "vowel" : itemId === "letter_3" ? "variant" : "base_letter",
    letter,
    vowel,
    status: "review",
    repetitions: 2,
    lapses: 0,
    nextReviewAt: 1,
    passedPillars: [],
    ...overrides,
  };
}

describe("review due model", () => {
  test("uses the mixed cap only when words are present and a larger normal batch for script-only", () => {
    expect(resolvePlannedReviewCounts(8, 5)).toEqual({
      wordCount: 8,
      scriptCount: MAX_MIXED_SCRIPT_STEPS,
      totalCount: 10,
    });
    expect(resolvePlannedReviewCounts(0, 12)).toEqual({
      wordCount: 0,
      scriptCount: MAX_SCRIPT_ONLY_STEPS,
      totalCount: 8,
    });
    expect(resolvePlannedReviewCounts(20, 0)).toEqual({
      wordCount: 10,
      scriptCount: 0,
      totalCount: 10,
    });
  });

  test("formats honest due labels without a middle dot", () => {
    expect(formatDueCountsNl(8, 2)).toBe("8 woorden en 2 tekens");
    expect(formatDueCountsNl(0, 2)).toBe("2 tekens");
    expect(formatDueCountsNl(1, 1)).toBe("1 woord en 1 teken");
    expect(formatDueCountsNl(8, 0)).toBe("8 woorden");
    expect(formatDueCountsNl(8, 2)).not.toContain(String.fromCharCode(0x00b7));
  });
});

describe("script review step builder", () => {
  const letters = makeLetters();
  const vowels = makeVowels();

  test("builds base, variant and vowel questions with the right runtime pillar", () => {
    const baseSerto = buildScriptReviewStep(
      makeScriptCard("letter_2", "letter", letters, vowels, {
        passedPillars: [],
        repetitions: 0,
      }),
      letters,
      vowels,
      1,
      false,
      () => 0.42
    );
    expect(baseSerto?.questionType).toBe("serto_to_latin");
    expect(baseSerto?.skillPillar).toBe("serto_reading");

    const baseListening = buildScriptReviewStep(
      makeScriptCard("letter_2", "letter", letters, vowels, {
        passedPillars: ["serto_reading"],
      }),
      letters,
      vowels,
      2,
      false,
      () => 0.42
    );
    expect(baseListening?.questionType).toBe("audio_to_serto");
    expect(baseListening?.skillPillar).toBe("listening");
    expect(baseListening?.audioUrl).toBe("audio_2.mp3");

    const baseSilent = buildScriptReviewStep(
      makeScriptCard("letter_2", "letter", letters, vowels, {
        passedPillars: ["serto_reading"],
      }),
      letters,
      vowels,
      3,
      true,
      () => 0.42
    );
    expect(baseSilent?.questionType).not.toBe("audio_to_serto");

    const variantEven = buildScriptReviewStep(
      makeScriptCard("letter_3", "letter", letters, vowels, { repetitions: 2 }),
      letters,
      vowels,
      4,
      false,
      () => 0.42
    );
    expect(variantEven?.questionType).toBe("serto_to_latin");
    expect(variantEven?.skillPillar).toBe("serto_reading");

    const variantOdd = buildScriptReviewStep(
      makeScriptCard("letter_3", "letter", letters, vowels, { repetitions: 1 }),
      letters,
      vowels,
      5,
      false,
      () => 0.42
    );
    expect(variantOdd?.questionType).toBe("latin_to_serto");

    const vowelStep = buildScriptReviewStep(
      makeScriptCard("vowel_5", "vowel", letters, vowels),
      letters,
      vowels,
      6,
      false,
      () => 0.42
    );
    expect(vowelStep?.questionType).toBe("vowel_to_sound");
    expect(vowelStep?.skillPillar).toBe("serto_reading");
    expect(vowelStep?.correctSound).toBe("oe");

    const noScrapedJoiningLetters = letters.map((l) => ({
      ...l,
      sertoMedial: "",
      sertoFinal: "",
    }));
    const joiningStep = buildScriptReviewStep(
      makeScriptCard("letter_2", "letter", noScrapedJoiningLetters, vowels, {
        passedPillars: ["serto_reading", "listening"],
      }),
      noScrapedJoiningLetters,
      vowels,
      7,
      false,
      () => 0.42
    );
    expect(joiningStep?.questionType).toBe("joining_to_letter");
    expect(joiningStep?.correctNameLat).toBe("Bet");
  });
});

describe("mixed review batch", () => {
  const letters = makeLetters();
  const vowels = makeVowels();
  const wordCards = Array.from({ length: 10 }, (_, idx) => makeWordCard(idx));
  const scriptCards = [
    makeScriptCard("letter_2", "letter", letters, vowels, { lapses: 2 }),
    makeScriptCard("letter_3", "letter", letters, vowels, { lapses: 1 }),
    makeScriptCard("vowel_1", "vowel", letters, vowels),
  ];

  test("caps script steps at 2 when word due exists and interleaves them", () => {
    const result = buildMixedReviewBatch({
      mode: "due",
      silentMode: false,
      writingMuted: true,
      wordDue: 10,
      scriptDue: 3,
      wordCards,
      scriptCards,
      wordPool: SAMPLE_WORDS,
      allLetters: letters,
      allVowels: vowels,
      rng: () => 0.42,
    });
    expect(result.wordCount).toBe(10);
    expect(result.scriptCount).toBe(2);
    expect(result.steps.filter(isScriptReviewStep)).toHaveLength(2);
    expect(result.steps).toHaveLength(12);
    expect(result.steps[4].type).toBe("script_review");
  });

  const buildSteps = (words: DueReviewCard[], script: DueScriptReviewCard[]) =>
    buildMixedReviewBatch({
      mode: "due",
      silentMode: true,
      writingMuted: true,
      wordDue: words.length,
      scriptDue: script.length,
      wordCards: words,
      scriptCards: script,
      wordPool: SAMPLE_WORDS,
      allLetters: letters,
      allVowels: vowels,
      rng: () => 0.42,
    }).steps.map(getReviewStepItemId);

  test("alternates words from different lessons", () => {
    const card = (id: string, lessonId: string | null, rootRadicals: string | null = null) => ({
      ...makeWordCard(0),
      word: { ...SAMPLE_WORDS[0], id, lessonId, rootRadicals },
    });
    expect(
      buildSteps([card("a1", "A"), card("a2", "A"), card("b1", "B"), card("b2", "B")], [])
    ).toEqual(["a1", "b1", "a2", "b2"]);
    expect(
      buildSteps([card("r1", "A", "k-t-w"), card("r2", "B", "k-t-w"), card("c", null)], [])
    ).toEqual(["r1", "c", "r2"]);
  });

  test("keeps a soft letter away from its base letter", () => {
    const script = ["letter_4", "letter_2", "letter_3"].map((id) =>
      makeScriptCard(id, "letter", letters, vowels)
    );
    expect(buildSteps([], script)).toEqual(["letter_2", "letter_4", "letter_3"]);
  });

  test("uses up to 8 script steps when no words are due", () => {
    const manyScriptCards = Array.from({ length: 12 }, () =>
      makeScriptCard("letter_2", "letter", letters, vowels)
    );
    const result = buildMixedReviewBatch({
      mode: "due",
      silentMode: true,
      writingMuted: true,
      wordDue: 0,
      scriptDue: 12,
      wordCards: [],
      scriptCards: manyScriptCards,
      wordPool: SAMPLE_WORDS,
      allLetters: letters,
      allVowels: vowels,
      rng: () => 0.42,
    });
    expect(result.wordCount).toBe(0);
    expect(result.scriptCount).toBe(8);
    expect(result.steps).toHaveLength(8);
  });

  test("never mixes script steps into early or struggle modes", () => {
    for (const mode of ["early", "struggle"] as const) {
      const result = buildMixedReviewBatch({
        mode,
        silentMode: false,
        writingMuted: true,
        wordDue: 2,
        scriptDue: 5,
        wordCards: wordCards.slice(0, 2),
        scriptCards,
        wordPool: SAMPLE_WORDS,
        allLetters: letters,
        allVowels: vowels,
        rng: () => 0.42,
      });
      expect(result.scriptCount).toBe(0);
      expect(result.steps.every((step) => !isScriptReviewStep(step))).toBe(true);
    }
  });

  test("interleaves deterministically with script steps after word chunks", () => {
    const wordSteps = new Array(10).fill({ type: "serto_only_to_nl" });
    const scriptSteps = new Array(2).fill({ type: "script_review" });
    const mixed = interleaveReviewSteps(wordSteps as any, scriptSteps as any);
    expect(mixed.map((step) => step.type)).toEqual([
      "serto_only_to_nl",
      "serto_only_to_nl",
      "serto_only_to_nl",
      "serto_only_to_nl",
      "script_review",
      "serto_only_to_nl",
      "serto_only_to_nl",
      "serto_only_to_nl",
      "serto_only_to_nl",
      "script_review",
      "serto_only_to_nl",
      "serto_only_to_nl",
    ]);
  });
});
