import { useState } from "react";
import {
  speakingProgressRepository,
  type SpeakingItemKind,
  type SpeakingOutcome,
} from "../../../core/db/repositories";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";

/**
 * Persisted speaking status and pin of one item. Reads the item once on mount and does not follow
 * a changed `itemId`: callers that switch items must remount with `key={itemId}`.
 */
export function useSpeakingItemState(itemId: string, itemKind: SpeakingItemKind) {
  const [itemState, setItemState] = useState(() => speakingProgressRepository.getItemState(itemId));

  const refresh = () => setItemState(speakingProgressRepository.getItemState(itemId));

  const togglePin = () => {
    triggerSelectionHaptic();
    speakingProgressRepository.togglePinned(itemId, itemKind);
    refresh();
  };

  /** No haptic here: the outcome buttons own it. */
  const recordOutcome = (outcome: SpeakingOutcome) => {
    speakingProgressRepository.recordOutcome(itemId, itemKind, outcome);
    refresh();
  };

  return { itemState, togglePin, recordOutcome };
}
