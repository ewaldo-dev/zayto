import argparse
import asyncio
import json
import logging
import os
import re
import sqlite3
import sys
from pathlib import Path
from typing import Any

SCRAPER_DIR = Path(__file__).resolve().parent.parent
if str(SCRAPER_DIR) not in sys.path:
    sys.path.insert(0, str(SCRAPER_DIR))

from data.dictionary_cleanup_data import CANONICAL_WORD_MERGES  # noqa: E402
from processors.content_hygiene import clean_content_hygiene  # noqa: E402
from processors.dictionary_cleaner import clean_dictionary_entries  # noqa: E402
from processors.learning_path_builder import (  # noqa: E402
    LEARNING_PATH_PATH,
    apply_learning_path,
    load_learning_path,
    write_chapter_paradigms,
)
from processors.paradigm_builder import (  # noqa: E402
    PARADIGMS_PATH,
    load_paradigms,
    write_paradigms,
)
from processors.sentence_batch_aligner import apply_phase2_alignment  # noqa: E402
from processors.sentence_hygiene import apply_sentence_hygiene  # noqa: E402
from processors.unicode_normalizer import SuraytUnicodeNormalizer  # noqa: E402
from scrapers.audio_downloader import SuraytAudioDownloader  # noqa: E402
from scrapers.full_course_scraper import run_full_scrape  # noqa: E402

DUPLICATE_KEEP_IDS = frozenset(entry["keep_id"] for entry in CANONICAL_WORD_MERGES)


def _unlink_with_sidecars(path: Path) -> None:
    """Remove a SQLite file and any WAL/SHM sidecars if present."""
    for candidate in (path, Path(f"{path}-wal"), Path(f"{path}-shm")):
        if candidate.exists():
            candidate.unlink()


def _unlink_sidecars(path: Path) -> None:
    """Remove WAL/SHM sidecars for a SQLite file without touching the main file."""
    for candidate in (Path(f"{path}-wal"), Path(f"{path}-shm")):
        if candidate.exists():
            candidate.unlink()


def _read_existing_content_version(db_path: Path) -> int | None:
    """Read current content_version from an existing database, or None if unavailable."""
    if not db_path.exists():
        return None
    conn = sqlite3.connect(str(db_path))
    try:
        row = conn.execute("SELECT value FROM app_meta WHERE key = 'content_version'").fetchone()
        if row and str(row[0]).isdigit():
            return int(row[0])
        return None
    except sqlite3.OperationalError:
        return None
    finally:
        conn.close()


logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

SEED_JSON_PATH = SCRAPER_DIR / "surayt_seed.json"
MOBILE_DB_PATH = SCRAPER_DIR.parent / "mobile" / "assets" / "database" / "surayt.db"
MOBILE_ASSETS_DIR = SCRAPER_DIR.parent / "mobile" / "assets"


