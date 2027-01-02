import type { RawSqliteDb } from "./clientSchemaBootstrap";

export type PrunableContentTable =
  | "alphabet_letters"
  | "alphabet_vowels"
  | "grammar_sections"
  | "culture_notes"
  | "reading_texts"
  | "lesson_exercises";

const DELETE_BATCH_SIZE = 200;

function deleteByIntegerOrTextIds(
  db: Pick<RawSqliteDb, "runSync">,
  table: PrunableContentTable | "verb_conjugations",
  ids: readonly (string | number)[]
): void {
  if (ids.length === 0) return;
  for (let i = 0; i < ids.length; i += DELETE_BATCH_SIZE) {
    const batch = ids.slice(i, i + DELETE_BATCH_SIZE);
    const placeholders = batch.map(() => "?").join(", ");
    db.runSync(`DELETE FROM ${table} WHERE id IN (${placeholders})`, [...batch]);
  }
}

/**
 * Deletes rows whose `id` left the bundled seed. Uses SELECT + JS diff + small batched DELETEs
 * so large tables never hit SQLite's 999-parameter limit. No-op when `seedIds` is empty so
 * partial test seeds never wipe unrelated tables.
 */
export function pruneRemovedRowsById(
  db: Pick<RawSqliteDb, "getAllSync" | "runSync">,
  tableName: PrunableContentTable,
  seedIds: readonly string[]
): void {
  if (seedIds.length === 0) return;
  const keep = new Set(seedIds);
  const existing = db.getAllSync<{ id: string }>(`SELECT id FROM ${tableName}`);
  const toDelete = existing.filter((row) => !keep.has(row.id)).map((row) => row.id);
  deleteByIntegerOrTextIds(db, tableName, toDelete);
}

export interface SeedConjugationKey {
  word_id: string;
  tense: string;
  person: string;
}

const conjugationKey = (row: SeedConjugationKey): string =>
  `${row.word_id}\0${row.tense}\0${row.person}`;

/**
 * Deletes verb conjugations that left the bundled seed while preserving existing AUTOINCREMENT
 * `id` values on surviving rows (used for stable display ordering).
 */
export function pruneRemovedConjugations(
  db: Pick<RawSqliteDb, "getAllSync" | "runSync">,
  seedConjugations: readonly SeedConjugationKey[]
): void {
  if (seedConjugations.length === 0) return;
  const keep = new Set(seedConjugations.map(conjugationKey));
  const existing = db.getAllSync<SeedConjugationKey & { id: number }>(
    "SELECT id, word_id, tense, person FROM verb_conjugations"
  );
  const toDelete = existing.filter((row) => !keep.has(conjugationKey(row))).map((row) => row.id);
  deleteByIntegerOrTextIds(db, "verb_conjugations", toDelete);
}
