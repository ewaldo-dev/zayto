"""
Isolated unit tests for dictionary_cleaner.py using tmp_path SQLite fixtures.
Never mutates mobile/assets/database/surayt.db.
"""

from __future__ import annotations

import re
import sqlite3
from pathlib import Path

import pytest

from processors.db_builder import DDL_SCHEMA
from processors.dictionary_cleaner import clean_dictionary_entries

REPO_ROOT = Path(__file__).resolve().parents[3]
MOBILE_DB_PATH = REPO_ROOT / "mobile" / "assets" / "database" / "surayt.db"


def _has_unbalanced_brackets(text: str) -> bool:
    for open_ch, close_ch in (("(", ")"), ("[", "]"), ("{", "}")):
        depth = 0
        for ch in text:
            if ch == open_ch:
                depth += 1
            elif ch == close_ch:
                depth -= 1
                if depth < 0:
                    return True
        if depth != 0:
            return True
    return False


def _create_isolated_db(db_path: Path) -> sqlite3.Connection:
    conn = sqlite3.connect(str(db_path))
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.executescript(DDL_SCHEMA)
    conn.executemany(
        """
        INSERT INTO lessons (
            id, slug, title_nl, title_surayt_lat, title_surayt_serto,
            location_theme, cefr_level, order_index, course_part, source_section, description_nl
        ) VALUES (?, ?, ?, ?, ?, 'Midyat', 'A1', ?, 1, '', 'desc')
        """,
        [
            ("lesson_03_slomo", "slomo", "Hallo", "Šlomo", "ܫܠܳܡܐ", 1),
            ("lesson_12_mazracto", "mazracto", "Dorp", "Mazracto", "ܡܰܙܪܰܥܬܐ", 24),
            ("lesson_18_muzogo-w-maye", "muzogo", "Klimaat", "Muzogo", "ܡܘܙܳܓܐ", 38),
            ("lesson_23_muklo-w-mastyo", "muklo2", "Eten II", "Muklo", "ܡܘܟܠܐ", 43),
        ],
    )
    return conn


