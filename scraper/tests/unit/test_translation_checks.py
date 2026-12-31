"""
Tests for the structural Dutch translation checks wired into validate_database_content.
Uses isolated tmp_path SQLite databases only.
"""

from __future__ import annotations

import sqlite3
from pathlib import Path

import pytest

from processors.content_validator import validate_database_content
from processors.db_builder import DDL_SCHEMA


def _db(
    tmp_path: Path,
    words: list[tuple[str, str]],
    links: list[str] | None = None,
) -> sqlite3.Connection:
    conn = sqlite3.connect(str(tmp_path / "checks.db"))
    conn.executescript(DDL_SCHEMA)
    for word_id, translation_nl in words:
        conn.execute(
            "INSERT INTO words (id, surayt_lat, surayt_lat_search, surayt_serto, "
            "surayt_serto_unvocalized, part_of_speech, translation_nl, translation_en, "
            "translation_de, category) VALUES (?, ?, ?, '', '', 'noun', ?, '', '', '')",
            (word_id, word_id, word_id, translation_nl),
        )
    conn.execute(
        "INSERT INTO lessons (id, slug, title_nl, title_surayt_lat, title_surayt_serto, "
        "location_theme, order_index, description_nl) VALUES ('l1', 'l1', 'Les', '', '', '', 1, '')"
    )
    for word_id in links or []:
        conn.execute("INSERT INTO lesson_words (lesson_id, word_id) VALUES ('l1', ?)", (word_id,))
    conn.commit()
    return conn


@pytest.mark.parametrize(
    "translation_nl",
    ["alstubleft", "aarts, dokter", "jullie zijn gekome", "hij registreerd ze"],
)
def test_known_typo_is_reported(tmp_path: Path, translation_nl: str) -> None:
    issues = validate_database_content(_db(tmp_path, [("w1", translation_nl)]))
    assert any(issue.startswith("typo_word") for issue in issues)


def test_typo_list_leaves_correct_words_alone(tmp_path: Path) -> None:
    words = [("w1", "gekomen"), ("w2", "aartsbisschop"), ("w3", "hij registreerde ze")]
    assert validate_database_content(_db(tmp_path, words)) == []


def test_unreviewed_near_duplicate_word_is_reported(tmp_path: Path) -> None:
    words = [("w1", "boodschappen"), ("w2", "boodschapper")]
    issues = validate_database_content(_db(tmp_path, words))
    assert issues == ["near_duplicate_nl: 'boodschappen' / 'boodschapper'"]


def test_reviewed_near_duplicate_pair_passes(tmp_path: Path) -> None:
    words = [("w1", "historisch"), ("w2", "historische")]
    assert validate_database_content(_db(tmp_path, words)) == []


def test_same_meaning_within_one_lesson_is_reported(tmp_path: Path) -> None:
    words = [("w1", "stoel, zetel"), ("w2", "zetel/stoel")]
    issues = validate_database_content(_db(tmp_path, words, links=["w1", "w2"]))
    assert issues == ["same_meaning_in_lesson: l1 -> w1 / w2"]


def test_qualifier_keeps_meanings_apart(tmp_path: Path) -> None:
    words = [("w1", "oom (vaderskant)"), ("w2", "oom (broer van moeder)")]
    assert validate_database_content(_db(tmp_path, words, links=["w1", "w2"])) == []


def test_surayt_cross_reference_is_reported(tmp_path: Path) -> None:
    conn = _db(tmp_path, [("w1", "niet meer")])
    conn.execute("UPDATE words SET surayt_lat = 'haw (zie: law)' WHERE id = 'w1'")
    conn.commit()
    issues = validate_database_content(conn)
    assert any(issue.startswith("surayt_cross_ref: words[w1].surayt_lat") for issue in issues)
