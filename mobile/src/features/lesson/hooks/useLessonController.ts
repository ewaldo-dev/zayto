import { useCallback, useEffect, useRef, useState } from "react";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { updateUserPreferences } from "../../../core/preferences/userPreferencesActions";
import { LessonRoundData, speakingProgressRepository } from "../../../core/db/repositories";
import {
  convertWordWriteStepToFallback,
  isSentenceLessonStep,
  LessonStep,
} from "../../../engine/lessonSession";
import {
  resolveSpeakingOutcomeXp,
  SpeakingCompletionOutcome,
} from "../../../engine/speakingEngine";
import { type PlayPronunciationOptions, suraytAudio } from "../../../engine/audio";
import { markChapterResumedIfSkipped } from "../../../engine/chapterResume";
import { endSession } from "../../../engine/sessionFeedback";
import { recordSpeakingPractice } from "../../../engine/tracker";
import { useAppStore } from "../../../store/useAppStore";
import {
  clearActiveStudyContext,
  setActiveStudyContext,
} from "../../feedback/model/breadcrumbTracker";
import { FinalizeAnswerContext, useQuizStepState } from "../../quiz/hooks/useQuizStepState";
import { buildRetryLessonStep, persistLessonStepAttempt } from "../model/lessonAnswerPersister";
import {
  LessonCompletionResolution,
  LessonCompletionSnapshot,
  resolveLessonSessionMode,
} from "../model/lessonCompletionModel";
import { completeLessonRound } from "../model/lessonRoundCompletion";
import { loadLessonRoundForMode } from "../model/lessonRoundLoader";
import type { MissedLessonWords } from "./useMissedWordsPractice";
import { useSentenceBuildPicker } from "./useSentenceBuildPicker";

const NO_MISSED_WORDS: MissedLessonWords = { wordIds: [], missedAtMs: 0 };

/** Plays the sentence of a sentence step, or else the word of the step. */
function playLessonStepAudio(
  step: LessonStep,
  playbackRate = 1.0,
  options?: PlayPronunciationOptions
): void {
  const { id, audioUrl, audioAltUrl } = isSentenceLessonStep(step) ? step.sentence : step.word;
  suraytAudio.playPronunciation(id, audioUrl, playbackRate, audioAltUrl, options);
}

function autoPlayLessonStepAudio(step: LessonStep): void {
  playLessonStepAudio(step, 1.0, { haptic: false });
}