def test_clean_dictionary_splits_glued_plurals_fixes_clarity_and_merges_idempotently(
    tmp_path: Path,
) -> None:
    conn = _create_isolated_db(tmp_path / "cleaner.db")
    try:
        conn.executemany(
            """
            INSERT INTO words (
                id, lesson_id, source_section, surayt_lat, surayt_lat_search,
                surayt_serto, surayt_serto_unvocalized, part_of_speech, gender,
                plural_lat, plural_serto, translation_nl, translation_en, translation_de,
                audio_url, audio_local, audio_verified
            ) VALUES (?, ?, '', ?, ?, ?, ?, 'noun', ?, ?, NULL, ?, '', '',
                      'https://textbook.surayt.com/files/1.mp3', ?, 1)
            """,
            [
                # Glued singular+plural noun (non-duplicate) -> should split & fix NL
                (
                    "w_u18_caywo_9b4dde",
                    "lesson_18_muzogo-w-maye",
                    "caywo",
                    "caywo",
                    "ܥܰܝܘܐ ܆ ܥܰܝܘܶܐ",
                    "ܥܝܘܐ ܆ ܥܝܘܐ",
                    "m",
                    "caywe",
                    "wolken",
                    "audio/words/w_u18_caywo_9b4dde.mp3",
                ),
                # Synonym pair with comma in surayt_lat -> must NOT split
                (
                    "w_u04_qaojddo_7606b1",
                    "lesson_03_slomo",
                    "qaššo, jëddo",
                    "qasso jeddo",
                    "ܩܰܫܫܐ ܆ ܔܷܕܕܐ",
                    "ܩܫܫܐ ܆ ܔܕܕܐ",
                    "m",
                    None,
                    "grootvader, opa",
                    "audio/words/w_u04_qaojddo_7606b1.mp3",
                ),
                # Distinct word needing Serto fix (must NOT be deleted)
                (
                    "w_u23_mayealye_acf1eb",
                    "lesson_23_muklo-w-mastyo",
                    "maye (šalye)",
                    "maye salye",
                    "ܡܰܝܶܐ",
                    "ܡܝܐ",
                    None,
                    None,
                    "bronwater",
                    "audio/words/w_u23_mayealye_acf1eb.mp3",
                ),
                # Duplicate pair: ilono (w_u12 keep, w_u18 drop)
                (
                    "w_u12_ilono_8de2d5",
                    "lesson_12_mazracto",
                    "ilono",
                    "ilono",
                    "ܐܝܠܳܢܐ",
                    "ܐܝܠܢܐ",
                    "m",
                    "ilone",
                    "boom",
                    "audio/words/w_u12_ilono_8de2d5.mp3",
                ),
                (
                    "w_u18_ilono_8de2d5",
                    "lesson_18_muzogo-w-maye",
                    "ilono",
                    "ilono",
                    "ܐܝܠܳܢܐ ܆ ܐܝܠܳܢܶܐ",
                    "ܐܝܠܢܐ ܆ ܐܝܠܢܐ",
                    None,
                    "ilone",
                    "bomen",
                    "audio/words/w_u18_ilono_8de2d5.mp3",
                ),
            ],
        )
        conn.executemany(
            """
            INSERT INTO lesson_words
                (lesson_id, word_id, source_section, context_translation_nl, order_index)
            VALUES (?, ?, '1.12.5', NULL, ?)
            """,
            [
                ("lesson_12_mazracto", "w_u12_ilono_8de2d5", 10),
                ("lesson_18_muzogo-w-maye", "w_u18_ilono_8de2d5", 20),
            ],
        )
        conn.commit()

        first_stats = clean_dictionary_entries(conn)
        conn.commit()

        assert first_stats["glued_plurals_split"] == 2
        assert first_stats["field_fixes_applied"] == 2
        assert first_stats["duplicates_merged"] == 1

        cur = conn.cursor()

        # Glued plural split + singular Dutch wording
        caywo = cur.execute(
            "SELECT surayt_serto, plural_serto, translation_nl FROM words WHERE id = ?",
            ("w_u18_caywo_9b4dde",),
        ).fetchone()
        assert caywo == ("ܥܰܝܘܐ", "ܥܰܝܘܶܐ", "wolk")

        # Synonym pair untouched
        qasso = cur.execute(
            "SELECT surayt_serto, plural_serto FROM words WHERE id = ?",
            ("w_u04_qaojddo_7606b1",),
        ).fetchone()
        assert qasso == ("ܩܰܫܫܐ ܆ ܔܷܕܕܐ", None)

        # Distinct maye (šalye) preserved with fixed Serto
        maye_salye = cur.execute(
            "SELECT surayt_serto, translation_nl FROM words WHERE id = ?",
            ("w_u23_mayealye_acf1eb",),
        ).fetchone()
        assert maye_salye == ("ܡܰܝܶܐ ܫܰܠܝܶܐ", "bronwater")

        # Duplicate ilono merged cleanly, keeping w_u12 + plural_serto + both lesson links
        assert (
            cur.execute("SELECT 1 FROM words WHERE id = ?", ("w_u18_ilono_8de2d5",)).fetchone()
            is None
        )
        ilono = cur.execute(
            "SELECT surayt_serto, plural_lat, plural_serto, translation_nl, audio_local "
            "FROM words WHERE id = ?",
            ("w_u12_ilono_8de2d5",),
        ).fetchone()
        assert ilono == (
            "ܐܝܠܳܢܐ",
            "ilone",
            "ܐܝܠܳܢܶܐ",
            "boom",
            "audio/words/w_u12_ilono_8de2d5.mp3",
        )
        ilono_lessons = {
            r[0]
            for r in cur.execute(
                "SELECT lesson_id FROM lesson_words WHERE word_id = ?",
                ("w_u12_ilono_8de2d5",),
            ).fetchall()
        }
        assert ilono_lessons == {"lesson_12_mazracto", "lesson_18_muzogo-w-maye"}

        # Idempotency check: second run performs zero mutations
        second_stats = clean_dictionary_entries(conn)
        assert second_stats == {
            "cyrillic_homoglyphs_fixed": 0,
            "glued_plurals_split": 0,
            "field_fixes_applied": 0,
            "keep_words_updated": 0,
            "duplicates_merged": 0,
        }
    finally:
        conn.close()


