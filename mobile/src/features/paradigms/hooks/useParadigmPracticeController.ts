import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { paradigmProgressRepository, paradigmRepository } from "../../../core/db/repositories";
import type { ScriptDisplayMode } from "../../../core/preferences/userPreferencesModel";
import { suraytAudio } from "../../../engine/audio";
import { readSertoAccess } from "../../../engine/learningProgressReader";
import { resolveRoundBonusXp } from "../../../engine/levels";
import type { SertoAccess } from "../../../engine/scriptReadiness";
import { endSession, type SessionSoFar } from "../../../engine/sessionFeedback";
import type { SpeakingCompletionOutcome } from "../../../engine/speakingEngine";
import { recordParadigmTurn } from "../../../engine/tracker";
import { useAnswerFeedback } from "../../../hooks/useAnswerFeedback";
import { useAppStore } from "../../../store/useAppStore";
import { collectCategoryForms } from "../model/paradigmDistractors";
import {
  resolveParadigmGrammarCard,
  type ParadigmGrammarCard,
} from "../model/paradigmGrammarCards";
import { evaluateParadigmLessonOutcome } from "../model/paradigmGradingModel";
import {
  buildParadigmLessonSteps,
  resolveParadigmScriptMode,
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
  preference: ScriptDisplayMode,
  access: SertoAccess
): { lesson: ParadigmLessonPlan; scriptMode: ScriptDisplayMode } | null {
  if (!paradigmId) return null;
  const group = paradigmRepository.getParadigmGroupById(paradigmId);
  const entry = group?.paradigms.find((p) => p.paradigm.id === paradigmId) ?? group?.paradigms[0];
  if (!entry) return null;

  const scriptMode = resolveParadigmScriptMode(entry, access, preference);
  const candidateSentences = paradigmRepository.getTranslatedAudioSentences();
  const lesson = buildParadigmLessonSteps({
    entry,
    categoryDistractorForms: collectCategoryForms(
      entry,
      paradigmRepository.getAllParadigmsWithForms()
    ),
    candidateSentences,
    silentMode,
    scriptMode,
    skipSpeaking: access.goal === "read_write",
  });
  return lesson && { lesson, scriptMode };
}

/** The lesson is stored already, so a failed read only leaves the date out. */
function readNextReviewNl(paradigmId: string): string | null {
  try {
    const nextReviewAt = paradigmProgressRepository.getNextReviewAt(paradigmId);
    return nextReviewAt === null ? null : formatNextReviewNl(nextReviewAt, Date.now());
  } catch {
    return null;
  }
}

export function useParadigmPracticeController(paradigmId: string | undefined) {
  const silentMode = useAppStore((s) => s.reviewSilentMode);
  const preference = useAppStore((s) => s.scriptMode);
  const [sertoAccess] = useState(readSertoAccess);
  const feedbackSounds = useAnswerFeedback();

  const loaded = useMemo(
    () => loadParadigmPlan(paradigmId, silentMode, preference, sertoAccess),
    [paradigmId, silentMode, preference, sertoAccess]
  );
  const plan = loaded?.lesson ?? null;
  const scriptMode = loaded?.scriptMode ?? preference;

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

  const [isSaveFailed, setIsSaveFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [startedAt] = useState(() => Date.now());
  const elapsedMsRef = useRef<number>(0);
  const hasCommittedRef = useRef<boolean>(false);
  const saveStatusRef = useRef<"open" | "saving" | "saved">("open");

  useEffect(() => {
    return () => {
      suraytAudio.stop();
    };
  }, []);

  const currentStep = state.steps[state.currentIndex] ?? null;

  const grammarStep = currentStep?.kind === "grammar" ? currentStep : null;
  const grammarPlayback = useGrammarPlayback(grammarStep, silentMode);
  const isSentenceHeard = useSentencePlayback(
    currentStep?.kind === "sentence" ? currentStep : null
  );

  const firstTryOutcomes = useMemo(() => Object.values(state.firstTryByKey), [state.firstTryByKey]);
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

  /** Stores the lesson once. Only a stored lesson gets its sound, celebration, and result. */
  const saveLesson = useCallback(async () => {
    if (!plan || saveStatusRef.current !== "open") return;
    saveStatusRef.current = "saving";
    const storedParadigmId = plan.entry.paradigm.id;
    let result: ParadigmResult;
    try {
      result = buildParadigmResult(
        plan.entry,
        state.formFirstTryByPerson,
        paradigmProgressRepository.getFormProgress(storedParadigmId)
      );
      await recordParadigmTurn({
        paradigmId: storedParadigmId,
        rating: lessonOutcome.rating,
        isCardCorrect: lessonOutcome.rating >= 2,
        passedPillars: lessonOutcome.passedPillars,
        formOutcomes: Object.entries(state.formFirstTryByPerson).map(([person, isCorrect]) => ({
          person,
          isCorrect,
        })),
        responseTimeMs: elapsedMsRef.current,
        xpEarned: sessionXp,
        isLessonCompletion: true,
        immediateLevelUpModal: false,
      });
    } catch (err) {
      console.warn("Failed to store a paradigm lesson:", err);
      saveStatusRef.current = "open";
      setIsSaveFailed(true);
      return;
    }
    saveStatusRef.current = "saved";
    setIsSaveFailed(false);
    endSession(lessonOutcome.isEarned, "practice");
    // Only now the store knows the XP of this lesson, which decides how the olive celebrates.
    setSavedResult({ result, nextReviewNl: readNextReviewNl(storedParadigmId) });
  }, [lessonOutcome, plan, sessionXp, state.formFirstTryByPerson]);

  const retrySave = useCallback(async () => {
    if (saveStatusRef.current !== "open") return;
    setIsSaving(true);
    await saveLesson();
    setIsSaving(false);
  }, [saveLesson]);

  // Idempotent commit once when reaching the completed phase
  useEffect(() => {
    if (state.phase !== "completed" || !plan || hasCommittedRef.current) return;
    hasCommittedRef.current = true;
    elapsedMsRef.current = Math.max(1000, Date.now() - startedAt);
    void saveLesson();
  }, [plan, saveLesson, startedAt, state.phase]);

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
    isSaving,
    isSaveFailed,
    retrySave,
    cheatSheetVisible,
    state,
    currentStep,
    silentMode,
    scriptMode,
    isSertoOpen: sertoAccess.isOpen,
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
