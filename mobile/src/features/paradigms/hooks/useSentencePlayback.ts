import { useEffect, useState } from "react";
import { suraytAudio } from "../../../engine/audio";
import type { ParadigmSentenceStep } from "../model/paradigmLessonBuilder";

/** A clip that never reports its end must not lock the lesson. */
const MAX_SENTENCE_WAIT_MS = 12_000;

/** Plays the sentence once by itself. True as soon as it ended, failed, or took too long. */
export function useSentencePlayback(step: ParadigmSentenceStep | null): boolean {
  const [heardStepKey, setHeardStepKey] = useState<string | null>(null);

  useEffect(() => {
    if (!step) return undefined;
    const { sentence, stepKey } = step;
    const ownerToken = Symbol("sentence-playback");
    let isCurrent = true;
    const finish = () => {
      if (isCurrent) setHeardStepKey(stepKey);
    };

    const timer = setTimeout(finish, MAX_SENTENCE_WAIT_MS);
    void suraytAudio.playPronunciation(
      sentence.id,
      sentence.audioUrl,
      1.0,
      sentence.audioAltUrl,
      { haptic: false, ownerToken, onSettled: finish }
    );

    return () => {
      isCurrent = false;
      clearTimeout(timer);
      suraytAudio.stopOwned(ownerToken);
    };
  }, [step]);

  return step !== null && heardStepKey === step.stepKey;
}
