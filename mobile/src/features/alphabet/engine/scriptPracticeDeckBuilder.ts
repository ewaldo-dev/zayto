import {
  AlphabetLetterItem,
  AlphabetVowelItem,
  ScriptSpeakingItemRecord,
} from "../../../core/db/repositories";
import { WordRow } from "../../../db/schema";
import {
  AlphabetQuizQuestion,
  buildAudioToSertoQuestion,
  buildJoiningToLetterQuestion,
  buildLatinToSertoQuestion,
  buildSertoToLatinQuestion,
  buildVowelToSoundQuestion,
} from "./alphabetQuiz";
import {
  SCRIPT_LESSONS,
  type ScriptLessonDeck,
  type ScriptLessonStep,
  type ScriptWritePrompt,
} from "./scriptCurriculum";
import {
  buildAnchorWordMap,
  buildLetterWritePrompt,
  buildVowelWritePrompt,
  pickUnique,
} from "./scriptLessonDeckBuilder";
import {
  buildSingleLetterSpeakPrompt,
  buildSingleVowelSpeakPrompt,
  ScriptSpeakPrompt,
} from "./scriptPronunciationMeta";
import { selectCatchUpSpeakItems } from "./scriptSpeakingSelector";

/**
 * Builds a focused catch-up speaking deck prioritizing deferred, pinned, needs_practice,
 * and unspoken characters across all 38 script items.
 */
export function buildScriptSpeakingCatchUpDeck(
  allLetters: readonly AlphabetLetterItem[],
  allVowels: readonly AlphabetVowelItem[],
  speakingStates: Readonly<Record<string, ScriptSpeakingItemRecord>>,
  anchorWords: readonly WordRow[] = [],
  maxCount = 6
): ScriptLessonDeck {
  const anchorWordMap = buildAnchorWordMap(anchorWords);
  const { letters, vowels, orderedIds } = selectCatchUpSpeakItems({
    allLetters,
    allVowels,
    speakingStates,
    maxCount,
  });

  const letterById = new Map(letters.map((l) => [l.id, l]));
  const vowelById = new Map(vowels.map((v) => [v.id, v]));
  const speakPrompts: ScriptSpeakPrompt[] = [];
  const steps: ScriptLessonStep[] = [];

  for (const id of orderedIds) {
    const letter = letterById.get(id);
    const vowel = vowelById.get(id);
    const prompt = letter
      ? buildSingleLetterSpeakPrompt(letter, anchorWordMap)
      : vowel
        ? buildSingleVowelSpeakPrompt(vowel, anchorWordMap)
        : null;
    if (prompt) {
      speakPrompts.push(prompt);
      steps.push({ kind: "speak", prompt });
    }
  }

  return {
    lesson: {
      ...SCRIPT_LESSONS[0],
      titleNl: "Uitspraak bijwerken",
      dashboardTitleNl: "Uitspraak bijwerken",
      subtitleNl: "Oefen je openstaande en gepinde klanken",
    },
    steps,
    introCards: [],
    questions: [],
    speakPrompts,
    writePrompts: [],
    totalQuizQuestions: 0,
  };
}

/**
 * Builds a focused 5-question remediation or weak-character practice deck
 * targeting missed letter/vowel IDs (from Fasetoets 1 or SRS weak items).
 */
export function buildScriptRemediationDeck(
  targetItemIds: readonly string[],
  allLetters: readonly AlphabetLetterItem[],
  allVowels: readonly AlphabetVowelItem[],
  options: { silentMode?: boolean; rng?: () => number; count?: number } = {}
): AlphabetQuizQuestion[] {
  const { silentMode = false, rng = Math.random, count = 5 } = options;
  const letterById = new Map(allLetters.map((l) => [l.id, l]));
  const vowelById = new Map(allVowels.map((v) => [v.id, v]));
  const suraytVowels = allVowels.filter(
    (v) => v.system === "surayt" && Boolean(v.symbolSerto && v.latinValue)
  );
  const vowelPool = suraytVowels.length >= 4 ? suraytVowels : allVowels;

  const questions: AlphabetQuizQuestion[] = [];
  const uniqueIds = Array.from(new Set(targetItemIds));

  for (let i = 0; i < uniqueIds.length && questions.length < count; i++) {
    const id = uniqueIds[i];
    const letter = letterById.get(id);
    if (letter) {
      let q: AlphabetQuizQuestion | null = null;
      if (!silentMode && i % 3 === 0 && letter.audioKind === "letter_name" && letter.audioUrl) {
        q = buildAudioToSertoQuestion(letter, allLetters, rng, questions.length);
      } else if (i % 3 === 1) {
        q = buildLatinToSertoQuestion(letter, allLetters, rng, questions.length);
      }
      if (!q) q = buildSertoToLatinQuestion(letter, allLetters, rng, questions.length);
      if (q) questions.push(q);
      continue;
    }

    const vowel = vowelById.get(id);
    if (vowel) {
      const q = buildVowelToSoundQuestion(vowel, vowelPool, rng, questions.length);
      if (q) questions.push(q);
    }
  }

  const fallbackPool = pickUnique(allLetters, Math.max(count, 6), rng);
  let cursor = 0;
  while (questions.length < count && cursor < fallbackPool.length) {
    const q = buildSertoToLatinQuestion(fallbackPool[cursor], allLetters, rng, questions.length);
    if (q) questions.push(q);
    cursor += 1;
  }

  return questions;
}

