"""
Read-only curriculum audit for dialogue sentences and `sentence_words` in surayt.db.

Verifies data hygiene invariants across all lessons (active path `order_index 1..45`, parked
alphabet chapters at `98-99`) and prints a concise per-lesson breakdown of short `conversation`
sentences that achieve 0 unknown core words under linear progression (`order_index <= current`).
"""

from __future__ import annotations

import argparse
import json
import re
import sqlite3
import sys
from collections import Counter, defaultdict
from pathlib import Path

SCRAPER_DIR = Path(__file__).resolve().parent.parent
if str(SCRAPER_DIR) not in sys.path:
    sys.path.insert(0, str(SCRAPER_DIR))

from data.sentence_hygiene_data import WORD_PLURAL_FIXES, WORD_TRANSLATION_FIXES  # noqa: E402
from data.sentence_words_data import GRAMMAR_TAG_NOISE_TOKENS  # noqa: E402
from processors.sentence_hygiene import extract_audio_filename, strip_invisible_chars  # noqa: E402
from processors.sentence_words_builder import normalize_token  # noqa: E402

DEFAULT_DB_PATH = SCRAPER_DIR.parent / "mobile" / "assets" / "database" / "surayt.db"


def _raw_word_count(surayt_lat: str) -> int:
    cleaned = re.sub(r"\s+", " ", strip_invisible_chars(surayt_lat)).strip()
    if not cleaned:
        return 0
    return sum(1 for part in cleaned.split(" ") if normalize_token(part))


def _resolve_parent_lesson_id(lesson_id: str, all_lesson_ids: list[str]) -> str | None:
    match = re.match(r"^lesson_(\d{2})[b-z]_", lesson_id)
    if not match:
        return None
    prefix = f"lesson_{match.group(1)}_"
    for candidate in all_lesson_ids:
        if candidate.startswith(prefix):
            return candidate
    return None


