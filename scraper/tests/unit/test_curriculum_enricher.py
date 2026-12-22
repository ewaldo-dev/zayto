"""
Isolated unit tests for the family-first curriculum enricher using tmp_path SQLite DBs.
Never mutates mobile/assets/database/surayt.db.
"""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path

from processors.curriculum_enricher import enrich_surayt_database
from processors.db_builder import DDL_SCHEMA


def test_curriculum_enricher_reorders_lessons_and_prioritizes_phrases(tmp_path: Path) -> None:
    db_path = tmp_path / "test_surayt.db"
    conn = sqlite3.connect(str(db_path))
    conn.executescript(DDL_SCHEMA)
    conn.executemany(
        """
        INSERT INTO lessons (
            id, slug, title_nl, title_surayt_lat, title_surayt_serto,
            location_theme, cefr_level, order_index, course_part, source_section, description_nl
        ) VALUES (?, ?, ?, ?, ?, 'Midyat', 'A1', ?, 1, '', 'desc')
        """,
        [
            ("lesson_01_olafbeth-1", "olafbeth-1", "Alfabet I", "Olafbeṯ I", "ܐ", 1),
            ("lesson_03_slomo", "slomo", "Hallo", "Šlomo", "ܫܠܳܡܐ", 3),
            ("lesson_10_muklo", "muklo", "Voedsel", "Muklo", "ܡܘܟܠܐ", 10),
        ],
    )
    conn.executemany(
        """
        INSERT INTO words (
            id, lesson_id, source_section, surayt_lat, surayt_lat_search,
            surayt_serto, surayt_serto_unvocalized, part_of_speech,
            translation_nl, translation_en, translation_de, audio_url, audio_verified
        ) VALUES (?, ?, '', ?, ?, ?, ?, 'noun', ?, '', '', 'https://textbook.surayt.com/files/1.mp3', 1)
        """,
        [
            (
                "w_u01_ferdayso",
                "lesson_01_olafbeth-1",
                "fërdayso",
                "ferdayso",
                "ܦ",
                "ܦ",
                "paradijs",
            ),
            ("w_u03_slomo", "lesson_03_slomo", "šlomo", "slomo", "ܫܠܳܡܐ", "ܫܠܡܐ", "hallo"),
            ("w_u18_maye", "lesson_10_muklo", "maye", "maye", "ܡܰܝܶܐ", "ܡܝܐ", "water"),
            (
                "w_u18_mayemaluhe",
                "lesson_10_muklo",
                "maye maluḥe",
                "maye maluhe",
                "ܡܰܝܶܐ ܡܰܠܘܚܶܐ",
                "ܡܝܐ ܡܠܘܚܐ",
                "zout water",
            ),
            (
                "w_u22_lokomajro",
                "lesson_10_muklo",
                "lo komajro",
                "lo komajro",
                "ܠܐ ܟܐ ܡܰܓ̰ܪܐ",
                "ܠܐ ܟܐ ܡܓܪܐ",
                "het werkt niet",
            ),
        ],
    )
    conn.executemany(
        "INSERT INTO lesson_words (lesson_id, word_id, source_section) VALUES (?, ?, '')",
        [
            ("lesson_01_olafbeth-1", "w_u01_ferdayso"),
            ("lesson_03_slomo", "w_u03_slomo"),
        ],
    )
    conn.commit()
    conn.close()

    staging_path = tmp_path / "staging.json"
    staging_path.write_text(
        json.dumps(
            {
                "dialogues": [
                    {
                        "chapter_num": 3,
                        "section": "1.3.1",
                        "surayt_lat": "Šlomo, ono ëšmi Afrem yo.",
                        "surayt_serto": "ܫܠܳܡܐ، ܐܳܢܐ ܐܷܫܡܝ ܐܰܦܪܶܡ ܝܐ.",
                        "nl": "Hallo, mijn naam is Afrem.",
                        "en": "Hello, my name is Afrem.",
                        "audio_url": "https://textbook.surayt.com/en/files/16251.mp3",
                    }
                ],
                "phrase_lists": [
                    {
                        "chapter_num": 3,
                        "section": "1.3.2",
                        "order_index": 5,
                        "surayt_lat": "Ëšmi Afrem yo",
                        "surayt_serto": "ܐܷܫܡܝ ܐܰܦܪܶܡ ܝܐ",
                        "nl": "Mijn naam is Afrem.",
                        "en": "My name is Afrem.",
                        "audio_url": "https://textbook.surayt.com/en/files/16275.mp3",
                    }
                ],
                "glossary_metadata": [
                    {
                        "surayt_lat": "šlomo",
                        "part_of_speech": "interjection",
                        "gender": "m",
                        "plural_lat": "šlome ⑴peace ⑵greeting",
                        "root_radicals": "šlm",
                        "en_glosses": ["peace", "greeting"],
                    }
                ],
            }
        ),
        encoding="utf-8",
    )

    stats = enrich_surayt_database(db_path=db_path, staging_path=staging_path)
    assert stats["lessons_reordered"] >= 3
    assert stats["dialogues_upserted"] == 1
    assert stats["phrases_upserted"] == 1

    conn = sqlite3.connect(str(db_path))
    cur = conn.cursor()
    orders = dict(cur.execute("SELECT id, order_index FROM lessons").fetchall())
    assert orders["lesson_03_slomo"] == 1
    assert orders["lesson_10_muklo"] == 3
    assert orders["lesson_03b_voorstellen"] == 5
    assert orders["lesson_01_olafbeth-1"] == 98
    parts = dict(cur.execute("SELECT id, course_part FROM lessons").fetchall())
    assert parts["lesson_01_olafbeth-1"] == 0

    tiers = dict(cur.execute("SELECT id, priority_tier FROM words").fetchall())
    assert tiers["w_u03_slomo"] == 1
    assert tiers["w_u18_maye"] == 1
    assert tiers["w_u18_mayemaluhe"] != 1
    assert tiers["w_u22_lokomajro"] != 1
    assert tiers["w_u01_ferdayso"] == 3

    pos, root, plural = cur.execute(
        "SELECT part_of_speech, root_radicals, plural_lat FROM words WHERE id = 'w_u03_slomo'"
    ).fetchone()
    assert pos == "interjection"
    assert root == "šlm"
    assert plural == "šlome"

    # Single-word core item stays in lesson_03_slomo (1..20) while multi-word phrase spirals to 03b
    lw_rows = cur.execute(
        "SELECT lw.lesson_id, w.surayt_lat FROM lesson_words lw JOIN words w ON w.id = lw.word_id"
    ).fetchall()
    assert ("lesson_03_slomo", "šlomo") in lw_rows
    assert any(w == "Ëšmi Afrem yo" for _, w in lw_rows)

    cv = cur.execute("SELECT value FROM app_meta WHERE key = 'content_version'").fetchone()[0]
    assert cv == "29"
    conn.close()


