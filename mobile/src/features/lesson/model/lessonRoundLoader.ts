import {
  examRepository,
  lessonRepository,
  LessonRoundData,
  SpeakingMode,
  speakingProgressRepository,
  wordRepository,
} from "../../../core/db/repositories";
import { LessonRow, WordRow } from "../../../db/schema";
import { hasPlayableAudio } from "../../../engine/audioSequenceModel";
import { describeCourseStep } from "../../../engine/courseStepRoute";
import { LESSON_ROUND_WORDS } from "../../../engine/learningPathMeta";
import { readLearningProgress, readSertoAccess } from "../../../engine/learningProgressReader";
import { adaptStepsToScript } from "../../../engine/lessonScriptAdapter";
import { LessonStep } from "../../../engine/lessonSession";
import { useAppStore } from "../../../store/useAppStore";
import {
  LessonQuizSession,
  RefreshQuizSession,
  RemediationQuizSession,
  SpeakingCatchUpQuizSession,
  WordWritingQuizSession,
} from "../../quiz/sessions/BaseQuizSession";
import {
  LessonCompletionResolution,
  LessonCompletionSnapshot,
  LessonSessionMode,
  resolveLessonCompletionState,
} from "./lessonCompletionModel";
import { insertSkippedCheckSteps, loadSkippedCheckSteps } from "./skippedCheckSteps";

export interface LoadedLessonRound {
  roundData: LessonRoundData | null;
  steps: LessonStep[];
  isCompleted: boolean;
  completionResolution: LessonCompletionResolution | null;
}

function makeMinimalRoundData(
  lesson: LessonRow,
  batchWords: WordRow[],
  distractorPool: WordRow[]
): LessonRoundData {
  return {
    lesson,
    batchWords,
    refresherWordIds: [],
    distractorPool,
    dialogueSentences: [],
    fallbackDialogueSentences: [],
    sentencePracticeStates: {},
    roundNumber: 1,
    totalRounds: 1,
    totalLessonWords: batchWords.length,
    learnedLessonWords: 0,
    knownWordKeys: [],
    batchWordKeys: [],
    knownWordIds: [],
    batchWordIds: [],
    sentenceWordLinks: {},
    lessonOrderById: {},
    anchorSentenceId: null,
    knownDistractorWords: [],
  };
}

export function readLiveCompletionSnapshot(
  lessonId: string,
  fallbackTitleNl: string,
  batchSize = LESSON_ROUND_WORDS,
  nowMs = Date.now()
): LessonCompletionSnapshot | null {
  const allLessons = lessonRepository.getAllWithProgress({ includeNonPath: true });
  const lesson = allLessons.find((l) => l.id === lessonId);
  if (!lesson) {
    return null;
  }

  const activeSessions = examRepository.getActiveSessionSummaries();
  const progress = readLearningProgress(allLessons, nowMs);

  const chapterExamKey = `chapter_${lessonId}`;
  const matchedSession = activeSessions.find((s) => s.examKey === chapterExamKey) ?? null;
  const activeExamSession = matchedSession
    ? {
        examKey: matchedSession.examKey,
        remainingSec: Math.max(
          0,
          matchedSession.timeLimitSec -
            Math.max(0, Math.floor((nowMs - matchedSession.startedAt) / 1000))
        ),
      }
    : null;

  const lock = progress.chapterLocks[lessonId];
  const totalRounds = Math.max(1, Math.ceil(lesson.totalWords / batchSize));
  const roundNumber = Math.max(
    1,
    Math.min(totalRounds, Math.ceil(lesson.learnedWords / batchSize))
  );

  const { primaryAction } = progress;
  const letterStep =
    primaryAction?.kind === "script_lesson" && primaryAction.alternative
      ? describeCourseStep(primaryAction)
      : undefined;

  return {
    lessonId: lesson.id,
    lessonTitleNl: lesson.titleNl || fallbackTitleNl,
    roundNumber,
    totalRounds,
    totalWords: lesson.totalWords,
    learnedWords: lesson.learnedWords,
    examPassed: lesson.examPassed || lesson.chapterState === "passed",
    needsRemediation: !lesson.examPassed && lesson.needsRemediation,
    hasAttemptedExam: lesson.hasAttemptedExam,
    isLocked: Boolean(lock?.isLocked),
    lockMessageNl: lock?.messageNl ?? null,
    activeExamSession,
    ...(letterStep && { letterStep }),
  };
}

