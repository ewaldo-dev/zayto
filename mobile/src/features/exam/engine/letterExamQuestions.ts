import type { AlphabetLetterItem } from "../../../core/db/repositories";
import { shuffle } from "../../../core/utils/arrayUtils";
import type { LetterExamQuestion } from "../../../engine/examEngine";
import { buildSertoToLatinQuestion } from "../../alphabet/engine/alphabetQuiz";
import type { ExamScriptMode } from "./examScriptMode";

/** Loose letters that the learner knows. A letter with too few known others to choose from is out. */
export function buildLetterExamQuestions(
  knownLetters: readonly AlphabetLetterItem[],
  count: number,
  firstSeq: number,
  examScriptMode: ExamScriptMode | undefined
): LetterExamQuestion[] {
  const questions: LetterExamQuestion[] = [];
  for (const letter of shuffle(knownLetters)) {
    if (questions.length >= count) break;
    const seq = firstSeq + questions.length;
    const quiz = buildSertoToLatinQuestion(letter, knownLetters, Math.random, seq);
    if (!quiz) continue;
    questions.push({
      id: `q_${seq}_letter_${letter.id}`,
      type: "letter_to_sound",
      pillar: "serto_reading",
      letter: { id: letter.id, serto: letter.sertoIsolated, soundNl: letter.latinChar },
      quiz,
      options: [],
      ...(examScriptMode && { examScriptMode }),
    });
  }
  return questions;
}
