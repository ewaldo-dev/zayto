import { and, asc, eq, gte, inArray, like, lte, ne, sql } from "drizzle-orm";
import {
  examResults,
  LessonRow,
  lessons,
  lessonWords,
  SentenceRow,
  srsCards,
  studyMilestones,
  WordRow,
  words,
} from "../../../db/schema";
import { BaseRepository } from "./BaseRepository";
import { ACTIVE_LEARNED_WORD_WHERE, queryStrongWordMastery } from "./srsCardQueries";
import { isWordLearnedForCurriculum } from "./wordQualification";
import {
  chunkArray,
  extractNormalizedWordKeys,
  queryCurriculumWordIdsUpToOrder,
  queryDialogueSentencesForLessons,
  queryEligibleKnownWordIds,
  queryFallbackDialogueSentencesForPriorLessons,
  queryLessonOrderMap,
  querySentencePracticeStates,
  querySentenceWordLinks,
} from "./lessonDialogueQueries";
import {
  activePathLessonCondition,
  hasLessonWordsMapping,
  partitionAndSortRoundWords,
  queryExtraWordPool,
  queryLessonWordProgress,
  queryRefreshWordsWithSrs,
  queryRoundWordsWithSrs,
  queryWordsOrderedByWeakness,
  wordSrsJoinCondition,
} from "./lessonWordQueries";
import {
  isSentenceShortEnough,
  selectComprehensibleDialogueWithSource,
  SentencePracticeSummary,
  SentenceWordLink,
} from "../../../engine/dialogueSelector";
import { planAnchorGuidedBatch } from "../../../engine/anchorBatchPlanner";
import {
  CHAPTER_RESUMED_MILESTONE_PREFIX,
  deriveChapterState,
  type ChapterState,
} from "../../../engine/chapterStateModel";
import { findLearningPhaseForOrder } from "../../../engine/learningPathMeta";

export type { ChapterState } from "../../../engine/chapterStateModel";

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
  /** Started again after its phase exam skipped it. Only has meaning in a passed phase. */
  isResumed: boolean;
}

