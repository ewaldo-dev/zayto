import { PARADIGM_DDL } from "./paradigmContent";
import type { SqliteParam, SyncSqliteExecutor } from "./seedReconciliation";
import { addMissingColumns, ensureSrsSchema } from "./srsSchemaBootstrap";

/**
 * Minimal synchronous SQLite handle shared by client bootstrap/sync modules so
 * `expo-sqlite` imports stay strictly confined to `client.ts` and `client.web.ts`.
 */
export interface RawSqliteDb extends SyncSqliteExecutor {
  execSync(source: string): void;
  getAllSync<T = Record<string, unknown>>(source: string, params?: SqliteParam[]): T[];
  getFirstSync<T = Record<string, unknown>>(source: string, params?: SqliteParam[]): T | null;
  runSync(source: string, params?: SqliteParam[]): unknown;
  withTransactionSync(task: () => void): void;
}

export interface EnsureRuntimeTablesOptions {
  enableWal?: boolean;
}

/**
 * Creates user-state runtime tables that are not shipped inside the static seed asset.
 */
export function ensureRuntimeTables(
  db: Pick<RawSqliteDb, "execSync">,
  options: EnsureRuntimeTablesOptions = {}
): void {
  const walPragma = options.enableWal === false ? "" : "PRAGMA journal_mode = WAL;\n    ";
  db.execSync(`
    ${walPragma}PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS lesson_words (
      lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      word_id TEXT NOT NULL REFERENCES words(id) ON DELETE CASCADE,
      source_section TEXT,
      context_translation_nl TEXT,
      order_index INTEGER NOT NULL DEFAULT 1000,
      PRIMARY KEY (lesson_id, word_id)
    );
    CREATE INDEX IF NOT EXISTS idx_lesson_words_lesson ON lesson_words(lesson_id);
    CREATE INDEX IF NOT EXISTS idx_lesson_words_word ON lesson_words(word_id);
    CREATE TABLE IF NOT EXISTS exam_results (
      exam_key TEXT PRIMARY KEY NOT NULL,
      exam_type TEXT NOT NULL,
      passed INTEGER NOT NULL DEFAULT 0,
      best_score INTEGER NOT NULL DEFAULT 0,
      attempts INTEGER NOT NULL DEFAULT 0,
      needs_remediation INTEGER NOT NULL DEFAULT 0,
      remediation_word_ids_json TEXT NOT NULL DEFAULT '[]',
      passed_at INTEGER,
      passed_level TEXT
    );
    CREATE TABLE IF NOT EXISTS exam_sessions (
      exam_key TEXT PRIMARY KEY NOT NULL,
      exam_type TEXT NOT NULL,
      questions_json TEXT NOT NULL,
      answers_json TEXT NOT NULL DEFAULT '[]',
      current_index INTEGER NOT NULL DEFAULT 0,
      leave_warnings INTEGER NOT NULL DEFAULT 0,
      started_at INTEGER NOT NULL,
      time_limit_sec INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'in_progress',
      exam_level TEXT
    );
    CREATE TABLE IF NOT EXISTS study_milestones (
      key TEXT PRIMARY KEY NOT NULL,
      status TEXT NOT NULL DEFAULT 'completed',
      best_score INTEGER,
      completed_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS speaking_progress (
      item_id TEXT PRIMARY KEY NOT NULL,
      item_kind TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'unspoken',
      attempts INTEGER NOT NULL DEFAULT 0,
      confident_count INTEGER NOT NULL DEFAULT 0,
      pinned INTEGER NOT NULL DEFAULT 0,
      deferred INTEGER NOT NULL DEFAULT 0,
      last_practiced_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_speaking_kind ON speaking_progress(item_kind);
    CREATE INDEX IF NOT EXISTS idx_speaking_deferred ON speaking_progress(item_kind, deferred);
    CREATE TABLE IF NOT EXISTS feedback_outbox (
      id TEXT PRIMARY KEY NOT NULL,
      category TEXT NOT NULL,
      message TEXT NOT NULL,
      route TEXT NOT NULL,
      context_json TEXT NOT NULL DEFAULT '{}',
      breadcrumbs_json TEXT NOT NULL DEFAULT '[]',
      screenshot_uri TEXT,
      include_screenshot INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'pending',
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      created_at INTEGER NOT NULL,
      sent_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_feedback_status ON feedback_outbox(status, created_at);
    ${PARADIGM_DDL}
  `);
}

