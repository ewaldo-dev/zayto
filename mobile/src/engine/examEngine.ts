import { lessonRepository, wordRepository } from "../core/db/repositories";
import { shuffle } from "../core/utils/arrayUtils";
import { hasPlayableAudio } from "./audioSequenceModel";
import { evaluateSentenceCoreKnowledge, isSentenceShortEnough } from "./dialogueSelector";
import { filterEligibleDialogueSentences } from "./sentenceEligibility";
import { ExamType, SentenceRow, WordRow } from "../db/schema";
import {
  findLearningPhase,
  findLearningPhaseForOrder,
  getDisplayPhaseNumber,
  getLearningPath,
  phaseExamKey,
} from "./learningPathMeta";
import {
  CHAPTER_EXAM_QUESTION_COUNT,
  CHAPTER_EXAM_TIME_LIMIT_SEC,
  getPhaseExamSize,
  MIXED_CHAPTER_COUNTS,
  MIXED_PHASE_COUNTS,
} from "./examSize";
import { readSertoAccess } from "./learningProgressReader";
import {
  buildDialogueExamOptions,
  buildQuestionForWord,
  CHAPTER_EXAM_MODALITIES,
  PHASE_EXAM_MODALITIES,
} from "../features/exam/engine/examQuestionBuilder";
import type { AlphabetQuizQuestion } from "../features/alphabet/engine/alphabetQuiz";
import type { ExamScriptMode } from "../features/exam/engine/examScriptMode";
import {
  buildMixedQuestions,
  replaceLetterQuestion,
} from "../features/exam/engine/mixedExamBuilder";
import {
  pickRotatingItems,
  selectRotatingByChapter,
} from "../features/exam/engine/phaseExamSelection";

export type ExamPillar = "serto_reading" | "listening" | "production";

export type ExamQuestionType =
  | "serto_only_to_nl"
  | "audio_only"
  | "dialogue_listen"
  | "nl_to_surayt_type"
  | "serto_tile_build"
  | "letter_to_sound";

export interface ExamOption {
  id: string;
  wordId: string;
  labelPrimary: string;
  isCorrect: boolean;
}

export type WordExamQuestionType = Exclude<ExamQuestionType, "dialogue_listen" | "letter_to_sound">;

interface BaseExamQuestion {
  id: string;
  pillar: ExamPillar;
  options: ExamOption[];
  extraDistractorTiles?: string[];
  /** Only on a path with the script beside the conversations. */
  examScriptMode?: ExamScriptMode;
}

export interface WordExamQuestion extends BaseExamQuestion {
  type: WordExamQuestionType;
  word: WordRow;
  sentence?: SentenceRow;
}

export interface DialogueExamQuestion extends BaseExamQuestion {
  type: "dialogue_listen";
  sentence: SentenceRow;
}

/** One loose letter. It has no word, so it never books a card or a mistake to practise. */
export interface LetterExamQuestion extends BaseExamQuestion {
  type: "letter_to_sound";
  letter: { id: string; serto: string; soundNl: string };
  quiz: AlphabetQuizQuestion;
}

export type ExamQuestion = WordExamQuestion | DialogueExamQuestion | LetterExamQuestion;

export function isDialogueExamQuestion(question: ExamQuestion): question is DialogueExamQuestion {
  return question.type === "dialogue_listen";
}

export function isLetterExamQuestion(question: ExamQuestion): question is LetterExamQuestion {
  return question.type === "letter_to_sound";
}

export function isWordExamQuestion(question: ExamQuestion): question is WordExamQuestion {
  return !isDialogueExamQuestion(question) && !isLetterExamQuestion(question);
}

export interface ExamAnswer {
  questionId: string;
  wordId: string;
  pillar: ExamPillar;
  isCorrect: boolean;
  responseTimeMs: number;
  timedOut?: boolean;
}

export interface PillarScore {
  pillar: ExamPillar;
  label: string;
  correct: number;
  total: number;
  pct: number;
  passed: boolean;
  /** False when this part only counts in the total. */
  hasMinimum?: boolean;
}

export interface ExamEvaluation {
  totalCorrect: number;
  totalQuestions: number;
  totalPct: number;
  passed: boolean;
  pillarScores: PillarScore[];
  missedWordIds: string[];
  missedQuestions: ExamQuestion[];
  examScriptMode?: ExamScriptMode;
}

export interface GeneratedExam {
  examKey: string;
  examType: ExamType;
  title: string;
  subtitle: string;
  timeLimitSec: number;
  targetLessonId: string;
  questions: ExamQuestion[];
}

export {
  CHAPTER_EXAM_QUESTION_COUNT,
  CHAPTER_EXAM_TIME_LIMIT_SEC,
  PHASE_EXAM_QUESTION_COUNT,
  PHASE_EXAM_TIME_LIMIT_SEC,
} from "./examSize";

const isMixedPath = () => getLearningPath().scriptTrack === "beside";

