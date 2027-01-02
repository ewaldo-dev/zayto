import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScriptSpeakingMode } from "../../../core/db/repositories";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { updateUserPreferences } from "../../../core/preferences/userPreferencesActions";
import { suraytAudio } from "../../../engine/audio";
import { endSession } from "../../../engine/sessionFeedback";
import { isReadWriteOnly } from "../../../engine/learningPathMeta";
import { recordSpeakingPractice } from "../../../engine/tracker";
import type { AudioPlaybackRate } from "../../../engine/useAudioPlaybackState";
import { useAppStore } from "../../../store/useAppStore";
import { useMonotonicStepProgress } from "../../quiz/hooks/useMonotonicStepProgress";
import { WritingExerciseOutcome } from "../../writing/components/WritingExerciseStep";
import { SpeakStepResult } from "../components/ScriptSpeakStage";
import {
  convertAudioStepsForSilentMode,
  convertWriteStepsForSkipMode,
  ScriptLessonStep,
} from "../engine/scriptCurriculum";
import { buildSilentSoundCheck } from "../engine/scriptSpeakingSelector";
import { resolveIntroNavigation } from "../model/letterJoiningModel";
import {
  completeScriptLessonSession,
  recordScriptSpeakOutcome,
  type ScriptLessonSummaryMeta,
} from "../model/scriptLessonCompletionModel";
import { loadScriptLessonContent, loadScriptLessonDeck } from "../model/scriptLessonDeckLoader";
import { useScriptStepAttempt } from "./useScriptStepAttempt";

export type QueuedScriptStep = ScriptLessonStep & { isRetry?: boolean };

interface UseScriptLessonControllerParams {
  id?: string;
  /** Number of one short round of the lesson. */
  round?: number;
  mode?: string;
  examKey?: string;
  itemId?: string;
  skipBriefing?: boolean;
}

