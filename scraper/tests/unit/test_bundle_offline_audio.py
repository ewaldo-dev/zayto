import asyncio
import json
import sqlite3
from pathlib import Path

import pytest

from bundle_offline_audio import bundle_audio, extract_unique_audio_map
from core.url_security import safe_cache_filename, validate_surayt_url


@pytest.mark.unit
def test_bundle_audio_stages_cached_mp3s_and_writes_manifest(tmp_path: Path) -> None:
    seed_path = tmp_path / "surayt_seed.json"
    seed_data = {
        "words": [
            {"id": "w1", "audio_url": "https://textbook.surayt.com/files/1001.mp3"},
            {"id": "w2", "audio_url": "https://textbook.surayt.com/files/1002.mp3"},
            {"id": "w3", "audio_url": "https://textbook.surayt.com/files/1001.mp3"},
            {"id": "w4", "audio_url": ""},
        ],
        "sentences": [
            {"id": "s1", "audio_url": "https://textbook.surayt.com/files/2001.mp3"},
        ],
        "alphabet_letters": [
            {
                "id": "alpha_01_a",
                "audio_url": "https://textbook.surayt.com/files/3001.mp3",
                "examples": [{"audio_url": "https://textbook.surayt.com/files/3002.mp3"}],
                "begadkefat_examples": [
                    {"audio_url": "https://textbook.surayt.com/files/3003.mp3"}
                ],
            }
        ],
        "alphabet_vowels": [
            {
                "id": "vowel_01",
                "audio_url": "https://textbook.surayt.com/files/4001.mp3",
                "examples": [{"audio_url": "https://textbook.surayt.com/files/4002.mp3"}],
            }
        ],
        "reading_texts": [
            {
                "id": "read_3_1",
                "paragraphs": [{"audio_url": "https://textbook.surayt.com/files/5001.mp3"}],
            }
        ],
        "culture_notes": [
            {
                "id": "cult_1_8_4",
                "audio_candidates": ["https://textbook.surayt.com/files/6001.mp3"],
            }
        ],
    }
    seed_path.write_text(json.dumps(seed_data), encoding="utf-8")

    expected_files = [
        "1001.mp3",
        "1002.mp3",
        "2001.mp3",
        "3001.mp3",
        "3002.mp3",
        "3003.mp3",
        "4001.mp3",
        "4002.mp3",
        "5001.mp3",
        "6001.mp3",
    ]
    url_map = extract_unique_audio_map(seed_path)
    assert list(url_map.keys()) == expected_files

    cache_dir = tmp_path / "cache"
    cache_dir.mkdir()
    for name in url_map:
        (cache_dir / name).write_bytes(b"ID3" + b"\x00" * 128)

    out_dir = tmp_path / "android_assets_audio"
    manifest_path = tmp_path / "bundledAudioManifest.json"

    staged = asyncio.run(
        bundle_audio(
            seed_path=seed_path,
            cache_dir=cache_dir,
            out_dir=out_dir,
            manifest_path=manifest_path,
        )
    )

    assert staged == expected_files
    for name in staged:
        assert (out_dir / name).exists()
        assert (out_dir / name).stat().st_size > 0

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    assert manifest == {
        "bundled": True,
        "files": expected_files,
    }


@pytest.mark.unit
def test_extract_unique_audio_map_merges_enriched_db_audio_urls(tmp_path: Path) -> None:
    seed_path = tmp_path / "seed.json"
    seed_path.write_text(
        json.dumps({"words": [{"audio_url": "https://textbook.surayt.com/files/1001.mp3"}]}),
        encoding="utf-8",
    )
    db_path = tmp_path / "surayt.db"
    conn = sqlite3.connect(str(db_path))
    conn.execute("CREATE TABLE words (audio_url TEXT)")
    conn.execute("CREATE TABLE sentences (audio_url TEXT)")
    conn.execute("INSERT INTO words VALUES ('https://textbook.surayt.com/en/files/9001.mp3')")
    conn.execute("INSERT INTO sentences VALUES ('https://textbook.surayt.com/en/files/9002.mp3')")
    conn.commit()
    conn.close()

    url_map = extract_unique_audio_map(seed_path, db_path=db_path)
    assert set(url_map.keys()) == {"1001.mp3", "9001.mp3", "9002.mp3"}


@pytest.mark.unit
def test_all_active_lesson_words_in_bundled_db_are_in_offline_audio_map() -> None:
    scraper_root = Path(__file__).resolve().parents[2]
    seed_path = scraper_root / "surayt_seed.json"
    db_path = scraper_root.parent / "mobile" / "assets" / "database" / "surayt.db"
    if not seed_path.exists() or not db_path.exists():
        pytest.skip("Bundled surayt_seed.json or surayt.db not present")

    url_map = extract_unique_audio_map(seed_path, db_path=db_path)
    assert "16205.mp3" in url_map

    conn = sqlite3.connect(f"file:{db_path.as_posix()}?mode=ro", uri=True)
    try:
        rows = conn.execute(
            """
            SELECT DISTINCT w.id, w.audio_url
            FROM words w
            JOIN lesson_words lw ON lw.word_id = w.id
            """
        ).fetchall()
    finally:
        conn.close()

    assert len(rows) > 0
    missing: list[tuple[str, str | None]] = []
    for word_id, raw_url in rows:
        safe_url = validate_surayt_url(raw_url)
        if not safe_url:
            missing.append((word_id, raw_url))
            continue
        try:
            filename = safe_cache_filename(safe_url)
        except ValueError:
            missing.append((word_id, raw_url))
            continue
        if filename not in url_map:
            missing.append((word_id, raw_url))

    assert missing == [], f"Active lesson words missing from offline audio bundle: {missing[:10]}"
