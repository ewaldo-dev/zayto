import { and, asc, eq, gte, inArray, isNotNull, lt, lte, ne } from "drizzle-orm";
import {
  examResults,
  LessonRow,
  lessons,
  lessonWords,
  SentenceRow,
  sentences,
  srsCards,
  WordRow,
  words,
} from "../../../db/schema";
import { BaseRepository } from "./BaseRepository";
import { isWordLearnedForCurriculum, loadWordLogSummaryMap } from "./wordQualification";
import {
  isSentenceShortEnough,
  normalizeTokenForOverlap,
  SentenceSrsSummary,
} from "../../../engine/dialogueSelector";
import { filterEligibleDialogueSentences } from "../../../engine/sentenceEligibility";

export type ChapterState =
  "upcoming" | "in_progress" | "ready_for_exam" | "needs_remediation" | "passed";

export interface LessonWithProgress extends LessonRow {
  totalWords: number;
  learnedWords: number;
  masteredWords: number;
  progressPercent: number;
  examPassed: boolean;
  bestExamScore: number | null;
  needsRemediation: boolean;
  chapterState: ChapterState;
}

export interface LessonRoundData {
  lesson: LessonRow;
  batchWords: WordRow[];
  refresherWordIds: string[];
  distractorPool: WordRow[];
  dialogueSentences: SentenceRow[];
  fallbackDialogueSentences: SentenceRow[];
  sentenceSrsStates: Record<string, SentenceSrsSummary>;
  roundNumber: number;
  totalRounds: number;
  totalLessonWords: number;
  learnedLessonWords: number;
  knownWordKeys: string[];
  batchWordKeys: string[];
}

const STATUS_PRIORITY: Record<string, number> = {
  new: 1,
  learning: 2,
  review: 3,
  mastered: 4,
};

export class LessonRepository extends BaseRepository {
  getById(lessonId: string): LessonRow | null {
    return this.db.select().from(lessons).where(eq(lessons.id, lessonId)).get() ?? null;
  }

  getByPhaseRange(minOrder: number, maxOrder: number): LessonRow[] {
    return this.db
      .select()
      .from(lessons)
      .where(and(gte(lessons.orderIndex, minOrder), lte(lessons.orderIndex, maxOrder)))
      .orderBy(asc(lessons.orderIndex))
      .all();
  }

  getLatestLessonIdForPhase(minOrder: number, maxOrder: number): string {
    const phaseLessons = this.getByPhaseRange(minOrder, maxOrder);
    return phaseLessons.length > 0 ? phaseLessons[phaseLessons.length - 1].id : "";
  }

  private hasLessonWordsMapping(): boolean {
    const sample = this.db.select({ wordId: lessonWords.wordId }).from(lessonWords).limit(1).get();
    return Boolean(sample);
  }

  getAllWithProgress(): LessonWithProgress[] {
    const allLessons = this.db
      .select()
      .from(lessons)
      .orderBy(asc(lessons.orderIndex), asc(lessons.id))
      .all();

    const logMap = loadWordLogSummaryMap(this.db);
    const useJunction = this.hasLessonWordsMapping();
    const wordProgressRows = useJunction
      ? this.db
          .select({
            lessonId: lessonWords.lessonId,
            wordId: words.id,
            repetitions: srsCards.repetitions,
            status: srsCards.status,
          })
          .from(lessonWords)
          .innerJoin(words, eq(words.id, lessonWords.wordId))
          .leftJoin(srsCards, eq(srsCards.itemId, words.id))
          .all()
      : this.db
          .select({
            lessonId: words.lessonId,
            wordId: words.id,
            repetitions: srsCards.repetitions,
            status: srsCards.status,
          })
          .from(words)
          .leftJoin(srsCards, eq(srsCards.itemId, words.id))
          .all();

    const allExams = this.db.select().from(examResults).all();
    const examByKey = new Map(allExams.map((e) => [e.examKey, e]));

    const countsByLesson = new Map<string, { total: number; learned: number; mastered: number }>();
    for (const r of wordProgressRows) {
      if (!r.lessonId) continue;
      const cur = countsByLesson.get(r.lessonId) ?? {
        total: 0,
        learned: 0,
        mastered: 0,
      };
      cur.total += 1;
      const isLearned = isWordLearnedForCurriculum(r.repetitions, logMap.get(r.wordId));
      if (isLearned) cur.learned += 1;
      if (isLearned && r.status === "mastered") cur.mastered += 1;
      countsByLesson.set(r.lessonId, cur);
    }

    return allLessons.map((lesson) => {
      const counts = countsByLesson.get(lesson.id) ?? {
        total: 0,
        learned: 0,
        mastered: 0,
      };
      const progressPercent =
        counts.total > 0 ? Math.round((counts.learned / counts.total) * 100) : 0;
      const exam = examByKey.get(`chapter_${lesson.id}`);
      const examPassed = Boolean(exam?.passed);
      const bestExamScore = exam ? exam.bestScore : null;
      const needsRemediation = Boolean(exam?.needsRemediation);

      let chapterState: ChapterState = "upcoming";
      if (examPassed) {
        chapterState = "passed";
      } else if (counts.total > 0 && counts.learned >= counts.total) {
        chapterState = needsRemediation ? "needs_remediation" : "ready_for_exam";
      } else if (counts.learned > 0) {
        chapterState = "in_progress";
      }

      return {
        ...lesson,
        totalWords: counts.total,
        learnedWords: counts.learned,
        masteredWords: counts.mastered,
        progressPercent,
        examPassed,
        bestExamScore,
        needsRemediation,
        chapterState,
      };
    });
  }

