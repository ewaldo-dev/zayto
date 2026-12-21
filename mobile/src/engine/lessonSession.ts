import { SentenceRow, SkillPillar, WordRow } from "../db/schema";
import { DueReviewCard, SpeakingItemRecord, SpeakingMode } from "../core/db/repositories";
import { shuffle } from "../core/utils/arrayUtils";
import {
  buildWordTarget,
  extractWritableWordParts,
} from "../features/writing/engine/writingTargetBuilder";
import { WritingStage } from "../features/writing/model/writingTypes";
import { selectSpeakingTargets } from "./speakingEngine";
import { filterEligibleDialogueSentences } from "./sentenceEligibility";
import { pickPhonologicalDistractors, splitSertoGraphemes } from "./suraytLinguistics";

export type LessonStepType =
  | "intro"
  | "speak_shadow"
  | "surayt_to_nl"
  | "serto_only_to_nl"
  | "nl_to_surayt"
  | "nl_to_surayt_type"
  | "serto_tile_build"
  | "word_write"
  | "audio_only"
  | "dialogue_listen";

export interface LessonOption {
  id: string;
  wordId: string;
  labelPrimary: string;
  labelSecondary?: string;
  isCorrect: boolean;
}

export interface LessonStep {
  stepKey: string;
  type: LessonStepType;
  word: WordRow;
  sentence?: SentenceRow;
  options: LessonOption[];
  skillPillar: SkillPillar;
  repetitions?: number;
  useUnvocalizedSerto?: boolean;
  writingStage?: WritingStage;
  isRetry?: boolean;
  isRefresher?: boolean;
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
export function convertWordWriteStepToFallback(step: LessonStep): LessonStep {
  if (step.type !== "word_write") return step;
  const graphemes = splitSertoGraphemes(step.word.suraytSerto);
  const fallbackType: LessonStepType =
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
    const seenNl = new Set<string>([target.translationNl.trim().toLowerCase()]);
    const seenLat = new Set<string>([target.suraytLat.trim().toLowerCase()]);
    for (const candidate of shuffle(pool)) {
      if (candidate.id === target.id) continue;
      const nlKey = candidate.translationNl.trim().toLowerCase();
      const latKey = candidate.suraytLat.trim().toLowerCase();
      if (!nlKey || !latKey) continue;
      if (seenNl.has(nlKey) || seenLat.has(latKey)) continue;
      seenNl.add(nlKey);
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

/**
 * Builds 4 options for a mini-dialogue listening question from chapter sentences.
 */
function buildDialogueOptions(target: SentenceRow, allSentences: SentenceRow[]): LessonOption[] {
  const seen = new Set<string>([target.translationNl.trim().toLowerCase()]);
  const distractors: SentenceRow[] = [];

  for (const s of shuffle(filterEligibleDialogueSentences(allSentences))) {
    if (s.id === target.id) continue;
    const key = s.translationNl.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    distractors.push(s);
    if (distractors.length === 3) break;
  }

  if (distractors.length < 3) {
    return [];
  }

  return shuffle([target, ...distractors]).map((s, idx) => ({
    id: `${target.id}_dopt_${idx}_${s.id}`,
    wordId: s.id,
    labelPrimary: s.translationNl,
    isCorrect: s.id === target.id,
  }));
}

export interface LessonSpeakingOptions {
  mode: SpeakingMode;
  states: Readonly<Record<string, SpeakingItemRecord>>;
}

export interface LessonDialogueContext {
  learnedLessonWords: number;
  totalLessonWords: number;
  knownWordKeys: readonly string[];
}

function normalizeTokenForOverlap(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function extractSentenceTokens(sentence: SentenceRow): string[] {
  try {
    const parsed = JSON.parse(sentence.wordTokensJson);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((t) => normalizeTokenForOverlap(String(t))).filter((t) => t.length >= 2);
    }
  } catch {
    // Fallback to raw Latin text tokenization
  }
  return sentence.suraytLat
    .split(/[\s,.?!:;()/-]+/)
    .map(normalizeTokenForOverlap)
    .filter((t) => t.length >= 2);
}

/**
 * Selects the most comprehensible dialogue sentence based on vocabulary overlap
 * with the learner's already-known words. Returns null when no sentence meets
 * the minimum familiarity threshold (>= 2 known tokens or >= 40% token coverage).
 */
export function selectComprehensibleDialogueSentence(
  dialogueSentences: readonly SentenceRow[],
  knownWordKeys: readonly string[]
): SentenceRow | null {
  if (dialogueSentences.length === 0 || knownWordKeys.length === 0) return null;
  const knownSet = new Set(
    knownWordKeys.map(normalizeTokenForOverlap).filter((t) => t.length >= 2)
  );
  if (knownSet.size === 0) return null;

  const scored: { sentence: SentenceRow; coverage: number; matched: number; length: number }[] = [];
  for (const sentence of dialogueSentences) {
    const tokens = extractSentenceTokens(sentence);
    if (tokens.length === 0) continue;
    let matched = 0;
    for (const tok of tokens) {
      if (knownSet.has(tok)) matched += 1;
    }
    const coverage = matched / tokens.length;
    if (matched >= 2 || coverage >= 0.4) {
      scored.push({ sentence, coverage, matched, length: tokens.length });
    }
  }

  if (scored.length === 0) return null;
  scored.sort((a, b) => {
    if (b.coverage !== a.coverage) return b.coverage - a.coverage;
    if (b.matched !== a.matched) return b.matched - a.matched;
    return a.length - b.length;
  });
  const bestCoverage = scored[0].coverage;
  const topCandidates = scored.filter((item) => bestCoverage - item.coverage <= 0.15).slice(0, 4);
  return shuffle(topCandidates)[0].sentence;
}

/**
 * Builds a 2+2 scaffolded multi-skill lesson session with strict 2-channel focus:
 * - Block A: Audio-first Intro (1 & 2) -> Receptive (Surayt -> NL) -> Adaptive Speaking shadow
 * - Block B: Audio-first Intro (3 & 4) -> Receptive (Surayt -> NL) -> Adaptive Speaking shadow
 * - Block C: Multi-skill (Audio-only with phonological distractors, Pure Serto reading,
 *            RTL Serto tile builder / Phonetic typing)
 * - Optional Block D: 1 mini-dialogue listening question from the chapter
 */
export function buildLessonSteps(
  batchWords: WordRow[],
  distractorPool: WordRow[],
  dialogueSentences: SentenceRow[] = [],
  speakingOptions: LessonSpeakingOptions = { mode: "focus", states: {} },
  writingMuted = false,
  dialogueContext?: LessonDialogueContext,
  refresherWordIds: readonly string[] = []
): LessonStep[] {
  if (batchWords.length === 0) return [];

  const refresherSet = new Set(refresherWordIds);
  const newWords = batchWords.filter((w) => !refresherSet.has(w.id));

  const steps: LessonStep[] = [];
  let seq = 0;

  const pushStep = (
    type: LessonStepType,
    word: WordRow,
    writingStage?: WritingStage,
    isRefresher = false
  ) => {
    seq += 1;
    const baseReps = isRefresher ? 1 : 0;
    const refresherFlag = isRefresher ? true : undefined;

    if (type === "intro") {
      steps.push({
        stepKey: `step_${seq}_${type}_${word.id}`,
        type,
        word,
        options: [],
        skillPillar: "vocabulary",
        repetitions: 0,
      });
      return;
    }

    if (type === "speak_shadow") {
      const nlOpts = buildOptionsForWord(word, distractorPool, "nl", false);
      const correctOpt = nlOpts.find((o) => o.isCorrect);
      const distractors = nlOpts.filter((o) => !o.isCorrect).slice(0, 2);
      steps.push({
        stepKey: `step_${seq}_${type}_${word.id}`,
        type,
        word,
        options: correctOpt ? shuffle([correctOpt, ...distractors]) : [],
        skillPillar: "listening",
        repetitions: 0,
      });
      return;
    }

    if (type === "nl_to_surayt_type" || type === "serto_tile_build" || type === "word_write") {
      steps.push({
        stepKey: `step_${seq}_${type}_${word.id}`,
        type,
        word,
        options: [],
        skillPillar: "grammar_roots",
        repetitions: baseReps,
        writingStage: type === "word_write" ? (writingStage ?? "guided") : undefined,
        isRefresher: refresherFlag,
      });
      return;
    }

    const optMode = type === "nl_to_surayt" ? "surayt" : "nl";
    const isAudio = type === "audio_only";
    steps.push({
      stepKey: `step_${seq}_${type}_${word.id}`,
      type,
      word,
      options: buildOptionsForWord(word, distractorPool, optMode, isAudio),
      skillPillar: isAudio
        ? "listening"
        : type === "serto_only_to_nl"
          ? "serto_reading"
          : "vocabulary",
      repetitions: baseReps,
      isRefresher: refresherFlag,
    });
  };

  const splitIdx = newWords.length <= 2 ? newWords.length : Math.ceil(newWords.length / 2);
  const groupA = newWords.slice(0, splitIdx);
  const groupB = newWords.slice(splitIdx);

  const selectBlockSpeakWords = (block: WordRow[]): WordRow[] => {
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
  };

  // Block A: Discover first half of new words -> Receptive quiz -> Adaptive Speaking step(s)
  if (groupA.length > 0) {
    for (const w of groupA) pushStep("intro", w);
    for (const w of shuffle(groupA)) pushStep("surayt_to_nl", w);
    for (const w of selectBlockSpeakWords(groupA)) pushStep("speak_shadow", w);
  }

  // Block B: Discover remaining new words -> Receptive quiz -> Adaptive Speaking step(s)
  if (groupB.length > 0) {
    for (const w of groupB) pushStep("intro", w);
    for (const w of shuffle(groupB)) pushStep("surayt_to_nl", w);
    for (const w of selectBlockSpeakWords(groupB)) pushStep("speak_shadow", w);
  }

  // Block C: 1 question per word across rotating harder modalities (+1 guided word_write replacing 1 production step)
  const mixed = shuffle(batchWords);
  let placedWriteStep = false;
  mixed.forEach((w, idx) => {
    const isRefresher = refresherSet.has(w.id);
    const graphemes = splitSertoGraphemes(w.suraytSerto);
    if (idx === 0 && w.audioUrl) {
      pushStep("audio_only", w, undefined, isRefresher);
    } else if (idx === 1) {
      pushStep("serto_only_to_nl", w, undefined, isRefresher);
    } else if (!writingMuted && !placedWriteStep && isWordWritable(w)) {
      placedWriteStep = true;
      pushStep("word_write", w, "guided", isRefresher);
    } else if (idx === 2 && graphemes.length >= 2 && graphemes.length <= 9) {
      pushStep("serto_tile_build", w, undefined, isRefresher);
    } else {
      pushStep("nl_to_surayt_type", w, undefined, isRefresher);
    }
  });

  // Block D: 1 mini-dialogue listening question once the learner has enough chapter vocabulary
  const eligibleDialogues = filterEligibleDialogueSentences(dialogueSentences);
  if (eligibleDialogues.length >= 4) {
    let picked: SentenceRow | null = null;
    if (dialogueContext) {
      const minKnown = Math.min(8, Math.ceil(dialogueContext.totalLessonWords * 0.4));
      if (dialogueContext.learnedLessonWords >= minKnown) {
        picked = selectComprehensibleDialogueSentence(
          eligibleDialogues,
          dialogueContext.knownWordKeys
        );
      }
    } else {
      picked = shuffle(eligibleDialogues)[0] ?? null;
    }

    if (picked) {
      const options = buildDialogueOptions(picked, eligibleDialogues);
      if (options.length === 4) {
        seq += 1;
        steps.push({
          stepKey: `step_${seq}_dialogue_${picked.id}`,
          type: "dialogue_listen",
          word: batchWords[0],
          sentence: picked,
          options,
          skillPillar: "listening",
        });
      }
    }
  }

  return steps;
}

/**
 * Builds a focused catch-up speaking deck for deferred, pinned, or needs_practice words.
 */
export function buildWordSpeakingCatchUpSteps(
  targetWords: readonly WordRow[],
  distractorPool: readonly WordRow[]
): LessonStep[] {
  const pool = [...distractorPool];
  return targetWords
    .filter((w) => Boolean(w.audioUrl || w.audioAltUrl))
    .map((word, idx) => {
      const nlOptions = buildOptionsForWord(word, pool, "nl", false);
      const correctOpt = nlOptions.find((o) => o.isCorrect);
      const distractors = nlOptions.filter((o) => !o.isCorrect).slice(0, 2);
      const silentOptions = correctOpt ? shuffle([correctOpt, ...distractors]) : [];
      return {
        stepKey: `catchup_${idx + 1}_speak_shadow_${word.id}`,
        type: "speak_shadow" as const,
        word,
        options: silentOptions,
        skillPillar: "listening" as const,
        repetitions: 0,
      };
    });
}

/**
 * Builds a short, structured chapter writing session (up to 5 writable words, gracefully
 * adapting when a chapter has fewer than 5 writable words): guided -> copy -> freehand.
 */
export function buildWordWritingSteps(
  chapterWords: readonly WordRow[],
  maxCount = 5
): LessonStep[] {
  const clampedCount = Math.max(0, maxCount);
  const writable = shuffle(chapterWords.filter(isWordWritable)).slice(0, clampedCount);
  if (writable.length === 0) return [];

  const stageSchedule: WritingStage[] =
    writable.length >= 5
      ? ["guided", "guided", "copy", "copy", "freehand"]
      : writable.length >= 3
        ? ["guided", "copy", "copy", "freehand"]
        : ["guided", "copy"];

  return writable.map((word, idx) => ({
    stepKey: `write_${idx + 1}_word_write_${word.id}`,
    type: "word_write" as const,
    word,
    options: [],
    skillPillar: "grammar_roots" as const,
    repetitions: 1,
    writingStage: stageSchedule[idx] ?? "freehand",
  }));
}

/**
 * SRS Modality Rotation: selects the next unmastered skill channel per review card
 * (Listening -> Pure Serto -> Tile Builder / Typing / Progressive Word Writing)
 * with automatic Zow'e fading for review/mastered cards.
 */
export function buildReviewStepForCard(
  card: DueReviewCard,
  distractorPool: WordRow[],
  seq: number,
  silentMode = false,
  allowWriting = false
): LessonStep {
  const passed = new Set(card.passedPillars);
  const graphemes = splitSertoGraphemes(card.word.suraytSerto);
  const useUnvocalized = card.status === "review" || card.status === "mastered";
  const canWriteCard =
    allowWriting &&
    (card.repetitions >= 2 || card.status === "review" || card.status === "mastered") &&
    isWordWritable(card.word);
  const writingStage: WritingStage =
    card.status === "mastered" ? "freehand" : card.status === "review" ? "copy" : "guided";

  let type: LessonStepType;
  if (card.repetitions === 0 && !passed.has("vocabulary")) {
    type = "surayt_to_nl";
  } else if (!silentMode && !passed.has("listening") && card.word.audioUrl) {
    type = "audio_only";
  } else if (!passed.has("serto_reading")) {
    type = "serto_only_to_nl";
  } else if (!passed.has("grammar_roots")) {
    type = canWriteCard
      ? "word_write"
      : graphemes.length >= 2 && graphemes.length <= 9
        ? "serto_tile_build"
        : "nl_to_surayt_type";
  } else if (canWriteCard && (card.repetitions + seq) % 3 === 0) {
    type = "word_write";
  } else {
    // All channels already passed once -> rotate based on repetition count
    const cycle: LessonStepType[] = silentMode
      ? [
          "serto_only_to_nl",
          graphemes.length >= 2 && graphemes.length <= 9 ? "serto_tile_build" : "nl_to_surayt_type",
          "nl_to_surayt_type",
        ]
      : [
          "audio_only",
          "serto_only_to_nl",
          graphemes.length >= 2 && graphemes.length <= 9 ? "serto_tile_build" : "nl_to_surayt_type",
          "nl_to_surayt_type",
        ];
    type = cycle[card.repetitions % cycle.length];
  }

  if (type === "serto_tile_build" || type === "nl_to_surayt_type" || type === "word_write") {
    return {
      stepKey: `rev_${seq}_${type}_${card.word.id}`,
      type,
      word: card.word,
      options: [],
      skillPillar: "grammar_roots",
      repetitions: card.repetitions,
      useUnvocalizedSerto: useUnvocalized,
      writingStage: type === "word_write" ? writingStage : undefined,
    };
  }

  const isAudio = type === "audio_only";
  return {
    stepKey: `rev_${seq}_${type}_${card.word.id}`,
    type,
    word: card.word,
    options: buildOptionsForWord(card.word, distractorPool, "nl", isAudio),
    skillPillar: isAudio
      ? "listening"
      : type === "serto_only_to_nl"
        ? "serto_reading"
        : "vocabulary",
    repetitions: card.repetitions,
    useUnvocalizedSerto: useUnvocalized,
  };
}
