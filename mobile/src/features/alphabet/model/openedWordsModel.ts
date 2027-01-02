import type { WordRow } from "../../../db/schema";
import { hasPlayableAudio } from "../../../engine/audioSequenceModel";
import type { SertoAccess } from "../../../engine/scriptReadiness";

const MAX_SHOWN_WORDS = 3;

/** Practised words that the learner can read in Serto since this round. */
export interface OpenedWords {
  shown: WordRow[];
  otherCount: number;
}

/** Words with a recording go first, otherwise the given order stays. */
export function findOpenedWords(
  practisedWords: readonly WordRow[],
  wasOpen: SertoAccess["isOpen"],
  isOpen: SertoAccess["isOpen"]
): OpenedWords {
  const bySerto = new Map<string, WordRow>();
  for (const word of practisedWords) {
    const isNew = isOpen(word.suraytSerto) && !wasOpen(word.suraytSerto);
    if (isNew && !bySerto.has(word.suraytSerto)) bySerto.set(word.suraytSerto, word);
  }
  const opened = [...bySerto.values()].sort(
    (a, b) => Number(hasPlayableAudio(b)) - Number(hasPlayableAudio(a))
  );
  const shown = opened.slice(0, MAX_SHOWN_WORDS);
  return { shown, otherCount: opened.length - shown.length };
}
