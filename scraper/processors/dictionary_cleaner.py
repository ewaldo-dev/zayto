"""
Idempotent dictionary clarity cleaner and canonical duplicate merger for surayt.db.

Performs three deterministic, repeatable passes:
1. Splits glued singular+plural Serto fields (separated by Syriac comma ܆) into
   surayt_serto + plural_serto when plural_lat is set and surayt_lat is singular.
2. Applies targeted clarity fixes (WORD_FIELD_FIXES) for distinct words whose
   Serto or Dutch wording needs disambiguation.
3. Merges verified true-duplicate word_ids (CANONICAL_WORD_MERGES) while
   preserving lesson_words links and keeping entries with bundled offline audio.
"""

from __future__ import annotations

import argparse
import logging
import re
import sqlite3
import sys
from pathlib import Path

SCRAPER_DIR = Path(__file__).resolve().parent.parent
if str(SCRAPER_DIR) not in sys.path:
    sys.path.insert(0, str(SCRAPER_DIR))

from data.dictionary_cleanup_data import CANONICAL_WORD_MERGES, WORD_FIELD_FIXES  # noqa: E402
from processors.unicode_normalizer import SuraytUnicodeNormalizer  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

MOBILE_DB_PATH = SCRAPER_DIR.parent / "mobile" / "assets" / "database" / "surayt.db"

SYRIAC_COMMA = "܆"
_SURAYT_CROSS_REF_RE = re.compile(
    r"\s*\(\s*(?:zie|siehe|vgl|cf|s)(?:\.|:|\s)[^)]*\)", re.IGNORECASE
)
ALLOWED_UPDATE_COLUMNS = frozenset(
    {
        "surayt_lat",
        "surayt_lat_search",
        "surayt_serto",
        "surayt_serto_unvocalized",
        "plural_lat",
        "plural_serto",
        "gender",
        "part_of_speech",
        "translation_nl",
    }
)


def _apply_word_overrides(
    cur: sqlite3.Cursor,
    normalizer: SuraytUnicodeNormalizer,
    word_id: str,
    overrides: dict[str, str | None],
) -> bool:
    """Applies whitelisted field updates to a word row, recomputing unvocalized Serto if needed."""
    if not overrides:
        return False

    updates = dict(overrides)
    if "surayt_serto" in updates and updates["surayt_serto"]:
        voc, unvoc = normalizer.normalize_serto(updates["surayt_serto"])
        updates["surayt_serto"] = voc
        updates["surayt_serto_unvocalized"] = unvoc

    if "plural_serto" in updates and updates["plural_serto"]:
        pl_voc, _ = normalizer.normalize_serto(updates["plural_serto"])
        updates["plural_serto"] = pl_voc

    invalid_cols = set(updates.keys()) - ALLOWED_UPDATE_COLUMNS
    if invalid_cols:
        raise ValueError(f"Disallowed update columns: {sorted(invalid_cols)}")

    existing = cur.execute(
        """
        SELECT
            surayt_lat, surayt_lat_search, surayt_serto, surayt_serto_unvocalized,
            plural_lat, plural_serto, gender, part_of_speech, translation_nl
        FROM words
        WHERE id = ?
        """,
        (word_id,),
    ).fetchone()
    if existing is None:
        return False

    column_order = (
        "surayt_lat",
        "surayt_lat_search",
        "surayt_serto",
        "surayt_serto_unvocalized",
        "plural_lat",
        "plural_serto",
        "gender",
        "part_of_speech",
        "translation_nl",
    )
    new_vals = tuple(
        updates[col] if col in updates else existing[idx] for idx, col in enumerate(column_order)
    )
    if existing == new_vals:
        return False

    cur.execute(
        """
        UPDATE words
        SET surayt_lat = ?,
            surayt_lat_search = ?,
            surayt_serto = ?,
            surayt_serto_unvocalized = ?,
            plural_lat = ?,
            plural_serto = ?,
            gender = ?,
            part_of_speech = ?,
            translation_nl = ?
        WHERE id = ?
        """,
        (*new_vals, word_id),
    )
    return True