export function generateChapterExam(lessonId: string, attemptNumber = 0): GeneratedExam | null {
  const lesson = lessonRepository.getById(lessonId);
  if (!lesson) return null;

  const chapterWords = lessonRepository.getWordsOrderedByWeakness([lessonId]);
  if (!chapterWords.length) return null;

  const spiralWords =
    lesson.orderIndex > 1 ? wordRepository.getSpiralReviewWords(lesson.orderIndex, 3) : [];

  const phase = findLearningPhaseForOrder(lesson.orderIndex);
  const phaseRange = phase ? { minOrder: phase.minOrder, maxOrder: phase.maxOrder } : null;
  const extraPool = wordRepository.getExtraPoolForLesson(lessonId, phaseRange, 40);
  const distractorPool = [...chapterWords, ...extraPool];

  const selected: WordRow[] = [];
  const selectedIds = new Set<string>();
  const addUnique = (w: WordRow) => {
    if (!selectedIds.has(w.id)) {
      selectedIds.add(w.id);
      selected.push(w);
    }
  };

  const weakCount = Math.min(6, Math.ceil(chapterWords.length * 0.5));
  for (const w of chapterWords.slice(0, weakCount)) addUnique(w);
  for (const sw of spiralWords.slice(0, 2)) {
    if (selected.length < CHAPTER_EXAM_QUESTION_COUNT) addUnique(sw);
  }
  for (const w of shuffle(chapterWords.slice(weakCount))) {
    if (selected.length >= CHAPTER_EXAM_QUESTION_COUNT) break;
    addUnique(w);
  }
  if (selected.length < CHAPTER_EXAM_QUESTION_COUNT) {
    for (const w of shuffle(distractorPool)) {
      if (selected.length >= CHAPTER_EXAM_QUESTION_COUNT) break;
      addUnique(w);
    }
  }

  const shift = (attemptNumber * 3) % CHAPTER_EXAM_MODALITIES.length;
  const rotatedModalities = [
    ...CHAPTER_EXAM_MODALITIES.slice(shift),
    ...CHAPTER_EXAM_MODALITIES.slice(0, shift),
  ];

  const usedOptionWordIds = new Set<string>();
  const questions = isMixedPath()
    ? buildMixedQuestions({
        selected: selected.slice(0, CHAPTER_EXAM_QUESTION_COUNT),
        pool: [...chapterWords.slice(0, weakCount), ...shuffle(chapterWords.slice(weakCount))],
        distractorPool,
        counts: MIXED_CHAPTER_COUNTS,
      }).questions
    : shuffle(selected.slice(0, CHAPTER_EXAM_QUESTION_COUNT)).map((word, idx) =>
        buildQuestionForWord(
          word,
          rotatedModalities[idx % rotatedModalities.length],
          distractorPool,
          usedOptionWordIds,
          idx + 1
        )
      );

  return {
    examKey: `chapter_${lessonId}`,
    examType: "chapter",
    title: `Hoofdstuktoets: les ${lesson.orderIndex}`,
    subtitle: lesson.titleNl,
    timeLimitSec: CHAPTER_EXAM_TIME_LIMIT_SEC,
    targetLessonId: lessonId,
    questions,
  };
}

