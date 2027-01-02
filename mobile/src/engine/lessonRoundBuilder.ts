import { SentenceRow, SkillPillar, WordRow } from "../db/schema";
import { SpeakingItemRecord, SpeakingMode } from "../core/db/repositories";
import { shuffle } from "../core/utils/arrayUtils";
import {
  buildWordTarget,
  extractWritableWordParts,
} from "../features/writing/engine/writingTargetBuilder";
import { WritingStage } from "../features/writing/model/writingTypes";
import { selectSpeakingTargets } from "./speakingEngine";
import {
  buildLengthMatchedDialogueOptions,
  DialogueOptionItem,
  evaluateSentenceCoreKnowledge,
  isSentenceNeedingPractice,
  isSentenceShortEnough,
  MAX_DISTRACTOR_WORD_DELTA,
  selectComprehensibleDialogueWithSource,
  SentencePracticeSummary,
  SentenceWordLink,
} from "./dialogueSelector";
import { buildSentenceBuildExercise, SentenceBuildPayload } from "./sentenceBuildBuilder";
import { filterEligibleDialogueSentences } from "./sentenceEligibility";
import { pickPhonologicalDistractors, splitSertoGraphemes } from "./suraytLinguistics";
import { isSameWordMeaning } from "./dutchMeaningModel";

export type WordLessonStepType =
  | "intro"
  | "speak_shadow"
  | "surayt_to_nl"
  | "serto_only_to_nl"
  | "nl_to_surayt"
  | "nl_to_surayt_type"
  | "serto_tile_build"
  | "word_write"
  | "audio_only";

export type LessonStepType = WordLessonStepType | "dialogue_listen" | "sentence_build";

export interface LessonOption {
  id: string;
  wordId: string;
  labelPrimary: string;
  labelSecondary?: string;
  isCorrect: boolean;
}

interface BaseLessonStep {
  stepKey: string;
  options: LessonOption[];
  skillPillar: SkillPillar;
  /** Familiarity that fades out the Latin support; in review it is the correct streak. */
  repetitions?: number;
  useUnvocalizedSerto?: boolean;
  /** The learner has not learned all letters of this word or sentence yet (ADR-028). */
  latinOnly?: boolean;
  writingStage?: WritingStage;
  isRetry?: boolean;
  isRefresher?: boolean;
}

export interface WordLessonStep extends BaseLessonStep {
  type: WordLessonStepType;
  word: WordRow;
  sentence?: SentenceRow;
  /** Asks a word of a skipped chapter (ADR-025); it counts neither for the round nor its score. */
  check?: { lessonId: string };
  /** Replaces the distractor pool of the round when the options are rebuilt. */
  optionPool?: WordRow[];
  /** The explanation after a wrong check: a card in between that is no step of the round. */
  isExplanation?: boolean;
}

export interface DialogueLessonStep extends BaseLessonStep {
  type: "dialogue_listen";
  sentence: SentenceRow;
  dialogueContextLabel?: string;
  isFallbackDialogue?: boolean;
  /** True when a paired D2 sentence_build step in this round will perform the SRS card update. */
  defersSentencePractice?: boolean;
}

export interface SentenceBuildLessonStep extends BaseLessonStep {
  type: "sentence_build";
  sentence: SentenceRow;
  sentenceBuild: SentenceBuildPayload;
  dialogueContextLabel?: string;
  isFallbackDialogue?: boolean;
  /** True when D1 dialogue_listen ran earlier in this round on the same sentence. */
  pairedWithDialogueListen?: boolean;
}

export type SentenceLessonStep = DialogueLessonStep | SentenceBuildLessonStep;
export type LessonStep = WordLessonStep | SentenceLessonStep;

export function isDialogueLessonStep(step: LessonStep): step is DialogueLessonStep {
  return step.type === "dialogue_listen";
}

export function isSentenceLessonStep(step: LessonStep): step is SentenceLessonStep {
  return step.type === "dialogue_listen" || step.type === "sentence_build";
}

