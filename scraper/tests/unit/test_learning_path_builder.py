"""Validation and writing of the learning path (see processors/learning_path_builder.py)."""

from __future__ import annotations

import copy
import sqlite3

import pytest

from processors.learning_path_builder import write_learning_path

CARD = {
    "id": "w_path_obacno_000001",
    "surayt_lat": "obacno",
    "surayt_serto": "ܐܳܒܰܥܢܐ",
    "translation_nl": "ik (m.) wil",
    "part_of_speech": "verb",
    "gender": None,
    "audio_url": None,
    "priority_tier": 1,
}


def _chapter(number: int, word_ids: list[str], part: int = 1) -> dict:
    return {
        "id": f"lesson_p{number:02}_test",
        "slug": f"p{number:02}-test",
        "title_nl": f"Hoofdstuk {number}",
        "title_surayt_lat": "šlomo",
        "title_surayt_serto": "ܫܠܳܡܐ",
        "description_nl": "Na dit hoofdstuk kun je iets.",
        "location_theme": "Wie ben jij?",
        "order_index": number,
        "course_part": part,
        "word_ids": word_ids,
    }


@pytest.fixture
def path() -> dict:
    return {
        "chapters": [_chapter(1, ["w_b", CARD["id"]]), _chapter(2, ["w_a"], part=2)],
        "words": [copy.deepcopy(CARD)],
    }


@pytest.fixture
def conn():
    connection = sqlite3.connect(":memory:")
    connection.executescript(
        """
        PRAGMA foreign_keys = ON;
        CREATE TABLE lessons (
            id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, title_nl TEXT, title_surayt_lat TEXT,
            title_surayt_serto TEXT, location_theme TEXT, order_index INTEGER,
            course_part INTEGER, source_section TEXT, description_nl TEXT
        );
        CREATE TABLE words (
            id TEXT PRIMARY KEY, lesson_id TEXT, source_section TEXT, surayt_lat TEXT,
            surayt_lat_search TEXT, surayt_serto TEXT, surayt_serto_unvocalized TEXT,
            part_of_speech TEXT, gender TEXT, translation_nl TEXT, translation_en TEXT,
            translation_de TEXT, audio_url TEXT, audio_verified INTEGER, category TEXT,
            priority_tier INTEGER
        );
        CREATE TABLE lesson_words (
            lesson_id TEXT REFERENCES lessons(id) ON DELETE CASCADE,
            word_id TEXT REFERENCES words(id) ON DELETE CASCADE,
            source_section TEXT, order_index INTEGER, PRIMARY KEY (lesson_id, word_id)
        );
        INSERT INTO lessons (id, slug, order_index, course_part) VALUES
            ('lesson_old', 'old', 1, 2), ('lesson_parked', 'parked', 99, 0);
        INSERT INTO words (id, lesson_id, source_section, translation_nl) VALUES
            ('w_a', 'lesson_old', '1.1', 'een'), ('w_b', 'lesson_old', '1.1', 'twee');
        INSERT INTO lesson_words VALUES ('lesson_old', 'w_a', '1.1', 10);
        """
    )
    yield connection
    connection.close()


def _dump(conn: sqlite3.Connection) -> list:
    return [
        conn.execute(f"SELECT * FROM {table} ORDER BY 1, 2").fetchall()  # noqa: S608
        for table in ("lessons", "words", "lesson_words")
    ]


def test_writes_chapters_in_order_and_parks_the_old_ones(conn, path):
    stats = write_learning_path(conn, path)

    assert stats == {"chapters": 2, "cards": 3, "new_cards": 1}
    assert conn.execute(
        "SELECT id, order_index, course_part FROM lessons ORDER BY order_index"
    ).fetchall() == [
        ("lesson_p01_test", 1, 1),
        ("lesson_p02_test", 2, 2),
        ("lesson_old", 101, 0),
        ("lesson_parked", 199, 0),
    ]
    assert conn.execute(
        "SELECT word_id FROM lesson_words WHERE lesson_id = 'lesson_p01_test' ORDER BY order_index"
    ).fetchall() == [("w_b",), (CARD["id"],)]


def test_keeps_existing_cards_and_old_links(conn, path):
    write_learning_path(conn, path)
    assert conn.execute(
        "SELECT lesson_id, translation_nl FROM words WHERE id = 'w_a'"
    ).fetchone() == (
        "lesson_old",
        "een",
    )
    assert conn.execute(
        "SELECT word_id FROM lesson_words WHERE lesson_id = 'lesson_old'"
    ).fetchall() == [("w_a",)]


def test_writes_a_new_card_with_search_text_and_plain_serto(conn, path):
    write_learning_path(conn, path)
    row = conn.execute(
        """
        SELECT lesson_id, surayt_lat_search, surayt_serto_unvocalized, audio_url, audio_verified
        FROM words WHERE id = ?
        """,
        (CARD["id"],),
    ).fetchone()
    assert row[0] == "lesson_p01_test"
    assert "obacno" in row[1]
    assert row[2] == "ܐܒܥܢܐ"
    assert row[3:] == (None, 0)


def test_makes_the_dutch_text_of_an_existing_card_clearer(conn, path):
    path["clearer_translations"] = {"w_a": "een (mannelijk)"}
    write_learning_path(conn, path)
    texts = dict(conn.execute("SELECT id, translation_nl FROM words").fetchall())
    assert texts["w_a"] == "een (mannelijk)"
    assert texts["w_b"] == "twee"


def test_a_second_run_changes_nothing(conn, path):
    write_learning_path(conn, path)
    first = _dump(conn)
    write_learning_path(conn, path)
    assert _dump(conn) == first


def test_dry_run_writes_nothing(conn, path):
    before = _dump(conn)
    write_learning_path(conn, path, dry_run=True)
    assert _dump(conn) == before


@pytest.mark.parametrize(
    ("change", "message"),
    [
        (lambda p: p["chapters"][0]["word_ids"].append("w_gone"), "w_gone: unknown card"),
        (lambda p: p["chapters"][1]["word_ids"].append("w_b"), "w_b: has two places"),
        (lambda p: p["chapters"][0]["word_ids"].pop(), "has no chapter"),
        (lambda p: p["words"][0].update(translation_nl=""), "translation_nl must be"),
        (lambda p: p["words"][0].update(surayt_serto=None), "surayt_serto must be"),
        (lambda p: p["words"][0].update(surayt_serto="obacno"), "unexpected characters"),
        (lambda p: p["words"][0].update(id="w_a"), "w_a: the id is taken"),
        (lambda p: p.update(clearer_translations={"w_gone": "x"}), "no existing card"),
        (lambda p: p["chapters"][0].update(slug="old"), "slug old is taken"),
        (lambda p: p["chapters"][1].update(order_index=3), "order_index must be 2"),
        (lambda p: p["chapters"][1].update(word_ids=[]), "has no cards"),
        (lambda p: p["chapters"][1].update(course_part=3), "course parts must count up"),
    ],
)
def test_a_mistake_stops_everything(conn, path, change, message):
    change(path)
    before = _dump(conn)
    with pytest.raises(ValueError, match=message):
        write_learning_path(conn, path)
    assert _dump(conn) == before
