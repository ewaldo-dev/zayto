"""
Strict unit and read-only bundled-DB regression tests for content_hygiene.py
and content_validator.py. Never mutates mobile/assets/database/surayt.db.
"""

from __future__ import annotations

import json
import re
import sqlite3
from pathlib import Path

import pytest

from processors.content_hygiene import clean_content_hygiene
from processors.content_validator import (
    check_brackets_stack_aware,
    validate_database_content,
)
from processors.db_builder import DDL_SCHEMA

REPO_ROOT = Path(__file__).resolve().parents[3]
MOBILE_DB_PATH = REPO_ROOT / "mobile" / "assets" / "database" / "surayt.db"

_GERMAN_FUNCTION_WORDS_RE = re.compile(
    r"\b(und|oder|nicht|auch|für|über|unter|während|werden|wurden|können|müssen|"
    r"diese|dieser|dieses|welche|welcher|einer|einem|einen|das|des|dem|ein|eine|"
    r"im|am|zum|zur|aus|bei|nach|von|mit|wie|sich|ist|sind|war|haben|noch|nur|"
    r"sehr|viele|dort)\b",
    re.IGNORECASE,
)


def _create_isolated_db(db_path: Path) -> sqlite3.Connection:
    conn = sqlite3.connect(str(db_path))
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.executescript(DDL_SCHEMA)
    return conn


@pytest.mark.parametrize(
    "text",
    [
        "a) Het lidwoord",
        "1) Stam I",
        "tante (vaderskant)",
        "(< ytb ܝܬܒ)",
        "Beṯ (zacht: v)",
        "twee en een half (2, 5) kilo",
        "nested [a (b {c})] ok",
    ],
)
def test_check_brackets_stack_aware_accepts_valid_text(text: str) -> None:
    assert check_brackets_stack_aware(text) is None


@pytest.mark.parametrize(
    "text",
    [
        "de verjaardag)",
        "het regende net zo hard als wanneer je een waterslang opent)",
        "ytw ܝܬܘ (< ytb (ܝܬܒ I: yotaw",
        "tante (vaderskant",
        "Beṯ (zacht: v",
        "twee en een half (2, 5",
        "mismatched ([)]",
    ],
)
def test_check_brackets_stack_aware_rejects_unbalanced_text(text: str) -> None:
    assert check_brackets_stack_aware(text) is not None


