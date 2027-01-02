import { asc, eq, gt, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/sql-js";
import type { Database } from "sql.js";
import * as schema from "../../src/db/schema";
import { lessons, lessonWords, words } from "../../src/db/schema";
import * as definition from "../../src/engine/learningPathDefinition";
import {
  LEARNING_PHASES,
  type LearningPathDefinition,
} from "../../src/engine/learningPathDefinition";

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

/** A small path of ten chapters that follows on the previous one, like the 57 chapters do. */
export const RENEWED_PATH: LearningPathDefinition = {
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
    roundsPerChapter: [3, 3, 3, 5, 3],
    examAfterOrder: 5,
  },
  previousPath: { lessonOrderOffset: 100, phases: LEARNING_PHASES },
};

/** The old chapter whose words each new chapter takes over, by its order on the old path. */
const OLD_ORDER_BY_CHAPTER = [1, 2, 5, 6, 9, 12, 20, 28, 35, 40];
export const KNOWN_CARDS_PER_CHAPTER = 6;
const PARKED_ORDER_OFFSET = 100;

export const renewedLessonId = (chapter: number) => `path_${String(chapter).padStart(2, "0")}`;

const coursePartOf = (chapter: number) =>
  1 +
  RENEWED_PATH.parts.findIndex((candidate) =>
    RENEWED_PATH.phases.some(
      (p) => candidate.phaseIds.includes(p.id) && chapter >= p.minOrder && chapter <= p.maxOrder
    )
  );

/** Parks the old chapters and adds the new ones, each with known cards and one new card. */
export function addRenewedChapters(sqlDb: Database): void {
  const db = drizzle(sqlDb, { schema });
  db.update(lessons)
    .set({ coursePart: 0, orderIndex: sql`${lessons.orderIndex} + ${PARKED_ORDER_OFFSET}` })
    .where(gt(lessons.coursePart, 0))
    .run();

  OLD_ORDER_BY_CHAPTER.forEach((oldOrder, index) => {
    const chapter = index + 1;
    const id = renewedLessonId(chapter);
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

/** Puts the whole app on the test path until `jest.restoreAllMocks()`. */
export function useRenewedPath(): void {
  jest.replaceProperty(definition, "LEARNING_PATH", RENEWED_PATH);
}
