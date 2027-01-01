import { useCallback, useEffect, useRef } from "react";
import type { SkillPillar } from "../../../db/schema";
import { suraytAudio } from "../../../engine/audio";
import { recordExerciseAttempt, RecordExerciseParams } from "../../../engine/tracker";
import { useAnswerFeedback } from "../../../hooks/useAnswerFeedback";
import { useAnswerAssistance } from "../../quiz/hooks/useAnswerAssistance";
import type { WritingExerciseOutcome } from "../../writing/components/WritingExerciseStep";
import type { ScriptLessonStep } from "../engine/scriptCurriculum";
import { isSyllableId } from "../engine/scriptExamEngine";

type QuizStep = Extract<ScriptLessonStep, { kind: "quiz" }>;
type WriteStep = Extract<ScriptLessonStep, { kind: "write" }>;

const MIN_RESPONSE_MS = 400;

function nowMs(): number {
  return Date.now();
}

function resolveQuizPillar(type: QuizStep["question"]["type"]): SkillPillar {
  if (type === "audio_to_serto") return "listening";
  return type === "joining_to_letter" ? "grammar_roots" : "serto_reading";
}

interface UseScriptStepAttemptParams {
  activeStep: ScriptLessonStep | null;
  stepIndex: number;
  showBriefing: boolean;
  isFinished: boolean;
  silentMode: boolean;
  autoPlayAudio: boolean;
}

/** Plays the sound of a new step, times the answer, gives feedback, and logs the attempt. */
export function useScriptStepAttempt({
  activeStep,
  stepIndex,
  showBriefing,
  isFinished,
  silentMode,
  autoPlayAudio,
}: UseScriptStepAttemptParams) {
  const stepStartRef = useRef<number>(0);
  const answerXpRef = useRef(0);
  const { resetAssistance, markAudioAutoplayed, markManualPlay, getWasAssisted } =
    useAnswerAssistance();
  const {
    answered,
    checked,
    completed,
    reset: resetFeedback,
    hasRightAnswer,
  } = useAnswerFeedback();

  useEffect(() => {
    stepStartRef.current = nowMs();
  }, [stepIndex, showBriefing]);

  useEffect(() => {
    resetAssistance();
  }, [activeStep, resetAssistance]);

  const resetRun = useCallback(() => {
    resetFeedback();
    answerXpRef.current = 0;
  }, [resetFeedback]);

  useEffect(() => {
    if (showBriefing || !activeStep || isFinished || silentMode) return;
    if (activeStep.kind === "intro") {
      const { id, audioUrl, audioAltUrl } = activeStep.card;
      if (autoPlayAudio && (audioUrl || audioAltUrl)) {
        suraytAudio.playPronunciation(id, audioUrl, 1.0, audioAltUrl, { haptic: false });
      }
      return;
    }
    if (activeStep.kind !== "quiz") return;
    const { id, type, audioUrl, audioAltUrl } = activeStep.question;
    if (type === "audio_to_serto" && (audioUrl || audioAltUrl)) {
      markAudioAutoplayed();
      suraytAudio.playPronunciation(id, audioUrl, 1.0, audioAltUrl, { haptic: false });
    }
  }, [activeStep, isFinished, silentMode, autoPlayAudio, showBriefing, markAudioAutoplayed]);

  const getResponseTimeMs = () =>
    stepStartRef.current > 0
      ? Math.max(MIN_RESPONSE_MS, nowMs() - stepStartRef.current)
      : MIN_RESPONSE_MS;

  const logAttempt = (attempt: RecordExerciseParams) => {
    recordExerciseAttempt(attempt)
      .then(({ xpEarned }) => {
        answerXpRef.current += xpEarned;
      })
      .catch(() => {});
  };

  const recordQuizAttempt = ({ question }: QuizStep, isCorrect: boolean, isRetry: boolean) => {
    answered(isCorrect);
    if (!question.correctOptionId || isSyllableId(question.correctOptionId)) return;
    logAttempt({
      itemId: question.correctOptionId,
      itemType: question.type === "vowel_to_sound" ? "vowel" : "letter",
      skillPillar: resolveQuizPillar(question.type),
      isCorrect,
      responseTimeMs: getResponseTimeMs(),
      wasAssisted: getWasAssisted(),
      isRetry,
    });
  };

  const recordWriteAttempt = (
    { prompt }: WriteStep,
    outcome: WritingExerciseOutcome,
    { isRetry, endsSession }: { isRetry: boolean; endsSession: boolean }
  ) => {
    // The writing check already gave the haptic, and the sound of each failed drawing.
    answered(outcome.passed, { haptic: false, sound: outcome.passed && !endsSession });
    logAttempt({
      itemId: prompt.itemId,
      itemType: prompt.itemType,
      skillPillar: "serto_reading",
      isCorrect: outcome.passed,
      responseTimeMs: getResponseTimeMs(),
      wasAssisted: outcome.wasAssisted,
      isRetry,
    });
  };

  /** XP already booked per answer in this run; the lesson bonus comes on top. */
  const getAnswerXp = () => answerXpRef.current;

  return {
    handleCheckAnswered: checked,
    markManualPlay,
    recordQuizAttempt,
    recordWriteAttempt,
    completeStep: completed,
    hasRightAnswer,
    getAnswerXp,
    resetRun,
  };
}