def test_clean_content_hygiene_is_json_recursive_and_idempotent(tmp_path: Path) -> None:
    conn = _create_isolated_db(tmp_path / "hygiene.db")
    try:
        conn.execute(
            """
            INSERT INTO sentences (
                id, lesson_id, source_section, surayt_lat, surayt_serto,
                surayt_serto_unvocalized, translation_nl, translation_en,
                translation_de, cefr_level, category, word_tokens_json
            ) VALUES (
                's_u05_152ea3ef6b', NULL, '1.5.1',
                'Komšaylo u Aday: „Ayko yalifat Holandoyo?“', 'x', 'x',
                'Ze vraagt Aday: "Waar heb je Nederlands geleerd?“', '', '',
                'A1', 'dialogue', '[]'
            )
            """
        )
        blocks = {
            "paragraphs": ["a)Het lidwoord", "ytw ܝܬܘ (< ytb (ܝܬܒ I: yotaw"],
            "tables": [
                [
                    [
                        {
                            "text": "ytw ܝܬܘ (< ytb (ܝܬܒ I: yotaw",
                            "imgs": ["(< ytb (ܝܬܒ"],
                            "url": "https://example.com/(< ytb (",
                        }
                    ]
                ]
            ],
        }
        conn.execute(
            """
            INSERT INTO grammar_sections (
                id, lesson_id, source_section, order_index, title_nl,
                title_surayt_lat, title_surayt_serto, summary_nl, blocks_json
            ) VALUES (
                'gram_2_4_3', NULL, '2.4.3', 1, 'Grammatica 20',
                '', '', 'a)Het werkwoord', ?
            )
            """,
            (json.dumps(blocks, ensure_ascii=False),),
        )
        cult_tables = [
            [
                [
                    {
                        "text": "Woher kommst du? Die familiären Wurzeln in einem der Dörfer "
                        "und Städte des Turabdin und die Identifikation mit diesen Orten "
                        "prägen die gesellschaftliche Organisation der Aramäer/Assyrer. "
                        "Die Frage nach dem historischen Ursprung dient zudem zur Bildung "
                        "sozialer Netzwerke und zum Ausdruck der Sehnsucht nach der alten "
                        "Heimat oder dem Geburtsort. Veranschaulichen lässt sich diese "
                        "Frage anhand des weithin bekannten Liedes Mayko aṯat ܡܰܝܟܐ ܐܰܬ݂ܰܬ "
                        "„Woher kommst du?“ von Marawge Aydin aus dem Jahre 1999:",
                        "imgs": ["../../files/23627.jpg"],
                    }
                ]
            ]
        ]
        conn.execute(
            """
            INSERT INTO culture_notes (
                id, lesson_id, source_section, category, title_nl,
                body_nl, tables_json, audio_urls_json, images_json
            ) VALUES (
                'cult_2_3_5', NULL, '2.3.5', 'culture', '2.3.5 Cultuur 19',
                'Woher kommst du?', ?, '[]', '[]'
            )
            """,
            (json.dumps(cult_tables, ensure_ascii=False),),
        )
        conn.commit()

        first = clean_content_hygiene(conn)
        conn.commit()
        assert first["sentences_updated"] == 1
        assert first["reference_cells_updated"] >= 3
        assert first["grammar_labels_fixed"] == 2

        sent = conn.execute(
            "SELECT surayt_lat, translation_nl FROM sentences WHERE id = 's_u05_152ea3ef6b'"
        ).fetchone()
        assert sent == (
            'Komšaylo u Aday: "Ayko yalifat Holandoyo?"',
            'Ze vraagt Aday: "Waar heb je Nederlands geleerd?"',
        )

        gram_summary, gram_blocks_raw = conn.execute(
            "SELECT summary_nl, blocks_json FROM grammar_sections WHERE id = 'gram_2_4_3'"
        ).fetchone()
        gram_blocks = json.loads(gram_blocks_raw)
        assert gram_summary == "a) Het werkwoord"
        assert gram_blocks["paragraphs"][0] == "a) Het lidwoord"
        assert "(< ytb ܝܬܒ)" in gram_blocks["paragraphs"][1]
        assert "(< ytb ܝܬܒ)" in gram_blocks["tables"][0][0][0]["text"]
        # URLs and imgs keys must never be altered
        assert gram_blocks["tables"][0][0][0]["imgs"] == ["(< ytb (ܝܬܒ"]
        assert gram_blocks["tables"][0][0][0]["url"] == "https://example.com/(< ytb ("

        cult_body, cult_tbl_raw = conn.execute(
            "SELECT body_nl, tables_json FROM culture_notes WHERE id = 'cult_2_3_5'"
        ).fetchone()
        assert cult_body == "Waar kom je vandaan?"
        assert "De familiewortels" in cult_tbl_raw
        assert "Woher kommst du?" not in cult_tbl_raw

        # Second run must perform zero mutations
        second = clean_content_hygiene(conn)
        assert second == {
            "sentences_updated": 0,
            "reference_cells_updated": 0,
            "reference_replacements_applied": 0,
            "grammar_labels_fixed": 0,
        }
    finally:
        conn.close()


