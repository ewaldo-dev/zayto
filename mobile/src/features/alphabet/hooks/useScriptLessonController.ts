import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  alphabetRepository,
  analyticsRepository,
  examRepository,
  scriptSpeakingRepository,
  ScriptSpeakingMode,
  studyContentRepository,
  wordRepository,
} from "../../../core/db/repositories";
import {
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "../../../core/utils/hapticsUtils";
import { updateUserPreferences } from "../../../core/preferences/userPreferencesActions";
import { SkillPillar, SrsItemType } from "../../../db/schema";
import { suraytAudio } from "../../../engine/audio";
import {
  recordExerciseAttempt,
  recordLessonCompletion,
  recordSpeakingPractice,
} from "../../../engine/tracker";
import { useAppStore } from "../../../store/useAppStore";
import { WritingExerciseOutcome } from "../../writing/components/WritingExerciseStep";
import { SpeakStepResult } from "../components/ScriptSpeakStage";
import {
  buildScriptLessonDeck,
  buildScriptRemediationDeck,
  buildScriptSpeakingCatchUpDeck,
  buildSingleItemWeakDeck,
  convertAudioStepsForSilentMode,
  convertWriteStepsForSkipMode,
  getNextScriptLesson,
  resolveScriptPhaseSummary,
  SCRIPT_LESSONS,
  SCRIPT_PASS_THRESHOLD_PCT,
  ScriptLessonStep,
} from "../engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../engine/scriptExamEngine";
import { ALL_SPEAK_ANCHOR_WORD_IDS } from "../engine/scriptPronunciationMeta";
import { buildSilentSoundCheck } from "../engine/scriptSpeakingSelector";
import {
  ALL_ENRICHMENT_WORD_IDS,
  enrichLettersWithDictionaryWords,
} from "../model/alphabetHubModel";
import { resolveJoiningIntroCta, resolveJoiningStepBack } from "../model/letterJoiningModel";

export type QueuedScriptStep = ScriptLessonStep & { isRetry?: boolean };

export interface ScriptLessonSummaryMeta {
  accuracyPct: number;
  passed: boolean;
  earnedXp: number;
  scriptProgress?: {
    completedLessons: number;
    totalLessons: number;
  };
  spokenCoverage?: {
    spoken: number;
    total: number;
  };
}

interface UseScriptLessonControllerParams {
  id?: string;
  mode?: string;
  examKey?: string;
  itemId?: string;
  skipBriefing?: boolean;
}

function nowMs(): number {
  return Date.now();
}

export function useScriptLessonController({
  id,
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
  const speakingMode = useAppStore((s) => s.scriptSpeakingMode);

  const anchorWords = useMemo(() => wordRepository.getByIds([...ALL_SPEAK_ANCHOR_WORD_IDS]), []);

  const letters = useMemo(() => {
    const raw = alphabetRepository.getAllLetters("syriac");
    const dictWords = wordRepository.getByIds(ALL_ENRICHMENT_WORD_IDS);
    return enrichLettersWithDictionaryWords(raw, dictWords);
  }, []);
  const vowels = useMemo(() => alphabetRepository.getAllVowels(), []);
  const allScriptItemIds = useMemo(() => {
    const suraytVowelIds = vowels
      .filter((v) => v.system === "surayt" && Boolean(v.symbolSerto && v.latinValue))
      .map((v) => v.id);
    return [...letters.map((l) => l.id), ...suraytVowelIds];
  }, [letters, vowels]);

  const buildDeckForParams = useCallback(
    (overrideSilentMode: boolean, overrideWritingMuted?: boolean) => {
      const writingMuted =
        overrideWritingMuted === undefined ? writingMutedForSession : overrideWritingMuted;
      const speakingStates = scriptSpeakingRepository.getAllStates();
      if (isSpeakingCatchUpMode) {
        return buildScriptSpeakingCatchUpDeck(letters, vowels, speakingStates, anchorWords);
      }
      if (isRemediationMode || isWeakMode) {
        const targetExamKey = examKey || SCRIPT_PHASE_EXAM_KEY;
        const targetIds = isRemediationMode
          ? (examRepository.getResult(targetExamKey)?.remediationWordIds ?? [])
          : itemId
            ? [itemId]
            : analyticsRepository.getScriptMasteryBreakdown().weakItems.map((i) => i.id);

        if (isWeakMode && targetIds.length === 1) {
          const singleDeck = buildSingleItemWeakDeck(targetIds[0], letters, vowels, {
            silentMode: overrideSilentMode,
            writingMuted,
          });
          if (singleDeck) return singleDeck;
        }

        const questions = buildScriptRemediationDeck(targetIds, letters, vowels, {
          silentMode: overrideSilentMode,
          count: 5,
        });
        return {
          lesson: {
            ...SCRIPT_LESSONS[0],
            titleNl: isRemediationMode ? "Fouten oefenen: Het schrift" : "Zwakke tekens oefenen",
          },
          steps: questions.map((question): ScriptLessonStep => ({ kind: "quiz", question })),
          introCards: [],
          questions,
          speakPrompts: [],
          writePrompts: [],
          totalQuizQuestions: questions.length,
        };
      }
      return id
        ? buildScriptLessonDeck(id, letters, vowels, {
            silentMode: overrideSilentMode,
            speakingMode,
            speakingStates,
            writingMuted,
            anchorWords,
          })
        : null;
    },
    [
      id,
      isSpeakingCatchUpMode,
      isRemediationMode,
      isWeakMode,
      examKey,
      itemId,
      letters,
      vowels,
      anchorWords,
      speakingMode,
      writingMutedForSession,
    ]
  );

  const paramsKey = `${id ?? ""}|${mode ?? ""}|${examKey ?? ""}|${itemId ?? ""}|${skipBriefing ? "1" : "0"}`;
  const [trackedParamsKey, setTrackedParamsKey] = useState(paramsKey);
  const [deck, setDeck] = useState(() => buildDeckForParams(silentMode));
  const [showBriefing, setShowBriefing] = useState(() => !isTargetedMode && !skipBriefing);
  const [queue, setQueue] = useState<QueuedScriptStep[]>(() => (deck ? [...deck.steps] : []));

  useEffect(() => {
    return () => {
      suraytAudio.stop();
    };
  }, []);
  const [stepIndex, setStepIndex] = useState(0);
  const [resolvedStepCount, setResolvedStepCount] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [joiningIndex, setJoiningIndex] = useState(0);
  const [visitedJoiningIndices, setVisitedJoiningIndices] = useState<number[]>([0]);
  const [firstPassCorrect, setFirstPassCorrect] = useState(0);
  const [speakBonusXp, setSpeakBonusXp] = useState(0);
  const [spokenCountThisRun, setSpokenCountThisRun] = useState(0);
  const [completedWriteCount, setCompletedWriteCount] = useState(0);
  const [sessionSpeakingMuted, setSessionSpeakingMuted] = useState(false);
  const [summaryMeta, setSummaryMeta] = useState<ScriptLessonSummaryMeta | null>(null);
  const stepStartRef = useRef<number>(0);
  const completedSpeakStepRef = useRef<Set<number>>(new Set());
  const pendingSpeakPersistRef = useRef<Promise<unknown>>(Promise.resolve());
  const finishingRef = useRef<boolean>(false);

  if (paramsKey !== trackedParamsKey) {
    const freshDeck = buildDeckForParams(silentMode, false);
    setTrackedParamsKey(paramsKey);
    setWritingMutedForSession(false);
    setDeck(freshDeck);
    setQueue(freshDeck ? [...freshDeck.steps] : []);
    setShowBriefing(!isTargetedMode && !skipBriefing);
    setStepIndex(0);
    setResolvedStepCount(0);
    setSelectedId(null);
    setJoiningIndex(0);
    setVisitedJoiningIndices([0]);
    setFirstPassCorrect(0);
    setSpeakBonusXp(0);
    setSpokenCountThisRun(0);
    setCompletedWriteCount(0);
    setSessionSpeakingMuted(false);
    setSummaryMeta(null);
  }

  useEffect(() => {
    completedSpeakStepRef.current = new Set();
    finishingRef.current = false;
  }, [paramsKey]);

  const activeStep = queue[stepIndex] ?? null;
  const prevStep = stepIndex > 0 ? (queue[stepIndex - 1] ?? null) : null;
  const nextStep = queue[stepIndex + 1] ?? null;
  const nextScriptLesson = !isTargetedMode && deck ? getNextScriptLesson(deck.lesson.id) : null;
  const isJoiningIntro = Boolean(activeStep?.kind === "intro" && activeStep.card.forms);
  const prevStepFormCount =
    prevStep?.kind === "intro" && prevStep.card.forms
      ? prevStep.card.joiningType === "right_only"
        ? 2
        : 4
      : 0;
  const stepBackAction = resolveJoiningStepBack({
    isJoiningIntro,
    joiningIndex,
    hasPrevIntroStep: prevStep?.kind === "intro",
    prevStepFormCount,
  });
  const canGoBackIntro = activeStep?.kind === "intro" && stepBackAction.kind !== "none";
  const joiningCta = resolveJoiningIntroCta({
    hasForms: isJoiningIntro,
    joiningType: activeStep?.kind === "intro" ? activeStep.card.joiningType : undefined,
    visitedIndices: visitedJoiningIndices,
    nextStepIsQuiz: nextStep?.kind === "quiz",
  });
  const introCtaLabel = joiningCta.ctaLabel;
  const introCtaIsJoiningStep = joiningCta.isJoiningStep;

  const activeSilentCheck = useMemo(() => {
    if (activeStep?.kind !== "speak") return undefined;
    return buildSilentSoundCheck(activeStep.prompt, letters, vowels);
  }, [activeStep, letters, vowels]);

  useEffect(() => {
    stepStartRef.current = nowMs();
  }, [stepIndex, showBriefing]);

  useEffect(() => {
    if (showBriefing || !activeStep || summaryMeta || silentMode) return;
    if (activeStep.kind === "intro") {
      if (autoPlayAudio && (activeStep.card.audioUrl || activeStep.card.audioAltUrl)) {
        suraytAudio.playPronunciation(
          activeStep.card.id,
          activeStep.card.audioUrl,
          1.0,
          activeStep.card.audioAltUrl
        );
      }
      return;
    }
    if (activeStep.kind === "speak" || activeStep.kind === "write") return;
    if (
      activeStep.question.type === "audio_to_serto" &&
      (activeStep.question.audioUrl || activeStep.question.audioAltUrl)
    ) {
      suraytAudio.playPronunciation(
        activeStep.question.id,
        activeStep.question.audioUrl,
        1.0,
        activeStep.question.audioAltUrl
      );
    }
  }, [activeStep, summaryMeta, silentMode, autoPlayAudio, showBriefing]);

  const finishLesson = async (finalCorrect: number, finalSpeakBonusXp = speakBonusXp) => {
    if (!deck || finishingRef.current) return;
    finishingRef.current = true;

    const persistAfterPendingSpeak = async (remainingXp: number, label: string) => {
      try {
        await pendingSpeakPersistRef.current;
        await recordLessonCompletion(remainingXp);
      } catch (err) {
        console.warn(label, err);
      }
    };

    try {
      if (isSpeakingCatchUpMode) {
        const speakingSummary = scriptSpeakingRepository.getSpeakingSummary(allScriptItemIds);
        const earnedXp = finalSpeakBonusXp > 0 ? Math.max(5, finalSpeakBonusXp) : 0;
        const remainingXp = Math.max(0, earnedXp - finalSpeakBonusXp);
        if (earnedXp > 0) {
          await persistAfterPendingSpeak(remainingXp, "Failed to record speaking catch-up XP:");
        }
        setSummaryMeta({
          accuracyPct: 100,
          passed: true,
          earnedXp,
          spokenCoverage: {
            spoken: speakingSummary.spokenCount,
            total: speakingSummary.totalCount,
          },
        });
        useAppStore.getState().triggerPendingLevelUp();
        return;
      }

      const totalBase = Math.max(1, deck.totalQuizQuestions);
      const accuracyPct = Math.round((finalCorrect / totalBase) * 100);
      const earnedXp = Math.max(
        10,
        finalCorrect * 3 + (accuracyPct >= SCRIPT_PASS_THRESHOLD_PCT ? 10 : 0) + finalSpeakBonusXp
      );
      const remainingLessonXp = Math.max(0, earnedXp - finalSpeakBonusXp);
      let passed = true;
      let scriptProgress: ScriptLessonSummaryMeta["scriptProgress"];
      try {
        if (isRemediationMode) {
          examRepository.clearRemediation(examKey || SCRIPT_PHASE_EXAM_KEY);
        } else if (!isWeakMode) {
          const res = studyContentRepository.recordScriptLessonCompletion(
            deck.lesson.id,
            accuracyPct,
            SCRIPT_PASS_THRESHOLD_PCT
          );
          passed = res.passed;
          const progressMap = studyContentRepository.getScriptLessonProgress();
          const phaseSummary = resolveScriptPhaseSummary(progressMap, false);
          scriptProgress = {
            completedLessons: phaseSummary.completedCount,
            totalLessons: phaseSummary.totalCount,
          };
        }
      } catch (err) {
        console.warn("Failed to record script lesson completion state:", err);
      }
      await persistAfterPendingSpeak(remainingLessonXp, "Failed to record script lesson XP:");
      setSummaryMeta({
        accuracyPct,
        passed,
        earnedXp,
        scriptProgress,
      });
      useAppStore.getState().triggerPendingLevelUp();
    } finally {
      finishingRef.current = false;
    }
  };

  const handleStartFromBriefing = () => {
    triggerSelectionHaptic();
    const freshDeck = buildDeckForParams(silentMode);
    if (freshDeck) {
      setDeck(freshDeck);
      setQueue([...freshDeck.steps]);
    }
    completedSpeakStepRef.current = new Set();
    finishingRef.current = false;
    setStepIndex(0);
    setResolvedStepCount(0);
    setSelectedId(null);
    setJoiningIndex(0);
    setVisitedJoiningIndices([0]);
    setFirstPassCorrect(0);
    setSpeakBonusXp(0);
    setSpokenCountThisRun(0);
    setCompletedWriteCount(0);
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
    if (activeStep?.kind === "intro") {
      setResolvedStepCount((prev) => prev + 1);
    }
    if (stepIndex + 1 >= queue.length) {
      void finishLesson(firstPassCorrect);
      return;
    }
    triggerSelectionHaptic();
    setStepIndex((prev) => prev + 1);
    setSelectedId(null);
    setJoiningIndex(0);
    setVisitedJoiningIndices([0]);
  };

  const handleSelectOption = (optionId: string) => {
    if (!activeStep || activeStep.kind !== "quiz" || selectedId !== null) return;
    setSelectedId(optionId);
    const q = activeStep.question;
    const isRight = optionId === q.correctOptionId;
    const responseTimeMs =
      stepStartRef.current > 0 ? Math.max(400, nowMs() - stepStartRef.current) : 400;

    if (q.correctOptionId && !q.correctOptionId.startsWith("syl_")) {
      const itemType: SrsItemType = q.type === "vowel_to_sound" ? "vowel" : "letter";
      const skillPillar: SkillPillar =
        q.type === "audio_to_serto"
          ? "listening"
          : q.type === "joining_to_letter"
            ? "grammar_roots"
            : "serto_reading";
      recordExerciseAttempt({
        itemId: q.correctOptionId,
        itemType,
        skillPillar,
        isCorrect: isRight,
        responseTimeMs,
        isRetry: Boolean(activeStep.isRetry),
      }).catch(() => {});
    }

    if (isRight) {
      if (!activeStep.isRetry) {
        setFirstPassCorrect((prev) => prev + 1);
      }
      setResolvedStepCount((prev) => prev + 1);
      triggerNotificationHaptic("success");
    } else {
      triggerNotificationHaptic("error");
      if (!activeStep.isRetry) {
        setQueue((prev) => [
          ...prev,
          { kind: "quiz", question: activeStep.question, isRetry: true },
        ]);
      } else {
        setResolvedStepCount((prev) => prev + 1);
      }
    }
  };

  const handleCompleteSpeakStep = (result: SpeakStepResult) => {
    if (completedSpeakStepRef.current.has(stepIndex)) {
      return;
    }
    completedSpeakStepRef.current.add(stepIndex);

    let xpDelta = 0;
    let spokenDelta = 0;

    try {
      if (result.outcome === "confident") {
        scriptSpeakingRepository.recordSpeakingOutcome(result.itemId, "confident");
        xpDelta = 5;
        spokenDelta = 1;
      } else if (result.outcome === "needs_practice") {
        scriptSpeakingRepository.recordSpeakingOutcome(result.itemId, "needs_practice");
        xpDelta = 3;
        spokenDelta = 1;
      } else {
        scriptSpeakingRepository.markDeferred(result.itemId);
      }
    } catch (err) {
      console.warn("Failed to record speaking state:", err);
    }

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

    setResolvedStepCount((prev) => prev + 1);
    if (stepIndex + 1 >= queue.length) {
      void finishLesson(firstPassCorrect, nextBonus);
      return;
    }
    setStepIndex((prev) => prev + 1);
    setSelectedId(null);
  };

  const handleCompleteWriteStep = (outcome: WritingExerciseOutcome) => {
    if (!activeStep || activeStep.kind !== "write") return;
    const responseTimeMs =
      stepStartRef.current > 0 ? Math.max(400, nowMs() - stepStartRef.current) : 400;

    const prompt = activeStep.prompt;
    recordExerciseAttempt({
      itemId: prompt.itemId,
      itemType: prompt.itemType,
      skillPillar: "serto_reading",
      isCorrect: outcome.passed,
      responseTimeMs,
      isRetry: Boolean(activeStep.isRetry),
    }).catch(() => {});

    const nextCorrect =
      outcome.passed && !activeStep.isRetry ? firstPassCorrect + 1 : firstPassCorrect;
    if (outcome.passed && !activeStep.isRetry) {
      setFirstPassCorrect(nextCorrect);
    }
    setCompletedWriteCount((prev) => prev + 1);
    setResolvedStepCount((prev) => prev + 1);

    if (stepIndex + 1 >= queue.length) {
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
    completedSpeakStepRef.current = new Set();
    finishingRef.current = false;
    setDeck(refreshed);
    setQueue(refreshed ? [...refreshed.steps] : []);
    setStepIndex(0);
    setResolvedStepCount(0);
    setSelectedId(null);
    setJoiningIndex(0);
    setVisitedJoiningIndices([0]);
    setFirstPassCorrect(0);
    setSpeakBonusXp(0);
    setSpokenCountThisRun(0);
    setCompletedWriteCount(0);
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

  return {
    deck,
    isRemediationMode,
    isWeakMode,
    isSpeakingCatchUpMode,
    showBriefing,
    hasSessionProgress,
    queue,
    stepIndex,
    initialStepCount: deck?.steps.length ?? 0,
    resolvedStepCount,
    activeStep,
    activeSilentCheck,
    nextScriptLesson,
    canGoBackIntro,
    selectedId,
    joiningIndex,
    visitedJoiningIndices,
    introCtaLabel,
    introCtaIsJoiningStep,
    summaryMeta,
    spokenCountThisRun,
    silentMode,
    writingMutedForSession,
    autoPlayAudio,
    speakingMode,
    sessionSpeakingMuted,
    hasSpeakingSupport: Boolean(deck && deck.lesson.mode !== "joining_forms"),
    handleStartFromBriefing,
    handleSelectJoiningIndex,
    handleStepBack,
    handleAdvance,
    handleSelectOption,
    handleCompleteSpeakStep,
    handleCompleteWriteStep,
    handleSkipWritingSession,
    handleUnmuteWritingSession,
    handleMuteSpeakingSession,
    handleUnmuteSpeakingSession,
    handleRestart,
    toggleSilent,
    toggleAutoPlay,
    selectSpeakingMode,
  };
}