def _normalize_plural_comma_spacing(cur: sqlite3.Cursor) -> int:
    """Normalizes ' , ' spacing inside words.plural_lat to ', '."""
    rows = cur.execute(
        "SELECT id, plural_lat FROM words WHERE plural_lat LIKE '% ,%' OR plural_lat LIKE '%,  %'"
    ).fetchall()
    fixed = 0
    for word_id, plural_lat in rows:
        cleaned = re.sub(r"\s*,\s*", ", ", str(plural_lat)).strip()
        if cleaned != plural_lat:
            cur.execute("UPDATE words SET plural_lat = ? WHERE id = ?", (cleaned, word_id))
            fixed += 1
    return fixed


def _normalize_cyrillic_homoglyphs(
    cur: sqlite3.Cursor,
    normalizer: SuraytUnicodeNormalizer,
) -> int:
    """Replaces Cyrillic yo/Yo homoglyphs (U+0451/U+0401) with Latin e-diaeresis."""
    rows = cur.execute(
        """
        SELECT id, surayt_lat, surayt_lat_search
        FROM words
        WHERE surayt_lat LIKE ? OR surayt_lat LIKE ?
           OR surayt_lat_search LIKE ? OR surayt_lat_search LIKE ?
        """,
        ("%\u0451%", "%\u0401%", "%\u0451%", "%\u0401%"),
    ).fetchall()

    fixed = 0
    for word_id, lat, search in rows:
        new_lat = normalizer.normalize_latin(lat or "")
        new_search = (search or "").replace("\u0451", "e").replace("\u0401", "e")
        if new_lat != lat or new_search != search:
            cur.execute(
                "UPDATE words SET surayt_lat = ?, surayt_lat_search = ? WHERE id = ?",
                (new_lat, new_search, word_id),
            )
            fixed += 1
    return fixed


def _split_glued_serto_plurals(
    cur: sqlite3.Cursor,
    normalizer: SuraytUnicodeNormalizer,
) -> int:
    """Splits 'singular ܆ plural' Serto strings into surayt_serto and plural_serto."""
    rows = cur.execute(
        """
        SELECT id, surayt_lat, surayt_serto
        FROM words
        WHERE surayt_serto LIKE ?
          AND plural_lat IS NOT NULL AND plural_lat != ''
          AND (plural_serto IS NULL OR plural_serto = '')
        """,
        (f"%{SYRIAC_COMMA}%",),
    ).fetchall()

    split_count = 0
    for word_id, surayt_lat, surayt_serto in rows:
        if "," in (surayt_lat or "") or "/" in (surayt_lat or ""):
            continue
        parts = [p.strip() for p in str(surayt_serto).split(SYRIAC_COMMA) if p.strip()]
        if len(parts) != 2:
            continue
        sg_voc, sg_unvoc = normalizer.normalize_serto(parts[0])
        pl_voc, _ = normalizer.normalize_serto(parts[1])
        cur.execute(
            """
            UPDATE words
            SET surayt_serto = ?, surayt_serto_unvocalized = ?, plural_serto = ?
            WHERE id = ?
            """,
            (sg_voc, sg_unvoc, pl_voc, word_id),
        )
        split_count += 1
    return split_count


def _merge_word_pair(
    cur: sqlite3.Cursor,
    normalizer: SuraytUnicodeNormalizer,
    keep_id: str,
    drop_id: str,
    overrides: dict[str, str | None],
) -> tuple[bool, bool]:
    """Merges drop_id into keep_id idempotently, repointing lesson_words links."""
    keep_exists = cur.execute("SELECT 1 FROM words WHERE id = ?", (keep_id,)).fetchone()
    if not keep_exists:
        return False, False

    updated_keep = _apply_word_overrides(cur, normalizer, keep_id, overrides)

    drop_exists = cur.execute("SELECT 1 FROM words WHERE id = ?", (drop_id,)).fetchone()
    if not drop_exists:
        return updated_keep, False

    drop_links = cur.execute(
        """
        SELECT lesson_id, source_section, context_translation_nl, order_index
        FROM lesson_words
        WHERE word_id = ?
        """,
        (drop_id,),
    ).fetchall()

    for lesson_id, source_section, context_nl, order_index in drop_links:
        cur.execute(
            """
            INSERT OR IGNORE INTO lesson_words
                (lesson_id, word_id, source_section, context_translation_nl, order_index)
            VALUES (?, ?, ?, ?, ?)
            """,
            (lesson_id, keep_id, source_section, context_nl, order_index),
        )

    cur.execute("DELETE FROM lesson_words WHERE word_id = ?", (drop_id,))
    cur.execute("DELETE FROM verb_conjugations WHERE word_id = ?", (drop_id,))
    cur.execute("DELETE FROM srs_cards WHERE item_id = ?", (drop_id,))
    cur.execute("DELETE FROM words WHERE id = ?", (drop_id,))
    return updated_keep, True