def test_clean_content_hygiene_german_leaks_and_ordering(tmp_path: Path) -> None:
    conn = _create_isolated_db(tmp_path / "german_leaks.db")
    try:
        conn.execute(
            """
            INSERT INTO grammar_sections (
                id, lesson_id, source_section, order_index, title_nl,
                title_surayt_lat, title_surayt_serto, summary_nl, blocks_json
            ) VALUES (
                'gram_1_8_2', NULL, '1.8.2', 1, 'Grammatica 8', '', '', '', ?
            )
            """,
            (
                json.dumps(
                    {"tables": [[[{"text": "sie zogen"}, {"text": "sie zog"}]]]},
                    ensure_ascii=False,
                ),
            ),
        )
        conn.execute(
            """
            INSERT INTO grammar_sections (
                id, lesson_id, source_section, order_index, title_nl,
                title_surayt_lat, title_surayt_serto, summary_nl, blocks_json
            ) VALUES (
                'gram_4_9', NULL, '4.9', 2, 'Objecten', '', '', '', ?
            )
            """,
            (
                json.dumps(
                    {"tables": [[[{"text": "SubjeKt →"}, {"text": "Objekt ↓"}]]]},
                    ensure_ascii=False,
                ),
            ),
        )
        conn.execute(
            """
            INSERT INTO grammar_sections (
                id, lesson_id, source_section, order_index, title_nl,
                title_surayt_lat, title_surayt_serto, summary_nl, blocks_json
            ) VALUES (
                'gram_4_12', NULL, '4.12', 3, 'Kalender', '', '', '', ?
            )
            """,
            (
                json.dumps(
                    {
                        "tables": [
                            [
                                [
                                    {"text": "yamwe dë tre"},
                                    {"text": "Montag"},
                                    {"text": "April"},
                                    {"text": "Winter"},
                                    {"text": "Frühling"},
                                ]
                            ]
                        ]
                    },
                    ensure_ascii=False,
                ),
            ),
        )
        conn.commit()

        first = clean_content_hygiene(conn)
        conn.commit()
        assert first["reference_cells_updated"] == 3

        g182 = json.loads(
            conn.execute(
                "SELECT blocks_json FROM grammar_sections WHERE id = 'gram_1_8_2'"
            ).fetchone()[0]
        )
        assert g182["tables"][0][0][0]["text"] == "zij trokken"
        assert g182["tables"][0][0][1]["text"] == "zij trok"

        g49 = json.loads(
            conn.execute(
                "SELECT blocks_json FROM grammar_sections WHERE id = 'gram_4_9'"
            ).fetchone()[0]
        )
        assert g49["tables"][0][0][0]["text"] == "Onderwerp →"
        assert g49["tables"][0][0][1]["text"] == "Object ↓"

        g412 = json.loads(
            conn.execute(
                "SELECT blocks_json FROM grammar_sections WHERE id = 'gram_4_12'"
            ).fetchone()[0]
        )
        assert [c["text"] for c in g412["tables"][0][0]] == [
            "yawme dë tre",
            "maandag",
            "april",
            "winter",
            "lente",
        ]

        second = clean_content_hygiene(conn)
        assert second == {
            "sentences_updated": 0,
            "reference_cells_updated": 0,
            "reference_replacements_applied": 0,
            "grammar_labels_fixed": 0,
        }
    finally:
        conn.close()


