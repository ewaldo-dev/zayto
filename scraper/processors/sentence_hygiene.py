"""
Idempotent sentence hygiene classifier, deduplicator, and Unicode cleaner for surayt.db.

Performs deterministic, repeatable passes on `sentences` and `words`:
1. Ensures additive columns `sentence_kind` and `audio_bytes` exist.
2. Strips invisible formatting characters (soft hyphen, zero-width space, BOM)
   from `surayt_lat`, `translation_nl`, and `word_tokens_json` while preserving
   all valid Surayt diacritics.
3. Applies verified Dutch translation typo fixes on `words`.
4. Deduplicates redundant `sentences` sharing the same MP3 filename or within-lesson
   normalized Dutch translation, normalizing URL drift (/en/files/ vs /files/).
5. Populates `audio_bytes` from the local audio cache and classifies every row as
   `conversation`, `narrative`, `fragment`, `title_audio`, `instruction`, or
   `empty_translation`.
"""

from __future__ import annotations

import argparse
import json
import logging
import re
import sqlite3
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any

SCRAPER_DIR = Path(__file__).resolve().parent.parent
if str(SCRAPER_DIR) not in sys.path:
    sys.path.insert(0, str(SCRAPER_DIR))

from data.sentence_hygiene_data import (  # noqa: E402
    INVISIBLE_CHARS,
    META_INSTRUCTION_PATTERNS,
    NARRATIVE_NL_PATTERNS,
    NARRATIVE_SOURCE_SECTIONS,
    SENTENCE_KIND_OVERRIDES,
    SENTENCE_KINDS,
    SHORT_MAX_BYTES,
    SHORT_WORD_COUNT_LIMIT,
    TITLE_BYTES_PER_WORD_THRESHOLD,
    TITLE_MAX_WORDS,
    TITLE_MIN_BYTES,
    WORD_PLURAL_FIXES,
    WORD_TRANSLATION_FIXES,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

DEFAULT_DB_PATH = SCRAPER_DIR.parent / "mobile" / "assets" / "database" / "surayt.db"
DEFAULT_CACHE_DIR = SCRAPER_DIR / "audio_cache"

_META_RE = re.compile("|".join(META_INSTRUCTION_PATTERNS), re.IGNORECASE)
_NARRATIVE_NL_RE = re.compile("|".join(NARRATIVE_NL_PATTERNS), re.IGNORECASE)
_NUMBERED_LIST_RE = re.compile(r"^\d+\.\s")
_LOOSE_MARK_RE = re.compile(r"\s+[\u0300-\u036f]+")


def _strip_gloss_tail(form: str, glosses: list[list[str]]) -> str:
    """Cuts whole gloss words off the end of one plural form, always keeping one word."""
    words = form.split()
    for gloss in glosses:
        size = len(gloss)
        if len(words) > size and [w.lower() for w in words[-size:]] == gloss:
            return " ".join(words[:-size])
    return form


def clean_plural_lat(plural: str, english_glosses: list[str]) -> str:
    """
    Removes loose accent marks and English glosses that the source glued behind a plural.

    Only words that are literally one of this word's own glosses are removed, so a Surayt plural
    of two words or a list of forms stays as it is.
    """
    cleaned = _LOOSE_MARK_RE.sub("", plural)
    glosses = sorted(
        (
            part.lower().split()
            for gloss in english_glosses
            for part in re.split(r"[,;/]", re.sub(r"\([^)]*\)", "", gloss))
            if part.strip()
        ),
        key=len,
        reverse=True,
    )
    forms: list[str] = []
    in_english_tail = False
    for form in (part.strip() for part in cleaned.split(",")):
        # Behind the first glued gloss, a part that is only a gloss belongs to the English too.
        if in_english_tail and form.lower().split() in glosses:
            continue
        stripped = _strip_gloss_tail(form, glosses)
        in_english_tail = in_english_tail or stripped != form
        forms.append(stripped)
    return ", ".join(forms) if in_english_tail else cleaned


def _is_vocab_list_entry(lat: str) -> bool:
    """Returns True for numbered vocab-list items or short slash-separated paradigms."""
    if not lat:
        return False
    if _NUMBERED_LIST_RE.match(lat):
        return True
    return " / " in lat and len(lat.split()) <= 8


def _is_fragment(lat: str, nl: str) -> bool:
    """Returns True for incomplete lowercase continuation fragments (e.g. after a colon)."""
    if not lat or not nl:
        return False
    # Lowercase start in both scripts with multiple comma-separated items signals an enumeration
    # fragment rather than a standalone conversational line.
    if lat[0].islower() and nl[0].islower() and lat.count(",") >= 2:
        return True
    return False


def strip_invisible_chars(value: str | None) -> str:
    """Removes soft hyphens, zero-width spaces, and BOMs without touching diacritics."""
    if not value:
        return ""
    cleaned = value
    for ch in INVISIBLE_CHARS:
        cleaned = cleaned.replace(ch, "")
    return cleaned


def clean_word_tokens_json(raw_json: str | None) -> str:
    """Cleans invisible characters inside a JSON string array, falling back safely."""
    if not raw_json:
        return "[]"
    try:
        parsed: Any = json.loads(raw_json)
    except (TypeError, ValueError):
        return strip_invisible_chars(raw_json)
    if not isinstance(parsed, list):
        return raw_json
    cleaned_list = [
        strip_invisible_chars(item) if isinstance(item, str) else item for item in parsed
    ]
    return json.dumps(cleaned_list, ensure_ascii=False)


def extract_audio_filename(audio_url: str | None) -> str | None:
    """Extracts the canonical basename from a remote audio URL."""
    if not audio_url:
        return None
    without_query = audio_url.strip().split("?", 1)[0].split("#", 1)[0]
    basename = without_query.rsplit("/", 1)[-1].strip()
    if not basename or not basename.lower().endswith(".mp3"):
        return None
    return basename.lower()


def resolve_audio_bytes(audio_url: str | None, cache_dir: Path | None) -> int | None:
    """Returns cached MP3 byte size if present locally, otherwise None."""
    if cache_dir is None:
        return None
    filename = extract_audio_filename(audio_url)
    if not filename:
        return None
    path = cache_dir / filename
    if not path.is_file():
        return None
    return path.stat().st_size


def classify_sentence(
    sentence_id: str,
    surayt_lat: str,
    translation_nl: str,
    audio_bytes: int | None,
    source_section: str | None = None,
    overrides: dict[str, str] | None = None,
) -> str:
    """Deterministically classifies a sentence for dialogue-quiz and story eligibility."""
    effective_overrides = SENTENCE_KIND_OVERRIDES if overrides is None else overrides
    if sentence_id in effective_overrides:
        override = effective_overrides[sentence_id]
        if override not in SENTENCE_KINDS:
            raise ValueError(f"Unknown sentence_kind override '{override}' for '{sentence_id}'")
        return override

    lat = strip_invisible_chars(surayt_lat).strip()
    nl = strip_invisible_chars(translation_nl).strip()
    word_count = len(lat.split()) if lat else 0

    if audio_bytes is not None and audio_bytes > 0 and word_count > 0:
        bytes_per_word = audio_bytes / word_count
        if word_count <= SHORT_WORD_COUNT_LIMIT and audio_bytes > SHORT_MAX_BYTES:
            return "title_audio"
        if word_count <= TITLE_MAX_WORDS and (
            audio_bytes >= TITLE_MIN_BYTES or bytes_per_word > TITLE_BYTES_PER_WORD_THRESHOLD
        ):
            return "title_audio"

    if not nl:
        return "empty_translation"

    if _is_fragment(lat, nl):
        return "fragment"

    if _is_vocab_list_entry(lat):
        return "instruction"

    sec = (source_section or "").strip()
    if sec in NARRATIVE_SOURCE_SECTIONS and not _META_RE.search(nl):
        return "narrative"

    if _META_RE.search(nl) or nl.endswith(":"):
        return "instruction"
    if lat.endswith(":"):
        return "instruction"

    if word_count > 10 and _NARRATIVE_NL_RE.search(nl):
        return "narrative"

    return "conversation"


def _ensure_columns(cur: sqlite3.Cursor) -> None:
    existing = {row[1] for row in cur.execute("PRAGMA table_info(sentences)").fetchall()}
    if "sentence_kind" not in existing:
        cur.execute(
            "ALTER TABLE sentences ADD COLUMN sentence_kind TEXT NOT NULL DEFAULT 'conversation';"
        )
    if "audio_bytes" not in existing:
        cur.execute("ALTER TABLE sentences ADD COLUMN audio_bytes INTEGER;")
    if "source_order" not in existing:
        cur.execute("ALTER TABLE sentences ADD COLUMN source_order INTEGER NOT NULL DEFAULT 0;")


def _populate_source_order(cur: sqlite3.Cursor, dry_run: bool) -> int:
    """Assigns idempotent 1-based `source_order` per `source_section` preserving textbook order."""
    cols = {row[1] for row in cur.execute("PRAGMA table_info(sentences)").fetchall()}
    if "source_order" not in cols:
        return 0
    has_source_section = "source_section" in cols
    if has_source_section:
        rows = cur.execute(
            """
            SELECT id, COALESCE(source_section, '') AS sec, source_order
            FROM sentences
            ORDER BY sec,
                     CASE WHEN source_order > 0 THEN source_order ELSE rowid END,
                     rowid
            """
        ).fetchall()
    else:
        rows = cur.execute(
            """
            SELECT id, '' AS sec, source_order
            FROM sentences
            ORDER BY CASE WHEN source_order > 0 THEN source_order ELSE rowid END,
                     rowid
            """
        ).fetchall()

    counters: dict[str, int] = defaultdict(int)
    updates: list[tuple[int, str]] = []
    for sid, sec, cur_order in rows:
        counters[sec] += 1
        next_order = counters[sec]
        if cur_order != next_order:
            updates.append((next_order, sid))

    if updates and not dry_run:
        cur.executemany("UPDATE sentences SET source_order = ? WHERE id = ?", updates)
    return len(updates)


def _apply_word_fixes(cur: sqlite3.Cursor, dry_run: bool) -> int:
    """Applies verified translation and plural fixes on `words` if the table exists."""
    columns = {row[1] for row in cur.execute("PRAGMA table_info(words)").fetchall()}

    fixed = 0
    for column, fixes in (
        ("translation_nl", WORD_TRANSLATION_FIXES),
        ("plural_lat", WORD_PLURAL_FIXES),
    ):
        if column not in columns:
            continue
        for word_id, clean in fixes.items():
            row = cur.execute(f"SELECT {column} FROM words WHERE id = ?", (word_id,)).fetchone()  # noqa: S608
            if row and row[0] != clean:
                fixed += 1
                if not dry_run:
                    cur.execute(f"UPDATE words SET {column} = ? WHERE id = ?", (clean, word_id))  # noqa: S608

    if {"plural_lat", "translation_en"} <= columns:
        rows = cur.execute(
            "SELECT id, plural_lat, translation_en FROM words WHERE plural_lat IS NOT NULL"
        ).fetchall()
        for word_id, plural, gloss_en in rows:
            # The verified fixes above win over the general rule.
            if word_id in WORD_PLURAL_FIXES:
                continue
            clean = clean_plural_lat(plural, [gloss_en or ""])
            if clean != plural:
                fixed += 1
                if not dry_run:
                    cur.execute("UPDATE words SET plural_lat = ? WHERE id = ?", (clean, word_id))
    return fixed


def _deduplicate_sentences(cur: sqlite3.Cursor, dry_run: bool) -> int:
    """Removes duplicate sentences sharing an MP3 basename or within-lesson Dutch translation."""
    cols = {row[1] for row in cur.execute("PRAGMA table_info(sentences)").fetchall()}
    has_verified = "audio_verified" in cols
    if has_verified:
        rows = cur.execute(
            "SELECT id, lesson_id, surayt_lat, translation_nl, audio_url, audio_verified "
            "FROM sentences ORDER BY id"
        ).fetchall()
    else:
        rows = cur.execute(
            "SELECT id, lesson_id, surayt_lat, translation_nl, audio_url, 0 "
            "FROM sentences ORDER BY id"
        ).fetchall()

    def _row_rank(r: tuple[Any, ...]) -> tuple[int, int, int, str]:
        sid, _lid, _lat, _nl, url, verified = r
        # Prefer verified audio, canonical /files/ path (non-/en/files/), then deterministic id.
        is_canonical_files = 1 if (url and "/files/" in url and "/en/files/" not in url) else 0
        has_url = 1 if url else 0
        return (int(verified or 0), is_canonical_files, has_url, str(sid))

    to_delete: set[str] = set()

    # Pass 1: deduplicate by identical MP3 basename
    by_audio: dict[str, list[tuple[Any, ...]]] = defaultdict(list)
    for r in rows:
        fname = extract_audio_filename(r[4])
        if fname:
            by_audio[fname].append(r)
    for group in by_audio.values():
        if len(group) <= 1:
            continue
        ordered = sorted(group, key=_row_rank, reverse=True)
        for dup in ordered[1:]:
            to_delete.add(dup[0])

    # Pass 2: deduplicate by identical (lesson_id, normalized translation_nl)
    by_lesson_nl: dict[tuple[str, str], list[tuple[Any, ...]]] = defaultdict(list)
    for r in rows:
        if r[0] in to_delete:
            continue
        nl_key = re.sub(r"\s+", " ", strip_invisible_chars(r[3])).strip().lower()
        if nl_key:
            by_lesson_nl[(str(r[1] or ""), nl_key)].append(r)
    for group in by_lesson_nl.values():
        if len(group) <= 1:
            continue
        ordered = sorted(group, key=_row_rank, reverse=True)
        for dup in ordered[1:]:
            to_delete.add(dup[0])

    if to_delete and not dry_run:
        cur.executemany("DELETE FROM sentences WHERE id = ?", [(sid,) for sid in sorted(to_delete)])

    return len(to_delete)


def apply_sentence_hygiene(
    conn: sqlite3.Connection,
    cache_dir: Path | None = DEFAULT_CACHE_DIR,
    overrides: dict[str, str] | None = None,
    dry_run: bool = False,
    bump_version: bool = False,
) -> dict[str, Any]:
    """Runs idempotent hygiene classification, deduplication, and text cleanup on `sentences`."""
    cur = conn.cursor()
    if not dry_run:
        _ensure_columns(cur)
    existing_cols = {row[1] for row in cur.execute("PRAGMA table_info(sentences)").fetchall()}

    word_fixes_applied = _apply_word_fixes(cur, dry_run=dry_run)
    duplicates_removed = _deduplicate_sentences(cur, dry_run=dry_run)

    has_source_section = "source_section" in existing_cols
    has_kind = "sentence_kind" in existing_cols
    has_bytes = "audio_bytes" in existing_cols
    if has_source_section and has_kind and has_bytes:
        rows = cur.execute(
            """
            SELECT id, surayt_lat, translation_nl, word_tokens_json, audio_url,
                   source_section, sentence_kind, audio_bytes
            FROM sentences
            ORDER BY id
            """
        ).fetchall()
    elif has_kind and has_bytes:
        rows = cur.execute(
            """
            SELECT id, surayt_lat, translation_nl, word_tokens_json, audio_url,
                   '', sentence_kind, audio_bytes
            FROM sentences
            ORDER BY id
            """
        ).fetchall()
    else:
        rows = cur.execute(
            """
            SELECT id, surayt_lat, translation_nl, word_tokens_json, audio_url,
                   '', 'conversation', NULL
            FROM sentences
            ORDER BY id
            """
        ).fetchall()

    counts: dict[str, int] = {kind: 0 for kind in SENTENCE_KINDS}
    changed_rows = 0
    text_cleaned_rows = 0
    audio_bytes_populated = 0

    updates: list[tuple[str, str, str, str, int | None, str]] = []
    for row in rows:
        sid, raw_lat, raw_nl, raw_tokens, audio_url, source_section, cur_kind, cur_bytes = row
        clean_lat = strip_invisible_chars(raw_lat)
        clean_nl = strip_invisible_chars(raw_nl)
        clean_tokens = clean_word_tokens_json(raw_tokens)

        resolved_bytes = resolve_audio_bytes(audio_url, cache_dir)
        next_bytes = resolved_bytes if resolved_bytes is not None else cur_bytes
        if resolved_bytes is not None:
            audio_bytes_populated += 1

        next_kind = classify_sentence(
            sentence_id=sid,
            surayt_lat=clean_lat,
            translation_nl=clean_nl,
            audio_bytes=next_bytes,
            source_section=source_section,
            overrides=overrides,
        )
        counts[next_kind] = counts.get(next_kind, 0) + 1

        text_changed = (
            clean_lat != (raw_lat or "")
            or clean_nl != (raw_nl or "")
            or clean_tokens != (raw_tokens or "")
        )
        meta_changed = next_kind != cur_kind or next_bytes != cur_bytes
        if text_changed:
            text_cleaned_rows += 1
        if text_changed or meta_changed:
            changed_rows += 1
            if not dry_run:
                updates.append((clean_lat, clean_nl, clean_tokens, next_kind, next_bytes, sid))

    if not dry_run and updates:
        cur.executemany(
            """
            UPDATE sentences
            SET surayt_lat = ?,
                translation_nl = ?,
                word_tokens_json = ?,
                sentence_kind = ?,
                audio_bytes = ?
            WHERE id = ?
            """,
            updates,
        )

    source_order_updated = _populate_source_order(cur, dry_run=dry_run)

    any_mutation = (
        changed_rows > 0
        or duplicates_removed > 0
        or word_fixes_applied > 0
        or source_order_updated > 0
    )
    new_version: int | None = None
    if not dry_run and bump_version and any_mutation:
        row = cur.execute("SELECT value FROM app_meta WHERE key = 'content_version'").fetchone()
        current_version = int(row[0]) if row and str(row[0]).isdigit() else 0
        new_version = current_version + 1
        cur.execute(
            """
            INSERT INTO app_meta (key, value) VALUES ('content_version', ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value
            """,
            (str(new_version),),
        )

    if not dry_run:
        conn.commit()

    return {
        "total": len(rows),
        "changed": changed_rows,
        "text_cleaned": text_cleaned_rows,
        "audio_bytes_populated": audio_bytes_populated,
        "duplicates_removed": duplicates_removed,
        "word_fixes_applied": word_fixes_applied,
        "source_order_updated": source_order_updated,
        "counts": counts,
        "new_content_version": new_version,
        "dry_run": dry_run,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Classify, deduplicate, and clean surayt.db.")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB_PATH)
    parser.add_argument("--cache-dir", type=Path, default=DEFAULT_CACHE_DIR)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--bump-version", action="store_true")
    args = parser.parse_args()

    cache_dir = args.cache_dir if args.cache_dir.is_dir() else None
    conn = sqlite3.connect(str(args.db))
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        report = apply_sentence_hygiene(
            conn,
            cache_dir=cache_dir,
            dry_run=args.dry_run,
            bump_version=args.bump_version,
        )
    finally:
        conn.close()

    logger.info("Sentence hygiene report: %s", json.dumps(report, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