export function useLessonController(
  id: string | undefined,
  mode: string | undefined,
  examKey: string | undefined
) {
  const sessionMode = resolveLessonSessionMode(mode, examKey);
  const isRemediationMode = sessionMode === "remediation";
  const isSpeakingCatchUpMode = sessionMode === "speaking";
  const isWriteTrainingMode = sessionMode === "write";
  const routeKey = `${id ?? ""}|${sessionMode}|${examKey ?? ""}`;

  const reviewSilentMode = useAppStore((s) => s.reviewSilentMode);

  const [initialLoaded] = useState(() => loadLessonRoundForMode(id, sessionMode, examKey, false));
  const [roundData, setRoundData] = useState<LessonRoundData | null>(initialLoaded.roundData);
  const [steps, setSteps] = useState<LessonStep[]>(initialLoaded.steps);
  const [initialStepCount, setInitialStepCount] = useState<number>(initialLoaded.steps.length);
  const [resolvedStepCount, setResolvedStepCount] = useState<number>(0);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [writingMutedForSession, setWritingMutedForSession] = useState(false);
  const writingMutedRef = useRef(false);

  const updateWritingMuted = useCallback((muted: boolean) => {
    writingMutedRef.current = muted;
    setWritingMutedForSession(muted);
  }, []);

  const [introLatinStepKey, setIntroLatinStepKey] = useState<string | null>(null);

  const [firstTryTotal, setFirstTryTotal] = useState(0);
  const [firstTryCorrect, setFirstTryCorrect] = useState(0);
  const [missedWords, setMissedWords] = useState(NO_MISSED_WORDS);
  const [spokenCountThisRun, setSpokenCountThisRun] = useState(0);
  const [sessionSpeakingMuted, setSessionSpeakingMuted] = useState(false);
  const [isCompleted, setIsCompleted] = useState(initialLoaded.isCompleted);
  const [isEarned, setIsEarned] = useState(false);
  const [completionResolution, setCompletionResolution] =
    useState<LessonCompletionResolution | null>(initialLoaded.completionResolution);
  const [completionSnapshot, setCompletionSnapshot] = useState<LessonCompletionSnapshot | null>(
    null
  );

  const mountedRouteKeyRef = useRef<string>(routeKey);
  const completingRef = useRef<boolean>(false);
  const startCheckedRef = useRef<boolean>(false);
  const speakingCompletingRef = useRef<boolean>(false);
  const lastAdvancedStepRef = useRef<string | null>(null);
  const d1OutcomeBySentenceRef = useRef<Record<string, boolean>>({});

  const currentStep = steps[currentIdx] ?? null;
  const currentStepKey = currentStep?.stepKey ?? null;
  const currentWordId =
    currentStep && !isSentenceLessonStep(currentStep) ? currentStep.word.id : undefined;
  const currentSentenceId = currentStep?.sentence?.id;
  const currentStepType = currentStep?.type;

  const handlePlayAudio = useCallback(
    (playbackRate = 1.0) => {
      if (currentStep) playLessonStepAudio(currentStep, playbackRate);
    },
    [currentStep]
  );

  const handleAnswerFinalized = useCallback(
    (ctx: FinalizeAnswerContext) => {
      if (!currentStep) return;
      if (!currentStep.isRetry) {
        setFirstTryTotal((prev) => prev + 1);
        if (ctx.isCorrect) setFirstTryCorrect((prev) => prev + 1);
        else if (!isSentenceLessonStep(currentStep)) {
          const missedId = currentStep.word.id;
          const missedAtMs = Date.now();
          setMissedWords(({ wordIds }) => ({
            wordIds: [...wordIds.filter((wordId) => wordId !== missedId), missedId],
            missedAtMs,
          }));
        }
      }

      if (
        ctx.isCorrect &&
        currentStep.type === "audio_only" &&
        !useAppStore.getState().reviewSilentMode
      ) {
        autoPlayLessonStepAudio(currentStep);
      }

      // Queue retry step synchronously before awaiting persistence so fast taps on "Volgende"
      // on the final question can never skip the retry.
      if (!ctx.isCorrect) {
        const retryStep = buildRetryLessonStep(currentStep, roundData?.distractorPool ?? null);
        if (retryStep) {
          setSteps((prev) => [...prev, retryStep]);
        } else {
          setResolvedStepCount((prev) => prev + 1);
        }
      } else {
        setResolvedStepCount((prev) => prev + 1);
      }
    },
    [currentStep, roundData?.distractorPool]
  );

  // One check per round, whatever its outcome, so ordinary lessons read the progress only once.
  const markLessonStarted = useCallback(() => {
    if (!id || isSpeakingCatchUpMode || startCheckedRef.current) return;
    startCheckedRef.current = true;
    markChapterResumedIfSkipped(id);
  }, [id, isSpeakingCatchUpMode]);

  const persistAnswer = useCallback(
    async (ctx: FinalizeAnswerContext) => {
      if (!currentStep) return 0;
      markLessonStarted();
      return persistLessonStepAttempt({
        step: currentStep,
        isCorrect: ctx.isCorrect,
        responseTimeMs: ctx.responseTimeMs,
        wasAssisted: ctx.wasAssisted,
        d1OutcomesBySentence: d1OutcomeBySentenceRef.current,
      });
    },
    [currentStep, markLessonStarted]
  );

  const quizState = useQuizStepState({
    hasActiveStep: Boolean(currentStep),
    onAnswerFinalized: handleAnswerFinalized,
    persistAnswer,
  });
  const { resetSessionAnswerState, resetStepAnswerState, markStepStarted, markAudioAutoplayed } =
    quizState;

  const { resetSentenceBuild, ...sentenceBuild } = useSentenceBuildPicker({
    currentStep,
    isAnswered: quizState.isAnswered,
    finalizeAnswer: quizState.finalizeAnswer,
  });

  const applyLoadedRound = useCallback(
    (loaded: ReturnType<typeof loadLessonRoundForMode>) => {
      completingRef.current = false;
      startCheckedRef.current = false;
      speakingCompletingRef.current = false;
      lastAdvancedStepRef.current = null;
      d1OutcomeBySentenceRef.current = {};
      setRoundData(loaded.roundData);
      setSteps(loaded.steps);
      setInitialStepCount(loaded.steps.length);
      setResolvedStepCount(0);
      setCurrentIdx(0);
      resetSentenceBuild();
      setFirstTryTotal(0);
      setFirstTryCorrect(0);
      setMissedWords(NO_MISSED_WORDS);
      setSpokenCountThisRun(0);
      setSessionSpeakingMuted(false);
      setCompletionResolution(loaded.completionResolution);
      setCompletionSnapshot(null);
      setIsCompleted(loaded.isCompleted);
      resetSessionAnswerState();
    },
    [resetSessionAnswerState, resetSentenceBuild]
  );

  const loadRound = useCallback(
    async (writingMutedOverride?: boolean) => {
      const writingMuted = writingMutedOverride ?? writingMutedRef.current;
      const loaded = loadLessonRoundForMode(id, sessionMode, examKey, writingMuted);
      applyLoadedRound(loaded);
      if (writingMutedOverride !== undefined) {
        updateWritingMuted(writingMutedOverride);
      }
    },
    [id, sessionMode, examKey, applyLoadedRound, updateWritingMuted]
  );

  useEffect(() => {
    // Initial mount was already hydrated lazily in useState above.
    if (mountedRouteKeyRef.current === routeKey) {
      suraytAudio.stop();
      return;
    }
    mountedRouteKeyRef.current = routeKey;
    void loadRound(false);
    suraytAudio.stop();
  }, [routeKey, id, sessionMode, examKey, loadRound]);

  // Also runs before the next step autoplays, so a clip never plays on into another question.
  useEffect(() => {
    return () => {
      suraytAudio.stop();
    };
  }, [currentIdx, isCompleted]);

  useEffect(() => {
    if (isCompleted || !currentStepType) {
      clearActiveStudyContext();
      return;
    }
    setActiveStudyContext({
      lessonId: id,
      wordId: currentWordId,
      sentenceId: currentSentenceId,
      stepType: currentStepType,
    });
    return () => {
      clearActiveStudyContext();
    };
  }, [isCompleted, id, currentWordId, currentSentenceId, currentStepType]);

  const mountedStepKeyRef = useRef<string | null>(currentStepKey);
  const showIntroLatin = introLatinStepKey === currentStepKey;
  useEffect(() => {
    if (mountedStepKeyRef.current === currentStepKey) {
      return;
    }
    mountedStepKeyRef.current = currentStepKey;
    speakingCompletingRef.current = false;
    resetSentenceBuild();
  }, [currentStepKey, resetSentenceBuild]);

  useEffect(() => {
    if (!currentStep || isCompleted) return;
    markStepStarted();
    const isSilent = useAppStore.getState().reviewSilentMode;

    if (currentStep.type === "intro") {
      if (!isSilent) autoPlayLessonStepAudio(currentStep);
      const timer = setTimeout(() => setIntroLatinStepKey(currentStepKey), 1500);
      return () => clearTimeout(timer);
    }

    if (!isSilent) {
      if (currentStep.type === "audio_only" || currentStep.type === "surayt_to_nl") {
        markAudioAutoplayed();
        autoPlayLessonStepAudio(currentStep);
      } else if (currentStep.type === "dialogue_listen" && currentStep.sentence) {
        autoPlayLessonStepAudio(currentStep);
      }
    }
  }, [currentStep, currentStepKey, isCompleted, markStepStarted, markAudioAutoplayed]);

  const handleSkipWritingSession = () => {
    updateWritingMuted(true);
    setSteps((prev) =>
      prev.map((step, idx) => (idx >= currentIdx ? convertWordWriteStepToFallback(step) : step))
    );
  };

  const handleUnmuteWritingSession = () => {
    updateWritingMuted(false);
  };

  /** `spokenCount` includes the step that ends here, which the state does not hold yet. */
  const handleContinue = async (options?: { skipHaptic?: boolean; spokenCount?: number }) => {
    if (completingRef.current) return;
    if (!options?.skipHaptic) {
      triggerSelectionHaptic();
    }
    if (currentIdx + 1 < steps.length) {
      const stepId = `${currentIdx}_${currentStep?.stepKey ?? ""}`;
      if (lastAdvancedStepRef.current === stepId) return;
      lastAdvancedStepRef.current = stepId;
      if (currentStep?.type === "intro") quizState.completeStep();
      if (!quizState.isAnswered && currentStep) {
        setResolvedStepCount((prev) => prev + 1);
      }
      setCurrentIdx((prev) => prev + 1);
      resetStepAnswerState();
      return;
    }

    if (!quizState.isAnswered && currentStep) {
      setResolvedStepCount((prev) => prev + 1);
    }
    completingRef.current = true;

    try {
      await quizState.waitForInFlightAnswer();

      const result = await completeLessonRound({
        id,
        sessionMode,
        examKey,
        roundData,
        firstTryCorrect,
        firstTryTotal,
        spokenCount: options?.spokenCount ?? spokenCountThisRun,
        onXpEarned: quizState.addSessionXp,
      });
      setCompletionSnapshot(result.snapshot);
      setCompletionResolution(result.resolution);
      setIsEarned(result.isEarned);
      setIsCompleted(true);
      endSession(result.isEarned);
    } finally {
      completingRef.current = false;
    }
  };

  const handleSpeakingComplete = async (outcome: SpeakingCompletionOutcome = "confident") => {
    if (speakingCompletingRef.current) return;
    speakingCompletingRef.current = true;
    const isSpoken = outcome !== "deferred";
    const spokenCount = spokenCountThisRun + (isSpoken ? 1 : 0);
    if (isSpoken && currentIdx + 1 < steps.length) quizState.completeStep();

    const wordId =
      currentStep && !isSentenceLessonStep(currentStep) ? currentStep.word.id : undefined;
    const xp = resolveSpeakingOutcomeXp(outcome);
    if (isSpoken) markLessonStarted();
    setSpokenCountThisRun(spokenCount);

    if (wordId) {
      try {
        if (outcome === "deferred") {
          speakingProgressRepository.markDeferred(wordId, "word");
        } else {
          speakingProgressRepository.recordOutcome(wordId, "word", outcome);
        }
      } catch (err) {
        console.warn("Failed to persist word speaking progress:", err);
      }
    }

    if (xp > 0) {
      try {
        const earned = await recordSpeakingPractice(xp);
        quizState.addSessionXp(earned);
      } catch {}
    }
    await handleContinue({ skipHaptic: true, spokenCount });
  };

  const handleMuteSpeakingSession = () => {
    setSessionSpeakingMuted(true);
  };

  const handleUnmuteSpeakingSession = () => {
    if (reviewSilentMode && !updateUserPreferences({ reviewSilentMode: false })) {
      return;
    }
    setSessionSpeakingMuted(false);
  };

  const hasSessionProgress =
    !isCompleted &&
    Boolean(roundData) &&
    steps.length > 0 &&
    (currentIdx > 0 || quizState.isAnswered || spokenCountThisRun > 0);

  const exitTitle =
    isRemediationMode || isSpeakingCatchUpMode || isWriteTrainingMode
      ? "Oefening stoppen?"
      : "Les stoppen?";

  const exitMessage = isRemediationMode
    ? "Als je nu stopt, blijft het fouten oefenen voor de toets openstaan en begin je de volgende keer opnieuw."
    : isSpeakingCatchUpMode
      ? "Je ingesproken woorden blijven bewaard. Je kunt de rest later verder oefenen."
      : "Als je nu stopt, begin je de volgende keer weer bij het begin van deze ronde. Je beantwoorde vragen blijven wel bewaard voor je voortgang.";

  return {
    isRemediationMode,
    isSpeakingCatchUpMode,
    isWriteTrainingMode,
    hasSessionProgress,
    exitTitle,
    exitMessage,
    roundData,
    steps,
    initialStepCount,
    resolvedStepCount,
    currentIdx,
    currentStep,
    selectedOptionId: quizState.selectedOptionId,
    ...sentenceBuild,
    isAnswered: quizState.isAnswered,
    isLastCorrect: quizState.isLastCorrect,
    feedbackNote: quizState.feedbackNote,
    lastEarnedXp: quizState.lastEarnedXp,
    showIntroLatin,
    latinHintRevealed: quizState.latinHintRevealed,
    revealLatinHint: quizState.revealLatinHint,
    markManualPlay: quizState.markManualPlay,
    firstTryTotal,
    firstTryCorrect,
    missedWords,
    sessionXp: quizState.sessionXp,
    spokenCountThisRun,
    sessionSpeakingMuted,
    writingMutedForSession,
    silentMode: reviewSilentMode,
    isCompleted,
    isEarned,
    completionResolution,
    completionSnapshot,
    loadRound,
    handlePlayAudio,
    handleSelectOption: quizState.handleSelectOption,
    handleTileSubmit: quizState.handleTileSubmit,
    handleTypingSubmit: quizState.handleTypingSubmit,
    handleCheckAnswered: quizState.handleCheckAnswered,
    handleWritingComplete: quizState.handleWritingComplete,
    handleSkipWritingSession,
    handleUnmuteWritingSession,
    handleContinue,
    handleSpeakingComplete,
    handleMuteSpeakingSession,
    handleUnmuteSpeakingSession,
  };
}