@pytest.mark.skipif(not MOBILE_DB_PATH.is_file(), reason="Bundled surayt.db not present")
def test_bundled_db_passes_strict_json_and_typo_validation() -> None:
    conn = sqlite3.connect(f"file:{MOBILE_DB_PATH}?mode=ro", uri=True)
    try:
        version_row = conn.execute(
            "SELECT value FROM app_meta WHERE key = 'content_version'"
        ).fetchone()
        assert version_row is not None and int(version_row[0]) >= 24

        # 1. Full recursive plain-text + JSON validation across all tables
        assert validate_database_content(conn) == []

        # 2. Explicit spot checks for all 4 unbalanced brackets
        assert conn.execute(
            "SELECT translation_nl FROM words WHERE id = 'w_u04_camo_d956c1'"
        ).fetchone() == ("tante (vaderskant)",)
        g10_raw = conn.execute(
            "SELECT blocks_json FROM grammar_sections WHERE id = 'gram_1_10_2'"
        ).fetchone()[0]
        assert "de verjaardag)" not in g10_raw
        assert '"de verjaardag"' in g10_raw
        assert "(m.) vader" in g10_raw
        g24_raw = conn.execute(
            "SELECT blocks_json FROM grammar_sections WHERE id = 'gram_2_4_3'"
        ).fetchone()[0]
        assert "(< ytb (ܝܬܒ" not in g24_raw
        assert "(< ytb ܝܬܒ)" in g24_raw
        assert "3e persoon!)" in g24_raw
        read03_gloss = json.loads(
            conn.execute("SELECT glossary_json FROM reading_texts WHERE id = 'read_03'").fetchone()[
                0
            ]
        )
        assert read03_gloss[3]["translation_nl"] == (
            "het regende net zo hard als wanneer je een waterslang opent"
        )

        # 3. Explicit spot checks for all words table fixes
        assert conn.execute(
            "SELECT translation_nl FROM words WHERE id = 'w_u14_nao_25aa31'"
        ).fetchone() == ("brancard",)
        assert conn.execute(
            "SELECT plural_lat FROM words WHERE id = 'w_u04_iqaro_7916fc'"
        ).fetchone() == ("iqroṯe, iqaryoṯe",)
        assert conn.execute(
            "SELECT surayt_lat FROM words WHERE id = 'w_u14_mqawmoiip3fs_8c120e'"
        ).fetchone() == ("mqawmo (IIp, 3.v.ev. verleden tijd) cal",)
        assert conn.execute(
            "SELECT surayt_lat, surayt_serto, plural_serto FROM words WHERE id = 'w_u19_uferv_66aaca'"
        ).fetchone() == ("šufer", "ܫܘܦܶܪ", "ܫܘܦܶܪܶܐ")
        assert conn.execute(
            "SELECT translation_nl FROM words WHERE id = 'w_u09_mze_18e2d8'"
        ).fetchone() == ("(dat) het te zien is",)
        assert conn.execute(
            "SELECT surayt_lat, translation_nl FROM words WHERE id = 'w_u20_lofaynoolofo_4e1820'"
        ).fetchone() == (
            "lo … fayëš: nošo lo foraqwa fayëš d latyo Berlinayto",
            "niet meer: niemand kon meer merken dat zij geen Berlijnse was",
        )
        assert conn.execute(
            "SELECT translation_nl FROM words WHERE id = 'w_u18_arabo_57ecd3'"
        ).fetchone() == ("hagel (neerslag)",)
        assert conn.execute(
            "SELECT COUNT(*) FROM words WHERE plural_lat LIKE '% ,%' OR plural_lat LIKE '%,  %'"
        ).fetchone() == (0,)

        # 4. Explicit checks for ALL sentences: balanced straight quotes, no mixed curly quotes
        for sid, lat, nl in conn.execute("SELECT id, surayt_lat, translation_nl FROM sentences"):
            for col_name, val in (("surayt_lat", lat), ("translation_nl", nl)):
                if not val:
                    continue
                assert val.count('"') % 2 == 0, f"Unbalanced quote in {sid}.{col_name}: {val!r}"
                if "„" in val or "“" in val or "”" in val:
                    balanced_de = val.count("„") == val.count("“")
                    balanced_en = val.count("„") == 0 and val.count("“") == val.count("”")
                    assert balanced_de or balanced_en, (
                        f"Mixed/unbalanced curly quotes in {sid}.{col_name}: {val!r}"
                    )

        assert conn.execute(
            "SELECT translation_nl FROM sentences WHERE id = 's_u03_9ef64a6a68'"
        ).fetchone() == ("Ja, zo, tot ziens!",)
        assert (
            conn.execute("SELECT translation_nl FROM sentences WHERE id = 's_u13_b0fde46127'")
            .fetchone()[0]
            .endswith("van het oude jaar.")
        )
        assert (
            conn.execute("SELECT surayt_lat FROM sentences WHERE id = 's_u16_709bdee7ca'")
            .fetchone()[0]
            .startswith("E, e, šxwa")
        )
        assert (
            conn.execute("SELECT translation_nl FROM sentences WHERE id = 's_u11_fee5c9269c'")
            .fetchone()[0]
            .endswith("kledingstukken.")
        )
        assert (
            conn.execute("SELECT translation_nl FROM sentences WHERE id = 's_u19_b0ad07fbcb'")
            .fetchone()[0]
            .endswith("verveelden zich.")
        )

        # 5. Explicit checks for exercises and grammar fixes
        ex16_02 = conn.execute(
            "SELECT items_json FROM lesson_exercises WHERE id = 'ex_1_16_4_02'"
        ).fetchone()[0]
        assert "\\" not in ex16_02
        assert "ܟܳܪܳܚܰܡܢܰܟ݂ / ܟܳܪܷܚܡܰܠܠܘܟ݂؟" in ex16_02
        assert conn.execute(
            "SELECT instruction_nl FROM lesson_exercises WHERE id = 'ex_2_6_2_01'"
        ).fetchone() == ("1. Lees en vertaal deze uitnodigingskaart.",)
        for ex_id in ("ex_2_6_4_04", "ex_2_6_4_05"):
            assert conn.execute(
                "SELECT instruction_nl FROM lesson_exercises WHERE id = ?", (ex_id,)
            ).fetchone() == ("5. Hoor en begrijp deze tekst!",)
        ex16_05 = conn.execute(
            "SELECT items_json FROM lesson_exercises WHERE id = 'ex_1_16_4_05'"
        ).fetchone()[0]
        assert "Maryam w Yohannes:" in ex16_05
        assert "Maryam en Yohannes:" in ex16_05
        assert "Yohannes: E, e," in ex16_05

        for gram_id, expected in (
            ("gram_1_8_2", "Bij onovergankelijke werkwoorden"),
            ("gram_1_11_2", "heeft altijd"),
            ("gram_1_11_2", "aclayna, aclan"),
            ("gram_1_13_3", "zoals domax"),
            ("gram_2_1_3", "tijd. In de"),
            ("gram_2_3_3", "cawodo, v. cawadto, mv. cawode"),
            ("gram_2_5_3", "Onregelmatige"),
            ("gram_2_6_3", "lo ܠܐ bij"),
            ("gram_2_6_3", "Wanneer het gezegde"),
            ("gram_2_6_3", "komoyadli (A) cam"),
            ("gram_2_7_3", "3e personen"),
            ("gram_2_8_3", "Vragende voornaamwoorden"),
            ("gram_2_8_3", "met bë"),
            ("gram_2_8_3", "zie hierboven"),
            ("gram_4_3", "en G.12a"),
            ("gram_4_9", "In afwijking van de vormen in de tabellen"),
            ("gram_4_10", "ko-Verleden tijd (G.17a)"),
        ):
            blocks = conn.execute(
                "SELECT blocks_json FROM grammar_sections WHERE id = ?", (gram_id,)
            ).fetchone()[0]
            assert expected in blocks, f"Missing {expected!r} in {gram_id}"

        cult_134_body, cult_134_tbl = conn.execute(
            "SELECT body_nl, tables_json FROM culture_notes WHERE id = 'cult_1_3_4'"
        ).fetchone()
        assert "Šlomo, dat" in cult_134_body and "Šlomo! en" in cult_134_body
        assert "Šlomo, dat" in cult_134_tbl and "Šlomo! en" in cult_134_tbl

        # 6. Explicit check that cult_2_1_5, cult_2_2_5, cult_2_3_5 contain zero German function words
        for cult_id in ("cult_2_1_5", "cult_2_2_5", "cult_2_3_5"):
            body, tbl_json = conn.execute(
                "SELECT body_nl, tables_json FROM culture_notes WHERE id = ?",
                (cult_id,),
            ).fetchone()
            assert _GERMAN_FUNCTION_WORDS_RE.findall(body) == [], (
                f"German words left in {cult_id}.body_nl"
            )
            assert _GERMAN_FUNCTION_WORDS_RE.findall(tbl_json) == [], (
                f"German words left in {cult_id}.tables_json"
            )

        # 7. Exhaustive Surcofo (4.x), course grammar, word, and sentence German/English leak checks
        assert conn.execute(
            "SELECT translation_nl FROM sentences WHERE id = 's_u09_ce6c5862d9'"
        ).fetchone() == ("Een jaar heeft vier seizoenen. Elk seizoen bestaat uit drie maanden.",)
        assert conn.execute(
            "SELECT translation_nl FROM words WHERE id = 'w_u18_sniqoyod_a6fbb8'"
        ).fetchone() == ("afhankelijk (van), behoeftig",)

        gram_42_summary = conn.execute(
            "SELECT summary_nl FROM grammar_sections WHERE id = 'gram_4_2'"
        ).fetchone()[0]
        assert gram_42_summary.startswith("Wordt alleen gebruikt wanneer het zelfstandig")

        for gram_id, expected in (
            ("gram_1_8_2", "2. Onovergankelijke werkwoorden"),
            ("gram_1_8_2", "zij trokken"),
            ("gram_1_8_2", "zij trok"),
            ("gram_1_8_2", "jullie trokken"),
            ("gram_1_11_2", "„achter“ en ṭaḥt"),
            ("gram_1_18", "“willen”"),
            ("gram_1_18", "“weten”"),
            ("gram_1_18", "verleden tijd:"),
            ("gram_2_1_3", "(met L-suffixen)"),
            ("gram_2_1_3", "Na zeven jaar zullen ze een nieuw huis hebben/krijgen"),
            ("gram_2_1_3", "Over een paar dagen zullen wij een zoon hebben/krijgen"),
            ("gram_2_2_3", "regelmatig"),
            ("gram_2_2_3", "het boek"),
            ("gram_2_4_3", "„kunnen“ en layb-"),
            ("gram_2_5_3", "Onderwerp →"),
            ("gram_2_5_3", "Onderwerp Verleden tijd"),
            ("gram_2_5_3", "Onderwerp"),
            ("gram_2_6_3", "Objectmarkering"),
            ("gram_2_6_3", "2.vr.ev."),
            ("gram_4_2", "Wordt alleen gebruikt wanneer het zelfstandig"),
            ("gram_4_5", "1. vr."),
            ("gram_4_6", "“maken, doen”"),
            ("gram_4_6", "Onregelmatig is alleen de verleden tijd."),
            ("gram_4_6", "De vrouwelijke vormen van de tegenwoordige stam kunnen variëren:"),
            ("gram_4_7", "In stam IIp zijn werkwoorden van deze categorie regelmatig."),
            ("gram_4_8", "2) Werkwoorden met /l/ ܠ als derde wortelmedeklinker"),
            ("gram_4_9", "A = accusatief / lijdend voorwerp; D = datief / meewerkend voorwerp"),
            ("gram_4_9", "1) Objectmarkering in de tegenwoordige stam"),
            ("gram_4_9", "2) Objectmarkering in de verleden tijd"),
            ("gram_4_9", "Onderwerp →"),
            ("gram_4_9", "Object ↓"),
            ("gram_4_9", "Lijd. voorw. ↓"),
            ("gram_4_9", "3. vr. ev."),
            ("gram_4_10", "Tegenwoordige stam (G.7a)"),
            ("gram_4_10", "Tegenwoordige tijd (G.7b)"),
            ("gram_4_10", "Onvoltooid verleden tijd (G.12b)"),
            ("gram_4_10", "Toekomende tijd (G.7b)"),
            ("gram_4_10", "Voorwaardelijke wijs (G.22b)"),
            ("gram_4_10", "Voltooid verleden tijd (G.12c)"),
        ):
            blocks = conn.execute(
                "SELECT blocks_json FROM grammar_sections WHERE id = ?", (gram_id,)
            ).fetchone()[0]
            assert expected in blocks, f"Missing {expected!r} in {gram_id}"

        gram_412 = conn.execute(
            "SELECT blocks_json FROM grammar_sections WHERE id = 'gram_4_12'"
        ).fetchone()[0]
        for expected in (
            "yawme dë tre",
            "maandag",
            "dinsdag",
            "woensdag",
            "donderdag",
            "vrijdag",
            "zaterdag",
            "zondag",
            "januari",
            "februari",
            "maart",
            "april",
            "mei",
            "juni",
            "juli",
            "augustus",
            "september",
            "oktober",
            "november",
            "december",
            "winter",
            "lente",
            "zomer",
            "herfst",
        ):
            assert expected in gram_412, f"Missing {expected!r} in gram_4_12"
        for cap in ("April", "Mai", "Juni", "Juli", "August", "September", "November", "Winter"):
            assert cap not in gram_412, f"Unexpected capitalized {cap!r} left in gram_4_12"
    finally:
        conn.close()


