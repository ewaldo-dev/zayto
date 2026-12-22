"""
Idempotent Phase 2 curriculum aligner for surayt.db:
- 2A-3: Moves curated early blocking core words from sibling b/c sublessons into early
  a-lessons (`lesson_03_slomo`, `lesson_04_iqartho`, `lesson_10_muklo`).
- 2A-1: Reassigns short `conversation` sentences within split chapter families to the
  earliest sibling sublesson where all core tokens are taught.
- 2C-2: Syncs honest Dutch sentence-case lesson titles and descriptions from
  `SPIRAL_LESSON_ORDER` (e.g. `lesson_06_bayto` -> "Een huis bouwen").
- Rebuilds `sentence_words` and `sentences.build_chunks_json` and bumps `content_version`.
"""

from __future__ import annotations

import argparse
import logging
import re
import sqlite3
import sys
from collections import defaultdict
from pathlib import Path

SCRAPER_DIR = Path(__file__).resolve().parent.parent
if str(SCRAPER_DIR) not in sys.path:
    sys.path.insert(0, str(SCRAPER_DIR))

from data.spiral_curriculum_data import (  # noqa: E402
    EARLY_ANCHOR_WORD_MOVES,
    SPIRAL_LESSON_ORDER,
)
from processors.sentence_chunks_builder import rebuild_sentence_chunks  # noqa: E402
from processors.sentence_words_builder import build_sentence_words  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

DEFAULT_DB_PATH = SCRAPER_DIR.parent / "mobile" / "assets" / "database" / "surayt.db"
_FAMILY_RE = re.compile(r"^lesson_(\d{2})(?:[b-z])?_")


def _chapter_family(lesson_id: str | None) -> str | None:
    if not lesson_id:
        return None
    m = _FAMILY_RE.match(lesson_id)
    return m.group(1) if m else None


def _apply_early_word_moves(conn: sqlite3.Connection) -> int:
    """Applies declarative 2A-3 word moves idempotently across `lesson_words` and `words`."""
    moved = 0
    for word_id, target_lesson_id in EARLY_ANCHOR_WORD_MOVES.items():
        exists_word = conn.execute("SELECT id FROM words WHERE id = ?", (word_id,)).fetchone()
        exists_lesson = conn.execute(
            "SELECT id FROM lessons WHERE id = ?", (target_lesson_id,)
        ).fetchone()
        if not exists_word or not exists_lesson:
            continue

        target_family = _chapter_family(target_lesson_id)
        existing_links = conn.execute(
            "SELECT lesson_id, source_section, context_translation_nl, order_index "
            "FROM lesson_words WHERE word_id = ?",
            (word_id,),
        ).fetchall()

        already_in_target = any(r["lesson_id"] == target_lesson_id for r in existing_links)
        if already_in_target:
            # Ensure no duplicate link remains in a later sibling and words.lesson_id stays aligned.
            for r in existing_links:
                if (
                    r["lesson_id"] != target_lesson_id
                    and _chapter_family(r["lesson_id"]) == target_family
                ):
                    conn.execute(
                        "DELETE FROM lesson_words WHERE lesson_id = ? AND word_id = ?",
                        (r["lesson_id"], word_id),
                    )
            conn.execute(
                "UPDATE words SET lesson_id = ? WHERE id = ? AND lesson_id IS NOT ?",
                (target_lesson_id, word_id, target_lesson_id),
            )
            continue

        sibling_rows = [
            r for r in existing_links if _chapter_family(r["lesson_id"]) == target_family
        ]
        max_order_row = conn.execute(
            "SELECT COALESCE(MAX(order_index), 0) AS max_ord FROM lesson_words WHERE lesson_id = ?",
            (target_lesson_id,),
        ).fetchone()
        next_order = int(max_order_row["max_ord"]) + 1

        if sibling_rows:
            for r in sibling_rows:
                conn.execute(
                    "DELETE FROM lesson_words WHERE lesson_id = ? AND word_id = ?",
                    (r["lesson_id"], word_id),
                )
            source_section = sibling_rows[0]["source_section"]
            context_nl = sibling_rows[0]["context_translation_nl"]
        else:
            source_section = None
            context_nl = None

        conn.execute(
            "INSERT OR REPLACE INTO lesson_words "
            "(lesson_id, word_id, source_section, context_translation_nl, order_index) "
            "VALUES (?, ?, ?, ?, ?)",
            (target_lesson_id, word_id, source_section, context_nl, next_order),
        )
        conn.execute(
            "UPDATE words SET lesson_id = ? WHERE id = ?",
            (target_lesson_id, word_id),
        )
        moved += 1
    return moved


def _sync_lesson_titles(conn: sqlite3.Connection) -> int:
    """Applies 2C-2 honest Dutch sentence-case titles and descriptions."""
    updated = 0
    for lesson_id, (_ord, title_nl, description_nl) in SPIRAL_LESSON_ORDER.items():
        row = conn.execute(
            "SELECT title_nl, description_nl FROM lessons WHERE id = ?",
            (lesson_id,),
        ).fetchone()
        if not row:
            continue
        if row["title_nl"] != title_nl or row["description_nl"] != description_nl:
            conn.execute(
                "UPDATE lessons SET title_nl = ?, description_nl = ? WHERE id = ?",
                (title_nl, description_nl, lesson_id),
            )
            updated += 1
    return updated