  getWordsOrderedByWeakness(lessonIds: string[]): WordRow[] {
    if (!lessonIds.length) return [];
    const useJunction = this.hasLessonWordsMapping();
    const rawRows = useJunction
      ? this.db
          .select({
            word: words,
            lapses: srsCards.lapses,
            avgResponseMs: srsCards.avgResponseMs,
            repetitions: srsCards.repetitions,
          })
          .from(lessonWords)
          .innerJoin(words, eq(words.id, lessonWords.wordId))
          .leftJoin(srsCards, eq(srsCards.itemId, words.id))
          .where(inArray(lessonWords.lessonId, lessonIds))
          .all()
      : this.db
          .select({
            word: words,
            lapses: srsCards.lapses,
            avgResponseMs: srsCards.avgResponseMs,
            repetitions: srsCards.repetitions,
          })
          .from(words)
          .leftJoin(srsCards, eq(srsCards.itemId, words.id))
          .where(inArray(words.lessonId, lessonIds))
          .all();

    const seenIds = new Set<string>();
    const rows = rawRows.filter((r) => {
      if (seenIds.has(r.word.id)) return false;
      seenIds.add(r.word.id);
      return true;
    });

    rows.sort((a, b) => {
      const lapseDiff = (b.lapses ?? 0) - (a.lapses ?? 0);
      if (lapseDiff !== 0) return lapseDiff;
      const msDiff = (b.avgResponseMs ?? 0) - (a.avgResponseMs ?? 0);
      if (msDiff !== 0) return msDiff;
      return (a.repetitions ?? 0) - (b.repetitions ?? 0);
    });

    return rows.map((r) => r.word);
  }

  private resolveParentChapterLessonId(lessonId: string): string | null {
    const match = /^lesson_(\d{2})[b-z]_/.exec(lessonId);
    if (!match) return null;
    const prefix = `lesson_${match[1]}_`;
    const candidates = this.db.select({ id: lessons.id }).from(lessons).all();
    return candidates.find((row) => row.id.startsWith(prefix))?.id ?? null;
  }

  getDialogueSentencesForLessons(lessonIds: string[], limit?: number): SentenceRow[] {
    if (!lessonIds.length) return [];
    const rows = this.db
      .select()
      .from(sentences)
      .where(
        and(
          inArray(sentences.lessonId, lessonIds),
          isNotNull(sentences.audioUrl),
          eq(sentences.sentenceKind, "dialogue")
        )
      )
      .all();

    const valid = filterEligibleDialogueSentences(rows);
    if (valid.length > 0) {
      return typeof limit === "number" ? valid.slice(0, limit) : valid;
    }

    const parentIds = Array.from(
      new Set(
        lessonIds
          .map((id) => this.resolveParentChapterLessonId(id))
          .filter((id): id is string => Boolean(id) && !lessonIds.includes(id as string))
      )
    );
    if (!parentIds.length) return [];

    const parentRows = this.db
      .select()
      .from(sentences)
      .where(
        and(
          inArray(sentences.lessonId, parentIds),
          isNotNull(sentences.audioUrl),
          eq(sentences.sentenceKind, "dialogue")
        )
      )
      .all();
    const validParents = filterEligibleDialogueSentences(parentRows);
    return typeof limit === "number" ? validParents.slice(0, limit) : validParents;
  }

  private extractWordKeys(wordList: readonly WordRow[]): string[] {
    const keys = new Set<string>();
    for (const w of wordList) {
      const raw = w.suraytLatSearch || w.suraytLat;
      for (const part of raw.split(/[\s,.?!:;()/-]+/)) {
        const normalized = normalizeTokenForOverlap(part);
        if (normalized.length >= 2) {
          keys.add(normalized);
        }
      }
    }
    return Array.from(keys);
  }