def test_curriculum_enricher_splits_large_chapters_idempotently(tmp_path: Path) -> None:
    db_path = tmp_path / "test_spiral_split.db"
    conn = sqlite3.connect(str(db_path))
    conn.executescript(DDL_SCHEMA)
    conn.execute(
        """
        INSERT INTO lessons (
            id, slug, title_nl, title_surayt_lat, title_surayt_serto,
            location_theme, cefr_level, order_index, course_part, source_section, description_nl
        ) VALUES (
            'lesson_08_zabno', 'zabno', 'Tijd & Afspreken', 'Zabno', 'ܙܰܒܢܐ',
            'Hah', 'A1', 8, 1, '1.8', 'desc'
        )
        """
    )
    for idx in range(1, 96):
        wid = f"w_u08_{idx:03d}"
        lat = f"word{idx}" if idx <= 65 else f"phrase {idx} test"
        conn.execute(
            """
            INSERT INTO words (
                id, lesson_id, source_section, surayt_lat, surayt_lat_search,
                surayt_serto, surayt_serto_unvocalized, part_of_speech,
                translation_nl, translation_en, translation_de, audio_url, audio_verified
            ) VALUES (?, 'lesson_08_zabno', '1.8', ?, ?, 'ܙ', 'ܙ', 'noun', ?, '', '', '', 1)
            """,
            (wid, lat, lat, f"nl_{idx}"),
        )
        conn.execute(
            "INSERT INTO lesson_words (lesson_id, word_id, source_section) VALUES (?, ?, '1.8')",
            ("lesson_08_zabno", wid),
        )
    conn.commit()
    conn.close()

    staging_path = tmp_path / "empty_staging.json"
    staging_path.write_text(
        json.dumps({"dialogues": [], "phrase_lists": [], "glossary_metadata": []}),
        encoding="utf-8",
    )

    enrich_surayt_database(db_path=db_path, staging_path=staging_path)
    enrich_surayt_database(db_path=db_path, staging_path=staging_path)

    conn = sqlite3.connect(str(db_path))
    cur = conn.cursor()
    counts = dict(
        cur.execute("SELECT lesson_id, COUNT(*) FROM lesson_words GROUP BY lesson_id").fetchall()
    )
    assert counts == {
        "lesson_08_zabno": 30,
        "lesson_08b_afspreken": 32,
        "lesson_08c_tijd_verdieping": 33,
    }
    assert sum(counts.values()) == 95
    assert max(counts.values()) <= 35

    # Verify words.lesson_id is aligned with spiral split assignments
    word_lesson_counts = dict(
        cur.execute("SELECT lesson_id, COUNT(*) FROM words GROUP BY lesson_id").fetchall()
    )
    assert word_lesson_counts == counts
    conn.close()


