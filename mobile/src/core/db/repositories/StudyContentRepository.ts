import { asc, eq, like } from "drizzle-orm";
import {
  appMeta,
  cultureNotes,
  grammarSections,
  lessonExercises,
  lessons,
  readingTexts,
  studyMilestones,
  StudyMilestoneStatus,
  verbConjugations,
  VerbConjugationRow,
} from "../../../db/schema";
import {
  buildMergedOnboardingPreferencesJson,
  parseOnboardingPreferences,
} from "../../preferences/onboardingPreferencesModel";
import { ONBOARDING_PREFS_META_KEY } from "../../preferences/userPreferencesModel";
import { LAST_COURSE_ROUND_META_KEY } from "../../backup/progressBackupModel";
import {
  CHAPTER_PRACTISED_MILESTONE_PREFIX,
  CHAPTER_RESUMED_MILESTONE_PREFIX,
  type CourseRound,
} from "../../../engine/chapterStateModel";
import type { TrackerTx } from "./TrackerRepository";
import { BaseRepository, type SuraytDrizzleDb } from "./BaseRepository";
import {
  mapCultureRow,
  mapExerciseRow,
  mapGrammarRow,
  mapReadingRow,
  safeJsonParse,
} from "./studyContentMappers";
import type {
  CultureNoteItem,
  ExerciseQuestionStatus,
  GrammarSectionItem,
  LessonExerciseItem,
  OnboardingPreferences,
  ReadingPreferences,
  ReadingTextItem,
  ScriptLessonProgressEntry,
} from "./studyContentTypes";

export type * from "./studyContentTypes";

const SCRIPT_LESSON_PREFIX = "script_lesson_";
const SCRIPT_ROUND_PREFIX = "script_round_";

interface ScriptMilestoneResult {
  passed: boolean;
  isFirstPass: boolean;
  bestScore: number;
}

/**
 * Drizzle ORM repository for Schema v2 study content: grammar sections, culture notes,
 * Qëryono reading texts, structured lesson exercises, and Surcofo verb conjugations.
 */
export class StudyContentRepository extends BaseRepository {
  private resolveParentChapterLessonId(lessonId: string): string | null {
    const match = /^lesson_(\d{2})[b-z]_/.exec(lessonId);
    if (!match) return null;
    const prefix = `lesson_${match[1]}_`;
    const candidates = this.db.select({ id: lessons.id }).from(lessons).all();
    return candidates.find((row) => row.id.startsWith(prefix))?.id ?? null;
  }

  public getGrammarByLessonId(lessonId: string): GrammarSectionItem[] {
    const rows = this.db
      .select()
      .from(grammarSections)
      .where(eq(grammarSections.lessonId, lessonId))
      .orderBy(asc(grammarSections.orderIndex))
      .all();
    if (rows.length > 0) return rows.map(mapGrammarRow);

    const parentId = this.resolveParentChapterLessonId(lessonId);
    if (!parentId) return [];
    return this.db
      .select()
      .from(grammarSections)
      .where(eq(grammarSections.lessonId, parentId))
      .orderBy(asc(grammarSections.orderIndex))
      .all()
      .map(mapGrammarRow);
  }

  public getAllGrammarSections(): GrammarSectionItem[] {
    const rows = this.db
      .select()
      .from(grammarSections)
      .orderBy(asc(grammarSections.sourceSection), asc(grammarSections.orderIndex))
      .all();
    return rows.map(mapGrammarRow);
  }

  public getSurcofoSections(): GrammarSectionItem[] {
    const rows = this.db
      .select()
      .from(grammarSections)
      .where(like(grammarSections.sourceSection, "4.%"))
      .all();
    const parseMinor = (sec: string): number => {
      const parts = sec.split(".");
      const n = Number.parseInt(parts[1] ?? "0", 10);
      return Number.isFinite(n) ? n : 999;
    };
    return rows
      .map(mapGrammarRow)
      .sort((a, b) => parseMinor(a.sourceSection) - parseMinor(b.sourceSection));
  }

