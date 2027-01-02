import type { RawSqliteDb } from "./clientSchemaBootstrap";
import type { ParadigmKind } from "./schema";
import type { SqliteParam } from "./seedReconciliation";

/**
 * The reviewed paradigms: complete tables of forms, each with Latin, Serto and Dutch.
 * Keep in step with PARADIGM_DDL in scraper/processors/paradigm_builder.py.
 */
export const PARADIGM_DDL = `
  CREATE TABLE IF NOT EXISTS paradigms (
    id TEXT PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL CHECK (
      kind IN ('verb', 'fixed', 'color', 'adjective', 'person', 'animal')
    ),
    name_nl TEXT NOT NULL CHECK (name_nl <> ''),
    root TEXT CHECK (root <> ''),
    stem TEXT CHECK (stem <> ''),
    tense TEXT CHECK (tense IN ('present', 'past')),
    note_nl TEXT CHECK (note_nl <> ''),
    order_index INTEGER NOT NULL UNIQUE
  );
  CREATE TABLE IF NOT EXISTS paradigm_forms (
    paradigm_id TEXT NOT NULL REFERENCES paradigms(id) ON DELETE CASCADE,
    person TEXT NOT NULL CHECK (person <> ''),
    surayt_lat TEXT NOT NULL CHECK (surayt_lat <> ''),
    surayt_serto TEXT NOT NULL CHECK (surayt_serto <> ''),
    translation_nl TEXT NOT NULL CHECK (translation_nl <> ''),
    origin TEXT NOT NULL CHECK (origin IN ('source', 'learner')),
    word_id TEXT CHECK (word_id <> '') REFERENCES words(id) ON DELETE SET NULL,
    order_index INTEGER NOT NULL,
    PRIMARY KEY (paradigm_id, person),
    UNIQUE (paradigm_id, order_index)
  );
  CREATE INDEX IF NOT EXISTS idx_paradigm_forms_word_id ON paradigm_forms(word_id);
  CREATE TABLE IF NOT EXISTS lesson_paradigms (
    lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    paradigm_id TEXT NOT NULL REFERENCES paradigms(id) ON DELETE CASCADE,
    order_index INTEGER NOT NULL,
    PRIMARY KEY (lesson_id, paradigm_id)
  );
  CREATE TABLE IF NOT EXISTS paradigm_form_progress (
    paradigm_id TEXT NOT NULL,
    person TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    correct_count INTEGER NOT NULL DEFAULT 0,
    last_is_correct INTEGER,
    last_practiced_at INTEGER,
    PRIMARY KEY (paradigm_id, person)
  );
`;

/** The first bundled content version that ships the paradigms. */
const FIRST_PARADIGM_VERSION = 37;
/** The first one that links paradigms to chapters. */
const FIRST_CHAPTER_LINK_VERSION = 38;

interface SeedParadigm {
  id: string;
  kind: ParadigmKind;
  name_nl: string;
  root: string | null;
  stem: string | null;
  tense: string | null;
  note_nl: string | null;
  order_index: number;
}

interface SeedParadigmForm {
  paradigm_id: string;
  person: string;
  surayt_lat: string;
  surayt_serto: string;
  translation_nl: string;
  origin: "source" | "learner";
  word_id: string | null;
  order_index: number;
}

interface SeedLessonParadigm {
  lesson_id: string;
  paradigm_id: string;
  order_index: number;
}

export interface ParadigmContent {
  paradigms: SeedParadigm[];
  forms: SeedParadigmForm[];
  /** Empty for a bundled database from before version 38. */
  lessonParadigms: SeedLessonParadigm[];
}

function readSeedVersion(seedDb: RawSqliteDb, tables: ReadonlySet<string>): number {
  if (!tables.has("app_meta")) return 0;
  const row = seedDb.getFirstSync<{ value: string }>(
    "SELECT value FROM app_meta WHERE key = 'content_version'"
  );
  return parseInt(row?.value ?? "0", 10);
}

