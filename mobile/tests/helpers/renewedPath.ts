import { drizzle } from "drizzle-orm/sql-js";
import type { Database } from "sql.js";
import * as schema from "../../src/db/schema";
import { addPreviewChapters, RENEWED_PREVIEW_PATH } from "../../src/dev/renewedPathPreview";
import * as definition from "../../src/engine/learningPathDefinition";

export {
  KNOWN_CARDS_PER_CHAPTER,
  previewLessonId as renewedLessonId,
} from "../../src/dev/renewedPathPreview";

export const RENEWED_PATH = RENEWED_PREVIEW_PATH;

/** Parks the old chapters and adds the new ones, each with known cards and one new card. */
export function addRenewedChapters(sqlDb: Database): void {
  addPreviewChapters(drizzle(sqlDb, { schema }) as never);
}

/** Puts the whole app on the test path until `jest.restoreAllMocks()`. */
export function useRenewedPath(): void {
  jest.replaceProperty(definition, "LEARNING_PATH", RENEWED_PATH);
}