/**
 * Returns true when a word is a single Serto headword (2-8 letters) that builds a
 * valid vocalized WritingTarget. Multi-word phrases are excluded from finger writing
 * so they never truncate on mobile screens.
 */
export function isWordWritable(word: Pick<WordRow, "suraytSerto">): boolean {
  const parts = extractWritableWordParts(word.suraytSerto);
  if (parts.length !== 1) return false;
  const primary = parts[0];
  const graphemes = splitSertoGraphemes(primary);
  if (graphemes.length < 2 || graphemes.length > 8) return false;
  return buildWordTarget(primary) !== null;
}

/**
 * Converts a word_write step into a non-writing fallback (serto_tile_build or phonetic typing)
 * when the learner taps "Kan nu niet schrijven" mid-session.
 */
export function convertWordWriteStepToFallback<T extends LessonStep>(step: T): T {
  if (step.type !== "word_write") return step;
  const graphemes = splitSertoGraphemes(step.word.suraytSerto);
  const fallbackType: WordLessonStepType =
    graphemes.length >= 2 && graphemes.length <= 9 ? "serto_tile_build" : "nl_to_surayt_type";
  return {
    ...step,
    type: fallbackType,
    writingStage: undefined,
  };
}

/**
 * Builds 4 unique multiple-choice options (1 correct + 3 distractors).
 * Uses phonologically similar distractors for 'audio_only' to train minimal-pair listening.
 */
export function buildOptionsForWord(
  target: WordRow,
  pool: WordRow[],
  mode: "nl" | "surayt",
  usePhonological = false
): LessonOption[] {
  let distractors: WordRow[] = [];

  if (usePhonological) {
    distractors = pickPhonologicalDistractors(target, pool, 3);
  } else {
    const seenLat = new Set<string>([target.suraytLat.trim().toLowerCase()]);
    for (const candidate of shuffle(pool)) {
      if (candidate.id === target.id) continue;
      const latKey = candidate.suraytLat.trim().toLowerCase();
      if (!candidate.translationNl.trim() || !latKey || seenLat.has(latKey)) continue;
      const sameAnswer = [target, ...distractors].some((w) =>
        isSameWordMeaning(w.translationNl, candidate.translationNl)
      );
      if (sameAnswer) continue;
      seenLat.add(latKey);
      distractors.push(candidate);
      if (distractors.length === 3) break;
    }
  }

  const allChoices = shuffle([target, ...distractors]);
  return allChoices.map((w, idx) => {
    if (mode === "surayt") {
      return {
        id: `${target.id}_opt_${idx}_${w.id}`,
        wordId: w.id,
        labelPrimary: w.suraytSerto,
        labelSecondary: w.suraytLat,
        isCorrect: w.id === target.id,
      };
    }
    return {
      id: `${target.id}_opt_${idx}_${w.id}`,
      wordId: w.id,
      labelPrimary: w.translationNl,
      isCorrect: w.id === target.id,
    };
  });
}

export interface LessonSpeakingOptions {
  mode: SpeakingMode;
  states: Readonly<Record<string, SpeakingItemRecord>>;
}

export interface LessonDialogueContext {
  learnedLessonWords: number;
  totalLessonWords: number;
  knownWordKeys: readonly string[];
  batchWordKeys?: readonly string[];
  knownWordIds?: readonly string[];
  batchWordIds?: readonly string[];
  sentenceWordLinks?: Readonly<Record<string, readonly SentenceWordLink[]>>;
  lessonOrderById?: Readonly<Record<string, number>>;
  fallbackDialogueSentences?: readonly SentenceRow[];
  sentencePracticeStates?: Readonly<Record<string, SentencePracticeSummary>>;
  anchorSentenceId?: string | null;
  knownDistractorWords?: readonly WordRow[];
}