export function generatePhaseExam(phaseId: number, attemptNumber = 0): GeneratedExam | null {
  const phase = findLearningPhase(phaseId);
  if (!phase) return null;

  const phaseLessons = lessonRepository.getByPhaseRange(phase.minOrder, phase.maxOrder);
  if (!phaseLessons.length) return null;

  const lessonIds = phaseLessons.map((l) => l.id);
  // A word that recurs in the phase belongs to the first chapter that teaches it.
  const seenWordIds = new Set<string>();
  const wordsByChapter = phaseLessons
    .map((lesson) =>
      wordRepository.getForLesson(lesson.id).filter((word) => {
        if (seenWordIds.has(word.id)) return false;
        seenWordIds.add(word.id);
        return true;
      })
    )
    .filter((chapterWords) => chapterWords.length > 0);
  const phaseWords = wordsByChapter.flat();
  if (!phaseWords.length) return null;

  const rawPhaseSentences = filterEligibleDialogueSentences(
    lessonRepository.getDialogueSentencesForLessons(lessonIds)
  );
  const shortPhaseSentences = rawPhaseSentences.filter(isSentenceShortEnough);
  const phaseSentenceLinks = lessonRepository.getSentenceWordLinks(
    shortPhaseSentences.map((s) => s.id)
  );
  const phaseWordIdSet = new Set(lessonRepository.getCurriculumWordIdsUpToOrder(phase.maxOrder));
  const hasAnyPhaseLinks = Object.keys(phaseSentenceLinks).length > 0;
  const phaseSentences = shortPhaseSentences.filter((sent) => {
    const links = phaseSentenceLinks[sent.id];
    if (!links || links.length === 0) return !hasAnyPhaseLinks;
    return evaluateSentenceCoreKnowledge(links, phaseWordIdSet).allCoreKnown;
  });

  const dialogueQuestions: DialogueExamQuestion[] = [];
  if (phaseSentences.length >= 4) {
    const pickedSents = pickRotatingItems(phaseSentences, 2, attemptNumber * 2);
    pickedSents.forEach((sent, idx) => {
      const options = buildDialogueExamOptions(sent, phaseSentences, 19 + idx);
      if (options.length === 4) {
        dialogueQuestions.push({
          id: `q_d_${idx}_${sent.id}`,
          type: "dialogue_listen",
          pillar: "listening",
          sentence: sent,
          options,
        });
      }
    });
  }

  // Always fill the exam by replacing any skipped dialogue slot with a word question
  const { questionCount, timeLimitSec } = getPhaseExamSize();
  const wordCount = questionCount - dialogueQuestions.length;
  const shift = (attemptNumber * 5) % wordCount;
  const rotatedModalities = [
    ...PHASE_EXAM_MODALITIES.slice(shift, wordCount),
    ...PHASE_EXAM_MODALITIES.slice(0, shift),
  ];

  const selected = selectRotatingByChapter(wordsByChapter, wordCount, attemptNumber);
  const mixed = isMixedPath()
    ? buildMixedQuestions({
        selected,
        pool: shuffle(phaseWords),
        distractorPool: phaseWords,
        counts: MIXED_PHASE_COUNTS,
        dialogueCount: dialogueQuestions.length,
        asksLetters: true,
      })
    : null;
  const usedOptionWordIds = new Set<string>();
  const questions: ExamQuestion[] =
    mixed?.questions ??
    shuffle(selected).map((word, idx) =>
      buildQuestionForWord(
        word,
        rotatedModalities[idx % rotatedModalities.length],
        phaseWords,
        usedOptionWordIds,
        idx + 1
      )
    );

  dialogueQuestions.forEach((dq, idx) => {
    const seq = questions.length + 1;
    questions.push({
      ...dq,
      id: `q_${seq}_dialogue_${dq.sentence.id}_${idx}`,
      options: dq.options.map((opt, optIdx) => ({
        ...opt,
        id: `exdopt_${seq}_${optIdx}_${opt.wordId}`,
      })),
      ...(mixed && { examScriptMode: mixed.mode }),
    });
  });

  return {
    examKey: phaseExamKey(phase.id),
    examType: "phase",
    title: `Fasetoets ${getDisplayPhaseNumber(phase.id)}: ${phase.title}`,
    subtitle: `Hoofdstuk ${phase.minOrder} t/m ${phase.maxOrder}`,
    timeLimitSec,
    targetLessonId: phaseLessons[phaseLessons.length - 1].id,
    questions,
  };
}

export function buildReplacementQuestion(
  current: ExamQuestion,
  existingQuestions: ExamQuestion[],
  examType: ExamType,
  targetId: string
): WordExamQuestion | LetterExamQuestion {
  if (isLetterExamQuestion(current)) return replaceLetterQuestion(current, existingQuestions);

  const usedWordIds = new Set<string>();
  for (const q of existingQuestions) {
    if (isWordExamQuestion(q)) {
      usedWordIds.add(q.word.id);
    }
  }

  let pool: WordRow[] = [];
  if (examType === "chapter") {
    pool = wordRepository.getForLesson(targetId);
  } else {
    const phaseId = Number(targetId);
    const phase = findLearningPhase(phaseId);
    if (phase) {
      const phaseLessons = lessonRepository.getByPhaseRange(phase.minOrder, phase.maxOrder);
      pool = lessonRepository.getWordsOrderedByWeakness(phaseLessons.map((l) => l.id));
    }
  }

  if (pool.length === 0) {
    pool = wordRepository.getDistractorPool(16);
  }
  const currentWordId = isDialogueExamQuestion(current) ? null : current.word.id;
  const replacementType: WordExamQuestionType = isDialogueExamQuestion(current)
    ? "audio_only"
    : current.type;
  // The new word must fit the same part of the exam, so the minimum of each part stays the same.
  const { isOpen } = readSertoAccess();
  const fitsPart = (word: WordRow) =>
    !current.examScriptMode ||
    (replacementType === "audio_only"
      ? hasPlayableAudio(word)
      : replacementType === "nl_to_surayt_type" || isOpen(word.suraytSerto));
  const candidates = pool.filter(fitsPart);
  const freshWord =
    shuffle(candidates).find((w) => !usedWordIds.has(w.id)) ??
    shuffle(candidates).find((w) => w.id !== currentWordId) ??
    (isDialogueExamQuestion(current) ? pool[0] : current.word);

  if (!freshWord) {
    throw new Error(`No replacement word available for exam '${examType}:${targetId}'.`);
  }

  const optionPool = pool.length > 3 ? pool : [...pool, ...wordRepository.getDistractorPool(16)];
  return buildQuestionForWord(
    freshWord,
    replacementType,
    optionPool.length > 0 ? optionPool : [freshWord],
    new Set<string>(),
    Date.now(),
    current.examScriptMode
  );
}

export { evaluateExam } from "../features/exam/engine/examEvaluator";
