import { drizzle } from "drizzle-orm/sql-js";
import { openBundledDbCopy } from "../../../scripts/device/presetSeedSql";
import { enableRenewedPathPreview, restoreLiveLessons } from "../../../src/dev/renewedPathPreview";
import { getDb } from "../../../src/db/client";
import * as schema from "../../../src/db/schema";
import { LEARNING_PATH } from "../../../src/engine/learningPathDefinition";
import { runLearningPathTransition } from "../../../src/engine/learningPathTransition";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));

const original = { ...LEARNING_PATH };

afterEach(() => {
  Object.assign(LEARNING_PATH, original);
});

async function open() {
  const sqlDb = await openBundledDbCopy();
  jest.mocked(getDb).mockReturnValue(drizzle(sqlDb, { schema }) as never);
  const count = (where: string) =>
    sqlDb.exec(`SELECT COUNT(*) FROM lessons WHERE ${where}`)[0].values[0][0];
  return { sqlDb, count };
}

it("puts the app on the test path, once", async () => {
  const { sqlDb, count } = await open();

  enableRenewedPathPreview();
  enableRenewedPathPreview();
  runLearningPathTransition();

  expect(LEARNING_PATH.previousPath).not.toBeNull();
  expect(count("course_part > 0")).toBe(10);
  expect(sqlDb.exec("SELECT value FROM app_meta WHERE key = 'learning_start_point'")).toHaveLength(
    1
  );
});

it("works on a phone too, and gives the live lessons back afterwards", async () => {
  const { sqlDb } = await open();
  const dump = () =>
    ["lessons", "lesson_words", "words"].map(
      (table) => sqlDb.exec(`SELECT * FROM ${table} ORDER BY 1, 2`)[0].values
    );
  const before = dump();

  enableRenewedPathPreview();
  restoreLiveLessons();
  restoreLiveLessons();

  expect(dump()).toEqual(before);
});