DDL_SCHEMA = """
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS lessons (
    id TEXT PRIMARY KEY NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    title_nl TEXT NOT NULL,
    title_surayt_lat TEXT NOT NULL,
    title_surayt_serto TEXT NOT NULL,
    location_theme TEXT NOT NULL,
    order_index INTEGER NOT NULL,
    course_part INTEGER NOT NULL DEFAULT 1,
    source_section TEXT NOT NULL DEFAULT '',
    description_nl TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS words (
    id TEXT PRIMARY KEY NOT NULL,
    lesson_id TEXT REFERENCES lessons(id) ON DELETE SET NULL,
    source_section TEXT,
    surayt_lat TEXT NOT NULL,
    surayt_lat_search TEXT NOT NULL,
    surayt_serto TEXT NOT NULL,
    surayt_serto_unvocalized TEXT NOT NULL,
    root_radicals TEXT,
    part_of_speech TEXT NOT NULL,
    gender TEXT,
    plural_lat TEXT,
    plural_serto TEXT,
    translation_nl TEXT NOT NULL,
    translation_en TEXT NOT NULL,
    translation_de TEXT NOT NULL,
    audio_url TEXT,
    audio_alt_url TEXT,
    audio_verified INTEGER NOT NULL DEFAULT 0,
    audio_local TEXT,
    category TEXT NOT NULL DEFAULT 'alledaags',
    priority_tier INTEGER NOT NULL DEFAULT 2
);

CREATE INDEX IF NOT EXISTS idx_words_lat_search ON words(surayt_lat_search);
CREATE INDEX IF NOT EXISTS idx_words_serto_unvoc ON words(surayt_serto_unvocalized);
CREATE INDEX IF NOT EXISTS idx_words_root ON words(root_radicals);
CREATE INDEX IF NOT EXISTS idx_words_category ON words(category);
CREATE INDEX IF NOT EXISTS idx_words_lesson ON words(lesson_id);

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

CREATE TABLE IF NOT EXISTS verb_conjugations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    word_id TEXT NOT NULL REFERENCES words(id) ON DELETE CASCADE,
    tense TEXT NOT NULL,
    person TEXT NOT NULL,
    surayt_lat TEXT NOT NULL,
    surayt_serto TEXT NOT NULL,
    UNIQUE(word_id, tense, person)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_conj_unique ON verb_conjugations(word_id, tense, person);

CREATE TABLE IF NOT EXISTS sentences (
    id TEXT PRIMARY KEY NOT NULL,
    lesson_id TEXT REFERENCES lessons(id) ON DELETE SET NULL,
    source_section TEXT,
    surayt_lat TEXT NOT NULL,
    surayt_serto TEXT NOT NULL,
    surayt_serto_unvocalized TEXT NOT NULL,
    translation_nl TEXT NOT NULL,
    translation_en TEXT NOT NULL,
    translation_de TEXT NOT NULL,
    category TEXT NOT NULL,
    audio_url TEXT,
    audio_alt_url TEXT,
    audio_verified INTEGER NOT NULL DEFAULT 0,
    audio_local TEXT,
    word_tokens_json TEXT NOT NULL,
    sentence_kind TEXT NOT NULL DEFAULT 'conversation',
    audio_bytes INTEGER,
    build_chunks_json TEXT,
    source_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_sentences_lesson_kind ON sentences(lesson_id, sentence_kind);

CREATE TABLE IF NOT EXISTS sentence_words (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sentence_id TEXT NOT NULL REFERENCES sentences(id) ON DELETE CASCADE,
    token_norm TEXT NOT NULL,
    word_id TEXT REFERENCES words(id) ON DELETE CASCADE,
    is_core INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_sentence_words_sentence ON sentence_words(sentence_id);
CREATE INDEX IF NOT EXISTS idx_sentence_words_word ON sentence_words(word_id);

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

CREATE TABLE IF NOT EXISTS srs_cards (
    item_id TEXT PRIMARY KEY NOT NULL,
    item_type TEXT NOT NULL DEFAULT 'word',
    status TEXT NOT NULL DEFAULT 'new',
    easiness_factor REAL NOT NULL DEFAULT 2.5,
    stability REAL NOT NULL DEFAULT 0.0,
    difficulty REAL NOT NULL DEFAULT 5.0,
    interval_days INTEGER NOT NULL DEFAULT 0,
    repetitions INTEGER NOT NULL DEFAULT 0,
    lapses INTEGER NOT NULL DEFAULT 0,
    correct_streak INTEGER NOT NULL DEFAULT 0,
    total_reviews INTEGER NOT NULL DEFAULT 0,
    total_correct INTEGER NOT NULL DEFAULT 0,
    avg_response_ms INTEGER NOT NULL DEFAULT 0,
    last_reviewed_at INTEGER,
    next_review_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS srs_review_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id TEXT NOT NULL,
    skill_pillar TEXT NOT NULL,
    rating INTEGER NOT NULL,
    is_correct INTEGER NOT NULL,
    response_time_ms INTEGER NOT NULL,
    reviewed_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS daily_activity (
    date_iso TEXT PRIMARY KEY NOT NULL,
    study_seconds INTEGER NOT NULL DEFAULT 0,
    reviews_completed INTEGER NOT NULL DEFAULT 0,
    lessons_completed INTEGER NOT NULL DEFAULT 0,
    xp_earned INTEGER NOT NULL DEFAULT 0
);
"""


