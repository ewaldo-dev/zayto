"""
Read-only checks for Dutch translation typos and indistinguishable translations in surayt.db.

Called by content_validator.validate_database_content.
"""

from __future__ import annotations

import re
import sqlite3
from itertools import combinations

from data.translation_check_data import (
    ALLOWED_NEAR_DUPLICATE_WORDS,
    FORBIDDEN_TYPO_WORDS,
    KNOWN_SAME_MEANING_IN_LESSON,
)

# Shorter words give too many correct pairs ("dieren" / "nieren") to review.
MIN_NEAR_DUPLICATE_LENGTH = 8

_TYPO_RE = re.compile(r"\b(?:" + "|".join(FORBIDDEN_TYPO_WORDS) + r")\b", re.IGNORECASE)
_WORD_RE = re.compile(rf"[^\W\d_]{{{MIN_NEAR_DUPLICATE_LENGTH},}}")
_PARENS_RE = re.compile(r"\(([^)]*)\)")
_SENSE_SPLIT_RE = re.compile(r"[,;/](?![^()]*\))")


def find_typo_words(location: str, text: str) -> list[str]:
    """Returns one issue per known misspelled whole word in text."""
    return [f"typo_word({m.group(0)!r}): {location}" for m in _TYPO_RE.finditer(text)]


def _normalize(text: str) -> str:
    return " ".join(re.sub(r"[^\w\s]", " ", text.lower()).split())


def _senses(translation: str) -> frozenset[tuple[str, str]]:
    senses = set()
    for part in _SENSE_SPLIT_RE.split(translation):
        core = _normalize(_PARENS_RE.sub(" ", part))
        if core:
            senses.add((core, _normalize(" ".join(_PARENS_RE.findall(part)))))
    return frozenset(senses)


def _is_one_edit_apart(a: str, b: str) -> bool:
    if len(a) == len(b):
        return sum(x != y for x, y in zip(a, b, strict=True)) == 1
    short, long = sorted((a, b), key=len)
    return len(long) - len(short) == 1 and any(
        long[:i] + long[i + 1 :] == short for i in range(len(long))
    )


def _near_duplicate_issues(conn: sqlite3.Connection) -> list[str]:
    words: set[str] = set()
    for query in ("SELECT translation_nl FROM words", "SELECT translation_nl FROM sentences"):
        for (text,) in conn.execute(query):
            words.update(_WORD_RE.findall((text or "").lower()))
    return [
        f"near_duplicate_nl: {a!r} / {b!r}"
        for a, b in combinations(sorted(words), 2)
        if (a, b) not in ALLOWED_NEAR_DUPLICATE_WORDS and _is_one_edit_apart(a, b)
    ]


def _same_meaning_issues(conn: sqlite3.Connection) -> list[str]:
    lessons: dict[str, list[tuple[str, frozenset[tuple[str, str]]]]] = {}
    for lesson_id, word_id, translation in conn.execute(
        "SELECT lw.lesson_id, w.id, w.translation_nl FROM lesson_words lw "
        "JOIN words w ON w.id = lw.word_id ORDER BY lw.lesson_id, w.id"
    ):
        lessons.setdefault(lesson_id, []).append((word_id, _senses(translation or "")))
    return [
        f"same_meaning_in_lesson: {lesson_id} -> {a} / {b}"
        for lesson_id, entries in lessons.items()
        for (a, senses_a), (b, senses_b) in combinations(entries, 2)
        if senses_a
        and senses_a == senses_b
        and tuple(sorted((a, b))) not in KNOWN_SAME_MEANING_IN_LESSON
    ]


def find_translation_duplicates(conn: sqlite3.Connection) -> list[str]:
    """Returns unreviewed near-duplicate Dutch words and same-meaning pairs within a lesson."""
    tables = {row[0] for row in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
    issues: list[str] = []
    if {"words", "sentences"} <= tables:
        issues.extend(_near_duplicate_issues(conn))
    if {"words", "lesson_words"} <= tables:
        issues.extend(_same_meaning_issues(conn))
    return issues
