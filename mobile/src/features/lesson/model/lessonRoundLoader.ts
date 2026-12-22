import {
  examRepository,
  lessonRepository,
  LessonRoundData,
  SpeakingMode,
  speakingProgressRepository,
  studyContentRepository,
  wordRepository,
} from "../../../core/db/repositories";
import { LessonRow, WordRow } from "../../../db/schema";
import { resolveLearningProgress } from "../../../engine/learningProgress";
import { LessonStep } from "../../../engine/lessonSession";
import { useAppStore } from "../../../store/useAppStore";
import { resolveScriptPhaseSummary } from "../../alphabet/engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../../alphabet/engine/scriptExamEngine";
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
    sentenceSrsStates: {},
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
  batchSize = 4,
  nowMs = Date.now()
): LessonCompletionSnapshot | null {
  const allLessons = lessonRepository.getAllWithProgress({ includeNonPath: true });
  const lesson = allLessons.find((l) => l.id === lessonId);
  if (!lesson) {
    return null;
  }

  const examResults = examRepository.getAllResults();
  const activeSessions = examRepository.getActiveSessionSummaries();
  const scriptPhase = resolveScriptPhaseSummary(
    studyContentRepository.getScriptLessonProgress(),
    studyContentRepository.isScriptPhaseSkipped(),
    examResults[SCRIPT_PHASE_EXAM_KEY] ?? null
  );
  const progress = resolveLearningProgress(
    allLessons,
    examResults,
    activeSessions,
    nowMs,
    scriptPhase
  );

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
    cefrLevel: "A1",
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
  const session = new RemediationQuizSession(targetSlice, pool);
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
  const chapterWords = wordRepository.getForLesson(lessonId);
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

function loadRefreshRound(lessonId: string): LoadedLessonRound {
  const lesson = lessonRepository.getById(lessonId);
  if (!lesson) {
    return { roundData: null, steps: [], isCompleted: false, completionResolution: null };
  }
  const { writingMutedForSession: currentWritingMuted } = useAppStore.getState();
  const refreshData = lessonRepository.getRefreshWords(lessonId, 8);
  const pool =
    refreshData.pool.length >= 6 ? refreshData.pool : wordRepository.getDistractorPool(16);
  const session = new RefreshQuizSession(refreshData.words, pool, currentWritingMuted);
  return {
    roundData: makeMinimalRoundData(lesson, refreshData.words, pool),
    steps: session.getSteps(),
    isCompleted: false,
    completionResolution: null,
  };
}

function loadNormalRound(lessonId: string): LoadedLessonRound {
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
    const liveSnapshot = readLiveCompletionSnapshot(lessonId, lessonMeta.titleNl, 4);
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

  const data = lessonRepository.getRoundData(lessonId, 4);
  if (!data) {
    return { roundData: null, steps: [], isCompleted: false, completionResolution: null };
  }

  if (data.totalLessonWords > 0 && data.learnedLessonWords >= data.totalLessonWords) {
    const liveSnapshot = readLiveCompletionSnapshot(lessonId, data.lesson.titleNl, 4);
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

  const {
    reviewSilentMode: currentSilentMode,
    writingMutedForSession: currentWritingMuted,
    scriptSpeakingMode: currentSpeakingMode,
  } = useAppStore.getState();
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
    currentWritingMuted,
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
      sentenceSrsStates: data.sentenceSrsStates,
      anchorSentenceId: data.anchorSentenceId,
      knownDistractorWords: data.knownDistractorWords,
    },
    data.refresherWordIds
  );

  return {
    roundData: data,
    steps: session.getSteps(),
    isCompleted: false,
    completionResolution: null,
  };
}

/**
 * Loads lesson round data synchronously for the requested mode without calling
 * the full normal getRoundData() pipeline for write/refresh/remediation/speaking.
 */
export function loadLessonRoundForMode(
  id: string | undefined,
  sessionMode: LessonSessionMode,
  examKey: string | undefined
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
    return loadRefreshRound(id);
  }
  return loadNormalRound(id);
}