export interface RoundWordGroups {
  groupA: WordRow[];
  groupB: WordRow[];
}

/**
 * Splits the round's new words into the two discovery blocks (Block A / Block B),
 * preserving the incoming lesson order (never sorted by word id).
 */
export function splitRoundWordGroups(newWords: readonly WordRow[]): RoundWordGroups {
  const splitIdx = newWords.length <= 2 ? newWords.length : Math.ceil(newWords.length / 2);
  return {
    groupA: newWords.slice(0, splitIdx),
    groupB: newWords.slice(splitIdx),
  };
}

/**
 * Selects which words in a discovery block receive an adaptive speaking shadow step.
 */
export function selectRoundSpeakWords(
  block: readonly WordRow[],
  speakingOptions: LessonSpeakingOptions
): WordRow[] {
  const withAudio = block.filter((w) => Boolean(w.audioUrl || w.audioAltUrl));
  if (withAudio.length === 0 || speakingOptions.mode === "silent") return [];
  const selectedIds = selectSpeakingTargets({
    candidates: withAudio,
    getId: (w) => w.id,
    mode: speakingOptions.mode,
    states: speakingOptions.states,
    maxFocusCount: 1,
  });
  return withAudio.filter((w) => selectedIds.has(w.id));
}

export interface LessonDialogueRound {
  sentence: SentenceRow | null;
  isFallback: boolean;
  d1Options: DialogueOptionItem[];
  d2Payload: SentenceBuildPayload | null;
  sourceOrder: number | undefined;
}

/**
 * Resolves the Block D round data: the target sentence (0 unknown core words, preferring the
 * backward-design anchor), its D1 listening option pool, and its D2 sentence build payload.
 */
