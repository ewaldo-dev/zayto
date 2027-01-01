import { useCallback, useEffect, useMemo, useState } from "react";
import type { ExamLevel } from "../../../core/config/examLevelOptions";
import {
  markProgressBackupDirty,
  scheduleDeferredProgressBackupSync,
} from "../../../core/backup/progressBackupService";
import {
  AlphabetLetterItem,
  alphabetRepository,
  AlphabetVowelItem,
  examRepository,
  studyContentRepository,
} from "../../../core/db/repositories";
import { suraytAudio } from "../../../engine/audio";
import { recordExerciseAttemptsBatch, recordLessonCompletion } from "../../../engine/tracker";
import { useAppStore } from "../../../store/useAppStore";
import { readScriptPhaseSummary } from "../../../engine/learningProgressReader";
import { canChangeExamLevelAfterResult } from "../../exam/model/examSessionModel";
import { tryRestoreExamSession } from "../../exam/model/examSessionRestore";
import { InitialExamSessionState, useExamSession } from "../../exam/hooks/useExamSession";
import {
  buildScriptReplacementQuestion,
  evaluateScriptExam,
  generateScriptPhaseExam,
  generateScriptPlacementExam,
  isSyllableId,
  SCRIPT_PHASE_EXAM_KEY,
  SCRIPT_PHASE_EXAM_TITLE_NL,
  SCRIPT_PILLAR_LESSON_IDS,
  ScriptExamAnswer,
  ScriptExamEvaluation,
  ScriptExamMode,
  ScriptExamQuestion,
} from "../engine/scriptExamEngine";
import { getFirstCurriculumPartLabelNl } from "../../../engine/learningPathMeta";

type InitialScriptExamState = InitialExamSessionState<
  ScriptExamQuestion,
  ScriptExamAnswer,
  ScriptExamEvaluation
>;

function initScriptExamState(
  mode: ScriptExamMode,
  letters: AlphabetLetterItem[],
  vowels: AlphabetVowelItem[],
  silentMode: boolean,
  isRepeat: boolean
): InitialScriptExamState {
  const isPhaseMode = mode === "phase";
  const examKey = isPhaseMode ? SCRIPT_PHASE_EXAM_KEY : "placement_script";
  const now = Date.now();
  const base: InitialScriptExamState = {
    sessionId: `${examKey}::${now}`,
    needsRemediationGate: false,
    lockMessageNl: null,
    examTitle: SCRIPT_PHASE_EXAM_TITLE_NL,
    examLevel: useAppStore.getState().examLevel,
    questions: [],
    answers: [],
    currentIndex: 0,
    leaveWarnings: 0,
    startedAt: now,
    timeLimitSec: 300,
    remainingSec: 300,
    evaluation: null,
    abortReason: null,
    shouldPersistInitial: false,
    shouldFinalizeInitial: false,
    shouldClearCorruptSession: false,
  };

  let hadCorruptSession = false;
  if (isPhaseMode) {
    const existingResult = examRepository.getResult(SCRIPT_PHASE_EXAM_KEY);
    const activeSession = examRepository.getActiveSession(SCRIPT_PHASE_EXAM_KEY);

    if (existingResult?.needsRemediation && !activeSession && !isRepeat) {
      return {
        ...base,
        needsRemediationGate: true,
      };
    }

    if (activeSession) {
      const restored = tryRestoreExamSession<
        ScriptExamQuestion,
        ScriptExamAnswer,
        ScriptExamEvaluation
      >(activeSession, evaluateScriptExam, now);

      if (restored) {
        return {
          ...base,
          ...restored,
          sessionId: `${examKey}::resumed::${activeSession.startedAt}`,
          examTitle: `${SCRIPT_PHASE_EXAM_TITLE_NL} (hervat)`,
          shouldPersistInitial: false,
        };
      }
      hadCorruptSession = true;
    }
  }

  const generated = isPhaseMode
    ? generateScriptPhaseExam(letters, vowels, { silentMode })
    : generateScriptPlacementExam(letters, vowels, { silentMode });

  return {
    ...base,
    sessionId: `${examKey}::new::${now}`,
    examTitle: generated.titleNl,
    questions: generated.questions,
    startedAt: now,
    timeLimitSec: generated.timeLimitSec,
    remainingSec: generated.timeLimitSec,
    shouldPersistInitial: isPhaseMode,
    shouldClearCorruptSession: hadCorruptSession,
  };
}