/**
 * Builds a short, varied 3-step micro-drill for a single weak character:
 * recognition, listening (or reverse recognition), and guided writing (or joining/reverse).
 */
export function buildSingleItemWeakDeck(
  targetItemId: string,
  allLetters: readonly AlphabetLetterItem[],
  allVowels: readonly AlphabetVowelItem[],
  options: { silentMode?: boolean; writingMuted?: boolean; rng?: () => number } = {}
): ScriptLessonDeck | null {
  const { silentMode = false, writingMuted = false, rng = Math.random } = options;
  const letter = allLetters.find((l) => l.id === targetItemId) ?? null;
  const vowel = allVowels.find((v) => v.id === targetItemId) ?? null;
  if (!letter && !vowel) return null;

  const steps: ScriptLessonStep[] = [];
  const questions: AlphabetQuizQuestion[] = [];
  const writePrompts: ScriptWritePrompt[] = [];

  const pushQuiz = (q: AlphabetQuizQuestion | null) => {
    if (!q) return;
    questions.push(q);
    steps.push({ kind: "quiz", question: q });
  };

  const pushWrite = (p: ScriptWritePrompt | null): boolean => {
    if (!p) return false;
    writePrompts.push(p);
    steps.push({ kind: "write", prompt: p });
    return true;
  };

  if (letter) {
    // 1. Visual recognition (Serto -> sound)
    pushQuiz(buildSertoToLatinQuestion(letter, allLetters, rng, 0));

    // 2. Listening (audio -> Serto) or reverse recognition (sound -> Serto)
    let usedReverse = false;
    if (!silentMode && letter.audioKind === "letter_name" && letter.audioUrl) {
      pushQuiz(buildAudioToSertoQuestion(letter, allLetters, rng, 1));
    } else {
      usedReverse = true;
      pushQuiz(buildLatinToSertoQuestion(letter, allLetters, rng, 1));
    }

    // 3. Guided writing, or a distinct third recognition modality
    const wrote =
      !writingMuted && pushWrite(buildLetterWritePrompt(letter, "isolated", "guided", 2));
    if (!wrote) {
      const third =
        buildJoiningToLetterQuestion(letter, allLetters, rng, 2) ??
        (!usedReverse ? buildLatinToSertoQuestion(letter, allLetters, rng, 2) : null);
      pushQuiz(third);
    }

    return {
      lesson: {
        ...SCRIPT_LESSONS[0],
        titleNl: `Herhalen: ${letter.nameLat}`,
        dashboardTitleNl: `Herhalen: ${letter.nameLat}`,
        subtitleNl: "Korte gerichte oefenronde",
      },
      steps,
      introCards: [],
      questions,
      speakPrompts: [],
      writePrompts,
      totalQuizQuestions: questions.length + writePrompts.length,
    };
  }

  // Vowel micro-drill: recognition + guided writing + fresh contrast check
  const suraytVowels = allVowels.filter(
    (v) => v.system === "surayt" && Boolean(v.symbolSerto && v.latinValue)
  );
  const vowelPool = suraytVowels.length >= 4 ? suraytVowels : allVowels;
  if (vowel) {
    pushQuiz(buildVowelToSoundQuestion(vowel, vowelPool, rng, 0));
    if (!writingMuted) {
      pushWrite(buildVowelWritePrompt(vowel, "guided", 1));
    }
    if (steps.length < 3) {
      pushQuiz(buildVowelToSoundQuestion(vowel, vowelPool, rng, 2));
    }

    return {
      lesson: {
        ...SCRIPT_LESSONS[0],
        titleNl: `Herhalen: ${vowel.nameLat}`,
        dashboardTitleNl: `Herhalen: ${vowel.nameLat}`,
        subtitleNl: "Korte gerichte oefenronde",
      },
      steps,
      introCards: [],
      questions,
      speakPrompts: [],
      writePrompts,
      totalQuizQuestions: questions.length + writePrompts.length,
    };
  }

  return null;
}
