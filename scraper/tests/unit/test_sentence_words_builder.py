"""Unit tests for scraper/processors/sentence_words_builder.py."""

from __future__ import annotations

import sqlite3
import sys
from pathlib import Path

SCRAPER_DIR = Path(__file__).resolve().parents[2]
if str(SCRAPER_DIR) not in sys.path:
    sys.path.insert(0, str(SCRAPER_DIR))

from processors.sentence_words_builder import (  # noqa: E402
    build_sentence_words,
    ensure_sentence_words_table,
    extract_headword_keys,
)


class TestExtractHeadwordKeys:
    def test_strips_leading_surayt_article_for_single_nouns(self) -> None:
        assert extract_headword_keys("u bayto", "u bayto") == ["bayto"]
        assert extract_headword_keys("i madrašto", "i madrasto") == ["madrasto"]
        assert extract_headword_keys("an nacime", "an nacime") == ["nacime"]

    def test_strips_parenthetical_grammar_annotations(self) -> None:
        keys = extract_headword_keys("karyo(m.ev.)", "karyo(m.ev.)")
        assert keys == ["karyo"]
        assert "ev" not in keys

    def test_blocks_multiword_phrases_from_leaking_subtokens(self) -> None:
        assert extract_headword_keys("hula alle", "hula alle") == []
        assert extract_headword_keys("fsoso lu tëcmiro", "fsoso lu tecmiro") == []
        keys = extract_headword_keys("taxtor / osyo d bayto", "taxtor / osyo d bayto")
        assert "bayto" not in keys
        assert "taxtor" in keys


class TestBuildSentenceWords:
    def test_excludes_tier3_words_and_emits_unlinked_core_sentinels(self, tmp_path: Path) -> None:
        db_path = tmp_path / "sw_test.db"
        conn = sqlite3.connect(str(db_path))
        try:
            conn.executescript(
                """
                CREATE TABLE words (
                  id TEXT PRIMARY KEY NOT NULL,
                  surayt_lat TEXT NOT NULL,
                  surayt_lat_search TEXT NOT NULL,
                  priority_tier INTEGER NOT NULL DEFAULT 2
                );
                CREATE TABLE sentences (
                  id TEXT PRIMARY KEY NOT NULL,
                  surayt_lat TEXT NOT NULL,
                  word_tokens_json TEXT NOT NULL
                );
                INSERT INTO words (id, surayt_lat, surayt_lat_search, priority_tier) VALUES
                  ('w_bayto', 'u bayto', 'u bayto', 1),
                  ('w_plan_alpha', 'plan', 'plan', 3),
                  ('w_karyo', 'karyo(m.ev.)', 'karyo(m.ev.)', 2),
                  ('w_phrase', 'hula alle', 'hula alle', 2);
                INSERT INTO sentences (id, surayt_lat, word_tokens_json) VALUES
                  ('s1', 'U aršitakt ršëmle plan d bayto alle.',
                   '["U","aršitakt","ršëmle","plan","d","bayto","alle"]');
                """
            )

            report = build_sentence_words(conn)
            assert report["sentences_processed"] == 1

            rows = conn.execute(
                "SELECT token_norm, word_id, is_core FROM sentence_words ORDER BY token_norm"
            ).fetchall()
            by_tok = {tok: (wid, is_core) for tok, wid, is_core in rows}

            # 'bayto' links to 'u bayto' (article stripped)
            assert by_tok["bayto"] == ("w_bayto", 1)
            # 'plan' MUST NOT link to priority_tier=3 alphabet example -> unlinked core sentinel
            assert by_tok["plan"] == (None, 1)
            # 'arsitakt' and 'rsemle' have no word card -> unlinked core sentinels
            assert by_tok["arsitakt"] == (None, 1)
            assert by_tok["rsemle"] == (None, 1)
            # 'alle' is non-core and must not link to multi-word phrase 'hula alle'
            assert by_tok["alle"] == (None, 0)
        finally:
            conn.close()

    def test_ensure_sentence_words_table_does_not_commit_open_transaction(self) -> None:
        conn = sqlite3.connect(":memory:")
        try:
            conn.execute("CREATE TABLE sentences (id TEXT PRIMARY KEY NOT NULL)")
            conn.execute("CREATE TABLE words (id TEXT PRIMARY KEY NOT NULL)")
            conn.execute("INSERT INTO words VALUES ('w_pending')")
            assert conn.in_transaction is True

            ensure_sentence_words_table(conn.cursor())
            assert conn.in_transaction is True

            conn.rollback()
            count = conn.execute("SELECT COUNT(*) FROM words").fetchone()[0]
            assert count == 0
        finally:
            conn.close()