/** For databases from before exam levels. Errors surface, because every exam query needs these. */
export function ensureExamLevelColumns(db: Pick<RawSqliteDb, "execSync" | "getAllSync">): void {
  addMissingColumns(db, "exam_results", { passed_level: "TEXT" });
  addMissingColumns(db, "exam_sessions", { exam_level: "TEXT" });
}

export function ensureAdditiveCoreColumns(db: Pick<RawSqliteDb, "execSync">): void {
  for (const ddl of [
    "ALTER TABLE words ADD COLUMN priority_tier INTEGER NOT NULL DEFAULT 2;",
    "ALTER TABLE lesson_words ADD COLUMN order_index INTEGER NOT NULL DEFAULT 1000;",
    "ALTER TABLE alphabet_letters ADD COLUMN is_variant INTEGER NOT NULL DEFAULT 0;",
    "ALTER TABLE srs_cards ADD COLUMN meaning_qualified INTEGER NOT NULL DEFAULT 0;",
  ]) {
    try {
      db.execSync(ddl);
    } catch {
      // Column already exists
    }
  }
}

export function ensureSentenceSchema(db: RawSqliteDb): void {
  db.execSync(`
    CREATE TABLE IF NOT EXISTS sentence_words (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sentence_id TEXT NOT NULL REFERENCES sentences(id) ON DELETE CASCADE,
      token_norm TEXT NOT NULL,
      word_id TEXT REFERENCES words(id) ON DELETE CASCADE,
      is_core INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS idx_sentence_words_sentence ON sentence_words(sentence_id);
    CREATE INDEX IF NOT EXISTS idx_sentence_words_word ON sentence_words(word_id);
  `);
  for (const ddl of [
    "ALTER TABLE sentences ADD COLUMN sentence_kind TEXT NOT NULL DEFAULT 'conversation';",
    "ALTER TABLE sentences ADD COLUMN audio_bytes INTEGER;",
    "ALTER TABLE sentences ADD COLUMN build_chunks_json TEXT;",
    "ALTER TABLE sentences ADD COLUMN source_order INTEGER NOT NULL DEFAULT 0;",
  ]) {
    try {
      db.execSync(ddl);
    } catch {
      // Column already exists
    }
  }
  db.execSync(
    "CREATE INDEX IF NOT EXISTS idx_sentences_lesson_kind ON sentences(lesson_id, sentence_kind);"
  );
}

