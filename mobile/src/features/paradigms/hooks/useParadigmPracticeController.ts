import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { paradigmProgressRepository, paradigmRepository } from "../../../core/db/repositories";
import type { ScriptDisplayMode } from "../../../core/preferences/userPreferencesModel";
import { suraytAudio } from "../../../engine/audio";
import { resolveRoundBonusXp } from "../../../engine/levels";
import { endSession, type SessionSoFar } from "../../../engine/sessionFeedback";
import type { SpeakingCompletionOutcome } from "../../../engine/speakingEngine";
import { recordParadigmTurn } from "../../../engine/tracker";
import { useAnswerFeedback } from "../../../hooks/useAnswerFeedback";
import { useAppStore } from "../../../store/useAppStore";
import {
  resolveParadigmGrammarCard,
  type ParadigmGrammarCard,
} from "../model/paradigmGrammarCards";
import { evaluateParadigmLessonOutcome } from "../model/paradigmGradingModel";
import {
  buildParadigmLessonSteps,
  type ParadigmLessonPlan,
} from "../model/paradigmLessonBuilder";
import {
  createParadigmPracticeState,
  reduceParadigmPracticeState,
  type ParadigmPracticeAction,
} from "../model/paradigmPracticeMachine";
import {
  buildParadigmResult,
  formatNextReviewNl,
  type ParadigmResult,
} from "../model/paradigmResultModel";
import { useGrammarPlayback } from "./useGrammarPlayback";
import { useSentencePlayback } from "./useSentencePlayback";

interface SavedParadigmResult {
  result: ParadigmResult;
  nextReviewNl: string | null;
}

function loadParadigmPlan(
  paradigmId: string | undefined,
  silentMode: boolean,
  scriptMode: ScriptDisplayMode
): ParadigmLessonPlan | null {
  if (!paradigmId) return null;
  const group = paradigmRepository.getParadigmGroupById(paradigmId);
  const entry = group?.paradigms.find((p) => p.paradigm.id === paradigmId) ?? group?.paradigms[0];
  if (!entry) return null;

  const allEntries = paradigmRepository.getAllParadigmsWithForms();
  const categoryDistractorForms = allEntries
    .filter((other) => other.paradigm.kind === entry.paradigm.kind && other.paradigm.id !== entry.paradigm.id)
    .flatMap((other) => other.forms)
    .slice(0, 24);

  const candidateSentences = paradigmRepository.getTranslatedAudioSentences();
  return buildParadigmLessonSteps({
    entry,
    categoryDistractorForms,
    candidateSentences,
    silentMode,
    scriptMode,
    writingMuted: false,
  });
}

