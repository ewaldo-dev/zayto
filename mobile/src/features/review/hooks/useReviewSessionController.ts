import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "react-native";
import * as Haptics from "expo-haptics";
import {
  alphabetRepository,
  analyticsRepository,
  studyContentRepository,
  wordRepository,
} from "../../../core/db/repositories";
import { convertWordWriteStepToFallback } from "../../../engine/lessonSession";
import { PhoneticTypingResult } from "../../../engine/suraytLinguistics";
import { suraytAudio } from "../../../engine/audio";
import { ReviewRating } from "../../../engine/srs";
import { recordExerciseAttempt, recordLessonCompletion } from "../../../engine/tracker";
import { useAppStore } from "../../../store/useAppStore";
import { WritingExerciseOutcome } from "../../writing/components/WritingExerciseStep";
import { QuizOptionItem } from "../../quiz/components/QuizOptionList";
import {
  clearActiveStudyContext,
  setActiveStudyContext,
} from "../../feedback/model/breadcrumbTracker";
import {
  buildMixedReviewBatch,
  getReviewStepItemId,
  isScriptReviewStep,
  ReviewSessionMode,
  ReviewStep,
} from "../model/reviewBatchBuilder";
import { resolvePlannedReviewCounts } from "../model/reviewDueModel";

export type { ReviewSessionMode } from "../model/reviewBatchBuilder";

const ROUND_COMPLETION_BONUS_XP = 15;

interface InitialReviewBatch {
  steps: ReviewStep[];
  wordCount: number;
  scriptCount: number;
}

function buildInitialBatch(
  mode: ReviewSessionMode,
  silentMode: boolean,
  writingMuted: boolean
): InitialReviewBatch {
  const pool = wordRepository.getDistractorPool(80);

  if (mode !== "due") {
    const cards =
      mode === "struggle"
        ? analyticsRepository.getStruggleReviewCards(10)
        : analyticsRepository.getLearnedPracticeQueue(10);
    const result = buildMixedReviewBatch({
      mode,
      silentMode,
      writingMuted,
      wordDue: cards.length,
      scriptDue: 0,
      wordCards: cards,
      scriptCards: [],
      wordPool: pool,
      allLetters: [],
      allVowels: [],
      planned: { wordCount: cards.length, scriptCount: 0, totalCount: cards.length },
    });
    return { steps: result.steps, wordCount: result.wordCount, scriptCount: result.scriptCount };
  }

  const includeScript = !studyContentRepository.isScriptPhaseSkipped();
  const wordDue = analyticsRepository.getVocabularyBreakdown().dueNowCount;
  const scriptDue = includeScript
    ? analyticsRepository.getDueScriptReviewCount(Date.now(), true)
    : 0;
  const planned = resolvePlannedReviewCounts(wordDue, scriptDue);
  const wordCards = analyticsRepository.getDueReviewQueue(planned.wordCount);
  const scriptCards =
    includeScript && planned.scriptCount > 0
      ? analyticsRepository.getDueScriptReviewQueue(planned.scriptCount, Date.now(), true)
      : [];
  const result = buildMixedReviewBatch({
    mode,
    silentMode,
    writingMuted,
    wordDue,
    scriptDue,
    wordCards,
    scriptCards,
    wordPool: pool,
    allLetters: scriptCards.length ? alphabetRepository.getAllLetters("syriac") : [],
    allVowels: scriptCards.length ? alphabetRepository.getAllVowels() : [],
    planned,
  });
  return { steps: result.steps, wordCount: result.wordCount, scriptCount: result.scriptCount };
}