export function useScriptLessonController({
  id,
  round,
  mode,
  examKey,
  itemId,
  skipBriefing = false,
}: UseScriptLessonControllerParams) {
  const isRemediationMode = mode === "remediation";
  const isWeakMode = mode === "weak";
  const isSpeakingCatchUpMode = mode === "speaking";
  const isTargetedMode = isRemediationMode || isWeakMode || isSpeakingCatchUpMode;

  const silentMode = useAppStore((s) => s.reviewSilentMode);
  const [writingMutedForSession, setWritingMutedForSession] = useState(false);
  const autoPlayAudio = useAppStore((s) => s.scriptAutoPlayAudio);
  const preferredSpeakingMode = useAppStore((s) => s.scriptSpeakingMode);
  const skipsSpeaking = isReadWriteOnly(useAppStore((s) => s.learningGoal));
  const speakingMode = skipsSpeaking ? "silent" : preferredSpeakingMode;

  const { letters, vowels, anchorWords, allScriptItemIds } = useMemo(
    () => loadScriptLessonContent(),
    []
  );

  const buildDeckForParams = useCallback(
    (overrideSilentMode: boolean, writingMuted = writingMutedForSession) =>
      loadScriptLessonDeck({
        id,
        round,
        mode,
        examKey,
        itemId,
        letters,
        vowels,
        anchorWords,
        speakingMode,
        silentMode: overrideSilentMode,
        writingMuted,
      }),
    [
      id,
      round,
      mode,
      examKey,
      itemId,
      letters,
      vowels,
      anchorWords,
      speakingMode,
      writingMutedForSession,
    ]
  );

  const paramsKey = `${id ?? ""}|${round ?? ""}|${mode ?? ""}|${examKey ?? ""}|${itemId ?? ""}|${skipBriefing ? "1" : "0"}`;
  const [trackedParamsKey, setTrackedParamsKey] = useState(paramsKey);
  const [deck, setDeck] = useState(() => buildDeckForParams(silentMode));
  // The settings of the lesson come once, with its first round.
  const hasBriefing = !isTargetedMode && !skipBriefing && (!round || round === 1);
  const [showBriefing, setShowBriefing] = useState(hasBriefing);
  const [queue, setQueue] = useState<QueuedScriptStep[]>(() => (deck ? [...deck.steps] : []));

  const stepProgress = useMonotonicStepProgress(paramsKey);
  const [stepIndex, setStepIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [joiningIndex, setJoiningIndex] = useState(0);
  const [visitedJoiningIndices, setVisitedJoiningIndices] = useState<number[]>([0]);
  const [firstPassCorrect, setFirstPassCorrect] = useState(0);
  const [speakBonusXp, setSpeakBonusXp] = useState(0);
  const [spokenCountThisRun, setSpokenCountThisRun] = useState(0);
  const [completedWriteCount, setCompletedWriteCount] = useState(0);
  const [sessionSpeakingMuted, setSessionSpeakingMuted] = useState(false);
  const [summaryMeta, setSummaryMeta] = useState<ScriptLessonSummaryMeta | null>(null);
  const completedSpeakStepRef = useRef<Set<number>>(new Set());
  const pendingSpeakPersistRef = useRef<Promise<unknown>>(Promise.resolve());
  const finishingRef = useRef<boolean>(false);
  const lastFinishRef = useRef<[number, number, number] | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Also runs before the next step autoplays, so a clip never plays on into another question.
  useEffect(() => {
    return () => {
      suraytAudio.stop();
    };
  }, [stepIndex, summaryMeta]);

  const resetSteps = () => {
    setStepIndex(0);
    setSelectedId(null);
    setJoiningIndex(0);
    setVisitedJoiningIndices([0]);
    setFirstPassCorrect(0);
    setSpeakBonusXp(0);
    setSpokenCountThisRun(0);
    setCompletedWriteCount(0);
  };

  if (paramsKey !== trackedParamsKey) {
    const freshDeck = buildDeckForParams(silentMode, false);
    setTrackedParamsKey(paramsKey);
    setWritingMutedForSession(false);
    setDeck(freshDeck);
    setQueue(freshDeck ? [...freshDeck.steps] : []);
    setShowBriefing(hasBriefing);
    resetSteps();
    setSessionSpeakingMuted(false);
    setSummaryMeta(null);
  }

  const activeStep = queue[stepIndex] ?? null;
  const prevStep = stepIndex > 0 ? (queue[stepIndex - 1] ?? null) : null;
  const nextStep = queue[stepIndex + 1] ?? null;
  const nextScriptLesson = summaryMeta?.scriptProgress?.nextLesson ?? null;
  const { stepBackAction, joiningCta } = resolveIntroNavigation({
    activeStep,
    prevStep,
    nextStep,
    joiningIndex,
    visitedJoiningIndices,
  });
  const canGoBackIntro = activeStep?.kind === "intro" && stepBackAction.kind !== "none";

  const activeSilentCheck = useMemo(() => {
    if (activeStep?.kind !== "speak") return undefined;
    return buildSilentSoundCheck(activeStep.prompt, letters, vowels);
  }, [activeStep, letters, vowels]);

  const {
    handleCheckAnswered,
    markManualPlay,
    recordQuizAttempt,
    recordWriteAttempt,
    completeStep,
    hasRightAnswer,
    getAnswerXp,
    resetRun,
  } = useScriptStepAttempt({
    activeStep,
    stepIndex,
    showBriefing,
    isFinished: summaryMeta !== null,
    silentMode,
    autoPlayAudio,
  });

  const resetRunRefs = useCallback(() => {
    completedSpeakStepRef.current = new Set();
    finishingRef.current = false;
    resetRun();
  }, [resetRun]);

  useEffect(resetRunRefs, [paramsKey, resetRunRefs]);

  /** The speaking totals include the step that ends here, which the state does not hold yet. */
  const finishLesson = async (
    finalCorrect: number,
    finalSpeakBonusXp = speakBonusXp,
    finalSpokenCount = spokenCountThisRun
  ) => {
    if (!deck || finishingRef.current) return;
    finishingRef.current = true;
    lastFinishRef.current = [finalCorrect, finalSpeakBonusXp, finalSpokenCount];
    setIsSaving(true);
    try {
      const summary = await completeScriptLessonSession({
        deck,
        finalCorrect,
        finalSpeakBonusXp,
        finalSpokenCount,
        isSpeakingCatchUpMode,
        isRemediationMode,
        isWeakMode,
        examKey,
        allScriptItemIds,
        pendingSpeakPersist: pendingSpeakPersistRef.current,
      });
      setSummaryMeta({ ...summary, earnedXp: summary.earnedXp + getAnswerXp() });
      // Without a stored result there is nothing to celebrate or count.
      if (summary.isSaved) endSession(summary.isEarned);
    } finally {
      finishingRef.current = false;
      setIsSaving(false);
    }
  };

  const retrySave = () => {
    if (lastFinishRef.current) void finishLesson(...lastFinishRef.current);
  };

  const handleStartFromBriefing = () => {
    triggerSelectionHaptic();
    const freshDeck = buildDeckForParams(silentMode);
    if (freshDeck) {
      setDeck(freshDeck);
      setQueue([...freshDeck.steps]);
    }
    resetRunRefs();
    stepProgress.resetProgress();
    resetSteps();
    setShowBriefing(false);
  };

  const handleSelectJoiningIndex = (idx: number) => {
    setJoiningIndex(idx);
    setVisitedJoiningIndices((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
  };

  const handleStepBack = () => {
    if (activeStep?.kind !== "intro" || stepBackAction.kind === "none") return;
    triggerSelectionHaptic();
    if (stepBackAction.kind === "prev_form") {
      handleSelectJoiningIndex(stepBackAction.nextJoiningIndex);
      return;
    }
    setStepIndex((prev) => Math.max(0, prev - 1));
    stepProgress.clearAdvanceGuard();
    setSelectedId(null);
    setJoiningIndex(stepBackAction.nextJoiningIndex);
    setVisitedJoiningIndices(stepBackAction.visitedIndices);
  };

  const handleAdvance = () => {
    if (activeStep?.kind === "intro" && joiningCta.nextUnvisitedIndex >= 0) {
      triggerSelectionHaptic();
      handleSelectJoiningIndex(joiningCta.nextUnvisitedIndex);
      return;
    }
    const stepAdvanceKey = `${stepIndex}_${activeStep?.kind ?? ""}`;
    if (!stepProgress.canAdvanceFromStep(stepAdvanceKey)) return;
    const isLastStep = stepIndex + 1 >= queue.length;
    if (activeStep?.kind === "intro") {
      const isFirstVisit = stepProgress.markStepResolved(`intro_${stepIndex}`);
      if (isFirstVisit && !isLastStep) completeStep();
    }
    if (isLastStep) {
      void finishLesson(firstPassCorrect);
      return;
    }
    triggerSelectionHaptic();
    setStepIndex((prev) => prev + 1);
    setSelectedId(null);
    setJoiningIndex(0);
    setVisitedJoiningIndices([0]);
  };

  const handleReplayQuestionAudio = (playbackRate: AudioPlaybackRate) => {
    if (activeStep?.kind !== "quiz") return;
    const { id: questionId, audioUrl, audioAltUrl } = activeStep.question;
    markManualPlay();
    suraytAudio.playPronunciation(questionId, audioUrl, playbackRate, audioAltUrl);
  };

  const handleSelectOption = (optionId: string) => {
    if (!activeStep || activeStep.kind !== "quiz" || selectedId !== null) return;
    setSelectedId(optionId);
    const q = activeStep.question;
    const isRight = optionId === q.correctOptionId;
    recordQuizAttempt(activeStep, isRight, Boolean(activeStep.isRetry));

    if (isRight) {
      if (!activeStep.isRetry) {
        setFirstPassCorrect((prev) => prev + 1);
      }
      stepProgress.markStepResolved(`quiz_${q.id}`);
    } else {
      if (!activeStep.isRetry) {
        setQueue((prev) => [
          ...prev,
          { kind: "quiz", question: activeStep.question, isRetry: true },
        ]);
      } else {
        stepProgress.markStepResolved(`quiz_${q.id}`);
      }
    }
  };

  const handleCompleteSpeakStep = (result: SpeakStepResult) => {
    if (completedSpeakStepRef.current.has(stepIndex)) {
      return;
    }
    completedSpeakStepRef.current.add(stepIndex);
    const isLastStep = stepIndex + 1 >= queue.length;
    if (!isLastStep && result.outcome !== "deferred") completeStep();

    const { xpDelta, spokenDelta } = recordScriptSpeakOutcome(result);

    const nextBonus = speakBonusXp + xpDelta;
    const nextSpoken = spokenCountThisRun + spokenDelta;
    setSpeakBonusXp(nextBonus);
    setSpokenCountThisRun(nextSpoken);
    if (xpDelta > 0) {
      // Persist immediately so mid-lesson exits never leave phantom XP toasts;
      // recordSpeakingPractice also emits the XP gain toast internally.
      pendingSpeakPersistRef.current = pendingSpeakPersistRef.current
        .then(() => recordSpeakingPractice(xpDelta))
        .catch((err) => {
          console.warn("Failed to record speaking practice XP:", err);
        });
    }

    stepProgress.markStepResolved(`speak_${stepIndex}`);
    if (isLastStep) {
      void finishLesson(firstPassCorrect, nextBonus, nextSpoken);
      return;
    }
    setStepIndex((prev) => prev + 1);
    setSelectedId(null);
  };

  const handleCompleteWriteStep = (outcome: WritingExerciseOutcome) => {
    if (!activeStep || activeStep.kind !== "write") return;
    const prompt = activeStep.prompt;
    const isLastStep = stepIndex + 1 >= queue.length;
    recordWriteAttempt(activeStep, outcome, {
      isRetry: Boolean(activeStep.isRetry),
      endsSession: isLastStep,
    });

    const nextCorrect =
      outcome.passed && !activeStep.isRetry ? firstPassCorrect + 1 : firstPassCorrect;
    if (outcome.passed && !activeStep.isRetry) {
      setFirstPassCorrect(nextCorrect);
    }
    setCompletedWriteCount((prev) => prev + 1);
    stepProgress.markStepResolved(`write_${prompt.id}`);

    if (isLastStep) {
      void finishLesson(nextCorrect);
      return;
    }
    triggerSelectionHaptic();
    setStepIndex((prev) => prev + 1);
    setSelectedId(null);
  };

  const handleSkipWritingSession = () => {
    setWritingMutedForSession(true);
    setQueue((prev) => convertWriteStepsForSkipMode(prev, stepIndex, letters, vowels));
  };

  const handleUnmuteWritingSession = () => {
    setWritingMutedForSession(false);
  };

  const handleMuteSpeakingSession = () => {
    setSessionSpeakingMuted(true);
  };

  const handleUnmuteSpeakingSession = () => {
    if (silentMode && !updateUserPreferences({ reviewSilentMode: false })) {
      return;
    }
    setSessionSpeakingMuted(false);
  };

  const handleRestart = () => {
    if (!deck) return;
    triggerSelectionHaptic();
    const refreshed = buildDeckForParams(silentMode);
    resetRunRefs();
    stepProgress.resetProgress();
    setDeck(refreshed);
    setQueue(refreshed ? [...refreshed.steps] : []);
    resetSteps();
    setSessionSpeakingMuted(false);
    setSummaryMeta(null);
    setShowBriefing(false);
  };

  const toggleSilent = () => {
    const nextSilent = !useAppStore.getState().reviewSilentMode;
    if (!updateUserPreferences({ reviewSilentMode: nextSilent })) return;
    triggerSelectionHaptic();
    if (!nextSilent) {
      setSessionSpeakingMuted(false);
    }
    if (nextSilent) {
      suraytAudio.stop();
      if (!showBriefing) {
        const replaceFromIndex = selectedId === null ? stepIndex : stepIndex + 1;
        setQueue((prev) => convertAudioStepsForSilentMode(prev, replaceFromIndex, letters));
      }
    }
  };

  const toggleAutoPlay = () => {
    triggerSelectionHaptic();
    updateUserPreferences({
      scriptAutoPlayAudio: !useAppStore.getState().scriptAutoPlayAudio,
    });
  };

  const selectSpeakingMode = (nextMode: ScriptSpeakingMode) => {
    triggerSelectionHaptic();
    updateUserPreferences({ scriptSpeakingMode: nextMode });
  };

  const hasSessionProgress =
    !showBriefing &&
    !summaryMeta &&
    Boolean(deck) &&
    (stepIndex > 0 || selectedId !== null || spokenCountThisRun > 0 || completedWriteCount > 0);

  const answeredSteps = queue.slice(0, selectedId === null ? stepIndex : stepIndex + 1);
  const sessionSoFar = {
    firstTryCorrect: firstPassCorrect,
    firstTryTotal: answeredSteps.filter(
      ({ kind, isRetry }) => !isRetry && (kind === "quiz" || kind === "write")
    ).length,
    spokenCount: spokenCountThisRun,
    hasRightAnswer,
    waitForAnswers: async () => void (await pendingSpeakPersistRef.current),
  };

  return {
    deck,
    isRemediationMode,
    isWeakMode,
    isSpeakingCatchUpMode,
    showBriefing,
    hasSessionProgress,
    sessionSoFar,
    queue,
    stepIndex,
    initialStepCount: deck?.steps.length ?? 0,
    resolvedStepCount: stepProgress.resolvedCount,
    activeStep,
    activeSilentCheck,
    nextScriptLesson,
    canGoBackIntro,
    selectedId,
    joiningIndex,
    visitedJoiningIndices,
    introCtaLabel: joiningCta.ctaLabel,
    introCtaIsJoiningStep: joiningCta.isJoiningStep,
    summaryMeta,
    spokenCountThisRun,
    silentMode,
    writingMutedForSession,
    autoPlayAudio,
    speakingMode,
    sessionSpeakingMuted,
    hasSpeakingSupport: Boolean(deck && deck.lesson.mode !== "joining_forms" && !skipsSpeaking),
    handleStartFromBriefing,
    handleSelectJoiningIndex,
    handleStepBack,
    handleAdvance,
    handleReplayQuestionAudio,
    handleSelectOption,
    handleCheckAnswered,
    handleCompleteSpeakStep,
    handleCompleteWriteStep,
    handleSkipWritingSession,
    handleUnmuteWritingSession,
    handleMuteSpeakingSession,
    handleUnmuteSpeakingSession,
    handleRestart,
    isSaving,
    retrySave,
    toggleSilent,
    toggleAutoPlay,
    selectSpeakingMode,
  };
}