export function useParadigmPracticeController(paradigmId: string | undefined) {
  const silentMode = useAppStore((s) => s.reviewSilentMode);
  const scriptMode = useAppStore((s) => s.scriptMode);
  const feedbackSounds = useAnswerFeedback();

  const plan = useMemo(
    () => loadParadigmPlan(paradigmId, silentMode, scriptMode),
    [paradigmId, silentMode, scriptMode]
  );

  const grammarCard = useMemo<ParadigmGrammarCard | null>(
    () => (plan ? resolveParadigmGrammarCard(plan.entry) : null),
    [plan]
  );

  const [cheatSheetVisible, setCheatSheetVisible] = useState(false);
  const [savedResult, setSavedResult] = useState<SavedParadigmResult | null>(null);

  const [state, dispatch] = useReducer(
    reduceParadigmPracticeState,
    plan?.steps ?? [],
    createParadigmPracticeState
  );

  const startedAtRef = useRef<number>(Date.now());
  const hasCommittedRef = useRef<boolean>(false);

  useEffect(() => {
    return () => {
      suraytAudio.stop();
    };
  }, []);

  const currentStep = state.steps[state.currentIndex] ?? null;

  const grammarStep = currentStep?.kind === "grammar" ? currentStep : null;
  const grammarPlayback = useGrammarPlayback(grammarStep, silentMode);
  const isSentenceHeard = useSentencePlayback(currentStep?.kind === "sentence" ? currentStep : null);

  const firstTryOutcomes = useMemo(
    () => Object.values(state.firstTryByKey),
    [state.firstTryByKey]
  );
  const firstTryTotal = firstTryOutcomes.length;
  const firstTryCorrect = firstTryOutcomes.filter((o) => o.firstTryCorrect).length;
  const accuracyPct = firstTryTotal > 0 ? Math.round((firstTryCorrect / firstTryTotal) * 100) : 100;

  const lessonOutcome = useMemo(
    () => evaluateParadigmLessonOutcome(firstTryOutcomes),
    [firstTryOutcomes]
  );
  const sessionXp = useMemo(
    () =>
      firstTryCorrect * 5 +
      state.spokenConfidentCount * 5 +
      resolveRoundBonusXp(firstTryCorrect, firstTryTotal),
    [firstTryCorrect, firstTryTotal, state.spokenConfidentCount]
  );

  const handleSubmitAnswer = useCallback(
    (payload: Extract<ParadigmPracticeAction, { type: "SUBMIT_ANSWER" }>) => {
      feedbackSounds.answered(payload.isCorrect);
      dispatch(payload);
    },
    [feedbackSounds]
  );

  const handleSpeakCheckAnswered = useCallback(
    (isCorrect: boolean) => {
      feedbackSounds.checked(isCorrect);
    },
    [feedbackSounds]
  );

  const handleSpeakComplete = useCallback(
    (outcome: SpeakingCompletionOutcome) => {
      suraytAudio.stop();
      if (outcome !== "deferred") {
        feedbackSounds.completed();
      }
      dispatch({ type: "COMPLETE_SPEAK", outcome });
    },
    [feedbackSounds]
  );

  const handleOpenCheatSheet = useCallback(() => {
    setCheatSheetVisible(true);
    dispatch({ type: "OPEN_CHEAT_SHEET" });
  }, []);

  const handleCloseCheatSheet = useCallback(() => {
    setCheatSheetVisible(false);
  }, []);

  const handleNext = useCallback(() => {
    suraytAudio.stop();
    setCheatSheetVisible(false);
    dispatch({ type: "NEXT" });
  }, []);

  const handleNextGrammar = useCallback(() => {
    if (!grammarPlayback.isReady) return;
    if (grammarPlayback.isLastBeat) handleNext();
    else grammarPlayback.next();
  }, [grammarPlayback, handleNext]);

  // Idempotent commit once when reaching the completed phase
  useEffect(() => {
    if (state.phase !== "completed" || !plan || hasCommittedRef.current || state.completionCommitted) {
      return;
    }
    hasCommittedRef.current = true;
    dispatch({ type: "MARK_COMMITTED" });

    const elapsedMs = Math.max(1000, Date.now() - startedAtRef.current);
    const formOutcomes = Object.entries(state.formFirstTryByPerson).map(([person, isCorrect]) => ({
      person,
      isCorrect,
    }));

    const paradigmId = plan.entry.paradigm.id;
    const result = buildParadigmResult(
      plan.entry,
      state.formFirstTryByPerson,
      paradigmProgressRepository.getFormProgress(paradigmId)
    );

    void recordParadigmTurn({
      paradigmId,
      rating: lessonOutcome.rating,
      isCardCorrect: lessonOutcome.rating >= 2,
      passedPillars: lessonOutcome.passedPillars,
      formOutcomes,
      responseTimeMs: elapsedMs,
      xpEarned: sessionXp,
      isLessonCompletion: true,
      immediateLevelUpModal: false,
    }).finally(() => {
      endSession(lessonOutcome.isEarned, "practice");
      // Only now the store knows the XP of this lesson, which decides how the olive celebrates.
      const nextReviewAt = paradigmProgressRepository.getNextReviewAt(paradigmId);
      setSavedResult({
        result,
        nextReviewNl: nextReviewAt === null ? null : formatNextReviewNl(nextReviewAt, Date.now()),
      });
    });
  }, [
    lessonOutcome,
    plan,
    sessionXp,
    state.completionCommitted,
    state.formFirstTryByPerson,
    state.phase,
  ]);

  const hasProgress = firstTryTotal > 0 || state.spokenConfidentCount > 0;
  const sessionSoFar: SessionSoFar | null =
    hasProgress && state.phase !== "completed"
      ? {
          firstTryCorrect,
          firstTryTotal,
          spokenCount: state.spokenConfidentCount,
          hasRightAnswer: feedbackSounds.hasRightAnswer,
        }
      : null;

  const progressPct =
    state.steps.length > 0
      ? Math.min(100, Math.round((state.currentIndex / state.steps.length) * 100))
      : 0;

  return {
    plan,
    grammarCard,
    grammarPlayback,
    isSentenceHeard,
    savedResult,
    cheatSheetVisible,
    state,
    currentStep,
    silentMode,
    scriptMode,
    progressPct,
    firstTryCorrect,
    firstTryTotal,
    accuracyPct,
    lessonOutcome,
    sessionXp,
    hasProgress,
    sessionSoFar,
    handleSubmitAnswer,
    handleSpeakCheckAnswered,
    handleSpeakComplete,
    handleOpenCheatSheet,
    handleCloseCheatSheet,
    handleNext,
    handleNextGrammar,
  };
}
