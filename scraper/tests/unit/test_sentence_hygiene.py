"""Unit and read-only audit tests for scraper/processors/sentence_hygiene.py."""

from __future__ import annotations

import json
import sqlite3
import sys
from pathlib import Path

import pytest

SCRAPER_DIR = Path(__file__).resolve().parents[2]
if str(SCRAPER_DIR) not in sys.path:
    sys.path.insert(0, str(SCRAPER_DIR))

from processors.sentence_hygiene import (  # noqa: E402
    apply_sentence_hygiene,
    classify_sentence,
    clean_plural_lat,
    clean_word_tokens_json,
    strip_invisible_chars,
)

REPO_ROOT = SCRAPER_DIR.parent
MOBILE_DB_PATH = REPO_ROOT / "mobile" / "assets" / "database" / "surayt.db"


def _create_temp_db(db_path: Path, rows: list[tuple[str, str, str, str, str]]) -> None:
    conn = sqlite3.connect(str(db_path))
    conn.executescript(
        """
        CREATE TABLE app_meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
        INSERT INTO app_meta (key, value) VALUES ('content_version', '20');
        CREATE TABLE sentences (
            id TEXT PRIMARY KEY NOT NULL,
            lesson_id TEXT,
            surayt_lat TEXT NOT NULL,
            translation_nl TEXT NOT NULL,
            audio_url TEXT,
            word_tokens_json TEXT NOT NULL
        );
        """
    )
    conn.executemany(
        """
        INSERT INTO sentences (id, lesson_id, surayt_lat, translation_nl, audio_url, word_tokens_json)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        rows,
    )
    conn.commit()
    conn.close()


def _write_dummy_mp3(cache_dir: Path, filename: str, size: int) -> None:
    cache_dir.mkdir(parents=True, exist_ok=True)
    (cache_dir / filename).write_bytes(b"\x00" * size)


class TestClassifySentence:
    def test_classifies_title_audio_outliers(self) -> None:
        # 1-word chapter title with huge full-chapter recording (e.g. Slomo 359 KB)
        assert classify_sentence("s_title_1", "Šlomo", "Hallo", 359_443) == "title_audio"
        # 2-word title right above 100 KB limit
        assert classify_sentence("s_title_2", "Su Taxtor", "", 100_001) == "title_audio"
        # 4-word title with large audio and empty translation (synthetic future chapter)
        assert classify_sentence("s_future", "U qolo du yawmo", "", 382_000) == "title_audio"
        # 5-word title caught by >= 150 KB threshold
        assert classify_sentence("s_title_5", "i Marta w i qrayto", "", 209_187) == "title_audio"

    def test_keeps_legitimate_short_replies_and_normal_sentences(self) -> None:
        # Largest real 1-word reply in corpus ("Ḥamšacsar." = 22.1 KB)
        assert classify_sentence("s_num", "Ḥamšacsar.", "Vijftien.", 22_142) == "conversation"
        # 2 words at exact effective bytes/word boundary (70_000 B = 35_000 B/w) stays conversation
        assert classify_sentence("s_edge", "Tawdi ṭawwo", "Dank goed", 70_000) == "conversation"
        # 2 words just above bytes/word boundary becomes title_audio
        assert classify_sentence("s_edge_over", "Tawdi ṭawwo", "Dank goed", 70_002) == "title_audio"
        # Normal short dialogue line
        assert (
            classify_sentence("s_ok", "Mën kosaymitu harke?", "Wat doen jullie hier?", 35_314)
            == "conversation"
        )

    def test_classifies_narrative_sections_and_fragments(self) -> None:
        assert (
            classify_sentence(
                "s_u06_30303a16ba",
                "U aršitakt ršëmle plan d bayto alle xud abici.",
                "De architect heeft een plattegrond getekend naar hun wensen.",
                42_000,
                source_section="1.6.1",
            )
            == "narrative"
        )
        assert (
            classify_sentence(
                "s_u06_e8131cd0f0",
                "i rabuṯo du bayto, aq qeloyoṯe, i ganṯo, aš šaboke.",
                "de afmetingen van het huis, de kamers, de tuin, de ramen.",
                55_000,
                source_section="1.6.1",
            )
            == "fragment"
        )
        assert (
            classify_sentence(
                "s_u07_07213da3ac",
                "4. cayno / cayne, caynoṯe",
                "oog / ogen",
                35_000,
                source_section="1.7.1",
            )
            == "instruction"
        )

    def test_classifies_web_instructions_and_leadins(self) -> None:
        assert (
            classify_sentence(
                "s_mouse",
                "Makrax u cebugro",
                "Laat de muis over de afbeeldingen bewegen om hun namen te leren.",
                68_548,
            )
            == "instruction"
        )
        assert (
            classify_sentence("s_colon", "U Aday komar le:", "Aday vraagt hem:", 40_000)
            == "instruction"
        )
        assert (
            classify_sentence(
                "s_listen",
                "Maṣëṯ ucdo cal u mamlo:",
                "Luister nu naar het gesprek:",
                69_798,
            )
            == "instruction"
        )
        assert classify_sentence("s_empty", "U šmo", "   ", 30_000) == "empty_translation"

    def test_classifies_numbered_vocab_list_entries_as_instruction(self) -> None:
        assert (
            classify_sentence("s_u07_eye", "4. cayno / cayne, caynoṯe", "oog", 16_600)
            == "instruction"
        )
        assert classify_sentence("s_u07_arm", "11. druco / drucone", "arm", 15_346) == "instruction"
        assert (
            classify_sentence("s_slash", "bayto / bote", "huis / huizen", 14_000) == "instruction"
        )

    def test_override_takes_precedence_and_rejects_unknown_kind(self) -> None:
        assert (
            classify_sentence(
                "s_ovr", "Šlomo", "Hallo", 359_443, overrides={"s_ovr": "conversation"}
            )
            == "conversation"
        )
        with pytest.raises(ValueError, match="Unknown sentence_kind override"):
            classify_sentence("s_bad", "Šlomo", "Hallo", 10_000, overrides={"s_bad": "bogus"})


class TestUnicodeAndJsonCleanup:
    def test_strips_invisible_chars_and_preserves_diacritics(self) -> None:
        assert strip_invisible_chars("ṭ\xadawwe\u200b šlomo\ufeff ëšne") == "ṭawwe šlomo ëšne"
        assert (
            clean_word_tokens_json('["ṭ\\u00adawwe", "šlomo\\u200b", "ḥḏoḏe"]')
            == '["ṭawwe", "šlomo", "ḥḏoḏe"]'
        )

    def test_handles_corrupt_or_non_list_tokens_json_safely(self) -> None:
        assert clean_word_tokens_json("{broken\xadjson") == "{brokenjson"
        assert clean_word_tokens_json("null") == "null"
        assert clean_word_tokens_json('{"a": 1}') == '{"a": 1}'
        assert clean_word_tokens_json("") == "[]"
        assert clean_word_tokens_json('[123, "a\\u00adb"]') == '[123, "ab"]'


class TestApplySentenceHygiene:
    def test_dry_run_idempotency_and_missing_cache_files(self, tmp_path: Path) -> None:
        db_path = tmp_path / "test.db"
        cache_dir = tmp_path / "audio_cache"
        _write_dummy_mp3(cache_dir, "title.mp3", 450_000)
        _write_dummy_mp3(cache_dir, "ok.mp3", 32_000)
        _write_dummy_mp3(cache_dir, "new_future_chapter.mp3", 500_000)

        _create_temp_db(
            db_path,
            [
                ("s1", "lesson_03", "Šlomo", "Hallo", "https://example.com/title.mp3", '["šlomo"]'),
                (
                    "s2",
                    "lesson_03",
                    "Tawdi, ṭ\xadawwe na.",
                    "Dank \u200bje wel.",
                    "https://example.com/ok.mp3",
                    '["tawdi", "ṭ\\u00adawwe", "na"]',
                ),
                (
                    "s3",
                    "lesson_99",
                    "Niewhoofdstuk",
                    "Nieuw hoofdstuk",
                    "https://example.com/new_future_chapter.mp3",
                    '["niewhoofdstuk"]',
                ),
                (
                    "s4",
                    "lesson_03",
                    "Makrax u cebugro",
                    "Laat de muis bewegen.",
                    "https://example.com/missing.mp3",
                    '["makrax"]',
                ),
                ("s5", "lesson_03", "U xabro", "", "https://example.com/missing2.mp3", "[]"),
            ],
        )

        conn = sqlite3.connect(str(db_path))
        try:
            dry = apply_sentence_hygiene(conn, cache_dir=cache_dir, dry_run=True, bump_version=True)
            assert dry["dry_run"] is True
            assert dry["new_content_version"] is None
            cols = {r[1] for r in conn.execute("PRAGMA table_info(sentences)").fetchall()}
            assert "sentence_kind" not in cols

            first = apply_sentence_hygiene(conn, cache_dir=cache_dir, bump_version=True)
            assert first["changed"] == 5
            assert first["text_cleaned"] == 1
            assert first["audio_bytes_populated"] == 3
            assert first["new_content_version"] == 21
            assert first["counts"] == {
                "conversation": 1,
                "narrative": 0,
                "fragment": 0,
                "title_audio": 2,
                "instruction": 1,
                "empty_translation": 1,
            }

            s2 = conn.execute(
                "SELECT surayt_lat, translation_nl, word_tokens_json, sentence_kind, audio_bytes "
                "FROM sentences WHERE id = 's2'"
            ).fetchone()
            assert s2[0] == "Tawdi, ṭawwe na."
            assert s2[1] == "Dank je wel."
            assert json.loads(s2[2]) == ["tawdi", "ṭawwe", "na"]
            assert s2[3] == "conversation"
            assert s2[4] == 32_000

            s4_bytes = conn.execute("SELECT audio_bytes FROM sentences WHERE id = 's4'").fetchone()[
                0
            ]
            assert s4_bytes is None

            # Idempotency: second run changes nothing and does not bump content_version again
            second = apply_sentence_hygiene(conn, cache_dir=cache_dir, bump_version=True)
            assert second["changed"] == 0
            assert second["source_order_updated"] == 0
            assert second["new_content_version"] is None
            orders = [
                r[0]
                for r in conn.execute(
                    "SELECT source_order FROM sentences ORDER BY source_order"
                ).fetchall()
            ]
            assert orders == [1, 2, 3, 4, 5]
            ver = conn.execute(
                "SELECT value FROM app_meta WHERE key = 'content_version'"
            ).fetchone()[0]
            assert ver == "21"
        finally:
            conn.close()


@pytest.mark.skipif(not MOBILE_DB_PATH.is_file(), reason="Bundled surayt.db not present")
class TestBundledSuraytDbAudit:
    def test_bundled_db_has_no_ineligible_conversation_rows(self) -> None:
        conn = sqlite3.connect(f"file:{MOBILE_DB_PATH}?mode=ro", uri=True)
        try:
            dialogue_rows = conn.execute(
                """
                SELECT id, lesson_id, surayt_lat, translation_nl, audio_url, audio_bytes
                FROM sentences
                WHERE sentence_kind = 'conversation'
                """
            ).fetchall()
            assert len(dialogue_rows) > 300

            for sid, _lid, lat, nl, url, audio_bytes in dialogue_rows:
                assert url, f"{sid} missing audio_url"
                assert nl.strip(), f"{sid} has empty translation_nl"
                assert "\xad" not in lat and "\u200b" not in lat, f"{sid} has invisible chars"
                assert "\xad" not in nl and "\u200b" not in nl, f"{sid} NL has invisible chars"
                assert not lat.strip().endswith(":"), f"{sid} ends with colon"
                assert not nl.strip().endswith(":"), f"{sid} NL ends with colon"
                assert "muis" not in nl.lower(), f"{sid} contains web instruction 'muis'"
                assert "afbeelding" not in nl.lower(), f"{sid} contains 'afbeelding'"
                wc = len(lat.split())
                if audio_bytes is not None:
                    assert not (wc <= 2 and audio_bytes > 100_000), f"{sid} title audio leak"
                    assert not (
                        wc <= 5 and (audio_bytes >= 150_000 or audio_bytes / max(1, wc) > 35_000)
                    ), f"{sid} huge audio leak"

            blocked_ids = {
                "s_u03_b3ee167310",  # Slomo 359 KB
                "s_u04_7916fc1bf9",  # Iqartho 528 KB
                "s_u10_f5c23b7207",  # Muklo 162 KB
                "s_u03_394de5e296",  # Luister nu...
                "s_u10_c1eb4c4bd8",  # Laat de muis...
                "s_u06_30303a16ba",  # 1.6.1 narrative sentence
                "s_u06_e8131cd0f0",  # 1.6.1 colon fragment
            }
            dialogue_ids = {row[0] for row in dialogue_rows}
            assert dialogue_ids.isdisjoint(blocked_ids)

            typo_row = conn.execute(
                "SELECT translation_nl FROM words WHERE id = 'w_u06_azzn_bccd27'"
            ).fetchone()
            assert typo_row is not None and typo_row[0] == "ze zijn gegaan"

            for family_prefix, min_expected in (
                ("lesson_03%", 18),
                ("lesson_04%", 15),
                ("lesson_10%", 25),
            ):
                count = conn.execute(
                    "SELECT COUNT(*) FROM sentences "
                    "WHERE lesson_id LIKE ? AND sentence_kind = 'conversation'",
                    (family_prefix,),
                ).fetchone()[0]
                assert count >= min_expected, (
                    f"{family_prefix} expected >= {min_expected} conversation rows, got {count}"
                )

            story_sections = (
                "1.4.1",
                "1.6.1",
                "1.7.1",
                "1.5.1",
                "1.11.1",
                "1.13.1",
                "1.15.1",
                "1.16.1",
                "2.1.1",
                "2.3.1",
                "2.4.1",
                "2.5.1",
            )
            for sec in story_sections:
                orders = [
                    r[0]
                    for r in conn.execute(
                        "SELECT source_order FROM sentences "
                        "WHERE source_section = ? "
                        "AND sentence_kind NOT IN ('title_audio','instruction','fragment','empty_translation') "
                        "ORDER BY source_order, id",
                        (sec,),
                    ).fetchall()
                ]
                assert len(orders) >= 15, f"{sec} expected >= 15 story rows, got {len(orders)}"
                assert all(o > 0 for o in orders), f"{sec} has non-positive source_order"
                assert orders == sorted(orders) and len(orders) == len(set(orders)), (
                    f"{sec} source_order not strictly increasing"
                )
        finally:
            conn.close()


def test_word_fixes_correct_translations_and_english_after_plurals(tmp_path: Path) -> None:
    db_path = tmp_path / "words.db"
    _create_temp_db(db_path, [])
    conn = sqlite3.connect(str(db_path))
    conn.execute("CREATE TABLE words (id TEXT PRIMARY KEY, translation_nl TEXT, plural_lat TEXT)")
    conn.executemany(
        "INSERT INTO words VALUES (?, ?, ?)",
        [
            ("w_u10_gduxlina_dbd290", "jullie gaan eten", None),
            ("w_u06_mabax_6bf5b9", "keuken", "maṭbaxe kitchen"),
        ],
    )

    first = apply_sentence_hygiene(conn, cache_dir=None)
    second = apply_sentence_hygiene(conn, cache_dir=None)

    words = dict(
        (row[0], (row[1], row[2]))
        for row in conn.execute("SELECT id, translation_nl, plural_lat FROM words")
    )
    conn.close()
    assert words["w_u10_gduxlina_dbd290"] == ("wij gaan eten", None)
    assert words["w_u06_mabax_6bf5b9"] == ("keuken", "maṭbaxe")
    assert first["word_fixes_applied"] == 2
    assert second["word_fixes_applied"] == 0


@pytest.mark.parametrize(
    ("plural", "glosses", "expected"),
    [
        ("\u010dan\u1e6dat \u0330", ["bag"], "\u010dan\u1e6dat"),
        ("\u010daketat \u0330, \u010dakete \u0330", ["jacket"], "\u010daketat, \u010dakete"),
        ("\u017ei\u017ee \u0330\u0330", ["hedgehog"], "\u017ei\u017ee"),
        ("fuje melon", ["melon (all but watermelon)"], "fuje"),
        ("musat razor blade", ["razor blade"], "musat"),
        ("mat\u00ebryale matter,thing,procedure", ["matter, thing, procedure"], "mat\u00ebryale"),
        ("bote rabe", ["house"], "bote rabe"),
        (
            "\u0161uqe, \u0161uqone, \u0161uqat",
            ["street, market"],
            "\u0161uqe, \u0161uqone, \u0161uqat",
        ),
        ("planat, plane", ["plan, floor plan"], "planat, plane"),
        ("kilowat", ["kilo"], "kilowat"),
        ("tablet", ["tablet"], "tablet"),
    ],
)
def test_clean_plural_lat_removes_only_marks_and_own_glosses(
    plural: str, glosses: list[str], expected: str
) -> None:
    assert clean_plural_lat(plural, glosses) == expected
