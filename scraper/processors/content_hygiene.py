"""
Idempotent content hygiene processor for sentences and reference (naslag) tables in surayt.db.

Applies declarative fixes from data/content_hygiene_data.py and
data/culture_notes_nl_overrides.py across both plain text columns and nested JSON
structures (blocks_json, tables_json, glossary_json, items_json) without altering
URLs, audio references, image links, or primary keys.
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

from data.content_hygiene_data import (  # noqa: E402
    GRAMMAR_LABEL_SPACING_PATTERN,
    GRAMMAR_LABEL_SPACING_REPL,
    REFERENCE_TEXT_REPLACEMENTS,
    SENTENCE_FIELD_FIXES,
)
from data.culture_notes_nl_overrides import CULTURE_NOTE_NL_REPLACEMENTS  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

DEFAULT_DB_PATH = SCRAPER_DIR.parent / "mobile" / "assets" / "database" / "surayt.db"
SKIP_JSON_KEYS = frozenset(
    {"url", "audio_url", "audio_alt_url", "image_url", "src", "href", "imgs", "id", "word_id"}
)
ALLOWED_SENTENCE_COLUMNS = frozenset({"surayt_lat", "translation_nl"})
_GRAMMAR_LABEL_RE = re.compile(GRAMMAR_LABEL_SPACING_PATTERN)
_SENTENCE_TOKEN_SPLIT_RE = re.compile(r"[\s,.?!:;\"'“”„()/-]+")


def _rebuild_sentence_tokens_json(surayt_lat: str) -> str:
    """Rebuilds word_tokens_json from cleaned surayt_lat so overlap checks stay in sync."""
    tokens = [tok.strip() for tok in _SENTENCE_TOKEN_SPLIT_RE.split(surayt_lat) if tok.strip()]
    return json.dumps(tokens, ensure_ascii=False)


def _apply_pairs_to_string(
    value: str,
    replacements: tuple[tuple[str, str], ...],
    *,
    fix_grammar_labels: bool = False,
) -> tuple[str, int]:
    """Applies ordered (old, new) replacements and optional grammar label spacing to a string."""
    updated = value
    changes = 0
    for old, new in replacements:
        if old in updated:
            count = updated.count(old)
            updated = updated.replace(old, new)
            changes += count
    if fix_grammar_labels:
        updated_labels, label_count = _GRAMMAR_LABEL_RE.subn(GRAMMAR_LABEL_SPACING_REPL, updated)
        if label_count:
            updated = updated_labels
            changes += label_count
    return updated, changes


def _apply_pairs_recursive(
    node: Any,
    replacements: tuple[tuple[str, str], ...],
    *,
    fix_grammar_labels: bool = False,
) -> tuple[Any, int]:
    """Recursively applies replacements to strings inside parsed JSON values."""
    if isinstance(node, str):
        return _apply_pairs_to_string(node, replacements, fix_grammar_labels=fix_grammar_labels)
    if isinstance(node, list):
        total = 0
        out: list[Any] = []
        for item in node:
            new_item, count = _apply_pairs_recursive(
                item, replacements, fix_grammar_labels=fix_grammar_labels
            )
            out.append(new_item)
            total += count
        return out, total
    if isinstance(node, dict):
        total = 0
        out_dict: dict[str, Any] = {}
        for key, val in node.items():
            if key in SKIP_JSON_KEYS:
                out_dict[key] = val
                continue
            new_val, count = _apply_pairs_recursive(
                val, replacements, fix_grammar_labels=fix_grammar_labels
            )
            out_dict[key] = new_val
            total += count
        return out_dict, total
    return node, 0


def apply_replacements_to_value(
    value: str,
    replacements: tuple[tuple[str, str], ...],
    *,
    fix_grammar_labels: bool = False,
) -> tuple[str, int]:
    """Applies replacements to a plain text string or JSON-encoded string column."""
    stripped = value.strip()
    is_json_container = (stripped.startswith("{") and stripped.endswith("}")) or (
        stripped.startswith("[") and stripped.endswith("]")
    )
    if is_json_container:
        try:
            parsed = json.loads(value)
        except ValueError:
            return _apply_pairs_to_string(
                value, replacements, fix_grammar_labels=fix_grammar_labels
            )
        new_parsed, count = _apply_pairs_recursive(
            parsed, replacements, fix_grammar_labels=fix_grammar_labels
        )
        if count == 0:
            return value, 0
        return json.dumps(new_parsed, ensure_ascii=False), count

    return _apply_pairs_to_string(value, replacements, fix_grammar_labels=fix_grammar_labels)


def _clean_sentences(cur: sqlite3.Cursor, *, dry_run: bool) -> int:
    changed = 0
    for sentence_id, updates in SENTENCE_FIELD_FIXES.items():
        invalid = set(updates.keys()) - ALLOWED_SENTENCE_COLUMNS
        if invalid:
            raise ValueError(f"Disallowed sentence columns: {sorted(invalid)}")
        row = cur.execute(
            "SELECT surayt_lat, translation_nl FROM sentences WHERE id = ?",
            (sentence_id,),
        ).fetchone()
        if row is None:
            continue
        new_lat = updates.get("surayt_lat", row[0])
        new_nl = updates.get("translation_nl", row[1])
        if new_lat != row[0] or new_nl != row[1]:
            changed += 1
            if not dry_run:
                if new_lat != row[0]:
                    cur.execute(
                        "UPDATE sentences SET surayt_lat = ?, translation_nl = ?, "
                        "word_tokens_json = ? WHERE id = ?",
                        (new_lat, new_nl, _rebuild_sentence_tokens_json(new_lat), sentence_id),
                    )
                else:
                    cur.execute(
                        "UPDATE sentences SET translation_nl = ? WHERE id = ?",
                        (new_nl, sentence_id),
                    )
    return changed


def _fetch_reference_column(
    cur: sqlite3.Cursor, table: str, row_id: str, column: str
) -> str | None:
    """Fetches a single text cell using explicit static SQL literals."""
    sql_map: dict[tuple[str, str], str] = {
        ("grammar_sections", "summary_nl"): "SELECT summary_nl FROM grammar_sections WHERE id = ?",
        ("grammar_sections", "blocks_json"): (
            "SELECT blocks_json FROM grammar_sections WHERE id = ?"
        ),
        ("culture_notes", "body_nl"): "SELECT body_nl FROM culture_notes WHERE id = ?",
        ("culture_notes", "tables_json"): "SELECT tables_json FROM culture_notes WHERE id = ?",
        ("reading_texts", "glossary_json"): "SELECT glossary_json FROM reading_texts WHERE id = ?",
        ("lesson_exercises", "instruction_nl"): (
            "SELECT instruction_nl FROM lesson_exercises WHERE id = ?"
        ),
        ("lesson_exercises", "items_json"): "SELECT items_json FROM lesson_exercises WHERE id = ?",
    }
    query = sql_map.get((table, column))
    if query is None:
        raise ValueError(f"Unsupported reference target: {table}.{column}")
    row = cur.execute(query, (row_id,)).fetchone()
    return row[0] if row and isinstance(row[0], str) else None


def _update_reference_column(
    cur: sqlite3.Cursor, table: str, row_id: str, column: str, new_value: str
) -> None:
    """Updates a single text cell using explicit static SQL literals."""
    sql_map: dict[tuple[str, str], str] = {
        ("grammar_sections", "summary_nl"): (
            "UPDATE grammar_sections SET summary_nl = ? WHERE id = ?"
        ),
        ("grammar_sections", "blocks_json"): (
            "UPDATE grammar_sections SET blocks_json = ? WHERE id = ?"
        ),
        ("culture_notes", "body_nl"): "UPDATE culture_notes SET body_nl = ? WHERE id = ?",
        ("culture_notes", "tables_json"): "UPDATE culture_notes SET tables_json = ? WHERE id = ?",
        ("reading_texts", "glossary_json"): (
            "UPDATE reading_texts SET glossary_json = ? WHERE id = ?"
        ),
        ("lesson_exercises", "instruction_nl"): (
            "UPDATE lesson_exercises SET instruction_nl = ? WHERE id = ?"
        ),
        ("lesson_exercises", "items_json"): (
            "UPDATE lesson_exercises SET items_json = ? WHERE id = ?"
        ),
    }
    query = sql_map.get((table, column))
    if query is None:
        raise ValueError(f"Unsupported reference target: {table}.{column}")
    cur.execute(query, (new_value, row_id))


def _clean_reference_replacements(
    cur: sqlite3.Cursor,
    *,
    apply_culture_overrides: bool,
    dry_run: bool,
    warn_unused: bool = False,
) -> tuple[int, int, int]:
    grouped: dict[tuple[str, str, str], list[tuple[str, str]]] = defaultdict(list)
    for spec in REFERENCE_TEXT_REPLACEMENTS:
        for col in spec.columns:
            grouped[(spec.table, spec.row_id, col)].append((spec.old, spec.new))

    if apply_culture_overrides:
        for cult_id, pairs in CULTURE_NOTE_NL_REPLACEMENTS.items():
            grouped[("culture_notes", cult_id, "body_nl")].extend(pairs)
            grouped[("culture_notes", cult_id, "tables_json")].extend(pairs)

    cells_updated = 0
    replacements_applied = 0
    unmatched_specs = 0
    for (table, row_id, col), pair_list in grouped.items():
        current = _fetch_reference_column(cur, table, row_id, col)
        if current is None:
            unmatched_specs += len(pair_list)
            if warn_unused:
                logger.warning("Missing reference target %s[%s].%s", table, row_id, col)
            continue
        updated, count = apply_replacements_to_value(current, tuple(pair_list))
        if count > 0 and updated != current:
            cells_updated += 1
            replacements_applied += count
            if not dry_run:
                _update_reference_column(cur, table, row_id, col, updated)
        elif warn_unused:
            for old, new in pair_list:
                if old not in current and new not in current:
                    unmatched_specs += 1
                    logger.warning(
                        "Unused replacement on %s[%s].%s: %r", table, row_id, col, old[:60]
                    )
    return cells_updated, replacements_applied, unmatched_specs


def _clean_grammar_label_spacing(cur: sqlite3.Cursor, *, dry_run: bool) -> int:
    rows = cur.execute("SELECT id, summary_nl, blocks_json FROM grammar_sections").fetchall()
    updated_count = 0
    for gram_id, summary_nl, blocks_json in rows:
        if isinstance(summary_nl, str):
            new_summary, count = apply_replacements_to_value(
                summary_nl, (), fix_grammar_labels=True
            )
            if count > 0 and new_summary != summary_nl:
                updated_count += 1
                if not dry_run:
                    _update_reference_column(
                        cur, "grammar_sections", gram_id, "summary_nl", new_summary
                    )
        if isinstance(blocks_json, str):
            new_blocks, count = apply_replacements_to_value(
                blocks_json, (), fix_grammar_labels=True
            )
            if count > 0 and new_blocks != blocks_json:
                updated_count += 1
                if not dry_run:
                    _update_reference_column(
                        cur, "grammar_sections", gram_id, "blocks_json", new_blocks
                    )
    return updated_count


def clean_content_hygiene(
    conn: sqlite3.Connection,
    *,
    apply_culture_overrides: bool = True,
    dry_run: bool = False,
    warn_unused: bool = False,
) -> dict[str, int]:
    """Runs all idempotent sentence and reference-content hygiene passes."""
    cur = conn.cursor()
    sentences_updated = _clean_sentences(cur, dry_run=dry_run)
    cells_updated, replacements_applied, unmatched_replacements = _clean_reference_replacements(
        cur,
        apply_culture_overrides=apply_culture_overrides,
        dry_run=dry_run,
        warn_unused=warn_unused,
    )
    grammar_labels_fixed = _clean_grammar_label_spacing(cur, dry_run=dry_run)
    stats = {
        "sentences_updated": sentences_updated,
        "reference_cells_updated": cells_updated,
        "reference_replacements_applied": replacements_applied,
        "grammar_labels_fixed": grammar_labels_fixed,
    }
    if warn_unused:
        stats["unmatched_replacements"] = unmatched_replacements
    return stats


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Apply idempotent typo, spacing, quote, and NL overrides to surayt.db."
    )
    parser.add_argument("--db", type=Path, default=DEFAULT_DB_PATH)
    parser.add_argument("--bump-version", type=str, default=None)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--warn-unused", action="store_true")
    args = parser.parse_args()

    conn = sqlite3.connect(str(args.db))
    try:
        conn.execute("PRAGMA foreign_keys = ON;")
        stats = clean_content_hygiene(conn, dry_run=args.dry_run, warn_unused=args.warn_unused)
        if not args.dry_run and args.bump_version:
            conn.execute(
                "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('content_version', ?)",
                (args.bump_version,),
            )
        if not args.dry_run:
            conn.commit()
        logger.info("Content hygiene complete: %s", json.dumps(stats, ensure_ascii=False))
    finally:
        conn.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
