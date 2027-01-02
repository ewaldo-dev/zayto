"""Validation and writing of the paradigm tables (see processors/paradigm_builder.py)."""

from __future__ import annotations

import copy
import json
import sqlite3

import pytest

from processors import paradigm_builder
from processors.paradigm_builder import (
    paradigm_id,
    validate_paradigms,
    write_paradigm_links,
    write_paradigms,
)

WORD_ID = "w_u01_foham_000001"


def make_paradigms() -> list[dict]:
    return [
        {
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
                    "word_id": WORD_ID,
                    "order_index": 1,
                },
                {
                    "person": "3sg_f",
                    "surayt_lat": "fahimo",
                    "surayt_serto": "ܦܰܗܝܡܐ",
                    "translation_nl": "zij verstond",
                    "origin": "source",
                    "word_id": None,
                    "order_index": 2,
                },
            ],
        },
        {
            "id": "par_animal_egel",
            "kind": "animal",
            "name_nl": "egel",
            "root": None,
            "stem": None,
            "tense": None,
            "note_nl": None,
            "order_index": 2,
            "forms": [
                {
                    "person": "pl",
                    "surayt_lat": "žiže",
                    "surayt_serto": "ܙ̰ܝܙ̰ܶܐ",
                    "translation_nl": "egels",
                    "origin": "learner",
                    "word_id": None,
                    "order_index": 1,
                }
            ],
        },
    ]


def change(path: tuple, value) -> list[dict]:
    data = copy.deepcopy(make_paradigms())
    target = data
    for key in path[:-1]:
        target = target[key]
    target[path[-1]] = value
    return data


def test_valid_paradigms_pass_including_the_tilde_below_of_zh():
    validate_paradigms(make_paradigms(), {WORD_ID})


@pytest.mark.parametrize(
    "serto",
    [
        "ܣܘܪ̈ܝܳܝܶܐ",  # U+0308, syame on a plural
        "ܦ̮ܰܗܷܡ",  # U+032E, half circle below pe
    ],
)
def test_serto_marks_used_by_surayt_are_accepted(serto):
    validate_paradigms(change((0, "forms", 0, "surayt_serto"), serto), {WORD_ID})


FORM = (0, "forms", 0)


@pytest.mark.parametrize(
    ("path", "value", "message"),
    [
        ((1, "id"), "par_fhm_i_past", "duplicate id"),
        ((1, "order_index"), 1, "duplicate order_index"),
        ((0, "forms", 1, "person"), "3sg_m", "duplicate person"),
        ((0, "forms", 1, "order_index"), 1, "duplicate order_index"),
        ((0, "order_index"), None, "order_index"),
        ((0, "name_nl"), "", "name_nl"),
        ((0, "forms"), [], "no forms"),
        ((*FORM, "surayt_lat"), "", "surayt_lat"),
        ((*FORM, "surayt_serto"), None, "surayt_serto"),
        ((*FORM, "translation_nl"), None, "translation_nl"),
        ((0, "note_nl"), "", "note_nl"),
        ((0, "stem"), "", "stem"),
        ((*FORM, "word_id"), "", "word_id"),
        ((0, "kind"), "noun", "kind"),
        ((0, "stem"), "IV", "stem"),
        ((0, "tense"), "future", "tense"),
        ((0, "root"), None, "root"),
        ((*FORM, "person"), "4sg", "person"),
        ((*FORM, "person"), "pl", "person"),
        ((*FORM, "origin"), "gemini", "origin"),
        ((1, "root"), "zwz", "root"),
        ((1, "stem"), "I", "stem"),
        ((1, "tense"), "past", "tense"),
        ((*FORM, "word_id"), "w_missing", "w_missing"),
        ((0, "id"), "par_fhm_i_present", "expected par_fhm_i_past"),
        ((1, "id"), "par_color_egel", "id"),
        ((*FORM, "surayt_serto"), "fahëm", "U+0066"),
        ((*FORM, "surayt_serto"), "ܦܰܗـܷܡ", "U+0640"),
        ((*FORM, "surayt_serto"), "ܦܰܗܷܡ܀", "U+0700"),
        ((*FORM, "surayt_serto"), "ܦܰܗܷܡ؟", "U+061F"),
        ((*FORM, "surayt_serto"), "\u070fܦܰܗܷܡ", "U+070F"),
        ((*FORM, "surayt_lat"), "fahёm", "U+0451"),
        ((*FORM, "surayt_lat"), "ܦܰܗܷܡ", "U+0726"),
        ((*FORM, "surayt_lat"), "fahe\u0308m", "NFC"),
        ((*FORM, "surayt_serto"), "\u200fܦܰܗܷܡ", "U+200F"),
        ((*FORM, "translation_nl"), "hij\u200b verstond", "U+200B"),
        ((*FORM, "translation_nl"), "hij  verstond", "spaces"),
        ((*FORM, "translation_nl"), "hij verstond ", "spaces"),
        ((0, "name_nl"), " verstaan", "spaces"),
        ((0, "name_nl"), "ver\u00a0staan", "U+00A0"),
        ((0, "root"), 123, "root"),
        ((0, "stem"), 123, "stem"),
        ((*FORM, "surayt_lat"), 123, "surayt_lat"),
        ((*FORM, "surayt_serto"), 123, "surayt_serto"),
    ],
)
def test_invalid_value_is_rejected_with_the_paradigm_id(path, value, message):
    data = change(path, value)
    with pytest.raises(ValueError, match="paradigm") as error:
        validate_paradigms(data, {WORD_ID})
    assert message in str(error.value)
    assert data[path[0]]["id"] in str(error.value)