def test_clean_content_hygiene_rebuilds_word_tokens_json_when_surayt_lat_changes() -> None:
    conn = sqlite3.connect(":memory:")
    conn.execute(
        """
        CREATE TABLE sentences (
            id TEXT PRIMARY KEY,
            surayt_lat TEXT NOT NULL,
            translation_nl TEXT NOT NULL,
            word_tokens_json TEXT NOT NULL
        )
        """
    )
    conn.execute(
        "CREATE TABLE grammar_sections (id TEXT PRIMARY KEY, summary_nl TEXT, blocks_json TEXT)"
    )
    conn.execute("CREATE TABLE culture_notes (id TEXT PRIMARY KEY, body_nl TEXT, tables_json TEXT)")
    conn.execute("CREATE TABLE reading_texts (id TEXT PRIMARY KEY, glossary_json TEXT)")
    conn.execute(
        "CREATE TABLE lesson_exercises (id TEXT PRIMARY KEY, instruction_nl TEXT, items_json TEXT)"
    )
    conn.execute(
        "INSERT INTO sentences VALUES (?, ?, ?, ?)",
        (
            "s_u05_152ea3ef6b",
            "Komšaylo u Aday: „Ayko yalifat Holandoyo?“",
            "Ze vraagt Aday: „Waar heb je Nederlands geleerd?“",
            '["old_token"]',
        ),
    )

    stats = clean_content_hygiene(conn, apply_culture_overrides=False)
    assert stats["sentences_updated"] == 1
    row = conn.execute(
        "SELECT surayt_lat, word_tokens_json FROM sentences WHERE id = 's_u05_152ea3ef6b'"
    ).fetchone()
    conn.close()
    assert row is not None
    assert row[0] == 'Komšaylo u Aday: "Ayko yalifat Holandoyo?"'
    tokens = json.loads(row[1])
    assert tokens == ["Komšaylo", "u", "Aday", "Ayko", "yalifat", "Holandoyo"]
