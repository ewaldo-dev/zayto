import { useCallback, useEffect, useRef, useState } from "react";
import * as Haptics from "expo-haptics";
import {
  examRepository,
  lessonRepository,
  LessonRoundData,
  speakingProgressRepository,
} from "../../../core/db/repositories";
import {
  buildOptionsForWord,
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
import { ReviewRating } from "../../../engine/srs";
import { PhoneticTypingResult } from "../../../engine/suraytLinguistics";
import { suraytAudio } from "../../../engine/audio";
import {
  recordDialogueAttempt,
  recordExerciseAttempt,
  recordLessonCompletion,
  recordSpeakingPractice,
} from "../../../engine/tracker";
import { useAppStore } from "../../../store/useAppStore";
import { WritingExerciseOutcome } from "../../writing/components/WritingExerciseStep";
import { QuizOptionItem } from "../../quiz/components/QuizOptionList";
import { doesLessonMatchExamKey } from "../../exam/examAccessGuard";
import {
  clearActiveStudyContext,
  setActiveStudyContext,
} from "../../feedback/model/breadcrumbTracker";
import {
  LessonCompletionResolution,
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
  const isRefreshMode = sessionMode === "refresh";
  const isRemediationMode = sessionMode === "remediation";
  const isSpeakingCatchUpMode = sessionMode === "speaking";
  const isWriteTrainingMode = sessionMode === "write";
  const routeKey = `${id ?? ""}|${sessionMode}|${examKey ?? ""}`;

  const reviewSilentMode = useAppStore((s) => s.reviewSilentMode);
  const setReviewSilentMode = useAppStore((s) => s.setReviewSilentMode);
  const writingMutedForSession = useAppStore((s) => s.writingMutedForSession);
  const setWritingMutedForSession = useAppStore((s) => s.setWritingMutedForSession);

  const [initialLoaded] = useState(() => loadLessonRoundForMode(id, sessionMode, examKey));
  const [trackedRouteKey, setTrackedRouteKey] = useState(routeKey);
  const [roundData, setRoundData] = useState<LessonRoundData | null>(initialLoaded.roundData);
  const [steps, setSteps] = useState<LessonStep[]>(initialLoaded.steps);
  const [currentIdx, setCurrentIdx] = useState(0);

  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [sentenceBuildPicked, setSentenceBuildPicked] = useState<SentenceBuildChip[]>([]);
  const [isAnswered, setIsAnswered] = useState(false);
  const [isLastCorrect, setIsLastCorrect] = useState<boolean | null>(null);
  const [feedbackNote, setFeedbackNote] = useState<string | null>(null);
  const [lastEarnedXp, setLastEarnedXp] = useState(0);

  const [showIntroLatin, setShowIntroLatin] = useState(false);
  const [latinHintRevealed, setLatinHintRevealed] = useState(false);

  const [totalQuizAttempts, setTotalQuizAttempts] = useState(0);
  const [correctQuizAttempts, setCorrectQuizAttempts] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);
  const [spokenCountThisRun, setSpokenCountThisRun] = useState(0);
  const [sessionSpeakingMuted, setSessionSpeakingMuted] = useState(false);
  const [isCompleted, setIsCompleted] = useState(initialLoaded.isCompleted);
  const [completionResolution, setCompletionResolution] =
    useState<LessonCompletionResolution | null>(initialLoaded.completionResolution);

  const stepStartRef = useRef<number>(0);
  const inFlightAnswerRef = useRef<Promise<void> | null>(null);
  const completingRef = useRef<boolean>(false);
  const d1OutcomeBySentenceRef = useRef<Record<string, boolean>>({});

  const applyLoadedRound = useCallback((loaded: ReturnType<typeof loadLessonRoundForMode>) => {
    completingRef.current = false;
    inFlightAnswerRef.current = null;
    d1OutcomeBySentenceRef.current = {};
    setRoundData(loaded.roundData);
    setSteps(loaded.steps);
    setCurrentIdx(0);
    setSelectedOptionId(null);
    setSentenceBuildPicked([]);
    setIsAnswered(false);
    setIsLastCorrect(null);
    setFeedbackNote(null);
    setLastEarnedXp(0);
    setTotalQuizAttempts(0);
    setCorrectQuizAttempts(0);
    setSessionXp(0);
    setSpokenCountThisRun(0);
    setSessionSpeakingMuted(false);
    setCompletionResolution(loaded.completionResolution);
    setIsCompleted(loaded.isCompleted);
    stepStartRef.current = Date.now();
  }, []);

  // Sync route param changes without triggering setState inside an effect
  if (routeKey !== trackedRouteKey) {
    setTrackedRouteKey(routeKey);
    const loaded = loadLessonRoundForMode(id, sessionMode, examKey);
    completingRef.current = false;
    inFlightAnswerRef.current = null;
    d1OutcomeBySentenceRef.current = {};
    stepStartRef.current = Date.now();
    suraytAudio.stop();
    setRoundData(loaded.roundData);
    setSteps(loaded.steps);
    setCurrentIdx(0);
    setSelectedOptionId(null);
    setSentenceBuildPicked([]);
    setIsAnswered(false);
    setIsLastCorrect(null);
    setFeedbackNote(null);
    setLastEarnedXp(0);
    setTotalQuizAttempts(0);
    setCorrectQuizAttempts(0);
    setSessionXp(0);
    setSpokenCountThisRun(0);
    setSessionSpeakingMuted(false);
    setCompletionResolution(loaded.completionResolution);
    setIsCompleted(loaded.isCompleted);
  }

  const loadRound = useCallback(async () => {
    const loaded = loadLessonRoundForMode(id, sessionMode, examKey);
    applyLoadedRound(loaded);
  }, [id, sessionMode, examKey, applyLoadedRound]);

  useEffect(() => {
    return () => {
      suraytAudio.stop();
    };
  }, []);

  const currentStep = steps[currentIdx] ?? null;
  const currentStepKey = currentStep?.stepKey ?? null;
  const currentWordId =
    currentStep && !isSentenceLessonStep(currentStep) ? currentStep.word.id : undefined;
  const currentSentenceId = currentStep?.sentence?.id;
  const currentStepType = currentStep?.type;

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

  const [trackedStepKey, setTrackedStepKey] = useState<string | null>(currentStepKey);
  if (currentStepKey !== trackedStepKey) {
    setTrackedStepKey(currentStepKey);
    setLatinHintRevealed(false);
    setSentenceBuildPicked([]);
    if (currentStep?.type === "intro") {
      setShowIntroLatin(false);
    }
  }

  useEffect(() => {
    if (!currentStep || isCompleted) return;
    stepStartRef.current = Date.now();
    const isSilent = useAppStore.getState().reviewSilentMode;

    if (currentStep.type === "intro") {
      if (!isSilent) {
        suraytAudio.playPronunciation(currentStep.word.id, currentStep.word.audioUrl, 1.0);
      }
      const timer = setTimeout(() => setShowIntroLatin(true), 1500);
      return () => clearTimeout(timer);
    }

    if (!isSilent) {
      if (currentStep.type === "audio_only" || currentStep.type === "surayt_to_nl") {
        suraytAudio.playPronunciation(currentStep.word.id, currentStep.word.audioUrl, 1.0);
      } else if (currentStep.type === "dialogue_listen" && currentStep.sentence) {
        suraytAudio.playPronunciation(currentStep.sentence.id, currentStep.sentence.audioUrl, 1.0);
      }
    }
  }, [currentStep, isCompleted]);

  const handlePlayAudio = (playbackRate = 1.0) => {
    if (!currentStep) return;
    if (isSentenceLessonStep(currentStep)) {
      suraytAudio.playPronunciation(
        currentStep.sentence.id,
        currentStep.sentence.audioUrl,
        playbackRate
      );
      return;
    }
    suraytAudio.playPronunciation(currentStep.word.id, currentStep.word.audioUrl, playbackRate);
  };

  const finalizeAnswer = async (
    isCorrect: boolean,
    note?: string,
    explicitRating?: ReviewRating
  ) => {
    if (!currentStep || isAnswered) return;
    const responseTimeMs = Date.now() - stepStartRef.current;

    setIsAnswered(true);
    setIsLastCorrect(isCorrect);
    setFeedbackNote(note ?? null);
    setTotalQuizAttempts((prev) => prev + 1);
    if (isCorrect) {
      setCorrectQuizAttempts((prev) => prev + 1);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }

    if (
      isCorrect &&
      currentStep.type === "audio_only" &&
      !useAppStore.getState().reviewSilentMode
    ) {
      handlePlayAudio(1.0);
    }

    const persistPromise = (async () => {
      if (!isSentenceLessonStep(currentStep)) {
        try {
          const result = await recordExerciseAttempt({
            itemId: currentStep.word.id,
            skillPillar: currentStep.skillPillar,
            isCorrect,
            responseTimeMs,
            explicitRating,
            isRetry: currentStep.isRetry,
          });
          setLastEarnedXp(result.xpEarned);
          setSessionXp((prev) => prev + result.xpEarned);
        } catch {
          setLastEarnedXp(0);
        }
      } else if (currentStep.type === "dialogue_listen") {
        d1OutcomeBySentenceRef.current[currentStep.sentence.id] = isCorrect;
        try {
          const xp = await recordDialogueAttempt(isCorrect, {
            sentenceId: currentStep.sentence.id,
            responseTimeMs,
            skillPillar: "listening",
            skipSrsCardUpdate: Boolean(currentStep.deferredSrsUpdate),
          });
          setLastEarnedXp(xp);
          setSessionXp((prev) => prev + xp);
        } catch {
          setLastEarnedXp(0);
        }
      } else {
        // Block D2 (sentence_build): log grammar_roots and apply composite D1+D2 SRS card update once.
        const d1Passed = currentStep.pairedWithDialogueListen
          ? (d1OutcomeBySentenceRef.current[currentStep.sentence.id] ?? true)
          : true;
        try {
          const xp = await recordDialogueAttempt(isCorrect, {
            sentenceId: currentStep.sentence.id,
            responseTimeMs,
            skillPillar: "grammar_roots",
            srsCardIsCorrect: d1Passed && isCorrect,
          });
          setLastEarnedXp(xp);
          setSessionXp((prev) => prev + xp);
        } catch {
          setLastEarnedXp(0);
        }
      }
    })();

    // Queue retry step synchronously before awaiting persistence so fast taps on "Volgende"
    // on the final question can never skip the retry.
    if (!isCorrect && !isSentenceLessonStep(currentStep)) {
      const isOptionStep = currentStep.options.length > 0;
      const optMode = currentStep.type === "nl_to_surayt" ? "surayt" : "nl";
      const retryStep: LessonStep = {
        ...currentStep,
        stepKey: `${currentStep.stepKey}_retry_${Date.now()}`,
        isRetry: true,
        options:
          isOptionStep && roundData
            ? buildOptionsForWord(
                currentStep.word,
                roundData.distractorPool,
                optMode,
                currentStep.type === "audio_only"
              )
            : [],
      };
      setSteps((prev) => [...prev, retryStep]);
    }

    inFlightAnswerRef.current = persistPromise;
    try {
      await persistPromise;
    } finally {
      if (inFlightAnswerRef.current === persistPromise) {
        inFlightAnswerRef.current = null;
      }
    }
  };

  const handleSelectOption = async (opt: QuizOptionItem) => {
    if (isAnswered) return;
    setSelectedOptionId(opt.id);
    await finalizeAnswer(opt.isCorrect);
  };

  const handleTileSubmit = async (isCorrect: boolean) => {
    if (isAnswered) return;
    await finalizeAnswer(isCorrect);
  };

  const handlePickSentenceChip = (chip: SentenceBuildChip) => {
    if (isAnswered || currentStep?.type !== "sentence_build") return;
    const maxLen = currentStep.sentenceBuild.targetChunks.length;
    setSentenceBuildPicked((prev) => {
      if (prev.length >= maxLen || prev.some((c) => c.id === chip.id)) return prev;
      return [...prev, chip];
    });
  };

  const handleRemoveSentenceChip = (chipId: string) => {
    if (isAnswered) return;
    setSentenceBuildPicked((prev) => prev.filter((c) => c.id !== chipId));
  };

  const handleBackspaceSentenceChip = () => {
    if (isAnswered) return;
    setSentenceBuildPicked((prev) => prev.slice(0, -1));
  };

  const handleCheckSentenceBuild = async () => {
    if (isAnswered || currentStep?.type !== "sentence_build") return;
    if (sentenceBuildPicked.length !== currentStep.sentenceBuild.targetChunks.length) return;
    const isCorrect = evaluateSentenceBuildAnswer(sentenceBuildPicked, currentStep.sentenceBuild);
    await finalizeAnswer(isCorrect);
  };

  const handleTypingSubmit = async (res: PhoneticTypingResult) => {
    if (isAnswered) return;
    const note =
      res.verdict === "almost"
        ? `Bijna exact! Officiële spelling: ${res.expectedDisplay}`
        : undefined;
    await finalizeAnswer(res.isCorrect, note);
  };

  const handleWritingComplete = async (outcome: WritingExerciseOutcome) => {
    if (isAnswered) return;
    const explicitRating: ReviewRating | undefined =
      outcome.passed && outcome.usedHint ? 2 : undefined;
    await finalizeAnswer(outcome.passed, outcome.feedbackNl, explicitRating);
  };

  const handleSkipWritingSession = () => {
    setWritingMutedForSession(true);
    setSteps((prev) =>
      prev.map((step, idx) => (idx >= currentIdx ? convertWordWriteStepToFallback(step) : step))
    );
  };

  const handleUnmuteWritingSession = () => {
    Haptics.selectionAsync();
    setWritingMutedForSession(false);
  };

  const handleContinue = async () => {
    Haptics.selectionAsync();
    if (currentIdx + 1 < steps.length) {
      setCurrentIdx((prev) => prev + 1);
      setSelectedOptionId(null);
      setIsAnswered(false);
      setIsLastCorrect(null);
      setFeedbackNote(null);
      setLastEarnedXp(0);
      return;
    }

    if (completingRef.current) return;
    completingRef.current = true;

    if (inFlightAnswerRef.current) {
      await inFlightAnswerRef.current;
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

    setCompletionResolution(resolution);
    setIsCompleted(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (isRemediationMode && examKey && id) {
      try {
        const allLessons = lessonRepository.getAllWithProgress({ includeNonPath: true });
        if (doesLessonMatchExamKey(id, examKey, allLessons)) {
          examRepository.clearRemediation(examKey);
        }
      } catch {}
    }
    if (!isSpeakingCatchUpMode) {
      try {
        await recordLessonCompletion(15);
        setSessionXp((prev) => prev + 15);
        useAppStore.getState().triggerPendingLevelUp();
      } catch {}
    }
  };

  const handleSpeakingComplete = async (outcome: SpeakingCompletionOutcome = "confident") => {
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
        setSessionXp((prev) => prev + earned);
      } catch {}
    }
    await handleContinue();
  };

  const handleMuteSpeakingSession = () => {
    setSessionSpeakingMuted(true);
  };

  const handleUnmuteSpeakingSession = () => {
    Haptics.selectionAsync();
    setSessionSpeakingMuted(false);
    if (reviewSilentMode) {
      setReviewSilentMode(false);
    }
  };

  return {
    isRemediationMode,
    isSpeakingCatchUpMode,
    isWriteTrainingMode,
    roundData,
    steps,
    currentIdx,
    currentStep,
    selectedOptionId,
    sentenceBuildPicked,
    isAnswered,
    isLastCorrect,
    feedbackNote,
    lastEarnedXp,
    showIntroLatin,
    latinHintRevealed,
    setLatinHintRevealed,
    totalQuizAttempts,
    correctQuizAttempts,
    sessionXp,
    spokenCountThisRun,
    sessionSpeakingMuted,
    writingMutedForSession,
    silentMode: reviewSilentMode,
    isCompleted,
    completionResolution,
    loadRound,
    handlePlayAudio,
    handleSelectOption,
    handleTileSubmit,
    handlePickSentenceChip,
    handleRemoveSentenceChip,
    handleBackspaceSentenceChip,
    handleCheckSentenceBuild,
    handleTypingSubmit,
    handleWritingComplete,
    handleSkipWritingSession,
    handleUnmuteWritingSession,
    handleContinue,
    handleSpeakingComplete,
    handleMuteSpeakingSession,
    handleUnmuteSpeakingSession,
  };
}