function loadSpeakingCatchUpRound(): LoadedLessonRound {
  const catchUpIds = speakingProgressRepository.getCatchUpIds(["word"], 6);
  const targetWords = catchUpIds.length > 0 ? wordRepository.getByIds(catchUpIds) : [];
  const pool = targetWords.length > 0 ? wordRepository.getDistractorPool(16) : ([] as WordRow[]);
  const session = new SpeakingCatchUpQuizSession(targetWords, pool.length > 0 ? pool : targetWords);
  const synthLesson: LessonRow = {
    id: "word_speaking_catchup",
    slug: "word_speaking_catchup",
    titleNl: "Uitspraak bijwerken",
    titleSuraytLat: "Surayt",
    titleSuraytSerto: "",
    locationTheme: "woorden",
    orderIndex: 0,
    coursePart: 1,
    sourceSection: "",
    descriptionNl: "Oefen je bewaarde en gepinde woorden hardop.",
  };
  return {
    roundData: makeMinimalRoundData(synthLesson, targetWords, pool),
    steps: session.getSteps(),
    isCompleted: false,
    completionResolution: null,
  };
}

function loadRemediationRound(lessonId: string, examKey: string): LoadedLessonRound {
  const lesson = lessonRepository.getById(lessonId);
  if (!lesson) {
    return { roundData: null, steps: [], isCompleted: false, completionResolution: null };
  }
  const examRes = examRepository.getResult(examKey);
  const missedWords = examRes?.remediationWordIds?.length
    ? wordRepository.getByIds(examRes.remediationWordIds)
    : [];
  const refreshData = lessonRepository.getRefreshWords(lessonId, 8);
  const combined: WordRow[] = [...missedWords];
  const seenIds = new Set(combined.map((w) => w.id));
  for (const w of refreshData.words) {
    if (combined.length >= 5) break;
    if (!seenIds.has(w.id)) {
      seenIds.add(w.id);
      combined.push(w);
    }
  }
  const targetSlice = combined.slice(0, 5);
  const pool =
    refreshData.pool.length >= 6 ? refreshData.pool : wordRepository.getDistractorPool(16);
  const session = new RemediationQuizSession(
    targetSlice,
    pool,
    wordRepository.getUnansweredWordIds(targetSlice.map((w) => w.id))
  );
  return {
    roundData: makeMinimalRoundData(lesson, targetSlice, pool),
    steps: session.getSteps(),
    isCompleted: false,
    completionResolution: null,
  };
}

function loadWriteTrainingRound(lessonId: string): LoadedLessonRound {
  const lesson = lessonRepository.getById(lessonId);
  if (!lesson) {
    return { roundData: null, steps: [], isCompleted: false, completionResolution: null };
  }
  const { isOpen } = readSertoAccess();
  const chapterWords = wordRepository
    .getForLesson(lessonId)
    .filter((word) => isOpen(word.suraytSerto));
  const session = new WordWritingQuizSession(chapterWords, 5);
  const writeSteps = session.getSteps();
  return {
    roundData: makeMinimalRoundData(
      lesson,
      writeSteps.map((s) => s.word),
      chapterWords
    ),
    steps: writeSteps,
    isCompleted: false,
    completionResolution: null,
  };
}

function loadRefreshRound(lessonId: string, writingMuted = false): LoadedLessonRound {
  const lesson = lessonRepository.getById(lessonId);
  if (!lesson) {
    return { roundData: null, steps: [], isCompleted: false, completionResolution: null };
  }
  const refreshData = lessonRepository.getRefreshWords(lessonId, 8);
  const pool =
    refreshData.pool.length >= 6 ? refreshData.pool : wordRepository.getDistractorPool(16);
  const session = new RefreshQuizSession(refreshData.words, pool, writingMuted);
  return {
    roundData: makeMinimalRoundData(lesson, refreshData.words, pool),
    steps: session.getSteps(),
    isCompleted: false,
    completionResolution: null,
  };
}

function addSentenceToSilentCard(step: LessonStep): LessonStep {
  if (step.type !== "intro" || hasPlayableAudio(step.word)) return step;
  const sentence = wordRepository.getSentenceWithWord(step.word.id);
  return sentence ? { ...step, sentence } : step;
}

