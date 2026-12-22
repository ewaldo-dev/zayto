import { lessonRepository, wordRepository } from "../core/db/repositories";
import { shuffle } from "../core/utils/arrayUtils";
import {
  buildLengthMatchedDialogueOptions,
  evaluateSentenceCoreKnowledge,
  isSentenceShortEnough,
  MAX_DISTRACTOR_WORD_DELTA,
} from "./dialogueSelector";
import { filterEligibleDialogueSentences } from "./sentenceEligibility";
import { ExamType, SentenceRow, WordRow } from "../db/schema";
import { isPathLesson, LEARNING_PHASES } from "./learningPathMeta";
import {
  buildSertoTileChunks,
  pickPhonologicalDistractors,
  splitSertoGraphemes,
} from "./suraytLinguistics";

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

function buildExamOptions(
  target: WordRow,
  pool: WordRow[],
  usePhonological: boolean,
  usedOptionWordIds: Set<string>,
  qSeq: number
): ExamOption[] {
  const unusedPool = pool.filter((w) => w.id !== target.id && !usedOptionWordIds.has(w.id));
  const effectivePool = unusedPool.length >= 6 ? unusedPool : pool;

  let distractors: WordRow[] = [];
  if (usePhonological) {
    distractors = pickPhonologicalDistractors(target, effectivePool, 3);
  } else {
    const targetNl = target.translationNl.trim().toLowerCase();
    const targetLat = target.suraytLat.trim().toLowerCase();
    const seenNl = new Set<string>([targetNl]);
    const seenLat = new Set<string>([targetLat]);

    const candidates = shuffle(effectivePool).sort((a, b) => {
      const posA = a.partOfSpeech && a.partOfSpeech === target.partOfSpeech ? 1 : 0;
      const posB = b.partOfSpeech && b.partOfSpeech === target.partOfSpeech ? 1 : 0;
      if (posB !== posA) return posB - posA;
      const lenDiffA = Math.abs(a.translationNl.length - target.translationNl.length);
      const lenDiffB = Math.abs(b.translationNl.length - target.translationNl.length);
      return lenDiffA - lenDiffB;
    });

    for (const c of candidates) {
      if (c.id === target.id) continue;
      const nlKey = c.translationNl.trim().toLowerCase();
      const latKey = c.suraytLat.trim().toLowerCase();
      if (!nlKey || !latKey || seenNl.has(nlKey) || seenLat.has(latKey)) continue;
      seenNl.add(nlKey);
      seenLat.add(latKey);
      distractors.push(c);
      if (distractors.length === 3) break;
    }
  }

  if (distractors.length < 3) {
    const seenIds = new Set([target.id, ...distractors.map((d) => d.id)]);
    const seenNl = new Set([
      target.translationNl.trim().toLowerCase(),
      ...distractors.map((d) => d.translationNl.trim().toLowerCase()),
    ]);
    for (const c of shuffle(pool)) {
      if (seenIds.has(c.id)) continue;
      const nlKey = c.translationNl.trim().toLowerCase();
      if (!nlKey || seenNl.has(nlKey)) continue;
      seenIds.add(c.id);
      seenNl.add(nlKey);
      distractors.push(c);
      if (distractors.length === 3) break;
    }
  }

  for (const d of distractors) usedOptionWordIds.add(d.id);
  usedOptionWordIds.add(target.id);

  return shuffle([target, ...distractors]).map((w, idx) => ({
    id: `exopt_${qSeq}_${idx}_${w.id}`,
    wordId: w.id,
    labelPrimary: w.translationNl,
    isCorrect: w.id === target.id,
  }));
}

function buildDialogueExamOptions(
  target: SentenceRow,
  allSentences: SentenceRow[],
  qSeq: number
): ExamOption[] {
  return buildLengthMatchedDialogueOptions(
    target,
    allSentences,
    `exdopt_${qSeq}`,
    true,
    MAX_DISTRACTOR_WORD_DELTA
  );
}