export interface LessonRoundData {
  lesson: LessonRow;
  batchWords: WordRow[];
  refresherWordIds: string[];
  distractorPool: WordRow[];
  dialogueSentences: SentenceRow[];
  fallbackDialogueSentences: SentenceRow[];
  sentencePracticeStates: Record<string, SentencePracticeSummary>;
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
    const where = opts?.includeNonPath ? rangeCond : and(rangeCond, activePathLessonCondition());
    return this.db.select().from(lessons).where(where).orderBy(asc(lessons.orderIndex)).all();
  }

  getLatestLessonIdForPhase(minOrder: number, maxOrder: number): string {
    const phaseLessons = this.getByPhaseRange(minOrder, maxOrder);
    return phaseLessons.length > 0 ? phaseLessons[phaseLessons.length - 1].id : "";
  }

  /**
   * Lightweight active lesson lookup for the dictionary: avoids hydrating all
   * lesson-word SRS rows via `getAllWithProgress()`.
   */
  getActivePathLessonOrderIndex(): number | null {
    const pathLessons = this.db
      .select({ id: lessons.id, orderIndex: lessons.orderIndex })
      .from(lessons)
      .where(activePathLessonCondition())
      .orderBy(asc(lessons.orderIndex), asc(lessons.id))
      .all();
    if (pathLessons.length === 0) return null;

    const countsByLesson = new Map<string, { total: number; learned: number }>();
    const countRows = hasLessonWordsMapping(this.db)
      ? this.db
          .select({
            lessonId: lessonWords.lessonId,
            total: sql<number>`count(*)`,
            learned: sql<number>`coalesce(sum(case when ${ACTIVE_LEARNED_WORD_WHERE} then 1 else 0 end), 0)`,
          })
          .from(lessonWords)
          .innerJoin(words, eq(words.id, lessonWords.wordId))
          .innerJoin(lessons, eq(lessons.id, lessonWords.lessonId))
          .leftJoin(srsCards, wordSrsJoinCondition())
          .where(activePathLessonCondition())
          .groupBy(lessonWords.lessonId)
          .all()
      : this.db
          .select({
            lessonId: words.lessonId,
            total: sql<number>`count(*)`,
            learned: sql<number>`coalesce(sum(case when ${ACTIVE_LEARNED_WORD_WHERE} then 1 else 0 end), 0)`,
          })
          .from(words)
          .innerJoin(lessons, eq(lessons.id, words.lessonId))
          .leftJoin(srsCards, wordSrsJoinCondition())
          .where(activePathLessonCondition())
          .groupBy(words.lessonId)
          .all();
    for (const row of countRows) {
      if (!row.lessonId) continue;
      countsByLesson.set(row.lessonId, {
        total: Number(row.total),
        learned: Number(row.learned),
      });
    }

    const examByKey = new Map(
      this.db
        .select({
          examKey: examResults.examKey,
          passed: examResults.passed,
          needsRemediation: examResults.needsRemediation,
          attempts: examResults.attempts,
        })
        .from(examResults)
        .all()
        .map((exam) => [exam.examKey, exam])
    );

    const states = pathLessons.flatMap((lesson) => {
      const phase = findLearningPhaseForOrder(lesson.orderIndex);
      if (phase && examByKey.get(`phase_${phase.id}`)?.passed) return [];
      const counts = countsByLesson.get(lesson.id);
      if (!counts || counts.total === 0) return [];
      const exam = examByKey.get(`chapter_${lesson.id}`);
      const chapterState = deriveChapterState({
        totalWords: counts.total,
        learnedWords: counts.learned,
        examPassed: Boolean(exam?.passed),
        needsRemediation: Boolean(exam?.needsRemediation),
        hasAttemptedExam: Boolean(exam && exam.attempts > 0),
      });
      return [{ orderIndex: lesson.orderIndex, chapterState }];
    });

    const inProgress = states.find(
      (lesson) =>
        lesson.chapterState === "in_progress" ||
        lesson.chapterState === "ready_for_exam" ||
        lesson.chapterState === "needs_remediation"
    );
    if (inProgress) return inProgress.orderIndex;
    const firstUnpassed = states.find((lesson) => lesson.chapterState !== "passed");
    return firstUnpassed ? firstUnpassed.orderIndex : null;
  }

  getAllWithProgress(opts?: LessonQueryOptions): LessonWithProgress[] {
    const baseQuery = this.db.select().from(lessons);
    const allLessons = (
      opts?.includeNonPath ? baseQuery : baseQuery.where(activePathLessonCondition())
    )
      .orderBy(asc(lessons.orderIndex), asc(lessons.id))
      .all();

    const useJunction = hasLessonWordsMapping(this.db);
    const wordProgressRows = queryLessonWordProgress(this.db, useJunction);
    const strongMastery = queryStrongWordMastery(this.db, Date.now());

    const allExams = this.db.select().from(examResults).all();
    const examByKey = new Map(allExams.map((e) => [e.examKey, e]));
    const resumedKeys = new Set(
      this.db
        .select({ key: studyMilestones.key })
        .from(studyMilestones)
        .where(like(studyMilestones.key, `${CHAPTER_RESUMED_MILESTONE_PREFIX}%`))
        .all()
        .map((row) => row.key)
    );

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
      if (isLearned && strongMastery.get(r.wordId) === "mastered") cur.mastered += 1;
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
      const chapterState = deriveChapterState({
        totalWords: counts.total,
        learnedWords: counts.learned,
        examPassed,
        needsRemediation,
        hasAttemptedExam,
      });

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
        isResumed: resumedKeys.has(`${CHAPTER_RESUMED_MILESTONE_PREFIX}${lesson.id}`),
      };
    });
  }

  getWordsOrderedByWeakness(lessonIds: string[]): WordRow[] {
    if (!lessonIds.length) return [];
    return queryWordsOrderedByWeakness(this.db, lessonIds, hasLessonWordsMapping(this.db));
  }

  getDialogueSentencesForLessons(lessonIds: string[], limit?: number): SentenceRow[] {
    return queryDialogueSentencesForLessons(this.db, lessonIds, limit);
  }

  /**
   * Collects normalized vocabulary keys from eligible learned words
   * (excluding `priority_tier = 3`, enforcing `order_index <= maxOrderIndex` and
   * two correct answers, the last answer included, for earlier lessons when `maxOrderIndex` is provided).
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
      .where(and(ACTIVE_LEARNED_WORD_WHERE, ne(words.priorityTier, 3)))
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

  getSentencePracticeStates(): Record<string, SentencePracticeSummary> {
    return querySentencePracticeStates(this.db);
  }

  getRoundData(lessonId: string, batchSize = 4): LessonRoundData | null {
    const lesson = this.getById(lessonId);
    if (!lesson) return null;

    const joined = queryRoundWordsWithSrs(this.db, lessonId, hasLessonWordsMapping(this.db));
    const { unlearned, learned } = partitionAndSortRoundWords(joined);

    const allLessonWords = [...unlearned, ...learned].map((r) => r.word);
    const totalLessonWords = allLessonWords.length;
    const learnedLessonWords = learned.length;

    const dialogueSentences = this.getDialogueSentencesForLessons([lessonId]);
    const sentencePracticeStates = this.getSentencePracticeStates();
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
      sentencePracticeStates,
      baseBatchSize: batchSize,
      maxAnchorBatchSize: Math.max(batchSize, 5),
    });
    const batchWords = planned.batchWords;
    const refresherWordIds = planned.refresherWordIds;
    const anchorSentenceId = planned.anchorSentenceId;

    let distractorPool = [...allLessonWords];

    if (distractorPool.length < 6) {
      const phase = findLearningPhaseForOrder(lesson.orderIndex);
      const extraRows = queryExtraWordPool(this.db, {
        excludeLessonId: lessonId,
        phaseRange: phase ? { minOrder: phase.minOrder, maxOrder: phase.maxOrder } : null,
        limit: 12,
      });
      distractorPool = [...distractorPool, ...extraRows];
    }

    const totalRounds = Math.max(1, Math.ceil(totalLessonWords / batchSize));
    const roundNumber = Math.min(totalRounds, Math.floor(learnedLessonWords / batchSize) + 1);

    const batchWordKeys = extractNormalizedWordKeys(batchWords);
    const batchWordIds = batchWords.filter((w) => w.priorityTier !== 3).map((w) => w.id);
    // Keep current-round batchWordIds first so the 80-word distractor cap never drops them.
    const knownWordIds = Array.from(new Set([...batchWordIds, ...priorKnownWordIds]));

    // Strictly known words for Block D2 (sentence_build) distractors: batchWords + prior knownWordIds.
    const knownIdsForFetch = knownWordIds.slice(0, 80);
    const knownDistractorWords =
      knownIdsForFetch.length > 0
        ? this.db.select().from(words).where(inArray(words.id, knownIdsForFetch)).all()
        : [...batchWords];

    const hasOwnLinks = Object.keys(ownLinks).length > 0;
    let knownWordKeys: string[];
    if (hasOwnLinks) {
      if (knownWordIds.length <= knownIdsForFetch.length) {
        knownWordKeys = extractNormalizedWordKeys(knownDistractorWords);
      } else {
        const allKnownWords: WordRow[] = [];
        for (const chunk of chunkArray(knownWordIds)) {
          allKnownWords.push(...this.db.select().from(words).where(inArray(words.id, chunk)).all());
        }
        knownWordKeys = extractNormalizedWordKeys(allKnownWords);
      }
    } else {
      knownWordKeys = this.getCumulativeKnownWordKeys(
        [...learnedCurrentWords, ...batchWords],
        lesson.orderIndex,
        lessonId
      );
    }

    const ownShortCount = dialogueSentences.filter(isSentenceShortEnough).length;

    const primaryMatch =
      ownShortCount > 0
        ? selectComprehensibleDialogueWithSource(dialogueSentences, knownWordKeys, {
            knownWordIds,
            batchWordIds,
            batchWordKeys,
            sentenceWordLinks: ownLinks,
            sentenceStates: sentencePracticeStates,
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
      sentencePracticeStates,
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
    const all = queryRefreshWordsWithSrs(this.db, lessonId, hasLessonWordsMapping(this.db)).map(
      (r) => r.word
    );
    return {
      words: all.slice(0, limit),
      pool: all,
    };
  }
}
