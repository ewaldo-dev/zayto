import {
  AlphabetLetterItem,
  AlphabetVowelItem,
  ScriptSpeakingItemRecord,
  ScriptSpeakingMode,
} from "../../../core/db/repositories";
import { WordRow } from "../../../db/schema";
import { SertoContextualForm } from "../../../engine/suraytLinguistics";
import { buildLetterTarget } from "../../writing/engine/writingTargetBuilder";
import { WritingStage } from "../../writing/model/writingTypes";
import {
  AlphabetQuizQuestion,
  buildAudioToSertoQuestion,
  buildJoiningToLetterQuestion,
  buildLatinToSertoQuestion,
  buildSertoToLatinQuestion,
  buildVowelToSoundQuestion,
  formatVowelCarrierSerto,
} from "./alphabetQuiz";
import {
  SCRIPT_LESSONS,
  type ScriptIntroCard,
  type ScriptLessonDeck,
  type ScriptLessonStep,
  type ScriptWritePrompt,
} from "./scriptCurriculum";
import { buildSyllableReadingQuestion, VOCALIZED_SYLLABLES } from "./scriptExamEngine";
import { buildLetterIntroCard, buildVowelIntroCard } from "./scriptIntroCardBuilder";
import {
  buildSingleLetterSpeakPrompt,
  buildSingleVowelSpeakPrompt,
  ScriptSpeakPrompt,
} from "./scriptPronunciationMeta";
import { selectCatchUpSpeakItems, selectSpeakTargetIdsForLesson } from "./scriptSpeakingSelector";