function pickExtraSertoDistractorTiles(target: WordRow, pool: WordRow[], count = 2): string[] {
  const targetChunks = buildSertoTileChunks(target.suraytSerto);
  const targetRawSet = new Set(targetChunks.map((c) => c.raw));
  const wantSingle = splitSertoGraphemes(target.suraytSerto).length <= 4;

  const extras: string[] = [];
  for (const cand of shuffle(pool)) {
    if (cand.id === target.id) continue;
    const candChunks = buildSertoTileChunks(cand.suraytSerto);
    for (const chunk of shuffle(candChunks)) {
      const chunkLen = splitSertoGraphemes(chunk.raw).length;
      if (wantSingle && chunkLen > 1) continue;
      if (!wantSingle && chunkLen < 2 && candChunks.length > 2) continue;
      if (targetRawSet.has(chunk.raw) || extras.includes(chunk.raw)) continue;
      extras.push(chunk.raw);
      if (extras.length >= count) return extras;
    }
  }

  for (const cand of shuffle(pool)) {
    if (cand.id === target.id) continue;
    for (const chunk of buildSertoTileChunks(cand.suraytSerto)) {
      if (!targetRawSet.has(chunk.raw) && !extras.includes(chunk.raw)) {
        extras.push(chunk.raw);
        if (extras.length >= count) return extras;
      }
    }
  }
  return extras;
}

function buildQuestionForWord(
  word: WordRow,
  desiredType: WordExamQuestionType,
  pool: WordRow[],
  usedOptionWordIds: Set<string>,
  qSeq: number
): WordExamQuestion {
  let type: WordExamQuestionType = desiredType;
  const graphemes = splitSertoGraphemes(word.suraytSerto);

  if (type === "serto_tile_build" && (graphemes.length < 2 || graphemes.length > 9)) {
    type = "nl_to_surayt_type";
  }
  if (type === "audio_only" && !word.audioUrl) {
    type = "serto_only_to_nl";
  }

  if (type === "serto_tile_build") {
    return {
      id: `q_${qSeq}_${type}_${word.id}`,
      type,
      pillar: "production",
      word,
      options: [],
      extraDistractorTiles: pickExtraSertoDistractorTiles(word, pool, 2),
    };
  }

  if (type === "nl_to_surayt_type") {
    return {
      id: `q_${qSeq}_${type}_${word.id}`,
      type,
      pillar: "production",
      word,
      options: [],
    };
  }

  const isAudio = type === "audio_only";
  return {
    id: `q_${qSeq}_${type}_${word.id}`,
    type,
    pillar: isAudio ? "listening" : "serto_reading",
    word,
    options: buildExamOptions(word, pool, isAudio, usedOptionWordIds, qSeq),
  };
}

export function generateChapterExam(lessonId: string, attemptNumber = 0): GeneratedExam | null {
  const lesson = lessonRepository.getById(lessonId);
  if (!lesson) return null;

  const chapterWords = lessonRepository.getWordsOrderedByWeakness([lessonId]);
  if (!chapterWords.length) return null;

  const spiralWords =
    lesson.orderIndex > 1 ? wordRepository.getSpiralReviewWords(lesson.orderIndex, 3) : [];

  const extraPool = wordRepository.getExtraPoolByCefr(lessonId, lesson.cefrLevel, 40);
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
    if (selected.length < 12) addUnique(sw);
  }
  for (const w of shuffle(chapterWords.slice(weakCount))) {
    if (selected.length >= 12) break;
    addUnique(w);
  }
  if (selected.length < 12) {
    for (const w of shuffle(distractorPool)) {
      if (selected.length >= 12) break;
      addUnique(w);
    }
  }

  const baseModalities: WordExamQuestionType[] = [
    "serto_only_to_nl",
    "audio_only",
    "nl_to_surayt_type",
    "serto_tile_build",
    "serto_only_to_nl",
    "audio_only",
    "nl_to_surayt_type",
    "serto_tile_build",
    "serto_only_to_nl",
    "audio_only",
    "nl_to_surayt_type",
    "serto_tile_build",
  ];

  const shift = (attemptNumber * 3) % baseModalities.length;
  const rotatedModalities = [...baseModalities.slice(shift), ...baseModalities.slice(0, shift)];

  const usedOptionWordIds = new Set<string>();
  const questions = shuffle(selected.slice(0, 12)).map((word, idx) =>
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
    timeLimitSec: 240,
    targetLessonId: lessonId,
    questions,
  };
}

