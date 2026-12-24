import { AlphabetLetterItem, AlphabetVowelItem } from "../../../src/core/db/repositories";
import { buildAlphabetPracticeAttempt } from "../../../src/features/alphabet/model/practiceAttemptModel";
import {
  AlphabetQuizQuestion,
  buildAudioToSertoQuestion,
  buildJoiningToLetterQuestion,
  buildLatinToSertoQuestion,
  buildSertoToLatinQuestion,
  buildVowelToSoundQuestion,
  buildWriteLetterQuestion,
  buildWriteVowelQuestion,
} from "../../../src/features/alphabet/engine/alphabetQuiz";

function makeLetters(): AlphabetLetterItem[] {
  return [1, 2, 3, 4].map((order) => ({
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
  return ["a", "o", "e", "i"].map((value, idx) => ({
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

describe("buildAlphabetPracticeAttempt", () => {
  const letters = makeLetters();
  const vowels = makeVowels();
  const rng = () => 0.42;
  const baseLetter = letters[1];
  const variantLetter = letters[2];
  const vowel = vowels[0];

  function expectAttempt(
    question: AlphabetQuizQuestion | null,
    expected: {
      itemId: string;
      itemType: "letter" | "vowel";
      itemKind: "base_letter" | "variant" | "vowel";
      skillPillar: string;
    }
  ) {
    expect(question).not.toBeNull();
    const attempt = buildAlphabetPracticeAttempt(question!, true, 120, letters, vowels);
    expect(attempt).not.toBeNull();
    expect(attempt?.itemId).toBe(expected.itemId);
    expect(attempt?.itemType).toBe(expected.itemType);
    expect(attempt?.scriptItemKind).toBe(expected.itemKind);
    expect(attempt?.skillPillar).toBe(expected.skillPillar);
    expect(attempt?.responseTimeMs).toBe(400);
  }

  test("logs every real alphabetical question and writing type with the right item and pillar", () => {
    expectAttempt(buildAudioToSertoQuestion(baseLetter, letters, rng, 0), {
      itemId: baseLetter.id,
      itemType: "letter",
      itemKind: "base_letter",
      skillPillar: "listening",
    });
    expectAttempt(buildSertoToLatinQuestion(baseLetter, letters, rng, 1), {
      itemId: baseLetter.id,
      itemType: "letter",
      itemKind: "base_letter",
      skillPillar: "serto_reading",
    });
    expectAttempt(buildLatinToSertoQuestion(variantLetter, letters, rng, 2), {
      itemId: variantLetter.id,
      itemType: "letter",
      itemKind: "variant",
      skillPillar: "serto_reading",
    });
    expectAttempt(buildJoiningToLetterQuestion(baseLetter, letters, rng, 3), {
      itemId: baseLetter.id,
      itemType: "letter",
      itemKind: "base_letter",
      skillPillar: "grammar_roots",
    });
    expectAttempt(buildVowelToSoundQuestion(vowel, vowels, rng, 4), {
      itemId: vowel.id,
      itemType: "vowel",
      itemKind: "vowel",
      skillPillar: "serto_reading",
    });
    expectAttempt(buildWriteLetterQuestion(variantLetter, 5, "copy", "isolated"), {
      itemId: variantLetter.id,
      itemType: "letter",
      itemKind: "variant",
      skillPillar: "serto_reading",
    });
    expectAttempt(buildWriteVowelQuestion(vowel, 6), {
      itemId: vowel.id,
      itemType: "vowel",
      itemKind: "vowel",
      skillPillar: "serto_reading",
    });
  });

  test("rejects synthetic syllable IDs before logging", () => {
    const synthetic: AlphabetQuizQuestion = {
      id: "se_syl_1",
      type: "vowel_to_sound",
      promptTitleNl: "Hoe lees je deze lettergreep?",
      promptSerto: "ܒܰܒ",
      options: [],
      correctOptionId: "syl_bab",
      explanationNl: "",
    };
    expect(buildAlphabetPracticeAttempt(synthetic, true, 1500, letters, vowels)).toBeNull();
  });
});
