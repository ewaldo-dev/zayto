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
import { type ScriptRoundDefinition, SCRIPT_ROUNDS } from "./scriptRounds";
import { selectSpeakTargetIdsForLesson } from "./scriptSpeakingSelector";

export function pickUnique<T>(items: readonly T[], count: number, rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

/** So that one mistake never fails a round. */
const MIN_ROUND_QUESTIONS = 6;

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

/** Follows `keys`, so the order of the database never changes a round. */
function pickInOrder<T, K>(items: readonly T[], keys: readonly K[], getKey: (item: T) => K): T[] {
  const byKey = new Map(items.map((item) => [getKey(item), item]));
  return keys.flatMap((key) => byKey.get(key) ?? []);
}

/** The letters of the rounds of this lesson that come before `round`. */
function getEarlierOrders(round: ScriptRoundDefinition): number[] {
  return SCRIPT_ROUNDS.filter(
    (r) => r.lessonId === round.lessonId && r.number < round.number
  ).flatMap((r) => r.orders);
}

export function buildAnchorWordMap(anchorWords: readonly WordRow[]): Map<string, WordRow> {
  const map = new Map<string, WordRow>();
  for (const w of anchorWords) {
    map.set(w.id, w);
  }
  return map;
}

export function buildLetterWritePrompt(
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

export function buildVowelWritePrompt(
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
    /** Teaches only this round of the lesson. */
    round?: ScriptRoundDefinition;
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
    round,
    rng = Math.random,
  } = options;
  const splitIntoChunks = <T>(items: readonly T[]): T[][] =>
    round ? [[...items]] : splitIntoMicroChunks(items);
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
    const targetVowels = round ? pickInOrder(vowelPool, round.vowelIds, (v) => v.id) : vowelPool;

    const selectedSpeakIds = selectSpeakTargetIdsForLesson({
      lessonId: lesson.id,
      candidateIds: targetVowels.map((v) => v.id),
      speakingMode: effectiveSpeakingMode,
      speakingStates,
    });

    for (const chunk of splitIntoChunks(targetVowels)) {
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

    for (const v of pickUnique(targetVowels, Math.min(2, targetVowels.length), rng)) {
      if (
        !writingMuted &&
        pushWritePrompt(buildVowelWritePrompt(v, "guided", writePrompts.length))
      ) {
        continue;
      }
      pushQuestion(buildVowelToSoundQuestion(v, vowelPool, rng, questions.length));
    }
    if (targetVowels[0]) {
      for (const syl of pickUnique(VOCALIZED_SYLLABLES, 3, rng)) {
        pushQuestion(buildSyllableReadingQuestion(syl, rng, questions.length, targetVowels[0].id));
      }
    }

    return {
      lesson,
      ...(round && { round }),
      steps,
      introCards,
      questions,
      speakPrompts,
      writePrompts,
      totalQuizQuestions: questions.length + writePrompts.length,
    };
  }

  const targetOrders = round?.orders ?? lesson.targetOrderSyriac;
  const targetSet = new Set(targetOrders);
  const cumulativeSet = new Set([
    ...lesson.cumulativeOrderSyriac,
    ...(round && lesson.mode === "base_letters" ? getEarlierOrders(round) : []),
  ]);

  const targetLetters = round
    ? pickInOrder(allLetters, targetOrders, (l) => l.orderSyriac)
    : allLetters.filter((l) => targetSet.has(l.orderSyriac));
  const cumulativeLetters = allLetters.filter((l) => cumulativeSet.has(l.orderSyriac));

  if (lesson.mode === "base_letters") {
    const chunks = splitIntoChunks(targetLetters);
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
    const orderedTargets = targetOrders
      .map((order) => targetLetters.find((l) => l.orderSyriac === order))
      .filter((l): l is AlphabetLetterItem => Boolean(l));
    const chunks = splitIntoChunks(orderedTargets);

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
    const chunks = splitIntoChunks(targetLetters);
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

  if (round) {
    const pool =
      lesson.mode === "base_letters" ? [...cumulativeLetters, ...targetLetters] : [...allLetters];
    const distractorCount = Math.min(3, pool.length - 1);
    for (let i = 0; questions.length + writePrompts.length < MIN_ROUND_QUESTIONS; i += 1) {
      const letter = targetLetters[i % targetLetters.length];
      if (!letter || i >= MIN_ROUND_QUESTIONS * 2) break;
      const build = i % 2 === 0 ? buildLatinToSertoQuestion : buildSertoToLatinQuestion;
      pushQuestion(build(letter, pool, rng, questions.length, distractorCount));
    }
  }

  return {
    lesson,
    ...(round && { round }),
    steps,
    introCards,
    questions,
    speakPrompts,
    writePrompts,
    totalQuizQuestions: questions.length + writePrompts.length,
  };
}