export function resolveLessonDialogueRound(
  dialogueSentences: readonly SentenceRow[],
  batchWords: readonly WordRow[],
  dialogueContext?: LessonDialogueContext
): LessonDialogueRound {
  const eligibleDialogues = filterEligibleDialogueSentences(dialogueSentences);
  const shortOwnDialogues = eligibleDialogues.filter(isSentenceShortEnough);
  const fallbackPool = dialogueContext?.fallbackDialogueSentences
    ? filterEligibleDialogueSentences(dialogueContext.fallbackDialogueSentences).filter(
        isSentenceShortEnough
      )
    : [];
  const combinedShortPool =
    fallbackPool.length > 0 ? [...shortOwnDialogues, ...fallbackPool] : shortOwnDialogues;

  let pickedSentence: SentenceRow | null = null;
  let isFallbackSentence = false;
  const hasSentenceWordLinks = Boolean(
    dialogueContext?.sentenceWordLinks && Object.keys(dialogueContext.sentenceWordLinks).length > 0
  );

  if (combinedShortPool.length > 0) {
    if (dialogueContext) {
      const minKnown = Math.min(8, Math.ceil(dialogueContext.totalLessonWords * 0.4));
      const passesRoundGate =
        hasSentenceWordLinks || dialogueContext.learnedLessonWords >= minKnown;

      if (passesRoundGate) {
        if (dialogueContext.anchorSentenceId) {
          const anchor = shortOwnDialogues.find((s) => s.id === dialogueContext.anchorSentenceId);
          const anchorLinks = anchor ? dialogueContext.sentenceWordLinks?.[anchor.id] : undefined;
          if (anchor && anchorLinks && anchorLinks.length > 0) {
            const evalRes = evaluateSentenceCoreKnowledge(
              anchorLinks,
              new Set(dialogueContext.knownWordIds ?? []),
              new Set(dialogueContext.batchWordIds ?? [])
            );
            if (evalRes.allCoreKnown) {
              pickedSentence = anchor;
              isFallbackSentence = false;
            }
          }
        }

        if (!pickedSentence) {
          const result = selectComprehensibleDialogueWithSource(
            shortOwnDialogues,
            dialogueContext.knownWordKeys,
            {
              knownWordIds: dialogueContext.knownWordIds,
              batchWordIds: dialogueContext.batchWordIds,
              batchWordKeys: dialogueContext.batchWordKeys,
              sentenceWordLinks: dialogueContext.sentenceWordLinks,
              fallbackCandidates: fallbackPool,
              sentenceStates: dialogueContext.sentencePracticeStates,
              alreadyFiltered: true,
            }
          );
          if (result) {
            pickedSentence = result.sentence;
            isFallbackSentence = result.isFallback;
          }
        }
      }
    } else if (combinedShortPool.length >= 4) {
      pickedSentence = shuffle(shortOwnDialogues)[0] ?? null;
    }
  }

  const knownWordsForD2 = dialogueContext?.knownDistractorWords ?? batchWords;

  const tryBuildRenderableDialogue = (
    candidate: SentenceRow,
    fallbackFlag: boolean
  ): {
    sentence: SentenceRow;
    isFallback: boolean;
    d1Options: DialogueOptionItem[];
    d2Payload: SentenceBuildPayload | null;
  } | null => {
    const options =
      combinedShortPool.length >= 4
        ? buildLengthMatchedDialogueOptions(
            candidate,
            !fallbackFlag && shortOwnDialogues.length >= 4 ? shortOwnDialogues : combinedShortPool,
            `${candidate.id}_dopt`,
            true,
            MAX_DISTRACTOR_WORD_DELTA
          )
        : [];
    const payload = buildSentenceBuildExercise(candidate, knownWordsForD2);
    if (options.length === 4 || payload) {
      return {
        sentence: candidate,
        isFallback: fallbackFlag,
        d1Options: options,
        d2Payload: payload,
      };
    }
    return null;
  };

  let resolvedBlockD = pickedSentence
    ? tryBuildRenderableDialogue(pickedSentence, isFallbackSentence)
    : null;

  if (!resolvedBlockD && pickedSentence) {
    const canScanFallback = !dialogueContext || hasSentenceWordLinks;
    if (canScanFallback) {
      const triedIds = new Set([pickedSentence.id]);
      const knownWordIdSet = new Set(dialogueContext?.knownWordIds ?? []);
      const batchWordIdSet = new Set(dialogueContext?.batchWordIds ?? []);
      for (const poolEntry of [
        ...shortOwnDialogues.map((s) => ({ s, isFallback: false })),
        ...fallbackPool.map((s) => ({ s, isFallback: true })),
      ]) {
        if (triedIds.has(poolEntry.s.id)) continue;
        triedIds.add(poolEntry.s.id);
        if (
          poolEntry.isFallback &&
          !isSentenceNeedingPractice(dialogueContext?.sentencePracticeStates?.[poolEntry.s.id])
        ) {
          continue;
        }
        if (dialogueContext && hasSentenceWordLinks) {
          const links = dialogueContext.sentenceWordLinks?.[poolEntry.s.id];
          if (!links || links.length === 0) continue;
          const ok = evaluateSentenceCoreKnowledge(
            links,
            knownWordIdSet,
            batchWordIdSet
          ).allCoreKnown;
          if (!ok) continue;
        }
        const attempt = tryBuildRenderableDialogue(poolEntry.s, poolEntry.isFallback);
        if (attempt) {
          resolvedBlockD = attempt;
          break;
        }
      }
    }
  }

  pickedSentence = resolvedBlockD?.sentence ?? null;
  isFallbackSentence = resolvedBlockD?.isFallback ?? false;
  const d1Options = resolvedBlockD?.d1Options ?? [];
  const d2Payload = resolvedBlockD?.d2Payload ?? null;

  const sourceOrder = pickedSentence?.lessonId
    ? dialogueContext?.lessonOrderById?.[pickedSentence.lessonId]
    : undefined;

  return {
    sentence: pickedSentence,
    isFallback: isFallbackSentence,
    d1Options,
    d2Payload,
    sourceOrder,
  };
}
