"""
Downloads and stages all unique Surayt pronunciation MP3 files from surayt_seed.json
into an Android APK assets directory and emits a JSON manifest for offline playback.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import shutil
import sqlite3
import subprocess
import sys
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import httpx

SCRAPER_ROOT = Path(__file__).resolve().parent
if str(SCRAPER_ROOT) not in sys.path:
    sys.path.insert(0, str(SCRAPER_ROOT))

from core.audio_client import AsyncAudioClient  # noqa: E402
from core.url_security import (  # noqa: E402
    is_valid_mp3_bytes,
    resolve_contained_path,
    safe_cache_filename,
    validate_surayt_url,
)

DEFAULT_AUDIO_BITRATE_KBPS = 64
DEFAULT_AUDIO_SAMPLE_RATE_HZ = 24000
DEFAULT_AUDIO_CHANNELS = 1
MAX_TRANSCODE_FAILURES = 10


def transcode_speech_mp3(
    src: Path,
    dst: Path,
    *,
    ffmpeg_bin: str,
    bitrate_kbps: int = DEFAULT_AUDIO_BITRATE_KBPS,
    sample_rate_hz: int = DEFAULT_AUDIO_SAMPLE_RATE_HZ,
    timeout_sec: int = 30,
) -> bool:
    """
    Deterministically transcode a speech MP3 to mono using ffmpeg (libmp3lame).
    Returns True if the transcoded file was staged, or False if src was copied
    directly to avoid size regression and unnecessary generation loss.
    """
    tmp_dst = dst.with_suffix(".mp3.tmp")
    cmd = [
        ffmpeg_bin,
        "-nostdin",
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-protocol_whitelist",
        "file",
        "-f",
        "mp3",
        "-i",
        str(src),
        "-vn",
        "-map",
        "0:a:0",
        "-map_metadata",
        "-1",
        "-id3v2_version",
        "0",
        "-fflags",
        "+bitexact",
        "-flags:a",
        "+bitexact",
        "-threads",
        "1",
        "-ac",
        str(DEFAULT_AUDIO_CHANNELS),
        "-ar",
        str(sample_rate_hz),
        "-c:a",
        "libmp3lame",
        "-b:a",
        f"{bitrate_kbps}k",
        "-f",
        "mp3",
        str(tmp_dst),
    ]

    try:
        try:
            proc = subprocess.run(  # noqa: S603
                cmd,
                capture_output=True,
                text=True,
                errors="replace",
                timeout=timeout_sec,
            )
        except subprocess.TimeoutExpired as exc:
            raise RuntimeError(f"ffmpeg timed out after {timeout_sec}s") from exc

        if proc.returncode != 0:
            stderr_detail = (proc.stderr or "").strip() or f"exit code {proc.returncode}"
            raise RuntimeError(f"ffmpeg failed ({proc.returncode}): {stderr_detail}")

        if not tmp_dst.exists() or not is_valid_mp3_bytes(tmp_dst.read_bytes()):
            raise RuntimeError("ffmpeg produced empty or invalid MP3 output")

        if tmp_dst.stat().st_size >= src.stat().st_size:
            tmp_dst.unlink(missing_ok=True)
            shutil.copy2(src, dst)
            return False

        os.replace(tmp_dst, dst)
        return True
    except Exception:
        tmp_dst.unlink(missing_ok=True)
        raise


def extract_unique_audio_map(
    seed_path: Path,
    db_path: Path | None = None,
) -> dict[str, str]:
    """Return a sorted mapping of {filename.mp3: audio_url} from seed JSON and optional surayt.db."""
    data = json.loads(seed_path.read_text(encoding="utf-8"))
    url_map: dict[str, str] = {}

    def _add_url(raw_url: str | None) -> None:
        safe_url = validate_surayt_url(raw_url)
        if not safe_url:
            return
        try:
            filename = safe_cache_filename(safe_url)
        except ValueError:
            return
        url_map[filename] = safe_url

    for section in ("words", "sentences", "alphabet_letters", "alphabet_vowels"):
        for item in data.get(section, []):
            _add_url(item.get("audio_url"))
            for ex in item.get("examples", []):
                _add_url(ex.get("audio_url"))
            for ex in item.get("begadkefat_examples", []):
                _add_url(ex.get("audio_url"))

    for reading in data.get("reading_texts", []):
        for para in reading.get("paragraphs", []):
            _add_url(para.get("audio_url"))

    for note in data.get("culture_notes", []):
        _add_url(note.get("audio_url"))
        for candidate in note.get("audio_candidates", []):
            _add_url(candidate)

    if db_path and db_path.exists():
        conn = sqlite3.connect(f"file:{db_path.as_posix()}?mode=ro", uri=True)
        try:
            cur = conn.cursor()
            for query in (
                "SELECT audio_url FROM words WHERE audio_url IS NOT NULL AND audio_url != ''",
                "SELECT audio_url FROM sentences WHERE audio_url IS NOT NULL AND audio_url != ''",
            ):
                for (audio_url,) in cur.execute(query).fetchall():
                    _add_url(audio_url)
        finally:
            conn.close()

    return dict(sorted(url_map.items()))


async def bundle_audio(
    seed_path: Path,
    cache_dir: Path,
    out_dir: Path,
    manifest_path: Path,
    max_concurrency: int = 12,
    db_path: Path | None = None,
    *,
    transcode: bool = True,
    bitrate_kbps: int = DEFAULT_AUDIO_BITRATE_KBPS,
    sample_rate_hz: int = DEFAULT_AUDIO_SAMPLE_RATE_HZ,
    encode_workers: int | None = None,
) -> list[str]:
    """
    Ensure every MP3 referenced in seed_path (and optional db_path) exists in cache_dir,
    stage all files to out_dir (optionally transcoding to mono speech MP3 via ffmpeg),
    and write a manifest JSON consumed by the mobile resolver.
    """
    url_map = extract_unique_audio_map(seed_path, db_path=db_path)
    if not url_map:
        raise RuntimeError(f"No audio URLs found in {seed_path}")

    ffmpeg_bin: str | None = None
    if transcode:
        ffmpeg_bin = shutil.which("ffmpeg")
        if not ffmpeg_bin:
            raise RuntimeError(
                "ffmpeg is required to transcode offline audio MP3s. "
                "Install ffmpeg or pass --no-transcode."
            )

    cache_dir.mkdir(parents=True, exist_ok=True)
    out_dir.mkdir(parents=True, exist_ok=True)
    for stale_tmp in out_dir.glob("*.tmp"):
        stale_tmp.unlink(missing_ok=True)

    missing_items = [
        (filename, url)
        for filename, url in url_map.items()
        if not (cache_dir / filename).exists() or (cache_dir / filename).stat().st_size == 0
    ]

    if missing_items:
        client_helper = AsyncAudioClient(max_concurrency=max_concurrency)
        async with httpx.AsyncClient(timeout=client_helper.timeout_sec) as http_client:
            tasks = [
                client_helper.download_to_file(http_client, url, cache_dir / filename)
                for filename, url in missing_items
            ]
            await asyncio.gather(*tasks)

    staged_files: list[str] = []
    failed_files: list[tuple[str, str]] = []
    transcoded_count = 0
    direct_copied_count = 0

    if transcode and ffmpeg_bin is not None:
        workers = encode_workers if encode_workers is not None else min(8, os.cpu_count() or 4)
        workers = max(1, workers)
        failure_lock = threading.Lock()
        abort_event = threading.Event()
        failure_count = 0

        def _stage_one(filename: str) -> tuple[str, bool, str | None]:
            nonlocal failure_count
            if abort_event.is_set():
                return filename, False, "aborted after hitting max transcode failures"
            src = resolve_contained_path(cache_dir, filename)
            dst = resolve_contained_path(out_dir, filename)
            if not src.exists() or src.stat().st_size == 0:
                with failure_lock:
                    failure_count += 1
                    if failure_count >= MAX_TRANSCODE_FAILURES:
                        abort_event.set()
                return filename, False, "missing or empty source file"
            try:
                was_transcoded = transcode_speech_mp3(
                    src,
                    dst,
                    ffmpeg_bin=ffmpeg_bin,
                    bitrate_kbps=bitrate_kbps,
                    sample_rate_hz=sample_rate_hz,
                )
                return filename, was_transcoded, None
            except Exception as exc:
                with failure_lock:
                    failure_count += 1
                    if failure_count >= MAX_TRANSCODE_FAILURES:
                        abort_event.set()
                return filename, False, str(exc)

        with ThreadPoolExecutor(max_workers=workers) as pool:
            results = list(pool.map(_stage_one, url_map.keys()))

        for filename, was_transcoded, error in results:
            if error is not None:
                failed_files.append((filename, error))
                continue
            staged_files.append(filename)
            if was_transcoded:
                transcoded_count += 1
            else:
                direct_copied_count += 1
    else:
        for filename in url_map:
            src = resolve_contained_path(cache_dir, filename)
            dst = resolve_contained_path(out_dir, filename)
            if not src.exists() or src.stat().st_size == 0:
                failed_files.append((filename, "missing or empty source file"))
                continue
            shutil.copy2(src, dst)
            staged_files.append(filename)
            direct_copied_count += 1

    if failed_files:
        real_failures = [
            item
            for item in failed_files
            if item[1] != "aborted after hitting max transcode failures"
        ]
        display = real_failures if real_failures else failed_files
        preview = "; ".join(f"{name}: {reason}" for name, reason in display[:10])
        raise RuntimeError(
            f"Failed to stage {len(real_failures)} audio file(s) "
            f"({len(failed_files)} total incomplete): {preview}"
        )

    if transcode:
        print(
            f"Audio staging stats: {transcoded_count} transcoded, "
            f"{direct_copied_count} copied directly (no size regression)"
        )

    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    manifest_payload = {
        "bundled": True,
        "files": staged_files,
    }
    manifest_path.write_text(json.dumps(manifest_payload, indent=2) + "\n", encoding="utf-8")
    return staged_files


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Stage offline Surayt MP3 audio files for standalone Android builds."
    )
    parser.add_argument(
        "--seed",
        type=Path,
        default=SCRAPER_ROOT / "surayt_seed.json",
        help="Path to surayt_seed.json",
    )
    parser.add_argument(
        "--cache-dir",
        type=Path,
        default=SCRAPER_ROOT / "audio_cache",
        help="Persistent cache directory for downloaded MP3 files",
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        required=True,
        help="Destination Android assets/audio directory",
    )
    parser.add_argument(
        "--manifest",
        type=Path,
        required=True,
        help="Destination path for bundledAudioManifest.json",
    )
    parser.add_argument(
        "--db",
        type=Path,
        default=SCRAPER_ROOT.parent / "mobile" / "assets" / "database" / "surayt.db",
        help="Optional surayt.db path to include enriched phrase/dialogue audio URLs",
    )
    parser.add_argument(
        "--bitrate-kbps",
        type=int,
        default=DEFAULT_AUDIO_BITRATE_KBPS,
        help=f"Target mono MP3 bitrate in kbps (default: {DEFAULT_AUDIO_BITRATE_KBPS})",
    )
    parser.add_argument(
        "--sample-rate",
        type=int,
        default=DEFAULT_AUDIO_SAMPLE_RATE_HZ,
        help=f"Target MP3 sample rate in Hz (default: {DEFAULT_AUDIO_SAMPLE_RATE_HZ})",
    )
    parser.add_argument(
        "--no-transcode",
        action="store_true",
        help="Copy raw cached MP3s without ffmpeg re-encoding",
    )
    args = parser.parse_args()

    staged = asyncio.run(
        bundle_audio(
            seed_path=args.seed,
            cache_dir=args.cache_dir,
            out_dir=args.out_dir,
            manifest_path=args.manifest,
            db_path=args.db if args.db.exists() else None,
            transcode=not args.no_transcode,
            bitrate_kbps=args.bitrate_kbps,
            sample_rate_hz=args.sample_rate,
        )
    )
    raw_bytes = sum((args.cache_dir / f).stat().st_size for f in staged)
    staged_bytes = sum((args.out_dir / f).stat().st_size for f in staged)
    raw_mib = raw_bytes / (1024 * 1024)
    staged_mib = staged_bytes / (1024 * 1024)
    savings_pct = ((1.0 - (staged_bytes / raw_bytes)) * 100.0) if raw_bytes > 0 else 0.0
    print(
        f"Staged {len(staged)} offline MP3 files "
        f"({staged_mib:.2f} MiB staged vs {raw_mib:.2f} MiB raw, {savings_pct:.1f}% saved) "
        f"-> {args.out_dir}"
    )
    print(f"Wrote audio manifest -> {args.manifest}")


if __name__ == "__main__":
    main()