  /**
   * Collects normalized vocabulary keys from ALL learned words across every lesson
   * (srs_cards with itemType = "word" and repetitions >= 1), merged with extraWords
   * such as the current lesson's batchWords.
   */
  getCumulativeKnownWordKeys(extraWords: readonly WordRow[] = []): string[] {
    const logMap = loadWordLogSummaryMap(this.db);
    const learnedRows = this.db
      .select({ word: words, repetitions: srsCards.repetitions })
      .from(srsCards)
      .innerJoin(words, eq(words.id, srsCards.itemId))
      .where(and(eq(srsCards.itemType, "word"), gte(srsCards.repetitions, 1)))
      .all()
      .filter((r) => isWordLearnedForCurriculum(r.repetitions, logMap.get(r.word.id)));

    return this.extractWordKeys([...learnedRows.map((r) => r.word), ...extraWords]);
  }

  /**
   * Loads short, eligible dialogue sentences from earlier lessons in curriculum order
   * (excluding sentences already in the current lesson pool) for unmastered fallback.
   */
  getFallbackDialogueSentencesForPriorLessons(
    currentOrderIndex: number,
    excludeIds: ReadonlySet<string>
  ): SentenceRow[] {
    if (currentOrderIndex <= 1) return [];
    const priorLessons = this.db
      .select({ id: lessons.id })
      .from(lessons)
      .where(lt(lessons.orderIndex, currentOrderIndex))
      .orderBy(asc(lessons.orderIndex))
      .all();
    if (!priorLessons.length) return [];

    const rows = this.db
      .select()
      .from(sentences)
      .where(
        and(
          inArray(
            sentences.lessonId,
            priorLessons.map((l) => l.id)
          ),
          isNotNull(sentences.audioUrl),
          eq(sentences.sentenceKind, "dialogue")
        )
      )
      .all();

    return filterEligibleDialogueSentences(rows).filter(
      (s) => !excludeIds.has(s.id) && isSentenceShortEnough(s)
    );
  }

  /**
   * Loads SRS summary state for dialogue sentences (itemType = "sentence").
   */
  getSentenceSrsStates(sentenceIds: readonly string[]): Record<string, SentenceSrsSummary> {
    if (!sentenceIds.length) return {};
    const rows = this.db
      .select({
        itemId: srsCards.itemId,
        status: srsCards.status,
        repetitions: srsCards.repetitions,
        lapses: srsCards.lapses,
        correctStreak: srsCards.correctStreak,
        intervalDays: srsCards.intervalDays,
      })
      .from(srsCards)
      .where(and(eq(srsCards.itemType, "sentence"), inArray(srsCards.itemId, [...sentenceIds])))
      .all();

    const map: Record<string, SentenceSrsSummary> = {};
    for (const r of rows) {
      map[r.itemId] = {
        status: r.status,
        repetitions: r.repetitions,
        lapses: r.lapses,
        correctStreak: r.correctStreak,
        intervalDays: r.intervalDays,
      };
    }
    return map;
  }

