import sqlite3
from pathlib import Path

from processors.sentence_batch_aligner import run_phase2_alignment


def _create_fixture_db(db_path: Path) -> None:
    conn = sqlite3.connect(str(db_path))
    conn.executescript(
        """
        CREATE TABLE app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
        INSERT INTO app_meta VALUES ('content_version', '25');

        CREATE TABLE lessons (
            id TEXT PRIMARY KEY,
            order_index INTEGER NOT NULL,
            title_nl TEXT NOT NULL,
            description_nl TEXT NOT NULL
        );
        INSERT INTO lessons VALUES
            ('lesson_03_slomo', 1, 'Hallo & bedankt', 'Old desc'),
            ('lesson_03c_kennismaken', 9, 'Op straat & kennismaken', 'Old desc c'),
            ('lesson_06_bayto', 4, 'In en om het huis', 'Old bayto desc');

        CREATE TABLE words (
            id TEXT PRIMARY KEY,
            lesson_id TEXT,
            surayt_lat TEXT NOT NULL,
            surayt_lat_search TEXT NOT NULL,
            priority_tier INTEGER NOT NULL DEFAULT 2
        );
        INSERT INTO words VALUES
            ('w_u03_awwomev_35339a', 'lesson_03c_kennismaken', 'ṭawwo(m.ev.)', 'tawwo', 1),
            ('w_u03_ste', 'lesson_03_slomo', 'ste', 'ste', 1),
            ('w_u03_harke', 'lesson_03_slomo', 'harke', 'harke', 1),
            ('w_u03_c_only', 'lesson_03c_kennismaken', 'kocowadno', 'kocowadno', 2);

        CREATE TABLE lesson_words (
            lesson_id TEXT NOT NULL,
            word_id TEXT NOT NULL,
            source_section TEXT,
            context_translation_nl TEXT,
            order_index INTEGER NOT NULL DEFAULT 1000,
            PRIMARY KEY (lesson_id, word_id)
        );
        INSERT INTO lesson_words VALUES
            ('lesson_03c_kennismaken', 'w_u03_awwomev_35339a', '1.3', NULL, 10),
            ('lesson_03_slomo', 'w_u03_ste', '1.3', NULL, 1),
            ('lesson_03_slomo', 'w_u03_harke', '1.3', NULL, 2),
            ('lesson_03c_kennismaken', 'w_u03_c_only', '1.3', NULL, 11);

        CREATE TABLE sentences (
            id TEXT PRIMARY KEY,
            lesson_id TEXT,
            sentence_kind TEXT NOT NULL DEFAULT 'conversation',
            audio_url TEXT,
            surayt_serto TEXT NOT NULL,
            surayt_lat TEXT NOT NULL,
            word_tokens_json TEXT NOT NULL DEFAULT '[]'
        );
        INSERT INTO sentences VALUES
            (
                's_stays_3a',
                'lesson_03_slomo',
                'conversation',
                '1.mp3',
                'ܐܘ ܓܰܒܪܝـܝܶܠ ܣܬܶܐ ܛܰܘܘܐ ܝܐ.',
                'U Gabriyel ste ṭawwo yo.',
                '["u","gabriyel","ste","tawwo","yo"]'
            ),
            (
                's_moves_3c',
                'lesson_03_slomo',
                'conversation',
                '2.mp3',
                'ܐܳܢܐ ܟܳܥܳܘܰܕܢܐ ܗܰܪܟܶܐ.',
                'Ono kocowadno harke.',
                '["ono","kocowadno","harke"]'
            );
        """
    )
    conn.commit()
    conn.close()