  public getGrammarSectionById(id: string): GrammarSectionItem | null {
    const row = this.db.select().from(grammarSections).where(eq(grammarSections.id, id)).get();
    return row ? mapGrammarRow(row) : null;
  }

  public getCultureByLessonId(lessonId: string): CultureNoteItem[] {
    const rows = this.db
      .select()
      .from(cultureNotes)
      .where(eq(cultureNotes.lessonId, lessonId))
      .orderBy(asc(cultureNotes.sourceSection))
      .all();
    if (rows.length > 0) return rows.map(mapCultureRow);

    const parentId = this.resolveParentChapterLessonId(lessonId);
    if (!parentId) return [];
    return this.db
      .select()
      .from(cultureNotes)
      .where(eq(cultureNotes.lessonId, parentId))
      .orderBy(asc(cultureNotes.sourceSection))
      .all()
      .map(mapCultureRow);
  }

  public getAllCultureNotes(): CultureNoteItem[] {
    const rows = this.db.select().from(cultureNotes).orderBy(asc(cultureNotes.sourceSection)).all();
    return rows.map(mapCultureRow);
  }

  public getAllReadingTexts(): ReadingTextItem[] {
    const rows = this.db.select().from(readingTexts).orderBy(asc(readingTexts.orderIndex)).all();
    return rows.map(mapReadingRow);
  }

  public getReadingTextById(id: string): ReadingTextItem | null {
    const row = this.db.select().from(readingTexts).where(eq(readingTexts.id, id)).get();
    return row ? mapReadingRow(row) : null;
  }

  public getExercisesByLessonId(lessonId: string): LessonExerciseItem[] {
    const rows = this.db
      .select()
      .from(lessonExercises)
      .where(eq(lessonExercises.lessonId, lessonId))
      .orderBy(asc(lessonExercises.sourceSection), asc(lessonExercises.exerciseNumber))
      .all();
    if (rows.length > 0) return rows.map(mapExerciseRow);

    const parentId = this.resolveParentChapterLessonId(lessonId);
    if (!parentId) return [];
    return this.db
      .select()
      .from(lessonExercises)
      .where(eq(lessonExercises.lessonId, parentId))
      .orderBy(asc(lessonExercises.sourceSection), asc(lessonExercises.exerciseNumber))
      .all()
      .map(mapExerciseRow);
  }

  public getVerbConjugationsByWordId(wordId: string): VerbConjugationRow[] {
    return this.db
      .select()
      .from(verbConjugations)
      .where(eq(verbConjugations.wordId, wordId))
      .orderBy(asc(verbConjugations.id))
      .all();
  }

  public getWordIdsWithConjugations(): Set<string> {
    const rows = this.db.select({ wordId: verbConjugations.wordId }).from(verbConjugations).all();
    return new Set(rows.map((r) => r.wordId));
  }

  public recordAlphabetQuizScore(scorePct: number): number {
    const clamped = Math.max(0, Math.min(100, Math.round(scorePct)));
    const existing = this.db
      .select()
      .from(studyMilestones)
      .where(eq(studyMilestones.key, "alphabet_quiz"))
      .get();
    const nextBest = Math.max(existing?.bestScore ?? 0, clamped);
    const nowMs = Date.now();
    this.db
      .insert(studyMilestones)
      .values({
        key: "alphabet_quiz",
        status: "completed",
        bestScore: nextBest,
        completedAt: nowMs,
      })
      .onConflictDoUpdate({
        target: studyMilestones.key,
        set: {
          status: "completed",
          bestScore: nextBest,
          completedAt: nowMs,
        },
      })
      .run();
    return nextBest;
  }

  public getAlphabetQuizBestScore(): number | null {
    const row = this.db
      .select({ bestScore: studyMilestones.bestScore })
      .from(studyMilestones)
      .where(eq(studyMilestones.key, "alphabet_quiz"))
      .get();
    return row?.bestScore ?? null;
  }

