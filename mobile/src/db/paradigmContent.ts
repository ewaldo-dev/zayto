import type { RawSqliteDb } from "./clientSchemaBootstrap";
import type { ParadigmKind } from "./schema";

/**
 * The reviewed paradigms: complete tables of forms, each with Latin, Serto and Dutch.
 * Keep in step with PARADIGM_DDL in scraper/processors/paradigm_builder.py.
 */
export const PARADIGM_DDL = `
  CREATE TABLE IF NOT EXISTS paradigms (
    id TEXT PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL,
    name_nl TEXT NOT NULL CHECK (name_nl <> ''),
    root TEXT CHECK (root <> ''),
    stem TEXT CHECK (stem <> ''),
    tense TEXT CHECK (tense <> ''),
    note_nl TEXT CHECK (note_nl <> ''),
    order_index INTEGER NOT NULL UNIQUE
  );
  CREATE TABLE IF NOT EXISTS paradigm_forms (
    paradigm_id TEXT NOT NULL REFERENCES paradigms(id) ON DELETE CASCADE,
    person TEXT NOT NULL,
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
`;

/** The first bundled content version that ships the paradigms. */
const FIRST_PARADIGM_VERSION = 37;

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

export interface ParadigmContent {
  paradigms: SeedParadigm[];
  forms: SeedParadigmForm[];
}

function readSeedVersion(seedDb: RawSqliteDb, tables: ReadonlySet<string>): number {
  if (!tables.has("app_meta")) return 0;
  const row = seedDb.getFirstSync<{ value: string }>(
    "SELECT value FROM app_meta WHERE key = 'content_version'"
  );
  return parseInt(row?.value ?? "0", 10);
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
  };
  if (content.paradigms.length === 0 || content.forms.length === 0) {
    throw new Error("The bundled database has no paradigms or paradigm forms.");
  }
  return content;
}

/**
 * Replaces all paradigms. Call it inside the update transaction and after the words, because
 * forms link to words. Foreign keys may be off, so the forms are deleted explicitly.
 */
export function replaceParadigms(db: RawSqliteDb, content: ParadigmContent): void {
  db.runSync("DELETE FROM paradigm_forms");
  db.runSync("DELETE FROM paradigms");
  for (const p of content.paradigms) {
    db.runSync(
      `INSERT INTO paradigms (id, kind, name_nl, root, stem, tense, note_nl, order_index)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [p.id, p.kind, p.name_nl, p.root, p.stem, p.tense, p.note_nl, p.order_index]
    );
  }
  for (const f of content.forms) {
    db.runSync(
      `INSERT INTO paradigm_forms (paradigm_id, person, surayt_lat, surayt_serto, translation_nl, origin, word_id, order_index)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        f.paradigm_id,
        f.person,
        f.surayt_lat,
        f.surayt_serto,
        f.translation_nl,
        f.origin,
        f.word_id,
        f.order_index,
      ]
    );
  }
}