def test_phase2_alignment_is_idempotent_and_applies_2a1_2a3_2c2(tmp_path: Path):
    db_path = tmp_path / "phase2.db"
    _create_fixture_db(db_path)

    stats = run_phase2_alignment(db_path, bump_version=True)
    assert stats["moved_words"] == 1
    assert stats["updated_titles"] >= 1
    assert stats["reassigned_sentences"] == 1
    assert stats["chunks_populated"] == 2

    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    bayto = conn.execute("SELECT title_nl FROM lessons WHERE id = 'lesson_06_bayto'").fetchone()
    assert bayto["title_nl"] == "Een huis bouwen"

    lw_tawwo = conn.execute(
        "SELECT lesson_id FROM lesson_words WHERE word_id = 'w_u03_awwomev_35339a'"
    ).fetchall()
    assert [r["lesson_id"] for r in lw_tawwo] == ["lesson_03_slomo"]

    s_stays = conn.execute("SELECT lesson_id FROM sentences WHERE id = 's_stays_3a'").fetchone()
    s_moves = conn.execute("SELECT lesson_id FROM sentences WHERE id = 's_moves_3c'").fetchone()
    assert s_stays["lesson_id"] == "lesson_03_slomo"
    assert s_moves["lesson_id"] == "lesson_03c_kennismaken"

    ver = conn.execute("SELECT value FROM app_meta WHERE key = 'content_version'").fetchone()
    assert ver["value"] == "26"
    conn.close()

    # Running a second time without bump_version is a clean no-op
    stats2 = run_phase2_alignment(db_path, bump_version=False)
    assert stats2["moved_words"] == 0
    assert stats2["updated_titles"] == 0
    assert stats2["reassigned_sentences"] == 0


def test_apply_early_word_moves_handles_null_lesson_id_and_multiple_siblings(tmp_path: Path):
    from processors.sentence_batch_aligner import _apply_early_word_moves

    db_path = tmp_path / "phase2_null_siblings.db"
    _create_fixture_db(db_path)
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    try:
        conn.execute(
            "INSERT INTO lessons VALUES ('lesson_03b_familie', 8, 'Familie', 'Old desc b')"
        )
        # Case 1: word already in target, but words.lesson_id is NULL
        conn.execute(
            "INSERT INTO lesson_words VALUES "
            "('lesson_03_slomo', 'w_u03_awwomev_35339a', '1.3', NULL, 5)"
        )
        conn.execute("UPDATE words SET lesson_id = NULL WHERE id = 'w_u03_awwomev_35339a'")
        _apply_early_word_moves(conn)
        word_row = conn.execute(
            "SELECT lesson_id FROM words WHERE id = 'w_u03_awwomev_35339a'"
        ).fetchone()
        assert word_row["lesson_id"] == "lesson_03_slomo"

        # Case 2: word NOT in target, linked to TWO siblings in the same family
        conn.execute("DELETE FROM lesson_words WHERE word_id = 'w_u03_awwomev_35339a'")
        conn.execute(
            "INSERT INTO lesson_words VALUES "
            "('lesson_03b_familie', 'w_u03_awwomev_35339a', '1.3b', 'ctx b', 1), "
            "('lesson_03c_kennismaken', 'w_u03_awwomev_35339a', '1.3c', 'ctx c', 2)"
        )
        moved = _apply_early_word_moves(conn)
        assert moved == 1
        lw_rows = conn.execute(
            "SELECT lesson_id FROM lesson_words WHERE word_id = 'w_u03_awwomev_35339a'"
        ).fetchall()
        assert [r["lesson_id"] for r in lw_rows] == ["lesson_03_slomo"]
    finally:
        conn.close()


def test_phase2_alignment_bumps_version_when_only_sentence_words_change(tmp_path: Path):
    db_path = tmp_path / "phase2_sw_diff.db"
    _create_fixture_db(db_path)

    # First run brings everything into sync and bumps 25 -> 26
    run_phase2_alignment(db_path, bump_version=True)

    # Mutate sentence_words directly so only sentence_words differs on the next run
    conn = sqlite3.connect(str(db_path))
    conn.execute("DELETE FROM sentence_words")
    conn.commit()
    conn.close()

    stats = run_phase2_alignment(db_path, bump_version=True)
    assert stats["moved_words"] == 0
    assert stats["updated_titles"] == 0
    assert stats["reassigned_sentences"] == 0
    assert stats["chunks_updated"] == 0
    assert stats["sentence_words_changed"] == 1

    conn = sqlite3.connect(str(db_path))
    ver = conn.execute("SELECT value FROM app_meta WHERE key = 'content_version'").fetchone()
    conn.close()
    assert ver[0] == "27"
