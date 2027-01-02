import { useEffect, useState } from "react";
import { type PlayPronunciationOptions, suraytAudio } from "../../../engine/audio";
import { hasPlayableAudio } from "../../../engine/audioSequenceModel";
import { isSentenceLessonStep, LessonStep } from "../../../engine/lessonSession";
import { useAppStore } from "../../../store/useAppStore";
import {
  clearActiveStudyContext,
  setActiveStudyContext,
} from "../../feedback/model/breadcrumbTracker";

/** Plays the sentence of a sentence step, or else the word of the step, if it was recorded. */
export function playLessonStepAudio(
  step: LessonStep,
  playbackRate = 1.0,
  options?: PlayPronunciationOptions
): void {
  const spoken = isSentenceLessonStep(step) ? step.sentence : step.word;
  if (!hasPlayableAudio(spoken)) return;
  const { id, audioUrl, audioAltUrl } = spoken;
  suraytAudio.playPronunciation(id, audioUrl, playbackRate, audioAltUrl, options);
}

export function autoPlayLessonStepAudio(step: LessonStep): void {
  playLessonStepAudio(step, 1.0, { haptic: false });
}

interface UseLessonStepEffectsParams {
  lessonId: string | undefined;
  currentStep: LessonStep | null;
  currentIdx: number;
  isCompleted: boolean;
  markStepStarted: () => void;
  markAudioAutoplayed: () => void;
}

/** What happens around the step on screen: study context, audio and the delayed intro Latin. */
export function useLessonStepEffects({
  lessonId,
  currentStep,
  currentIdx,
  isCompleted,
  markStepStarted,
  markAudioAutoplayed,
}: UseLessonStepEffectsParams) {
  const [introLatinStepKey, setIntroLatinStepKey] = useState<string | null>(null);
  const currentStepKey = currentStep?.stepKey ?? null;
  const currentWordId =
    currentStep && !isSentenceLessonStep(currentStep) ? currentStep.word.id : undefined;
  const currentSentenceId = currentStep?.sentence?.id;
  const currentStepType = currentStep?.type;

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
      lessonId,
      wordId: currentWordId,
      sentenceId: currentSentenceId,
      stepType: currentStepType,
    });
    return () => {
      clearActiveStudyContext();
    };
  }, [isCompleted, lessonId, currentWordId, currentSentenceId, currentStepType]);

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
        if (hasPlayableAudio(currentStep.word)) markAudioAutoplayed();
        autoPlayLessonStepAudio(currentStep);
      } else if (currentStep.type === "dialogue_listen" && currentStep.sentence) {
        autoPlayLessonStepAudio(currentStep);
      }
    }
  }, [currentStep, currentStepKey, isCompleted, markStepStarted, markAudioAutoplayed]);

  return { showIntroLatin: introLatinStepKey === currentStepKey };
}