def test_missing_field_is_rejected():
    data = make_paradigms()
    del data[0]["forms"][0]["surayt_serto"]
    with pytest.raises(ValueError, match="surayt_serto"):
        validate_paradigms(data, {WORD_ID})


def test_empty_list_is_rejected():
    with pytest.raises(ValueError, match="no paradigms"):
        validate_paradigms([], set())


def test_all_errors_are_reported_together():
    data = change((0, "name_nl"), "")
    data[1]["forms"][0]["surayt_serto"] = ""
    with pytest.raises(ValueError, match="name_nl") as error:
        validate_paradigms(data, {WORD_ID})
    assert "par_animal_egel" in str(error.value)


def test_ids_keep_similar_roots_and_stems_apart():
    roots = ["šfc", "sfc", "ṣfc", "shfc", "ḥky", "hky", "ṭry", "try", "ṯry", "ḏcr", "dcr"]
    roots += ["ġzl", "gzl", "ʾzl", "azl", "žwn", "zwn"]
    ids = {
        paradigm_id("verb", root=root, stem=stem, tense=tense)
        for root in roots
        for stem in (None, "I", "II", "III", "Ip")
        for tense in ("present", "past")
    }
    assert len(ids) == len(roots) * 5 * 2
    assert paradigm_id("verb", root="šfc", stem="III", tense="present") == "par_s1fc_iii_present"
    assert paradigm_id("verb", root="tlfn", stem=None, tense="past") == "par_tlfn_past"


@pytest.fixture
def db_path(tmp_path):
    path = tmp_path / "surayt.db"
    conn = sqlite3.connect(path)
    conn.executescript(
        """
        CREATE TABLE app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
        CREATE TABLE lessons (id TEXT PRIMARY KEY);
        CREATE TABLE words (id TEXT PRIMARY KEY, surayt_lat TEXT NOT NULL);
        CREATE TABLE srs_cards (id TEXT PRIMARY KEY, word_id TEXT, stability REAL);
        INSERT INTO app_meta VALUES ('content_version', '36');
        INSERT INTO words VALUES ('w_u01_foham_000001', 'foham');
        INSERT INTO srs_cards VALUES ('card', 'w_u01_foham_000001', 4.2);
        """
    )
    conn.close()
    return path


@pytest.fixture
def source(tmp_path):
    path = tmp_path / "paradigms.json"
    path.write_text(json.dumps(make_paradigms(), ensure_ascii=False), encoding="utf-8")
    return path


def read(path, sql: str) -> list[tuple]:
    conn = sqlite3.connect(path)
    try:
        return conn.execute(sql).fetchall()
    finally:
        conn.close()


def run_main(monkeypatch, *args) -> int:
    monkeypatch.setattr("sys.argv", ["paradigm_builder.py", *map(str, args)])
    return paradigm_builder.main()


def dump(path) -> list[str]:
    conn = sqlite3.connect(path)
    try:
        return list(conn.iterdump())
    finally:
        conn.close()


