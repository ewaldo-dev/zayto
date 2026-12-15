import { AlphabetLetterItem, AlphabetVowelItem } from "../../../src/core/db/repositories";
import { WordRow } from "../../../src/db/schema";
import {
  buildScriptLessonDeck,
  buildScriptRemediationDeck,
  buildScriptSpeakingCatchUpDeck,
  SCRIPT_LESSONS,
} from "../../../src/features/alphabet/engine/scriptCurriculum";
import {
  ARTICULATION_CHECK_BY_ORDER,
  ARTICULATION_ZONE_BY_ORDER,
  buildSingleLetterSpeakPrompt,
  buildSingleVowelSpeakPrompt,
  DEFAULT_FOCUS_SPEAK_COUNT,
  DUTCH_CONTRAST_WARNING_BY_ORDER,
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
  return Object.keys(VOWEL_ANCHOR_WORD_ID_BY_VOWEL_ID).map((id, idx) => ({
    id,
    orderIndex: 6 + idx,
    system: "surayt",
    nameLat: `Vowel${idx}`,
    latinValue: ["a", "o", "e", "ä", "ë", "i", "u"][idx],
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
  const ids = [...Object.values(VOWEL_ANCHOR_WORD_ID_BY_VOWEL_ID), "w_u01_plan_5fc251"];
  return ids.map((id) => ({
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
    priorityTier: 2,
  }));
}

describe("scriptPronunciationMeta & deck speaking integration", () => {
  test("provides valid offline speaking prompts for all 38 script items", () => {
    const letters = makeMockLetters();
    const vowels = makeMockVowels();
    const anchorWords = makeMockAnchorWords();
    const anchorWordMap = new Map(anchorWords.map((w) => [w.id, w]));

    for (const letter of letters) {
      const prompt = buildSingleLetterSpeakPrompt(letter, anchorWordMap);
      expect(prompt).not.toBeNull();
      expect(Boolean(prompt!.audioUrl || prompt!.audioAltUrl)).toBe(true);
      expect(prompt!.articulationZoneNl.length).toBeGreaterThan(2);
    }

    for (const vowel of vowels) {
      const prompt = buildSingleVowelSpeakPrompt(vowel, anchorWordMap);
      expect(prompt).not.toBeNull();
      expect(Boolean(prompt!.audioUrl || prompt!.audioAltUrl)).toBe(true);
      expect(prompt!.articulationZoneNl).toBe("Klinker");
    }
  });

  test("selects up to focus count prompts per lesson and skips joining_forms", () => {
    const letters = makeMockLetters();
    const vowels = makeMockVowels();
    const anchorWords = makeMockAnchorWords();

    for (const lesson of SCRIPT_LESSONS) {
      const deck = buildScriptLessonDeck(lesson.id, letters, vowels, {
        silentMode: false,
        speakingMode: "focus",
        anchorWords,
        rng: () => 0.3,
      });

      expect(deck).not.toBeNull();
      expect(deck!.speakPrompts.length).toBeLessThanOrEqual(DEFAULT_FOCUS_SPEAK_COUNT);
      if (lesson.mode === "joining_forms") {
        expect(deck!.speakPrompts).toHaveLength(0);
      } else {
        expect(deck!.speakPrompts.length).toBeGreaterThan(0);
      }
    }
  });

  test("interleaves speak steps inside micro-chunks and respects silent/focus/all modes", () => {
    const letters = makeMockLetters();
    const vowels = makeMockVowels();
    const anchorWords = makeMockAnchorWords();

    const focusDeck = buildScriptLessonDeck("script_02_letters_b", letters, vowels, {
      silentMode: false,
      speakingMode: "focus",
      anchorWords,
      rng: () => 0.3,
    });
    expect(focusDeck).not.toBeNull();
    expect(focusDeck!.speakPrompts).toHaveLength(3);
    expect(focusDeck!.totalQuizQuestions).toBe(
      focusDeck!.questions.length + focusDeck!.writePrompts.length
    );

    const firstSpeakIdx = focusDeck!.steps.findIndex((s) => s.kind === "speak");
    const lastQuizIdx = focusDeck!.steps.map((s) => s.kind).lastIndexOf("quiz");
    expect(firstSpeakIdx).toBeGreaterThan(0);
    expect(firstSpeakIdx).toBeLessThan(lastQuizIdx);

    const allDeck = buildScriptLessonDeck("script_02_letters_b", letters, vowels, {
      silentMode: false,
      speakingMode: "all",
      anchorWords,
      rng: () => 0.3,
    });
    expect(allDeck!.speakPrompts).toHaveLength(8);

    const silentModeDeck = buildScriptLessonDeck("script_02_letters_b", letters, vowels, {
      silentMode: false,
      speakingMode: "silent",
      anchorWords,
      rng: () => 0.3,
    });
    expect(silentModeDeck!.speakPrompts).toHaveLength(0);

    const globalSilentDeck = buildScriptLessonDeck("script_02_letters_b", letters, vowels, {
      silentMode: true,
      speakingMode: "all",
      anchorWords,
      rng: () => 0.3,
    });
    expect(globalSilentDeck!.speakPrompts).toHaveLength(0);

    const catchUp = buildScriptSpeakingCatchUpDeck(letters, vowels, {}, anchorWords, 5);
    expect(catchUp.speakPrompts).toHaveLength(5);

    const remediation = buildScriptRemediationDeck(["alpha_13", "alpha_14"], letters, vowels, {
      silentMode: false,
    });
    expect(remediation.length).toBeGreaterThan(0);
  });

  test("contains short, jargon-free Dutch articulation checks and zones without forbidden punctuation", () => {
    for (let order = 1; order <= 31; order++) {
      expect(ARTICULATION_CHECK_BY_ORDER[order]).toBeDefined();
      expect(ARTICULATION_ZONE_BY_ORDER[order]).toBeDefined();
    }

    const allTexts = [
      ...Object.values(ARTICULATION_CHECK_BY_ORDER).filter(Boolean),
      ...Object.values(VOWEL_ARTICULATION_CHECK_BY_ID),
      ...Object.values(DUTCH_CONTRAST_WARNING_BY_ORDER).filter(Boolean),
    ];
    for (const text of allTexts) {
      expect(text!.length).toBeLessThanOrEqual(75);
      expect(text).not.toContain("\u00B7");
      expect(text).not.toContain("\u2014");
    }
  });
});