function readSeedLessonParadigms(
  seedDb: RawSqliteDb,
  tables: ReadonlySet<string>
): SeedLessonParadigm[] {
  const rows = tables.has("lesson_paradigms")
    ? seedDb.getAllSync<SeedLessonParadigm>("SELECT * FROM lesson_paradigms")
    : [];
  if (rows.length === 0 && readSeedVersion(seedDb, tables) >= FIRST_CHAPTER_LINK_VERSION) {
    throw new Error("The bundled database has no paradigms for its chapters.");
  }
  return rows;
}

/**
 * Undefined only for a bundled database from before the paradigms. In any other case missing or
 * empty tables fail the update, so the version never goes up without them.
 */
export function readSeedParadigms(
  seedDb: RawSqliteDb,
  tables: ReadonlySet<string>
): ParadigmContent | undefined {
  const present = ["paradigms", "paradigm_forms"].filter((name) => tables.has(name));
  if (present.length === 0 && readSeedVersion(seedDb, tables) < FIRST_PARADIGM_VERSION) {
    return undefined;
  }
  if (present.length < 2) {
    throw new Error("The bundled database misses a paradigm table.");
  }
  const content: ParadigmContent = {
    paradigms: seedDb.getAllSync<SeedParadigm>("SELECT * FROM paradigms"),
    forms: seedDb.getAllSync<SeedParadigmForm>("SELECT * FROM paradigm_forms"),
    lessonParadigms: readSeedLessonParadigms(seedDb, tables),
  };
  if (content.paradigms.length === 0 || content.forms.length === 0) {
    throw new Error("The bundled database has no paradigms or paradigm forms.");
  }
  return content;
}

const MAX_SQLITE_BATCH_PARAMS = 900;

/**
 * Inserts rows in multi-row batches sized safely below SQLite's 999-parameter limit.
 */
export function insertBatched(
  db: Pick<RawSqliteDb, "runSync">,
  table: "paradigms" | "paradigm_forms" | "lesson_paradigms",
  columns: readonly string[],
  rows: readonly (readonly SqliteParam[])[]
): void {
  if (rows.length === 0) return;
  const batchSize = Math.max(1, Math.floor(MAX_SQLITE_BATCH_PARAMS / columns.length));
  const rowPlaceholder = `(${columns.map(() => "?").join(", ")})`;
  const columnList = columns.join(", ");
  for (let i = 0; i < rows.length; i += batchSize) {
    const chunk = rows.slice(i, i + batchSize);
    const placeholders = chunk.map(() => rowPlaceholder).join(", ");
    const params: SqliteParam[] = [];
    for (const row of chunk) {
      for (const value of row) params.push(value);
    }
    db.runSync(`INSERT INTO ${table} (${columnList}) VALUES ${placeholders}`, params);
  }
}

/**
 * Replaces all paradigms and their places in the chapters. Call it inside the update transaction,
 * after the lessons and words that they link to. Foreign keys may be off, so every table is
 * emptied explicitly.
 */
export function replaceParadigms(db: RawSqliteDb, content: ParadigmContent): void {
  db.runSync("DELETE FROM lesson_paradigms");
  db.runSync("DELETE FROM paradigm_forms");
  db.runSync("DELETE FROM paradigms");
  insertBatched(
    db,
    "paradigms",
    ["id", "kind", "name_nl", "root", "stem", "tense", "note_nl", "order_index"],
    content.paradigms.map((p) => [
      p.id,
      p.kind,
      p.name_nl,
      p.root,
      p.stem,
      p.tense,
      p.note_nl,
      p.order_index,
    ])
  );
  insertBatched(
    db,
    "paradigm_forms",
    [
      "paradigm_id",
      "person",
      "surayt_lat",
      "surayt_serto",
      "translation_nl",
      "origin",
      "word_id",
      "order_index",
    ],
    content.forms.map((f) => [
      f.paradigm_id,
      f.person,
      f.surayt_lat,
      f.surayt_serto,
      f.translation_nl,
      f.origin,
      f.word_id,
      f.order_index,
    ])
  );
  insertBatched(
    db,
    "lesson_paradigms",
    ["lesson_id", "paradigm_id", "order_index"],
    content.lessonParadigms.map((link) => [link.lesson_id, link.paradigm_id, link.order_index])
  );
}
