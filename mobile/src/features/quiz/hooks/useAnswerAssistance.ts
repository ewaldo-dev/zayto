import { useCallback, useRef } from "react";

/**
 * Tracks whether the learner needed help before answering the current step, which rates a
 * correct answer as Hard (2) instead of Good (3). A hint always counts. Pressing play only
 * counts when the clip was already heard in this step, so the first play in silent mode is
 * free. Mark plays in the press handler, never in a play function that autoplay also uses.
 */
export function useAnswerAssistance() {
  const wasAssistedRef = useRef(false);
  const wasHeardRef = useRef(false);

  const resetAssistance = useCallback(() => {
    wasAssistedRef.current = false;
    wasHeardRef.current = false;
  }, []);

  const markHintUsed = useCallback(() => {
    wasAssistedRef.current = true;
  }, []);

  const markAudioAutoplayed = useCallback(() => {
    wasHeardRef.current = true;
  }, []);

  const markManualPlay = useCallback(() => {
    if (wasHeardRef.current) wasAssistedRef.current = true;
    wasHeardRef.current = true;
  }, []);

  const getWasAssisted = useCallback(() => wasAssistedRef.current, []);

  return { resetAssistance, markHintUsed, markAudioAutoplayed, markManualPlay, getWasAssisted };
}
