import type { Database } from "sql.js";
import * as definition from "../../src/engine/learningPathDefinition";
import type { LearningPathDefinition } from "../../src/engine/learningPathDefinition";
import { BESIDE_PATH } from "./besidePath";

const PREVIOUS_PHASES = definition.LEARNING_PHASES;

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
export const RENEWED_PATH: LearningPathDefinition = {
  ...BESIDE_PATH,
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
  previousPath: { lessonOrderOffset: 100, phases: PREVIOUS_PHASES },
};

/** The old chapter whose words each new chapter takes over, by its order on the old path. */
const OLD_ORDER_BY_CHAPTER = [1, 2, 5, 6, 9, 12, 20, 28, 35, 40];
export const KNOWN_CARDS_PER_CHAPTER = 6;

export const renewedLessonId = (chapter: number) => `path_${String(chapter).padStart(2, "0")}`;

/** Parks the old chapters and adds the new ones, each with known cards and one new card. */
export function addRenewedChapters(sqlDb: Database): void {
  const wordColumns = sqlDb
    .exec("SELECT name FROM pragma_table_info('words') WHERE name <> 'id'")[0]
    .values.flat()
    .join(", ");
  sqlDb.exec(
    "UPDATE lessons SET course_part = 0, order_index = order_index + 100 WHERE course_part > 0"
  );
  OLD_ORDER_BY_CHAPTER.forEach((oldOrder, index) => {
    const chapter = index + 1;
    const id = renewedLessonId(chapter);
    const coursePart = RENEWED_PATH.parts.findIndex((candidate) =>
      RENEWED_PATH.phases.some(
        (p) =>
          candidate.phaseIds.includes(p.id) && chapter >= p.minOrder && chapter <= p.maxOrder
      )
    );
    sqlDb.exec(`
      INSERT INTO lessons (id, slug, title_nl, title_surayt_lat, title_surayt_serto,
        location_theme, order_index, course_part, source_section, description_nl)
      SELECT '${id}', '${id}', title_nl, title_surayt_lat, title_surayt_serto,
        location_theme, ${chapter}, ${coursePart + 1}, source_section, description_nl
      FROM lessons WHERE order_index = ${oldOrder + 100};
      INSERT INTO lesson_words (lesson_id, word_id, source_section, order_index)
      SELECT '${id}', lw.word_id, lw.source_section, lw.order_index
      FROM lesson_words lw JOIN lessons l ON l.id = lw.lesson_id
      WHERE l.order_index = ${oldOrder + 100}
      ORDER BY lw.order_index, lw.word_id LIMIT ${KNOWN_CARDS_PER_CHAPTER};
      INSERT INTO words (id, ${wordColumns})
      SELECT 'new_word_${chapter}', ${wordColumns} FROM words
      WHERE id = (SELECT word_id FROM lesson_words WHERE lesson_id = '${id}' LIMIT 1);
      INSERT INTO lesson_words (lesson_id, word_id, order_index)
      VALUES ('${id}', 'new_word_${chapter}', 2000);`);
  });
}

/** Puts the whole app on the test path until `jest.restoreAllMocks()`. */
export function useRenewedPath(): void {
  jest.replaceProperty(definition, "LEARNING_PATH", RENEWED_PATH);
}