  public getReadingPreferences(): ReadingPreferences {
    const defaults: ReadingPreferences = {
      scriptMode: "both",
      viewMode: "paged",
      playbackRate: 1.0,
    };
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, "reading_preferences"))
      .get();
    if (!row) return defaults;
    const parsed = safeJsonParse<Partial<ReadingPreferences>>(row.value, {});
    return {
      scriptMode:
        parsed.scriptMode === "serto" ||
        parsed.scriptMode === "latin" ||
        parsed.scriptMode === "both"
          ? parsed.scriptMode
          : defaults.scriptMode,
      viewMode:
        parsed.viewMode === "paged" || parsed.viewMode === "full"
          ? parsed.viewMode
          : defaults.viewMode,
      playbackRate: parsed.playbackRate === 0.75 ? 0.75 : 1.0,
    };
  }

  public setReadingPreferences(next: Partial<ReadingPreferences>): ReadingPreferences {
    const merged: ReadingPreferences = {
      ...this.getReadingPreferences(),
      ...next,
    };
    this.db
      .insert(appMeta)
      .values({ key: "reading_preferences", value: JSON.stringify(merged) })
      .onConflictDoUpdate({
        target: appMeta.key,
        set: { value: JSON.stringify(merged) },
      })
      .run();
    return merged;
  }

  public getExerciseProgress(readingId: string): Record<string, ExerciseQuestionStatus> {
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, `reading_ex_progress:${readingId}`))
      .get();
    if (!row) return {};
    const parsed = safeJsonParse<Record<string, unknown>>(row.value, {});
    const out: Record<string, ExerciseQuestionStatus> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v === "understood" || v === "practice") {
        out[k] = v;
      }
    }
    return out;
  }

  public setExerciseQuestionStatus(
    readingId: string,
    questionKey: string,
    status: ExerciseQuestionStatus | null
  ): Record<string, ExerciseQuestionStatus> {
    const current = this.getExerciseProgress(readingId);
    if (status === null) {
      delete current[questionKey];
    } else {
      current[questionKey] = status;
    }
    const key = `reading_ex_progress:${readingId}`;
    this.db
      .insert(appMeta)
      .values({ key, value: JSON.stringify(current) })
      .onConflictDoUpdate({
        target: appMeta.key,
        set: { value: JSON.stringify(current) },
      })
      .run();
    return current;
  }

  public recordScriptLessonCompletion(
    lessonId: string,
    scorePct: number,
    isPassingRun: boolean,
    db: SuraytDrizzleDb = this.db
  ): ScriptMilestoneResult {
    return this.recordScriptMilestone(
      `${SCRIPT_LESSON_PREFIX}${lessonId}`,
      scorePct,
      isPassingRun,
      db
    );
  }

  /** One short letter round; the caller completes the lesson after its last round. */
  public recordScriptRoundCompletion(
    roundKey: string,
    scorePct: number,
    isPassingRun: boolean,
    db: SuraytDrizzleDb = this.db
  ): ScriptMilestoneResult {
    return this.recordScriptMilestone(
      `${SCRIPT_ROUND_PREFIX}${roundKey}`,
      scorePct,
      isPassingRun,
      db
    );
  }

  private recordScriptMilestone(
    key: string,
    scorePct: number,
    isPassingRun: boolean,
    db: SuraytDrizzleDb
  ): ScriptMilestoneResult {
    const clamped = Math.max(0, Math.min(100, Math.round(scorePct)));
    const existing = db.select().from(studyMilestones).where(eq(studyMilestones.key, key)).get();

    const nextBest = Math.max(existing?.bestScore ?? 0, clamped);
    const alreadyCompleted = existing?.status === "completed";
    const passed = alreadyCompleted || isPassingRun;
    const nextStatus: StudyMilestoneStatus = passed ? "completed" : "in_progress";
    const nowMs = Date.now();

    db.insert(studyMilestones)
      .values({
        key,
        status: nextStatus,
        bestScore: nextBest,
        completedAt: nowMs,
      })
      .onConflictDoUpdate({
        target: studyMilestones.key,
        set: {
          status: nextStatus,
          bestScore: nextBest,
          completedAt: nowMs,
        },
      })
      .run();

    return { passed, isFirstPass: passed && !alreadyCompleted, bestScore: nextBest };
  }

  public getScriptLessonProgress(
    db: SuraytDrizzleDb = this.db
  ): Record<string, ScriptLessonProgressEntry> {
    return this.readScriptMilestones(SCRIPT_LESSON_PREFIX, db);
  }

  public getScriptRoundProgress(
    db: SuraytDrizzleDb = this.db
  ): Record<string, ScriptLessonProgressEntry> {
    return this.readScriptMilestones(SCRIPT_ROUND_PREFIX, db);
  }

  private readScriptMilestones(
    prefix: string,
    db: SuraytDrizzleDb
  ): Record<string, ScriptLessonProgressEntry> {
    const rows = db
      .select({
        key: studyMilestones.key,
        status: studyMilestones.status,
        bestScore: studyMilestones.bestScore,
      })
      .from(studyMilestones)
      .where(like(studyMilestones.key, `${prefix}%`))
      .all();

    const result: Record<string, ScriptLessonProgressEntry> = {};
    for (const row of rows) {
      result[row.key.slice(prefix.length)] = {
        status: row.status,
        bestScore: row.bestScore ?? 0,
      };
    }
    return result;
  }

  /** Keeps the first start time when the chapter was already marked. */
  public markChapterResumed(lessonId: string): void {
    this.db
      .insert(studyMilestones)
      .values({ key: `${CHAPTER_RESUMED_MILESTONE_PREFIX}${lessonId}`, completedAt: Date.now() })
      .onConflictDoNothing()
      .run();
  }

  /** Runs in the transaction that books the round. A later round keeps the first time. */
  public markChapterPractised(lessonId: string, tx: TrackerTx): void {
    tx.insert(studyMilestones)
      .values({ key: `${CHAPTER_PRACTISED_MILESTONE_PREFIX}${lessonId}`, completedAt: Date.now() })
      .onConflictDoNothing()
      .run();
  }

  public getLastCourseRound(): CourseRound | null {
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, LAST_COURSE_ROUND_META_KEY))
      .get();
    return row?.value === "words" || row?.value === "letters" ? row.value : null;
  }

  /** Runs in the transaction that books the finished round. */
  public setLastCourseRound(value: CourseRound, tx: TrackerTx): void {
    tx.insert(appMeta)
      .values({ key: LAST_COURSE_ROUND_META_KEY, value })
      .onConflictDoUpdate({ target: appMeta.key, set: { value } })
      .run();
  }

  public isScriptPhaseSkipped(): boolean {
    const row = this.db
      .select({ key: studyMilestones.key })
      .from(studyMilestones)
      .where(eq(studyMilestones.key, "script_phase_skipped"))
      .get();
    return Boolean(row);
  }

  public setScriptPhaseSkipped(skipped: boolean): void {
    const key = "script_phase_skipped";
    if (!skipped) {
      this.db.delete(studyMilestones).where(eq(studyMilestones.key, key)).run();
      return;
    }
    const nowMs = Date.now();
    this.db
      .insert(studyMilestones)
      .values({
        key,
        status: "completed",
        bestScore: 100,
        completedAt: nowMs,
      })
      .onConflictDoUpdate({
        target: studyMilestones.key,
        set: {
          status: "completed",
          completedAt: nowMs,
        },
      })
      .run();
  }

  public getOnboardingPreferences(): OnboardingPreferences {
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, ONBOARDING_PREFS_META_KEY))
      .get();
    return parseOnboardingPreferences(row?.value);
  }

  public saveOnboardingPreferences(patch: Partial<OnboardingPreferences>): OnboardingPreferences {
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, ONBOARDING_PREFS_META_KEY))
      .get();
    const { preferences, valueJson } = buildMergedOnboardingPreferencesJson(row?.value, patch);
    this.db
      .insert(appMeta)
      .values({ key: ONBOARDING_PREFS_META_KEY, value: valueJson })
      .onConflictDoUpdate({
        target: appMeta.key,
        set: { value: valueJson },
      })
      .run();
    return preferences;
  }
}
