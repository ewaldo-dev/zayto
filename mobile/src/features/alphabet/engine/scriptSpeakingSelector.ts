import {
  AlphabetLetterItem,
  AlphabetVowelItem,
  ScriptSpeakingItemRecord,
  ScriptSpeakingMode,
} from "../../../core/db/repositories";
import { selectCatchUpCandidates, selectSpeakingTargets } from "../../../engine/speakingEngine";
import { getDutchLetterName } from "./scriptLetterMeta";
import {
  DEFAULT_FOCUS_SPEAK_COUNT,
  PRIORITY_SPEAK_ORDERS_BY_LESSON,
  PRIORITY_SPEAK_VOWEL_IDS,
  ScriptSpeakPrompt,
} from "./scriptPronunciationMeta";

export interface SilentSoundCheckOption {
  id: string;
  labelNl: string;
  isCorrect: boolean;
}

export interface SilentSoundCheck {
  questionNl: string;
  options: SilentSoundCheckOption[];
}

function buildPriorityLookup(lessonId: string): Map<string, number> {
  const map = new Map<string, number>();
  PRIORITY_SPEAK_VOWEL_IDS.forEach((id, idx) => map.set(id, idx));
  const orders = PRIORITY_SPEAK_ORDERS_BY_LESSON[lessonId] ?? [];
  orders.forEach((ord, idx) => map.set(`order_${ord}`, idx));
  return map;
}

/**
 * Selects which target character IDs inside a script lesson should receive speaking prompts
 * by delegating priority ranking to the shared speakingEngine.
 */
export function selectSpeakTargetIdsForLesson(params: {
  lessonId: string;
  candidateIds: readonly string[];
  candidateOrderById?: ReadonlyMap<string, number>;
  speakingMode: ScriptSpeakingMode;
  speakingStates: Readonly<Record<string, ScriptSpeakingItemRecord>>;
  maxFocusCount?: number;
}): Set<string> {
  const {
    lessonId,
    candidateIds,
    candidateOrderById,
    speakingMode,
    speakingStates,
    maxFocusCount = DEFAULT_FOCUS_SPEAK_COUNT,
  } = params;

  const priorityMap = buildPriorityLookup(lessonId);
  return selectSpeakingTargets({
    candidates: candidateIds,
    getId: (id) => id,
    mode: speakingMode,
    states: speakingStates,
    maxFocusCount,
    getTieBreaker: (id, idx) => {
      const order = candidateOrderById?.get(id);
      return (
        priorityMap.get(id) ??
        (typeof order === "number" ? priorityMap.get(`order_${order}`) : undefined) ??
        100 + idx
      );
    },
  });
}

/**
 * Selects up to `maxCount` letters and Surayt vowels for a focused catch-up speaking run
 * using the shared speakingEngine catch-up selector.
 */
export function selectCatchUpSpeakItems(params: {
  allLetters: readonly AlphabetLetterItem[];
  allVowels: readonly AlphabetVowelItem[];
  speakingStates: Readonly<Record<string, ScriptSpeakingItemRecord>>;
  maxCount?: number;
}): {
  letters: AlphabetLetterItem[];
  vowels: AlphabetVowelItem[];
  orderedIds: string[];
} {
  const { allLetters, allVowels, speakingStates, maxCount = 6 } = params;
  const suraytVowels = allVowels.filter(
    (v) => v.system === "surayt" && Boolean(v.symbolSerto && v.latinValue)
  );

  type Candidate =
    { kind: "letter"; item: AlphabetLetterItem } | { kind: "vowel"; item: AlphabetVowelItem };

  const candidates: Candidate[] = [
    ...allLetters.map((item) => ({ kind: "letter" as const, item })),
    ...suraytVowels.map((item) => ({ kind: "vowel" as const, item })),
  ];

  const chosen = selectCatchUpCandidates({
    candidates,
    getId: (c) => c.item.id,
    states: speakingStates,
    maxCount,
  });

  const letters: AlphabetLetterItem[] = [];
  const vowels: AlphabetVowelItem[] = [];
  const orderedIds: string[] = [];

  for (const entry of chosen) {
    orderedIds.push(entry.item.id);
    if (entry.kind === "letter") letters.push(entry.item);
    else vowels.push(entry.item);
  }

  return { letters, vowels, orderedIds };
}

function cleanOptionNameNl(rawName: string): string {
  return rawName.replace(/\s*\([^)]*\)/g, "").trim();
}

/**
 * Builds a quiet 3-option sound-recall check used when the learner cannot speak out loud,
 * keeping retrieval active with uniform option formatting and no answer giveaways.
 */
export function buildSilentSoundCheck(
  prompt: ScriptSpeakPrompt,
  allLetters: readonly AlphabetLetterItem[],
  allVowels: readonly AlphabetVowelItem[],
  rng: () => number = Math.random
): SilentSoundCheck {
  const correctName = cleanOptionNameNl(prompt.letterNameNl);
  const correctLabel = `${prompt.soundDisplay} (${correctName})`;
  const poolLabels: string[] = [];

  if (prompt.itemKind === "vowel") {
    for (const v of allVowels) {
      if (v.system !== "surayt" || v.id === prompt.targetItemId || !v.latinValue) continue;
      const cleanName = cleanOptionNameNl(v.nameLat);
      const label = `${v.latinValue} (${cleanName})`;
      if (label !== correctLabel && !poolLabels.includes(label)) {
        poolLabels.push(label);
      }
    }
  } else {
    for (const l of allLetters) {
      if (l.id === prompt.targetItemId || !l.latinChar) continue;
      if (l.latinChar.toLowerCase() === prompt.soundDisplay.toLowerCase()) continue;
      const dutchName = cleanOptionNameNl(getDutchLetterName(l.orderSyriac, l.nameLat));
      const label = `${l.latinChar} (${dutchName})`;
      if (!poolLabels.includes(label)) {
        poolLabels.push(label);
      }
    }
  }

  const copy = [...poolLabels];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  const distractors = copy.slice(0, 2);

  const options: SilentSoundCheckOption[] = [
    { id: `${prompt.targetItemId}_correct`, labelNl: correctLabel, isCorrect: true },
    ...distractors.map((labelNl, idx) => ({
      id: `${prompt.targetItemId}_dist_${idx}`,
      labelNl,
      isCorrect: false,
    })),
  ];

  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }

  return {
    questionNl: "Stille check: welke klank hoort bij dit teken?",
    options,
  };
}
