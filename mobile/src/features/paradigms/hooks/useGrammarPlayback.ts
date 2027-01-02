import { useCallback, useEffect, useState } from "react";
import { useReducedMotion } from "react-native-reanimated";
import type { ParadigmFormEntry } from "../../../core/db/repositories/ParadigmRepository";
import { suraytAudio } from "../../../engine/audio";
import { LETTER_JOIN_DELAY_MS, WORD_FADE_MS } from "../model/paradigmGrammarBeatData";
import type { ParadigmGrammarStep } from "../model/paradigmLessonBuilder";

/** A clip that never reports its end must not lock the lesson. */
const MAX_AUDIO_WAIT_MS = 6000;
/** Pause on the previous form before a tapped form is built again. */
const REWIND_PAUSE_MS = 600;

interface PlaybackState {
  stepKey: string | null;
  beatIndex: number;
  /** Number of forms that played to the end; the learner may go back to those. */
  seenCount: number;
  isRewinding: boolean;
  /** Changes on every tap, so the same form can play again. */
  playId: number;
}

export interface GrammarPlayback {
  beatIndex: number;
  /** The form on screen: the previous one for a moment when a form plays again. */
  shownIndex: number;
  seenCount: number;
  /** The animation and the audio of this form have finished at least once. */
  isReady: boolean;
  isLastBeat: boolean;
  select: (index: number) => void;
  next: () => void;
}

export function resolveFormAudioId(form: ParadigmFormEntry): string {
  return form.wordId ?? `${form.paradigmId}_${form.person}`;
}

const startOf = (stepKey: string | null): PlaybackState => ({
  stepKey,
  beatIndex: 0,
  seenCount: 0,
  isRewinding: false,
  playId: 0,
});

/** Plays one form at a time: the letters move, they join into the word, then the audio sounds. */
export function useGrammarPlayback(
  step: ParadigmGrammarStep | null,
  silentMode: boolean
): GrammarPlayback {
  const reducedMotion = useReducedMotion();
  const stepKey = step?.stepKey ?? null;
  const [stored, setStored] = useState<PlaybackState>(() => startOf(stepKey));
  // A new series starts over without one render of the old position
  const state = stored.stepKey === stepKey ? stored : startOf(stepKey);
  const { beatIndex, seenCount, isRewinding, playId } = state;
  const form = step?.beats[beatIndex]?.form ?? null;

  const update = useCallback(
    (change: (current: PlaybackState) => Partial<PlaybackState>) => {
      setStored((previous) => {
        const current = previous.stepKey === stepKey ? previous : startOf(stepKey);
        return { ...current, ...change(current) };
      });
    },
    [stepKey]
  );

  useEffect(() => {
    if (!form) return undefined;
    if (isRewinding) {
      const timer = setTimeout(() => update(() => ({ isRewinding: false })), REWIND_PAUSE_MS);
      return () => clearTimeout(timer);
    }

    let isCurrent = true;
    const ownerToken = Symbol("grammar-playback");
    const timers: ReturnType<typeof setTimeout>[] = [];
    const finish = () => {
      if (!isCurrent) return;
      update((current) => ({ seenCount: Math.max(current.seenCount, beatIndex + 1) }));
    };

    const hasAudio = !silentMode && Boolean(form.audioUrl || form.audioAltUrl);
    const playAudio = () => {
      timers.push(setTimeout(finish, MAX_AUDIO_WAIT_MS));
      void suraytAudio.playPronunciation(
        resolveFormAudioId(form),
        form.audioUrl,
        1.0,
        form.audioAltUrl,
        { haptic: false, ownerToken, onSettled: finish }
      );
    };
    const joinDelay = reducedMotion ? 0 : LETTER_JOIN_DELAY_MS;
    const fadeDelay = reducedMotion ? 0 : WORD_FADE_MS;
    timers.push(
      hasAudio ? setTimeout(playAudio, joinDelay) : setTimeout(finish, joinDelay + fadeDelay)
    );

    return () => {
      isCurrent = false;
      timers.forEach(clearTimeout);
      suraytAudio.stopOwned(ownerToken);
    };
  }, [beatIndex, form, isRewinding, playId, reducedMotion, silentMode, update]);

  const select = useCallback(
    (index: number) => {
      update((current) =>
        index > current.seenCount
          ? {}
          : {
              beatIndex: index,
              isRewinding: index === current.beatIndex && index > 0 && !reducedMotion,
              playId: current.playId + 1,
            }
      );
    },
    [reducedMotion, update]
  );

  return {
    beatIndex,
    shownIndex: isRewinding ? beatIndex - 1 : beatIndex,
    seenCount,
    isReady: seenCount > beatIndex,
    isLastBeat: beatIndex >= (step?.beats.length ?? 1) - 1,
    select,
    next: () => select(beatIndex + 1),
  };
}
