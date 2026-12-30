import { useCallback, useEffect, useRef, useState } from "react";
import {
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "../../../core/utils/hapticsUtils";
import { updateUserPreferences } from "../../../core/preferences/userPreferencesActions";
import {
  examRepository,
  lessonRepository,
  LessonRoundData,
  speakingProgressRepository,
} from "../../../core/db/repositories";
import {
  convertWordWriteStepToFallback,
  isSentenceLessonStep,
  LessonStep,
} from "../../../engine/lessonSession";
import {
  evaluateSentenceBuildAnswer,
  SentenceBuildChip,
} from "../../../engine/sentenceBuildBuilder";
import {
  resolveSpeakingOutcomeXp,
  SpeakingCompletionOutcome,
} from "../../../engine/speakingEngine";
import { suraytAudio } from "../../../engine/audio";
import {
  markProgressBackupDirty,
  scheduleDeferredProgressBackupSync,
} from "../../../core/backup/progressBackupService";
import { recordLessonCompletion, recordSpeakingPractice } from "../../../engine/tracker";
import { useAppStore } from "../../../store/useAppStore";
import { doesLessonMatchExamKey } from "../../exam/examAccessGuard";
import {
  clearActiveStudyContext,
  setActiveStudyContext,
} from "../../feedback/model/breadcrumbTracker";
import { FinalizeAnswerContext, useQuizStepState } from "../../quiz/hooks/useQuizStepState";
import { buildRetryLessonStep, persistLessonStepAttempt } from "../model/lessonAnswerPersister";
import {
  LessonCompletionResolution,
  LessonCompletionSnapshot,
  resolveLessonCompletionState,
  resolveLessonSessionMode,
} from "../model/lessonCompletionModel";
import { loadLessonRoundForMode, readLiveCompletionSnapshot } from "../model/lessonRoundLoader";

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

  const [sentenceBuildPicked, setSentenceBuildPicked] = useState<SentenceBuildChip[]>([]);
  const [introLatinStepKey, setIntroLatinStepKey] = useState<string | null>(null);

  const [totalQuizAttempts, setTotalQuizAttempts] = useState(0);
  const [correctQuizAttempts, setCorrectQuizAttempts] = useState(0);
  const [spokenCountThisRun, setSpokenCountThisRun] = useState(0);
  const [sessionSpeakingMuted, setSessionSpeakingMuted] = useState(false);
  const [isCompleted, setIsCompleted] = useState(initialLoaded.isCompleted);
  const [completionResolution, setCompletionResolution] =
    useState<LessonCompletionResolution | null>(initialLoaded.completionResolution);
  const [completionSnapshot, setCompletionSnapshot] = useState<LessonCompletionSnapshot | null>(
    null
  );

  const mountedRouteKeyRef = useRef<string>(routeKey);
  const completingRef = useRef<boolean>(false);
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
      if (!currentStep) return;
      if (isSentenceLessonStep(currentStep)) {
        suraytAudio.playPronunciation(
          currentStep.sentence.id,
          currentStep.sentence.audioUrl,
          playbackRate,
          currentStep.sentence.audioAltUrl
        );
        return;
      }
      suraytAudio.playPronunciation(
        currentStep.word.id,
        currentStep.word.audioUrl,
        playbackRate,
        currentStep.word.audioAltUrl
      );
    },
    [currentStep]
  );

  const handleAnswerFinalized = useCallback(
    (ctx: FinalizeAnswerContext) => {
      if (!currentStep) return;
      setTotalQuizAttempts((prev) => prev + 1);
      if (ctx.isCorrect) {
        setCorrectQuizAttempts((prev) => prev + 1);
      }

      if (
        ctx.isCorrect &&
        currentStep.type === "audio_only" &&
        !useAppStore.getState().reviewSilentMode
      ) {
        handlePlayAudio(1.0);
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
    [currentStep, roundData?.distractorPool, handlePlayAudio]
  );

  const persistAnswer = useCallback(
    async (ctx: FinalizeAnswerContext) => {
      if (!currentStep) return 0;
      return persistLessonStepAttempt({
        step: currentStep,
        isCorrect: ctx.isCorrect,
        responseTimeMs: ctx.responseTimeMs,
        wasAssisted: ctx.wasAssisted,
        d1OutcomesBySentence: d1OutcomeBySentenceRef.current,
      });
    },
    [currentStep]
  );

  const quizState = useQuizStepState({
    hasActiveStep: Boolean(currentStep),
    onAnswerFinalized: handleAnswerFinalized,
    persistAnswer,
  });
  const { resetSessionAnswerState, resetStepAnswerState, markStepStarted, markAudioAutoplayed } =
    quizState;

  const applyLoadedRound = useCallback(
    (loaded: ReturnType<typeof loadLessonRoundForMode>) => {
      completingRef.current = false;
      speakingCompletingRef.current = false;
      d1OutcomeBySentenceRef.current = {};
      setRoundData(loaded.roundData);
      setSteps(loaded.steps);
      setInitialStepCount(loaded.steps.length);
      setResolvedStepCount(0);
      setCurrentIdx(0);
      setSentenceBuildPicked([]);
      setTotalQuizAttempts(0);
      setCorrectQuizAttempts(0);
      setSpokenCountThisRun(0);
      setSessionSpeakingMuted(false);
      setCompletionResolution(loaded.completionResolution);
      setCompletionSnapshot(null);
      setIsCompleted(loaded.isCompleted);
      resetSessionAnswerState();
    },
    [resetSessionAnswerState]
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

  useEffect(() => {
    return () => {
      suraytAudio.stop();
    };
  }, []);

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
    setSentenceBuildPicked([]);
  }, [currentStepKey]);

  useEffect(() => {
    if (!currentStep || isCompleted) return;
    markStepStarted();
    const isSilent = useAppStore.getState().reviewSilentMode;

    if (currentStep.type === "intro") {
      if (!isSilent) {
        suraytAudio.playPronunciation(
          currentStep.word.id,
          currentStep.word.audioUrl,
          1.0,
          currentStep.word.audioAltUrl
        );
      }
      const timer = setTimeout(() => setIntroLatinStepKey(currentStepKey), 1500);
      return () => clearTimeout(timer);
    }

    if (!isSilent) {
      if (currentStep.type === "audio_only" || currentStep.type === "surayt_to_nl") {
        markAudioAutoplayed();
        suraytAudio.playPronunciation(
          currentStep.word.id,
          currentStep.word.audioUrl,
          1.0,
          currentStep.word.audioAltUrl
        );
      } else if (currentStep.type === "dialogue_listen" && currentStep.sentence) {
        suraytAudio.playPronunciation(
          currentStep.sentence.id,
          currentStep.sentence.audioUrl,
          1.0,
          currentStep.sentence.audioAltUrl
        );
      }
    }
  }, [currentStep, currentStepKey, isCompleted, markStepStarted, markAudioAutoplayed]);

  const handlePickSentenceChip = (chip: SentenceBuildChip) => {
    if (quizState.isAnswered || currentStep?.type !== "sentence_build") return;
    const maxLen = currentStep.sentenceBuild.targetChunks.length;
    setSentenceBuildPicked((prev) => {
      if (prev.length >= maxLen || prev.some((c) => c.id === chip.id)) return prev;
      return [...prev, chip];
    });
  };

  const handleRemoveSentenceChip = (chipId: string) => {
    if (quizState.isAnswered) return;
    setSentenceBuildPicked((prev) => prev.filter((c) => c.id !== chipId));
  };

  const handleBackspaceSentenceChip = () => {
    if (quizState.isAnswered) return;
    setSentenceBuildPicked((prev) => prev.slice(0, -1));
  };

  const handleCheckSentenceBuild = async () => {
    if (quizState.isAnswered || currentStep?.type !== "sentence_build") return;
    if (sentenceBuildPicked.length !== currentStep.sentenceBuild.targetChunks.length) return;
    const isCorrect = evaluateSentenceBuildAnswer(sentenceBuildPicked, currentStep.sentenceBuild);
    await quizState.finalizeAnswer(isCorrect);
  };

  const handleSkipWritingSession = () => {
    updateWritingMuted(true);
    setSteps((prev) =>
      prev.map((step, idx) => (idx >= currentIdx ? convertWordWriteStepToFallback(step) : step))
    );
  };

  const handleUnmuteWritingSession = () => {
    updateWritingMuted(false);
  };

  const handleContinue = async (options?: { skipHaptic?: boolean }) => {
    if (completingRef.current) return;
    if (!options?.skipHaptic) {
      triggerSelectionHaptic();
    }
    if (currentIdx + 1 < steps.length) {
      const stepId = `${currentIdx}_${currentStep?.stepKey ?? ""}`;
      if (lastAdvancedStepRef.current === stepId) return;
      lastAdvancedStepRef.current = stepId;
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

      if (isRemediationMode && examKey && id) {
        try {
          const lessonList = roundData?.lesson
            ? [roundData.lesson]
            : lessonRepository.getAllWithProgress({ includeNonPath: true });
          if (doesLessonMatchExamKey(id, examKey, lessonList)) {
            examRepository.clearRemediation(examKey);
          }
        } catch {}
      }

      if (!isSpeakingCatchUpMode) {
        try {
          await recordLessonCompletion(15);
          quizState.addSessionXp(15);
        } catch (err) {
          console.warn("Failed to record lesson completion XP:", err);
        }
      } else {
        markProgressBackupDirty();
        scheduleDeferredProgressBackupSync((syncedAtMs) => {
          useAppStore.getState().setCloudBackupLastSyncedAtMs(syncedAtMs);
        });
      }

      const isPureRefresherRound =
        sessionMode === "normal" &&
        Boolean(roundData) &&
        roundData!.batchWords.length > 0 &&
        roundData!.refresherWordIds.length === roundData!.batchWords.length;

      const liveSnapshot =
        sessionMode === "normal" && id
          ? readLiveCompletionSnapshot(id, roundData?.lesson.titleNl ?? "", 4)
          : null;

      const resolution = resolveLessonCompletionState({
        mode: sessionMode,
        snapshot: liveSnapshot,
        fallbackTitleNl: roundData?.lesson.titleNl,
        examKey,
        isPureRefresherRound,
        isEntryShortcut: false,
      });

      setCompletionSnapshot(liveSnapshot);
      setCompletionResolution(resolution);
      setIsCompleted(true);
      triggerNotificationHaptic("success");
      useAppStore.getState().triggerPendingLevelUp();
    } finally {
      completingRef.current = false;
    }
  };

  const handleSpeakingComplete = async (outcome: SpeakingCompletionOutcome = "confident") => {
    if (speakingCompletingRef.current) return;
    speakingCompletingRef.current = true;

    const wordId =
      currentStep && !isSentenceLessonStep(currentStep) ? currentStep.word.id : undefined;
    const xp = resolveSpeakingOutcomeXp(outcome);

    if (wordId) {
      try {
        if (outcome === "deferred") {
          speakingProgressRepository.markDeferred(wordId, "word");
        } else {
          speakingProgressRepository.recordOutcome(wordId, "word", outcome);
          setSpokenCountThisRun((prev) => prev + 1);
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
    await handleContinue({ skipHaptic: true });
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
    sentenceBuildPicked,
    isAnswered: quizState.isAnswered,
    isLastCorrect: quizState.isLastCorrect,
    feedbackNote: quizState.feedbackNote,
    lastEarnedXp: quizState.lastEarnedXp,
    showIntroLatin,
    latinHintRevealed: quizState.latinHintRevealed,
    revealLatinHint: quizState.revealLatinHint,
    markManualPlay: quizState.markManualPlay,
    totalQuizAttempts,
    correctQuizAttempts,
    sessionXp: quizState.sessionXp,
    spokenCountThisRun,
    sessionSpeakingMuted,
    writingMutedForSession,
    silentMode: reviewSilentMode,
    isCompleted,
    completionResolution,
    completionSnapshot,
    loadRound,
    handlePlayAudio,
    handleSelectOption: quizState.handleSelectOption,
    handleTileSubmit: quizState.handleTileSubmit,
    handlePickSentenceChip,
    handleRemoveSentenceChip,
    handleBackspaceSentenceChip,
    handleCheckSentenceBuild,
    handleTypingSubmit: quizState.handleTypingSubmit,
    handleWritingComplete: quizState.handleWritingComplete,
    handleSkipWritingSession,
    handleUnmuteWritingSession,
    handleContinue,
    handleSpeakingComplete,
    handleMuteSpeakingSession,
    handleUnmuteSpeakingSession,
  };
}
