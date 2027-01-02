import { SentenceRow, SkillPillar, WordRow } from "../db/schema";
import { DueReviewCard } from "../core/db/repositories";
import { shuffle } from "../core/utils/arrayUtils";
import { WritingStage } from "../features/writing/model/writingTypes";
import {
  buildOptionsForWord,
  isWordWritable,
  LessonDialogueContext,
  LessonSpeakingOptions,
  LessonStep,
  resolveLessonDialogueRound,
  selectRoundSpeakWords,
  splitRoundWordGroups,
  WordLessonStep,
  WordLessonStepType,
} from "./lessonRoundBuilder";
import { hasPlayableAudio } from "./audioSequenceModel";
import { getSrsItemPolicy } from "./srsItemPolicy";
import { splitSertoGraphemes } from "./suraytLinguistics";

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
    type: WordLessonStepType,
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

  const { groupA, groupB } = splitRoundWordGroups(newWords);

  // Block A: Discover first half of new words -> Receptive quiz -> Adaptive Speaking step(s)
  if (groupA.length > 0) {
    for (const w of groupA) pushStep("intro", w);
    for (const w of shuffle(groupA)) pushStep("surayt_to_nl", w);
    for (const w of selectRoundSpeakWords(groupA, speakingOptions)) pushStep("speak_shadow", w);
  }

  // Block B: Discover remaining new words -> Receptive quiz -> Adaptive Speaking step(s)
  if (groupB.length > 0) {
    for (const w of groupB) pushStep("intro", w);
    for (const w of shuffle(groupB)) pushStep("surayt_to_nl", w);
    for (const w of selectRoundSpeakWords(groupB, speakingOptions)) pushStep("speak_shadow", w);
  }

  // Resolve Block D target sentence (0 unknown core words, preferring backward-design anchor)
  const dialogueRound = resolveLessonDialogueRound(dialogueSentences, batchWords, dialogueContext);
  const pickedSentence = dialogueRound.sentence;
  const isFallbackSentence = dialogueRound.isFallback;
  const d1Options = dialogueRound.d1Options;
  const d2Payload = dialogueRound.d2Payload;
  const sourceOrder = dialogueRound.sourceOrder;
  const hasD1 = Boolean(pickedSentence && d1Options.length === 4);
  const hasD2 = Boolean(pickedSentence && d2Payload);

  // Block D1 (before Block C so Block C acts as natural interleaving lag before D2)
  if (pickedSentence && hasD1) {
    const d1ContextLabel =
      isFallbackSentence && sourceOrder ? `Herhaling uit les ${sourceOrder}` : "Herken de zin";
    seq += 1;
    steps.push({
      stepKey: `step_${seq}_dialogue_${pickedSentence.id}`,
      type: "dialogue_listen",
      sentence: pickedSentence,
      options: d1Options,
      skillPillar: "listening",
      dialogueContextLabel: d1ContextLabel,
      isFallbackDialogue: isFallbackSentence,
      defersSentencePractice: hasD2,
    });
  }

  // Block C: 1 question per word across rotating harder modalities (+1 guided word_write replacing 1 production step)
  const mixed = shuffle(batchWords);
  // The first one is the listening question, so a word with a recording comes first.
  const heardIdx = mixed.findIndex(hasPlayableAudio);
  if (heardIdx > 0) mixed.unshift(...mixed.splice(heardIdx, 1));
  let placedWriteStep = false;
  mixed.forEach((w, idx) => {
    const isRefresher = refresherSet.has(w.id);
    const graphemes = splitSertoGraphemes(w.suraytSerto);
    if (idx === 0 && hasPlayableAudio(w)) {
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

  // Block D2 (after Block C interleaving): productive sentence building from 3-7 precomputed chunks
  if (pickedSentence && d2Payload) {
    const d2ContextLabel =
      isFallbackSentence && sourceOrder ? `Herhaling uit les ${sourceOrder}` : "Bouw de zin";
    seq += 1;
    steps.push({
      stepKey: `step_${seq}_sentence_build_${pickedSentence.id}`,
      type: "sentence_build",
      sentence: pickedSentence,
      options: [],
      sentenceBuild: d2Payload,
      skillPillar: "grammar_roots",
      dialogueContextLabel: d2ContextLabel,
      isFallbackDialogue: isFallbackSentence,
      pairedWithDialogueListen: hasD1,
    });
  }

  return steps;
}

/**
 * Builds a focused catch-up speaking deck for deferred, pinned, or needs_practice words.
 */
export function buildWordSpeakingCatchUpSteps(
  targetWords: readonly WordRow[],
  distractorPool: readonly WordRow[]
): WordLessonStep[] {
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
): WordLessonStep[] {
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
 * SRS Modality Rotation: selects the next missing skill channel per review card
 * (Listening -> Pure Serto -> Tile Builder / Typing / Progressive Word Writing)
 * with automatic Zow'e fading once a card is past learning. Support follows the current streak,
 * so a lapsed word gets its Latin script back. A word with letters that the learner has not
 * learned yet skips Serto reading and writing, so its other skills still get their turn.
 */
export function buildReviewStepForCard(
  card: DueReviewCard,
  distractorPool: WordRow[],
  seq: number,
  silentMode = false,
  allowWriting = false,
  canReadSerto = true
): WordLessonStep {
  const passed = new Set(card.passedPillars);
  const hasMeaningPillar =
    passed.has("vocabulary") || passed.has("serto_reading") || passed.has("listening");
  const graphemes = splitSertoGraphemes(card.word.suraytSerto);
  const useUnvocalized = card.status !== "new" && card.status !== "learning";
  const canWriteCard =
    allowWriting &&
    canReadSerto &&
    (card.correctStreak >= 2 || useUnvocalized) &&
    isWordWritable(card.word);
  const writingStage: WritingStage =
    card.status === "mastered" ? "freehand" : useUnvocalized ? "copy" : "guided";

  const productionType = (): WordLessonStepType =>
    canWriteCard
      ? "word_write"
      : graphemes.length >= 2 && graphemes.length <= 9
        ? "serto_tile_build"
        : "nl_to_surayt_type";

  let type: WordLessonStepType;
  if (card.preferredPillar) {
    const preferredTypes: Record<SkillPillar, WordLessonStepType> = {
      vocabulary: "surayt_to_nl",
      listening: "audio_only",
      serto_reading: "serto_only_to_nl",
      grammar_roots: productionType(),
    };
    type = preferredTypes[card.preferredPillar];
  } else if (!hasMeaningPillar) {
    type = "surayt_to_nl";
  } else if (card.correctStreak === 0 && !passed.has("vocabulary")) {
    type = "surayt_to_nl";
  } else if (!silentMode && !passed.has("listening") && hasPlayableAudio(card.word)) {
    type = "audio_only";
  } else if (canReadSerto && !passed.has("serto_reading")) {
    type = "serto_only_to_nl";
  } else if (!passed.has("grammar_roots")) {
    type = productionType();
  } else if (passed.size < getSrsItemPolicy("word").requiredPillars && !passed.has("vocabulary")) {
    // Listening is not possible now (silent mode or no audio), so meaning completes the word.
    type = "surayt_to_nl";
  } else if (canWriteCard && (card.repetitions + seq) % 3 === 0) {
    type = "word_write";
  } else {
    // All channels already passed once -> rotate based on repetition count
    const cycle: WordLessonStepType[] = silentMode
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
      repetitions: card.correctStreak,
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
    repetitions: card.correctStreak,
    useUnvocalizedSerto: useUnvocalized,
  };
}
