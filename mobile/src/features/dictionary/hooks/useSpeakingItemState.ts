import { useState } from "react";
import {
  speakingProgressRepository,
  type SpeakingItemKind,
  type SpeakingItemRecord,
  type SpeakingOutcome,
} from "../../../core/db/repositories";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";

interface TrackedItem {
  itemId: string;
  itemKind: SpeakingItemKind;
  record: SpeakingItemRecord;
}

function loadItem(itemId: string, itemKind: SpeakingItemKind): TrackedItem {
  return { itemId, itemKind, record: speakingProgressRepository.getItemState(itemId) };
}

/**
 * Persisted speaking status and pin of one item. Reloads during render when the item changes,
 * so the status of the previous item is never shown.
 */
export function useSpeakingItemState(itemId: string, itemKind: SpeakingItemKind) {
  const [tracked, setTracked] = useState(() => loadItem(itemId, itemKind));

  let current = tracked;
  if (tracked.itemId !== itemId || tracked.itemKind !== itemKind) {
    current = loadItem(itemId, itemKind);
    setTracked(current);
  }

  // A late callback of a previous item still saves that item, but must not replace the new state.
  const refresh = () => {
    const next = loadItem(itemId, itemKind);
    setTracked((prev) => (prev.itemId === itemId && prev.itemKind === itemKind ? next : prev));
  };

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

  return { itemState: current.record, togglePin, recordOutcome };
}