export function useReviewSessionController(mode: ReviewSessionMode, silentMode: boolean) {
  const writingMutedForSession = useAppStore((s) => s.writingMutedForSession);
  const setWritingMutedForSession = useAppStore((s) => s.setWritingMutedForSession);

  const [batchMeta, setBatchMeta] = useState<{
    steps: ReviewStep[];
    initialCardCount: number;
    initialWordCount: number;
    initialScriptCount: number;
  }>(() => {
    const initial = buildInitialBatch(mode, silentMode, writingMutedForSession);
    return {
      steps: initial.steps,
      initialCardCount: initial.steps.length,
      initialWordCount: initial.wordCount,
      initialScriptCount: initial.scriptCount,
    };
  });
  const { steps, initialCardCount, initialWordCount, initialScriptCount } = batchMeta;
  const setSteps = useCallback((updater: (prev: ReviewStep[]) => ReviewStep[]) => {
    setBatchMeta((prev) => ({ ...prev, steps: updater(prev.steps) }));
  }, []);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [isLastCorrect, setIsLastCorrect] = useState<boolean | null>(null);
  const [feedbackNote, setFeedbackNote] = useState<string | null>(null);
  const [lastEarnedXp, setLastEarnedXp] = useState(0);
  const [latinHintRevealed, setLatinHintRevealed] = useState(false);

  const [isCompleted, setIsCompleted] = useState(false);
  const [firstTryTotal, setFirstTryTotal] = useState(0);
  const [firstTryCorrect, setFirstTryCorrect] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);
  const [remainingWordDueCount, setRemainingWordDueCount] = useState(0);
  const [remainingScriptDueCount, setRemainingScriptDueCount] = useState(0);

  const stepStartRef = useRef<number>(0);
  const retriedItemIdsRef = useRef<Set<string>>(new Set());
  const isFinishingRef = useRef(false);

  const currentStep = steps[currentIdx] ?? null;
  const currentWordStep = currentStep && !isScriptReviewStep(currentStep) ? currentStep : null;

  useEffect(() => {
    if (isCompleted || !currentWordStep) {
      clearActiveStudyContext();
      return;
    }
    setActiveStudyContext({
      wordId: currentWordStep.word.id,
      stepType: currentWordStep.type,
    });
    return () => {
      clearActiveStudyContext();
    };
  }, [isCompleted, currentWordStep]);

  useEffect(() => {
    return () => {
      suraytAudio.stop();
    };
  }, []);

  useEffect(() => {
    if (!currentStep || isCompleted) return;
    stepStartRef.current = Date.now();
    if (!silentMode && currentWordStep) {
      if (currentWordStep.type === "audio_only" || currentWordStep.type === "surayt_to_nl") {
        suraytAudio.playPronunciation(currentWordStep.word.id, currentWordStep.word.audioUrl, 1.0);
      }
    }
  }, [currentStep, currentWordStep, isCompleted, silentMode]);

  const startNewRound = useCallback(() => {
    const next = buildInitialBatch(mode, silentMode, writingMutedForSession);
    retriedItemIdsRef.current = new Set();
    isFinishingRef.current = false;
    setBatchMeta({
      steps: next.steps,
      initialCardCount: next.steps.length,
      initialWordCount: next.wordCount,
      initialScriptCount: next.scriptCount,
    });
    setCurrentIdx(0);
    setSelectedOptionId(null);
    setIsAnswered(false);
    setIsLastCorrect(null);
    setFeedbackNote(null);
    setLastEarnedXp(0);
    setLatinHintRevealed(false);
    setIsCompleted(false);
    setFirstTryTotal(0);
    setFirstTryCorrect(0);
    setSessionXp(0);
    setRemainingWordDueCount(0);
    setRemainingScriptDueCount(0);
    stepStartRef.current = Date.now();
  }, [mode, silentMode, writingMutedForSession]);

  const finalizeAnswer = async (
    isCorrect: boolean,
    customNote?: string | null,
    explicitRating?: ReviewRating
  ) => {
    if (!currentStep || isAnswered) return;
    const responseTimeMs = Math.max(300, Date.now() - stepStartRef.current);
    const isRetry = Boolean(currentStep.isRetry);

    setIsAnswered(true);
    setIsLastCorrect(isCorrect);
    setFeedbackNote(customNote ?? null);

    if (!isRetry) {
      setFirstTryTotal((n) => n + 1);
      if (isCorrect) {
        setFirstTryCorrect((n) => n + 1);
      }
    }

    if (isCorrect) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      // Queue max 1 in-session retry at the end of the round
      const itemId = getReviewStepItemId(currentStep);
      if (!isRetry && !retriedItemIdsRef.current.has(itemId)) {
        retriedItemIdsRef.current.add(itemId);
        setSteps((prev) => [
          ...prev,
          {
            ...currentStep,
            stepKey: `${currentStep.stepKey}_retry`,
            isRetry: true,
          } as ReviewStep,
        ]);
      }
    }

    if (!silentMode) {
      if (isScriptReviewStep(currentStep)) {
        if (currentStep.audioUrl || currentStep.audioAltUrl) {
          suraytAudio.playPronunciation(
            currentStep.itemId,
            currentStep.audioUrl,
            1.0,
            currentStep.audioAltUrl
          );
        }
      } else {
        suraytAudio.playPronunciation(currentStep.word.id, currentStep.word.audioUrl, 1.0);
      }
    }

    try {
      const res = isScriptReviewStep(currentStep)
        ? await recordExerciseAttempt({
            itemId: currentStep.itemId,
            itemType: currentStep.itemType,
            skillPillar: currentStep.skillPillar,
            isCorrect,
            responseTimeMs,
            explicitRating,
            isRetry,
            immediateLevelUpModal: false,
          })
        : await recordExerciseAttempt({
            itemId: currentStep.word.id,
            skillPillar: currentStep.skillPillar,
            isCorrect,
            responseTimeMs,
            explicitRating,
            isRetry,
            immediateLevelUpModal: false,
          });
      setLastEarnedXp(res.xpEarned);
      setSessionXp((xp) => xp + res.xpEarned);
    } catch {
      setLastEarnedXp(0);
    }
  };

  const handleSelectOption = async (opt: QuizOptionItem) => {
    if (isAnswered) return;
    setSelectedOptionId(opt.id);
    await finalizeAnswer(opt.isCorrect);
  };

  const handleTypingSubmit = async (res: PhoneticTypingResult) => {
    if (isAnswered) return;
    const note =
      res.verdict === "almost" ? `Bijna exact! Officiële spelling: ${res.expectedDisplay}` : null;
    await finalizeAnswer(res.isCorrect, note);
  };

  const handleTileSubmit = async (ok: boolean) => {
    if (isAnswered) return;
    await finalizeAnswer(ok);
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
      prev.map((step, idx) => {
        if (idx < currentIdx || isScriptReviewStep(step) || step.type !== "word_write") {
          return step;
        }
        return convertWordWriteStepToFallback(step);
      })
    );
  };

  const handleUnmuteWritingSession = () => {
    Haptics.selectionAsync();
    setWritingMutedForSession(false);
  };

  const handleNext = async () => {
    Haptics.selectionAsync();
    if (currentIdx + 1 < steps.length) {
      setCurrentIdx((n) => n + 1);
      setSelectedOptionId(null);
      setIsAnswered(false);
      setIsLastCorrect(null);
      setFeedbackNote(null);
      setLastEarnedXp(0);
      setLatinHintRevealed(false);
      return;
    }

    if (isFinishingRef.current) return;
    isFinishingRef.current = true;

    // Complete round cleanly with bonus XP and summary view (never infinite loop)
    try {
      await recordLessonCompletion(ROUND_COMPLETION_BONUS_XP);
      setSessionXp((xp) => xp + ROUND_COMPLETION_BONUS_XP);
      useAppStore.getState().triggerPendingLevelUp();
    } catch {
      // Ignore transient XP bonus errors
    }
    const includeScript = !studyContentRepository.isScriptPhaseSkipped();
    setRemainingWordDueCount(analyticsRepository.getVocabularyBreakdown().dueNowCount);
    setRemainingScriptDueCount(
      includeScript ? analyticsRepository.getDueScriptReviewCount(Date.now(), true) : 0
    );
    setIsCompleted(true);
  };

  const confirmExit = (onExit: () => void) => {
    if (isCompleted || firstTryTotal === 0) {
      onExit();
      return;
    }
    const exitItemLabel =
      initialWordCount > 0 && initialScriptCount > 0
        ? "woorden en tekens"
        : initialScriptCount > 0
          ? "tekens"
          : "woorden";
    Alert.alert("Oefening stoppen?", `Je beantwoorde ${exitItemLabel} blijven bewaard.`, [
      { text: "Doorgaan", style: "cancel" },
      { text: "Stoppen", style: "destructive", onPress: onExit },
    ]);
  };

  const accuracy = firstTryTotal > 0 ? Math.round((firstTryCorrect / firstTryTotal) * 100) : 100;

  return {
    steps,
    initialCardCount,
    initialWordCount,
    initialScriptCount,
    currentIdx,
    currentStep,
    selectedOptionId,
    isAnswered,
    isLastCorrect,
    feedbackNote,
    lastEarnedXp,
    latinHintRevealed,
    setLatinHintRevealed,
    writingMutedForSession,
    isCompleted,
    accuracy,
    sessionXp,
    remainingWordDueCount,
    remainingScriptDueCount,
    handleSelectOption,
    handleTypingSubmit,
    handleTileSubmit,
    handleWritingComplete,
    handleSkipWritingSession,
    handleUnmuteWritingSession,
    handleNext,
    startNewRound,
    confirmExit,
  };
}
