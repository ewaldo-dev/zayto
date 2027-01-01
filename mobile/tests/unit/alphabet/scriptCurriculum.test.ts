import { AlphabetLetterItem, AlphabetVowelItem } from "../../../src/core/db/repositories";
import { formatVowelCarrierSerto } from "../../../src/features/alphabet/engine/alphabetQuiz";
import {
  buildScriptLessonDeck,
  CONTRAST_TWIN_BY_ORDER,
  convertAudioStepsForSilentMode,
  resolveScriptPhaseSummary,
  SCRIPT_LESSONS,
  ScriptLessonStep,
} from "../../../src/features/alphabet/engine/scriptCurriculum";

const EXTENDED_ORDERS = new Set([3, 5, 6, 8, 12, 17, 24, 29, 31]);

function buildMockLetters(): AlphabetLetterItem[] {
  const customNames: Record<number, { nameLat: string; latinChar: string }> = {
    1: { nameLat: "Olaf", latinChar: "a" },
    2: { nameLat: "Beṯ", latinChar: "b" },
    7: { nameLat: "Dolaḏ", latinChar: "d" },
    13: { nameLat: "Ḥeṯ", latinChar: "ḥ" },
  };
  return Array.from({ length: 31 }, (_, idx) => {
    const order = idx + 1;
    const isExtended = EXTENDED_ORDERS.has(order);
    const baseChar = String.fromCharCode(0x0710 + (idx % 22));
    const meta = customNames[order];
    return {
      id: `alpha_${String(order).padStart(2, "0")}`,
      orderSyriac: order,
      orderLatin: order,
      nameLat: meta?.nameLat ?? `Letter${order}`,
      latinChar: meta?.latinChar ?? `c${order}`,
      latinUpper: (meta?.latinChar ?? `c${order}`).toUpperCase(),
      phoneticValue: meta?.latinChar ?? `p${order}`,
      sertoIsolated: isExtended ? `${baseChar}\u0742` : baseChar,
      sertoInitial: `${baseChar}\u0640`,
      sertoMedial: `\u0640${baseChar}\u0640`,
      sertoFinal: `\u0640${baseChar}`,
      joiningType: order % 4 === 0 ? "right_only" : "dual",
      exampleInitialSerto: "",
      exampleMedialSerto: "",
      exampleFinalSerto: "",
      isBegadkefat: isExtended,
      begadkefatExamples: [],
      pronunciationNoteNl: `Uitleg voor letter ${order}.`,
      examples: [],
      audioUrl: isExtended ? null : `https://textbook.surayt.com/files/${14200 + order}.mp3`,
      audioAltUrl: null,
      audioVerified: !isExtended,
      audioKind: isExtended ? "none" : "letter_name",
      audioExampleLabel: "",
    };
  });
}

function buildMockVowels(): AlphabetVowelItem[] {
  return [
    {
      id: "vowel_surayt_06",
      orderIndex: 6,
      system: "surayt",
      nameLat: "Ftoḥo",
      latinValue: "a",
      symbolSerto: "\u0730",
      position: "above",
      isShort: false,
      explanationNl: "Klinkt als a.",
      examples: [],
      audioUrl: null,
      audioAltUrl: null,
      audioVerified: false,
    },
    {
      id: "vowel_surayt_07",
      orderIndex: 7,
      system: "surayt",
      nameLat: "Zqofo",
      latinValue: "o",
      symbolSerto: "\u0733",
      position: "above",
      isShort: false,
      explanationNl: "Klinkt als o.",
      examples: [],
      audioUrl: null,
      audioAltUrl: null,
      audioVerified: false,
    },
    {
      id: "vowel_surayt_08",
      orderIndex: 8,
      system: "surayt",
      nameLat: "Rboṣo",
      latinValue: "e",
      symbolSerto: "\u0736",
      position: "above",
      isShort: false,
      explanationNl: "Klinkt als e.",
      examples: [],
      audioUrl: null,
      audioAltUrl: null,
      audioVerified: false,
    },
    {
      id: "vowel_surayt_10",
      orderIndex: 10,
      system: "surayt",
      nameLat: "Rboṣo karyo",
      latinValue: "ë",
      symbolSerto: "\u0737",
      position: "below",
      isShort: true,
      explanationNl: "Korte schwa.",
      examples: [],
      audioUrl: null,
      audioAltUrl: null,
      audioVerified: false,
    },
    {
      id: "vowel_letter_11",
      orderIndex: 11,
      system: "surayt",
      nameLat: "Ḥboṣo",
      latinValue: "i",
      symbolSerto: "ܝ",
      position: "letter",
      isShort: false,
      explanationNl: "Klinkt als i.",
      examples: [],
      audioUrl: null,
      audioAltUrl: null,
      audioVerified: false,
    },
  ];
}

