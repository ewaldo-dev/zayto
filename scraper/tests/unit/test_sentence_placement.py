"""Which chapter a sentence belongs to (see processors/sentence_placement.py)."""

from __future__ import annotations

import sqlite3

import pytest

from processors.sentence_placement import find_sentence_chapters, place_sentences


@pytest.fixture
def conn():
    connection = sqlite3.connect(":memory:")
    connection.executescript(
        """
        CREATE TABLE lessons (id TEXT, order_index INTEGER, course_part INTEGER);
        CREATE TABLE lesson_words (lesson_id TEXT, word_id TEXT);
        CREATE TABLE sentences (id TEXT, lesson_id TEXT);
        CREATE TABLE sentence_words (
            sentence_id TEXT, token_norm TEXT, word_id TEXT, is_core INTEGER
        );
        INSERT INTO lessons VALUES ('one', 1, 1), ('two', 2, 1), ('old', 101, 0);
        INSERT INTO lesson_words VALUES
            ('one', 'w_hello'), ('two', 'w_house'), ('one', 'w_home'), ('old', 'w_parked');
        """
    )
    yield connection
    connection.close()


def _add(conn: sqlite3.Connection, sentence_id: str, *tokens: tuple[str, str | None, int]) -> None:
    conn.execute("INSERT INTO sentences VALUES (?, 'old')", (sentence_id,))
    conn.executemany(
        "INSERT INTO sentence_words VALUES (?, ?, ?, ?)", [(sentence_id, *t) for t in tokens]
    )


def test_waits_for_the_last_core_word(conn):
    _add(conn, "s", ("hello", "w_hello", 1), ("house", "w_house", 1))
    assert find_sentence_chapters(conn) == {"s": 2}


def test_one_known_card_of_a_word_is_enough(conn):
    _add(conn, "s", ("bayto", "w_house", 1), ("bayto", "w_home", 1))
    assert find_sentence_chapters(conn) == {"s": 1}


def test_a_core_word_without_a_card_on_the_path_keeps_the_sentence_out(conn):
    _add(conn, "no_card", ("hello", "w_hello", 1), ("x", None, 1))
    _add(conn, "parked_card", ("hello", "w_hello", 1), ("x", "w_parked", 1))
    _add(conn, "particle", ("hello", "w_hello", 1), ("u", None, 0))
    assert find_sentence_chapters(conn) == {"particle": 1}


def test_places_again_with_the_same_result(conn):
    _add(conn, "s", ("hello", "w_hello", 1))
    _add(conn, "unknown", ("x", None, 1))
    assert place_sentences(conn) == 1
    first = conn.execute("SELECT * FROM sentences ORDER BY id").fetchall()
    assert first == [("s", "one"), ("unknown", "old")]
    place_sentences(conn)
    assert conn.execute("SELECT * FROM sentences ORDER BY id").fetchall() == first
