import {
  AlphabetLetterItem,
  AlphabetVowelItem,
  ScriptSpeakingItemRecord,
} from "../../../src/core/db/repositories";
import { ScriptSpeakPrompt } from "../../../src/features/alphabet/engine/scriptPronunciationMeta";
import {
  buildSilentSoundCheck,
  selectCatchUpSpeakItems,
  selectSpeakTargetIdsForLesson,
} from "../../../src/features/alphabet/engine/scriptSpeakingSelector";

function makeRecord(overrides: Partial<ScriptSpeakingItemRecord>): ScriptSpeakingItemRecord {
  return {
    status: "unspoken",
    attempts: 0,
    confidentCount: 0,
    pinned: false,
    deferred: false,
    lastPracticedAt: null,
    ...overrides,
  };
}

function makeLetters(count = 7): AlphabetLetterItem[] {
  return Array.from({ length: count }, (_, idx) => {
    const order = idx + 1;
    return {
      id: `alpha_${String(order).padStart(2, "0")}`,
      orderSyriac: order,
      orderLatin: order,
      nameLat: `Letter${order}`,
      latinChar: `c${order}`,
      latinUpper: `C${order}`,
      phoneticValue: `p${order}`,
      sertoIsolated: "ܐ",
      sertoInitial: "ܐ",
      sertoMedial: "ܐ",
      sertoFinal: "ܐ",
      joiningType: "dual",
      exampleInitialSerto: "",
      exampleMedialSerto: "",
      exampleFinalSerto: "",
      isBegadkefat: false,
      begadkefatExamples: [],
      pronunciationNoteNl: "",
      examples: [],
      audioUrl: `https://example.com/${order}.mp3`,
      audioAltUrl: null,
      audioVerified: true,
      audioKind: "letter_name",
      audioExampleLabel: "",
    };
  });
}

function makeVowels(): AlphabetVowelItem[] {
  return ["vowel_surayt_06", "vowel_surayt_07", "vowel_surayt_08"].map((id, idx) => ({
    id,
    orderIndex: 6 + idx,
    system: "surayt",
    nameLat: `Vowel${idx}`,
    latinValue: ["a", "o", "e"][idx],
    symbolSerto: "\u0730",
    position: "above",
    isShort: false,
    explanationNl: "",
    examples: [],
    audioUrl: null,
    audioAltUrl: null,
    audioVerified: false,
  }));
}

describe("scriptSpeakingSelector", () => {
  test("supports silent, focus, and all modes cleanly", () => {
    const candidateIds = ["a1", "a2", "a3", "a4", "a5", "a6", "a7"];

    expect(
      selectSpeakTargetIdsForLesson({
        lessonId: "script_01_letters_a",
        candidateIds,
        speakingMode: "silent",
        speakingStates: {},
      }).size
    ).toBe(0);

    expect(
      selectSpeakTargetIdsForLesson({
        lessonId: "script_01_letters_a",
        candidateIds,
        speakingMode: "all",
        speakingStates: {},
      }).size
    ).toBe(7);

    expect(
      selectSpeakTargetIdsForLesson({
        lessonId: "script_01_letters_a",
        candidateIds,
        speakingMode: "focus",
        speakingStates: {},
      }).size
    ).toBe(3);
  });

  test("prioritizes pinned > needs_practice > deferred > unspoken > oldest confident", () => {
    const candidateIds = ["l1", "l2", "l3", "l4", "l5", "l6"];
    const states: Record<string, ScriptSpeakingItemRecord> = {
      l1: makeRecord({ status: "confident", lastPracticedAt: 200 }),
      l2: makeRecord({ status: "unspoken" }),
      l3: makeRecord({ status: "unspoken", deferred: true }),
      l4: makeRecord({ status: "needs_practice", lastPracticedAt: 150 }),
      l5: makeRecord({ status: "confident", pinned: true, lastPracticedAt: 300 }),
      l6: makeRecord({ status: "confident", lastPracticedAt: 100 }),
    };

    const selected = selectSpeakTargetIdsForLesson({
      lessonId: "script_01_letters_a",
      candidateIds,
      speakingMode: "focus",
      speakingStates: states,
      maxFocusCount: 3,
    });

    expect(Array.from(selected)).toEqual(["l5", "l4", "l3"]);
  });

  test("rotates to remaining unspoken items across subsequent focus runs", () => {
    const candidateIds = ["l1", "l2", "l3", "l4", "l5", "l6"];
    const statesAfterRun1: Record<string, ScriptSpeakingItemRecord> = {
      l1: makeRecord({ status: "confident", lastPracticedAt: 10 }),
      l2: makeRecord({ status: "confident", lastPracticedAt: 20 }),
      l3: makeRecord({ status: "confident", lastPracticedAt: 30 }),
    };

    const run2 = selectSpeakTargetIdsForLesson({
      lessonId: "script_01_letters_a",
      candidateIds,
      speakingMode: "focus",
      speakingStates: statesAfterRun1,
      maxFocusCount: 3,
    });

    expect(Array.from(run2)).toEqual(["l4", "l5", "l6"]);
  });

  test("selectCatchUpSpeakItems prioritizes deferred, pinned, needs_practice, and unspoken", () => {
    const allLetters = makeLetters(5);
    const allVowels = makeVowels();
    const states: Record<string, ScriptSpeakingItemRecord> = {
      alpha_01: makeRecord({ status: "confident", lastPracticedAt: 50 }),
      alpha_02: makeRecord({ status: "needs_practice", lastPracticedAt: 60 }),
      alpha_03: makeRecord({ status: "unspoken", pinned: true }),
      vowel_surayt_07: makeRecord({ status: "unspoken", deferred: true }),
    };

    const result = selectCatchUpSpeakItems({
      allLetters,
      allVowels,
      speakingStates: states,
      maxCount: 4,
    });

    expect(result.orderedIds[0]).toBe("vowel_surayt_07");
    expect(result.orderedIds[1]).toBe("alpha_03");
    expect(result.orderedIds[2]).toBe("alpha_02");
    expect(result.orderedIds).toHaveLength(4);
  });

  test("buildSilentSoundCheck generates 3 distinct options with exactly 1 correct answer", () => {
    const letters = makeLetters(6);
    const vowels = makeVowels();
    const prompt: ScriptSpeakPrompt = {
      id: "speak_letter_alpha_01",
      targetItemId: "alpha_01",
      itemKind: "letter",
      sertoMain: "ܐ",
      soundDisplay: "c1",
      letterNameNl: "Olaf",
      audioSourceKind: "letter_name",
      audioSourceLabelNl: 'Spreek "Olaf" na',
      phoneticMirrorNl: null,
      kinestheticCheckNl: "Check",
      articulationZoneNl: "Open klank",
      dutchContrastWarningNl: null,
      audioUrl: "https://example.com/1.mp3",
      audioAltUrl: null,
    };

    const check = buildSilentSoundCheck(prompt, letters, vowels, () => 0.4);
    expect(check.options).toHaveLength(3);
    expect(check.options.filter((o) => o.isCorrect)).toHaveLength(1);
    expect(new Set(check.options.map((o) => o.labelNl)).size).toBe(3);
    for (const opt of check.options) {
      expect(opt.labelNl).not.toContain("))");
      expect(opt.labelNl.toLowerCase()).not.toContain("open klank");
    }
    expect(check.options.find((o) => o.isCorrect)?.labelNl).toBe("c1 (Olaf)");
  });
});