def test_main_writes_tables_index_and_version(monkeypatch, db_path, source):
    assert run_main(monkeypatch, "--db", db_path, "--source", source, "--bump-version", 37) == 0

    assert read(db_path, "SELECT * FROM paradigms ORDER BY order_index") == [
        ("par_fhm_i_past", "verb", "verstaan", "fhm", "I", "past", None, 1),
        ("par_animal_egel", "animal", "egel", None, None, None, None, 2),
    ]
    assert read(db_path, "SELECT * FROM paradigm_forms WHERE person = '3sg_f'") == [
        ("par_fhm_i_past", "3sg_f", "fahimo", "ܦܰܗܝܡܐ", "zij verstond", "source", None, 2)
    ]
    assert read(db_path, "SELECT name FROM sqlite_master WHERE name LIKE 'idx_paradigm%'") == [
        ("idx_paradigm_forms_word_id",)
    ]
    assert read(db_path, "SELECT value FROM app_meta") == [("37",)]
    assert read(db_path, "SELECT * FROM words") == [(WORD_ID, "foham")]
    assert read(db_path, "SELECT * FROM srs_cards") == [("card", WORD_ID, 4.2)]


@pytest.mark.parametrize(
    "sql",
    [
        "UPDATE paradigms SET kind = 'noun'",
        "UPDATE paradigms SET tense = 'future'",
        "UPDATE paradigms SET note_nl = ''",
        "UPDATE paradigms SET stem = ''",
        "UPDATE paradigm_forms SET person = ''",
        "UPDATE paradigm_forms SET surayt_serto = ''",
        "UPDATE paradigm_forms SET surayt_serto = NULL",
        "UPDATE paradigm_forms SET translation_nl = NULL",
        "UPDATE paradigm_forms SET word_id = ''",
    ],
)
def test_tables_refuse_empty_values(db_path, sql):
    conn = sqlite3.connect(db_path)
    write_paradigms(conn, make_paradigms())
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute(sql)
    conn.close()


def test_writing_twice_gives_the_same_database(monkeypatch, db_path, source):
    run_main(monkeypatch, "--db", db_path, "--source", source)
    first = dump(db_path)
    run_main(monkeypatch, "--db", db_path, "--source", source)
    assert dump(db_path) == first


def test_removed_paradigm_and_form_disappear(db_path):
    conn = sqlite3.connect(db_path)
    write_paradigms(conn, make_paradigms())
    smaller = make_paradigms()[:1]
    smaller[0]["forms"].pop()
    write_paradigms(conn, smaller)
    assert conn.execute("SELECT id FROM paradigms").fetchall() == [("par_fhm_i_past",)]
    assert conn.execute("SELECT person FROM paradigm_forms").fetchall() == [("3sg_m",)]
    conn.close()


def test_failure_keeps_the_old_paradigms_and_version(monkeypatch, db_path, source):
    run_main(monkeypatch, "--db", db_path, "--source", source)
    before = dump(db_path)
    broken = make_paradigms()
    broken[0]["name_nl"] = "begrijpen"
    broken[1]["forms"][0]["surayt_serto"] = None
    source.write_text(json.dumps(broken), encoding="utf-8")
    # Skip validation, so the failure happens halfway through the inserts.
    monkeypatch.setattr(paradigm_builder, "validate_paradigms", lambda *_: None)

    with pytest.raises(sqlite3.IntegrityError):
        run_main(monkeypatch, "--db", db_path, "--source", source, "--bump-version", 37)
    assert dump(db_path) == before


def test_dry_run_validates_but_writes_nothing(monkeypatch, db_path, source):
    before = dump(db_path)
    args = ("--db", db_path, "--source", source, "--bump-version", 37, "--dry-run")
    assert run_main(monkeypatch, *args) == 0
    assert dump(db_path) == before

    source.write_text("[]", encoding="utf-8")
    with pytest.raises(ValueError, match="no paradigms"):
        run_main(monkeypatch, *args)


def test_links_to_chapters_survive_new_paradigms_but_never_a_removed_one(db_path):
    conn = sqlite3.connect(db_path)
    conn.executescript(
        "INSERT INTO lessons VALUES ('l')"
    )
    conn.execute("PRAGMA foreign_keys = ON")
    paradigms = make_paradigms()
    write_paradigms(conn, paradigms)
    links = [("l", paradigms[0]["id"], 1)]
    write_paradigm_links(conn, links)
    write_paradigms(conn, paradigms)
    assert conn.execute("SELECT * FROM lesson_paradigms").fetchall() == links
    with pytest.raises(ValueError, match="unknown paradigms"):
        write_paradigms(conn, paradigms[1:])
    conn.close()
