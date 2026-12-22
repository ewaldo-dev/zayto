"""
Idempotent builder for the precomputed `sentence_words` mapping table in surayt.db.

Links each sentence token to eligible vocabulary `word_id`s while:
- Stripping parenthetical grammar annotations like `(m.ev.)` before tokenization.
- Stripping leading Surayt articles (`u`, `i`, `an`, assimilated `a*`) from vocabulary
  cards before testing single-headword eligibility, so `u bayto` maps to `bayto`
  without allowing multi-word phrases like `hula alle` to leak sub-tokens.
- Excluding `priority_tier = 3` alphabet phonetic example words (e.g., `plan` in
  `lesson_01_olafbeth-1`).
- Marking closed-class particles/pronouns/proper nouns as `is_core = 0`.
- Emitting sentinel rows `(sentence_id, token_norm, NULL, 1)` for core tokens that
  have no vocabulary card in `words` so runtime selection never treats unlinked
  core words as known.
"""

from __future__ import annotations

import argparse
import json
import logging
import re
import sqlite3
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path
from typing import Any

SCRAPER_DIR = Path(__file__).resolve().parent.parent
if str(SCRAPER_DIR) not in sys.path:
    sys.path.insert(0, str(SCRAPER_DIR))

from data.sentence_hygiene_data import INVISIBLE_CHARS  # noqa: E402
from data.sentence_words_data import (  # noqa: E402
    GRAMMAR_TAG_NOISE_TOKENS,
    LEADING_ARTICLE_TOKENS,
    NON_CORE_TOKENS,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

DEFAULT_DB_PATH = SCRAPER_DIR.parent / "mobile" / "assets" / "database" / "surayt.db"

_PARENS_RE = re.compile(r"\([^)]*\)")
_SPLIT_RE = re.compile(r"[\s,.?!:;()/\-\u201c\u201d\u201e\"']+")


def normalize_token(raw: str) -> str:
    """Strips invisible characters, NFD diacritics, and non-alphanumerics."""
    cleaned = raw
    for ch in INVISIBLE_CHARS:
        cleaned = cleaned.replace(ch, "")
    decomposed = unicodedata.normalize("NFD", cleaned)
    stripped = "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^a-z0-9]", "", stripped.lower())


def extract_headword_keys(surayt_lat: str, surayt_lat_search: str | None = None) -> list[str]:
    """
    Extracts normalized headword keys from a vocabulary card.

    Strips parenthetical grammar tags (e.g. `karyo(m.ev.)` -> `karyo`), splits
    comma-separated synonyms, and strips a single leading Surayt article
    (`u bayto` -> `bayto`, `i madrašto` -> `madrasto`) before enforcing that each
    variant is a single lexical headword. Multi-word phrases (`hula alle`) return [].
    """
    candidates: list[str] = []
    seen: set[str] = set()

    def _collect_from(text: str | None) -> None:
        if not text:
            return
        without_parens = _PARENS_RE.sub(" ", text)
        for clause in re.split(r"[,/]", without_parens):
            raw_parts = [normalize_token(p) for p in _SPLIT_RE.split(clause) if p.strip()]
            raw_parts = [p for p in raw_parts if p and p not in GRAMMAR_TAG_NOISE_TOKENS]
            if not raw_parts:
                continue
            # Strip one leading Surayt article (e.g. "u bayto", "i madrasto", "an nacime").
            if len(raw_parts) == 2 and raw_parts[0] in LEADING_ARTICLE_TOKENS:
                raw_parts = [raw_parts[1]]
            if len(raw_parts) != 1:
                continue
            key = raw_parts[0]
            if len(key) >= 2 and key not in GRAMMAR_TAG_NOISE_TOKENS and key not in seen:
                seen.add(key)
                candidates.append(key)

    _collect_from(surayt_lat)
    # Also index ASCII/search spelling variants when surayt_lat_search clauses are single-headword.
    if surayt_lat_search:
        # surayt_lat_search may contain space-separated phonetic aliases for a single word
        # (e.g. "safec shafec" for "šafëc"), or multi-word phrases like "taxtor / osyo d bayto".
        # Apply the same single-headword clause guard so multi-word phrases never leak sub-tokens.
        if candidates:
            without_parens = _PARENS_RE.sub(" ", surayt_lat_search)
            for clause in re.split(r"[,/]", without_parens):
                raw_parts = [normalize_token(p) for p in _SPLIT_RE.split(clause) if p.strip()]
                raw_parts = [
                    p
                    for p in raw_parts
                    if p and p not in GRAMMAR_TAG_NOISE_TOKENS and p not in LEADING_ARTICLE_TOKENS
                ]
                if not raw_parts:
                    continue
                if len(raw_parts) > 2:
                    continue
                # Only treat multi-token clauses as phonetic aliases when they share the headword
                # skeleton (or when surayt_lat itself is a single word without multi-word clauses).
                if len(raw_parts) == 2 and re.search(
                    r"\s", _PARENS_RE.sub(" ", surayt_lat or "").strip()
                ):
                    lat_clauses = [
                        c.strip()
                        for c in re.split(r"[,/]", _PARENS_RE.sub(" ", surayt_lat or ""))
                        if c.strip()
                    ]
                    if any(len(_SPLIT_RE.split(c)) > 2 for c in lat_clauses):
                        continue
                for key in raw_parts:
                    if len(key) >= 2 and key not in seen:
                        seen.add(key)
                        candidates.append(key)
        else:
            _collect_from(surayt_lat_search)

    return candidates


