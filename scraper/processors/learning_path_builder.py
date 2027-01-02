"""
Writes the reviewed learning path (data/learning_path.json) to surayt.db.

The path has 57 chapters with an ordered list of cards. Most cards already exist in the
dictionary and keep their texts; the others come from the same file. The chapters of the
previous path stay in the database, parked behind the new ones (ADR-029).

Usage: python processors/learning_path_builder.py [--dry-run] [--bump-version 38]
"""

from __future__ import annotations

import argparse
import json
import logging
import sqlite3
import sys
from collections.abc import Collection
from pathlib import Path
from typing import Any

SCRAPER_DIR = Path(__file__).resolve().parent.parent
if str(SCRAPER_DIR) not in sys.path:
    sys.path.insert(0, str(SCRAPER_DIR))

from processors.paradigm_builder import (  # noqa: E402
    DEFAULT_DB_PATH,
    PARADIGM_DDL,
    script_errors,
    text_errors,
    write_paradigm_links,
)
from processors.sentence_placement import place_sentences  # noqa: E402
from processors.sentence_words_builder import build_sentence_words  # noqa: E402
from processors.unicode_normalizer import SuraytUnicodeNormalizer  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

LEARNING_PATH_PATH = SCRAPER_DIR / "data" / "learning_path.json"

# Keep in step with `previousPath.lessonOrderOffset` in the app.
PARKED_ORDER_OFFSET = 100
# Marks content that comes from this file and not from a section of the course.
PATH_SECTION = "leerpad"
CHAPTER_TEXTS = (
    "id",
    "slug",
    "title_nl",
    "title_surayt_lat",
    "title_surayt_serto",
    "location_theme",
    "description_nl",
)
PARTS_OF_SPEECH = frozenset({"adjective", "noun", "numeral", "preposition", "pronoun", "verb"})
GENDERS = frozenset({None, "m", "f", "pl"})


def _duplicates(values: Collection[Any]) -> list[Any]:
    seen: set[Any] = set()
    return [value for value in values if value in seen or seen.add(value)]


def _word_errors(word: dict[str, Any]) -> list[str]:
    errors = script_errors(word)
    for field in ("surayt_lat", "surayt_serto", "translation_nl"):
        errors += text_errors(field, word.get(field))
    if word.get("part_of_speech") not in PARTS_OF_SPEECH:
        errors.append(f"unknown part_of_speech {word.get('part_of_speech')}")
    if word.get("gender") not in GENDERS:
        errors.append(f"unknown gender {word.get('gender')}")
    if word.get("priority_tier") not in (1, 2, 3):
        errors.append(f"unknown priority_tier {word.get('priority_tier')}")
    audio_url = word.get("audio_url")
    if audio_url is not None and not str(audio_url).startswith("https://"):
        errors.append("audio_url must be null or an https address")
    return errors