def audit_database(db_path: Path, max_print_order: int = 47) -> list[str]:
    """Runs read-only invariants on surayt.db and returns a list of violation messages."""
    conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    conn.row_factory = sqlite3.Row
    violations: list[str] = []

    try:
        # 1. sentence_kind distribution
        kind_counts = dict(
            conn.execute(
                "SELECT sentence_kind, COUNT(*) FROM sentences GROUP BY sentence_kind"
            ).fetchall()
        )
        print("=== SENTENCE KIND DISTRIBUTION ===")
        for kind, count in sorted(kind_counts.items()):
            print(f"  {kind:20s}: {count}")

        if kind_counts.get("dialogue", 0) > 0:
            violations.append(
                f"Legacy sentence_kind='dialogue' still present ({kind_counts['dialogue']} rows)."
            )

        frag_row = conn.execute(
            "SELECT sentence_kind FROM sentences WHERE id = 's_u06_e8131cd0f0'"
        ).fetchone()
        if not frag_row or frag_row["sentence_kind"] != "fragment":
            violations.append("s_u06_e8131cd0f0 is not classified as 'fragment'.")

        # 2. Word typo checks
        for word_id, expected_nl in WORD_TRANSLATION_FIXES.items():
            row = conn.execute(
                "SELECT translation_nl FROM words WHERE id = ?", (word_id,)
            ).fetchone()
            if not row or row["translation_nl"] != expected_nl:
                violations.append(f"Word {word_id} expected '{expected_nl}', got {row}.")
        for word_id, expected in WORD_PLURAL_FIXES.items():
            row = conn.execute("SELECT plural_lat FROM words WHERE id = ?", (word_id,)).fetchone()
            if not row or row["plural_lat"] != expected:
                violations.append(f"Word {word_id} expected plural '{expected}'.")

        # Not a violation: a plural of two words can be right, so a person decides.
        spaced = [
            f"{r['id']}: {r['plural_lat']}"
            for r in conn.execute("SELECT id, plural_lat FROM words WHERE plural_lat IS NOT NULL")
            if any(" " in form.strip() for form in r["plural_lat"].split(","))
        ]
        if spaced:
            print("=== PLURALS WITH A SPACE INSIDE A FORM ===")
            for line in spaced:
                print(f"  {line}")

        # 3. Duplicate MP3 and within-lesson duplicate NL checks
        by_mp3: dict[str, list[str]] = defaultdict(list)
        by_lesson_nl: dict[tuple[str, str], list[str]] = defaultdict(list)
        for r in conn.execute("SELECT id, lesson_id, translation_nl, audio_url FROM sentences"):
            fname = extract_audio_filename(r["audio_url"])
            if fname:
                by_mp3[fname].append(r["id"])
            nl_key = re.sub(r"\s+", " ", strip_invisible_chars(r["translation_nl"])).strip().lower()
            if nl_key:
                by_lesson_nl[(str(r["lesson_id"] or ""), nl_key)].append(r["id"])

        dup_mp3 = {k: v for k, v in by_mp3.items() if len(v) > 1}
        dup_nl = {k: v for k, v in by_lesson_nl.items() if len(v) > 1}
        if dup_mp3:
            violations.append(f"Duplicate MP3 filenames remain: {dup_mp3}")
        if dup_nl:
            violations.append(f"Within-lesson duplicate Dutch translations remain: {dup_nl}")

        # 4. sentence_words hygiene checks
        tables = {
            r[0]
            for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
        }
        if "sentence_words" not in tables:
            violations.append("Table sentence_words does not exist.")
            return violations

        noise_rows = sum(
            1
            for (tok,) in conn.execute(
                "SELECT token_norm FROM sentence_words WHERE word_id IS NOT NULL"
            ).fetchall()
            if tok in GRAMMAR_TAG_NOISE_TOKENS
        )
        if noise_rows > 0:
            violations.append(f"Grammar tag noise linked in sentence_words: {noise_rows} rows.")

        tier3_links = conn.execute(
            """
            SELECT COUNT(*) FROM sentence_words sw
            JOIN words w ON w.id = sw.word_id
            WHERE w.priority_tier = 3
            """
        ).fetchone()[0]
        if tier3_links > 0:
            violations.append(
                f"priority_tier=3 words linked in sentence_words: {tier3_links} rows."
            )

        # 5. Linear curriculum simulation (active path 1..45, parked alphabet 98-99) for conversation sentences
        lessons = list(
            conn.execute("SELECT id, order_index, title_nl FROM lessons ORDER BY order_index, id")
        )
        all_lesson_ids = [r["id"] for r in lessons]

        # word_id -> min order_index among non-tier-3 lessons
        word_min_order: dict[str, int] = {}
        for r in conn.execute(
            """
            SELECT lw.word_id, MIN(l.order_index) AS min_ord
            FROM lesson_words lw
            JOIN lessons l ON l.id = lw.lesson_id
            JOIN words w ON w.id = lw.word_id
            WHERE COALESCE(w.priority_tier, 2) != 3
            GROUP BY lw.word_id
            """
        ):
            word_min_order[r["word_id"]] = r["min_ord"]

        # Load sentence_words grouped by sentence_id -> token_norm -> (is_core, [word_ids])
        sw_by_sentence: dict[str, dict[str, tuple[int, list[str]]]] = defaultdict(dict)
        for r in conn.execute(
            "SELECT sentence_id, token_norm, word_id, is_core FROM sentence_words"
        ):
            sid = r["sentence_id"]
            tok = r["token_norm"]
            is_core = r["is_core"]
            cur_entry = sw_by_sentence[sid].get(tok)
            if cur_entry is None:
                sw_by_sentence[sid][tok] = (is_core, [r["word_id"]] if r["word_id"] else [])
            else:
                if r["word_id"]:
                    cur_entry[1].append(r["word_id"])

        short_conv_by_lesson: dict[str, list[sqlite3.Row]] = defaultdict(list)
        for r in conn.execute(
            """
            SELECT id, lesson_id, surayt_lat, translation_nl, source_section
            FROM sentences
            WHERE sentence_kind = 'conversation' AND audio_url IS NOT NULL
            ORDER BY id
            """
        ):
            if 2 <= _raw_word_count(r["surayt_lat"]) <= 10:
                short_conv_by_lesson[r["lesson_id"]].append(r)

        def _unknown_core_tokens(sentence_id: str, max_order: int) -> list[str]:
            tok_map = sw_by_sentence.get(sentence_id, {})
            unknown: list[str] = []
            for tok, (is_core, wids) in tok_map.items():
                if is_core != 1:
                    continue
                if not any(word_min_order.get(wid, 9999) <= max_order for wid in wids):
                    unknown.append(tok)
            return unknown

        print("\n=== CONVERSATION COVERAGE (order_index <= current, 0 unknown core) ===")
        print("ord | lesson_id                     | short | own_0unk | prior_0unk | top_blockers")
        blocker_counter: Counter[str] = Counter()

        for lesson in lessons:
            lid = lesson["id"]
            ord_i = lesson["order_index"]
            own_pool = short_conv_by_lesson.get(lid, [])
            if not own_pool:
                parent_id = _resolve_parent_lesson_id(lid, all_lesson_ids)
                if parent_id:
                    own_pool = short_conv_by_lesson.get(parent_id, [])

            own_0 = 0
            lesson_blockers: Counter[str] = Counter()
            for s in own_pool:
                unk = _unknown_core_tokens(s["id"], ord_i)
                core_count = sum(1 for c, _ in sw_by_sentence.get(s["id"], {}).values() if c == 1)
                if core_count >= 1 and len(unk) == 0:
                    own_0 += 1
                elif len(unk) <= 2:
                    for tok in unk:
                        lesson_blockers[tok] += 1
                        if ord_i <= 15:
                            blocker_counter[tok] += 1

            prior_0 = 0
            for prev in lessons:
                if prev["order_index"] >= ord_i:
                    break
                for s in short_conv_by_lesson.get(prev["id"], []):
                    core_count = sum(
                        1 for c, _ in sw_by_sentence.get(s["id"], {}).values() if c == 1
                    )
                    if core_count >= 1 and len(_unknown_core_tokens(s["id"], ord_i)) == 0:
                        prior_0 += 1

            if ord_i <= max_print_order:
                top_b = ", ".join(f"{t}({c})" for t, c in lesson_blockers.most_common(4))
                print(
                    f"{ord_i:3d} | {lid:29s} | {len(own_pool):5d} | {own_0:8d} | "
                    f"{prior_0:10d} | {top_b}"
                )

        print("\n=== MOST COMMON NEAR-MISS BLOCKERS IN ORDER 1..15 (1-2 unknown core) ===")
        for tok, cnt in blocker_counter.most_common(25):
            print(f"  {tok:18s}: {cnt}")

        # Verify s_u06_30303a16ba is narrative (never conversation)
        s6 = conn.execute(
            "SELECT sentence_kind FROM sentences WHERE id = 's_u06_30303a16ba'"
        ).fetchone()
        if not s6 or s6["sentence_kind"] != "narrative":
            violations.append(f"s_u06_30303a16ba expected 'narrative', got {s6}.")

        # Phase 2: build_chunks_json integrity & per-round anchor simulation
        cols = {row[1] for row in conn.execute("PRAGMA table_info(sentences)").fetchall()}
        if "build_chunks_json" in cols:
            chunk_rows = conn.execute(
                "SELECT id, lesson_id, surayt_lat, build_chunks_json FROM sentences "
                "WHERE sentence_kind = 'conversation' AND audio_url IS NOT NULL"
            ).fetchall()
            short_total = 0
            chunked_total = 0
            for cr in chunk_rows:
                wc = _raw_word_count(cr["surayt_lat"])
                if 2 <= wc <= 10:
                    short_total += 1
                    raw_chunks = cr["build_chunks_json"]
                    if raw_chunks:
                        try:
                            parsed = json.loads(raw_chunks)
                        except (TypeError, ValueError):
                            violations.append(f"Invalid build_chunks_json on {cr['id']}")
                            continue
                        if not (3 <= len(parsed) <= 7):
                            violations.append(
                                f"Out-of-range chunk count ({len(parsed)}) on {cr['id']}"
                            )
                        chunked_total += 1
            print(
                f"\n=== PHASE 2 BUILD CHUNKS ===\n"
                f"  Short conversation (2-10w): {short_total}, "
                f"with 3-7 build_chunks_json: {chunked_total}"
            )

            # Simulate Round 1..N per lesson (order_index <= 15) to inspect late-round coverage
            print("\n=== PHASE 2 PER-ROUND ANCHOR SIMULATION (order 1..15) ===")
            print(
                "ord | lesson_id                     | rounds | own_anchor_rounds | d2_ready_rounds"
            )
            cum_known: set[str] = set()
            chunk_ready_ids = {
                r["id"]
                for r in conn.execute(
                    "SELECT id FROM sentences WHERE build_chunks_json IS NOT NULL"
                ).fetchall()
            }
            for lesson in lessons:
                lid = lesson["id"]
                ord_i = lesson["order_index"]
                lw_rows = conn.execute(
                    "SELECT lw.word_id, COALESCE(w.priority_tier, 2) AS pt, lw.order_index "
                    "FROM lesson_words lw JOIN words w ON w.id = lw.word_id "
                    "WHERE lw.lesson_id = ? "
                    "ORDER BY COALESCE(w.priority_tier, 2), lw.order_index, lw.word_id",
                    (lid,),
                ).fetchall()
                unlearned = [r for r in lw_rows if r["pt"] != 3]
                own_pool = short_conv_by_lesson.get(lid, [])
                if not own_pool:
                    parent_id = _resolve_parent_lesson_id(lid, all_lesson_ids)
                    if parent_id:
                        own_pool = short_conv_by_lesson.get(parent_id, [])

                used_sents: set[str] = set()
                rounds = 0
                own_anchor_rounds = 0
                d2_ready_rounds = 0
                lesson_known = set(cum_known)

                while unlearned:
                    rounds += 1
                    unlearned_ids = {r["word_id"] for r in unlearned}
                    has_tier1 = any(r["pt"] == 1 for r in unlearned)
                    tier_by_wid = {r["word_id"]: r["pt"] for r in unlearned}

                    best_sent_id: str | None = None
                    best_missing: list[str] = []
                    for s in own_pool:
                        if s["id"] in used_sents:
                            continue
                        tok_map = sw_by_sentence.get(s["id"], {})
                        core_items = [(t, wids) for t, (c, wids) in tok_map.items() if c == 1]
                        if not core_items:
                            continue
                        missing: list[str] = []
                        ok = True
                        for _t, wids in core_items:
                            if not wids:
                                ok = False
                                break
                            if any(w in lesson_known for w in wids):
                                continue
                            in_unl = [w for w in wids if w in unlearned_ids]
                            if not in_unl:
                                ok = False
                                break
                            in_unl.sort(key=lambda w: tier_by_wid.get(w, 2))
                            if in_unl[0] not in missing:
                                missing.append(in_unl[0])
                        if not ok or not (1 <= len(missing) <= 5):
                            continue
                        if has_tier1 and not any(tier_by_wid.get(w, 2) == 1 for w in missing):
                            continue
                        best_sent_id = s["id"]
                        best_missing = missing
                        break

                    if best_sent_id:
                        own_anchor_rounds += 1
                        used_sents.add(best_sent_id)
                        if best_sent_id in chunk_ready_ids:
                            d2_ready_rounds += 1
                        batch_ids = list(best_missing)
                        for r in unlearned:
                            if len(batch_ids) >= max(4, len(best_missing)):
                                break
                            if r["word_id"] not in batch_ids:
                                batch_ids.append(r["word_id"])
                    else:
                        batch_ids = [r["word_id"] for r in unlearned[:4]]

                    batch_set = set(batch_ids)
                    lesson_known |= batch_set
                    unlearned = [r for r in unlearned if r["word_id"] not in batch_set]

                if ord_i <= 15:
                    print(
                        f"{ord_i:3d} | {lid:29s} | {rounds:6d} | "
                        f"{own_anchor_rounds:17d} | {d2_ready_rounds:15d}"
                    )
                cum_known |= {r["word_id"] for r in lw_rows if r["pt"] != 3}

    finally:
        conn.close()

    return violations


def main() -> int:
    parser = argparse.ArgumentParser(description="Audit surayt.db dialogue invariants.")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB_PATH)
    parser.add_argument("--max-order", type=int, default=47)
    args = parser.parse_args()

    violations = audit_database(args.db, max_print_order=args.max_order)
    if violations:
        print("\n=== VIOLATIONS ===")
        for v in violations:
            print(f"  - {v}")
        return 1
    print("\nALL INVARIANTS PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