def extract_sentence_tokens(surayt_lat: str, word_tokens_json: str | None) -> list[str]:
    """Extracts ordered unique normalized tokens (length >= 2) for a sentence."""
    raw_items: list[str] = []
    if word_tokens_json:
        try:
            parsed = json.loads(word_tokens_json)
            if isinstance(parsed, list) and parsed:
                raw_items = [str(item) for item in parsed]
        except (TypeError, ValueError):
            raw_items = []
    if not raw_items:
        raw_items = _SPLIT_RE.split(surayt_lat or "")

    unique: list[str] = []
    seen: set[str] = set()
    for item in raw_items:
        tok = normalize_token(item)
        if len(tok) >= 2 and tok not in seen:
            seen.add(tok)
            unique.append(tok)
    return unique


def ensure_sentence_words_table(cur: sqlite3.Cursor) -> None:
    """Creates the `sentence_words` table and indexes idempotently without implicit commits."""
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS sentence_words (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          sentence_id TEXT NOT NULL REFERENCES sentences(id) ON DELETE CASCADE,
          token_norm TEXT NOT NULL,
          word_id TEXT REFERENCES words(id) ON DELETE CASCADE,
          is_core INTEGER NOT NULL DEFAULT 1
        )
        """
    )
    cur.execute(
        """
        CREATE INDEX IF NOT EXISTS idx_sentence_words_sentence
          ON sentence_words(sentence_id)
        """
    )
    cur.execute(
        """
        CREATE INDEX IF NOT EXISTS idx_sentence_words_word
          ON sentence_words(word_id)
        """
    )


def build_sentence_words(
    conn: sqlite3.Connection,
    dry_run: bool = False,
    bump_version: bool = False,
    commit: bool = True,
) -> dict[str, Any]:
    """Rebuilds `sentence_words` deterministically from `words` and `sentences`."""
    cur = conn.cursor()
    if not dry_run:
        ensure_sentence_words_table(cur)

    # Index eligible vocabulary cards (excluding priority_tier = 3 alphabet examples).
    words_by_key: dict[str, list[str]] = defaultdict(list)
    word_rows = cur.execute(
        """
        SELECT id, surayt_lat, surayt_lat_search, priority_tier
        FROM words
        WHERE COALESCE(priority_tier, 2) != 3
        ORDER BY id
        """
    ).fetchall()

    for wid, surayt_lat, surayt_lat_search, _tier in word_rows:
        for key in extract_headword_keys(surayt_lat, surayt_lat_search):
            words_by_key[key].append(wid)

    sentence_rows = cur.execute(
        """
        SELECT id, surayt_lat, word_tokens_json
        FROM sentences
        ORDER BY id
        """
    ).fetchall()

    insert_rows: list[tuple[str, str, str | None, int]] = []
    linked_core_tokens = 0
    unlinked_core_tokens = 0
    non_core_tokens = 0

    for sid, surayt_lat, word_tokens_json in sentence_rows:
        tokens = extract_sentence_tokens(surayt_lat, word_tokens_json)
        for tok in tokens:
            is_core = 0 if (tok in NON_CORE_TOKENS or tok.isdigit()) else 1
            matched_word_ids = words_by_key.get(tok, [])
            if is_core == 0:
                non_core_tokens += 1
                if matched_word_ids:
                    for wid in matched_word_ids:
                        insert_rows.append((sid, tok, wid, 0))
                else:
                    insert_rows.append((sid, tok, None, 0))
                continue

            if matched_word_ids:
                linked_core_tokens += 1
                for wid in matched_word_ids:
                    insert_rows.append((sid, tok, wid, 1))
            else:
                unlinked_core_tokens += 1
                insert_rows.append((sid, tok, None, 1))

    new_version: int | None = None
    changed = False
    if not dry_run:
        prev_rows = [
            (str(r[0]), str(r[1]), None if r[2] is None else str(r[2]), int(r[3]))
            for r in cur.execute(
                """
                SELECT sentence_id, token_norm, word_id, is_core
                FROM sentence_words
                ORDER BY sentence_id, token_norm, COALESCE(word_id, ''), is_core
                """
            ).fetchall()
        ]
        next_rows = sorted(
            insert_rows,
            key=lambda r: (r[0], r[1], r[2] or "", r[3]),
        )
        changed = prev_rows != next_rows
        if changed:
            cur.execute("DELETE FROM sentence_words")
            cur.executemany(
                """
                INSERT INTO sentence_words (sentence_id, token_norm, word_id, is_core)
                VALUES (?, ?, ?, ?)
                """,
                insert_rows,
            )
        if bump_version and changed:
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
        if commit:
            conn.commit()

    return {
        "sentences_processed": len(sentence_rows),
        "indexed_word_keys": len(words_by_key),
        "rows_written": len(insert_rows),
        "changed": 1 if changed else 0,
        "linked_core_tokens": linked_core_tokens,
        "unlinked_core_tokens": unlinked_core_tokens,
        "non_core_tokens": non_core_tokens,
        "new_content_version": new_version,
        "dry_run": dry_run,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Build precomputed sentence_words in surayt.db.")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB_PATH)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--bump-version", action="store_true")
    args = parser.parse_args()

    conn = sqlite3.connect(str(args.db))
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        report = build_sentence_words(conn, dry_run=args.dry_run, bump_version=args.bump_version)
    finally:
        conn.close()

    logger.info("sentence_words report: %s", json.dumps(report, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
