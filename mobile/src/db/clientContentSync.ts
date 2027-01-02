import type { RawSqliteDb } from "./clientSchemaBootstrap";
import { pruneRemovedConjugations, pruneRemovedRowsById } from "./contentSyncPrune";
import { type ParadigmContent, readSeedParadigms, replaceParadigms } from "./paradigmContent";
import { SeedWordRecord, syncAndReconcileWords } from "./seedReconciliation";
import {
  rebuildItemPillars,
  reconcileSrsRegistry,
} from "../core/db/repositories/srsMaintenanceQueries";
import { createStatementRunner } from "./srsSchemaBootstrap";

export interface SeedContentTables {
  lessons: any[];
  words: SeedWordRecord[];
  lessonWords: any[];
  sentences: any[];
  sentenceWords: any[];
  conjugations: any[];
  alphabetLetters: any[];
  alphabetVowels: any[];
  grammarSections: any[];
  cultureNotes: any[];
  readingTexts: any[];
  lessonExercises: any[];
  /** Absent in a bundled database from before version 37; the local paradigms then stay. */
  paradigmContent?: ParadigmContent;
}

/**
 * Reads all bundled curriculum tables from the temporary seed database handle. Only a table the
 * asset does not have is empty; any other read error fails the update, so the version stays.
 */
export function readSeedContentTables(seedDb: RawSqliteDb): SeedContentTables {
  const tables = new Set(
    seedDb
      .getAllSync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")
      .map((row) => row.name)
  );
  const readOptional = (tableName: string): any[] =>
    tables.has(tableName) ? seedDb.getAllSync<any>(`SELECT * FROM ${tableName}`) : [];
  const seed: SeedContentTables = {
    lessons: readOptional("lessons"),
    words: readOptional("words"),
    lessonWords: readOptional("lesson_words"),
    sentences: readOptional("sentences"),
    sentenceWords: readOptional("sentence_words"),
    conjugations: readOptional("verb_conjugations"),
    alphabetLetters: readOptional("alphabet_letters"),
    alphabetVowels: readOptional("alphabet_vowels"),
    grammarSections: readOptional("grammar_sections"),
    cultureNotes: readOptional("culture_notes"),
    readingTexts: readOptional("reading_texts"),
    lessonExercises: readOptional("lesson_exercises"),
    paradigmContent: readSeedParadigms(seedDb, tables),
  };
  if (seed.lessons.length === 0 || seed.words.length === 0) {
    throw new Error("The bundled database has no lessons or words.");
  }
  return seed;
}

export interface ContentSyncAttempt {
  step: "import" | "read" | "schema" | "upsert";
  fromVersion: number;
  toVersion: number;
}

/** A content update that failed. The app then runs on with the content it already had. */
export interface ContentSyncFailure extends ContentSyncAttempt {
  error: unknown;
}

/**
 * Applies a non-destructive JS-driven `withTransactionSync` UPSERT of all bundled
 * curriculum tables without losing user progress (`srs_cards`, streaks, exams).
 */
