"""Unit tests for Qeryono reading_texts enrichment (Serto footnotes, Dutch sentences, exercises)."""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path

from enrich_reading_texts import (
    align_dutch_sentences,
    align_serto_footnotes,
    enrich_reading_record,
    run_enrichment,
)


def test_align_serto_footnotes_matches_exact_and_proclitic_forms() -> None:
    glossary = {
        1: {
            "num": 1,
            "surayt_serto": "ܚܱܝܶܘܷܢ(ܚܰܝܘܰܢ)",
            "surayt_lat": "ḥäyewën",
            "translation_nl": "dieren",
        },
        2: {"num": 2, "surayt_serto": "ܬܰܥܠܐ", "surayt_lat": "taclo", "translation_nl": "vos"},
        3: {"num": 3, "surayt_serto": "ܩܰܛܷܢ", "surayt_lat": "qaṭën", "translation_nl": "kat"},
    }
    serto = "ܟܷܬܘܰܐ ܚܕ݂ܐ ܩܰܫܬܐ ܟܷܬܘܰܝܠܰܗ ܬܪܶܐ ܚܱܝܶܘܷܢ: ܬܰܥܠܐ ܘܩܰܛܷܢ."
    latin_marked = "Këtwa ḥḏo qašto këtwayla tre ḥäyewën[[fn:1]]: taclo[[fn:2]] w qaṭën[[fn:3]]."

    marked, matched, total = align_serto_footnotes(serto, latin_marked, glossary)
    assert total == 3
    assert matched == 3
    assert "ܚܱܝܶܘܷܢ[[fn:1]]" in marked
    assert "ܬܰܥܠܐ[[fn:2]]" in marked
    assert "ܘܩܰܛܷܢ[[fn:3]]" in marked


def test_align_dutch_sentences_splits_cleanly() -> None:
    nl = "De vos ging weg. Hij zocht melk. De geit gaf hem antwoord."
    aligned = align_dutch_sentences(nl, 3, "read_test", 0)
    assert aligned == [
        "De vos ging weg.",
        "Hij zocht melk.",
        "De geit gaf hem antwoord.",
    ]


def test_enrich_reading_record_validates_audio_and_exercises() -> None:
    story = {
        "id": "read_01",
        "glossary": [
            {"num": 1, "surayt_serto": "ܬܰܥܠܐ", "surayt_lat": "taclo", "translation_nl": "vos"}
        ],
        "paragraphs": [
            {
                "serto": "ܐܘ ܬܰܥܠܐ ܐܰܙܙܶܗ.",
                "latin": "U taclo azze.",
                "latin_marked": "U taclo[[fn:1]] azze.",
                "nl": "De vos ging weg.",
                "audio_url": "https://textbook.surayt.com/files/29768.mp3",
            },
            {
                "serto": "ܠܐ ܐܰܙܙܶܗ.",
                "latin": "Lo azze.",
                "latin_marked": "Lo azze.",
                "nl": "Hij ging niet.",
                "audio_url": "https://evil.example.com/bad.mp3",
            },
        ],
        "exercises": [
            {
                "id": "ex_3_1_2_01",
                "items": [{"cells": ["1. Qay azza?", "ܩܰܝ ܐܰܙܙܰܗ؟"], "audio_candidates": []}],
            }
        ],
    }

    enriched, stats = enrich_reading_record(story)
    assert stats["fn_matched"] == 1
    assert stats["audio_verified"] == 1
    assert stats["exercises_enriched"] == 1
    assert enriched["paragraphs"][0]["audio_verified"] is True
    assert enriched["paragraphs"][1]["audio_verified"] is False
    assert enriched["paragraphs"][0]["sentences_nl"] == ["De vos ging weg."]
    assert "question_nl" in enriched["exercises"][0]["items"][0]
    assert "answer_nl" in enriched["exercises"][0]["items"][0]
    assert enriched["exercises"][0]["items"][0]["hint_paragraph_index"] == 0


def test_run_enrichment_uses_isolated_tmp_db(tmp_path: Path) -> None:
    seed_path = tmp_path / "seed.json"
    db_path = tmp_path / "test.db"

    seed_payload = {
        "reading_texts": [
            {
                "id": "read_01",
                "glossary": [
                    {
                        "num": 1,
                        "surayt_serto": "ܬܰܥܠܐ",
                        "surayt_lat": "taclo",
                        "translation_nl": "vos",
                    }
                ],
                "paragraphs": [
                    {
                        "serto": "ܐܘ ܬܰܥܠܐ ܐܰܙܙܶܗ.",
                        "latin": "U taclo azze.",
                        "latin_marked": "U taclo[[fn:1]] azze.",
                        "nl": "De vos ging weg.",
                        "audio_url": None,
                    }
                ],
                "exercises": [],
            }
        ]
    }
    seed_path.write_text(json.dumps(seed_payload), encoding="utf-8")

    conn = sqlite3.connect(str(db_path))
    conn.execute("CREATE TABLE app_meta (key TEXT PRIMARY KEY, value TEXT)")
    conn.execute("INSERT INTO app_meta VALUES ('content_version', '9')")
    conn.execute(
        "CREATE TABLE reading_texts (id TEXT PRIMARY KEY, paragraphs_json TEXT, exercises_json TEXT)"
    )
    conn.execute("INSERT INTO reading_texts VALUES ('read_01', '[]', '[]')")
    conn.commit()
    conn.close()

    summary = run_enrichment(seed_path, db_path, new_content_version="10")
    assert summary["stories"] == 1
    assert summary["fn_matched"] == 1

    conn = sqlite3.connect(str(db_path))
    ver = conn.execute("SELECT value FROM app_meta WHERE key = 'content_version'").fetchone()[0]
    paras = json.loads(
        conn.execute("SELECT paragraphs_json FROM reading_texts WHERE id = 'read_01'").fetchone()[0]
    )
    conn.close()
    assert ver == "10"
    assert "ܬܰܥܠܐ[[fn:1]]" in paras[0]["serto_marked"]
