import { asc, eq, gt, like, sql } from "drizzle-orm";
import { sqliteTable, integer, text } from "drizzle-orm/sqlite-core";
import { BaseRepository, type SuraytDrizzleDb } from "../core/db/repositories/BaseRepository";
import { lessons, lessonWords, words } from "../db/schema";
import {
  LEARNING_PATH,
  LEARNING_PHASES,
  type LearningPathDefinition,
} from "../engine/learningPathDefinition";

const phase = (id: number, title: string, minOrder: number, maxOrder: number) => ({
  id,
  displayNumber: id - 100,
  title,
  promise: "Testfase",
  minOrder,
  maxOrder,
});

const part = (partNumber: number, titleNl: string, phaseIds: number[]) => ({
  partNumber,
  titleNl,
  shortLabelNl: titleNl,
  headerNl: `DEEL ${partNumber}: ${titleNl.toUpperCase()}`,
  phaseIds,
});

/** A small path of ten chapters that follows on the live one, like the 57 chapters will. */
export const RENEWED_PREVIEW_PATH: LearningPathDefinition = {
  phases: [
    phase(101, "Begroeten", 1, 2),
    phase(102, "Familie", 3, 4),
    phase(103, "Op straat", 5, 6),
    phase(104, "Gezondheid", 7, 8),
    phase(105, "Onderweg", 9, 10),
  ],
  parts: [
    part(1, "Eerste gesprekken", [101, 102]),
    part(2, "Dagelijks leven", [103]),
    part(3, "Vertellen", [104, 105]),
  ],
  storyPlacements: {},
  scriptTrack: "beside",
  scriptSchedule: {
    lessons: [
      { lessonId: "script_01_letters_a", fromOrder: 1 },
      { lessonId: "script_02_letters_b", fromOrder: 2 },
      { lessonId: "script_03_letters_c", fromOrder: 3 },
      { lessonId: "script_04_joining_forms", fromOrder: 4 },
      { lessonId: "script_04_forms_begadkefat", fromOrder: 4 },
      { lessonId: "script_05_vowels_zowe", fromOrder: 5 },
    ],
    examAfterOrder: 5,
  },
  previousPath: { lessonOrderOffset: 100, phases: LEARNING_PHASES },
};

/** The old chapter whose words each new chapter takes over, by its order on the old path. */
const OLD_ORDER_BY_CHAPTER = [1, 2, 5, 6, 9, 12, 20, 28, 35, 40];
export const KNOWN_CARDS_PER_CHAPTER = 6;
const PARKED_ORDER_OFFSET = 100;

export const previewLessonId = (chapter: number) => `path_${String(chapter).padStart(2, "0")}`;

const coursePartOf = (chapter: number) =>
  1 +
  RENEWED_PREVIEW_PATH.parts.findIndex((candidate) =>
    RENEWED_PREVIEW_PATH.phases.some(
      (p) => candidate.phaseIds.includes(p.id) && chapter >= p.minOrder && chapter <= p.maxOrder
    )
  );

/** Parks the old chapters and adds the new ones, each with known cards and one new card. */
export function addPreviewChapters(db: SuraytDrizzleDb): void {
  db.update(lessons)
    .set({ coursePart: 0, orderIndex: sql`${lessons.orderIndex} + ${PARKED_ORDER_OFFSET}` })
    .where(gt(lessons.coursePart, 0))
    .run();

  OLD_ORDER_BY_CHAPTER.forEach((oldOrder, index) => {
    const chapter = index + 1;
    const id = previewLessonId(chapter);
    const source = db
      .select()
      .from(lessons)
      .where(eq(lessons.orderIndex, oldOrder + PARKED_ORDER_OFFSET))
      .get()!;
    db.insert(lessons)
      .values({ ...source, id, slug: id, orderIndex: chapter, coursePart: coursePartOf(chapter) })
      .run();

    const known = db
      .select()
      .from(lessonWords)
      .where(eq(lessonWords.lessonId, source.id))
      .orderBy(asc(lessonWords.orderIndex), asc(lessonWords.wordId))
      .limit(KNOWN_CARDS_PER_CHAPTER)
      .all();
    db.insert(lessonWords)
      .values(known.map((link) => ({ ...link, lessonId: id })))
      .run();

    const model = db.select().from(words).where(eq(words.id, known[0].wordId)).get()!;
    const newWordId = `new_word_${chapter}`;
    db.insert(words)
      .values({ ...model, id: newWordId })
      .run();
    db.insert(lessonWords).values({ lessonId: id, wordId: newWordId, orderIndex: 2000 }).run();
  });
}

/** Which chapters were parked, so that the live lessons can come back. */
const parked = sqliteTable("dev_preview_lessons", {
  id: text("id").primaryKey(),
  coursePart: integer("course_part").notNull(),
});

class RenewedPathPreviewRepository extends BaseRepository {
  private isParked(): boolean {
    return (
      this.db.all(sql`SELECT name FROM sqlite_master WHERE name = 'dev_preview_lessons'`).length > 0
    );
  }

  public addChapters(): void {
    if (this.isParked()) return;
    this.db.transaction((tx) => {
      tx.run(sql`CREATE TABLE ${parked} (id TEXT PRIMARY KEY, course_part INTEGER NOT NULL)`);
      const live = tx
        .select({ id: lessons.id, coursePart: lessons.coursePart })
        .from(lessons)
        .where(gt(lessons.coursePart, 0))
        .all();
      tx.insert(parked).values(live).run();
      addPreviewChapters(tx as unknown as SuraytDrizzleDb);
    });
  }

  public restore(): void {
    if (!this.isParked()) return;
    this.db.transaction((tx) => {
      // The underscore of the ids is also a wildcard, but no live id starts like this.
      tx.delete(lessonWords).where(like(lessonWords.lessonId, "path_%")).run();
      tx.delete(lessons).where(like(lessons.id, "path_%")).run();
      tx.delete(words).where(like(words.id, "new_word_%")).run();
      for (const { id, coursePart } of tx.select().from(parked).all()) {
        tx.update(lessons)
          .set({ coursePart, orderIndex: sql`${lessons.orderIndex} - ${PARKED_ORDER_OFFSET}` })
          .where(eq(lessons.id, id))
          .run();
      }
      tx.run(sql`DROP TABLE ${parked}`);
    });
  }
}

/**
 * Developer preview of the renewed path, before its 57 chapters exist (ADR-029). It changes the
 * lessons in the database; `restoreLiveLessons()` undoes that at the next start without it.
 */
export function enableRenewedPathPreview(): void {
  new RenewedPathPreviewRepository().addChapters();
  Object.assign(LEARNING_PATH, RENEWED_PREVIEW_PATH);
}

export function restoreLiveLessons(): void {
  new RenewedPathPreviewRepository().restore();
}
