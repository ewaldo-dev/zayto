import { and, asc, eq, gt, gte, inArray, lte, ne } from "drizzle-orm";
import {
  examResults,
  LessonRow,
  lessons,
  lessonWords,
  SentenceRow,
  srsCards,
  WordRow,
  words,
} from "../../../db/schema";
import { BaseRepository } from "./BaseRepository";
import { isWordLearnedForCurriculum } from "./wordQualification";
import {
  chunkArray,
  extractNormalizedWordKeys,
  queryCurriculumWordIdsUpToOrder,
  queryDialogueSentencesForLessons,
  queryEligibleKnownWordIds,
  queryFallbackDialogueSentencesForPriorLessons,
  queryLessonOrderMap,
  querySentenceSrsStates,
  querySentenceWordLinks,
} from "./lessonDialogueQueries";
import {
  isSentenceShortEnough,
  selectComprehensibleDialogueWithSource,
  SentenceSrsSummary,
  SentenceWordLink,
} from "../../../engine/dialogueSelector";
import { planAnchorGuidedBatch } from "../../../engine/anchorBatchPlanner";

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
  hasAttemptedExam: boolean;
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
  knownWordIds: string[];
  batchWordIds: string[];
  sentenceWordLinks: Record<string, SentenceWordLink[]>;
  lessonOrderById: Record<string, number>;
  anchorSentenceId: string | null;
  knownDistractorWords: WordRow[];
}

const STATUS_PRIORITY: Record<string, number> = {
  new: 1,
  learning: 2,
  review: 3,
  mastered: 4,
};

export interface LessonQueryOptions {
  /**
   * Includes parked non-path lessons (`course_part = 0`, e.g. the alphabet textbook chapters
   * at order_index 98-99). Off by default so learning-path callers never see them.
   */
  includeNonPath?: boolean;
}

export class LessonRepository extends BaseRepository {
  getById(lessonId: string): LessonRow | null {
    return this.db.select().from(lessons).where(eq(lessons.id, lessonId)).get() ?? null;
  }

  getByPhaseRange(minOrder: number, maxOrder: number, opts?: LessonQueryOptions): LessonRow[] {
    const rangeCond = and(gte(lessons.orderIndex, minOrder), lte(lessons.orderIndex, maxOrder));
    const where = opts?.includeNonPath ? rangeCond : and(rangeCond, gt(lessons.coursePart, 0));
    return this.db.select().from(lessons).where(where).orderBy(asc(lessons.orderIndex)).all();
  }

  getLatestLessonIdForPhase(minOrder: number, maxOrder: number): string {
    const phaseLessons = this.getByPhaseRange(minOrder, maxOrder);
    return phaseLessons.length > 0 ? phaseLessons[phaseLessons.length - 1].id : "";
  }

  private hasLessonWordsMapping(): boolean {
    const sample = this.db.select({ wordId: lessonWords.wordId }).from(lessonWords).limit(1).get();
    return Boolean(sample);
  }