function loadNormalRound(lessonId: string, writingMuted = false): LoadedLessonRound {
  // Entry guard before running the heavy anchor/dialogue pipeline: never start an unrequested
  // refresher loop when the chapter exam was already attempted/requires remediation.
  const lessonMeta = lessonRepository.getById(lessonId);
  if (!lessonMeta) {
    return { roundData: null, steps: [], isCompleted: false, completionResolution: null };
  }
  const existingExam = examRepository.getResult(`chapter_${lessonId}`);
  const hasExamGateState =
    Boolean(existingExam?.needsRemediation) || Boolean(existingExam && existingExam.attempts > 0);
  if (hasExamGateState) {
    const liveSnapshot = readLiveCompletionSnapshot(lessonId, lessonMeta.titleNl);
    const entryResolution = resolveLessonCompletionState({
      mode: "normal",
      snapshot: liveSnapshot,
      fallbackTitleNl: lessonMeta.titleNl,
      isEntryShortcut: true,
    });
    if (entryResolution.primaryAction.kind !== "next_round") {
      return {
        roundData: null,
        steps: [],
        isCompleted: true,
        completionResolution: entryResolution,
      };
    }
  }

  const data = lessonRepository.getRoundData(lessonId);
  if (!data) {
    return { roundData: null, steps: [], isCompleted: false, completionResolution: null };
  }

  if (data.totalLessonWords > 0 && data.learnedLessonWords >= data.totalLessonWords) {
    const liveSnapshot = readLiveCompletionSnapshot(lessonId, data.lesson.titleNl);
    const entryResolution = resolveLessonCompletionState({
      mode: "normal",
      snapshot: liveSnapshot,
      fallbackTitleNl: data.lesson.titleNl,
      isEntryShortcut: true,
    });
    if (entryResolution.primaryAction.kind !== "next_round") {
      return {
        roundData: data,
        steps: [],
        isCompleted: true,
        completionResolution: entryResolution,
      };
    }
  }

  if (data.batchWords.length === 0) {
    return { roundData: data, steps: [], isCompleted: false, completionResolution: null };
  }

  const { reviewSilentMode: currentSilentMode, scriptSpeakingMode: currentSpeakingMode } =
    useAppStore.getState();
  const effectiveWordSpeakingMode: SpeakingMode =
    currentSilentMode || currentSpeakingMode === "silent" ? "silent" : "focus";
  const speakingStates = speakingProgressRepository.getStatesByIds(
    data.batchWords.map((w) => w.id)
  );
  const session = new LessonQuizSession(
    data.batchWords,
    data.distractorPool,
    data.dialogueSentences,
    { mode: effectiveWordSpeakingMode, states: speakingStates },
    writingMuted,
    {
      learnedLessonWords: data.learnedLessonWords,
      totalLessonWords: data.totalLessonWords,
      knownWordKeys: data.knownWordKeys,
      batchWordKeys: data.batchWordKeys,
      knownWordIds: data.knownWordIds,
      batchWordIds: data.batchWordIds,
      sentenceWordLinks: data.sentenceWordLinks,
      lessonOrderById: data.lessonOrderById,
      fallbackDialogueSentences: data.fallbackDialogueSentences,
      sentencePracticeStates: data.sentencePracticeStates,
      anchorSentenceId: data.anchorSentenceId,
      knownDistractorWords: data.knownDistractorWords,
    },
    data.refresherWordIds
  );

  let steps = session.getSteps();
  if (useAppStore.getState().skippedWordCheck) {
    const batchWordIds = data.batchWords.map((w) => w.id);
    steps = insertSkippedCheckSteps(steps, loadSkippedCheckSteps(lessonId, batchWordIds));
  }

  return {
    roundData: data,
    steps: steps.map(addSentenceToSilentCard),
    isCompleted: false,
    completionResolution: null,
  };
}

function loadRoundForMode(
  id: string | undefined,
  sessionMode: LessonSessionMode,
  examKey: string | undefined,
  writingMuted: boolean
): LoadedLessonRound {
  if (sessionMode === "speaking") {
    return loadSpeakingCatchUpRound();
  }
  if (!id) {
    return { roundData: null, steps: [], isCompleted: false, completionResolution: null };
  }
  if (sessionMode === "remediation" && examKey) {
    return loadRemediationRound(id, examKey);
  }
  if (sessionMode === "write") {
    return loadWriteTrainingRound(id);
  }
  if (sessionMode === "refresh") {
    return loadRefreshRound(id, writingMuted);
  }
  return loadNormalRound(id, writingMuted);
}

/**
 * Loads lesson round data synchronously for the requested mode without calling
 * the full normal getRoundData() pipeline for write/refresh/remediation/speaking.
 */
export function loadLessonRoundForMode(
  id: string | undefined,
  sessionMode: LessonSessionMode,
  examKey: string | undefined,
  writingMuted = false
): LoadedLessonRound {
  const round = loadRoundForMode(id, sessionMode, examKey, writingMuted);
  if (round.steps.length === 0) return round;
  const steps = adaptStepsToScript(round.steps, {
    access: readSertoAccess(),
    distractorPool: round.roundData?.distractorPool ?? [],
    silentMode: useAppStore.getState().reviewSilentMode,
  });
  return { ...round, steps };
}
