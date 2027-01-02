"""
Gives every sentence its place on the learning path: the first chapter in which the learner
knows a card for all of its core words. Sentences with a core word without a card get no place,
so they never appear in a lesson.
"""

from __future__ import annotations

import sqlite3

_CARD_CHAPTER_SQL = """
    SELECT lw.word_id, MIN(l.order_index)
    FROM lesson_words lw JOIN lessons l ON l.id = lw.lesson_id
    WHERE l.course_part > 0
    GROUP BY lw.word_id
"""


def find_sentence_chapters(conn: sqlite3.Connection) -> dict[str, int]:
    """Chapter number per sentence. Needs the active chapters and an up-to-date sentence_words."""
    chapter_by_card = dict(conn.execute(_CARD_CHAPTER_SQL).fetchall())
    # A word can have more cards, such as two spellings. The first one learned is enough.
    first_chapter: dict[tuple[str, str], int | None] = {}
    for sentence_id, token, word_id in conn.execute(
        "SELECT sentence_id, token_norm, word_id FROM sentence_words WHERE is_core = 1"
    ):
        key = (sentence_id, token)
        known = [c for c in (first_chapter.get(key), chapter_by_card.get(word_id)) if c]
        first_chapter[key] = min(known, default=None)

    chapters: dict[str, int] = {}
    unknown: set[str] = set()
    for (sentence_id, _token), chapter in first_chapter.items():
        if chapter is None:
            unknown.add(sentence_id)
        else:
            chapters[sentence_id] = max(chapter, chapters.get(sentence_id, 0))
    return {sid: chapter for sid, chapter in chapters.items() if sid not in unknown}


def place_sentences(conn: sqlite3.Connection) -> int:
    """Link sentences to chapters. Safe to run again; the caller commits."""
    lesson_by_order = dict(
        conn.execute("SELECT order_index, id FROM lessons WHERE course_part > 0").fetchall()
    )
    conn.execute(
        """
        UPDATE sentences SET lesson_id = NULL
        WHERE lesson_id IN (SELECT id FROM lessons WHERE course_part > 0)
        """
    )
    chapters = find_sentence_chapters(conn)
    conn.executemany(
        "UPDATE sentences SET lesson_id = ? WHERE id = ?",
        [(lesson_by_order[chapter], sentence_id) for sentence_id, chapter in chapters.items()],
    )
    return len(chapters)
