import {
  alphabetRepository,
  AlphabetVowelItem,
  analyticsRepository,
  examRepository,
  scriptSpeakingRepository,
  ScriptSpeakingMode,
  wordRepository,
} from "../../../core/db/repositories";
import type { WordRow } from "../../../db/schema";
import {
  buildScriptLessonDeck,
  buildScriptRemediationDeck,
  buildScriptSpeakingCatchUpDeck,
  buildSingleItemWeakDeck,
  SCRIPT_LESSONS,
  ScriptLessonStep,
} from "../engine/scriptCurriculum";
import { findScriptRound } from "../engine/scriptRounds";
import { SCRIPT_PHASE_EXAM_KEY } from "../engine/scriptExamEngine";
import { ALL_SPEAK_ANCHOR_WORD_IDS } from "../engine/scriptPronunciationMeta";
import { ALL_ENRICHMENT_WORD_IDS, enrichLettersWithDictionaryWords } from "./alphabetHubModel";

/** Letters, vowels, and words that every script lesson deck draws from. */
export function loadScriptLessonContent() {
  const letters = enrichLettersWithDictionaryWords(
    alphabetRepository.getAllLetters("syriac"),
    wordRepository.getByIds(ALL_ENRICHMENT_WORD_IDS)
  );
  const vowels = alphabetRepository.getAllVowels();
  const suraytVowelIds = vowels
    .filter((v) => v.system === "surayt" && Boolean(v.symbolSerto && v.latinValue))
    .map((v) => v.id);
  return {
    letters,
    vowels,
    anchorWords: wordRepository.getByIds([...ALL_SPEAK_ANCHOR_WORD_IDS]),
    allScriptItemIds: [...letters.map((l) => l.id), ...suraytVowelIds],
  };
}

interface ScriptLessonDeckParams {
  id?: string;
  /** Number of one round of the lesson; without it the whole lesson is taught. */
  round?: number;
  mode?: string;
  examKey?: string;
  itemId?: string;
  letters: ReturnType<typeof loadScriptLessonContent>["letters"];
  vowels: AlphabetVowelItem[];
  anchorWords: WordRow[];
  speakingMode: ScriptSpeakingMode;
  silentMode: boolean;
  writingMuted: boolean;
}

/** Builds the deck for a lesson route, or null when the lesson does not exist. */
export function loadScriptLessonDeck({
  id,
  round,
  mode,
  examKey,
  itemId,
  letters,
  vowels,
  anchorWords,
  speakingMode,
  silentMode,
  writingMuted,
}: ScriptLessonDeckParams) {
  const speakingStates = scriptSpeakingRepository.getAllStates();
  if (mode === "speaking") {
    return buildScriptSpeakingCatchUpDeck(letters, vowels, speakingStates, anchorWords);
  }

  if (mode === "remediation" || mode === "weak") {
    const isRemediationMode = mode === "remediation";
    const targetIds = isRemediationMode
      ? (examRepository.getResult(examKey || SCRIPT_PHASE_EXAM_KEY)?.remediationWordIds ?? [])
      : itemId
        ? [itemId]
        : analyticsRepository.getScriptMasteryBreakdown().weakItems.map((i) => i.id);

    if (!isRemediationMode && targetIds.length === 1) {
      const singleDeck = buildSingleItemWeakDeck(targetIds[0], letters, vowels, {
        silentMode,
        writingMuted,
      });
      if (singleDeck) return singleDeck;
    }

    const questions = buildScriptRemediationDeck(targetIds, letters, vowels, {
      silentMode,
      count: 5,
    });
    return {
      lesson: {
        ...SCRIPT_LESSONS[0],
        titleNl: isRemediationMode ? "Fouten oefenen: Het schrift" : "Zwakke tekens oefenen",
      },
      steps: questions.map((question): ScriptLessonStep => ({ kind: "quiz", question })),
      introCards: [],
      questions,
      speakPrompts: [],
      writePrompts: [],
      totalQuizQuestions: questions.length,
    };
  }

  return id
    ? buildScriptLessonDeck(id, letters, vowels, {
        silentMode,
        speakingMode,
        speakingStates,
        writingMuted,
        anchorWords,
        round: (round && findScriptRound(id, round)) || undefined,
      })
    : null;
}
