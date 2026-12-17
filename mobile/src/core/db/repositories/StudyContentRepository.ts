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
import type { ScriptSpeakingMode } from "./ScriptSpeakingRepository";
import { BaseRepository } from "./BaseRepository";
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
  LearnerProfile,
  LessonExerciseItem,
  OnboardingPreferences,
  ReadingPreferences,
  ReadingTextItem,
  ScriptLessonProgressEntry,
} from "./studyContentTypes";

export type * from "./studyContentTypes";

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

  public toggleReadingCompleted(readingId: string): boolean {
    const key = `reading_${readingId}`;
    const existing = this.db
      .select()
      .from(studyMilestones)
      .where(eq(studyMilestones.key, key))
      .get();
    if (existing) {
      this.db.delete(studyMilestones).where(eq(studyMilestones.key, key)).run();
      return false;
    }
    this.db
      .insert(studyMilestones)
      .values({
        key,
        status: "completed",
        bestScore: 100,
        completedAt: Date.now(),
      })
      .run();
    return true;
  }

  public getCompletedReadingIds(): Set<string> {
    const rows = this.db
      .select({ key: studyMilestones.key })
      .from(studyMilestones)
      .where(like(studyMilestones.key, "reading_%"))
      .all();
    return new Set(rows.map((r) => r.key.replace(/^reading_/, "")));
  }

  public getReadingBookmark(readingId: string): number {
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, `reading_bookmark:${readingId}`))
      .get();
    const parsed = row ? Number.parseInt(row.value, 10) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  }

  public setReadingBookmark(readingId: string, paragraphIndex: number): void {
    const safeIdx = Math.max(0, Math.floor(paragraphIndex));
    const key = `reading_bookmark:${readingId}`;
    this.db
      .insert(appMeta)
      .values({ key, value: String(safeIdx) })
      .onConflictDoUpdate({ target: appMeta.key, set: { value: String(safeIdx) } })
      .run();
  }

  public getAllReadingBookmarks(): Record<string, number> {
    const rows = this.db
      .select({ key: appMeta.key, value: appMeta.value })
      .from(appMeta)
      .where(like(appMeta.key, "reading_bookmark:%"))
      .all();
    const out: Record<string, number> = {};
    for (const row of rows) {
      const id = row.key.replace(/^reading_bookmark:/, "");
      const parsed = Number.parseInt(row.value, 10);
      if (id && Number.isFinite(parsed) && parsed >= 0) {
        out[id] = parsed;
      }
    }
    return out;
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
    passThresholdPct = 80
  ): { passed: boolean; bestScore: number } {
    const key = `script_lesson_${lessonId}`;
    const clamped = Math.max(0, Math.min(100, Math.round(scorePct)));
    const existing = this.db
      .select()
      .from(studyMilestones)
      .where(eq(studyMilestones.key, key))
      .get();

    const nextBest = Math.max(existing?.bestScore ?? 0, clamped);
    const alreadyCompleted = existing?.status === "completed";
    const passed = alreadyCompleted || clamped >= passThresholdPct;
    const nextStatus: StudyMilestoneStatus = passed ? "completed" : "in_progress";
    const nowMs = Date.now();

    this.db
      .insert(studyMilestones)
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

    return { passed, bestScore: nextBest };
  }

  public getScriptLessonProgress(): Record<string, ScriptLessonProgressEntry> {
    const rows = this.db
      .select({
        key: studyMilestones.key,
        status: studyMilestones.status,
        bestScore: studyMilestones.bestScore,
      })
      .from(studyMilestones)
      .where(like(studyMilestones.key, "script_lesson_%"))
      .all();

    const result: Record<string, ScriptLessonProgressEntry> = {};
    for (const row of rows) {
      const lessonId = row.key.replace(/^script_lesson_/, "");
      result[lessonId] = {
        status: row.status,
        bestScore: row.bestScore ?? 0,
      };
    }
    return result;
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
    const defaults: OnboardingPreferences = {
      completed: false,
      learnerProfile: "beginner",
      scriptAutoPlayAudio: false,
      scriptSpeakingEnabled: true,
      scriptSpeakingMode: "all",
      legalAcceptedAt: null,
      legalVersion: null,
    };
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, "user_onboarding_prefs"))
      .get();
    if (!row) return defaults;
    const parsed = safeJsonParse<Partial<Record<string, unknown>>>(row.value, {});
    const profile: LearnerProfile =
      parsed.learnerProfile === "heritage" || parsed.learnerProfile === "reader"
        ? parsed.learnerProfile
        : "beginner";
    const defaultSpeaking = profile !== "heritage";
    const legacyEnabled =
      typeof parsed.scriptSpeakingEnabled === "boolean"
        ? parsed.scriptSpeakingEnabled
        : defaultSpeaking;
    const rawMode = parsed.scriptSpeakingMode;
    const scriptSpeakingMode: ScriptSpeakingMode =
      rawMode === "silent" || rawMode === "focus" || rawMode === "all"
        ? rawMode
        : legacyEnabled
          ? "all"
          : "silent";
    const legalAcceptedAt =
      typeof parsed.legalAcceptedAt === "string" && parsed.legalAcceptedAt.trim().length > 0
        ? parsed.legalAcceptedAt
        : null;
    const legalVersion =
      typeof parsed.legalVersion === "string" && parsed.legalVersion.trim().length > 0
        ? parsed.legalVersion
        : null;
    return {
      completed: Boolean(parsed.completed),
      learnerProfile: profile,
      scriptAutoPlayAudio: Boolean(parsed.scriptAutoPlayAudio),
      scriptSpeakingEnabled: scriptSpeakingMode !== "silent",
      scriptSpeakingMode,
      legalAcceptedAt,
      legalVersion,
    };
  }

  public saveOnboardingPreferences(patch: Partial<OnboardingPreferences>): OnboardingPreferences {
    const current = this.getOnboardingPreferences();
    let nextMode: ScriptSpeakingMode = current.scriptSpeakingMode;
    if (
      patch.scriptSpeakingMode === "silent" ||
      patch.scriptSpeakingMode === "focus" ||
      patch.scriptSpeakingMode === "all"
    ) {
      nextMode = patch.scriptSpeakingMode;
    } else if (typeof patch.scriptSpeakingEnabled === "boolean") {
      nextMode = patch.scriptSpeakingEnabled
        ? current.scriptSpeakingMode === "focus"
          ? "focus"
          : "all"
        : "silent";
    }
    const next: OnboardingPreferences = {
      ...current,
      ...patch,
      scriptSpeakingMode: nextMode,
      scriptSpeakingEnabled: nextMode !== "silent",
    };
    this.db
      .insert(appMeta)
      .values({ key: "user_onboarding_prefs", value: JSON.stringify(next) })
      .onConflictDoUpdate({
        target: appMeta.key,
        set: { value: JSON.stringify(next) },
      })
      .run();
    return next;
  }
}
