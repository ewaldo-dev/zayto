import { useState } from "react";
import {
  speakingProgressRepository,
  type SpeakingItemKind,
  type SpeakingItemRecord,
  type SpeakingOutcome,
} from "../../../core/db/repositories";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";

const EMPTY_SPEAKING_STATE: SpeakingItemRecord = {
  itemId: "",
  itemKind: "word",
  status: "unspoken",
  attempts: 0,
  confidentCount: 0,
  pinned: false,
  deferred: false,
  lastPracticedAt: null,
};

/**
 * Persisted speaking status and pin of one item. Reads the item once on mount and does not follow
 * a changed `itemId`: callers that switch items must remount with `key={itemId}`.
 */
export function useSpeakingItemState(itemId: string | null, itemKind: SpeakingItemKind) {
  const [itemState, setItemState] = useState<SpeakingItemRecord>(() =>
    itemId ? speakingProgressRepository.getItemState(itemId) : EMPTY_SPEAKING_STATE
  );

  const refresh = () => {
    if (!itemId) return;
    setItemState(speakingProgressRepository.getItemState(itemId));
  };

  const togglePin = () => {
    if (!itemId) return;
    triggerSelectionHaptic();
    speakingProgressRepository.togglePinned(itemId, itemKind);
    refresh();
  };

  /** No haptic here: the outcome buttons own it. */
  const recordOutcome = (outcome: SpeakingOutcome) => {
    if (!itemId) return;
    speakingProgressRepository.recordOutcome(itemId, itemKind, outcome);
    refresh();
  };

  return { itemState, togglePin, recordOutcome };
}
