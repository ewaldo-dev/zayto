import { lessonRepository, wordRepository } from "../core/db/repositories";
import { shuffle } from "../core/utils/arrayUtils";
import { evaluateSentenceCoreKnowledge, isSentenceShortEnough } from "./dialogueSelector";
import { filterEligibleDialogueSentences } from "./sentenceEligibility";
import { ExamType, SentenceRow, WordRow } from "../db/schema";
import {
  findLearningPhase,
  findLearningPhaseForOrder,
  getDisplayPhaseNumber,
  phaseExamKey,
} from "./learningPathMeta";
import { readSertoAccess } from "./learningProgressReader";
import {
  buildDialogueExamOptions,
  buildQuestionForWord,
  CHAPTER_EXAM_MODALITIES,
  PHASE_EXAM_MODALITIES,
} from "../features/exam/engine/examQuestionBuilder";
import {
  type ExamScriptMode,
  planLatinQuestionTypes,
  resolveExamScriptMode,
} from "../features/exam/engine/examScriptMode";
import {
  pickRotatingItems,
  selectRotatingByChapter,
} from "../features/exam/engine/phaseExamSelection";

export type ExamPillar = "serto_reading" | "listening" | "production";

export type ExamQuestionType =
  "serto_only_to_nl" | "audio_only" | "dialogue_listen" | "nl_to_surayt_type" | "serto_tile_build";

export interface ExamOption {
  id: string;
  wordId: string;
  labelPrimary: string;
  isCorrect: boolean;
}

export type WordExamQuestionType = Exclude<ExamQuestionType, "dialogue_listen">;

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

export type ExamQuestion = WordExamQuestion | DialogueExamQuestion;

export function isDialogueExamQuestion(question: ExamQuestion): question is DialogueExamQuestion {
  return question.type === "dialogue_listen";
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

export const CHAPTER_EXAM_QUESTION_COUNT = 12;
export const CHAPTER_EXAM_TIME_LIMIT_SEC = 240;
export const PHASE_EXAM_QUESTION_COUNT = 20;
export const PHASE_EXAM_TIME_LIMIT_SEC = 420;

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

  const scriptMode = resolveExamScriptMode(readSertoAccess());
  const askedWords = shuffle(selected.slice(0, CHAPTER_EXAM_QUESTION_COUNT));
  const types = scriptMode === "latin" ? planLatinQuestionTypes(askedWords) : rotatedModalities;
  const usedOptionWordIds = new Set<string>();
  const questions = askedWords.map((word, idx) =>
    buildQuestionForWord(
      word,
      types[idx % types.length],
      distractorPool,
      usedOptionWordIds,
      idx + 1,
      scriptMode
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

  const scriptMode = resolveExamScriptMode(readSertoAccess());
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
          ...(scriptMode && { examScriptMode: scriptMode }),
        });
      }
    });
  }

  // Always fill to 20 questions by replacing any skipped dialogue slot with a word question
  const wordCount = PHASE_EXAM_QUESTION_COUNT - dialogueQuestions.length;
  const shift = (attemptNumber * 5) % wordCount;
  const rotatedModalities = [
    ...PHASE_EXAM_MODALITIES.slice(shift, wordCount),
    ...PHASE_EXAM_MODALITIES.slice(0, shift),
  ];

  const selected = selectRotatingByChapter(wordsByChapter, wordCount, attemptNumber);
  const askedWords = shuffle(selected);
  const types =
    scriptMode === "latin"
      ? planLatinQuestionTypes(askedWords, dialogueQuestions.length)
      : rotatedModalities;
  const usedOptionWordIds = new Set<string>();
  const questions: ExamQuestion[] = askedWords.map((word, idx) =>
    buildQuestionForWord(
      word,
      types[idx % types.length],
      phaseWords,
      usedOptionWordIds,
      idx + 1,
      scriptMode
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
    });
  });

  return {
    examKey: phaseExamKey(phase.id),
    examType: "phase",
    title: `Fasetoets ${getDisplayPhaseNumber(phase.id)}: ${phase.title}`,
    subtitle: `Hoofdstuk ${phase.minOrder} t/m ${phase.maxOrder}`,
    timeLimitSec: PHASE_EXAM_TIME_LIMIT_SEC,
    targetLessonId: phaseLessons[phaseLessons.length - 1].id,
    questions,
  };
}

export function buildReplacementQuestion(
  current: ExamQuestion,
  existingQuestions: ExamQuestion[],
  examType: ExamType,
  targetId: string
): WordExamQuestion {
  const usedWordIds = new Set<string>();
  for (const q of existingQuestions) {
    if (!isDialogueExamQuestion(q)) {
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
  const freshWord =
    shuffle(pool).find((w) => !usedWordIds.has(w.id)) ??
    shuffle(pool).find((w) => w.id !== currentWordId) ??
    (isDialogueExamQuestion(current) ? pool[0] : current.word);

  if (!freshWord) {
    throw new Error(`No replacement word available for exam '${examType}:${targetId}'.`);
  }

  const replacementType: WordExamQuestionType = isDialogueExamQuestion(current)
    ? "audio_only"
    : current.type;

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