def validate_learning_path(
    path: dict[str, Any], existing_word_ids: Collection[str], other_slugs: Collection[str] = ()
) -> None:
    """Raise one ValueError with every problem. `existing_word_ids` excludes cards of this file."""
    chapters, words = path["chapters"], path["words"]
    errors: list[str] = []
    for index, chapter in enumerate(chapters, start=1):
        label = chapter.get("id") or f"chapter {index}"
        for field in CHAPTER_TEXTS:
            errors += [f"{label}: {error}" for error in text_errors(field, chapter.get(field))]
        if chapter.get("order_index") != index:
            errors.append(f"{label}: order_index must be {index}")
        if not chapter.get("word_ids"):
            errors.append(f"{label}: has no cards")
        for paradigm_id in _duplicates(chapter.get("paradigm_ids", [])):
            errors.append(f"{label}: paradigm {paradigm_id} is listed twice")
        if chapter.get("slug") in other_slugs:
            errors.append(f"{label}: slug {chapter['slug']} is taken")

    parts = [chapter.get("course_part") or 0 for chapter in chapters]
    if parts != sorted(parts) or set(parts) != set(range(1, max(parts, default=0) + 1)):
        errors.append("course parts must count up from 1")

    new_ids = [word.get("id") for word in words]
    for word in words:
        errors += [f"{word.get('id')}: {error}" for error in _word_errors(word)]
        if word.get("id") in existing_word_ids:
            errors.append(f"{word['id']}: the id is taken")

    for word_id, text in path.get("clearer_translations", {}).items():
        errors += [f"{word_id}: {error}" for error in text_errors("translation_nl", text)]
        if word_id not in existing_word_ids:
            errors.append(f"{word_id}: no existing card to make clearer")

    placed = [word_id for chapter in chapters for word_id in chapter.get("word_ids", [])]
    known = {*existing_word_ids, *new_ids}
    errors += [f"{word_id}: unknown card" for word_id in placed if word_id not in known]
    errors += [f"{word_id}: has two places" for word_id in _duplicates(placed)]
    errors += [f"{word_id}: has no chapter" for word_id in new_ids if word_id not in set(placed)]
    for name, values in (
        ("chapter id", [chapter.get("id") for chapter in chapters]),
        ("slug", [chapter.get("slug") for chapter in chapters]),
        ("card id", new_ids),
    ):
        errors += [f"duplicate {name} {value}" for value in _duplicates(values)]
    if errors:
        raise ValueError("Invalid learning path:\n" + "\n".join(errors))


def load_learning_path(path: Path = LEARNING_PATH_PATH) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def _search_key(surayt_lat: str) -> str:
    # Imported here because db_builder imports this module.
    from processors.db_builder import SuraytDatabaseBuilder

    return SuraytDatabaseBuilder.strip_latin_diacritics_for_search(surayt_lat)


def _upsert(conn: sqlite3.Connection, table: str, rows: list[dict[str, Any]]) -> None:
    if not rows:
        return
    columns = list(rows[0])
    updates = ", ".join(f"{column} = excluded.{column}" for column in columns if column != "id")
    fields = ", ".join(columns)
    values = ", ".join(f":{column}" for column in columns)
    sql = f"INSERT INTO {table} ({fields}) VALUES ({values})"  # noqa: S608
    conn.executemany(f"{sql} ON CONFLICT(id) DO UPDATE SET {updates}", rows)


def _word_row(word: dict[str, Any], lesson_id: str) -> dict[str, Any]:
    vocalized, unvocalized = SuraytUnicodeNormalizer.normalize_serto(word["surayt_serto"])
    return {
        "id": word["id"],
        "lesson_id": lesson_id,
        "source_section": PATH_SECTION,
        "surayt_lat": word["surayt_lat"],
        "surayt_lat_search": _search_key(word["surayt_lat"]),
        "surayt_serto": vocalized,
        "surayt_serto_unvocalized": unvocalized,
        "part_of_speech": word["part_of_speech"],
        "gender": word["gender"],
        "translation_nl": word["translation_nl"],
        "translation_en": "",
        "translation_de": "",
        "audio_url": word["audio_url"],
        "audio_verified": 1 if word["audio_url"] else 0,
        "category": "alledaags",
        "priority_tier": word["priority_tier"],
    }


