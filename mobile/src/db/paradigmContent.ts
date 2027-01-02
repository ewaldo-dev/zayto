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