def _strip_surayt_cross_references(cur: sqlite3.Cursor) -> int:
    """Strips textbook cross-references like '(zie: law)' or '(s. muṭoyo)' from Surayt fields."""
    rows = cur.execute(
        "SELECT id, surayt_lat, surayt_lat_search FROM words WHERE surayt_lat LIKE '%(%' "
        "OR surayt_lat_search LIKE '%(%'"
    ).fetchall()
    fixed = 0
    for word_id, lat, search in rows:
        new_lat = re.sub(r"\s{2,}", " ", _SURAYT_CROSS_REF_RE.sub("", lat or "")).strip()
        new_search = re.sub(r"\s{2,}", " ", _SURAYT_CROSS_REF_RE.sub("", search or "")).strip()
        if new_lat != (lat or "") or new_search != (search or ""):
            cur.execute(
                "UPDATE words SET surayt_lat = ?, surayt_lat_search = ? WHERE id = ?",
                (new_lat, new_search, word_id),
            )
            fixed += 1
    return fixed


def clean_dictionary_entries(conn: sqlite3.Connection) -> dict[str, int]:
    """Runs all idempotent dictionary clarity and deduplication passes on an open connection."""
    normalizer = SuraytUnicodeNormalizer()
    cur = conn.cursor()

    cyrillic_fixed = _normalize_cyrillic_homoglyphs(cur, normalizer)
    cross_refs_stripped = _strip_surayt_cross_references(cur)

    field_fixes = 0
    for word_id, overrides in WORD_FIELD_FIXES.items():
        if _apply_word_overrides(cur, normalizer, word_id, overrides):
            field_fixes += 1

    glued_split = _split_glued_serto_plurals(cur, normalizer)
    plural_spacing_fixed = _normalize_plural_comma_spacing(cur)

    merges_applied = 0
    keep_updates = 0
    for spec in CANONICAL_WORD_MERGES:
        updated_keep, merged = _merge_word_pair(
            cur,
            normalizer,
            spec["keep_id"],
            spec["drop_id"],
            spec["overrides"],
        )
        if updated_keep:
            keep_updates += 1
        if merged:
            merges_applied += 1

    return {
        "cyrillic_homoglyphs_fixed": cyrillic_fixed,
        "cross_refs_stripped": cross_refs_stripped,
        "glued_plurals_split": glued_split,
        "field_fixes_applied": field_fixes,
        "plural_spacing_fixed": plural_spacing_fixed,
        "keep_words_updated": keep_updates,
        "duplicates_merged": merges_applied,
    }


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Clean dictionary Serto/plural fields and merge verified duplicates."
    )
    parser.add_argument("--db", type=Path, default=MOBILE_DB_PATH)
    parser.add_argument("--bump-version", type=str, default=None)
    args = parser.parse_args()

    conn = sqlite3.connect(str(args.db))
    try:
        conn.execute("PRAGMA foreign_keys = ON;")
        stats = clean_dictionary_entries(conn)
        if args.bump_version:
            conn.execute(
                "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('content_version', ?)",
                (args.bump_version,),
            )
        conn.commit()
        logger.info("Dictionary cleanup complete: %s", stats)
    finally:
        conn.close()


if __name__ == "__main__":
    main()
