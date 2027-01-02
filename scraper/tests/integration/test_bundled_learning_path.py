"""The bundled surayt.db must hold exactly the chapters and cards of data/learning_path.json."""

from __future__ import annotations

import gzip
import sqlite3
from pathlib import Path

import pytest

from processors.learning_path_builder import load_learning_path
from processors.paradigm_builder import DEFAULT_DB_PATH
from processors.sentence_placement import find_sentence_chapters

PREVIOUS_DB = (
    Path(__file__).resolve().parents[3] / "mobile" / "tests" / "fixtures" / "surayt-v37.db.gz"
)
CARDS_SQL = """
    SELECT id, surayt_lat, surayt_serto, translation_nl, audio_url, lesson_id, priority_tier
    FROM words ORDER BY id
"""


@pytest.fixture
def bundled():
    conn = sqlite3.connect(f"{DEFAULT_DB_PATH.as_uri()}?mode=ro&immutable=1", uri=True)
    yield conn
    conn.close()


@pytest.fixture
def previous(tmp_path):
    target = tmp_path / "surayt-v37.db"
    target.write_bytes(gzip.decompress(PREVIOUS_DB.read_bytes()))
    conn = sqlite3.connect(target)
    yield conn
    conn.close()


@pytest.mark.integration
def test_the_file_has_the_agreed_size():
    path = load_learning_path()
    chapters = path["chapters"]
    assert len(chapters) == 57
    assert sum(len(chapter["word_ids"]) for chapter in chapters) == 2154
    assert len(path["words"]) == 321
    last_of_part = {c["course_part"]: c["order_index"] for c in chapters}
    assert last_of_part == {1: 10, 2: 22, 3: 34, 4: 46, 5: 57}


@pytest.mark.integration
def test_bundled_chapters_equal_the_file(bundled):
    for chapter in load_learning_path()["chapters"]:
        row = bundled.execute(
            "SELECT slug, title_nl, order_index, course_part FROM lessons WHERE id = ?",
            (chapter["id"],),
        ).fetchone()
        assert row == tuple(
            chapter[field] for field in ("slug", "title_nl", "order_index", "course_part")
        )
        cards = bundled.execute(
            "SELECT word_id FROM lesson_words WHERE lesson_id = ? ORDER BY order_index",
            (chapter["id"],),
        ).fetchall()
        assert [card[0] for card in cards] == chapter["word_ids"]


@pytest.mark.integration
def test_chapter_titles_in_surayt_are_cards_of_the_chapter(bundled):
    for chapter in load_learning_path()["chapters"]:
        found = bundled.execute(
            """
            SELECT 1 FROM lesson_words lw JOIN words w ON w.id = lw.word_id
            WHERE lw.lesson_id = ? AND w.surayt_lat = ? AND w.surayt_serto = ?
            """,
            (chapter["id"], chapter["title_surayt_lat"], chapter["title_surayt_serto"]),
        ).fetchone()
        assert found, chapter["id"]


@pytest.mark.integration
def test_everything_of_the_previous_version_is_still_there(bundled, previous):
    path = load_learning_path()
    new_ids = {word["id"] for word in path["words"]}
    for word_id, text in path["clearer_translations"].items():
        previous.execute("UPDATE words SET translation_nl = ? WHERE id = ?", (text, word_id))
    old = previous.execute(CARDS_SQL).fetchall()
    now = bundled.execute(CARDS_SQL).fetchall()
    assert [row for row in now if row[0] not in new_ids] == old
    assert not new_ids & {row[0] for row in old}

    lessons = previous.execute("SELECT id, slug, order_index FROM lessons").fetchall()
    for lesson_id, slug, order_index in lessons:
        assert bundled.execute(
            "SELECT slug, order_index, course_part FROM lessons WHERE id = ?", (lesson_id,)
        ).fetchone() == (slug, order_index + 100, 0)


@pytest.mark.integration
def test_every_card_has_serto_and_dutch(bundled):
    assert (
        bundled.execute(
            "SELECT id FROM words WHERE surayt_serto = '' OR surayt_serto_unvocalized = ''"
            " OR translation_nl = '' OR surayt_lat = ''"
        ).fetchall()
        == []
    )
    version = bundled.execute("SELECT value FROM app_meta WHERE key = 'content_version'")
    assert version.fetchone() == ("38",)


@pytest.mark.integration
def test_sentences_stand_where_every_core_word_is_known(bundled):
    expected = find_sentence_chapters(bundled)
    placed = bundled.execute(
        """
        SELECT s.id, l.order_index FROM sentences s JOIN lessons l ON l.id = s.lesson_id
        WHERE l.course_part > 0
        """
    ).fetchall()
    assert dict(placed) == expected
    assert len(placed) >= 158


@pytest.mark.integration
def test_every_chapter_has_its_paradigms_in_order(bundled):
    expected = [
        (chapter["id"], paradigm_id, place)
        for chapter in load_learning_path()["chapters"]
        for place, paradigm_id in enumerate(chapter["paradigm_ids"], start=1)
    ]
    stored = bundled.execute(
        """
        SELECT lp.lesson_id, p.id, lp.order_index
        FROM lesson_paradigms lp
        JOIN lessons l ON l.id = lp.lesson_id
        JOIN paradigms p ON p.id = lp.paradigm_id
        ORDER BY l.order_index, lp.order_index
        """
    ).fetchall()
    assert stored == expected
    assert len(stored) == 237
