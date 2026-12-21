"""
Idempotent sentence hygiene classifier and Unicode cleaner for surayt.db.

Performs three deterministic, repeatable passes on the `sentences` table:
1. Ensures additive columns `sentence_kind` and `audio_bytes` exist.
2. Strips invisible formatting characters (soft hyphen, zero-width space, BOM)
   from `surayt_lat`, `translation_nl`, and `word_tokens_json` while keeping all
   valid Surayt diacritics intact.
3. Populates `audio_bytes` from the local audio cache and classifies every row as
   `dialogue`, `title_audio`, `instruction`, or `empty_translation`.
"""

from __future__ import annotations

import argparse
import json
import logging
import re
import sqlite3
import sys
from pathlib import Path
from typing import Any

SCRAPER_DIR = Path(__file__).resolve().parent.parent
if str(SCRAPER_DIR) not in sys.path:
    sys.path.insert(0, str(SCRAPER_DIR))

from data.sentence_hygiene_data import (  # noqa: E402
    INVISIBLE_CHARS,
    META_INSTRUCTION_PATTERNS,
    SENTENCE_KIND_OVERRIDES,
    SENTENCE_KINDS,
    SHORT_MAX_BYTES,
    SHORT_WORD_COUNT_LIMIT,
    TITLE_BYTES_PER_WORD_THRESHOLD,
    TITLE_MAX_WORDS,
    TITLE_MIN_BYTES,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

DEFAULT_DB_PATH = SCRAPER_DIR.parent / "mobile" / "assets" / "database" / "surayt.db"
DEFAULT_CACHE_DIR = SCRAPER_DIR / "audio_cache"

_META_RE = re.compile("|".join(META_INSTRUCTION_PATTERNS), re.IGNORECASE)
_NUMBERED_LIST_RE = re.compile(r"^\d+\.\s")


def _is_vocab_list_entry(lat: str) -> bool:
    """Returns True for numbered vocab-list items or short slash-separated paradigms."""
    if not lat:
        return False
    if _NUMBERED_LIST_RE.match(lat):
        return True
    return " / " in lat and len(lat.split()) <= 8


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
    return basename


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
    overrides: dict[str, str] | None = None,
) -> str:
    """Deterministically classifies a sentence for dialogue-quiz eligibility."""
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

    if nl and (_META_RE.search(nl) or nl.endswith(":")):
        return "instruction"
    if lat.endswith(":") or _is_vocab_list_entry(lat):
        return "instruction"

    if not nl:
        return "empty_translation"

    return "dialogue"


def _ensure_columns(cur: sqlite3.Cursor) -> None:
    existing = {row[1] for row in cur.execute("PRAGMA table_info(sentences)").fetchall()}
    if "sentence_kind" not in existing:
        cur.execute(
            "ALTER TABLE sentences ADD COLUMN sentence_kind TEXT NOT NULL DEFAULT 'dialogue';"
        )
    if "audio_bytes" not in existing:
        cur.execute("ALTER TABLE sentences ADD COLUMN audio_bytes INTEGER;")


def apply_sentence_hygiene(
    conn: sqlite3.Connection,
    cache_dir: Path | None = DEFAULT_CACHE_DIR,
    overrides: dict[str, str] | None = None,
    dry_run: bool = False,
    bump_version: bool = False,
) -> dict[str, Any]:
    """Runs idempotent hygiene classification and text cleanup on `sentences`."""
    cur = conn.cursor()
    if not dry_run:
        _ensure_columns(cur)
        existing_cols = {row[1] for row in cur.execute("PRAGMA table_info(sentences)").fetchall()}
    else:
        existing_cols = {row[1] for row in cur.execute("PRAGMA table_info(sentences)").fetchall()}

    if "sentence_kind" in existing_cols and "audio_bytes" in existing_cols:
        rows = cur.execute(
            """
            SELECT id, surayt_lat, translation_nl, word_tokens_json, audio_url,
                   sentence_kind, audio_bytes
            FROM sentences
            ORDER BY id
            """
        ).fetchall()
    else:
        rows = cur.execute(
            """
            SELECT id, surayt_lat, translation_nl, word_tokens_json, audio_url,
                   'dialogue', NULL
            FROM sentences
            ORDER BY id
            """
        ).fetchall()

    counts: dict[str, int] = {kind: 0 for kind in SENTENCE_KINDS}
    changed_rows = 0
    text_cleaned_rows = 0
    audio_bytes_populated = 0

    for row in rows:
        sid, raw_lat, raw_nl, raw_tokens, audio_url, cur_kind, cur_bytes = row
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
                cur.execute(
                    """
                    UPDATE sentences
                    SET surayt_lat = ?,
                        translation_nl = ?,
                        word_tokens_json = ?,
                        sentence_kind = ?,
                        audio_bytes = ?
                    WHERE id = ?
                    """,
                    (clean_lat, clean_nl, clean_tokens, next_kind, next_bytes, sid),
                )

    new_version: int | None = None
    if not dry_run and bump_version and changed_rows > 0:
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
        "counts": counts,
        "new_content_version": new_version,
        "dry_run": dry_run,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Classify and clean sentences in surayt.db.")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB_PATH)
    parser.add_argument("--cache-dir", type=Path, default=DEFAULT_CACHE_DIR)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--bump-version", action="store_true")
    args = parser.parse_args()

    cache_dir = args.cache_dir if args.cache_dir.is_dir() else None
    conn = sqlite3.connect(str(args.db))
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