  getRoundData(lessonId: string, batchSize = 4): LessonRoundData | null {
    const lesson = this.getById(lessonId);
    if (!lesson) return null;

    const useJunction = this.hasLessonWordsMapping();
    const joined = useJunction
      ? this.db
          .select({
            word: words,
            orderIndex: lessonWords.orderIndex,
            status: srsCards.status,
            lapses: srsCards.lapses,
            avgResponseMs: srsCards.avgResponseMs,
            repetitions: srsCards.repetitions,
          })
          .from(lessonWords)
          .innerJoin(words, eq(words.id, lessonWords.wordId))
          .leftJoin(srsCards, eq(srsCards.itemId, words.id))
          .where(eq(lessonWords.lessonId, lessonId))
          .all()
      : this.db
          .select({
            word: words,
            status: srsCards.status,
            lapses: srsCards.lapses,
            avgResponseMs: srsCards.avgResponseMs,
            repetitions: srsCards.repetitions,
          })
          .from(words)
          .leftJoin(srsCards, eq(srsCards.itemId, words.id))
          .where(eq(words.lessonId, lessonId))
          .all()
          .map((row) => ({ ...row, orderIndex: 1000 }));

    const logMap = loadWordLogSummaryMap(
      this.db,
      joined.map((r) => r.word.id)
    );

    const unlearned = joined
      .filter((r) => !isWordLearnedForCurriculum(r.repetitions, logMap.get(r.word.id)))
      .sort((a, b) => {
        const tierDiff = (a.word.priorityTier ?? 2) - (b.word.priorityTier ?? 2);
        if (tierDiff !== 0) return tierDiff;
        const orderDiff = (a.orderIndex ?? 1000) - (b.orderIndex ?? 1000);
        if (orderDiff !== 0) return orderDiff;
        return a.word.id.localeCompare(b.word.id);
      });

    const learned = joined
      .filter((r) => isWordLearnedForCurriculum(r.repetitions, logMap.get(r.word.id)))
      .sort((a, b) => {
        const pA = STATUS_PRIORITY[a.status ?? "learning"] ?? 4;
        const pB = STATUS_PRIORITY[b.status ?? "learning"] ?? 4;
        if (pA !== pB) return pA - pB;
        const lapseDiff = (b.lapses ?? 0) - (a.lapses ?? 0);
        if (lapseDiff !== 0) return lapseDiff;
        const msDiff = (b.avgResponseMs ?? 0) - (a.avgResponseMs ?? 0);
        if (msDiff !== 0) return msDiff;
        const repDiff = (a.repetitions ?? 0) - (b.repetitions ?? 0);
        if (repDiff !== 0) return repDiff;
        const tierDiff = (a.word.priorityTier ?? 2) - (b.word.priorityTier ?? 2);
        if (tierDiff !== 0) return tierDiff;
        const orderDiff = (a.orderIndex ?? 1000) - (b.orderIndex ?? 1000);
        if (orderDiff !== 0) return orderDiff;
        return a.word.id.localeCompare(b.word.id);
      });

    const allLessonWords = [...unlearned, ...learned].map((r) => r.word);
    const totalLessonWords = allLessonWords.length;
    const learnedLessonWords = learned.length;

    const selectedNew = unlearned.slice(0, batchSize);
    const neededRefreshers = Math.max(0, batchSize - selectedNew.length);
    const paddedLearned = learned.slice(0, neededRefreshers);
    const batchWords = [...selectedNew, ...paddedLearned].map((r) => r.word);
    const refresherWordIds = paddedLearned.map((r) => r.word.id);

    let distractorPool = [...allLessonWords];

    if (distractorPool.length < 6) {
      const extraRows = this.db
        .select()
        .from(words)
        .where(and(ne(words.lessonId, lessonId), eq(words.cefrLevel, lesson.cefrLevel)))
        .limit(12)
        .all();
      distractorPool = [...distractorPool, ...extraRows];
    }

    const totalRounds = Math.max(1, Math.ceil(totalLessonWords / batchSize));
    const roundNumber = Math.min(totalRounds, Math.floor(learnedLessonWords / batchSize) + 1);

    const dialogueSentences = this.getDialogueSentencesForLessons([lessonId]);
    const ownSentenceIds = new Set(dialogueSentences.map((s) => s.id));
    const fallbackDialogueSentences = this.getFallbackDialogueSentencesForPriorLessons(
      lesson.orderIndex,
      ownSentenceIds
    );
    const allDialogueIds = [
      ...dialogueSentences.map((s) => s.id),
      ...fallbackDialogueSentences.map((s) => s.id),
    ];
    const sentenceSrsStates = this.getSentenceSrsStates(allDialogueIds);
    const batchWordKeys = this.extractWordKeys(batchWords);
    const knownWordKeys = this.getCumulativeKnownWordKeys([
      ...learned.map((r) => r.word),
      ...batchWords,
    ]);

    return {
      lesson,
      batchWords,
      refresherWordIds,
      distractorPool,
      dialogueSentences,
      fallbackDialogueSentences,
      sentenceSrsStates,
      roundNumber,
      totalRounds,
      totalLessonWords,
      learnedLessonWords,
      knownWordKeys,
      batchWordKeys,
    };
  }

  getRefreshWords(lessonId: string, limit = 8): { words: WordRow[]; pool: WordRow[] } {
    const useJunction = this.hasLessonWordsMapping();
    const joined = useJunction
      ? this.db
          .select({
            word: words,
            lapses: srsCards.lapses,
            nextReviewAt: srsCards.nextReviewAt,
            repetitions: srsCards.repetitions,
          })
          .from(lessonWords)
          .innerJoin(words, eq(words.id, lessonWords.wordId))
          .leftJoin(srsCards, eq(srsCards.itemId, words.id))
          .where(eq(lessonWords.lessonId, lessonId))
          .all()
      : this.db
          .select({
            word: words,
            lapses: srsCards.lapses,
            nextReviewAt: srsCards.nextReviewAt,
            repetitions: srsCards.repetitions,
          })
          .from(words)
          .leftJoin(srsCards, eq(srsCards.itemId, words.id))
          .where(eq(words.lessonId, lessonId))
          .all();

    joined.sort((a, b) => {
      const lapseDiff = (b.lapses ?? 0) - (a.lapses ?? 0);
      if (lapseDiff !== 0) return lapseDiff;
      const nextDiff = (a.nextReviewAt ?? 0) - (b.nextReviewAt ?? 0);
      if (nextDiff !== 0) return nextDiff;
      return (a.repetitions ?? 0) - (b.repetitions ?? 0);
    });

    const all = joined.map((r) => r.word);
    return {
      words: all.slice(0, limit),
      pool: all,
    };
  }
}
