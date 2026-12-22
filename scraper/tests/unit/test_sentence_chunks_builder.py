import json
import sqlite3
from pathlib import Path

from processors.sentence_chunks_builder import (
    build_sentence_chunks,
    rebuild_sentence_chunks,
)


def test_proclitic_chunking_strips_punctuation_and_initial_cap():
    chunks = build_sentence_chunks(
        "s_test_1",
        "ܐܘ ܐܰܪܫܝܬܰܟܬ ܪܫܷܡܠܶܗ ܦܠܰܢ ܕܒܰܝܬܐ ܐܰܠܠܶܗ.",
        "U aršitakt ršëmle plan d bayto alle.",
    )
    assert chunks is not None
    assert len(chunks) == 5
    # First chunk lowercases non-proper-noun "U" -> "u" and attaches proclitic
    assert chunks[0] == {"serto": "ܐܘ ܐܰܪܫܝܬܰܟܬ", "latin": "u aršitakt"}
    assert chunks[3] == {"serto": "ܕܒܰܝܬܐ", "latin": "d bayto"}
    # Final chunk strips trailing period
    assert chunks[4] == {"serto": "ܐܰܠܠܶܗ", "latin": "alle"}


def test_preserves_proper_noun_capitalization_on_chunk_zero():
    chunks = build_sentence_chunks(
        "s_test_2",
        "ܣܰܪܐ ܟܳܝܰܬܘܐ ܒܒܰܝܬܐ.",
        "Saro koyatwo b bayto.",
    )
    assert chunks is not None
    assert chunks[0]["latin"] == "Saro"
    assert chunks[2]["latin"] == "b bayto"


def test_strips_speaker_prefix_on_both_scripts():
    chunks = build_sentence_chunks(
        "s_test_3",
        "ܓܰܒܪܝـܝܶܠ: ܬܰܘܕܝ، ܝܰܘܡܐ ܒܰܣܝܡܐ.",
        "Mḥašwoniṯo: Tawdi, yawmo basimo.",
    )
    assert chunks is not None
    assert [c["latin"] for c in chunks] == ["tawdi", "yawmo", "basimo"]


def test_rejects_two_chunk_sentences_for_d2():
    # 2-chunk sentences stay D1-only (dialogue_listen)
    chunks = build_sentence_chunks(
        "s_test_short",
        "ܓ݂ܰܠܰܒܶܐ ܛܰܘܘܐ.",
        "Ġalabe ṭawwo.",
    )
    assert chunks is None


def test_declarative_override_applied():
    chunks = build_sentence_chunks(
        "s_u04_029e4c9994",
        "ܐܝܩܰܪܬ݂ܐ ܕܒܶܐ ܒܪܰܗܷܡ.",
        "Iqarṯo d Be Brahëm.",
    )
    assert chunks is not None
    assert len(chunks) == 3
    assert chunks[0]["latin"] == "iqarṯo"
    assert chunks[2]["latin"] == "Brahëm"


def test_rebuild_sentence_chunks_on_tmp_db(tmp_path: Path):
    db_path = tmp_path / "test.db"
    conn = sqlite3.connect(str(db_path))
    conn.executescript(
        """
        CREATE TABLE sentences (
            id TEXT PRIMARY KEY,
            sentence_kind TEXT,
            audio_url TEXT,
            surayt_serto TEXT,
            surayt_lat TEXT
        );
        INSERT INTO sentences VALUES
            ('s1', 'conversation', '1.mp3', 'ܗܰܬ ܡܰܝܟܐ ܟܳܐܬ݂ܰܬ؟', 'Hat mayko koṯat?'),
            ('s2', 'narrative', '2.mp3', 'ܗܰܬ ܡܰܝܟܐ ܟܳܐܬ݂ܰܬ؟', 'Hat mayko koṯat?'),
            ('s3', 'conversation', '3.mp3', 'ܓ݂ܰܠܰܒܶܐ ܛܰܘܘܐ.', 'Ġalabe ṭawwo.');
        """
    )
    conn.commit()
    conn.close()

    stats = rebuild_sentence_chunks(db_path)
    assert stats["populated"] == 1

    conn = sqlite3.connect(str(db_path))
    rows = dict(conn.execute("SELECT id, build_chunks_json FROM sentences").fetchall())
    conn.close()

    parsed = json.loads(rows["s1"])
    assert len(parsed) == 3
    assert parsed[0]["latin"] == "hat"
    assert parsed[2]["latin"] == "koṯat"
    assert rows["s2"] is None
    assert rows["s3"] is None
