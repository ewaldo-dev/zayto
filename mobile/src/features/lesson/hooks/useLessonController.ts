import { useCallback, useEffect, useRef, useState } from "react";
import * as Haptics from "expo-haptics";
import {
  examRepository,
  lessonRepository,
  LessonRoundData,
  SpeakingMode,
  speakingProgressRepository,
  studyContentRepository,
  wordRepository,
} from "../../../core/db/repositories";
import { WordRow } from "../../../db/schema";
import { resolveLearningProgress } from "../../../engine/learningProgress";
import { resolveScriptPhaseSummary } from "../../alphabet/engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../../alphabet/engine/scriptExamEngine";
import {
  LessonCompletionResolution,
  LessonCompletionSnapshot,
  resolveLessonCompletionState,
  resolveLessonSessionMode,
} from "../model/lessonCompletionModel";
import {
  buildOptionsForWord,
  convertWordWriteStepToFallback,
  isDialogueLessonStep,
  LessonStep,
} from "../../../engine/lessonSession";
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
import {
  LessonQuizSession,
  RefreshQuizSession,
  RemediationQuizSession,
  SpeakingCatchUpQuizSession,
  WordWritingQuizSession,
} from "../../quiz/sessions/BaseQuizSession";
import { QuizOptionItem } from "../../quiz/components/QuizOptionList";
import { doesLessonMatchExamKey } from "../../exam/examAccessGuard";
import {
  clearActiveStudyContext,
  setActiveStudyContext,
} from "../../feedback/model/breadcrumbTracker";

