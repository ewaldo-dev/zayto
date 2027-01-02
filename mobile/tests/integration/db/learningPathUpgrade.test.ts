import fs from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/sql-js";
import type { Database } from "sql.js";
import { openBundledDbCopy } from "../../../scripts/device/presetSeedSql";
import { inspectProgressBackup } from "../../../src/core/backup/progressBackupModel";
import { ProgressBackupRepository } from "../../../src/core/db/repositories/ProgressBackupRepository";
import { paradigmProgressRepository, paradigmRepository } from "../../../src/core/db/repositories";
import { BUNDLED_CONTENT_VERSION, getDb } from "../../../src/db/client";
import {
  readSeedContentTables,
  type SeedContentTables,
  upsertBundledContent,
} from "../../../src/db/clientContentSync";
import { ensureRuntimeTables, ensureSchemaV2 } from "../../../src/db/clientSchemaBootstrap";
import * as schema from "../../../src/db/schema";
import { resolveMissingPersons } from "../../../src/features/paradigms/model/paradigmModel";
import { openPreviousContentDb } from "../../helpers/previousContentDb";
import { createRawSqliteAdapter } from "../../setup/rawSqliteAdapter";

jest.mock("../../../src/db/client", () => ({
  ...jest.requireActual("../../../src/db/client"),
  getDb: jest.fn(),
}));

const BACKUP = path.resolve(__dirname, "../../fixtures/backups/content34/part_2_done.json");

describe("updating an existing installation to the 57 chapters", () => {
  let bundled: Database;
  let seed: SeedContentTables;
  let local: Database;

  beforeAll(async () => {
    bundled = await openBundledDbCopy();
    seed = readSeedContentTables(createRawSqliteAdapter(bundled));
  });
  afterAll(() => bundled.close());
  beforeEach(async () => {
    local = await openPreviousContentDb();
    const inspection = inspectProgressBackup(fs.readFileSync(BACKUP, "utf8"));
    if (inspection.status !== "ok") throw new Error(`Unreadable: ${inspection.status}`);
    repository().restoreProgressSnapshot(inspection.payload, "import");
  });
  afterEach(() => local.close());

  const repository = () => new ProgressBackupRepository(drizzle(local, { schema }) as never);
  const rows = (sql: string, db = local) => db.exec(sql)[0]?.values ?? [];

  function update(content = seed): void {
    const raw = createRawSqliteAdapter(local);
    ensureSchemaV2(raw);
    upsertBundledContent(raw, content, BUNDLED_CONTENT_VERSION);
    ensureRuntimeTables(raw, { enableWal: false });
  }

  function makeVersion34(): void {
    local.exec(`
      DROP TABLE IF EXISTS lesson_paradigms; DROP TABLE IF EXISTS paradigm_form_progress;
      DROP TABLE IF EXISTS paradigm_forms; DROP TABLE IF EXISTS paradigms;
      UPDATE app_meta SET value = '34' WHERE key = 'content_version';`);
  }

  const LINKS = "SELECT lesson_id, paradigm_id, order_index FROM lesson_paradigms ORDER BY 1, 3";
  const CONTENT_QUERIES = [
    "SELECT id, slug, order_index, course_part FROM lessons ORDER BY id",
    "SELECT lesson_id, word_id, order_index FROM lesson_words ORDER BY 1, 2",
    "SELECT id, lesson_id FROM sentences ORDER BY id",
    "SELECT id FROM paradigms ORDER BY id",
    LINKS,
    "SELECT id, surayt_lat, translation_nl, audio_url FROM words ORDER BY id",
    "SELECT value FROM app_meta WHERE key = 'content_version'",
  ];

  test.each([37, 34])("from version %i: new content, same progress", (version) => {
    const before = repository().exportProgressSnapshot(0);
    expect(before.srsCards.length).toBeGreaterThan(0);
    if (version === 34) makeVersion34();

    update();

    for (const query of CONTENT_QUERIES) expect(rows(query)).toEqual(rows(query, bundled));
    expect(
      rows("SELECT order_index FROM lessons WHERE course_part > 0 ORDER BY order_index").flat()
    ).toEqual(Array.from({ length: 57 }, (_, index) => index + 1));
    expect(rows("SELECT order_index FROM lessons WHERE id = 'lesson_03_slomo'")).toEqual([[101]]);

    const after = repository().exportProgressSnapshot(0);
    expect(after.srsCards).toEqual(before.srsCards);
    expect(after.examResults).toEqual(before.examResults);
    expect(after.dailyActivity).toEqual(before.dailyActivity);
    expect(after.studyMilestones).toEqual(before.studyMilestones);
  });

  test("a chapter shows its paradigms in order, done after a right answer", () => {
    update();
    jest.mocked(getDb).mockReturnValue(drizzle(local, { schema }) as never);
    const [[lessonId, first]] = rows(LINKS) as [string, string][];
    const read = () => paradigmProgressRepository.getByLesson().get(lessonId)!;
    expect(read().map((p) => p.id)).toEqual(
      rows(LINKS)
        .filter(([id]) => id === lessonId)
        .map(([, paradigmId]) => paradigmId)
    );
    expect(read()[0]!.isDone).toBe(false);
    local.run(
      `INSERT INTO srs_cards (item_id, item_type, status, repetitions, next_review_at)
       VALUES (?, 'conjugation', 'learning', 1, 0)`,
      [first]
    );
    expect(read()[0]!.isDone).toBe(true);
  });

  test("every paradigm of a chapter is complete, and a removed one disappears", () => {
    update();
    expect(rows(LINKS)).toHaveLength(237);
    jest.mocked(getDb).mockReturnValue(drizzle(local, { schema }) as never);
    const linked = new Set(rows("SELECT paradigm_id FROM lesson_paradigms").flat());
    const incomplete = paradigmRepository
      .getAllParadigmsWithForms()
      .filter((entry) => linked.has(entry.paradigm.id) && resolveMissingPersons(entry).length > 0);
    expect(incomplete.map((entry) => entry.paradigm.id)).toEqual([]);

    const [, ...kept] = seed.paradigmContent!.lessonParadigms;
    update({ ...seed, paradigmContent: { ...seed.paradigmContent!, lessonParadigms: kept } });
    expect(rows(LINKS)).toHaveLength(236);
  });

  test("a bundled database without paradigms for its chapters stops the update", () => {
    const empty = new (bundled.constructor as new (data: Uint8Array) => Database)(bundled.export());
    empty.run("DELETE FROM lesson_paradigms");
    expect(() => readSeedContentTables(createRawSqliteAdapter(empty))).toThrow(/chapters/);
    empty.close();
  });

  test("a second update changes nothing", () => {
    update();
    const first = CONTENT_QUERIES.map((query) => rows(query));
    update();
    expect(CONTENT_QUERIES.map((query) => rows(query))).toEqual(first);
  });

  test("a failure halfway leaves the previous version", () => {
    const before = CONTENT_QUERIES.map((query) => rows(query));
    const broken = { ...seed, sentences: [{ ...seed.sentences[0], surayt_lat: null as never }] };

    expect(() => update(broken)).toThrow();

    expect(CONTENT_QUERIES.map((query) => rows(query))).toEqual(before);
  });
});
