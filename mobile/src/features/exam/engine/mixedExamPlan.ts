import type { WordRow } from "../../../db/schema";
import { hasPlayableAudio } from "../../../engine/audioSequenceModel";
import type { WordExamQuestionType } from "../../../engine/examEngine";
import type { SertoAccess } from "../../../engine/scriptReadiness";
import { canBuildSertoTiles, type ExamScriptMode } from "./examScriptMode";

/** From this many readable words on, reading Serto is a part with its own minimum. */
const MIN_READABLE_WORDS = 6;
const MAX_READING_WITHOUT_MINIMUM = 3;

/** How many questions an exam has, and how many of them read and listen. The rest is made. */
export interface ExamPillarCounts {
  total: number;
  reading: number;
  listening: number;
}

interface MixedExamInput {
  /** The words this attempt prefers, the most wanted first. */
  selected: readonly WordRow[];
  /** Every word the exam may ask, for when the selection cannot fill a part. */
  pool: readonly WordRow[];
  isOpen: SertoAccess["isOpen"];
  counts: ExamPillarCounts;
  /** Listening questions about a sentence that are asked anyway. */
  dialogueCount?: number;
  /** Most loose letters that may stand in for reading a word. */
  letterCount?: number;
  /** Production is always building in Serto. */
  buildsInSerto?: boolean;
}

export interface MixedExamPlan {
  mode: ExamScriptMode;
  questions: { word: WordRow; type: WordExamQuestionType }[];
  letterCount: number;
}

/** Takes `count` words that fit, from the selection first and then from the rest of the pool. */
function takeWords(
  selected: WordRow[],
  spare: WordRow[],
  count: number,
  fits: (word: WordRow) => boolean,
  isPreferred: (word: WordRow) => boolean = () => false
): WordRow[] {
  const byPreference = (words: readonly WordRow[]) => {
    const fitting = words.filter(fits);
    return [...fitting.filter(isPreferred), ...fitting.filter((w) => !isPreferred(w))];
  };
  const taken = [...byPreference(selected), ...byPreference(spare)].slice(0, Math.max(0, count));
  for (const word of taken) {
    for (const list of [selected, spare]) {
      const index = list.indexOf(word);
      if (index >= 0) list.splice(index, 1);
    }
  }
  return taken;
}

/**
 * Divides an attempt over reading, listening, and production on a path with the script beside the
 * words. Only words with known letters are read, and only words with a recording are heard.
 */
export function planMixedExam({
  selected,
  pool,
  isOpen,
  counts,
  dialogueCount = 0,
  letterCount = 0,
  buildsInSerto = false,
}: MixedExamInput): MixedExamPlan {
  const isReadable = (word: WordRow) => isOpen(word.suraytSerto);
  const askable = new Map([...selected, ...pool].map((word) => [word.id, word]));
  const readableCount = [...askable.values()].filter(isReadable).length;
  const mode: ExamScriptMode = buildsInSerto
    ? "serto_build"
    : readableCount >= MIN_READABLE_WORDS
      ? "mixed"
      : readableCount > 0
        ? "mixed_few"
        : "latin";

  const hasOwnMinimum = mode === "mixed" || mode === "serto_build";
  const letters = mode === "mixed" ? letterCount : 0;
  const readingCount = hasOwnMinimum
    ? counts.reading - letters
    : Math.min(MAX_READING_WITHOUT_MINIMUM, readableCount);
  const listeningCount = hasOwnMinimum
    ? counts.listening
    : Math.floor((counts.total - readingCount) / 2);

  const wanted = selected.map((word) => askable.get(word.id)!);
  const wantedIds = new Set(wanted.map((word) => word.id));
  const spare = [...askable.values()].filter((word) => !wantedIds.has(word.id));
  // A silent word and one that is too long to build fit nowhere better than in reading.
  const reading = takeWords(
    wanted,
    spare,
    readingCount,
    isReadable,
    (word) => !hasPlayableAudio(word) || (buildsInSerto && !canBuildSertoTiles(word))
  );
  const listening = takeWords(wanted, spare, listeningCount - dialogueCount, hasPlayableAudio);
  const production = takeWords(
    wanted,
    spare,
    counts.total - dialogueCount - letters - reading.length - listening.length,
    () => true
  );

  let tilesLeft = mode === "mixed" ? Math.floor(production.length / 2) : 0;
  const pickProductionType = (word: WordRow): WordExamQuestionType => {
    if (buildsInSerto) return "serto_tile_build";
    if (tilesLeft === 0 || !isReadable(word) || !canBuildSertoTiles(word)) {
      return "nl_to_surayt_type";
    }
    tilesLeft--;
    return "serto_tile_build";
  };

  return {
    mode,
    letterCount: letters,
    questions: [
      ...reading.map((word) => ({ word, type: "serto_only_to_nl" as const })),
      ...listening.map((word) => ({ word, type: "audio_only" as const })),
      ...production.map((word) => ({ word, type: pickProductionType(word) })),
    ],
  };
}
