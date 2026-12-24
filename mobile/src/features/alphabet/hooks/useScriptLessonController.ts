import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as Haptics from "expo-haptics";
import {
  alphabetRepository,
  analyticsRepository,
  examRepository,
  scriptSpeakingRepository,
  ScriptSpeakingMode,
  studyContentRepository,
  wordRepository,
} from "../../../core/db/repositories";
import { SkillPillar, SrsItemType } from "../../../db/schema";
import { suraytAudio } from "../../../engine/audio";
import { resolveScriptItemKind } from "../../../engine/scriptItemKind";
import { recordExerciseAttempt, recordLessonCompletion } from "../../../engine/tracker";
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
  const setSilentMode = useAppStore((s) => s.setReviewSilentMode);
  const writingMutedForSession = useAppStore((s) => s.writingMutedForSession);
  const setWritingMutedForSession = useAppStore((s) => s.setWritingMutedForSession);
  const autoPlayAudio = useAppStore((s) => s.scriptAutoPlayAudio);
  const setAutoPlayAudio = useAppStore((s) => s.setScriptAutoPlayAudio);
  const speakingMode = useAppStore((s) => s.scriptSpeakingMode);
  const setSpeakingMode = useAppStore((s) => s.setScriptSpeakingMode);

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
    (overrideSilentMode: boolean) => {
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
            writingMuted: useAppStore.getState().writingMutedForSession,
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
      const {
        scriptSpeakingMode: currentSpeakingMode,
        writingMutedForSession: currentWritingMuted,
      } = useAppStore.getState();
      return id
        ? buildScriptLessonDeck(id, letters, vowels, {
            silentMode: overrideSilentMode,
            speakingMode: currentSpeakingMode,
            speakingStates,
            writingMuted: currentWritingMuted,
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
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [joiningIndex, setJoiningIndex] = useState(0);
  const [visitedJoiningIndices, setVisitedJoiningIndices] = useState<number[]>([0]);
  const [firstPassCorrect, setFirstPassCorrect] = useState(0);
  const [speakBonusXp, setSpeakBonusXp] = useState(0);
  const [spokenCountThisRun, setSpokenCountThisRun] = useState(0);
  const [sessionSpeakingMuted, setSessionSpeakingMuted] = useState(false);
  const [summaryMeta, setSummaryMeta] = useState<ScriptLessonSummaryMeta | null>(null);
  const stepStartRef = useRef<number>(0);

  if (paramsKey !== trackedParamsKey) {
    const freshDeck = buildDeckForParams(silentMode);
    setTrackedParamsKey(paramsKey);
    setDeck(freshDeck);
    setQueue(freshDeck ? [...freshDeck.steps] : []);
    setShowBriefing(!isTargetedMode && !skipBriefing);
    setStepIndex(0);
    setSelectedId(null);
    setJoiningIndex(0);
    setVisitedJoiningIndices([0]);
    setFirstPassCorrect(0);
    setSpeakBonusXp(0);
    setSpokenCountThisRun(0);
    setSessionSpeakingMuted(false);
    setSummaryMeta(null);
  }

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

  const finishLesson = (finalCorrect: number, finalSpeakBonusXp = speakBonusXp) => {
    if (!deck) return;

    if (isSpeakingCatchUpMode) {
      const speakingSummary = scriptSpeakingRepository.getSpeakingSummary(allScriptItemIds);
      const earnedXp = finalSpeakBonusXp > 0 ? Math.max(5, finalSpeakBonusXp) : 0;
      setSummaryMeta({
        accuracyPct: 100,
        passed: true,
        earnedXp,
        spokenCoverage: {
          spoken: speakingSummary.spokenCount,
          total: speakingSummary.totalCount,
        },
      });
      if (earnedXp > 0) {
        recordLessonCompletion(earnedXp)
          .catch((err) => {
            console.warn("Failed to record speaking catch-up XP:", err);
          })
          .finally(() => {
            useAppStore.getState().triggerPendingLevelUp();
          });
      } else {
        useAppStore.getState().triggerPendingLevelUp();
      }
      return;
    }

    const totalBase = Math.max(1, deck.totalQuizQuestions);
    const accuracyPct = Math.round((finalCorrect / totalBase) * 100);
    const earnedXp = Math.max(
      10,
      finalCorrect * 3 + (accuracyPct >= SCRIPT_PASS_THRESHOLD_PCT ? 10 : 0) + finalSpeakBonusXp
    );
    let passed = true;
    let scriptProgress: ScriptLessonSummaryMeta["scriptProgress"];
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
    setSummaryMeta({
      accuracyPct,
      passed,
      earnedXp,
      scriptProgress,
    });
    recordLessonCompletion(earnedXp)
      .catch((err) => {
        console.warn("Failed to record script lesson XP:", err);
      })
      .finally(() => {
        useAppStore.getState().triggerPendingLevelUp();
      });
  };

  const handleStartFromBriefing = () => {
    Haptics.selectionAsync();
    const freshDeck = buildDeckForParams(silentMode);
    if (freshDeck) {
      setDeck(freshDeck);
      setQueue([...freshDeck.steps]);
    }
    setStepIndex(0);
    setSelectedId(null);
    setJoiningIndex(0);
    setVisitedJoiningIndices([0]);
    setFirstPassCorrect(0);
    setSpeakBonusXp(0);
    setSpokenCountThisRun(0);
    setShowBriefing(false);
  };

  const handleSelectJoiningIndex = (idx: number) => {
    setJoiningIndex(idx);
    setVisitedJoiningIndices((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
  };

  const handleStepBack = () => {
    if (activeStep?.kind !== "intro" || stepBackAction.kind === "none") return;
    Haptics.selectionAsync();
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
      Haptics.selectionAsync();
      handleSelectJoiningIndex(joiningCta.nextUnvisitedIndex);
      return;
    }
    if (stepIndex + 1 >= queue.length) {
      finishLesson(firstPassCorrect);
      return;
    }
    Haptics.selectionAsync();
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
        scriptItemKind: resolveScriptItemKind(q.correctOptionId, itemType, letters, vowels),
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
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      if (!activeStep.isRetry) {
        setQueue((prev) => [
          ...prev,
          { kind: "quiz", question: activeStep.question, isRetry: true },
        ]);
      }
    }
  };

  const handleCompleteSpeakStep = (result: SpeakStepResult) => {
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

    if (stepIndex + 1 >= queue.length) {
      finishLesson(firstPassCorrect, nextBonus);
      return;
    }
    Haptics.selectionAsync();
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
      scriptItemKind: resolveScriptItemKind(prompt.itemId, prompt.itemType, letters, vowels),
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

    if (stepIndex + 1 >= queue.length) {
      finishLesson(nextCorrect);
      return;
    }
    Haptics.selectionAsync();
    setStepIndex((prev) => prev + 1);
    setSelectedId(null);
  };

  const handleSkipWritingSession = () => {
    setWritingMutedForSession(true);
    setQueue((prev) => convertWriteStepsForSkipMode(prev, stepIndex, letters, vowels));
  };

  const handleUnmuteWritingSession = () => {
    Haptics.selectionAsync();
    setWritingMutedForSession(false);
  };

  const handleMuteSpeakingSession = () => {
    setSessionSpeakingMuted(true);
  };

  const handleUnmuteSpeakingSession = () => {
    Haptics.selectionAsync();
    setSessionSpeakingMuted(false);
    if (silentMode) {
      setSilentMode(false);
    }
  };

  const handleRestart = () => {
    if (!deck) return;
    Haptics.selectionAsync();
    const refreshed = buildDeckForParams(useAppStore.getState().reviewSilentMode);
    setDeck(refreshed);
    setQueue(refreshed ? [...refreshed.steps] : []);
    setStepIndex(0);
    setSelectedId(null);
    setJoiningIndex(0);
    setVisitedJoiningIndices([0]);
    setFirstPassCorrect(0);
    setSpeakBonusXp(0);
    setSpokenCountThisRun(0);
    setSessionSpeakingMuted(false);
    setSummaryMeta(null);
    setShowBriefing(false);
  };

  const toggleSilent = () => {
    Haptics.selectionAsync();
    const nextSilent = !silentMode;
    setSilentMode(nextSilent);
    if (!nextSilent) {
      setSessionSpeakingMuted(false);
    }
    if (nextSilent && !showBriefing) {
      const replaceFromIndex = selectedId === null ? stepIndex : stepIndex + 1;
      setQueue((prev) => convertAudioStepsForSilentMode(prev, replaceFromIndex, letters));
    }
  };

  const toggleAutoPlay = () => {
    Haptics.selectionAsync();
    const next = !autoPlayAudio;
    setAutoPlayAudio(next);
    try {
      studyContentRepository.saveOnboardingPreferences({ scriptAutoPlayAudio: next });
    } catch {}
  };

  const selectSpeakingMode = (nextMode: ScriptSpeakingMode) => {
    Haptics.selectionAsync();
    setSpeakingMode(nextMode);
    try {
      studyContentRepository.saveOnboardingPreferences({ scriptSpeakingMode: nextMode });
    } catch {}
  };

  return {
    deck,
    isRemediationMode,
    isWeakMode,
    isSpeakingCatchUpMode,
    showBriefing,
    queue,
    stepIndex,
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
