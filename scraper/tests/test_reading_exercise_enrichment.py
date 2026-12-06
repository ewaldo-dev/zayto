"""
Tests for Qeryono reading exercise semantic normalization and enrichment.
Uses isolated tmp_path copies and never mutates mobile/assets/database/surayt.db.
"""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path

from enrich_reading_texts import enrich_reading_record, run_enrichment

REPO_ROOT = Path(__file__).resolve().parents[2]
SEED_PATH = REPO_ROOT / "scraper" / "surayt_seed.json"
DB_PATH = REPO_ROOT / "mobile" / "assets" / "database" / "surayt.db"

FORBIDDEN_CHARS = ("\u00b7", "\u2014")


def _load_seed_stories() -> list[dict]:
    data = json.loads(SEED_PATH.read_text(encoding="utf-8"))
    return data["reading_texts"]


def test_all_ten_stories_have_zero_legacy_tables_and_zero_dead_items() -> None:
    stories = _load_seed_stories()
    assert len(stories) == 10

    for story in stories:
        enriched, _ = enrich_reading_record(story)
        para_count = len(enriched["paragraphs"])
        assert enriched["exercises"], f"{story['id']} has no exercises"

        for ex in enriched["exercises"]:
            assert ex.get("layout") != "table", f"{ex['id']} still uses raw table layout"
            assert ex.get("exercise_kind") in {
                "open_question",
                "sentence_transform",
                "grammar_rows",
                "text_rewrite",
                "fill_in_blank",
            }, f"{ex['id']} missing valid exercise_kind"
            assert ex.get("instruction_nl", "").strip(), f"{ex['id']} missing instruction_nl"
            assert ex.get("items"), f"{ex['id']} has empty items"

            for idx, item in enumerate(ex["items"]):
                if item.get("is_example"):
                    continue
                has_answer = bool(
                    item.get("answer_nl")
                    or item.get("answer_lat")
                    or item.get("answer_fields")
                )
                assert has_answer, f"{ex['id']}[{idx}] has no answer key"

                hint = item.get("hint_paragraph_index")
                if hint is not None:
                    assert 0 <= hint < para_count, f"{ex['id']}[{idx}] invalid hint {hint}"


def test_enrichment_is_idempotent_and_style_clean(tmp_path: Path) -> None:
    seed_copy = tmp_path / "surayt_seed.json"
    db_copy = tmp_path / "surayt.db"
    seed_copy.write_text(SEED_PATH.read_text(encoding="utf-8"), encoding="utf-8")
    db_copy.write_bytes(DB_PATH.read_bytes())

    first = run_enrichment(seed_copy, db_copy, new_content_version="11")
    after_first = seed_copy.read_text(encoding="utf-8")
    second = run_enrichment(seed_copy, db_copy, new_content_version="11")
    after_second = seed_copy.read_text(encoding="utf-8")

    assert first["exercises_enriched"] == second["exercises_enriched"]
    assert after_first == after_second

    conn = sqlite3.connect(str(db_copy))
    try:
        ver = conn.execute("SELECT value FROM app_meta WHERE key = 'content_version'").fetchone()
        assert ver == ("11",)
        rows = conn.execute("SELECT id, exercises_json FROM reading_texts").fetchall()
        assert len(rows) == 10
        for rid, ex_json in rows:
            for ex in json.loads(ex_json):
                for text_val in (ex.get("instruction_nl", ""), ex.get("task_label_nl", "")):
                    for bad in FORBIDDEN_CHARS:
                        assert bad not in text_val, f"Forbidden char in {rid}/{ex['id']}"
    finally:
        conn.close()