def test_curriculum_enricher_sanitizes_polluted_plurals_in_db(tmp_path: Path) -> None:
    db_path = tmp_path / "test_plurals.db"
    conn = sqlite3.connect(str(db_path))
    conn.executescript(DDL_SCHEMA)
    conn.execute(
        """
        INSERT INTO lessons (
            id, slug, title_nl, title_surayt_lat, title_surayt_serto,
            location_theme, cefr_level, order_index, course_part, source_section, description_nl
        ) VALUES ('lesson_04_iqartho', 'iqartho', 'Familie', 'Iqarṯo', 'ܐ', 'Midyat', 'A1', 4, 1, '1.4', 'desc')
        """
    )
    conn.executemany(
        """
        INSERT INTO words (
            id, lesson_id, source_section, surayt_lat, surayt_lat_search,
            surayt_serto, surayt_serto_unvocalized, part_of_speech, plural_lat,
            translation_nl, translation_en, translation_de, audio_url, audio_verified
        ) VALUES (?, 'lesson_04_iqartho', '1.4', ?, ?, 'ܐ', 'ܐ', 'noun', ?, 'nl', 'en', '', '', 1)
        """,
        [
            ("w_p1", "cammo", "cammo", "cammone(mv."),
            ("w_p2", "ḥëmṣe", "hemse", "f.), sg. ḥëmṣo chickpeas"),
            ("w_p3", "cayno", "cayno", "cayne, caynoṯe(mv."),
        ],
    )
    conn.commit()
    conn.close()

    staging_path = tmp_path / "empty_staging.json"
    staging_path.write_text(
        json.dumps({"dialogues": [], "phrase_lists": [], "glossary_metadata": []}),
        encoding="utf-8",
    )
    enrich_surayt_database(db_path=db_path, staging_path=staging_path)

    conn = sqlite3.connect(str(db_path))
    plurals = dict(conn.execute("SELECT id, plural_lat FROM words").fetchall())
    conn.close()
    assert plurals["w_p1"] == "cammone"
    assert plurals["w_p2"] is None
    assert plurals["w_p3"] == "cayne, caynoṯe"


def test_curriculum_enricher_never_downgrades_content_version(tmp_path: Path) -> None:
    db_path = tmp_path / "higher_version.db"
    conn = sqlite3.connect(str(db_path))
    conn.executescript(DDL_SCHEMA)
    conn.execute("INSERT INTO app_meta (key, value) VALUES ('content_version', '99')")
    conn.execute(
        """
        INSERT INTO sentences (
            id, lesson_id, source_section, surayt_lat, surayt_serto,
            surayt_serto_unvocalized, translation_nl, translation_en, translation_de,
            cefr_level, category, audio_url, audio_verified, word_tokens_json
        ) VALUES (
            's_instr', NULL, '1.3', 'Šlomo', 'ܫܠܳܡܐ', 'ܫܠܡܐ',
            'Laat de muis over de afbeeldingen bewegen.', '', '', 'A1', 'dialoog',
            'https://textbook.surayt.com/files/1.mp3', 1, '["slomo"]'
        )
        """
    )
    conn.commit()
    conn.close()

    staging_path = tmp_path / "empty_staging.json"
    staging_path.write_text(
        json.dumps({"dialogues": [], "phrase_lists": [], "glossary_metadata": []}),
        encoding="utf-8",
    )
    enrich_surayt_database(db_path=db_path, staging_path=staging_path)

    conn = sqlite3.connect(str(db_path))
    version = conn.execute("SELECT value FROM app_meta WHERE key = 'content_version'").fetchone()[0]
    kind = conn.execute("SELECT sentence_kind FROM sentences WHERE id = 's_instr'").fetchone()[0]
    conn.close()
    assert version == "99"
    assert kind == "instruction"