def test_clean_dictionary_normalizes_cyrillic_and_preserves_feminine_serto(
    tmp_path: Path,
) -> None:
    conn = _create_isolated_db(tmp_path / "cleaner_cyrillic.db")
    try:
        conn.executemany(
            """
            INSERT INTO words (
                id, lesson_id, source_section, surayt_lat, surayt_lat_search,
                surayt_serto, surayt_serto_unvocalized, part_of_speech, gender,
                plural_lat, plural_serto, translation_nl, translation_en, translation_de,
                audio_url, audio_local, audio_verified
            ) VALUES (?, ?, '', ?, ?, ?, ?, 'noun', ?, ?, NULL, ?, '', '',
                      'https://textbook.surayt.com/files/1.mp3', ?, 1)
            """,
            [
                # Non-duplicate word with Cyrillic yo -> normalized in place
                (
                    "w_u13_laytklyono_2dc661",
                    "lesson_12_mazracto",
                    "layt k\u0451lyono",
                    "layt k\u0451lyono",
                    "ܠܰܝܬ ܟܷܠܝܳܢܐ",
                    "ܠܝܬ ܟܠܝܢܐ",
                    None,
                    None,
                    "geen probleem",
                    "audio/words/w_u13_laytklyono_2dc661.mp3",
                ),
                # Cyrillic duplicate pair: ëzzën
                (
                    "w_u12_zzn_ecbcf9",
                    "lesson_12_mazracto",
                    "ëzzën",
                    "ezzen",
                    "ܐܷܙܙܷܢ",
                    "ܐܙܙܢ",
                    None,
                    None,
                    "(dat) ze gaan",
                    "audio/words/w_u12_zzn_ecbcf9.mp3",
                ),
                (
                    "w_u13_zzn_e098ce",
                    "lesson_18_muzogo-w-maye",
                    "\u0451zz\u0451n",
                    "ezzen",
                    "ܐܷܙܙܷܢ",
                    "ܐܙܙܢ",
                    None,
                    None,
                    "(dat) ze gaan",
                    "audio/words/w_u13_zzn_e098ce.mp3",
                ),
                # Information-preserving merge: kayiwo + kayiwo, f. kayuto
                (
                    "w_u07_kayiwomev_edb9aa",
                    "lesson_03_slomo",
                    "kayiwo",
                    "kayiwo",
                    "ܟܰܝܝܘܐ",
                    "ܟܝܝܘܐ",
                    "m",
                    None,
                    "ziek",
                    "audio/words/w_u07_kayiwomev_edb9aa.mp3",
                ),
                (
                    "w_u14_kayiwofkayut_e8669e",
                    "lesson_12_mazracto",
                    "kayiwo, f. kayuto",
                    "kayiwo f kayuto",
                    "ܟܰܝـܝܘܐ",
                    "ܟܝܝܘܐ",
                    None,
                    "kayiwe",
                    "ziek",
                    "audio/words/w_u14_kayiwofkayut_e8669e.mp3",
                ),
                # Option B: separate expression oṯe maṭro
                (
                    "w_u18_marooemaro_b2d029",
                    "lesson_18_muzogo-w-maye",
                    "maṭro; oṯe maṭro",
                    "matro ote matro",
                    "ܡܰܛܪܐ",
                    "ܡܛܪܐ",
                    None,
                    None,
                    "regen",
                    "audio/words/w_u18_marooemaro_b2d029.mp3",
                ),
            ],
        )
        conn.commit()

        stats = clean_dictionary_entries(conn)
        conn.commit()

        assert stats["cyrillic_homoglyphs_fixed"] == 2
        assert stats["duplicates_merged"] == 2

        cur = conn.cursor()
        assert cur.execute(
            "SELECT surayt_lat FROM words WHERE id = ?", ("w_u13_laytklyono_2dc661",)
        ).fetchone() == ("layt këlyono",)
        assert (
            cur.execute("SELECT 1 FROM words WHERE id = ?", ("w_u13_zzn_e098ce",)).fetchone()
            is None
        )
        assert cur.execute(
            "SELECT surayt_lat, surayt_serto, plural_lat, part_of_speech FROM words WHERE id = ?",
            ("w_u07_kayiwomev_edb9aa",),
        ).fetchone() == ("kayiwo, v. kayuto", "ܟܰܝܝܘܐ ܆ ܟܰܝܘܬܐ", "kayiwe", "adjective")
        assert cur.execute(
            "SELECT surayt_lat, surayt_serto, translation_nl FROM words WHERE id = ?",
            ("w_u18_marooemaro_b2d029",),
        ).fetchone() == ("oṯe maṭro", "ܐܳܬ݂ܶܐ ܡܰܛܪܐ", "het regent")
    finally:
        conn.close()


