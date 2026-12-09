import { AlphabetLetterItem, AlphabetVowelItem } from "../../../src/core/db/repositories";
import { WordRow } from "../../../src/db/schema";
import {
  buildScriptLessonDeck,
  buildScriptRemediationDeck,
  SCRIPT_LESSONS,
} from "../../../src/features/alphabet/engine/scriptCurriculum";
import {
  ARTICULATION_CHECK_BY_ORDER,
  buildScriptSpeakPrompts,
  MAX_SPEAK_STEPS_PER_LESSON,
  VOWEL_ANCHOR_WORD_ID_BY_VOWEL_ID,
  VOWEL_ARTICULATION_CHECK_BY_ID,
} from "../../../src/features/alphabet/engine/scriptPronunciationMeta";

const EXTENDED_ORDERS = new Set([3, 5, 6, 8, 12, 17, 24, 29, 31]);

function makeMockLetters(): AlphabetLetterItem[] {
  return Array.from({ length: 31 }, (_, idx) => {
    const order = idx + 1;
    const isExtended = EXTENDED_ORDERS.has(order);
    const glyph = String.fromCharCode(0x0710 + (idx % 22));
    return {
      id: `alpha_${String(order).padStart(2, "0")}`,
      orderSyriac: order,
      orderLatin: order,
      nameLat: `Letter${order}`,
      latinChar: `c${order}`,
      latinUpper: `C${order}`,
      phoneticValue: `p${order}`,
      sertoIsolated: isExtended ? `${glyph}\u0742` : glyph,
      sertoInitial: glyph,
      sertoMedial: glyph,
      sertoFinal: glyph,
      joiningType: "dual",
      exampleInitialSerto: "",
      exampleMedialSerto: "",
      exampleFinalSerto: "",
      isBegadkefat: isExtended,
      begadkefatExamples: [],
      pronunciationNoteNl: "",
      examples:
        isExtended && order !== 24
          ? [
              {
                suraytLat: `ex${order}`,
                suraytSerto: glyph,
                translationNl: `vertaling ${order}`,
                highlightLatin: null,
                highlightSerto: null,
                audioUrl: `https://textbook.surayt.com/files/ex_${order}.mp3`,
                audioAltUrl: null,
                audioVerified: true,
              },
            ]
          : [],
      audioUrl: isExtended ? null : `https://textbook.surayt.com/files/l_${order}.mp3`,
      audioAltUrl: null,
      audioVerified: !isExtended,
      audioKind: isExtended ? "none" : "letter_name",
      audioExampleLabel: "",
    };
  });
}

function makeMockVowels(): AlphabetVowelItem[] {
  return [
    "vowel_surayt_06",
    "vowel_surayt_07",
    "vowel_surayt_08",
    "vowel_surayt_09",
    "vowel_surayt_10",
  ].map((id, idx) => ({
    id,
    orderIndex: 6 + idx,
    system: "surayt",
    nameLat: `Vowel${idx}`,
    latinValue: ["a", "o", "e", "ä", "ë"][idx],
    symbolSerto: "\u0730",
    position: idx >= 3 ? "below" : "above",
    isShort: idx >= 3,
    explanationNl: "Uitleg",
    examples: [],
    audioUrl: null,
    audioAltUrl: null,
    audioVerified: false,
  }));
}

function makeMockAnchorWords(): WordRow[] {
  return Object.values(VOWEL_ANCHOR_WORD_ID_BY_VOWEL_ID).map((id) => ({
    id,
    lessonId: null,
    sourceSection: null,
    suraytLat: "mën",
    suraytLatSearch: "men",
    suraytSerto: "ܡܷܢ",
    suraytSertoUnvocalized: "ܡܢ",
    rootRadicals: null,
    partOfSpeech: "noun",
    gender: null,
    pluralLat: null,
    pluralSerto: null,
    translationNl: "wat",
    translationEn: "what",
    translationDe: "was",
    audioUrl: `https://textbook.surayt.com/files/${id}.mp3`,
    audioAltUrl: null,
    audioVerified: 1,
    audioLocal: null,
    cefrLevel: "A1",
    category: "alledaags",
  }));
}

