import asyncio
import json
import sqlite3

import pytest

from processors import db_builder
from processors.db_builder import SuraytDatabaseBuilder


@pytest.mark.integration
def test_upsert_populates_tables_and_search_index(populated_test_db):
    conn, _, _ = populated_test_db
    cur = conn.cursor()

    assert cur.execute("SELECT COUNT(*) FROM lessons").fetchone()[0] == 1
    assert cur.execute("SELECT COUNT(*) FROM words").fetchone()[0] == 1
    assert cur.execute("SELECT COUNT(*) FROM sentences").fetchone()[0] == 1

    row = cur.execute(
        "SELECT surayt_lat FROM words WHERE surayt_lat_search LIKE ?",
        ("%slomo%",),
    ).fetchone()
    assert row is not None
    assert row[0] == "šlomo"


@pytest.mark.integration
def test_upsert_preserves_user_srs_progress_in_isolated_db(populated_test_db):
    conn, db_path, seed_data = populated_test_db
    cur = conn.cursor()

    cur.execute(
        """
        UPDATE srs_cards
        SET status = 'mastered', repetitions = 12, interval_days = 45, easiness_factor = 2.8
        WHERE item_id = 'w_slomo'
        """
    )
    conn.commit()

    # Run a second UPSERT against the isolated test DB (never touches production DB)
    builder = SuraytDatabaseBuilder(db_path=db_path)
    builder.upsert_sqlite_database(seed_data, content_version=2)

    after = cur.execute(
        "SELECT status, repetitions, interval_days FROM srs_cards WHERE item_id = 'w_slomo'"
    ).fetchone()
    assert after == ("mastered", 12, 45)


@pytest.mark.integration
def test_every_lesson_has_at_least_one_word(populated_test_db):
    conn, _, _ = populated_test_db
    cur = conn.cursor()

    empty_lessons = cur.execute(
        """
        SELECT l.id
        FROM lessons l
        LEFT JOIN words w ON w.lesson_id = l.id
        GROUP BY l.id
        HAVING COUNT(w.id) = 0
        """
    ).fetchall()
    assert empty_lessons == []


@pytest.mark.integration
def test_upsert_populates_schema_v2_tables_and_sets_user_version(
    isolated_db_path, sample_seed_data
):
    v2_seed = {
        **sample_seed_data,
        "alphabet_letters": [
            {
                "id": "alpha_01_a",
                "order_syriac": 1,
                "order_latin": 1,
                "name_lat": "Olaf",
                "latin_char": "a",
                "latin_upper": "A",
                "phonetic_value": "a",
                "serto_isolated": "ܐ",
                "serto_initial": "ܐ",
                "serto_medial": "",
                "serto_final": "ـܐ",
                "joining_type": "right_only",
                "example_initial_serto": "ܐܰܒܐ",
                "example_medial_serto": "",
                "example_final_serto": "ܒܰܒܐ",
                "is_begadkefat": False,
                "begadkefat_examples": [],
                "pronunciation_note_nl": "Eerste letter.",
                "examples": [],
                "audio_url": "https://textbook.surayt.com/files/14209.mp3",
                "audio_alt_url": None,
                "audio_verified": 1,
            }
        ],
        "alphabet_vowels": [
            {
                "id": "vowel_classic_01",
                "order_index": 1,
                "system": "classical",
                "name_lat": "Pṯoḥo",
                "latin_value": "a",
                "symbol_serto": "ܰ",
                "position": "above",
                "is_short": False,
                "explanation_nl": "Klassieke a-klinker.",
                "examples": [],
                "audio_url": None,
                "audio_verified": 0,
            }
        ],
        "grammar_sections": [
            {
                "id": "gram_1_1_1",
                "lesson_id": "lesson_01",
                "source_section": "1.1.1",
                "order_index": 1,
                "title_nl": "Een taal, twee alfabetten",
                "title_surayt_lat": "Olafbeṯ",
                "title_surayt_serto": "ܐܳܠܰܦܒܶܝܬ݂",
                "summary_nl": "Introductie.",
                "blocks": {"paragraphs": ["Introductie."], "tables": []},
            }
        ],
        "culture_notes": [
            {
                "id": "cult_1_8_4",
                "lesson_id": "lesson_01",
                "source_section": "1.8.4",
                "title_nl": "Getallen",
                "body_nl": "Tellen in het Surayt.",
                "items": [{"surayt_lat": "ḥa", "translation_nl": "een"}],
            }
        ],
        "reading_texts": [
            {
                "id": "read_3_1",
                "order_index": 1,
                "source_section": "3.1",
                "title_surayt_lat": "Šarbo",
                "title_surayt_serto": "ܫܰܪܒܐ",
                "title_nl": "Verhaal 1",
                "paragraphs": [{"text": "Šlomo."}],
                "commentary_nl": "Toelichting.",
                "exercises": [],
            }
        ],
        "lesson_exercises": [
            {
                "id": "ex_1_1_5_01",
                "lesson_id": "lesson_01",
                "source_section": "1.1.5",
                "exercise_number": 1,
                "instruction_nl": "Lees de letters hardop.",
                "items": [{"cells": ["Olaf", "ܐ"], "audio_candidates": []}],
            }
        ],
    }

    builder = SuraytDatabaseBuilder(db_path=isolated_db_path)
    builder.upsert_sqlite_database(v2_seed, content_version=3)

    import sqlite3

    conn = sqlite3.connect(str(isolated_db_path))
    try:
        cur = conn.cursor()
        assert cur.execute("PRAGMA user_version").fetchone()[0] == 2
        assert (
            cur.execute("SELECT value FROM app_meta WHERE key = 'content_version'").fetchone()[0]
            == "3"
        )
        assert cur.execute("SELECT COUNT(*) FROM alphabet_letters").fetchone()[0] == 1
        assert cur.execute("SELECT COUNT(*) FROM alphabet_vowels").fetchone()[0] == 1
        assert cur.execute("SELECT COUNT(*) FROM grammar_sections").fetchone()[0] == 1
        assert cur.execute("SELECT COUNT(*) FROM culture_notes").fetchone()[0] == 1
        assert cur.execute("SELECT COUNT(*) FROM reading_texts").fetchone()[0] == 1
        assert cur.execute("SELECT COUNT(*) FROM lesson_exercises").fetchone()[0] == 1
    finally:
        conn.close()