function readLiveCompletionSnapshot(
  lessonId: string,
  fallbackTitleNl: string,
  batchSize = 4,
  nowMs = Date.now()
): LessonCompletionSnapshot | null {
  const allLessons = lessonRepository.getAllWithProgress();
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
  const roundNumber = Math.min(totalRounds, Math.floor(lesson.learnedWords / batchSize) + 1);

  return {
    lessonId: lesson.id,
    lessonTitleNl: lesson.titleNl || fallbackTitleNl,
    roundNumber,
    totalRounds,
    totalWords: lesson.totalWords,
    learnedWords: lesson.learnedWords,
    examPassed: lesson.examPassed || lesson.chapterState === "passed",
    needsRemediation: !lesson.examPassed && lesson.needsRemediation,
    isLocked: Boolean(lock?.isLocked),
    lockMessageNl: lock?.messageNl ?? null,
    activeExamSession,
  };
}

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

  const reviewSilentMode = useAppStore((s) => s.reviewSilentMode);
  const setReviewSilentMode = useAppStore((s) => s.setReviewSilentMode);
  const writingMutedForSession = useAppStore((s) => s.writingMutedForSession);
  const setWritingMutedForSession = useAppStore((s) => s.setWritingMutedForSession);

  const [roundData, setRoundData] = useState<LessonRoundData | null>(null);
  const [steps, setSteps] = useState<LessonStep[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [loading, setLoading] = useState(true);

  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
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
  const [isCompleted, setIsCompleted] = useState(false);
  const [completionResolution, setCompletionResolution] =
    useState<LessonCompletionResolution | null>(null);
  const [isEntryComplete, setIsEntryComplete] = useState(false);

  const stepStartRef = useRef<number>(0);
  const inFlightAnswerRef = useRef<Promise<void> | null>(null);
  const completingRef = useRef<boolean>(false);

  const loadRound = useCallback(async () => {
    setLoading(true);
    completingRef.current = false;
    inFlightAnswerRef.current = null;
    setCompletionResolution(null);
    setIsEntryComplete(false);

    if (isSpeakingCatchUpMode) {
      const catchUpIds = speakingProgressRepository.getCatchUpIds(["word"], 6);
      const targetWords = catchUpIds.length > 0 ? wordRepository.getByIds(catchUpIds) : [];
      const fallbackLesson = lessonRepository.getAllWithProgress()[0];
      const pool = fallbackLesson
        ? (lessonRepository.getRoundData(fallbackLesson.id, 12)?.distractorPool ?? targetWords)
        : targetWords;
      const session = new SpeakingCatchUpQuizSession(targetWords, pool);
      const synthLesson = fallbackLesson ?? {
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
      setRoundData({
        lesson: { ...synthLesson, titleNl: "Uitspraak bijwerken" },
        batchWords: targetWords,
        refresherWordIds: [],
        distractorPool: pool,
        dialogueSentences: [],
        fallbackDialogueSentences: [],
        sentenceSrsStates: {},
        roundNumber: 1,
        totalRounds: 1,
        totalLessonWords: targetWords.length,
        learnedLessonWords: 0,
        knownWordKeys: [],
        batchWordKeys: [],
      });
      setSteps(session.getSteps());
      setCurrentIdx(0);
      setSelectedOptionId(null);
      setIsAnswered(false);
      setIsLastCorrect(null);
      setFeedbackNote(null);
      setLastEarnedXp(0);
      setTotalQuizAttempts(0);
      setCorrectQuizAttempts(0);
      setSessionXp(0);
      setSpokenCountThisRun(0);
      setSessionSpeakingMuted(false);
      setIsCompleted(false);
      stepStartRef.current = Date.now();
      setLoading(false);
      return;
    }

    if (!id) {
      setLoading(false);
      return;
    }
    const data = lessonRepository.getRoundData(id, 4);

    // Entry guard in normal mode: never start an unrequested refresher loop when already at 100%.
    if (
      sessionMode === "normal" &&
      data &&
      data.totalLessonWords > 0 &&
      data.learnedLessonWords >= data.totalLessonWords
    ) {
      const liveSnapshot = readLiveCompletionSnapshot(id, data.lesson.titleNl, 4);
      const entryResolution = resolveLessonCompletionState({
        mode: "normal",
        snapshot: liveSnapshot,
        fallbackTitleNl: data.lesson.titleNl,
        isEntryShortcut: true,
      });
      if (entryResolution.primaryAction.kind !== "next_round") {
        setRoundData(data);
        setSteps([]);
        setCurrentIdx(0);
        setSelectedOptionId(null);
        setIsAnswered(false);
        setIsLastCorrect(null);
        setFeedbackNote(null);
        setLastEarnedXp(0);
        setTotalQuizAttempts(0);
        setCorrectQuizAttempts(0);
        setSessionXp(0);
        setSpokenCountThisRun(0);
        setSessionSpeakingMuted(false);
        setCompletionResolution(entryResolution);
        setIsEntryComplete(true);
        setIsCompleted(true);
        setLoading(false);
        return;
      }
    }

    if (isRemediationMode && examKey && data) {
      const examRes = examRepository.getResult(examKey);
      const missedWords = examRes?.remediationWordIds?.length
        ? wordRepository.getByIds(examRes.remediationWordIds)
        : [];
      const refreshData = lessonRepository.getRefreshWords(id, 8);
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
      const pool = refreshData.pool.length >= 6 ? refreshData.pool : data.distractorPool;
      const session = new RemediationQuizSession(targetSlice, pool);
      setRoundData({ ...data, batchWords: targetSlice, distractorPool: pool });
      setSteps(session.getSteps());
    } else if (isWriteTrainingMode && data) {
      const chapterWords = wordRepository.getForLesson(id);
      const session = new WordWritingQuizSession(chapterWords, 5);
      const writeSteps = session.getSteps();
      setRoundData({
        ...data,
        batchWords: writeSteps.map((s) => s.word),
      });
      setSteps(writeSteps);
    } else if (isRefreshMode && data) {
      const { writingMutedForSession: currentWritingMuted } = useAppStore.getState();
      const refreshData = lessonRepository.getRefreshWords(id, 8);
      const pool = refreshData.pool.length >= 6 ? refreshData.pool : data.distractorPool;
      const session = new RefreshQuizSession(refreshData.words, pool, currentWritingMuted);
      setRoundData({
        ...data,
        batchWords: refreshData.words,
        distractorPool: pool,
      });
      setSteps(session.getSteps());
    } else if (data && data.batchWords.length > 0) {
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
          fallbackDialogueSentences: data.fallbackDialogueSentences,
          sentenceSrsStates: data.sentenceSrsStates,
        },
        data.refresherWordIds
      );
      setRoundData(data);
      setSteps(session.getSteps());
    } else {
      setRoundData(data);
      setSteps([]);
      setLoading(false);
      return;
    }

    setCurrentIdx(0);
    setSelectedOptionId(null);
    setIsAnswered(false);
    setIsLastCorrect(null);
    setFeedbackNote(null);
    setLastEarnedXp(0);
    setTotalQuizAttempts(0);
    setCorrectQuizAttempts(0);
    setSessionXp(0);
    setSpokenCountThisRun(0);
    setSessionSpeakingMuted(false);
    setIsCompleted(false);
    stepStartRef.current = Date.now();
    setLoading(false);
  }, [
    id,
    sessionMode,
    isRefreshMode,
    isRemediationMode,
    isSpeakingCatchUpMode,
    isWriteTrainingMode,
    examKey,
  ]);

  useEffect(() => {
    loadRound();
  }, [loadRound]);

  useEffect(() => {
    return () => {
      suraytAudio.stop();
    };
  }, []);

  const currentStep = steps[currentIdx] ?? null;
  const currentStepKey = currentStep?.stepKey ?? null;
  const currentWordId =
    currentStep && !isDialogueLessonStep(currentStep) ? currentStep.word.id : undefined;
  const currentSentenceId = currentStep?.sentence?.id;
  const currentStepType = currentStep?.type;

  useEffect(() => {
    if (loading || isCompleted || !currentStepType) {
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
  }, [loading, isCompleted, id, currentWordId, currentSentenceId, currentStepType]);
  const [trackedStepKey, setTrackedStepKey] = useState<string | null>(currentStepKey);

  if (currentStepKey !== trackedStepKey) {
    setTrackedStepKey(currentStepKey);
    setLatinHintRevealed(false);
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
    if (isDialogueLessonStep(currentStep)) {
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
    customNote?: string | null,
    explicitRating?: ReviewRating
  ) => {
    if (!currentStep || !roundData) return;

    const responseTimeMs = Math.max(300, Date.now() - stepStartRef.current);
    setIsAnswered(true);
    setIsLastCorrect(isCorrect);
    setFeedbackNote(customNote ?? null);
    setTotalQuizAttempts((n) => n + 1);
    if (isCorrect) {
      setCorrectQuizAttempts((n) => n + 1);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }

    if (!useAppStore.getState().reviewSilentMode) {
      handlePlayAudio(1.0);
    }

    const persistPromise = (async () => {
      if (!isDialogueLessonStep(currentStep)) {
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
      } else {
        try {
          const xp = await recordDialogueAttempt(isCorrect, {
            sentenceId: currentStep.sentence.id,
            responseTimeMs,
          });
          setLastEarnedXp(xp);
          setSessionXp((prev) => prev + xp);
        } catch {
          setLastEarnedXp(0);
        }
      }
    })();

    inFlightAnswerRef.current = persistPromise;
    try {
      await persistPromise;
    } finally {
      if (inFlightAnswerRef.current === persistPromise) {
        inFlightAnswerRef.current = null;
      }
    }

    if (!isCorrect && !isDialogueLessonStep(currentStep)) {
      const isOptionStep = currentStep.options.length > 0;
      const optMode = currentStep.type === "nl_to_surayt" ? "surayt" : "nl";
      const retryStep: LessonStep = {
        ...currentStep,
        stepKey: `${currentStep.stepKey}_retry_${Date.now()}`,
        options: isOptionStep
          ? buildOptionsForWord(
              currentStep.word,
              roundData.distractorPool,
              optMode,
              currentStep.type === "audio_only"
            )
          : [],
        isRetry: true,
      };
      setSteps((prev) => [...prev, retryStep]);
    }
  };

  const handleSelectOption = async (option: QuizOptionItem) => {
    if (!currentStep || isAnswered) return;
    setSelectedOptionId(option.id);
    await finalizeAnswer(option.isCorrect);
  };

  const handleTileSubmit = async (isCorrect: boolean) => {
    if (isAnswered) return;
    await finalizeAnswer(isCorrect);
  };

  const handleTypingSubmit = async (res: PhoneticTypingResult) => {
    if (isAnswered) return;
    const note =
      res.verdict === "almost" ? `Bijna exact! Officiële spelling: ${res.expectedDisplay}` : null;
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
    } else {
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
          const allLessons = lessonRepository.getAllWithProgress();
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
    }
  };

  const handleSpeakingComplete = async (outcome: SpeakingCompletionOutcome = "confident") => {
    const wordId =
      currentStep && !isDialogueLessonStep(currentStep) ? currentStep.word.id : undefined;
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
    isRefreshMode,
    isRemediationMode,
    isSpeakingCatchUpMode,
    isWriteTrainingMode,
    roundData,
    steps,
    currentIdx,
    currentStep,
    loading,
    selectedOptionId,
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
    isEntryComplete,
    loadRound,
    handlePlayAudio,
    handleSelectOption,
    handleTileSubmit,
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
