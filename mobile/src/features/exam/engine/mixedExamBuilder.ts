import { alphabetRepository } from "../../../core/db/repositories";
import { shuffle } from "../../../core/utils/arrayUtils";
import type { WordRow } from "../../../db/schema";
import type { ExamQuestion, LetterExamQuestion } from "../../../engine/examEngine";
import { readSertoAccess } from "../../../engine/learningProgressReader";
import { buildQuestionForWord } from "./examQuestionBuilder";
import type { ExamScriptMode } from "./examScriptMode";
import { buildLetterExamQuestions } from "./letterExamQuestions";
import { type ExamPillarCounts, planMixedExam } from "./mixedExamPlan";

/** Loose letters in a phase exam, until the script exam has tested them all. */
const MAX_LOOSE_LETTERS = 2;

interface MixedQuestionsInput {
  selected: readonly WordRow[];
  pool: readonly WordRow[];
  distractorPool: WordRow[];
  counts: ExamPillarCounts;
  dialogueCount?: number;
  asksLetters?: boolean;
}

/** The questions of an exam that mixes reading Serto with listening and making words. */
export function buildMixedQuestions({
  selected,
  pool,
  distractorPool,
  counts,
  dialogueCount = 0,
  asksLetters = false,
}: MixedQuestionsInput): { mode: ExamScriptMode; questions: ExamQuestion[] } {
  const access = readSertoAccess();
  const knownLetters =
    asksLetters && !access.isScriptExamPassed && access.learnedLetters
      ? alphabetRepository
          .getAllLetters("syriac")
          .filter((letter) => access.learnedLetters!.has(letter.orderSyriac))
      : [];
  const letterQuestions = buildLetterExamQuestions(
    knownLetters,
    MAX_LOOSE_LETTERS,
    counts.total + 1,
    "mixed"
  );
  const plan = planMixedExam({
    selected,
    pool,
    isOpen: access.isOpen,
    counts,
    dialogueCount,
    letterCount: letterQuestions.length,
    buildsInSerto: access.isScriptExamPassed && access.goal === "read_write",
  });
  const usedOptionWordIds = new Set<string>();
  const readablePool = distractorPool.filter((word) => access.isOpen(word.suraytSerto));
  const wordQuestions = shuffle(plan.questions).map(({ word, type }, idx) =>
    buildQuestionForWord(
      word,
      type,
      type === "serto_tile_build" ? readablePool : distractorPool,
      usedOptionWordIds,
      idx + 1,
      plan.mode
    )
  );
  return {
    mode: plan.mode,
    questions: shuffle([...wordQuestions, ...letterQuestions.slice(0, plan.letterCount)]),
  };
}

/** Another loose letter that the learner knows, or the same one when there is none. */
export function replaceLetterQuestion(
  current: LetterExamQuestion,
  existingQuestions: readonly ExamQuestion[]
): LetterExamQuestion {
  const { learnedLetters } = readSertoAccess();
  const usedIds = new Set(
    existingQuestions.flatMap((question) =>
      question.type === "letter_to_sound" ? [question.letter.id] : []
    )
  );
  const known = alphabetRepository
    .getAllLetters("syriac")
    .filter((letter) => learnedLetters?.has(letter.orderSyriac));
  const options = buildLetterExamQuestions(known, known.length, Date.now(), current.examScriptMode);
  return options.find((question) => !usedIds.has(question.letter.id)) ?? current;
}