describe("scriptPronunciationMeta & deck speaking integration", () => {
  test("selects at most 2 speaking prompts per lesson with valid audio and skips joining_forms", () => {
    const letters = makeMockLetters();
    const vowels = makeMockVowels();
    const anchorWords = makeMockAnchorWords();

    for (const lesson of SCRIPT_LESSONS) {
      const targetLetters = letters.filter((l) => lesson.targetOrderSyriac.includes(l.orderSyriac));
      const prompts = buildScriptSpeakPrompts({
        lessonId: lesson.id,
        mode: lesson.mode,
        targetLetters,
        vowels,
        anchorWords,
      });

      expect(prompts.length).toBeLessThanOrEqual(MAX_SPEAK_STEPS_PER_LESSON);
      if (lesson.mode === "joining_forms") {
        expect(prompts).toHaveLength(0);
      } else {
        expect(prompts.length).toBeGreaterThan(0);
      }
      for (const prompt of prompts) {
        expect(Boolean(prompt.audioUrl || prompt.audioAltUrl)).toBe(true);
        expect(prompt.kinestheticCheckNl.length).toBeGreaterThan(10);
        expect(prompt.kinestheticCheckNl.length).toBeLessThanOrEqual(75);
        if (prompt.audioSourceKind === "letter_name") {
          expect(prompt.anchorWord).toBeUndefined();
        } else {
          expect(prompt.anchorWord).toBeDefined();
        }
      }
    }
  });

  test("places speak steps strictly after quiz steps and respects speakingEnabled and silentMode", () => {
    const letters = makeMockLetters();
    const vowels = makeMockVowels();
    const anchorWords = makeMockAnchorWords();

    const enabledDeck = buildScriptLessonDeck("script_02_letters_b", letters, vowels, {
      silentMode: false,
      speakingEnabled: true,
      anchorWords,
      rng: () => 0.3,
    });
    expect(enabledDeck).not.toBeNull();
    expect(enabledDeck!.speakPrompts).toHaveLength(2);
    expect(enabledDeck!.totalQuizQuestions).toBe(enabledDeck!.questions.length);

    const firstSpeakIdx = enabledDeck!.steps.findIndex((s) => s.kind === "speak");
    const lastQuizIdx = enabledDeck!.steps.map((s) => s.kind).lastIndexOf("quiz");
    expect(firstSpeakIdx).toBeGreaterThan(lastQuizIdx);

    const disabledDeck = buildScriptLessonDeck("script_02_letters_b", letters, vowels, {
      silentMode: false,
      speakingEnabled: false,
      anchorWords,
      rng: () => 0.3,
    });
    expect(disabledDeck!.speakPrompts).toHaveLength(0);

    const silentDeck = buildScriptLessonDeck("script_02_letters_b", letters, vowels, {
      silentMode: true,
      speakingEnabled: true,
      anchorWords,
      rng: () => 0.3,
    });
    expect(silentDeck!.speakPrompts).toHaveLength(0);

    const remediation = buildScriptRemediationDeck(["alpha_13", "alpha_14"], letters, vowels, {
      silentMode: false,
    });
    expect(remediation.length).toBeGreaterThan(0);
  });

  test("contains short, jargon-free Dutch articulation checks without forbidden punctuation", () => {
    const allTexts = [
      ...Object.values(ARTICULATION_CHECK_BY_ORDER).filter(Boolean),
      ...Object.values(VOWEL_ARTICULATION_CHECK_BY_ID),
    ];
    for (const text of allTexts) {
      expect(text!.length).toBeLessThanOrEqual(75);
      expect(text).not.toContain("\u00B7");
      expect(text).not.toContain("\u2014");
    }
  });
});