class SuraytDatabaseBuilder:
    def __init__(self, seed_path: Path = SEED_JSON_PATH, db_path: Path = MOBILE_DB_PATH):
        self.seed_path = seed_path
        self.db_path = db_path
        self.normalizer = SuraytUnicodeNormalizer()

    @staticmethod
    def strip_latin_diacritics_for_search(surayt_lat: str) -> str:
        """Enables standard QWERTY search (e.g., 'slomo' matches 'šlomo', 'kthowo' matches 'kṯowo')."""
        if not surayt_lat:
            return ""
        text = surayt_lat.lower().strip()
        simple_map = str.maketrans(
            {
                "š": "s",
                "č": "c",
                "ġ": "g",
                "ḥ": "h",
                "ṭ": "t",
                "ṣ": "s",
                "ḏ": "d",
                "ṯ": "t",
                "ž": "z",
                "ë": "e",
                "ʻ": "",
                "'": "",
            }
        )
        simple = text.translate(simple_map)
        digraph_replacements = {
            "š": "sh",
            "č": "ch",
            "ġ": "gh",
            "ḏ": "dh",
            "ṯ": "th",
            "ž": "zh",
            "ḥ": "h",
            "ṭ": "t",
            "ṣ": "s",
            "ë": "e",
            "ʻ": "",
            "'": "",
        }
        digraph = text
        for old, new in digraph_replacements.items():
            digraph = digraph.replace(old, new)

        if simple != digraph:
            return f"{simple} {digraph}"
        return simple

    DUMMY_LESSON_IDS = {
        "lesson_midyat_01",
        "lesson_morgabriel_02",
        "lesson_mardin_03",
        "lesson_hah_04",
    }

    def merge_scraped_into_seed(
        self, seed_data: dict[str, Any], scraped_data: dict[str, Any], clean: bool = True
    ) -> dict[str, Any]:
        """
        Merges existing surayt_seed.json with freshly scraped data from textbook.surayt.com.
        When clean=True, removes the 4 legacy dummy lessons and dead corpus.surayt.com links.
        """
        if clean:
            lessons_map = {}
            existing_words_by_id = {
                w["id"]: w
                for w in seed_data.get("words", [])
                if w.get("lesson_id") not in self.DUMMY_LESSON_IDS
            }
            words_map = {}
            sents_map = {}
        else:
            lessons_map = {lesson["id"]: lesson for lesson in seed_data.get("lessons", [])}
            existing_words_by_id = {w["id"]: w for w in seed_data.get("words", [])}
            words_map = dict(existing_words_by_id)
            sents_map = {s["id"]: s for s in seed_data.get("sentences", [])}

        for s_lesson in scraped_data.get("lessons", []):
            lessons_map[s_lesson["id"]] = s_lesson

        for s_word in scraped_data.get("words", []):
            existing = existing_words_by_id.get(s_word["id"])
            if existing:
                # Preserve manually enriched roots and conjugations
                if not s_word.get("root_radicals") and existing.get("root_radicals"):
                    s_word["root_radicals"] = existing["root_radicals"]
                if not s_word.get("conjugations") and existing.get("conjugations"):
                    s_word["conjugations"] = existing["conjugations"]
            words_map[s_word["id"]] = s_word

        for s_sent in scraped_data.get("sentences", []):
            sents_map[s_sent["id"]] = s_sent

        seed_data["lessons"] = sorted(lessons_map.values(), key=lambda x: x["order_index"])
        seed_data["words"] = list(words_map.values())
        seed_data["sentences"] = list(sents_map.values())
        return seed_data

    def upsert_sqlite_database(
        self,
        data: dict[str, Any],
        content_version: int = 1,
        clean_rebuild: bool = False,
        paradigms: list[dict[str, Any]] | None = None,
        learning_path: dict[str, Any] | None = None,
        enrich_staging_path: Path | None = None,
    ) -> None:
        """
        Writes or updates (UPSERT) all lessons, words, and sentences into surayt.db.
        When clean_rebuild=True, builds into a temporary file and atomically replaces
        the target only after every step (including enrichment and paradigms) succeeds.
        """
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        build_path = self.db_path.with_suffix(".db.tmp") if clean_rebuild else self.db_path
        if clean_rebuild:
            _unlink_with_sidecars(build_path)

        try:
            self._write_base_seed(build_path, data, content_version)
            if enrich_staging_path is not None:
                from processors.curriculum_enricher import enrich_surayt_database

                enrich_surayt_database(
                    db_path=build_path,
                    staging_path=enrich_staging_path,
                    bump_version=False,
                )
            self._finalize_database(
                build_path,
                content_version=content_version,
                run_cleanup=enrich_staging_path is None,
                paradigms=paradigms,
                learning_path=learning_path,
                force_delete_journal=clean_rebuild,
            )
            if clean_rebuild:
                _unlink_sidecars(self.db_path)
                os.replace(build_path, self.db_path)
        except Exception:
            if clean_rebuild:
                _unlink_with_sidecars(build_path)
            raise
        logger.info(f"Database UPSERT completed (version {content_version}): {self.db_path}")

    def _write_base_seed(
        self,
        target_path: Path,
        data: dict[str, Any],
        content_version: int,
    ) -> None:
        conn = sqlite3.connect(str(target_path))
        try:
            self._upsert_seed_tables(conn, data, content_version)
            conn.commit()
        finally:
            conn.close()

    def _finalize_database(
        self,
        target_path: Path,
        *,
        content_version: int,
        run_cleanup: bool,
        paradigms: list[dict[str, Any]] | None,
        learning_path: dict[str, Any] | None,
        force_delete_journal: bool,
    ) -> None:
        conn = sqlite3.connect(str(target_path))
        try:
            conn.execute("PRAGMA foreign_keys = ON;")
            if run_cleanup:
                clean_dictionary_entries(conn)
                clean_content_hygiene(conn)
                apply_sentence_hygiene(conn, bump_version=False)
                prev_row_factory = conn.row_factory
                conn.row_factory = sqlite3.Row
                try:
                    apply_phase2_alignment(conn)
                finally:
                    conn.row_factory = prev_row_factory
            conn.execute(
                """
                INSERT INTO app_meta (key, value) VALUES ('content_version', ?)
                ON CONFLICT(key) DO UPDATE SET value = excluded.value
                """,
                (str(content_version),),
            )
            # Last, because the steps above can still add or remove words.
            if learning_path is not None:
                apply_learning_path(conn, learning_path)
            if paradigms is not None:
                write_paradigms(conn, paradigms)
                if learning_path is not None:
                    write_chapter_paradigms(conn, learning_path)

            conn.execute("PRAGMA user_version = 2;")
            conn.commit()
            if force_delete_journal:
                conn.execute("PRAGMA journal_mode = DELETE;")
        finally:
            conn.close()

    def _upsert_seed_tables(
        self,
        conn: sqlite3.Connection,
        data: dict[str, Any],
        content_version: int,
    ) -> None:
        cursor = conn.cursor()
        cursor.executescript(DDL_SCHEMA)
        for additive_ddl in (
            "ALTER TABLE reading_texts ADD COLUMN author_lat TEXT NOT NULL DEFAULT '';",
            "ALTER TABLE reading_texts ADD COLUMN author_serto TEXT NOT NULL DEFAULT '';",
            "ALTER TABLE reading_texts ADD COLUMN glossary_json TEXT NOT NULL DEFAULT '[]';",
        ):
            try:
                cursor.execute(additive_ddl)
            except sqlite3.OperationalError:
                pass

        # Persist content_version so the React Native app knows when to sync bundled content
        cursor.execute(
            """
            INSERT INTO app_meta (key, value) VALUES ('content_version', ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value
            """,
            (str(content_version),),
        )

        # 1. UPSERT Lessons
        for lesson in data.get("lessons", []):
            cursor.execute(
                """
                INSERT INTO lessons (
                    id, slug, title_nl, title_surayt_lat, title_surayt_serto,
                    location_theme, order_index, course_part, source_section, description_nl
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    slug = excluded.slug,
                    title_nl = excluded.title_nl,
                    title_surayt_lat = excluded.title_surayt_lat,
                    title_surayt_serto = excluded.title_surayt_serto,
                    location_theme = excluded.location_theme,
                    order_index = excluded.order_index,
                    course_part = excluded.course_part,
                    source_section = excluded.source_section,
                    description_nl = excluded.description_nl
                """,
                (
                    lesson["id"],
                    lesson["slug"],
                    lesson["title_nl"],
                    lesson["title_surayt_lat"],
                    lesson["title_surayt_serto"],
                    lesson["location_theme"],
                    lesson["order_index"],
                    lesson.get("course_part", 1),
                    lesson.get("source_section", ""),
                    lesson["description_nl"],
                ),
            )

        lesson_order_map: dict[str, int] = {
            lesson["id"]: int(lesson.get("order_index", 9999)) for lesson in data.get("lessons", [])
        }

        # 2. Deduplicate canonical lemmas and UPSERT Words, lesson_words, and Conjugations
        canonical_groups: dict[str, list[dict[str, Any]]] = {}
        for word in data.get("words", []):
            voc, unvoc = self.normalizer.normalize_serto(word["surayt_serto"])
            surayt_lat = self.normalizer.normalize_latin(word["surayt_lat"])
            lat_clean = re.sub(
                r"\s*\((?:m\.|f\.|v\.|pl\.|sg\.|m\.ev\.|m\./ev\.|m\./f\.|L\.\d+)\)",
                "",
                surayt_lat,
                flags=re.IGNORECASE,
            )
            lat_key = re.sub(r"\s+", " ", lat_clean).strip().lower()
            serto_key = re.sub(r"\s+", " ", re.sub(r"\([^)]*\)", "", unvoc)).strip()
            lemma_key = f"{lat_key}||{serto_key}"
            prepared = {
                **word,
                "_voc": voc,
                "_unvoc": unvoc,
                "_surayt_lat": surayt_lat,
            }
            canonical_groups.setdefault(lemma_key, []).append(prepared)

        for group in canonical_groups.values():
            group.sort(
                key=lambda w: (
                    0 if w["id"] in DUPLICATE_KEEP_IDS else 1,
                    lesson_order_map.get(w.get("lesson_id") or "", 9999),
                    w["id"],
                )
            )
            primary = group[0]
            canonical_id = primary["id"]
            surayt_lat = primary["_surayt_lat"]
            voc = primary["_voc"]
            unvoc = primary["_unvoc"]
            search_key = self.strip_latin_diacritics_for_search(surayt_lat)

            # Merge richest attributes across all lesson occurrences of this lemma
            best_gender = next((w.get("gender") for w in group if w.get("gender")), None)
            best_plural_lat = next(
                (w.get("plural_lat") for w in group if w.get("plural_lat")), None
            )
            best_plural_serto = next(
                (w.get("plural_serto") for w in group if w.get("plural_serto")), None
            )
            best_root = next(
                (w.get("root_radicals") for w in group if w.get("root_radicals")), None
            )
            best_audio_word = next(
                (w for w in group if int(w.get("audio_verified", 0)) == 1 and w.get("audio_url")),
                next((w for w in group if w.get("audio_url") or w.get("audio_alt_url")), primary),
            )

            # Pick the richest Dutch gloss without creating apostrophe-variant duplicates
            def _norm_gloss(text: str) -> str:
                return (
                    re.sub(r"\s+", " ", text.replace("\u2019", "'").replace("\u2018", "'"))
                    .strip()
                    .lower()
                )

            nl_candidates = [
                (w.get("translations", {}).get("nl") or "").strip()
                for w in group
                if (w.get("translations", {}).get("nl") or "").strip()
            ]
            best_nl = nl_candidates[0] if nl_candidates else ""
            best_nl_norm = _norm_gloss(best_nl)
            for cand in nl_candidates[1:]:
                cand_norm = _norm_gloss(cand)
                if cand_norm == best_nl_norm:
                    continue
                if best_nl_norm in cand_norm and len(cand) > len(best_nl):
                    best_nl = cand
                    best_nl_norm = cand_norm

            trans = primary.get("translations", {})
            cursor.execute(
                """
                INSERT INTO words (
                    id, lesson_id, source_section, surayt_lat, surayt_lat_search, surayt_serto,
                    surayt_serto_unvocalized, root_radicals, part_of_speech, gender,
                    plural_lat, plural_serto, translation_nl, translation_en,
                    translation_de, audio_url, audio_alt_url, audio_verified, audio_local, category
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    lesson_id = excluded.lesson_id,
                    source_section = COALESCE(excluded.source_section, words.source_section),
                    surayt_lat = excluded.surayt_lat,
                    surayt_lat_search = excluded.surayt_lat_search,
                    surayt_serto = excluded.surayt_serto,
                    surayt_serto_unvocalized = excluded.surayt_serto_unvocalized,
                    root_radicals = COALESCE(excluded.root_radicals, words.root_radicals),
                    part_of_speech = excluded.part_of_speech,
                    gender = COALESCE(excluded.gender, words.gender),
                    plural_lat = COALESCE(excluded.plural_lat, words.plural_lat),
                    plural_serto = COALESCE(excluded.plural_serto, words.plural_serto),
                    translation_nl = excluded.translation_nl,
                    translation_en = excluded.translation_en,
                    translation_de = excluded.translation_de,
                    audio_url = COALESCE(excluded.audio_url, words.audio_url),
                    audio_alt_url = COALESCE(excluded.audio_alt_url, words.audio_alt_url),
                    audio_verified = excluded.audio_verified,
                    audio_local = COALESCE(excluded.audio_local, words.audio_local),
                    category = excluded.category
                """,
                (
                    canonical_id,
                    primary.get("lesson_id"),
                    primary.get("source_section"),
                    surayt_lat,
                    search_key,
                    voc,
                    unvoc,
                    best_root,
                    primary.get("part_of_speech", "noun"),
                    best_gender,
                    best_plural_lat,
                    best_plural_serto,
                    best_nl,
                    trans.get("en", ""),
                    trans.get("de", ""),
                    best_audio_word.get("audio_url"),
                    best_audio_word.get("audio_alt_url"),
                    int(best_audio_word.get("audio_verified", 0)),
                    best_audio_word.get("audio_local"),
                    primary.get("category", "alledaags"),
                ),
            )

            # INSERT OR IGNORE: only create an SRS card for newly added canonical words
            cursor.execute(
                """
                INSERT OR IGNORE INTO srs_cards (item_id, item_type, status, next_review_at)
                VALUES (?, 'word', 'new', 0)
                """,
                (canonical_id,),
            )

            for occ in group:
                occ_lesson_id = occ.get("lesson_id")
                if occ_lesson_id:
                    occ_nl = (occ.get("translations", {}).get("nl") or "").strip()
                    context_nl = occ_nl if occ_nl and _norm_gloss(occ_nl) != best_nl_norm else None
                    cursor.execute(
                        """
                        INSERT INTO lesson_words (lesson_id, word_id, source_section, context_translation_nl)
                        VALUES (?, ?, ?, ?)
                        ON CONFLICT(lesson_id, word_id) DO UPDATE SET
                            source_section = COALESCE(excluded.source_section, lesson_words.source_section),
                            context_translation_nl = COALESCE(excluded.context_translation_nl, lesson_words.context_translation_nl)
                        """,
                        (
                            occ_lesson_id,
                            canonical_id,
                            occ.get("source_section"),
                            context_nl,
                        ),
                    )

                for conj in occ.get("conjugations", []):
                    cursor.execute(
                        """
                        INSERT INTO verb_conjugations (word_id, tense, person, surayt_lat, surayt_serto)
                        VALUES (?, ?, ?, ?, ?)
                        ON CONFLICT(word_id, tense, person) DO UPDATE SET
                            surayt_lat = excluded.surayt_lat,
                            surayt_serto = excluded.surayt_serto
                        """,
                        (
                            canonical_id,
                            conj["tense"],
                            conj["person"],
                            self.normalizer.normalize_latin(conj["surayt_lat"]),
                            self.normalizer.normalize_serto(conj["surayt_serto"])[0],
                        ),
                    )

        # 3. UPSERT Sentences (filtering out 1-word headers, numbered vocab lines, and non-Dutch stubs)
        for sent in data.get("sentences", []):
            voc, unvoc = self.normalizer.normalize_serto(sent["surayt_serto"])
            surayt_lat = self.normalizer.normalize_latin(sent["surayt_lat"])
            trans = sent.get("translations", {})
            nl_text = (trans.get("nl") or "").strip()
            lat_tokens = [tok for tok in re.split(r"[\s.,;:!?()\[\]\"'«»/]+", surayt_lat) if tok]
            if (
                len(lat_tokens) < 2
                or re.match(r"^\d+\.\s", surayt_lat.strip())
                or nl_text.lower() == "schule"
            ):
                continue

            cursor.execute(
                """
                INSERT INTO sentences (
                    id, lesson_id, source_section, surayt_lat, surayt_serto, surayt_serto_unvocalized,
                    translation_nl, translation_en, translation_de,
                    category, audio_url, audio_alt_url, audio_verified, audio_local, word_tokens_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
                    word_tokens_json = excluded.word_tokens_json
                """,
                (
                    sent["id"],
                    sent.get("lesson_id"),
                    sent.get("source_section"),
                    surayt_lat,
                    voc,
                    unvoc,
                    trans.get("nl", ""),
                    trans.get("en", ""),
                    trans.get("de", ""),
                    sent.get("category", "alledaags"),
                    sent.get("audio_url"),
                    sent.get("audio_alt_url"),
                    int(sent.get("audio_verified", 0)),
                    sent.get("audio_local"),
                    json.dumps(sent.get("word_tokens", []), ensure_ascii=False),
                ),
            )

        # 4. UPSERT Alphabet Letters
        for letter in data.get("alphabet_letters", []):
            cursor.execute(
                """
                INSERT INTO alphabet_letters (
                    id, order_syriac, order_latin, name_lat, latin_char, latin_upper,
                    phonetic_value, serto_isolated, serto_initial, serto_medial, serto_final,
                    joining_type, example_initial_serto, example_medial_serto, example_final_serto,
                    is_begadkefat, is_variant, begadkefat_json, pronunciation_note_nl, examples_json,
                    audio_url, audio_alt_url, audio_verified, audio_kind, audio_example_label
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
                    audio_example_label = excluded.audio_example_label
                """,
                (
                    letter["id"],
                    letter["order_syriac"],
                    letter["order_latin"],
                    letter["name_lat"],
                    letter["latin_char"],
                    letter["latin_upper"],
                    letter["phonetic_value"],
                    letter["serto_isolated"],
                    letter.get("serto_initial", ""),
                    letter.get("serto_medial", ""),
                    letter.get("serto_final", ""),
                    letter.get("joining_type", "dual"),
                    letter.get("example_initial_serto", ""),
                    letter.get("example_medial_serto", ""),
                    letter.get("example_final_serto", ""),
                    1 if letter.get("is_begadkefat") else 0,
                    1
                    if letter.get(
                        "is_variant", letter["order_syriac"] in {3, 5, 6, 8, 12, 17, 24, 29, 31}
                    )
                    else 0,
                    json.dumps(letter.get("begadkefat_examples", []), ensure_ascii=False),
                    letter.get("pronunciation_note_nl", ""),
                    json.dumps(letter.get("examples", []), ensure_ascii=False),
                    letter.get("audio_url"),
                    letter.get("audio_alt_url"),
                    int(letter.get("audio_verified", 0)),
                    letter.get("audio_kind", "letter_name"),
                    letter.get("audio_example_label", ""),
                ),
            )

        # 5. UPSERT Alphabet Vowels
        for vowel in data.get("alphabet_vowels", []):
            cursor.execute(
                """
                INSERT INTO alphabet_vowels (
                    id, order_index, system, name_lat, latin_value, symbol_serto,
                    position, is_short, explanation_nl, examples_json,
                    audio_url, audio_alt_url, audio_verified
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
                    audio_verified = excluded.audio_verified
                """,
                (
                    vowel["id"],
                    vowel["order_index"],
                    vowel["system"],
                    vowel["name_lat"],
                    vowel["latin_value"],
                    vowel.get("symbol_serto", ""),
                    vowel.get("position", "above"),
                    1 if vowel.get("is_short") else 0,
                    vowel.get("explanation_nl", ""),
                    json.dumps(vowel.get("examples", []), ensure_ascii=False),
                    vowel.get("audio_url"),
                    vowel.get("audio_alt_url"),
                    int(vowel.get("audio_verified", 0)),
                ),
            )

        # 6. UPSERT Grammar Sections
        for gram in data.get("grammar_sections", []):
            cursor.execute(
                """
                INSERT INTO grammar_sections (
                    id, lesson_id, source_section, order_index, title_nl,
                    title_surayt_lat, title_surayt_serto, summary_nl, blocks_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    lesson_id = excluded.lesson_id,
                    source_section = excluded.source_section,
                    order_index = excluded.order_index,
                    title_nl = excluded.title_nl,
                    title_surayt_lat = excluded.title_surayt_lat,
                    title_surayt_serto = excluded.title_surayt_serto,
                    summary_nl = excluded.summary_nl,
                    blocks_json = excluded.blocks_json
                """,
                (
                    gram["id"],
                    gram.get("lesson_id"),
                    gram["source_section"],
                    gram["order_index"],
                    gram["title_nl"],
                    gram.get("title_surayt_lat", ""),
                    gram.get("title_surayt_serto", ""),
                    gram.get("summary_nl", ""),
                    json.dumps(gram.get("blocks", {}), ensure_ascii=False),
                ),
            )

        # 7. UPSERT Culture Notes (incl. Numbers & Clock)
        for cult in data.get("culture_notes", []):
            cursor.execute(
                """
                INSERT INTO culture_notes (
                    id, lesson_id, source_section, category, title_nl,
                    body_nl, tables_json, audio_urls_json, images_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    lesson_id = excluded.lesson_id,
                    source_section = excluded.source_section,
                    category = excluded.category,
                    title_nl = excluded.title_nl,
                    body_nl = excluded.body_nl,
                    tables_json = excluded.tables_json,
                    audio_urls_json = excluded.audio_urls_json,
                    images_json = excluded.images_json
                """,
                (
                    cult["id"],
                    cult.get("lesson_id"),
                    cult["source_section"],
                    cult.get("category", "culture"),
                    cult["title_nl"],
                    cult.get("body_nl", ""),
                    json.dumps(cult.get("tables", []), ensure_ascii=False),
                    json.dumps(cult.get("audio_candidates", []), ensure_ascii=False),
                    json.dumps(cult.get("images", []), ensure_ascii=False),
                ),
            )

        # 8. UPSERT Reading Texts (Part 3 Qëryono)
        for read_item in data.get("reading_texts", []):
            cursor.execute(
                """
                INSERT INTO reading_texts (
                    id, order_index, source_section, title_surayt_lat, title_surayt_serto,
                    title_nl, author_lat, author_serto, paragraphs_json, commentary_nl,
                    glossary_json, exercises_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
                    exercises_json = excluded.exercises_json
                """,
                (
                    read_item["id"],
                    read_item["order_index"],
                    read_item["source_section"],
                    read_item["title_surayt_lat"],
                    read_item.get("title_surayt_serto", ""),
                    read_item["title_nl"],
                    read_item.get("author_lat", ""),
                    read_item.get("author_serto", ""),
                    json.dumps(read_item.get("paragraphs", []), ensure_ascii=False),
                    read_item.get("commentary_nl", ""),
                    json.dumps(read_item.get("glossary", []), ensure_ascii=False),
                    json.dumps(read_item.get("exercises", []), ensure_ascii=False),
                ),
            )

        # 9. UPSERT Lesson Exercises
        for ex in data.get("lesson_exercises", []):
            cursor.execute(
                """
                INSERT INTO lesson_exercises (
                    id, lesson_id, source_section, exercise_number, instruction_nl, items_json
                ) VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    lesson_id = excluded.lesson_id,
                    source_section = excluded.source_section,
                    exercise_number = excluded.exercise_number,
                    instruction_nl = excluded.instruction_nl,
                    items_json = excluded.items_json
                """,
                (
                    ex["id"],
                    ex.get("lesson_id"),
                    ex["source_section"],
                    ex["exercise_number"],
                    ex["instruction_nl"],
                    json.dumps(ex.get("items", []), ensure_ascii=False),
                ),
            )