function pickUnique<T>(items: readonly T[], count: number, rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

/**
 * Splits target items into working-memory-safe micro-chunks of 2-3 items
 * (Cowan, 2001: 3 +/- 1 unchunked items).
 */
function splitIntoMicroChunks<T>(items: readonly T[]): T[][] {
  if (items.length <= 3) return items.length > 0 ? [[...items]] : [];
  const sizes =
    items.length === 7
      ? [3, 2, 2]
      : items.length === 8
        ? [3, 3, 2]
        : items.length === 9
          ? [3, 3, 3]
          : items.length === 4
            ? [2, 2]
            : items.length === 5
              ? [2, 3]
              : items.length === 6
                ? [3, 3]
                : [];

  const chunks: T[][] = [];
  if (sizes.length > 0) {
    let cursor = 0;
    for (const sz of sizes) {
      chunks.push(items.slice(cursor, cursor + sz));
      cursor += sz;
    }
    return chunks;
  }

  for (let i = 0; i < items.length; i += 3) {
    chunks.push(items.slice(i, i + 3));
  }
  return chunks;
}

function resolveEffectiveSpeakingMode(
  silentMode: boolean,
  speakingMode?: ScriptSpeakingMode,
  speakingEnabled?: boolean
): ScriptSpeakingMode {
  if (silentMode) return "silent";
  if (speakingMode === "silent" || speakingMode === "focus" || speakingMode === "all") {
    return speakingMode;
  }
  return speakingEnabled === false ? "silent" : "focus";
}

function buildAnchorWordMap(anchorWords: readonly WordRow[]): Map<string, WordRow> {
  const map = new Map<string, WordRow>();
  for (const w of anchorWords) {
    map.set(w.id, w);
  }
  return map;
}

function buildLetterWritePrompt(
  letter: AlphabetLetterItem,
  form: SertoContextualForm,
  stage: WritingStage,
  idx: number
): ScriptWritePrompt | null {
  const glyph = letter.sertoIsolated.trim();
  if (!glyph || !buildLetterTarget(glyph, { form })) return null;
  const formLabel =
    form === "initial"
      ? "Beginvorm"
      : form === "medial"
        ? "Middenvorm"
        : form === "final"
          ? "Eindvorm"
          : "Losse vorm";
  return {
    id: `sw_letter_${idx}_${letter.id}_${form}`,
    itemId: letter.id,
    itemType: "letter",
    sertoGlyph: glyph,
    contextualForm: form,
    stage,
    titleNl: `Schrijf: ${letter.nameLat}`,
    subtitleNl:
      form === "isolated" ? `Klank: ${letter.latinChar}` : `${formLabel} (${letter.latinChar})`,
    audioUrl: letter.audioUrl ?? null,
    audioAltUrl: letter.audioAltUrl ?? null,
  };
}

function buildVowelWritePrompt(
  vowel: AlphabetVowelItem,
  stage: WritingStage,
  idx: number
): ScriptWritePrompt | null {
  const carrier = formatVowelCarrierSerto(vowel.symbolSerto);
  if (!carrier || !buildLetterTarget(carrier)) return null;
  return {
    id: `sw_vowel_${idx}_${vowel.id}`,
    itemId: vowel.id,
    itemType: "vowel",
    sertoGlyph: carrier,
    contextualForm: "isolated",
    stage,
    titleNl: `Schrijf: ${vowel.nameLat}`,
    subtitleNl: `Klank: ${vowel.latinValue}`,
    audioUrl: vowel.audioUrl ?? null,
    audioAltUrl: vowel.audioAltUrl ?? null,
  };
}

/**
 * Builds an interleaved micro-loop deck of teach-first intro cards, immediate in-chunk
 * speaking prompts, retrieval questions, and writing prompts for one script lesson.
 */
export function buildScriptLessonDeck(
  lessonId: string,
  allLetters: readonly AlphabetLetterItem[],
  allVowels: readonly AlphabetVowelItem[],
  options: {
    silentMode?: boolean;
    speakingEnabled?: boolean;
    speakingMode?: ScriptSpeakingMode;
    speakingStates?: Readonly<Record<string, ScriptSpeakingItemRecord>>;
    writingMuted?: boolean;
    anchorWords?: readonly WordRow[];
    rng?: () => number;
  } = {}
): ScriptLessonDeck | null {
  const lesson = SCRIPT_LESSONS.find((l) => l.id === lessonId) ?? null;
  if (!lesson) return null;

  const {
    silentMode = false,
    speakingEnabled = true,
    speakingMode,
    speakingStates = {},
    writingMuted = false,
    anchorWords = [],
    rng = Math.random,
  } = options;
  const effectiveSpeakingMode = resolveEffectiveSpeakingMode(
    silentMode,
    speakingMode,
    speakingEnabled
  );
  const anchorWordMap = buildAnchorWordMap(anchorWords);

  const steps: ScriptLessonStep[] = [];
  const introCards: ScriptIntroCard[] = [];
  const questions: AlphabetQuizQuestion[] = [];
  const speakPrompts: ScriptSpeakPrompt[] = [];
  const writePrompts: ScriptWritePrompt[] = [];

  const pushIntro = (card: ScriptIntroCard) => {
    introCards.push(card);
    steps.push({ kind: "intro", card });
  };

  const pushQuestion = (q: AlphabetQuizQuestion | null) => {
    if (!q) return;
    questions.push(q);
    steps.push({ kind: "quiz", question: q });
  };

  const pushSpeakPrompt = (prompt: ScriptSpeakPrompt | null) => {
    if (!prompt) return;
    speakPrompts.push(prompt);
    steps.push({ kind: "speak", prompt });
  };

  const pushWritePrompt = (prompt: ScriptWritePrompt | null): boolean => {
    if (!prompt) return false;
    writePrompts.push(prompt);
    steps.push({ kind: "write", prompt });
    return true;
  };

  if (lesson.mode === "vowels") {
    const suraytVowels = allVowels.filter(
      (v) => v.system === "surayt" && Boolean(v.symbolSerto && v.latinValue)
    );
    const vowelPool =
      suraytVowels.length >= 4
        ? suraytVowels
        : allVowels.filter((v) => Boolean(v.symbolSerto && v.latinValue));

    const selectedSpeakIds = selectSpeakTargetIdsForLesson({
      lessonId: lesson.id,
      candidateIds: vowelPool.map((v) => v.id),
      speakingMode: effectiveSpeakingMode,
      speakingStates,
    });

    for (const chunk of splitIntoMicroChunks(vowelPool)) {
      for (const v of chunk) {
        pushIntro(buildVowelIntroCard(v));
      }
      for (const v of chunk) {
        if (selectedSpeakIds.has(v.id)) {
          pushSpeakPrompt(buildSingleVowelSpeakPrompt(v, anchorWordMap));
        }
      }
      for (const v of pickUnique(chunk, chunk.length, rng)) {
        pushQuestion(buildVowelToSoundQuestion(v, vowelPool, rng, questions.length));
      }
    }

    for (const v of pickUnique(vowelPool, Math.min(2, vowelPool.length), rng)) {
      if (
        !writingMuted &&
        pushWritePrompt(buildVowelWritePrompt(v, "guided", writePrompts.length))
      ) {
        continue;
      }
      pushQuestion(buildVowelToSoundQuestion(v, vowelPool, rng, questions.length));
    }
    const fallbackVowelId = vowelPool[0]?.id ?? "vowel_ftoho";
    for (const syl of pickUnique(VOCALIZED_SYLLABLES, 3, rng)) {
      pushQuestion(buildSyllableReadingQuestion(syl, rng, questions.length, fallbackVowelId));
    }

    return {
      lesson,
      steps,
      introCards,
      questions,
      speakPrompts,
      writePrompts,
      totalQuizQuestions: questions.length + writePrompts.length,
    };
  }

  const targetSet = new Set(lesson.targetOrderSyriac);
  const cumulativeSet = new Set(lesson.cumulativeOrderSyriac);

  const targetLetters = allLetters.filter((l) => targetSet.has(l.orderSyriac));
  const cumulativeLetters = allLetters.filter((l) => cumulativeSet.has(l.orderSyriac));

  if (lesson.mode === "base_letters") {
    const chunks = splitIntoMicroChunks(targetLetters);
    const seenLetters: AlphabetLetterItem[] = [...cumulativeLetters];
    const isFirstLesson = lesson.order === 1;
    const selectedSpeakIds = selectSpeakTargetIdsForLesson({
      lessonId: lesson.id,
      candidateIds: targetLetters.map((l) => l.id),
      candidateOrderById: new Map(targetLetters.map((l) => [l.id, l.orderSyriac])),
      speakingMode: effectiveSpeakingMode,
      speakingStates,
    });
    let qFlip = 0;
    let introIdx = 0;

    for (const chunk of chunks) {
      for (const letter of chunk) {
        pushIntro(
          buildLetterIntroCard(letter, {
            includeForms: false,
            includeWord: false,
            showFocusReminder: isFirstLesson && introIdx < 2,
          })
        );
        introIdx += 1;
      }
      for (const letter of chunk) {
        if (selectedSpeakIds.has(letter.id)) {
          pushSpeakPrompt(buildSingleLetterSpeakPrompt(letter, anchorWordMap));
        }
      }
      seenLetters.push(...chunk);

      const availableDistractors = Math.min(3, Math.max(2, seenLetters.length - 1));
      for (const letter of pickUnique(chunk, chunk.length, rng)) {
        let q: AlphabetQuizQuestion | null = null;
        if (
          !silentMode &&
          qFlip % 2 === 0 &&
          letter.audioKind === "letter_name" &&
          letter.audioUrl
        ) {
          q = buildAudioToSertoQuestion(
            letter,
            seenLetters,
            rng,
            questions.length,
            availableDistractors
          );
        } else {
          q = buildSertoToLatinQuestion(
            letter,
            seenLetters,
            rng,
            questions.length,
            availableDistractors
          );
        }
        qFlip += 1;
        if (!q) {
          q = buildSertoToLatinQuestion(
            letter,
            seenLetters,
            rng,
            questions.length,
            availableDistractors
          );
        }
        pushQuestion(q);
      }
    }

    // Replace 2 end latin_to_serto questions with guided letter writing (+0 extra steps)
    for (const letter of pickUnique(targetLetters, Math.min(2, targetLetters.length), rng)) {
      if (
        !writingMuted &&
        pushWritePrompt(buildLetterWritePrompt(letter, "isolated", "guided", writePrompts.length))
      ) {
        continue;
      }
      pushQuestion(buildLatinToSertoQuestion(letter, seenLetters, rng, questions.length));
    }
    // Replace 1 cumulative question with a faded writing review (or 1 in-chunk quiz on Lesson 1)
    const cumulativePicks = pickUnique(
      cumulativeLetters,
      Math.min(2, cumulativeLetters.length),
      rng
    );
    cumulativePicks.forEach((prevLetter, cIdx) => {
      if (
        !writingMuted &&
        cIdx === 0 &&
        pushWritePrompt(buildLetterWritePrompt(prevLetter, "isolated", "copy", writePrompts.length))
      ) {
        return;
      }
      const q =
        !silentMode && prevLetter.audioKind === "letter_name" && prevLetter.audioUrl
          ? buildAudioToSertoQuestion(prevLetter, seenLetters, rng, questions.length)
          : buildSertoToLatinQuestion(prevLetter, seenLetters, rng, questions.length);
      pushQuestion(q);
    });
    if (!writingMuted && cumulativePicks.length === 0 && targetLetters.length > 0) {
      // Lesson 1 has no cumulative letters: swap 1 earlier quiz step with a 3rd guided write step
      const extraLetter = targetLetters[Math.min(2, targetLetters.length - 1)];
      const extraWrite = buildLetterWritePrompt(
        extraLetter,
        "isolated",
        "guided",
        writePrompts.length
      );
      const lastQuizIdx = steps.findIndex((s) => s.kind === "quiz");
      if (extraWrite && lastQuizIdx >= 0) {
        const removed = steps[lastQuizIdx];
        if (removed.kind === "quiz") {
          const qIdx = questions.indexOf(removed.question);
          if (qIdx >= 0) questions.splice(qIdx, 1);
          writePrompts.push(extraWrite);
          steps[lastQuizIdx] = { kind: "write", prompt: extraWrite };
        }
      }
    }
  } else if (lesson.mode === "joining_forms") {
    const orderedTargets = lesson.targetOrderSyriac
      .map((order) => targetLetters.find((l) => l.orderSyriac === order))
      .filter((l): l is AlphabetLetterItem => Boolean(l));
    const chunks = splitIntoMicroChunks(orderedTargets);

    for (const chunk of chunks) {
      for (const baseLetter of chunk) {
        pushIntro(buildLetterIntroCard(baseLetter, { includeForms: true, includeWord: false }));
      }
      for (const baseLetter of pickUnique(chunk, chunk.length, rng)) {
        const joinQ = buildJoiningToLetterQuestion(baseLetter, allLetters, rng, questions.length);
        pushQuestion(
          joinQ ?? buildSertoToLatinQuestion(baseLetter, allLetters, rng, questions.length)
        );
      }
    }

    for (const baseLetter of pickUnique(orderedTargets, Math.min(2, orderedTargets.length), rng)) {
      const targetForm: SertoContextualForm =
        baseLetter.joiningType === "right_only" ? "final" : "initial";
      if (
        !writingMuted &&
        pushWritePrompt(
          buildLetterWritePrompt(baseLetter, targetForm, "guided", writePrompts.length)
        )
      ) {
        continue;
      }
      const joinQ = buildJoiningToLetterQuestion(baseLetter, allLetters, rng, questions.length);
      if (joinQ) pushQuestion(joinQ);
    }
  } else {
    const chunks = splitIntoMicroChunks(targetLetters);
    const selectedSpeakIds = selectSpeakTargetIdsForLesson({
      lessonId: lesson.id,
      candidateIds: targetLetters.map((l) => l.id),
      candidateOrderById: new Map(targetLetters.map((l) => [l.id, l.orderSyriac])),
      speakingMode: effectiveSpeakingMode,
      speakingStates,
    });

    for (const chunk of chunks) {
      for (const variant of chunk) {
        pushIntro(buildLetterIntroCard(variant, { includeForms: false, includeWord: true }));
      }
      for (const variant of chunk) {
        if (selectedSpeakIds.has(variant.id)) {
          pushSpeakPrompt(buildSingleLetterSpeakPrompt(variant, anchorWordMap));
        }
      }
      for (const variant of pickUnique(chunk, Math.min(2, chunk.length), rng)) {
        pushQuestion(buildSertoToLatinQuestion(variant, allLetters, rng, questions.length));
      }
    }

    for (const variant of pickUnique(targetLetters, Math.min(2, targetLetters.length), rng)) {
      if (
        !writingMuted &&
        pushWritePrompt(buildLetterWritePrompt(variant, "isolated", "guided", writePrompts.length))
      ) {
        continue;
      }
      pushQuestion(buildLatinToSertoQuestion(variant, allLetters, rng, questions.length));
    }
  }

  return {
    lesson,
    steps,
    introCards,
    questions,
    speakPrompts,
    writePrompts,
    totalQuizQuestions: questions.length + writePrompts.length,
  };
}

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

/**
 * Converts upcoming unanswered audio_to_serto quiz steps into visual serto_to_latin
 * steps when a learner enables silent mode mid-lesson (preserving prior steps).
 */
export function convertAudioStepsForSilentMode<T extends ScriptLessonStep>(
  steps: readonly T[],
  fromIndex: number,
  allLetters: readonly AlphabetLetterItem[],
  rng: () => number = Math.random
): T[] {
  const letterById = new Map(allLetters.map((l) => [l.id, l]));
  const result: T[] = [];

  for (let idx = 0; idx < steps.length; idx++) {
    const step = steps[idx];
    if (idx < fromIndex || step.kind !== "quiz" || step.question.type !== "audio_to_serto") {
      result.push(step);
      continue;
    }

    const target = letterById.get(step.question.correctOptionId);
    if (!target) continue;

    const maxDistractors = Math.max(1, Math.min(3, step.question.options.length - 1));
    const replacement = buildSertoToLatinQuestion(target, allLetters, rng, idx, maxDistractors);
    if (!replacement) continue;

    result.push({
      ...step,
      question: replacement,
    });
  }

  return result;
}

/**
 * Converts upcoming unanswered write steps into equivalent visual quiz steps when a learner
 * taps "Kan nu niet schrijven", keeping lesson step count and accuracy denominator intact.
 */
export function convertWriteStepsForSkipMode<T extends ScriptLessonStep>(
  steps: readonly T[],
  fromIndex: number,
  allLetters: readonly AlphabetLetterItem[],
  allVowels: readonly AlphabetVowelItem[],
  rng: () => number = Math.random
): T[] {
  const letterById = new Map(allLetters.map((l) => [l.id, l]));
  const vowelById = new Map(allVowels.map((v) => [v.id, v]));
  const suraytVowels = allVowels.filter(
    (v) => v.system === "surayt" && Boolean(v.symbolSerto && v.latinValue)
  );
  const vowelPool = suraytVowels.length >= 4 ? suraytVowels : allVowels;
  const result: T[] = [];

  for (let idx = 0; idx < steps.length; idx += 1) {
    const step = steps[idx];
    if (idx < fromIndex || step.kind !== "write") {
      result.push(step);
      continue;
    }

    let replacement: AlphabetQuizQuestion | null = null;
    if (step.prompt.itemType === "vowel") {
      const vowel = vowelById.get(step.prompt.itemId);
      if (vowel) {
        replacement = buildVowelToSoundQuestion(vowel, vowelPool, rng, idx);
      }
    } else {
      const letter = letterById.get(step.prompt.itemId);
      if (letter) {
        replacement =
          step.prompt.contextualForm !== "isolated"
            ? (buildJoiningToLetterQuestion(letter, allLetters, rng, idx) ??
              buildLatinToSertoQuestion(letter, allLetters, rng, idx))
            : buildLatinToSertoQuestion(letter, allLetters, rng, idx);
      }
    }

    if (replacement) {
      const { prompt: _removedPrompt, ...rest } = step;
      void _removedPrompt;
      result.push({ ...rest, kind: "quiz", question: replacement } as unknown as T);
    } else {
      result.push(step);
    }
  }

  return result;
}
