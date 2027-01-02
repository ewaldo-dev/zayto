import { and, asc, eq, inArray, isNotNull } from "drizzle-orm";
import { appMeta, examResults, lessons, srsCards, words, WordRow } from "../../../db/schema";
import {
  findLearningPhase,
  getLearningPath,
  isChapterLeftBehind,
  parsePhaseExamKey,
} from "../../../engine/learningPathMeta";
import {
  applyCheckAnswer,
  CheckAnswer,
  findRecommendedLessonIds,
  parseSkippedCheckState,
  SkippedCheckCandidate,
  SkippedCheckState,
} from "../../../engine/skippedCheckModel";
import { SKIPPED_CHECK_META_KEY } from "../../backup/progressBackupModel";
import { toLocalIsoDate } from "../../utils/localDate";
import { BaseRepository } from "./BaseRepository";
import { LearningStartRepository } from "./LearningStartRepository";
import { chunkArray } from "./lessonDialogueQueries";
import { queryResumedLessonIds } from "./lessonProgressCounts";
import {
  activePathLessonCondition,
  hasLessonWordsMapping,
  queryLessonWordProgress,
} from "./lessonWordQueries";

export type SkippedWordCandidate = SkippedCheckCandidate & { word: WordRow };

/**
 * Drizzle ORM repository for the check of skipped words in ordinary lessons (ADR-025): which words
 * can be asked, and the answers so far in one `app_meta` row that travels with the backup.
 */
export class SkippedCheckRepository extends BaseRepository {
  public readState(): SkippedCheckState {
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, SKIPPED_CHECK_META_KEY))
      .get();
    return parseSkippedCheckState(row?.value);
  }

  /** Returns whether the answer must also be booked on the SRS card. */
  public recordAnswer(answer: Omit<CheckAnswer, "todayIso">, nowMs = Date.now()): boolean {
    const todayIso = toLocalIsoDate(new Date(nowMs));
    const { state, shouldBook } = applyCheckAnswer(this.readState(), { ...answer, todayIso });
    this.writeState(state);
    return shouldBook;
  }

  /** A still skipped chapter to recommend that no lesson summary named before, marked as named. */
  public takeRecommendation(): string | null {
    const state = this.readState();
    const recommended = findRecommendedLessonIds(state).filter(
      (id) => !state.announced.includes(id)
    );
    if (!recommended.length) return null;
    const skipped = new Set(this.getSkippedLessons().map((lesson) => lesson.id));
    const lessonId = recommended.find((id) => skipped.has(id));
    if (!lessonId) return null;
    this.writeState({ ...state, announced: [...state.announced, lessonId] });
    return lessonId;
  }

  public hasSkippedChapters(): boolean {
    return this.getSkippedLessons().length > 0;
  }

  /**
   * Unanswered core and chapter words of skipped chapters, each under its earliest one. Words of
   * the open round or of a chapter that the learner still gets are left out.
   */
  public getCandidates(
    currentLessonId: string,
    batchWordIds: readonly string[]
  ): SkippedWordCandidate[] {
    const { passed, pathLessons, skipped } = this.readPathSnapshot();
    const eligibleSkipped = skipped.filter((lesson) => lesson.id !== currentLessonId);
    if (!eligibleSkipped.length) return [];

    const rows = queryLessonWordProgress(this.db, hasLessonWordsMapping(this.db));
    const wordIdsByLesson = new Map<string, string[]>();
    for (const { lessonId, wordId } of rows) {
      if (!lessonId) continue;
      let list = wordIdsByLesson.get(lessonId);
      if (!list) {
        list = [];
        wordIdsByLesson.set(lessonId, list);
      }
      list.push(wordId);
    }

    const skippedIds = new Set(skipped.map((lesson) => lesson.id));
    const excluded = new Set([...batchWordIds, ...this.getAnsweredWordIds()]);
    for (const wordId of wordIdsByLesson.get(currentLessonId) ?? []) excluded.add(wordId);
    for (const { id } of pathLessons) {
      if (!skippedIds.has(id) && !passed.has(`chapter_${id}`)) {
        for (const wordId of wordIdsByLesson.get(id) ?? []) excluded.add(wordId);
      }
    }

    const picked = new Map<string, { lessonId: string; lessonOrder: number }>();
    for (const lesson of eligibleSkipped) {
      for (const wordId of wordIdsByLesson.get(lesson.id) ?? []) {
        if (excluded.has(wordId) || picked.has(wordId)) continue;
        picked.set(wordId, { lessonId: lesson.id, lessonOrder: lesson.orderIndex });
      }
    }

    return chunkArray([...picked.keys()])
      .flatMap((ids) => this.db.select().from(words).where(inArray(words.id, ids)).all())
      .filter((word) => word.priorityTier !== 3)
      .map((word) => ({
        ...picked.get(word.id)!,
        wordId: word.id,
        priorityTier: word.priorityTier,
        word,
      }));
  }

  private writeState(state: SkippedCheckState): void {
    const value = JSON.stringify(state);
    this.db
      .insert(appMeta)
      .values({ key: SKIPPED_CHECK_META_KEY, value })
      .onConflictDoUpdate({ target: appMeta.key, set: { value } })
      .run();
  }

  private getAnsweredWordIds(): string[] {
    return this.db
      .select({ id: srsCards.itemId })
      .from(srsCards)
      .where(and(eq(srsCards.itemType, "word"), isNotNull(srsCards.lastReviewedAt)))
      .all()
      .map((row) => row.id);
  }

  private getPathLessons() {
    return this.db
      .select({ id: lessons.id, orderIndex: lessons.orderIndex })
      .from(lessons)
      .where(activePathLessonCondition())
      .orderBy(asc(lessons.orderIndex), asc(lessons.id))
      .all();
  }

  private getPassedExamKeys(): Set<string> {
    return new Set(
      this.db
        .select({ key: examResults.examKey })
        .from(examResults)
        .where(eq(examResults.passed, 1))
        .all()
        .map((row) => row.key)
    );
  }

  private readPathSnapshot() {
    const passed = this.getPassedExamKeys();
    const startPhaseId = new LearningStartRepository(this.db).getStartPhaseId();
    const hasPhasesBeforeStart =
      startPhaseId !== null && startPhaseId !== getLearningPath().phases[0]?.id;
    const hasPassedPathPhase = [...passed].some((key) => {
      const phaseId = parsePhaseExamKey(key);
      return phaseId !== null && findLearningPhase(phaseId) !== null;
    });
    if (!hasPhasesBeforeStart && !hasPassedPathPhase) {
      return { passed, pathLessons: [], skipped: [] };
    }
    const resumed = queryResumedLessonIds(this.db);
    const pathLessons = this.getPathLessons();
    const skipped = pathLessons.filter(
      ({ id, orderIndex }) =>
        isChapterLeftBehind(orderIndex, (key) => passed.has(key), startPhaseId) &&
        !passed.has(`chapter_${id}`) &&
        !resumed.has(id)
    );
    return { passed, pathLessons, skipped };
  }

  /** The chapters that the learning path shows as skipped or as before the start point. */
  private getSkippedLessons() {
    return this.readPathSnapshot().skipped;
  }
}