@pytest.mark.integration
def test_upsert_deduplicates_canonical_lemmas_into_lesson_words_and_filters_single_word_sentences(
    isolated_db_path, sample_seed_data
):
    import sqlite3

    dedup_seed = {
        **sample_seed_data,
        "lessons": [
            *sample_seed_data["lessons"],
            {
                "id": "lesson_02",
                "slug": "tweede-les",
                "title_nl": "Les 2: Tweede",
                "title_surayt_lat": "Tarte",
                "title_surayt_serto": "ܬܰܪܬܶܐ",
                "location_theme": "Midyat",
                "order_index": 2,
                "course_part": 1,
                "source_section": "1.2",
                "description_nl": "Tweede les",
            },
        ],
        "words": [
            *sample_seed_data["words"],
            {
                **sample_seed_data["words"][0],
                "id": "w_slomo_dup_l2",
                "lesson_id": "lesson_02",
                "translations": {"nl": "hallo, vrede", "en": "hello", "de": "hallo"},
            },
        ],
        "sentences": [
            *sample_seed_data["sentences"],
            {
                "id": "s_single_word_stub",
                "lesson_id": "lesson_01",
                "surayt_lat": "Šlomo",
                "surayt_serto": "ܫܠܳܡܳܐ",
                "translations": {"nl": "Hallo", "en": "", "de": ""},
                "category": "titel",
                "word_tokens": [],
            },
        ],
    }

    builder = SuraytDatabaseBuilder(db_path=isolated_db_path)
    builder.upsert_sqlite_database(dedup_seed, content_version=6, clean_rebuild=True)

    conn = sqlite3.connect(str(isolated_db_path))
    try:
        cur = conn.cursor()
        assert cur.execute("SELECT COUNT(*) FROM words").fetchone()[0] == 1
        assert cur.execute("SELECT COUNT(*) FROM lesson_words").fetchone()[0] == 2
        canonical_row = cur.execute(
            "SELECT id, translation_nl FROM words WHERE id = 'w_slomo'"
        ).fetchone()
        assert canonical_row is not None
        assert canonical_row[1] == "hallo, vrede"
        # Single-word stub sentence must be excluded
        assert (
            cur.execute(
                "SELECT COUNT(*) FROM sentences WHERE id = 's_single_word_stub'"
            ).fetchone()[0]
            == 0
        )
    finally:
        conn.close()