def _align_sentences_to_sublessons(conn: sqlite3.Connection) -> int:
    """
    2A-1: Assigns each short conversation sentence within a split chapter family
    to the earliest sibling sublesson where every core token has a taught word.
    """
    lessons = conn.execute("SELECT id, order_index FROM lessons ORDER BY order_index").fetchall()
    order_by_lesson = {r["id"]: int(r["order_index"]) for r in lessons}
    family_lessons: dict[str, list[tuple[int, str]]] = defaultdict(list)
    for r in lessons:
        fam = _chapter_family(r["id"])
        if fam:
            family_lessons[fam].append((int(r["order_index"]), r["id"]))

    # Earliest non-tier-3 lesson order_index for each word_id
    word_min_order: dict[str, int] = {}
    for r in conn.execute(
        "SELECT lw.word_id, MIN(l.order_index) AS min_ord "
        "FROM lesson_words lw "
        "JOIN words w ON w.id = lw.word_id "
        "JOIN lessons l ON l.id = lw.lesson_id "
        "WHERE COALESCE(w.priority_tier, 2) != 3 "
        "GROUP BY lw.word_id"
    ).fetchall():
        word_min_order[r["word_id"]] = int(r["min_ord"])

    # Precomputed core links grouped by sentence_id -> token_norm -> [word_id]
    core_links: dict[str, dict[str, list[str]]] = defaultdict(lambda: defaultdict(list))
    for r in conn.execute(
        "SELECT sentence_id, token_norm, word_id FROM sentence_words WHERE is_core = 1"
    ).fetchall():
        bucket = core_links[r["sentence_id"]][r["token_norm"]]
        if r["word_id"]:
            bucket.append(r["word_id"])

    sents = conn.execute(
        "SELECT id, lesson_id, surayt_lat FROM sentences "
        "WHERE sentence_kind = 'conversation' AND audio_url IS NOT NULL"
    ).fetchall()

    reassignments: list[tuple[str, str]] = []
    for s in sents:
        cur_lid = s["lesson_id"]
        fam = _chapter_family(cur_lid)
        if not fam or len(family_lessons[fam]) <= 1:
            continue

        wc = len([t for t in re.split(r"\s+", (s["surayt_lat"] or "").strip()) if t])
        if not (2 <= wc <= 10):
            continue

        tok_map = core_links.get(s["id"])
        if not tok_map:
            continue

        # Required order_index is the max across core tokens of the earliest lesson teaching that token.
        required_order = 0
        unresolvable = False
        for wids in tok_map.values():
            orders = [word_min_order[w] for w in wids if w in word_min_order]
            if not orders:
                unresolvable = True
                break
            required_order = max(required_order, min(orders))
        if unresolvable:
            continue

        # Pick the earliest sibling sublesson in the same chapter family with order_index >= required_order.
        siblings = sorted(family_lessons[fam])
        target_lid = next((lid for ord_idx, lid in siblings if ord_idx >= required_order), None)
        if target_lid and target_lid != cur_lid and target_lid in order_by_lesson:
            reassignments.append((target_lid, s["id"]))

    if reassignments:
        conn.executemany("UPDATE sentences SET lesson_id = ? WHERE id = ?", reassignments)
    return len(reassignments)


def apply_phase2_alignment(conn: sqlite3.Connection) -> dict[str, int]:
    """
    Runs 2A-3, 2C-2, rebuilds sentence_words, runs 2A-1, and rebuilds build_chunks_json
    within the caller's existing transaction (never calls commit internally).
    """
    moved_words = _apply_early_word_moves(conn)
    updated_titles = _sync_lesson_titles(conn)
    sw_stats = build_sentence_words(conn, dry_run=False, bump_version=False, commit=False)
    reassigned_sentences = _align_sentences_to_sublessons(conn)
    chunk_stats = rebuild_sentence_chunks(DEFAULT_DB_PATH, conn=conn, commit=False)
    sw_changed = int(sw_stats.get("changed", 0))
    return {
        "moved_words": moved_words,
        "updated_titles": updated_titles,
        "reassigned_sentences": reassigned_sentences,
        "sentence_word_rows": int(sw_stats.get("rows_written", 0)),
        "sentence_words_changed": sw_changed,
        "chunks_populated": chunk_stats.get("populated", 0),
        "chunks_updated": chunk_stats.get("updated", 0),
    }


def run_phase2_alignment(db_path: Path, bump_version: bool = False) -> dict[str, int]:
    """Runs Phase 2 alignment atomically in one transaction with diff-based version bumping."""
    conn = sqlite3.connect(str(db_path))
    conn.execute("PRAGMA foreign_keys = ON")
    conn.row_factory = sqlite3.Row
    try:
        with conn:
            stats = apply_phase2_alignment(conn)
            has_changes = (
                stats["moved_words"] > 0
                or stats["updated_titles"] > 0
                or stats["reassigned_sentences"] > 0
                or stats["sentence_words_changed"] > 0
                or stats["chunks_updated"] > 0
            )
            if bump_version and has_changes:
                row = conn.execute(
                    "SELECT value FROM app_meta WHERE key = 'content_version'"
                ).fetchone()
                current_ver = int(row["value"]) if row else 1
                conn.execute(
                    "INSERT INTO app_meta (key, value) VALUES ('content_version', ?) "
                    "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                    (str(current_ver + 1),),
                )
    finally:
        conn.close()

    return stats


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run Phase 2 curriculum alignment on surayt.db")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB_PATH)
    parser.add_argument("--bump-version", action="store_true")
    args = parser.parse_args(argv)
    stats = run_phase2_alignment(args.db, bump_version=args.bump_version)
    logger.info("Phase 2 alignment complete: %s", stats)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