export function upsertBundledContent(
  db: RawSqliteDb,
  seed: SeedContentTables,
  bundledVer: number
): void {
  db.withTransactionSync(() => {
    for (const l of seed.lessons) {
      db.runSync(
        `INSERT INTO lessons (id, slug, title_nl, title_surayt_lat, title_surayt_serto, location_theme, order_index, course_part, source_section, description_nl)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           slug = excluded.slug,
           title_nl = excluded.title_nl,
           title_surayt_lat = excluded.title_surayt_lat,
           title_surayt_serto = excluded.title_surayt_serto,
           location_theme = excluded.location_theme,
           order_index = excluded.order_index,
           course_part = excluded.course_part,
           source_section = excluded.source_section,
           description_nl = excluded.description_nl`,
        [
          l.id,
          l.slug,
          l.title_nl,
          l.title_surayt_lat,
          l.title_surayt_serto,
          l.location_theme,
          l.order_index,
          l.course_part ?? 1,
          l.source_section ?? "",
          l.description_nl,
        ]
      );
    }

    const { migratedStudied } = syncAndReconcileWords(db, seed.words);
    if (seed.paradigmContent) replaceParadigms(db, seed.paradigmContent);

    if (seed.lessonWords.length > 0) {
      db.runSync(`DELETE FROM lesson_words`);
      for (const lw of seed.lessonWords) {
        db.runSync(
          `INSERT OR REPLACE INTO lesson_words (lesson_id, word_id, source_section, context_translation_nl, order_index)
           VALUES (?, ?, ?, ?, ?)`,
          [
            lw.lesson_id,
            lw.word_id,
            lw.source_section ?? null,
            lw.context_translation_nl ?? null,
            lw.order_index ?? 1000,
          ]
        );
      }
    }

    for (const c of seed.conjugations) {
      db.runSync(
        `INSERT INTO verb_conjugations (word_id, tense, person, surayt_lat, surayt_serto)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(word_id, tense, person) DO UPDATE SET
           surayt_lat = excluded.surayt_lat,
           surayt_serto = excluded.surayt_serto`,
        [c.word_id, c.tense, c.person, c.surayt_lat, c.surayt_serto]
      );
    }
    pruneRemovedConjugations(db, seed.conjugations);

    for (const s of seed.sentences) {
      db.runSync(
        `INSERT INTO sentences (id, lesson_id, source_section, surayt_lat, surayt_serto, surayt_serto_unvocalized, translation_nl, translation_en, translation_de, category, audio_url, audio_alt_url, audio_verified, audio_local, word_tokens_json, sentence_kind, audio_bytes, build_chunks_json, source_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           lesson_id = excluded.lesson_id,
           source_section = COALESCE(excluded.source_section, sentences.source_section),
           surayt_lat = excluded.surayt_lat,
           surayt_serto = excluded.surayt_serto,
           surayt_serto_unvocalized = excluded.surayt_serto_unvocalized,
           translation_nl = excluded.translation_nl,
           translation_en = excluded.translation_en,
           translation_de = excluded.translation_de,
           category = excluded.category,
           audio_url = COALESCE(excluded.audio_url, sentences.audio_url),
           audio_alt_url = COALESCE(excluded.audio_alt_url, sentences.audio_alt_url),
           audio_verified = excluded.audio_verified,
           audio_local = COALESCE(excluded.audio_local, sentences.audio_local),
           word_tokens_json = excluded.word_tokens_json,
           sentence_kind = excluded.sentence_kind,
           audio_bytes = COALESCE(excluded.audio_bytes, sentences.audio_bytes),
           build_chunks_json = excluded.build_chunks_json,
           source_order = excluded.source_order`,
        [
          s.id,
          s.lesson_id,
          s.source_section ?? null,
          s.surayt_lat,
          s.surayt_serto,
          s.surayt_serto_unvocalized,
          s.translation_nl,
          s.translation_en,
          s.translation_de,
          s.category,
          s.audio_url,
          s.audio_alt_url ?? null,
          s.audio_verified ?? 0,
          s.audio_local,
          s.word_tokens_json,
          s.sentence_kind ?? "conversation",
          s.audio_bytes ?? null,
          s.build_chunks_json ?? null,
          s.source_order ?? 0,
        ]
      );
    }

    if (seed.sentences.length > 0) {
      const seedSentenceIds = new Set(seed.sentences.map((s) => s.id));
      const existingSentences = db.getAllSync<{ id: string }>(`SELECT id FROM sentences`);
      for (const existing of existingSentences) {
        if (!seedSentenceIds.has(existing.id)) {
          db.runSync(`DELETE FROM sentences WHERE id = ?`, [existing.id]);
        }
      }
    }

    if (seed.sentenceWords.length > 0) {
      db.runSync(`DELETE FROM sentence_words`);
      for (const sw of seed.sentenceWords) {
        db.runSync(
          `INSERT INTO sentence_words (sentence_id, token_norm, word_id, is_core)
           VALUES (?, ?, ?, ?)`,
          [sw.sentence_id, sw.token_norm, sw.word_id ?? null, sw.is_core ?? 1]
        );
      }
    }

    for (const a of seed.alphabetLetters) {
      db.runSync(
        `INSERT INTO alphabet_letters (id, order_syriac, order_latin, name_lat, latin_char, latin_upper, phonetic_value, serto_isolated, serto_initial, serto_medial, serto_final, joining_type, example_initial_serto, example_medial_serto, example_final_serto, is_begadkefat, is_variant, begadkefat_json, pronunciation_note_nl, examples_json, audio_url, audio_alt_url, audio_verified, audio_kind, audio_example_label)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           order_syriac = excluded.order_syriac,
           order_latin = excluded.order_latin,
           name_lat = excluded.name_lat,
           latin_char = excluded.latin_char,
           latin_upper = excluded.latin_upper,
           phonetic_value = excluded.phonetic_value,
           serto_isolated = excluded.serto_isolated,
           serto_initial = excluded.serto_initial,
           serto_medial = excluded.serto_medial,
           serto_final = excluded.serto_final,
           joining_type = excluded.joining_type,
           example_initial_serto = excluded.example_initial_serto,
           example_medial_serto = excluded.example_medial_serto,
           example_final_serto = excluded.example_final_serto,
           is_begadkefat = excluded.is_begadkefat,
           is_variant = excluded.is_variant,
           begadkefat_json = excluded.begadkefat_json,
           pronunciation_note_nl = excluded.pronunciation_note_nl,
           examples_json = excluded.examples_json,
           audio_url = excluded.audio_url,
           audio_alt_url = excluded.audio_alt_url,
           audio_verified = excluded.audio_verified,
           audio_kind = excluded.audio_kind,
           audio_example_label = excluded.audio_example_label`,
        [
          a.id,
          a.order_syriac,
          a.order_latin,
          a.name_lat,
          a.latin_char,
          a.latin_upper,
          a.phonetic_value,
          a.serto_isolated,
          a.serto_initial,
          a.serto_medial,
          a.serto_final,
          a.joining_type,
          a.example_initial_serto,
          a.example_medial_serto,
          a.example_final_serto,
          a.is_begadkefat,
          a.is_variant ?? 0,
          a.begadkefat_json,
          a.pronunciation_note_nl,
          a.examples_json,
          a.audio_url,
          a.audio_alt_url,
          a.audio_verified,
          a.audio_kind ?? "letter_name",
          a.audio_example_label ?? "",
        ]
      );
    }
    pruneRemovedRowsById(
      db,
      "alphabet_letters",
      seed.alphabetLetters.map((a) => a.id)
    );

    for (const v of seed.alphabetVowels) {
      db.runSync(
        `INSERT INTO alphabet_vowels (id, order_index, system, name_lat, latin_value, symbol_serto, position, is_short, explanation_nl, examples_json, audio_url, audio_alt_url, audio_verified)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           order_index = excluded.order_index,
           system = excluded.system,
           name_lat = excluded.name_lat,
           latin_value = excluded.latin_value,
           symbol_serto = excluded.symbol_serto,
           position = excluded.position,
           is_short = excluded.is_short,
           explanation_nl = excluded.explanation_nl,
           examples_json = excluded.examples_json,
           audio_url = excluded.audio_url,
           audio_alt_url = excluded.audio_alt_url,
           audio_verified = excluded.audio_verified`,
        [
          v.id,
          v.order_index,
          v.system,
          v.name_lat,
          v.latin_value,
          v.symbol_serto,
          v.position,
          v.is_short,
          v.explanation_nl,
          v.examples_json,
          v.audio_url,
          v.audio_alt_url,
          v.audio_verified,
        ]
      );
    }
    pruneRemovedRowsById(
      db,
      "alphabet_vowels",
      seed.alphabetVowels.map((v) => v.id)
    );

    for (const g of seed.grammarSections) {
      db.runSync(
        `INSERT INTO grammar_sections (id, lesson_id, source_section, order_index, title_nl, title_surayt_lat, title_surayt_serto, summary_nl, blocks_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           lesson_id = excluded.lesson_id,
           source_section = excluded.source_section,
           order_index = excluded.order_index,
           title_nl = excluded.title_nl,
           title_surayt_lat = excluded.title_surayt_lat,
           title_surayt_serto = excluded.title_surayt_serto,
           summary_nl = excluded.summary_nl,
           blocks_json = excluded.blocks_json`,
        [
          g.id,
          g.lesson_id,
          g.source_section,
          g.order_index,
          g.title_nl,
          g.title_surayt_lat,
          g.title_surayt_serto,
          g.summary_nl,
          g.blocks_json,
        ]
      );
    }
    pruneRemovedRowsById(
      db,
      "grammar_sections",
      seed.grammarSections.map((g) => g.id)
    );

    for (const cn of seed.cultureNotes) {
      db.runSync(
        `INSERT INTO culture_notes (id, lesson_id, source_section, category, title_nl, body_nl, tables_json, audio_urls_json, images_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           lesson_id = excluded.lesson_id,
           source_section = excluded.source_section,
           category = excluded.category,
           title_nl = excluded.title_nl,
           body_nl = excluded.body_nl,
           tables_json = excluded.tables_json,
           audio_urls_json = excluded.audio_urls_json,
           images_json = excluded.images_json`,
        [
          cn.id,
          cn.lesson_id,
          cn.source_section,
          cn.category,
          cn.title_nl,
          cn.body_nl,
          cn.tables_json,
          cn.audio_urls_json,
          cn.images_json,
        ]
      );
    }
    pruneRemovedRowsById(
      db,
      "culture_notes",
      seed.cultureNotes.map((cn) => cn.id)
    );

    for (const rt of seed.readingTexts) {
      db.runSync(
        `INSERT INTO reading_texts (id, order_index, source_section, title_surayt_lat, title_surayt_serto, title_nl, author_lat, author_serto, paragraphs_json, commentary_nl, glossary_json, exercises_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           order_index = excluded.order_index,
           source_section = excluded.source_section,
           title_surayt_lat = excluded.title_surayt_lat,
           title_surayt_serto = excluded.title_surayt_serto,
           title_nl = excluded.title_nl,
           author_lat = excluded.author_lat,
           author_serto = excluded.author_serto,
           paragraphs_json = excluded.paragraphs_json,
           commentary_nl = excluded.commentary_nl,
           glossary_json = excluded.glossary_json,
           exercises_json = excluded.exercises_json`,
        [
          rt.id,
          rt.order_index,
          rt.source_section,
          rt.title_surayt_lat,
          rt.title_surayt_serto,
          rt.title_nl,
          rt.author_lat ?? "",
          rt.author_serto ?? "",
          rt.paragraphs_json,
          rt.commentary_nl,
          rt.glossary_json ?? "[]",
          rt.exercises_json,
        ]
      );
    }
    pruneRemovedRowsById(
      db,
      "reading_texts",
      seed.readingTexts.map((rt) => rt.id)
    );

    for (const ex of seed.lessonExercises) {
      db.runSync(
        `INSERT INTO lesson_exercises (id, lesson_id, source_section, exercise_number, instruction_nl, items_json)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           lesson_id = excluded.lesson_id,
           source_section = excluded.source_section,
           exercise_number = excluded.exercise_number,
           instruction_nl = excluded.instruction_nl,
           items_json = excluded.items_json`,
        [
          ex.id,
          ex.lesson_id,
          ex.source_section,
          ex.exercise_number,
          ex.instruction_nl,
          ex.items_json,
        ]
      );
    }
    pruneRemovedRowsById(
      db,
      "lesson_exercises",
      seed.lessonExercises.map((ex) => ex.id)
    );

    // Remove the 4 legacy dummy lessons with dead corpus.surayt.com 404 links
    db.execSync(`
      DELETE FROM srs_cards
      WHERE status = 'new' AND total_reviews = 0 AND item_id IN (
        SELECT id FROM words
        WHERE lesson_id IN ('lesson_midyat_01', 'lesson_morgabriel_02', 'lesson_mardin_03', 'lesson_hah_04')
      );
      DELETE FROM words
      WHERE lesson_id IN ('lesson_midyat_01', 'lesson_morgabriel_02', 'lesson_mardin_03', 'lesson_hah_04');
      DELETE FROM sentences
      WHERE lesson_id IN ('lesson_midyat_01', 'lesson_morgabriel_02', 'lesson_mardin_03', 'lesson_hah_04');
      DELETE FROM lessons
      WHERE id IN ('lesson_midyat_01', 'lesson_morgabriel_02', 'lesson_mardin_03', 'lesson_hah_04');
    `);

    const runner = createStatementRunner(db);
    reconcileSrsRegistry(runner);
    if (migratedStudied > 0) rebuildItemPillars(runner);

    db.runSync(
      `INSERT INTO app_meta (key, value) VALUES ('content_version', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [String(bundledVer)]
    );
  });
}