export function useScriptExamController(mode: ScriptExamMode) {
  const isPhaseMode = mode === "phase";
  const examKey = isPhaseMode ? SCRIPT_PHASE_EXAM_KEY : "placement_script";
  const silentMode = useAppStore((s) => s.reviewSilentMode);

  const letters = useMemo(() => alphabetRepository.getAllLetters("syriac"), []);
  const vowels = useMemo(() => alphabetRepository.getAllVowels(), []);

  /** The progress before this attempt: the outcome may tick lessons off or open Part 2. */
  const [phaseAtStart] = useState(() => readScriptPhaseSummary());
  const isRepeat = phaseAtStart.isPhaseFullyPassed;

  const persistOutcome = useCallback(
    async (
      finalQuestions: ScriptExamQuestion[],
      finalAnswers: ScriptExamAnswer[],
      finalEval: ScriptExamEvaluation,
      level: ExamLevel
    ) => {
      if (isPhaseMode) {
        const missedIds =
          finalEval.missedItemIds.length > 0
            ? finalEval.missedItemIds
            : finalQuestions.slice(0, 5).map((q) => q.itemId);

        if (isRepeat && !phaseAtStart.phaseExamPassed && !finalEval.passed) {
          // Skipped progress without a passed result: storing a failure would demand remediation.
          examRepository.clearActiveSession(SCRIPT_PHASE_EXAM_KEY);
        } else {
          examRepository.recordOutcome({
            examKey: SCRIPT_PHASE_EXAM_KEY,
            examType: "script_phase",
            passed: finalEval.passed,
            level,
            scorePct: finalEval.totalPct,
            missedWordIds: missedIds,
          });
        }
      } else {
        studyContentRepository.recordAlphabetQuizScore(finalEval.totalPct);
        if (finalEval.passed) {
          studyContentRepository.setScriptPhaseSkipped(true);
          examRepository.recordOutcome({
            examKey: SCRIPT_PHASE_EXAM_KEY,
            examType: "script_phase",
            passed: true,
            level,
            scorePct: finalEval.totalPct,
            missedWordIds: [],
          });
        } else if (finalEval.creditedLessonIds.length > 0) {
          for (const lessonId of finalEval.creditedLessonIds) {
            const section = finalEval.pillarScores.find(({ pillar }) =>
              SCRIPT_PILLAR_LESSON_IDS[pillar].some((id) => id === lessonId)
            );
            studyContentRepository.recordScriptLessonCompletion(lessonId, section?.pct ?? 0, true);
          }
        }
      }

      const syllableQuestionIds = new Set(
        finalQuestions.filter((q) => isSyllableId(q.correctOptionId)).map((q) => q.id)
      );
      const cardAnswers = finalAnswers.filter((ans) => !syllableQuestionIds.has(ans.questionId));
      try {
        await recordExerciseAttemptsBatch(
          cardAnswers.map((ans) => ({
            itemId: ans.itemId,
            itemType: ans.itemType,
            skillPillar: ans.skillPillar,
            isCorrect: ans.isCorrect,
            responseTimeMs: Math.max(400, ans.responseTimeMs),
            isRetry: false,
          }))
        );
      } catch {}

      if (finalEval.passed) {
        try {
          await recordLessonCompletion(40);
        } catch {}
      } else {
        useAppStore.getState().setPostSessionOffersArmed(false);
        markProgressBackupDirty();
        scheduleDeferredProgressBackupSync();
      }
    },
    [isPhaseMode, isRepeat, phaseAtStart.phaseExamPassed]
  );

  const session = useExamSession<
    ScriptExamQuestion,
    ScriptExamAnswer,
    string | null,
    ScriptExamEvaluation,
    InitialScriptExamState
  >({
    sessionKey: mode,
    examKey,
    examType: isPhaseMode ? "script_phase" : null,
    isPersisted: isPhaseMode,
    initSession: () => initScriptExamState(mode, letters, vowels, silentMode, isRepeat),
    evaluate: evaluateScriptExam,
    onForceFail: (ev) => ({ ...ev, passed: false, creditedLessonIds: [] }),
    buildAnswer: (curQ, selectedOptionId, responseTimeMs, timedOut) => ({
      questionId: curQ.id,
      itemId: curQ.itemId,
      itemType: curQ.itemType,
      pillar: curQ.pillar,
      skillPillar: curQ.skillPillar,
      isCorrect: !timedOut && selectedOptionId === curQ.correctOptionId,
      responseTimeMs,
      timedOut,
    }),
    timeoutInput: null,
    buildReplacement: (curQ, allQuestions) =>
      buildScriptReplacementQuestion(curQ, allQuestions, letters, vowels, { silentMode }),
    persistOutcome,
    abortDialogMessageNl: isRepeat
      ? `Als je nu stopt, blijft ${getFirstCurriculumPartLabelNl()} open. Je antwoorden tot nu toe tellen mee voor de herhaling.`
      : isPhaseMode
        ? "Als je nu stopt, telt deze poging als niet gehaald en moet je eerst je fouten oefenen voordat je opnieuw kunt starten."
        : "Als je nu stopt, worden er geen schriftlessen afgevinkt.",
    abortReasonNl: "Je hebt de toets voortijdig afgebroken.",
  });

  const { currentQuestion, evaluation, examLevel, isActive: isRunning, outcomePersisted } = session;

  // Read after `recordOutcome`. A failed early version stores no attempt: the lessons come first.
  const canChangeExamLevel = useMemo(
    () =>
      isPhaseMode &&
      outcomePersisted &&
      canChangeExamLevelAfterResult({
        passed: evaluation?.passed ?? null,
        isRepeat,
        examLevel,
        attempts: examRepository.getResult(SCRIPT_PHASE_EXAM_KEY)?.attempts ?? 0,
      }),
    [evaluation, examLevel, isPhaseMode, isRepeat, outcomePersisted]
  );

  useEffect(() => {
    if (!isRunning || !currentQuestion || silentMode) return;
    if (
      currentQuestion.type === "audio_to_serto" &&
      (currentQuestion.audioUrl || currentQuestion.audioAltUrl)
    ) {
      suraytAudio.playPronunciation(
        currentQuestion.id,
        currentQuestion.audioUrl,
        1.0,
        currentQuestion.audioAltUrl,
        { haptic: false }
      );
    }
  }, [isRunning, currentQuestion, silentMode]);

  const playQuestionAudio = useCallback(() => {
    if (!currentQuestion) return;
    if (!currentQuestion.audioUrl && !currentQuestion.audioAltUrl) return;
    suraytAudio.playPronunciation(
      currentQuestion.id,
      currentQuestion.audioUrl,
      1.0,
      currentQuestion.audioAltUrl
    );
  }, [currentQuestion]);

  const creditedLessonIds = evaluation?.creditedLessonIds ?? [];
  const completedLessonIds = phaseAtStart.lessons
    .filter(({ lesson, state }) => state === "completed" || creditedLessonIds.includes(lesson.id))
    .map(({ lesson }) => lesson.id);

  return {
    needsRemediationGate: session.needsRemediationGate,
    isRepeat,
    /** Done before this attempt or ticked off by it. */
    completedLessonIds,
    areAllLessonsDone: completedLessonIds.length === phaseAtStart.lessons.length,
    lessonsDoneBefore: phaseAtStart.completedCount,
    lessonsTotal: phaseAtStart.totalCount,
    examTitle: session.examTitle,
    examLevel,
    canChangeExamLevel,
    questions: session.questions,
    currentQuestion: session.currentQuestion,
    currentIndex: session.currentIndex,
    leaveWarnings: session.leaveWarnings,
    startedAt: session.startedAt,
    timeLimitSec: session.timeLimitSec,
    warningBanner: session.warningBanner,
    evaluation,
    outcomePersisted,
    abortReason: session.abortReason,
    isRunning,
    submitAnswer: session.submitAnswer,
    replaceCurrentQuestion: session.replaceCurrentQuestion,
    handleBackgroundStrike: session.handleBackgroundStrike,
    handleShieldDismissed: session.handleShieldDismissed,
    markPendingTimerReset: session.markPendingTimerReset,
    confirmAbort: session.confirmAbort,
    playQuestionAudio,
  };
}
