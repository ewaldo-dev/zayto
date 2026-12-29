import { AlphabetLetterItem, AlphabetVowelItem } from "../../../src/core/db/repositories";
import { buildSingleItemWeakDeck } from "../../../src/features/alphabet/engine/scriptPracticeDeckBuilder";

function makeLetter(
  id: string,
  order: number,
  nameLat: string,
  serto: string,
  latinChar: string,
  joiningType: "dual" | "right_only" = "dual"
): AlphabetLetterItem {
  return {
    id,
    orderSyriac: order,
    orderLatin: order,
    nameLat,
    latinChar,
    latinUpper: latinChar.toUpperCase(),
    phoneticValue: latinChar,
    sertoIsolated: serto,
    sertoInitial: serto,
    sertoMedial: serto,
    sertoFinal: serto,
    joiningType,
    exampleInitialSerto: serto,
    exampleMedialSerto: serto,
    exampleFinalSerto: serto,
    isBegadkefat: false,
    begadkefatExamples: [],
    pronunciationNoteNl: "",
    examples: [],
    audioUrl: `audio/${id}.mp3`,
    audioAltUrl: null,
    audioVerified: true,
    audioKind: "letter_name",
    audioExampleLabel: nameLat,
  };
}

function makeVowel(
  id: string,
  orderIndex: number,
  nameLat: string,
  symbolSerto: string,
  latinValue: string
): AlphabetVowelItem {
  return {
    id,
    orderIndex,
    system: "surayt",
    nameLat,
    latinValue,
    symbolSerto,
    position: "above",
    isShort: true,
    explanationNl: "",
    examples: [],
    audioUrl: null,
    audioAltUrl: null,
    audioVerified: false,
  };
}

const SAMPLE_LETTERS: AlphabetLetterItem[] = [
  makeLetter("letter_olaf", 1, "Olaf", "ܐ", "a", "right_only"),
  makeLetter("letter_beth", 2, "Beth", "ܒ", "b", "dual"),
  makeLetter("letter_gomal", 4, "Gomal", "ܓ", "g", "dual"),
  makeLetter("letter_dolath", 7, "Dolath", "ܕ", "d", "right_only"),
];

const SAMPLE_VOWELS: AlphabetVowelItem[] = [
  makeVowel("vowel_pthoho", 1, "Pthoho", "ܰ", "a"),
  makeVowel("vowel_zqofo", 2, "Zqofo", "ܳ", "o"),
  makeVowel("vowel_rboso", 3, "Rboso", "ܶ", "e"),
  makeVowel("vowel_hboso", 4, "Hboso", "ܺ", "i"),
];

describe("buildSingleItemWeakDeck", () => {
  test("creates a varied 3-step micro-drill (recognition, listening, writing) for a single letter", () => {
    const deck = buildSingleItemWeakDeck("letter_beth", SAMPLE_LETTERS, SAMPLE_VOWELS, {
      silentMode: false,
      writingMuted: false,
      rng: () => 0.42,
    });

    expect(deck).not.toBeNull();
    expect(deck!.steps).toHaveLength(3);
    expect(deck!.totalQuizQuestions).toBe(3);
    expect(deck!.steps[0].kind).toBe("quiz");
    expect(deck!.steps[1].kind).toBe("quiz");
    expect(deck!.steps[2].kind).toBe("write");

    if (deck!.steps[0].kind === "quiz" && deck!.steps[1].kind === "quiz") {
      expect(deck!.steps[0].question.type).toBe("serto_to_latin");
      expect(deck!.steps[1].question.type).toBe("audio_to_serto");
      expect(deck!.steps[0].question.options.length).toBeGreaterThanOrEqual(3);
    }
  });

  test("falls back cleanly to 3 distinct visual modalities when silent and writing-muted", () => {
    const deck = buildSingleItemWeakDeck("letter_beth", SAMPLE_LETTERS, SAMPLE_VOWELS, {
      silentMode: true,
      writingMuted: true,
      rng: () => 0.42,
    });

    expect(deck).not.toBeNull();
    expect(deck!.steps).toHaveLength(3);
    const quizTypes = deck!.steps
      .filter((s) => s.kind === "quiz")
      .map((s) => (s.kind === "quiz" ? s.question.type : ""));
    expect(new Set(quizTypes).size).toBe(3);
  });

  test("creates a focused short drill for a single vowel", () => {
    const deck = buildSingleItemWeakDeck("vowel_pthoho", SAMPLE_LETTERS, SAMPLE_VOWELS, {
      silentMode: false,
      writingMuted: false,
      rng: () => 0.42,
    });

    expect(deck).not.toBeNull();
    expect(deck!.steps.length).toBeGreaterThanOrEqual(2);
    expect(deck!.steps.length).toBeLessThanOrEqual(3);
    expect(deck!.totalQuizQuestions).toBe(deck!.questions.length + deck!.writePrompts.length);
  });
});