export function generatePhaseExam(phaseId: number, attemptNumber = 0): GeneratedExam | null {
  const phase = LEARNING_PHASES.find((p) => p.id === phaseId);
  if (!phase) return null;

  const phaseLessons = lessonRepository
    .getByPhaseRange(phase.minOrder, phase.maxOrder)
    .filter((l) => isPathLesson(l.id));
  if (!phaseLessons.length) return null;

  const lessonIds = phaseLessons.map((l) => l.id);
  const phaseWords = lessonRepository.getWordsOrderedByWeakness(lessonIds);
  if (!phaseWords.length) return null;

  const selected: WordRow[] = [];
  const selectedIds = new Set<string>();
  const addUnique = (w: WordRow) => {
    if (!selectedIds.has(w.id)) {
      selectedIds.add(w.id);
      selected.push(w);
    }
  };

  for (const w of phaseWords.slice(0, 8)) addUnique(w);
  for (const lid of lessonIds) {
    const perLesson = shuffle(phaseWords.filter((w) => w.lessonId === lid));
    for (const w of perLesson.slice(0, 3)) {
      if (selected.length < 20) addUnique(w);
    }
  }
  for (const w of shuffle(phaseWords)) {
    if (selected.length >= 20) break;
    addUnique(w);
  }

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
    const pickedSents = shuffle(phaseSentences).slice(0, 2);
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

  // Always fill to 20 questions by replacing any skipped dialogue slot with a word question
  const wordCount = Math.max(0, 20 - dialogueQuestions.length);
  const baseModalities: WordExamQuestionType[] = [
    "serto_only_to_nl",
    "audio_only",
    "nl_to_surayt_type",
    "serto_tile_build",
    "nl_to_surayt_type",
    "serto_only_to_nl",
    "audio_only",
    "serto_tile_build",
    "nl_to_surayt_type",
    "serto_tile_build",
    "serto_only_to_nl",
    "audio_only",
    "nl_to_surayt_type",
    "serto_tile_build",
    "nl_to_surayt_type",
    "serto_only_to_nl",
    "audio_only",
    "serto_tile_build",
    "audio_only",
    "nl_to_surayt_type",
  ];

  const shift = wordCount > 0 ? (attemptNumber * 5) % wordCount : 0;
  const rotatedModalities = [
    ...baseModalities.slice(shift, wordCount),
    ...baseModalities.slice(0, shift),
  ];

  const usedOptionWordIds = new Set<string>();
  const questions: ExamQuestion[] = shuffle(selected.slice(0, wordCount)).map((word, idx) =>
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
    });
  });

  return {
    examKey: `phase_${phase.id}`,
    examType: "phase",
    title: `Fasetoets ${phase.id}: ${phase.title}`,
    subtitle: `Hoofdstuk ${phase.minOrder} t/m ${phase.maxOrder} (${phase.cefrLabel})`,
    timeLimitSec: 420,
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
    const phase = LEARNING_PHASES.find((p) => p.id === phaseId);
    if (phase) {
      const phaseLessons = lessonRepository
        .getByPhaseRange(phase.minOrder, phase.maxOrder)
        .filter((l) => isPathLesson(l.id));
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
    Date.now()
  );
}

export { evaluateExam } from "../features/exam/engine/examEvaluator";