def test_clean_dictionary_fixes_camto_parenthesis_idempotently(tmp_path: Path) -> None:
    conn = _create_isolated_db(tmp_path / "camto.db")
    try:
        conn.execute(
            """
            INSERT INTO words (
                id, lesson_id, source_section, surayt_lat, surayt_lat_search,
                surayt_serto, surayt_serto_unvocalized, part_of_speech, gender,
                plural_lat, plural_serto, translation_nl, translation_en, translation_de,
                audio_url, audio_local, audio_verified
            ) VALUES (
                'w_u04_camo_d956c1', 'lesson_03_slomo', '1.4.5', 'camṯo', 'camtho',
                'ܥܰܡܬ݂ܐ', 'ܥܡܬ݂ܐ', 'noun', NULL,
                NULL, NULL, 'tante (vaderskant', "aunt (from father's side)", '',
                'https://textbook.surayt.com/files/16668.mp3',
                'audio/words/w_u04_camo_d956c1.mp3', 1
            )
            """
        )
        conn.commit()

        first = clean_dictionary_entries(conn)
        conn.commit()
        second = clean_dictionary_entries(conn)

        assert first["field_fixes_applied"] == 1
        assert second["field_fixes_applied"] == 0
        assert conn.execute(
            "SELECT translation_nl FROM words WHERE id = 'w_u04_camo_d956c1'"
        ).fetchone() == ("tante (vaderskant)",)
    finally:
        conn.close()


@pytest.mark.skipif(not MOBILE_DB_PATH.is_file(), reason="Bundled surayt.db not present")
def test_bundled_db_has_balanced_brackets_and_camto_fix() -> None:
    conn = sqlite3.connect(f"file:{MOBILE_DB_PATH}?mode=ro", uri=True)
    try:
        version_row = conn.execute(
            "SELECT value FROM app_meta WHERE key = 'content_version'"
        ).fetchone()
        assert version_row is not None and int(version_row[0]) >= 22

        assert conn.execute(
            "SELECT translation_nl FROM words WHERE id = 'w_u04_camo_d956c1'"
        ).fetchone() == ("tante (vaderskant)",)

        queries = (
            ("words", "translation_nl", "SELECT rowid, translation_nl FROM words"),
            ("words", "translation_en", "SELECT rowid, translation_en FROM words"),
            ("sentences", "translation_nl", "SELECT rowid, translation_nl FROM sentences"),
            ("sentences", "translation_en", "SELECT rowid, translation_en FROM sentences"),
            (
                "lesson_words",
                "context_translation_nl",
                "SELECT rowid, context_translation_nl FROM lesson_words",
            ),
            ("lessons", "title_nl", "SELECT rowid, title_nl FROM lessons"),
            ("lessons", "description_nl", "SELECT rowid, description_nl FROM lessons"),
            (
                "alphabet_letters",
                "pronunciation_note_nl",
                "SELECT rowid, pronunciation_note_nl FROM alphabet_letters",
            ),
            (
                "alphabet_vowels",
                "explanation_nl",
                "SELECT rowid, explanation_nl FROM alphabet_vowels",
            ),
            ("grammar_sections", "title_nl", "SELECT rowid, title_nl FROM grammar_sections"),
            ("grammar_sections", "summary_nl", "SELECT rowid, summary_nl FROM grammar_sections"),
            ("culture_notes", "title_nl", "SELECT rowid, title_nl FROM culture_notes"),
            ("culture_notes", "body_nl", "SELECT rowid, body_nl FROM culture_notes"),
            ("reading_texts", "title_nl", "SELECT rowid, title_nl FROM reading_texts"),
            ("reading_texts", "commentary_nl", "SELECT rowid, commentary_nl FROM reading_texts"),
            (
                "lesson_exercises",
                "instruction_nl",
                "SELECT rowid, instruction_nl FROM lesson_exercises",
            ),
        )
        issues: list[str] = []
        table_cols_cache: dict[str, set[str]] = {}
        for table, col, query in queries:
            if table not in table_cols_cache:
                table_cols_cache[table] = {
                    r[1] for r in conn.execute(f"PRAGMA table_info({table})").fetchall()
                }
            if col not in table_cols_cache[table]:
                continue
            for rowid, val in conn.execute(query):
                if not isinstance(val, str):
                    continue
                checked = val
                if table == "grammar_sections" and col == "summary_nl":
                    checked = re.sub(r"^[a-z0-9]\)\s*", "", checked)
                if _has_unbalanced_brackets(checked):
                    issues.append(f"{table}.{col} rowid={rowid}: {val!r}")

        assert issues == []
    finally:
        conn.close()
