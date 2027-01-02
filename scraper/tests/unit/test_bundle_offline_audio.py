import asyncio
import json
import os
import shutil
import sqlite3
import subprocess
from pathlib import Path

import pytest

import bundle_offline_audio as boa
from bundle_offline_audio import bundle_audio, extract_unique_audio_map, transcode_speech_mp3
from core.url_security import is_valid_mp3_bytes, safe_cache_filename, validate_surayt_url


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
            transcode=False,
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
            WHERE w.audio_url IS NOT NULL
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


@pytest.mark.unit
def test_transcode_speech_mp3_invokes_deterministic_ffmpeg_and_replaces_atomically(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    src = tmp_path / "src.mp3"
    dst = tmp_path / "out" / "1001.mp3"
    dst.parent.mkdir()
    src.write_bytes(b"ID3" + b"\x00" * 1024)
    captured_cmd: list[str] = []
    captured_kwargs: dict[str, object] = {}

    def fake_run(cmd: list[str], **kwargs: object) -> subprocess.CompletedProcess[str]:
        captured_cmd.extend(cmd)
        captured_kwargs.update(kwargs)
        tmp_path_out = Path(cmd[-1])
        # MPEG-2 Layer III sync bytes (0xFF 0xF3) matching 24 kHz without ID3 header
        tmp_path_out.write_bytes(b"\xff\xf3" + b"\x84\xc0" + b"\x00" * 256)
        return subprocess.CompletedProcess(cmd, 0, stdout="", stderr="")

    monkeypatch.setattr(subprocess, "run", fake_run)

    was_transcoded = transcode_speech_mp3(
        src,
        dst,
        ffmpeg_bin="ffmpeg",
        bitrate_kbps=64,
        sample_rate_hz=24000,
    )

    assert was_transcoded is True
    assert dst.exists()
    assert dst.read_bytes()[:2] == b"\xff\xf3"
    assert not dst.with_suffix(".mp3.tmp").exists()
    assert captured_kwargs.get("capture_output") is True
    assert captured_kwargs.get("text") is True
    assert captured_kwargs.get("errors") == "replace"

    expected_pairs = [
        ("-protocol_whitelist", "file"),
        ("-map_metadata", "-1"),
        ("-id3v2_version", "0"),
        ("-fflags", "+bitexact"),
        ("-flags:a", "+bitexact"),
        ("-threads", "1"),
        ("-ac", "1"),
        ("-ar", "24000"),
        ("-b:a", "64k"),
    ]
    for flag, value in expected_pairs:
        idx = captured_cmd.index(flag)
        assert captured_cmd[idx + 1] == value

    # Explicit -f mp3 right before the .mp3.tmp output path
    assert captured_cmd[-3:-1] == ["-f", "mp3"]
    assert captured_cmd[-1].endswith(".mp3.tmp")


@pytest.mark.unit
def test_transcode_speech_mp3_keeps_source_when_transcode_not_smaller(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    src = tmp_path / "src.mp3"
    dst = tmp_path / "out" / "1001.mp3"
    dst.parent.mkdir()
    src_bytes = b"\xff\xf3" + b"\x84\xc0" + b"\x01" * 200
    src.write_bytes(src_bytes)

    def fake_run(cmd: list[str], **_kwargs: object) -> subprocess.CompletedProcess[str]:
        Path(cmd[-1]).write_bytes(b"\xff\xf3" + b"\x84\xc0" + b"\x02" * 500)
        return subprocess.CompletedProcess(cmd, 0, stdout="", stderr="")

    monkeypatch.setattr(subprocess, "run", fake_run)

    was_transcoded = transcode_speech_mp3(src, dst, ffmpeg_bin="ffmpeg")

    assert was_transcoded is False
    assert dst.read_bytes() == src_bytes
    assert not dst.with_suffix(".mp3.tmp").exists()


@pytest.mark.unit
@pytest.mark.parametrize("payload", [b"", b"NOTMP3" + b"\x00" * 256])
def test_transcode_speech_mp3_rejects_empty_or_invalid_output_on_zero_exit(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, payload: bytes
) -> None:
    src = tmp_path / "src.mp3"
    dst = tmp_path / "out" / "1001.mp3"
    dst.parent.mkdir()
    src.write_bytes(b"ID3" + b"\x00" * 512)

    def fake_run(cmd: list[str], **_kwargs: object) -> subprocess.CompletedProcess[str]:
        Path(cmd[-1]).write_bytes(payload)
        return subprocess.CompletedProcess(cmd, 0, stdout="", stderr="")

    monkeypatch.setattr(subprocess, "run", fake_run)

    with pytest.raises(RuntimeError, match="empty or invalid MP3 output"):
        transcode_speech_mp3(src, dst, ffmpeg_bin="ffmpeg")

    assert not dst.exists()
    assert not dst.with_suffix(".mp3.tmp").exists()


@pytest.mark.unit
def test_bundle_audio_fails_fast_with_urls_when_downloads_fail(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    seed_path = tmp_path / "seed.json"
    seed_path.write_text(
        json.dumps(
            {
                "words": [
                    {"audio_url": "https://textbook.surayt.com/files/1001.mp3"},
                    {"audio_url": "https://textbook.surayt.com/files/1002.mp3"},
                ]
            }
        ),
        encoding="utf-8",
    )
    cache_dir = tmp_path / "cache"
    out_dir = tmp_path / "out"
    manifest_path = tmp_path / "bundledAudioManifest.json"

    async def fake_download(self: object, client: object, url: str, dest: Path) -> None:
        return None

    ffmpeg_calls: list[list[str]] = []

    def fake_run(cmd: list[str], **_kwargs: object) -> subprocess.CompletedProcess[str]:
        ffmpeg_calls.append(cmd)
        raise AssertionError("ffmpeg must not run when downloads fail")

    monkeypatch.setattr(boa.AsyncAudioClient, "download_to_file", fake_download)
    monkeypatch.setattr(shutil, "which", lambda _name: "ffmpeg")
    monkeypatch.setattr(subprocess, "run", fake_run)

    with pytest.raises(RuntimeError, match="Failed to download 2 of 2") as exc_info:
        asyncio.run(
            bundle_audio(
                seed_path=seed_path,
                cache_dir=cache_dir,
                out_dir=out_dir,
                manifest_path=manifest_path,
                transcode=True,
            )
        )

    message = str(exc_info.value)
    assert "1001.mp3 (https://textbook.surayt.com/files/1001.mp3)" in message
    assert "1002.mp3 (https://textbook.surayt.com/files/1002.mp3)" in message
    assert ffmpeg_calls == []
    assert not manifest_path.exists()


@pytest.mark.unit
def test_bundle_audio_raises_when_ffmpeg_missing(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    seed_path = tmp_path / "seed.json"
    seed_path.write_text(
        json.dumps({"words": [{"audio_url": "https://textbook.surayt.com/files/1001.mp3"}]}),
        encoding="utf-8",
    )
    cache_dir = tmp_path / "cache"
    cache_dir.mkdir()
    (cache_dir / "1001.mp3").write_bytes(b"ID3" + b"\x00" * 512)
    out_dir = tmp_path / "out"
    manifest_path = tmp_path / "bundledAudioManifest.json"

    monkeypatch.setattr(shutil, "which", lambda _name: None)

    with pytest.raises(RuntimeError, match="ffmpeg is required"):
        asyncio.run(
            bundle_audio(
                seed_path=seed_path,
                cache_dir=cache_dir,
                out_dir=out_dir,
                manifest_path=manifest_path,
                transcode=True,
            )
        )

    assert not manifest_path.exists()


@pytest.mark.unit
def test_bundle_audio_cleans_stale_tmp_handles_timeout_and_fail_fast(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    seed_path = tmp_path / "seed.json"
    words = [{"audio_url": f"https://textbook.surayt.com/files/{2000 + i}.mp3"} for i in range(10)]
    seed_path.write_text(json.dumps({"words": words}), encoding="utf-8")

    cache_dir = tmp_path / "cache"
    cache_dir.mkdir()
    for i in range(10):
        (cache_dir / f"{2000 + i}.mp3").write_bytes(b"ID3" + b"\x00" * 512)

    out_dir = tmp_path / "out"
    out_dir.mkdir()
    stale_tmp = out_dir / "stale.mp3.tmp"
    stale_tmp.write_bytes(b"partial")
    manifest_path = tmp_path / "bundledAudioManifest.json"

    calls = 0

    def fake_run(cmd: list[str], **_kwargs: object) -> subprocess.CompletedProcess[str]:
        nonlocal calls
        calls += 1
        Path(cmd[-1]).write_bytes(b"partial")
        if calls == 1:
            raise subprocess.TimeoutExpired(cmd=cmd, timeout=30)
        return subprocess.CompletedProcess(cmd, 1, stdout="", stderr="simulated encode error")

    monkeypatch.setattr(shutil, "which", lambda _name: "ffmpeg")
    monkeypatch.setattr(boa, "MAX_TRANSCODE_FAILURES", 3)
    monkeypatch.setattr(subprocess, "run", fake_run)

    with pytest.raises(RuntimeError, match="simulated encode error") as exc_info:
        asyncio.run(
            bundle_audio(
                seed_path=seed_path,
                cache_dir=cache_dir,
                out_dir=out_dir,
                manifest_path=manifest_path,
                transcode=True,
                encode_workers=1,
            )
        )

    assert "timed out" in str(exc_info.value)
    assert calls < 10
    assert calls == 3
    assert not stale_tmp.exists()
    assert list(out_dir.glob("*.tmp")) == []
    assert not manifest_path.exists()


@pytest.mark.unit
def test_transcode_speech_mp3_real_ffmpeg_determinism(tmp_path: Path) -> None:
    ffmpeg_bin = shutil.which("ffmpeg")
    ffprobe_bin = shutil.which("ffprobe")
    if not ffmpeg_bin or not ffprobe_bin:
        if os.environ.get("CI"):
            pytest.fail("ffmpeg/ffprobe must be installed in CI for real determinism test")
        pytest.skip("ffmpeg/ffprobe not installed locally")

    src = tmp_path / "tone_stereo_192k.mp3"
    subprocess.run(  # noqa: S603
        [
            ffmpeg_bin,
            "-nostdin",
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=440:duration=0.25",
            "-ac",
            "2",
            "-ar",
            "44100",
            "-c:a",
            "libmp3lame",
            "-b:a",
            "192k",
            str(src),
        ],
        check=True,
    )
    src_bytes_before = src.read_bytes()

    dst1 = tmp_path / "out1.mp3"
    dst2 = tmp_path / "out2.mp3"
    assert (
        transcode_speech_mp3(
            src, dst1, ffmpeg_bin=ffmpeg_bin, bitrate_kbps=64, sample_rate_hz=24000
        )
        is True
    )
    assert (
        transcode_speech_mp3(
            src, dst2, ffmpeg_bin=ffmpeg_bin, bitrate_kbps=64, sample_rate_hz=24000
        )
        is True
    )

    out1 = dst1.read_bytes()
    out2 = dst2.read_bytes()
    assert is_valid_mp3_bytes(out1)
    assert out1[:2] == b"\xff\xf3"
    assert out1 == out2
    assert src.read_bytes() == src_bytes_before

    probe = subprocess.run(  # noqa: S603
        [
            ffprobe_bin,
            "-v",
            "error",
            "-select_streams",
            "a:0",
            "-show_entries",
            "stream=channels,sample_rate",
            "-of",
            "json",
            str(dst1),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    stream = json.loads(probe.stdout)["streams"][0]
    assert int(stream["channels"]) == 1
    assert int(stream["sample_rate"]) == 24000


@pytest.mark.unit
@pytest.mark.parametrize(
    ("bitrate_kbps", "sample_rate_hz"),
    [(0, 24000), (-64, 24000), (64, 0), (64, -1)],
)
def test_bundle_audio_rejects_non_positive_encode_params(
    tmp_path: Path, bitrate_kbps: int, sample_rate_hz: int
) -> None:
    seed_path = tmp_path / "seed.json"
    seed_path.write_text(
        json.dumps({"words": [{"audio_url": "https://textbook.surayt.com/files/1001.mp3"}]}),
        encoding="utf-8",
    )
    with pytest.raises(ValueError, match="must be > 0"):
        asyncio.run(
            bundle_audio(
                seed_path=seed_path,
                cache_dir=tmp_path / "cache",
                out_dir=tmp_path / "out",
                manifest_path=tmp_path / "manifest.json",
                transcode=True,
                bitrate_kbps=bitrate_kbps,
                sample_rate_hz=sample_rate_hz,
            )
        )


@pytest.mark.unit
def test_bundle_audio_transcode_cache_hit_no_regression_and_invalidation(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    seed_path = tmp_path / "seed.json"
    seed_path.write_text(
        json.dumps(
            {
                "words": [
                    {"audio_url": "https://textbook.surayt.com/files/1001.mp3"},
                    {"audio_url": "https://textbook.surayt.com/files/1002.mp3"},
                ]
            }
        ),
        encoding="utf-8",
    )
    cache_dir = tmp_path / "cache"
    cache_dir.mkdir()
    src1 = cache_dir / "1001.mp3"
    src2 = cache_dir / "1002.mp3"
    src1.write_bytes(b"ID3" + b"\x01" * 1024)
    src2.write_bytes(b"\xff\xf3" + b"\x84\xc0" + b"\x02" * 200)

    old_profile_dir = cache_dir / "_transcoded_c1_ar16000_b32k"
    old_profile_dir.mkdir()
    (old_profile_dir / "1001.mp3").write_bytes(b"old")

    out_dir = tmp_path / "out"
    out_dir.mkdir()
    stale_mp3 = out_dir / "9999.mp3"
    stale_mp3.write_bytes(b"ID3" + b"\x00" * 256)
    manifest_path = tmp_path / "bundledAudioManifest.json"

    calls: list[str] = []

    def fake_run(cmd: list[str], **_kwargs: object) -> subprocess.CompletedProcess[str]:
        tmp_out = Path(cmd[-1])
        calls.append(tmp_out.name)
        if tmp_out.name.startswith("1001"):
            tmp_out.write_bytes(b"\xff\xf3" + b"\x84\xc0" + b"\x03" * 256)
        else:
            # Larger than src2 -> triggers no-size-regression path
            tmp_out.write_bytes(b"\xff\xf3" + b"\x84\xc0" + b"\x04" * 600)
        return subprocess.CompletedProcess(cmd, 0, stdout="", stderr="")

    monkeypatch.setattr(shutil, "which", lambda _name: "ffmpeg")
    monkeypatch.setattr(subprocess, "run", fake_run)

    # First run: transcodes both, removes stale MP3 and old profile dir
    staged = asyncio.run(
        bundle_audio(
            seed_path=seed_path,
            cache_dir=cache_dir,
            out_dir=out_dir,
            manifest_path=manifest_path,
            transcode=True,
            encode_workers=1,
        )
    )
    assert staged == ["1001.mp3", "1002.mp3"]
    assert len(calls) == 2
    assert not stale_mp3.exists()
    assert not old_profile_dir.exists()

    profile_dir = cache_dir / "_transcoded_c1_ar24000_b64k"
    assert (profile_dir / "1001.mp3").is_file()
    assert not (profile_dir / "1002.mp3").exists()
    index = json.loads((profile_dir / "index.json").read_text(encoding="utf-8"))
    assert index["1001.mp3"]["was_transcoded"] is True
    assert index["1002.mp3"]["was_transcoded"] is False

    # Second run: 0 ffmpeg calls (cache hits)
    calls.clear()
    asyncio.run(
        bundle_audio(
            seed_path=seed_path,
            cache_dir=cache_dir,
            out_dir=out_dir,
            manifest_path=manifest_path,
            transcode=True,
            encode_workers=1,
        )
    )
    assert calls == []
    assert (out_dir / "1002.mp3").read_bytes() == src2.read_bytes()

    # Corrupt index.json -> clean rebuild
    (profile_dir / "index.json").write_text("{not valid json", encoding="utf-8")
    calls.clear()
    asyncio.run(
        bundle_audio(
            seed_path=seed_path,
            cache_dir=cache_dir,
            out_dir=out_dir,
            manifest_path=manifest_path,
            transcode=True,
            encode_workers=1,
        )
    )
    assert len(calls) == 2

    # Source file modified -> cache invalidated for 1001.mp3 only
    calls.clear()
    src1.write_bytes(b"ID3" + b"\x09" * 1024)
    asyncio.run(
        bundle_audio(
            seed_path=seed_path,
            cache_dir=cache_dir,
            out_dir=out_dir,
            manifest_path=manifest_path,
            transcode=True,
            encode_workers=1,
        )
    )
    assert calls == ["1001.mp3.tmp"]


@pytest.mark.unit
def test_bundle_audio_skips_transcode_cache_when_no_transcode(tmp_path: Path) -> None:
    seed_path = tmp_path / "seed.json"
    seed_path.write_text(
        json.dumps({"words": [{"audio_url": "https://textbook.surayt.com/files/1001.mp3"}]}),
        encoding="utf-8",
    )
    cache_dir = tmp_path / "cache"
    cache_dir.mkdir()
    (cache_dir / "1001.mp3").write_bytes(b"ID3" + b"\x00" * 256)
    out_dir = tmp_path / "out"
    manifest_path = tmp_path / "manifest.json"

    asyncio.run(
        bundle_audio(
            seed_path=seed_path,
            cache_dir=cache_dir,
            out_dir=out_dir,
            manifest_path=manifest_path,
            transcode=False,
        )
    )
    assert [p for p in cache_dir.iterdir() if p.name.startswith("_transcoded_")] == []


@pytest.mark.unit
def test_bundle_audio_corrupt_cached_mp3_triggers_retranscode(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    seed_path = tmp_path / "seed.json"
    seed_path.write_text(
        json.dumps({"words": [{"audio_url": "https://textbook.surayt.com/files/1001.mp3"}]}),
        encoding="utf-8",
    )
    cache_dir = tmp_path / "cache"
    cache_dir.mkdir()
    (cache_dir / "1001.mp3").write_bytes(b"ID3" + b"\x01" * 1024)
    out_dir = tmp_path / "out"
    manifest_path = tmp_path / "manifest.json"

    calls = 0

    def fake_run(cmd: list[str], **_kwargs: object) -> subprocess.CompletedProcess[str]:
        nonlocal calls
        calls += 1
        Path(cmd[-1]).write_bytes(b"\xff\xf3" + b"\x84\xc0" + b"\x03" * 256)
        return subprocess.CompletedProcess(cmd, 0, stdout="", stderr="")

    monkeypatch.setattr(shutil, "which", lambda _name: "ffmpeg")
    monkeypatch.setattr(subprocess, "run", fake_run)

    asyncio.run(
        bundle_audio(
            seed_path=seed_path,
            cache_dir=cache_dir,
            out_dir=out_dir,
            manifest_path=manifest_path,
            transcode=True,
            encode_workers=1,
        )
    )
    assert calls == 1

    # Corrupt cached transcoded MP3 -> must re-transcode instead of staging corrupt file
    cached_mp3 = cache_dir / "_transcoded_c1_ar24000_b64k" / "1001.mp3"
    cached_mp3.write_bytes(b"BAD" + b"\x00" * 256)

    asyncio.run(
        bundle_audio(
            seed_path=seed_path,
            cache_dir=cache_dir,
            out_dir=out_dir,
            manifest_path=manifest_path,
            transcode=True,
            encode_workers=1,
        )
    )
    assert calls == 2
    assert (out_dir / "1001.mp3").read_bytes()[:2] == b"\xff\xf3"