async def main() -> None:
    parser = argparse.ArgumentParser(description="Surayt Scraper & SQLite Upsert Pipeline")
    parser.add_argument(
        "--scrape", action="store_true", help="Scrape live lessons from textbook.surayt.com"
    )
    parser.add_argument(
        "--max-units", type=int, default=None, help="Limit number of chapters to scrape (e.g., 4)"
    )
    parser.add_argument(
        "--download-audio", action="store_true", help="Download and normalize all .mp3 files"
    )
    parser.add_argument(
        "--version",
        type=int,
        default=None,
        help="Target content_version (defaults to current version in existing DB)",
    )
    parser.add_argument(
        "--clean-rebuild",
        action="store_true",
        help="Rebuild surayt.db cleanly without legacy dummy lessons",
    )
    parser.add_argument(
        "--paradigms", type=Path, default=PARADIGMS_PATH, help="Reviewed paradigms to write"
    )
    parser.add_argument(
        "--learning-path",
        type=Path,
        default=LEARNING_PATH_PATH,
        help="Reviewed chapters and cards to write",
    )
    parser.add_argument(
        "--no-enrich",
        action="store_true",
        help="Skip curriculum_enricher staging merge (useful for isolated seed tests)",
    )
    args = parser.parse_args()

    paradigms = load_paradigms(args.paradigms)
    learning_path = load_learning_path(args.learning_path)
    builder = SuraytDatabaseBuilder()
    version = args.version
    if version is None:
        version = _read_existing_content_version(builder.db_path)
        if version is None:
            raise ValueError(
                "--version is required when no existing database with content_version is present."
            )

    seed_data = json.loads(SEED_JSON_PATH.read_text(encoding="utf-8"))

    if args.scrape:
        logger.info(
            "Starting live 5-part Dutch scrape of Šlomo Surayt (textbook.surayt.com/nl/)..."
        )
        seed_data = await run_full_scrape(
            parts={1, 2, 3, 4, 5},
            verify_audio=True,
            seed_out=SEED_JSON_PATH,
        )

    if args.download_audio:
        downloader = SuraytAudioDownloader(output_base_dir=MOBILE_ASSETS_DIR)
        all_media = seed_data.get("words", []) + seed_data.get("sentences", [])
        await downloader.download_batch(all_media)

    enrich_path: Path | None = None
    if not args.no_enrich:
        from processors.curriculum_enricher import TRANSLATED_STAGING_PATH

        if TRANSLATED_STAGING_PATH.exists():
            enrich_path = TRANSLATED_STAGING_PATH

    builder.upsert_sqlite_database(
        seed_data,
        content_version=version,
        clean_rebuild=args.clean_rebuild or args.scrape,
        paradigms=paradigms,
        learning_path=learning_path,
        enrich_staging_path=enrich_path,
    )


if __name__ == "__main__":
    asyncio.run(main())