function getMaxConsecutiveIntros(steps: readonly ScriptLessonStep[]): number {
  let maxRun = 0;
  let current = 0;
  for (const step of steps) {
    if (step.kind === "intro") {
      current += 1;
      if (current > maxRun) maxRun = current;
    } else {
      current = 0;
    }
  }
  return maxRun;
}

describe("scriptCurriculum", () => {
  test("partitions all 22 classical letters across lessons 1-3, base joining in lesson 4, and 9 variants in lesson 5", () => {
    const l1 = SCRIPT_LESSONS[0].targetOrderSyriac;
    const l2 = SCRIPT_LESSONS[1].targetOrderSyriac;
    const l3 = SCRIPT_LESSONS[2].targetOrderSyriac;
    const l4Joining = SCRIPT_LESSONS[3].targetOrderSyriac;
    const l5Variants = SCRIPT_LESSONS[4].targetOrderSyriac;

    expect(SCRIPT_LESSONS).toHaveLength(6);
    expect(l1).toHaveLength(7);
    expect(l2).toHaveLength(8);
    expect(l3).toHaveLength(7);
    expect(l4Joining).toHaveLength(7);
    expect(l5Variants).toHaveLength(9);

    const allOrders = [...l1, ...l2, ...l3, ...l5Variants];
    expect(new Set(allOrders).size).toBe(31);
  });

  test("interleaves micro-loops of at most 3 intro cards before immediate retrieval questions", () => {
    const letters = buildMockLetters();
    const vowels = buildMockVowels();
    const deterministicRng = () => 0.25;

    for (const lesson of SCRIPT_LESSONS) {
      const deck = buildScriptLessonDeck(lesson.id, letters, vowels, {
        silentMode: false,
        rng: deterministicRng,
      });
      expect(deck).not.toBeNull();
      expect(getMaxConsecutiveIntros(deck!.steps)).toBeLessThanOrEqual(3);
      expect(deck!.totalQuizQuestions).toBe(deck!.questions.length + deck!.writePrompts.length);
      expect(deck!.steps.length).toBe(
        deck!.introCards.length +
          deck!.questions.length +
          deck!.speakPrompts.length +
          deck!.writePrompts.length
      );
      expect(deck!.speakPrompts.length).toBeLessThanOrEqual(3);
    }
  });

  test("enforces phase separation, backward-only contrast hints, and learned-only distractors", () => {
    const letters = buildMockLetters();
    const vowels = buildMockVowels();

    const lesson1 = buildScriptLessonDeck("script_01_letters_a", letters, vowels, {
      silentMode: true,
      rng: () => 0.25,
    });
    expect(lesson1?.introCards).toHaveLength(7);
    // Lessons 1-3 omit joining forms and full example words to prevent beginner overload
    expect(
      lesson1?.introCards.every((c) => c.forms === undefined && c.exampleWord === undefined)
    ).toBe(true);
    expect(lesson1?.questions.every((q) => q.type !== "audio_to_serto")).toBe(true);

    // First micro-quiz after Olaf (1), Bet (2), Gomal (4) has 3 learned options (never 2-option coin flip)
    const firstQuizStep = lesson1?.steps.find((s) => s.kind === "quiz");
    expect(firstQuizStep?.kind).toBe("quiz");
    if (firstQuizStep?.kind === "quiz") {
      const optionIds = firstQuizStep.question.options.map((o) => o.id).sort();
      expect(optionIds).toEqual(["alpha_01", "alpha_02", "alpha_04"]);
    }

    // Bet (order 2): plain Dutch name, acrophonic highlight, concrete shape cue, no premature kof contrast
    const bethCard = lesson1?.introCards.find((c) => c.id === "intro_alpha_02");
    expect(bethCard?.titleNl).toBe("Bet");
    expect(bethCard?.soundDisplay).toBe("b");
    expect(bethCard?.acrophonicParts).toEqual({ highlight: "B", rest: "et" });
    expect(bethCard?.phoneticMirrorNl).toBeNull();
    expect(bethCard?.visualShapeCueNl).toBeTruthy();
    expect(bethCard?.contrastHint).toBeNull();

    // Waw (order 10): has backward contrast hint with He (9) and omits redundant visualShapeCueNl
    const wawCard = lesson1?.introCards.find((c) => c.id === "intro_alpha_10");
    expect(wawCard?.contrastHint?.twinOrder).toBe(9);
    expect(wawCard?.visualShapeCueNl).toBeNull();
    expect(wawCard?.focusReminderNl).toBeNull();

    // Every contrast twin hint must strictly reference an already-learned earlier letter
    for (const [orderStr, hint] of Object.entries(CONTRAST_TWIN_BY_ORDER)) {
      expect(hint).toBeDefined();
      expect(hint!.twinOrder).toBeLessThan(Number(orderStr));
    }

    // Lesson 2: Het (order 13) gets a concise Dutch throat-sound mirror
    const lesson2 = buildScriptLessonDeck("script_02_letters_b", letters, vowels, {
      silentMode: false,
      rng: () => 0.25,
    });
    const hetCard = lesson2?.introCards.find((c) => c.id === "intro_alpha_13");
    expect(hetCard?.phoneticMirrorNl).toContain("keel");
    expect(lesson2?.questions.some((q) => q.type === "audio_to_serto")).toBe(true);

    // Lesson 4: joining forms on base letters (2-form right-only first, then 4-form dual-joining)
    const lesson4Joining = buildScriptLessonDeck("script_04_joining_forms", letters, vowels, {
      rng: () => 0.3,
    });
    expect(lesson4Joining?.introCards).toHaveLength(7);
    expect(lesson4Joining?.introCards.every((c) => Boolean(c.forms && c.joiningRuleNl))).toBe(true);

    // Lesson 5: 9 variants WITHOUT joining-form walls, rejecting mismatched hard/soft Begadkefat words
    const lettersWithMismatchedBegadkefat = letters.map((l) => {
      if (l.orderSyriac === 3) {
        return {
          ...l,
          latinChar: "v",
          begadkefatExamples: [
            {
              suraytLat: "bayto",
              suraytSerto: "ܒ݁ܰܝܬܐ",
              translationNl: "huis",
              highlightLatin: "b",
              highlightSerto: "ܒ",
              audioUrl: "https://textbook.surayt.com/files/14260.mp3",
              audioAltUrl: null,
              audioVerified: true,
            },
          ],
          examples: [
            {
              suraytLat: "villa",
              suraytSerto: "ܒ݂ܝܠܠܰܐ",
              translationNl: "villa",
              highlightLatin: null,
              highlightSerto: null,
              audioUrl: "https://textbook.surayt.com/files/15946.mp3",
              audioAltUrl: null,
              audioVerified: true,
            },
          ],
        };
      }
      if (l.orderSyriac === 8) {
        return {
          ...l,
          latinChar: "ḏ",
          begadkefatExamples: [
            {
              suraytLat: "dayro",
              suraytSerto: "ܕ݁ܰܝܪܐ",
              translationNl: "klooster",
              highlightLatin: null,
              highlightSerto: null,
              audioUrl: null,
              audioAltUrl: null,
              audioVerified: false,
            },
          ],
        };
      }
      if (l.orderSyriac === 24) {
        return {
          ...l,
          latinChar: "p",
          begadkefatExamples: [
            {
              suraytLat: "rap\u0304šo (=rafšo)",
              suraytSerto: "ܪܰܦܫܐ",
              translationNl: "schop",
              highlightLatin: null,
              highlightSerto: null,
              audioUrl: null,
              audioAltUrl: null,
              audioVerified: false,
            },
          ],
        };
      }
      if (l.orderSyriac === 31) {
        return {
          ...l,
          latinChar: "ṯ",
          begadkefatExamples: [
            {
              suraytLat: "talgo",
              suraytSerto: "ܬ݁ܰܠܓܐ",
              translationNl: "sneeuw",
              highlightLatin: null,
              highlightSerto: null,
              audioUrl: null,
              audioAltUrl: null,
              audioVerified: false,
            },
          ],
        };
      }
      return l;
    });
    const lesson5Variants = buildScriptLessonDeck(
      "script_04_forms_begadkefat",
      lettersWithMismatchedBegadkefat,
      vowels,
      { rng: () => 0.3 }
    );
    expect(lesson5Variants?.introCards.every((c) => c.forms === undefined)).toBe(true);
    const softBetCard = lesson5Variants?.introCards.find((c) => c.id === "intro_alpha_03");
    expect(softBetCard?.exampleWord?.latin).toBe("villa");
    expect(softBetCard?.exampleWord?.audioUrl).toBe("https://textbook.surayt.com/files/15946.mp3");
    const softDolatCard = lesson5Variants?.introCards.find((c) => c.id === "intro_alpha_08");
    expect(softDolatCard?.exampleWord).toBeUndefined();
    const hardFeCard = lesson5Variants?.introCards.find((c) => c.id === "intro_alpha_24");
    expect(hardFeCard?.exampleWord).toBeUndefined();
    const softTawCard = lesson5Variants?.introCards.find((c) => c.id === "intro_alpha_31");
    expect(softTawCard?.exampleWord).toBeUndefined();
  });

  test("renders combining Zow'e vowel marks on a visible Beṯ carrier letter", () => {
    expect(formatVowelCarrierSerto("\u0730")).toBe("ܒ\u0730");
    expect(formatVowelCarrierSerto("ܝ")).toBe("ܝ");

    const deck = buildScriptLessonDeck(
      "script_05_vowels_zowe",
      buildMockLetters(),
      buildMockVowels(),
      { rng: () => 0.4 }
    );
    expect(deck?.introCards[0].sertoMain).toBe("ܒ\u0730");
    expect(deck?.questions.length).toBeGreaterThanOrEqual(5);
    expect(
      deck?.questions.every((q) => q.promptSerto && !/^[\u0730-\u074A]+$/.test(q.promptSerto))
    ).toBe(true);
  });

  test("only the stored status counts as passed, whatever the best score", () => {
    const summary = resolveScriptPhaseSummary(
      {
        script_01_letters_a: { status: "completed", bestScore: 65 },
        script_02_letters_b: { status: "in_progress", bestScore: 85 },
      },
      false
    );
    expect(summary.completedCount).toBe(1);
    expect(summary.activeLesson?.id).toBe("script_02_letters_b");
  });

  test("resolves script phase summary across new, partial, completed, and skipped states", () => {
    const fresh = resolveScriptPhaseSummary({}, false);
    expect(fresh.completedCount).toBe(0);
    expect(fresh.isCompleted).toBe(false);
    expect(fresh.isPhaseExamEarly).toBe(true);
    expect(fresh.activeLesson?.id).toBe("script_01_letters_a");
    expect(fresh.lessons[0].isLocked).toBe(false);
    expect(fresh.lessons[1].isLocked).toBe(true);
    expect(fresh.lessons[4].isLocked).toBe(true);

    const partial = resolveScriptPhaseSummary(
      {
        script_01_letters_a: { status: "completed", bestScore: 90 },
        script_02_letters_b: { status: "in_progress", bestScore: 60 },
      },
      false
    );
    expect(partial.completedCount).toBe(1);
    expect(partial.isPhaseExamEarly).toBe(true);
    expect(partial.activeLesson?.id).toBe("script_02_letters_b");
    expect(partial.lessons[0].isLocked).toBe(false);
    expect(partial.lessons[1].isLocked).toBe(false);
    expect(partial.lessons[2].isLocked).toBe(true);

    const allDoneProgress = Object.fromEntries(
      SCRIPT_LESSONS.map((l) => [l.id, { status: "completed" as const, bestScore: 100 }])
    );
    const allDone = resolveScriptPhaseSummary(allDoneProgress, false);
    expect(allDone.isCompleted).toBe(true);
    expect(allDone.isPhaseExamReady).toBe(true);
    expect(allDone.isPhaseFullyPassed).toBe(false);
    expect(allDone.isPhaseExamEarly).toBe(false);
    expect(allDone.activeLesson).toBeNull();
    expect(allDone.lessons.every((l) => !l.isLocked)).toBe(true);

    const needsRemediation = resolveScriptPhaseSummary(allDoneProgress, false, {
      examKey: "phase_script",
      examType: "phase",
      passed: false,
      bestScore: 65,
      attempts: 1,
      needsRemediation: true,
      remediationWordIds: ["alpha_01"],
      passedAt: null,
      passedLevel: null,
    });
    expect(needsRemediation.phaseExamNeedsRemediation).toBe(true);
    expect(needsRemediation.isPhaseExamEarly).toBe(false);

    const examPassed = resolveScriptPhaseSummary(allDoneProgress, false, {
      examKey: "phase_script",
      examType: "phase",
      passed: true,
      bestScore: 90,
      attempts: 1,
      needsRemediation: false,
      remediationWordIds: [],
      passedAt: 1000,
      passedLevel: null,
    });
    expect(examPassed.isPhaseFullyPassed).toBe(true);
    expect(examPassed.isPhaseExamEarly).toBe(false);

    const skipped = resolveScriptPhaseSummary({}, true);
    expect(skipped.isSkipped).toBe(true);
    expect(skipped.isPhaseExamEarly).toBe(false);
    expect(skipped.lessons.every((l) => !l.isLocked)).toBe(true);
  });

  test("every script lesson defines concise dashboard copy and 4 preview letter-sound pairs", () => {
    for (const lesson of SCRIPT_LESSONS) {
      expect(lesson.dashboardTitleNl.length).toBeGreaterThan(0);
      expect(lesson.shortActivityNl.length).toBeGreaterThan(0);
      expect(lesson.shortActivityNl.length).toBeLessThanOrEqual(55);
      expect(lesson.previewPairs).toHaveLength(4);
      expect(lesson.previewTotalCount).toBeGreaterThanOrEqual(4);
    }
  });

  test("convertAudioStepsForSilentMode replaces upcoming audio_to_serto steps while preserving prior steps", () => {
    const letters = buildMockLetters();
    const deck = buildScriptLessonDeck("script_01_letters_a", letters, buildMockVowels(), {
      silentMode: false,
      speakingEnabled: false,
      rng: () => 0.25,
    });
    expect(deck).not.toBeNull();
    const audioIdx = deck!.steps.findIndex(
      (s) => s.kind === "quiz" && s.question.type === "audio_to_serto"
    );
    expect(audioIdx).toBeGreaterThanOrEqual(0);

    const converted = convertAudioStepsForSilentMode(deck!.steps, audioIdx, letters, () => 0.25);
    expect(converted.length).toBe(deck!.steps.length);
    for (let i = 0; i < audioIdx; i++) {
      expect(converted[i]).toEqual(deck!.steps[i]);
    }
    const remainingAudio = converted
      .slice(audioIdx)
      .filter((s) => s.kind === "quiz" && s.question.type === "audio_to_serto");
    expect(remainingAudio).toHaveLength(0);
    expect(converted[audioIdx].kind).toBe("quiz");
    if (converted[audioIdx].kind === "quiz") {
      expect(converted[audioIdx].question.type).toBe("serto_to_latin");
    }
  });
});
