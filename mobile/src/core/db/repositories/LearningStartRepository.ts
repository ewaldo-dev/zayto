import { eq, inArray, isNotNull } from "drizzle-orm";
import {
  appMeta,
  examResults,
  examSessions,
  type LessonRow,
  lessons,
  srsCards,
} from "../../../db/schema";
import {
  getLearningPath,
  isActivePathLesson,
  isKnownExamKey,
  isPreviousPathLesson,
  phaseExamKey,
} from "../../../engine/learningPathMeta";
import {
  adviseStartPhase,
  type LearningStartPoint,
  parseLearningStartPoint,
} from "../../../engine/startPointModel";
import { LEARNING_START_META_KEY } from "../../backup/progressBackupModel";
import { BaseRepository, type SuraytDrizzleDb } from "./BaseRepository";
import { hasLessonWordsMapping, queryLessonWordProgress } from "./lessonWordQueries";
import { isWordLearnedForCurriculum } from "./wordQualification";

interface StartAdvice {
  phase: number;
  /** The learner answered a word or took an exam on the old path. */
  hasPreviousProgress: boolean;
}

/**
 * Drizzle ORM repository for the start point of the learner (ADR-029): one `app_meta` row that
 * travels with the backup. Without an older path there is no start point: nothing is read or
 * written, so nobody misses the calculation on the day that the path changes.
 */
export class LearningStartRepository extends BaseRepository {
  public getStartPoint(): LearningStartPoint | null {
    const path = getLearningPath();
    if (path.previousPath === null) return null;
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, LEARNING_START_META_KEY))
      .get();
    return parseLearningStartPoint(row?.value, path);
  }

  /** Null means that no phase lies before the start point. */
  public getStartPhaseId(): number | null {
    return this.getStartPoint()?.phase ?? null;
  }

  public isNoticePending(): boolean {
    return this.getStartPoint()?.noticePending ?? false;
  }

  public markNoticeSeen(): void {
    const current = this.getStartPoint();
    if (current) this.writeStartPoint(this.db, { ...current, noticePending: false });
  }

  /** Only moves the start point. Progress, cards, and exam results never change. */
  public choosePhase(phase: number): void {
    if (getLearningPath().previousPath === null) return;
    const current = this.getStartPoint();
    this.writeStartPoint(this.db, {
      phase,
      advice: current?.advice ?? this.calculateAdvice(this.db, this.readLessons(this.db)).phase,
      origin: "chosen",
      noticePending: current?.noticePending ?? false,
    });
  }

  /**
   * Gives a learner without a start point their own, and closes half-finished exams of the old
   * path without a result. Safe to repeat. Exam results stay stored, and no longer count because
   * the new path uses other keys.
   */
  public moveToCurrentPath(): void {
    if (getLearningPath().previousPath === null) return;
    this.db.transaction((transaction) => {
      const tx = transaction as unknown as SuraytDrizzleDb;
      const allLessons = this.readLessons(tx);
      // The update did not reach the database yet: try again at the next start.
      if (!allLessons.some(isActivePathLesson) || !allLessons.some(isPreviousPathLesson)) return;

      this.closePreviousExams(tx, allLessons);
      if (this.getStartPoint()) return;
      const { phase, hasPreviousProgress } = this.calculateAdvice(tx, allLessons);
      this.writeStartPoint(tx, {
        phase,
        advice: phase,
        origin: hasPreviousProgress ? "transition" : "onboarding",
        noticePending: hasPreviousProgress,
      });
    });
  }

  private readLessons(db: SuraytDrizzleDb): LessonRow[] {
    return db.select().from(lessons).all();
  }

  private closePreviousExams(db: SuraytDrizzleDb, allLessons: readonly LessonRow[]): void {
    const lessonIds = new Set(
      allLessons.filter((lesson) => !isPreviousPathLesson(lesson)).map((lesson) => lesson.id)
    );
    const previousKeys = db
      .select({ key: examSessions.examKey })
      .from(examSessions)
      .all()
      .map((session) => session.key)
      .filter((key) => !isKnownExamKey(key, lessonIds));
    if (previousKeys.length > 0) {
      db.delete(examSessions).where(inArray(examSessions.examKey, previousKeys)).run();
    }
  }

  private calculateAdvice(db: SuraytDrizzleDb, allLessons: readonly LessonRow[]): StartAdvice {
    const path = getLearningPath();
    const offset = path.previousPath?.lessonOrderOffset ?? 0;
    const previousPhases = path.previousPath?.phases ?? [];
    const lessonById = new Map(allLessons.map((lesson) => [lesson.id, lesson]));
    const results = db.select().from(examResults).all();
    const passedKeys = new Set(results.filter((r) => r.passed).map((r) => r.examKey));

    const wordIdsByPhase = new Map<number, Set<string>>();
    const previousWordIds = new Set<string>();
    const knownWordIds = new Set<string>();
    for (const row of queryLessonWordProgress(db, hasLessonWordsMapping(db))) {
      const lesson = row.lessonId ? lessonById.get(row.lessonId) : undefined;
      if (!lesson) continue;
      if (isWordLearnedForCurriculum(row.repetitions, row.meaningQualified)) {
        knownWordIds.add(row.wordId);
      }
      if (isPreviousPathLesson(lesson)) {
        previousWordIds.add(row.wordId);
        const oldOrder = lesson.orderIndex - offset;
        const oldPhase = previousPhases.find((p) => oldOrder >= p.minOrder && oldOrder <= p.maxOrder);
        // A passed phase exam stood for its words on the old path. Only this calculation uses it.
        if (oldPhase && passedKeys.has(phaseExamKey(oldPhase.id))) knownWordIds.add(row.wordId);
      } else if (isActivePathLesson(lesson)) {
        const phase = path.phases.find(
          (p) => lesson.orderIndex >= p.minOrder && lesson.orderIndex <= p.maxOrder
        );
        if (!phase) continue;
        const wordIds = wordIdsByPhase.get(phase.id);
        if (wordIds) wordIds.add(row.wordId);
        else wordIdsByPhase.set(phase.id, new Set([row.wordId]));
      }
    }

    const previousExamKeys = new Set([
      ...previousPhases.map((p) => phaseExamKey(p.id)),
      ...allLessons.filter(isPreviousPathLesson).map((lesson) => `chapter_${lesson.id}`),
    ]);
    return {
      phase: adviseStartPhase(path, { wordIdsByPhase, previousWordIds, knownWordIds }),
      hasPreviousProgress:
        results.some((result) => previousExamKeys.has(result.examKey)) ||
        this.hasAnsweredWord(db, [...previousWordIds]),
    };
  }

  private hasAnsweredWord(db: SuraytDrizzleDb, wordIds: readonly string[]): boolean {
    const answered = new Set(
      db
        .select({ id: srsCards.itemId })
        .from(srsCards)
        .where(isNotNull(srsCards.lastReviewedAt))
        .all()
        .map((card) => card.id)
    );
    return wordIds.some((id) => answered.has(id));
  }

  private writeStartPoint(db: SuraytDrizzleDb, startPoint: LearningStartPoint): void {
    const value = JSON.stringify(startPoint);
    db.insert(appMeta)
      .values({ key: LEARNING_START_META_KEY, value })
      .onConflictDoUpdate({ target: appMeta.key, set: { value } })
      .run();
  }
}