def _rebuild(
    monkeypatch,
    tmp_path,
    db_path,
    seed: dict,
    word_id: str,
    *,
    version: int | None = 37,
) -> None:
    """Run db_builder.main() --clean-rebuild with every path inside tmp_path."""
    paradigm = {
        "id": "par_fhm_i_past",
        "kind": "verb",
        "name_nl": "verstaan",
        "root": "fhm",
        "stem": "I",
        "tense": "past",
        "note_nl": None,
        "order_index": 1,
        "forms": [
            {
                "person": "3sg_m",
                "surayt_lat": "fahëm",
                "surayt_serto": "ܦܰܗܷܡ",
                "translation_nl": "hij verstond",
                "origin": "learner",
                "word_id": word_id,
                "order_index": 1,
            }
        ],
    }
    chapter = {
        "id": "lesson_p01_hallo",
        "slug": "p01-hallo",
        "title_nl": "Hallo",
        "title_surayt_lat": "šlomo",
        "title_surayt_serto": "ܫܠܳܡܐ",
        "description_nl": "Na dit hoofdstuk kun je groeten.",
        "location_theme": "Wie ben jij?",
        "order_index": 1,
        "course_part": 1,
        "word_ids": [row["id"] for row in seed["words"]],
    }
    learning_path = tmp_path / "learning_path.json"
    learning_path.write_text(json.dumps({"chapters": [chapter], "words": []}), encoding="utf-8")
    seed_path, paradigms_path = tmp_path / "seed.json", tmp_path / "paradigms.json"
    seed_path.write_text(json.dumps(seed), encoding="utf-8")
    paradigms_path.write_text(json.dumps([paradigm]), encoding="utf-8")
    monkeypatch.setattr(db_builder, "SEED_JSON_PATH", seed_path)
    monkeypatch.setattr(
        db_builder,
        "SuraytDatabaseBuilder",
        lambda: SuraytDatabaseBuilder(db_path=db_path),
    )
    argv = ["db_builder.py", "--clean-rebuild", "--no-enrich", "--paradigms", str(paradigms_path)]
    argv += ["--learning-path", str(learning_path)]
    if version is not None:
        argv += ["--version", str(version)]
    monkeypatch.setattr("sys.argv", argv)
    asyncio.run(db_builder.main())


def test_clean_rebuild_writes_the_paradigms_again(populated_test_db, monkeypatch, tmp_path):
    conn, db_path, seed = populated_test_db
    word_id = conn.execute("SELECT id FROM words LIMIT 1").fetchone()[0]
    conn.close()

    _rebuild(monkeypatch, tmp_path, db_path, seed, word_id)

    conn = sqlite3.connect(db_path)
    forms = conn.execute("SELECT paradigm_id, word_id FROM paradigm_forms").fetchall()
    version = conn.execute("SELECT value FROM app_meta WHERE key = 'content_version'").fetchone()
    conn.close()
    assert forms == [("par_fhm_i_past", word_id)]
    assert version == ("37",)


def test_clean_rebuild_writes_the_learning_path_again(populated_test_db, monkeypatch, tmp_path):
    conn, db_path, seed = populated_test_db
    word_id = conn.execute("SELECT id FROM words LIMIT 1").fetchone()[0]
    conn.close()

    _rebuild(monkeypatch, tmp_path, db_path, seed, word_id)

    conn = sqlite3.connect(db_path)
    lessons = conn.execute("SELECT id, course_part FROM lessons ORDER BY order_index").fetchall()
    cards = conn.execute(
        "SELECT word_id FROM lesson_words WHERE lesson_id = 'lesson_p01_hallo'"
    ).fetchall()
    conn.close()
    assert lessons[0] == ("lesson_p01_hallo", 1)
    assert {part for _, part in lessons[1:]} == {0}
    assert cards == [(word_id,)]


def test_rebuild_stops_when_a_linked_word_is_gone_and_keeps_existing_db(
    populated_test_db, monkeypatch, tmp_path
):
    conn, db_path, seed = populated_test_db
    conn.close()
    before_bytes = db_path.read_bytes()

    with pytest.raises(ValueError, match="w_gone does not exist"):
        _rebuild(monkeypatch, tmp_path, db_path, seed, "w_gone")

    assert db_path.exists()
    assert db_path.read_bytes() == before_bytes
    assert not db_path.with_suffix(".db.tmp").exists()


def test_rebuild_preserves_existing_version_when_omitted_and_fails_on_new_path(
    populated_test_db, monkeypatch, tmp_path
):
    conn, db_path, seed = populated_test_db
    word_id = conn.execute("SELECT id FROM words LIMIT 1").fetchone()[0]
    conn.execute("UPDATE app_meta SET value = '36' WHERE key = 'content_version'")
    conn.commit()
    conn.close()

    _rebuild(monkeypatch, tmp_path, db_path, seed, word_id, version=None)

    conn = sqlite3.connect(db_path)
    version = conn.execute("SELECT value FROM app_meta WHERE key = 'content_version'").fetchone()
    conn.close()
    assert version == ("36",)

    with pytest.raises(ValueError, match="--version is required"):
        _rebuild(monkeypatch, tmp_path, tmp_path / "brand_new.db", seed, word_id, version=None)


def test_reviewed_files_are_the_default_source():
    assert db_builder.LEARNING_PATH_PATH.parts[-3:] == ("scraper", "data", "learning_path.json")
    assert db_builder.PARADIGMS_PATH.parts[-3:] == ("scraper", "data", "paradigms.json")