  getAllWithProgress(opts?: LessonQueryOptions): LessonWithProgress[] {
    const baseQuery = this.db.select().from(lessons);
    const allLessons = (
      opts?.includeNonPath ? baseQuery : baseQuery.where(gt(lessons.coursePart, 0))
    )
      .orderBy(asc(lessons.orderIndex), asc(lessons.id))
      .all();

    const useJunction = this.hasLessonWordsMapping();
    const wordProgressRows = useJunction
      ? this.db
          .select({
            lessonId: lessonWords.lessonId,
            repetitions: srsCards.repetitions,
            meaningQualified: srsCards.meaningQualified,
            status: srsCards.status,
          })
          .from(lessonWords)
          .innerJoin(words, eq(words.id, lessonWords.wordId))
          .leftJoin(srsCards, eq(srsCards.itemId, words.id))
          .all()
      : this.db
          .select({
            lessonId: words.lessonId,
            repetitions: srsCards.repetitions,
            meaningQualified: srsCards.meaningQualified,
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
      const isLearned = isWordLearnedForCurriculum(r.repetitions, r.meaningQualified);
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
      const hasAttemptedExam = Boolean(exam && exam.attempts > 0);

      let chapterState: ChapterState = "upcoming";
      if (examPassed) {
        chapterState = "passed";
      } else if (
        counts.total > 0 &&
        (counts.learned >= counts.total || needsRemediation || hasAttemptedExam)
      ) {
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
        hasAttemptedExam,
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

  getDialogueSentencesForLessons(lessonIds: string[], limit?: number): SentenceRow[] {
    return queryDialogueSentencesForLessons(this.db, lessonIds, limit);
  }

  /**
   * Collects normalized vocabulary keys from eligible learned words
   * (excluding `priority_tier = 3`, enforcing `order_index <= maxOrderIndex` and
   * `repetitions >= 2` for earlier lessons when `maxOrderIndex` is provided).
   */
  getCumulativeKnownWordKeys(
    extraWords: readonly WordRow[] = [],
    maxOrderIndex?: number,
    currentLessonId?: string
  ): string[] {
    if (typeof maxOrderIndex === "number" && currentLessonId) {
      const eligibleIds = queryEligibleKnownWordIds(
        this.db,
        maxOrderIndex,
        currentLessonId,
        extraWords
      );
      if (eligibleIds.length === 0) return [];
      const eligibleWords: WordRow[] = [];
      for (const chunk of chunkArray(eligibleIds)) {
        eligibleWords.push(...this.db.select().from(words).where(inArray(words.id, chunk)).all());
      }
      return extractNormalizedWordKeys(eligibleWords);
    }

    const learnedRows = this.db
      .select({ word: words })
      .from(srsCards)
      .innerJoin(words, eq(words.id, srsCards.itemId))
      .where(
        and(
          eq(srsCards.itemType, "word"),
          gte(srsCards.repetitions, 1),
          eq(srsCards.meaningQualified, 1),
          ne(words.priorityTier, 3)
        )
      )
      .all();

    return extractNormalizedWordKeys([...learnedRows.map((r) => r.word), ...extraWords]);
  }

  getSentenceWordLinks(sentenceIds?: readonly string[]): Record<string, SentenceWordLink[]> {
    return querySentenceWordLinks(this.db, sentenceIds);
  }

  getCurriculumWordIdsUpToOrder(maxOrderIndex: number): string[] {
    return queryCurriculumWordIdsUpToOrder(this.db, maxOrderIndex);
  }

  getFallbackDialogueSentencesForPriorLessons(
    currentOrderIndex: number,
    excludeIds: ReadonlySet<string>
  ): SentenceRow[] {
    return queryFallbackDialogueSentencesForPriorLessons(this.db, currentOrderIndex, excludeIds);
  }

  getSentenceSrsStates(sentenceIds?: readonly string[]): Record<string, SentenceSrsSummary> {
    return querySentenceSrsStates(this.db, sentenceIds);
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
            meaningQualified: srsCards.meaningQualified,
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
            meaningQualified: srsCards.meaningQualified,
          })
          .from(words)
          .leftJoin(srsCards, eq(srsCards.itemId, words.id))
          .where(eq(words.lessonId, lessonId))
          .all()
          .map((row) => ({ ...row, orderIndex: 1000 }));

    const unlearned = joined
      .filter((r) => !isWordLearnedForCurriculum(r.repetitions, r.meaningQualified))
      .sort((a, b) => {
        const tierDiff = (a.word.priorityTier ?? 2) - (b.word.priorityTier ?? 2);
        if (tierDiff !== 0) return tierDiff;
        const orderDiff = (a.orderIndex ?? 1000) - (b.orderIndex ?? 1000);
        if (orderDiff !== 0) return orderDiff;
        return a.word.id.localeCompare(b.word.id);
      });

    const learned = joined
      .filter((r) => isWordLearnedForCurriculum(r.repetitions, r.meaningQualified))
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

    const dialogueSentences = this.getDialogueSentencesForLessons([lessonId]);
    const sentenceSrsStates = this.getSentenceSrsStates();
    const ownLinks = querySentenceWordLinks(
      this.db,
      dialogueSentences.map((s) => s.id)
    );
    const learnedCurrentWords = learned.map((r) => r.word);
    const priorKnownWordIds = queryEligibleKnownWordIds(
      this.db,
      lesson.orderIndex,
      lessonId,
      learnedCurrentWords
    );

    const planned = planAnchorGuidedBatch({
      unlearned,
      learned,
      priorKnownWordIds,
      dialogueSentences,
      sentenceWordLinks: ownLinks,
      sentenceSrsStates,
      baseBatchSize: batchSize,
      maxAnchorBatchSize: Math.max(batchSize, 5),
    });
    const batchWords = planned.batchWords;
    const refresherWordIds = planned.refresherWordIds;
    const anchorSentenceId = planned.anchorSentenceId;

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

    const batchWordKeys = extractNormalizedWordKeys(batchWords);
    const batchWordIds = batchWords.filter((w) => w.priorityTier !== 3).map((w) => w.id);
    const knownWordIds = Array.from(new Set([...priorKnownWordIds, ...batchWordIds]));

    // Strictly known words for Block D2 (sentence_build) distractors: batchWords + prior knownWordIds.
    const knownIdsForFetch = knownWordIds.slice(0, 80);
    const knownDistractorWords =
      knownIdsForFetch.length > 0
        ? this.db.select().from(words).where(inArray(words.id, knownIdsForFetch)).all()
        : [...batchWords];

    const hasOwnLinks = Object.keys(ownLinks).length > 0;
    const knownWordKeys = hasOwnLinks
      ? extractNormalizedWordKeys(knownDistractorWords)
      : this.getCumulativeKnownWordKeys(
          [...learnedCurrentWords, ...batchWords],
          lesson.orderIndex,
          lessonId
        );

    const ownShortCount = dialogueSentences.filter(isSentenceShortEnough).length;

    const primaryMatch =
      ownShortCount > 0
        ? selectComprehensibleDialogueWithSource(dialogueSentences, knownWordKeys, {
            knownWordIds,
            batchWordIds,
            batchWordKeys,
            sentenceWordLinks: ownLinks,
            sentenceStates: sentenceSrsStates,
            alreadyFiltered: true,
          })
        : null;

    // Load prior-lesson short sentences whenever own lesson lacks a match OR lacks 4 short options
    const needsPriorPool = !primaryMatch || ownShortCount < 4;
    const fallbackDialogueSentences = needsPriorPool
      ? this.getFallbackDialogueSentencesForPriorLessons(
          lesson.orderIndex,
          new Set(dialogueSentences.map((s) => s.id))
        )
      : [];

    const sentenceWordLinks = needsPriorPool
      ? {
          ...ownLinks,
          ...querySentenceWordLinks(
            this.db,
            fallbackDialogueSentences.map((s) => s.id)
          ),
        }
      : ownLinks;
    const lessonOrderById = queryLessonOrderMap(this.db);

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
      knownWordIds,
      batchWordIds,
      sentenceWordLinks,
      lessonOrderById,
      anchorSentenceId,
      knownDistractorWords,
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