export function backfillSrsMeaningQualified(db: RawSqliteDb): void {
  try {
    db.execSync("ALTER TABLE srs_cards ADD COLUMN meaning_qualified INTEGER NOT NULL DEFAULT 0;");
  } catch {
    // Column already exists
  }
  const flagRow = db.getFirstSync<{ value: string }>(
    "SELECT value FROM app_meta WHERE key = 'srs_meaning_qualified_backfilled';"
  );
  if (flagRow?.value === "1") {
    return;
  }
  db.withTransactionSync(() => {
    db.execSync(`
      UPDATE srs_cards
      SET meaning_qualified = 1
      WHERE item_type = 'word'
        AND repetitions >= 1
        AND (
          EXISTS (
            SELECT 1 FROM srs_review_logs l
            WHERE l.item_id = srs_cards.item_id
              AND l.is_correct = 1
              AND l.skill_pillar IN ('vocabulary', 'serto_reading', 'listening')
          )
          OR NOT EXISTS (
            SELECT 1 FROM srs_review_logs l
            WHERE l.item_id = srs_cards.item_id
          )
        );
    `);
    db.runSync(
      `INSERT INTO app_meta (key, value) VALUES ('srs_meaning_qualified_backfilled', '1')
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    );
  });
}

/**
 * Applies idempotent DDL upgrades (new tables and additive columns) so older on-device
 * databases can safely receive content_version >= 3 UPSERTs without losing user progress.
 */
export function ensureSchemaV2(db: RawSqliteDb): void {
  db.execSync(`
    CREATE TABLE IF NOT EXISTS alphabet_letters (
      id TEXT PRIMARY KEY NOT NULL,
      order_syriac INTEGER NOT NULL,
      order_latin INTEGER NOT NULL,
      name_lat TEXT NOT NULL,
      latin_char TEXT NOT NULL,
      latin_upper TEXT NOT NULL,
      phonetic_value TEXT NOT NULL,
      serto_isolated TEXT NOT NULL,
      serto_initial TEXT NOT NULL DEFAULT '',
      serto_medial TEXT NOT NULL DEFAULT '',
      serto_final TEXT NOT NULL DEFAULT '',
      joining_type TEXT NOT NULL DEFAULT 'dual',
      example_initial_serto TEXT NOT NULL DEFAULT '',
      example_medial_serto TEXT NOT NULL DEFAULT '',
      example_final_serto TEXT NOT NULL DEFAULT '',
      is_begadkefat INTEGER NOT NULL DEFAULT 0,
      is_variant INTEGER NOT NULL DEFAULT 0,
      begadkefat_json TEXT NOT NULL DEFAULT '[]',
      pronunciation_note_nl TEXT NOT NULL DEFAULT '',
      examples_json TEXT NOT NULL DEFAULT '[]',
      audio_url TEXT,
      audio_alt_url TEXT,
      audio_verified INTEGER NOT NULL DEFAULT 0,
      audio_kind TEXT NOT NULL DEFAULT 'letter_name',
      audio_example_label TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS alphabet_vowels (
      id TEXT PRIMARY KEY NOT NULL,
      order_index INTEGER NOT NULL,
      system TEXT NOT NULL,
      name_lat TEXT NOT NULL,
      latin_value TEXT NOT NULL,
      symbol_serto TEXT NOT NULL DEFAULT '',
      position TEXT NOT NULL DEFAULT 'above',
      is_short INTEGER NOT NULL DEFAULT 0,
      explanation_nl TEXT NOT NULL DEFAULT '',
      examples_json TEXT NOT NULL DEFAULT '[]',
      audio_url TEXT,
      audio_alt_url TEXT,
      audio_verified INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS grammar_sections (
      id TEXT PRIMARY KEY NOT NULL,
      lesson_id TEXT REFERENCES lessons(id) ON DELETE SET NULL,
      source_section TEXT NOT NULL,
      order_index INTEGER NOT NULL,
      title_nl TEXT NOT NULL,
      title_surayt_lat TEXT NOT NULL DEFAULT '',
      title_surayt_serto TEXT NOT NULL DEFAULT '',
      summary_nl TEXT NOT NULL DEFAULT '',
      blocks_json TEXT NOT NULL DEFAULT '{}'
    );
    CREATE TABLE IF NOT EXISTS culture_notes (
      id TEXT PRIMARY KEY NOT NULL,
      lesson_id TEXT REFERENCES lessons(id) ON DELETE SET NULL,
      source_section TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'culture',
      title_nl TEXT NOT NULL,
      body_nl TEXT NOT NULL DEFAULT '',
      tables_json TEXT NOT NULL DEFAULT '[]',
      audio_urls_json TEXT NOT NULL DEFAULT '[]',
      images_json TEXT NOT NULL DEFAULT '[]'
    );
    CREATE TABLE IF NOT EXISTS reading_texts (
      id TEXT PRIMARY KEY NOT NULL,
      order_index INTEGER NOT NULL,
      source_section TEXT NOT NULL,
      title_surayt_lat TEXT NOT NULL,
      title_surayt_serto TEXT NOT NULL DEFAULT '',
      title_nl TEXT NOT NULL,
      author_lat TEXT NOT NULL DEFAULT '',
      author_serto TEXT NOT NULL DEFAULT '',
      paragraphs_json TEXT NOT NULL DEFAULT '[]',
      commentary_nl TEXT NOT NULL DEFAULT '',
      glossary_json TEXT NOT NULL DEFAULT '[]',
      exercises_json TEXT NOT NULL DEFAULT '[]'
    );
    CREATE TABLE IF NOT EXISTS lesson_exercises (
      id TEXT PRIMARY KEY NOT NULL,
      lesson_id TEXT REFERENCES lessons(id) ON DELETE SET NULL,
      source_section TEXT NOT NULL,
      exercise_number INTEGER NOT NULL,
      instruction_nl TEXT NOT NULL,
      items_json TEXT NOT NULL DEFAULT '[]'
    );
    CREATE TABLE IF NOT EXISTS lesson_words (
      lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      word_id TEXT NOT NULL REFERENCES words(id) ON DELETE CASCADE,
      source_section TEXT,
      context_translation_nl TEXT,
      order_index INTEGER NOT NULL DEFAULT 1000,
      PRIMARY KEY (lesson_id, word_id)
    );
    CREATE INDEX IF NOT EXISTS idx_lesson_words_lesson ON lesson_words(lesson_id);
    CREATE INDEX IF NOT EXISTS idx_lesson_words_word ON lesson_words(word_id);
    CREATE TABLE IF NOT EXISTS sentence_words (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sentence_id TEXT NOT NULL REFERENCES sentences(id) ON DELETE CASCADE,
      token_norm TEXT NOT NULL,
      word_id TEXT REFERENCES words(id) ON DELETE CASCADE,
      is_core INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS idx_sentence_words_sentence ON sentence_words(sentence_id);
    CREATE INDEX IF NOT EXISTS idx_sentence_words_word ON sentence_words(word_id);
    ${PARADIGM_DDL}
  `);

  const additiveColumns = [
    "ALTER TABLE lessons ADD COLUMN course_part INTEGER NOT NULL DEFAULT 1;",
    "ALTER TABLE lessons ADD COLUMN source_section TEXT NOT NULL DEFAULT '';",
    "ALTER TABLE words ADD COLUMN source_section TEXT;",
    "ALTER TABLE words ADD COLUMN audio_alt_url TEXT;",
    "ALTER TABLE words ADD COLUMN audio_verified INTEGER NOT NULL DEFAULT 0;",
    "ALTER TABLE sentences ADD COLUMN source_section TEXT;",
    "ALTER TABLE sentences ADD COLUMN audio_alt_url TEXT;",
    "ALTER TABLE sentences ADD COLUMN audio_verified INTEGER NOT NULL DEFAULT 0;",
    "ALTER TABLE alphabet_letters ADD COLUMN audio_kind TEXT NOT NULL DEFAULT 'letter_name';",
    "ALTER TABLE alphabet_letters ADD COLUMN audio_example_label TEXT NOT NULL DEFAULT '';",
    "ALTER TABLE alphabet_letters ADD COLUMN is_variant INTEGER NOT NULL DEFAULT 0;",
    "ALTER TABLE reading_texts ADD COLUMN author_lat TEXT NOT NULL DEFAULT '';",
    "ALTER TABLE reading_texts ADD COLUMN author_serto TEXT NOT NULL DEFAULT '';",
    "ALTER TABLE reading_texts ADD COLUMN glossary_json TEXT NOT NULL DEFAULT '[]';",
    "ALTER TABLE words ADD COLUMN priority_tier INTEGER NOT NULL DEFAULT 2;",
    "ALTER TABLE lesson_words ADD COLUMN order_index INTEGER NOT NULL DEFAULT 1000;",
    "ALTER TABLE sentences ADD COLUMN sentence_kind TEXT NOT NULL DEFAULT 'conversation';",
    "ALTER TABLE sentences ADD COLUMN audio_bytes INTEGER;",
    "ALTER TABLE sentences ADD COLUMN build_chunks_json TEXT;",
    "ALTER TABLE sentences ADD COLUMN source_order INTEGER NOT NULL DEFAULT 0;",
    "ALTER TABLE srs_cards ADD COLUMN meaning_qualified INTEGER NOT NULL DEFAULT 0;",
  ];
  for (const ddl of additiveColumns) {
    try {
      db.execSync(ddl);
    } catch {
      // Column already exists
    }
  }
  ensureSentenceSchema(db);
  backfillSrsMeaningQualified(db);
  ensureSrsSchema(db);
  db.execSync("PRAGMA user_version = 2;");
}

/**
 * Drops legacy `cefr_level` columns from existing local databases before bundled
 * content is synced. Fresh bundled databases no longer ship these columns, so the
 * probe is a no-op for new installs. Each drop is isolated so an unexpected legacy
 * schema leaves the unused column untouched without blocking startup or sync.
 */
export function ensureLegacyCefrColumnsRemoved(db: RawSqliteDb): void {
  for (const table of ["lessons", "words", "sentences"] as const) {
    const columns = db.getAllSync<{ name: string }>(`PRAGMA table_info(${table})`);
    if (!columns.some((column) => column.name === "cefr_level")) {
      continue;
    }
    try {
      db.execSync(`ALTER TABLE ${table} DROP COLUMN cefr_level;`);
    } catch (err) {
      console.warn(`Failed to drop legacy cefr_level column from ${table}:`, err);
    }
  }
}
