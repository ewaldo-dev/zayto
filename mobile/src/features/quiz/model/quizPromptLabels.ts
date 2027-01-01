export type WordQuizStepType =
  | "intro"
  | "speak_shadow"
  | "surayt_to_nl"
  | "serto_only_to_nl"
  | "nl_to_surayt"
  | "nl_to_surayt_type"
  | "serto_tile_build"
  | "word_write"
  | "audio_only"
  | "dialogue_listen"
  | "sentence_build";

export interface WordQuizPromptLabelOptions {
  type: WordQuizStepType;
  /** Override the task label with the retry prompt (used by LessonStageView). */
  overrideWithRetryLabel?: boolean;
  /** Prefix the task label with "Opfrisser: " when not in exam mode. */
  isRefresher?: boolean;
  /** Use the advanced unvocalized Serto label for `serto_only_to_nl`. */
  useUnvocalizedSerto?: boolean;
  /** A word of a skipped chapter, asked in an ordinary lesson. */
  isCheck?: boolean;
  /** The card that explains a missed check. */
  isExplanation?: boolean;
  /** Exam presentation override (suppresses retry/refresher prefixes and uses exam wording). */
  examMode?: boolean;
}

const BASE_PROMPT_LABELS: Record<WordQuizStepType, string> = {
  intro: "Nieuw woord: luister eerst",
  speak_shadow: "Spreek na & vergelijk",
  surayt_to_nl: "Kies de juiste vertaling",
  serto_only_to_nl: "Lees het Serto en kies de vertaling",
  nl_to_surayt: "Welk Surayt-woord is dit?",
  nl_to_surayt_type: "Typ het Surayt-woord (fonetisch)",
  serto_tile_build: "Bouw het woord in Serto",
  word_write: "Schrijf het woord in Serto",
  audio_only: "Luister goed en kies de vertaling",
  dialogue_listen: "Dialoog: wat hoor je?",
  sentence_build: "Bouw de Surayt-zin",
};

const PRESERVED_INITIAL_PROPER_NOUNS = ["Surayt", "Serto", "Latijn", "Tur Abdin"] as const;

function lowercaseFirstUnlessProperNoun(label: string): string {
  if (!label) return label;
  const startsWithProperNoun = PRESERVED_INITIAL_PROPER_NOUNS.some((noun) =>
    label.startsWith(noun)
  );
  if (startsWithProperNoun) return label;
  return `${label.charAt(0).toLowerCase()}${label.slice(1)}`;
}

/**
 * Returns the Dutch sentence-case prompt instruction for word/sentence quiz steps
 * across lesson, review, and exam stages.
 */
export function getWordQuizPromptLabel({
  type,
  overrideWithRetryLabel = false,
  isRefresher = false,
  useUnvocalizedSerto = false,
  examMode = false,
  isCheck = false,
  isExplanation = false,
}: WordQuizPromptLabelOptions): string {
  if (!examMode && overrideWithRetryLabel) {
    return "Nog een keer proberen";
  }

  if (isExplanation) return "Even uitleg";
  if (isCheck) return "Controle: kies de vertaling";

  let baseLabel = BASE_PROMPT_LABELS[type];
  if (type === "serto_only_to_nl" && useUnvocalizedSerto) {
    baseLabel = "Lees ongevocaliseerd Serto (gevorderd)";
  } else if (type === "nl_to_surayt_type" && examMode) {
    baseLabel = "Typ het Surayt-woord";
  }

  if (!examMode && isRefresher) {
    return `Opfrisser: ${lowercaseFirstUnlessProperNoun(baseLabel)}`;
  }

  return baseLabel;
}
