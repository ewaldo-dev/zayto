import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as Haptics from "expo-haptics";
import {
  alphabetRepository,
  analyticsRepository,
  examRepository,
  studyContentRepository,
  wordRepository,
} from "../../../core/db/repositories";
import { SkillPillar, SrsItemType } from "../../../db/schema";
import { suraytAudio } from "../../../engine/audio";
import { recordExerciseAttempt, recordLessonCompletion } from "../../../engine/tracker";
import { useAppStore } from "../../../store/useAppStore";
import {
  buildScriptLessonDeck,
  buildScriptRemediationDeck,
  convertAudioStepsForSilentMode,
  getNextScriptLesson,
  SCRIPT_LESSONS,
  SCRIPT_PASS_THRESHOLD_PCT,
  ScriptLessonStep,
} from "../engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../engine/scriptExamEngine";
import { ALL_SPEAK_ANCHOR_WORD_IDS } from "../engine/scriptPronunciationMeta";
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
}

interface UseScriptLessonControllerParams {
  id?: string;
  mode?: string;
  examKey?: string;
  skipBriefing?: boolean;
}

function nowMs(): number {
  return Date.now();
}

export function useScriptLessonController({
  id,
  mode,
  examKey,
  skipBriefing = false,
}: UseScriptLessonControllerParams) {
  const isRemediationMode = mode === "remediation";
  const isWeakMode = mode === "weak";
  const isTargetedMode = isRemediationMode || isWeakMode;

  const silentMode = useAppStore((s) => s.reviewSilentMode);
  const setSilentMode = useAppStore((s) => s.setReviewSilentMode);
  const autoPlayAudio = useAppStore((s) => s.scriptAutoPlayAudio);
  const setAutoPlayAudio = useAppStore((s) => s.setScriptAutoPlayAudio);
  const speakingEnabled = useAppStore((s) => s.scriptSpeakingEnabled);
  const setSpeakingEnabled = useAppStore((s) => s.setScriptSpeakingEnabled);

  const anchorWords = useMemo(() => wordRepository.getByIds([...ALL_SPEAK_ANCHOR_WORD_IDS]), []);

  const letters = useMemo(() => {
    const raw = alphabetRepository.getAllLetters("syriac");
    const dictWords = wordRepository.getByIds(ALL_ENRICHMENT_WORD_IDS);
    return enrichLettersWithDictionaryWords(raw, dictWords);
  }, []);
  const vowels = useMemo(() => alphabetRepository.getAllVowels(), []);

  const [runSeed, setRunSeed] = useState(0);
  const buildDeckForParams = useCallback(
    (overrideSilentMode: boolean) => {
      if (isTargetedMode) {
        const targetExamKey = examKey || SCRIPT_PHASE_EXAM_KEY;
        const targetIds = isRemediationMode
          ? (examRepository.getResult(targetExamKey)?.remediationWordIds ?? [])
          : analyticsRepository.getScriptMasteryBreakdown().weakItems.map((i) => i.id);
        const questions = buildScriptRemediationDeck(targetIds, letters, vowels, {
          silentMode: overrideSilentMode,
          count: 5,
        });
        return {
          lesson: {
            ...SCRIPT_LESSONS[0],
            titleNl: isRemediationMode ? "Fouten oefenen: Het Schrift" : "Zwakke tekens oefenen",
          },
          steps: questions.map((question): ScriptLessonStep => ({ kind: "quiz", question })),
          introCards: [],
          questions,
          speakPrompts: [],
          totalQuizQuestions: questions.length,
        };
      }
      return id
        ? buildScriptLessonDeck(id, letters, vowels, {
            silentMode: overrideSilentMode,
            speakingEnabled,
            anchorWords,
          })
        : null;
    },
    [id, isTargetedMode, isRemediationMode, examKey, letters, vowels, speakingEnabled, anchorWords]
  );

  const deck = useMemo(() => {
    void runSeed;
    return buildDeckForParams(silentMode);
  }, [buildDeckForParams, silentMode, runSeed]);

  const [showBriefing, setShowBriefing] = useState(() => !isTargetedMode && !skipBriefing);
  const [queue, setQueue] = useState<QueuedScriptStep[]>(() => (deck ? [...deck.steps] : []));
  const [stepIndex, setStepIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [joiningIndex, setJoiningIndex] = useState(0);
  const [visitedJoiningIndices, setVisitedJoiningIndices] = useState<number[]>([0]);
  const [firstPassCorrect, setFirstPassCorrect] = useState(0);
  const [speakBonusXp, setSpeakBonusXp] = useState(0);
  const [sessionSpeakingMuted, setSessionSpeakingMuted] = useState(false);
  const [summaryMeta, setSummaryMeta] = useState<ScriptLessonSummaryMeta | null>(null);
  const stepStartRef = useRef<number>(0);

  const activeStep = queue[stepIndex] ?? null;
  const prevStep = stepIndex > 0 ? (queue[stepIndex - 1] ?? null) : null;
  const nextStep = queue[stepIndex + 1] ?? null;
  const nextScriptLesson = !isTargetedMode && deck ? getNextScriptLesson(deck.lesson.id) : null;
  const isJoiningIntro = Boolean(activeStep?.kind === "intro" && activeStep.card.forms);
  const joiningTotalCount = isJoiningIntro
    ? activeStep?.kind === "intro" && activeStep.card.joiningType === "right_only"
      ? 2
      : 4
    : 0;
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
    if (activeStep.kind === "speak") return;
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
    const totalBase = Math.max(1, deck.totalQuizQuestions);
    const accuracyPct = Math.round((finalCorrect / totalBase) * 100);
    const earnedXp = Math.max(
      10,
      finalCorrect * 3 + (accuracyPct >= SCRIPT_PASS_THRESHOLD_PCT ? 10 : 0) + finalSpeakBonusXp
    );
    let passed = true;
    if (isRemediationMode) {
      examRepository.clearRemediation(examKey || SCRIPT_PHASE_EXAM_KEY);
    } else if (!isWeakMode) {
      const res = studyContentRepository.recordScriptLessonCompletion(
        deck.lesson.id,
        accuracyPct,
        SCRIPT_PASS_THRESHOLD_PCT
      );
      passed = res.passed;
    }
    setSummaryMeta({ accuracyPct, passed, earnedXp });
    recordLessonCompletion(earnedXp).catch((err) => {
      console.warn("Failed to record script lesson XP:", err);
    });
  };

  const handleStartFromBriefing = () => {
    Haptics.selectionAsync();
    if (deck) {
      setQueue([...deck.steps]);
    }
    setStepIndex(0);
    setSelectedId(null);
    setJoiningIndex(0);
    setVisitedJoiningIndices([0]);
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

    if (!activeStep.isRetry && q.correctOptionId && !q.correctOptionId.startsWith("syl_")) {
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
        isRetry: false,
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

  const handleCompleteSpeakStep = (bonusXp: number) => {
    const nextBonus = speakBonusXp + Math.max(0, bonusXp);
    setSpeakBonusXp(nextBonus);
    if (stepIndex + 1 >= queue.length) {
      finishLesson(firstPassCorrect, nextBonus);
      return;
    }
    Haptics.selectionAsync();
    setStepIndex((prev) => prev + 1);
    setSelectedId(null);
  };

  const handleMuteSpeakingSession = () => {
    setSessionSpeakingMuted(true);
  };

  const handleRestart = () => {
    if (!deck) return;
    Haptics.selectionAsync();
    setRunSeed((prev) => prev + 1);
    const refreshed = buildDeckForParams(silentMode);
    setQueue(refreshed ? [...refreshed.steps] : []);
    setStepIndex(0);
    setSelectedId(null);
    setJoiningIndex(0);
    setVisitedJoiningIndices([0]);
    setFirstPassCorrect(0);
    setSpeakBonusXp(0);
    setSessionSpeakingMuted(false);
    setSummaryMeta(null);
    setShowBriefing(false);
  };

  const toggleSilent = () => {
    Haptics.selectionAsync();
    const nextSilent = !silentMode;
    setSilentMode(nextSilent);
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

  const toggleSpeakingEnabled = () => {
    Haptics.selectionAsync();
    const next = !speakingEnabled;
    setSpeakingEnabled(next);
    try {
      studyContentRepository.saveOnboardingPreferences({ scriptSpeakingEnabled: next });
    } catch {}
  };

  return {
    deck,
    isRemediationMode,
    isWeakMode,
    showBriefing,
    queue,
    stepIndex,
    activeStep,
    nextStep,
    nextScriptLesson,
    canGoBackIntro,
    selectedId,
    isJoiningIntro,
    joiningIndex,
    joiningTotalCount,
    visitedJoiningIndices,
    introCtaLabel,
    introCtaIsJoiningStep,
    summaryMeta,
    silentMode,
    autoPlayAudio,
    speakingEnabled,
    sessionSpeakingMuted,
    hasSpeakingSupport: Boolean(deck && deck.lesson.mode !== "joining_forms"),
    phaseLabelNl:
      activeStep?.kind === "speak"
        ? "Uitspraak"
        : activeStep?.kind === "quiz"
          ? "Oefenen"
          : "Verkennen",
    handleStartFromBriefing,
    handleSelectJoiningIndex,
    handleStepBack,
    handleAdvance,
    handleSelectOption,
    handleCompleteSpeakStep,
    handleMuteSpeakingSession,
    handleRestart,
    toggleSilent,
    toggleAutoPlay,
    toggleSpeakingEnabled,
  };
}