def write_learning_path(
    conn: sqlite3.Connection, path: dict[str, Any], dry_run: bool = False
) -> dict[str, int]:
    """Write the chapters and new cards. Safe to run again; the caller commits."""
    chapters, words = path["chapters"], path["words"]
    chapter_ids = {chapter["id"] for chapter in chapters}
    own_word_ids = {
        row[0]
        for row in conn.execute("SELECT id FROM words WHERE source_section = ?", (PATH_SECTION,))
    }
    word_ids = {row[0] for row in conn.execute("SELECT id FROM words")} - own_word_ids
    lessons = conn.execute("SELECT id, slug FROM lessons").fetchall()
    validate_learning_path(
        path, word_ids, {slug for lesson_id, slug in lessons if lesson_id not in chapter_ids}
    )
    stats = {
        "chapters": len(chapters),
        "cards": sum(len(chapter["word_ids"]) for chapter in chapters),
        "new_cards": len(words),
    }
    if dry_run:
        return stats

    if not conn.in_transaction:
        conn.execute("BEGIN")
    placeholders = ", ".join("?" for _ in chapter_ids)
    conn.execute(
        f"""
        UPDATE lessons SET order_index = order_index + ?, course_part = 0
        WHERE order_index < ? AND id NOT IN ({placeholders})
        """,  # noqa: S608
        (PARKED_ORDER_OFFSET, PARKED_ORDER_OFFSET, *chapter_ids),
    )
    _upsert(
        conn,
        "lessons",
        [
            {
                **{field: chapter[field] for field in CHAPTER_TEXTS},
                "order_index": chapter["order_index"],
                "course_part": chapter["course_part"],
                "source_section": PATH_SECTION,
            }
            for chapter in chapters
        ],
    )
    lesson_by_word = {
        word_id: chapter["id"] for chapter in chapters for word_id in chapter["word_ids"]
    }
    _upsert(conn, "words", [_word_row(word, lesson_by_word[word["id"]]) for word in words])
    # Two forms with one Dutch text, such as both words for "four", leave a learner guessing.
    conn.executemany(
        "UPDATE words SET translation_nl = ? WHERE id = ?",
        [(text, word_id) for word_id, text in path.get("clearer_translations", {}).items()],
    )
    conn.executemany(
        "DELETE FROM lesson_words WHERE lesson_id = ?",
        [(chapter_id,) for chapter_id in chapter_ids],
    )
    conn.executemany(
        """
        INSERT INTO lesson_words (lesson_id, word_id, source_section, order_index)
        VALUES (?, ?, ?, ?)
        """,
        [
            (chapter["id"], word_id, PATH_SECTION, place)
            for chapter in chapters
            for place, word_id in enumerate(chapter["word_ids"], start=1)
        ],
    )
    return stats


def apply_learning_path(
    conn: sqlite3.Connection, path: dict[str, Any], dry_run: bool = False
) -> dict[str, int]:
    """Chapters and cards first: they decide which sentences a learner can follow, and when."""
    stats = write_learning_path(conn, path, dry_run=dry_run)
    if dry_run:
        return stats
    build_sentence_words(conn, commit=False)
    return {**stats, "sentences": place_sentences(conn)}


def write_chapter_paradigms(conn: sqlite3.Connection, path: dict[str, Any]) -> int:
    """Needs the chapters and the paradigms, so it runs after both."""
    links = [
        (chapter["id"], paradigm_id, place)
        for chapter in path["chapters"]
        for place, paradigm_id in enumerate(chapter.get("paradigm_ids", []), start=1)
    ]
    write_paradigm_links(conn, links)
    return len(links)


def main() -> int:
    parser = argparse.ArgumentParser(description="Write data/learning_path.json to surayt.db.")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB_PATH)
    parser.add_argument("--source", type=Path, default=LEARNING_PATH_PATH)
    parser.add_argument("--bump-version", type=int, default=None)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    conn = sqlite3.connect(args.db)
    try:
        conn.execute("PRAGMA foreign_keys = ON")
        path = load_learning_path(args.source)
        stats = apply_learning_path(conn, path, dry_run=args.dry_run)
        if not args.dry_run:
            for statement in PARADIGM_DDL:
                conn.execute(statement)
            stats["paradigms"] = write_chapter_paradigms(conn, path)
            if args.bump_version is not None:
                conn.execute(
                    "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('content_version', ?)",
                    (str(args.bump_version),),
                )
            conn.commit()
        logger.info("Learning path %s: %s", "checked" if args.dry_run else "written", stats)
    finally:
        conn.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
