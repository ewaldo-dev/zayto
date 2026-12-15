"""
Strict HTTP + MP3 header + ffmpeg acoustic audio validation for English portal URLs.
Reuses valid locally cached MP3 files before issuing network downloads.
"""

from __future__ import annotations

import asyncio
import json
import logging
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any
from urllib.parse import urljoin

import httpx

from core.url_security import (
    ALLOWED_SURAYT_HOSTS,
    MAX_AUDIO_BYTES,
    MAX_REDIRECTS,
    is_valid_mp3_bytes,
    resolve_contained_path,
    safe_cache_filename,
    validate_surayt_url,
)
from processors.audio_verifier import analyze_mp3_file

logger = logging.getLogger(__name__)

VALID_AUDIO_CONTENT_TYPES = (
    "audio/mpeg",
    "audio/mp3",
    "audio/x-mpeg",
    "application/octet-stream",
)


def is_valid_audio_content_type(content_type: str | None) -> bool:
    if not content_type:
        return False
    ct = content_type.split(";", 1)[0].strip().lower()
    if "html" in ct or "text/" in ct or "json" in ct or "xml" in ct:
        return False
    return ct.startswith("audio/") or ct in VALID_AUDIO_CONTENT_TYPES


async def probe_and_fetch_mp3(
    client: httpx.AsyncClient,
    url: str,
    cache_dir: Path,
    force_refresh: bool = False,
) -> dict[str, Any]:
    """
    Strictly validates an MP3 URL:
    1. HTTPS allowlisted URL (reuses verified local cache when available)
    2. HTTP 200 (no unsafe redirects)
    3. Valid non-HTML audio Content-Type
    4. Size > 128 bytes and valid MP3 header (ID3 or MPEG frame sync)
    Writes valid bytes into cache_dir so ffmpeg acoustic analysis can run next.
    """
    current_url = validate_surayt_url(url, allowed_hosts=ALLOWED_SURAYT_HOSTS)
    if not current_url:
        return {
            "url": url,
            "http_status": 0,
            "content_type": "",
            "size_bytes": 0,
            "valid_content_type": False,
            "valid_mp3_header": False,
            "cache_path": None,
            "error": "disallowed_url",
        }

    # Fast path: reuse existing valid cached MP3 without re-downloading over HTTP
    if not force_refresh:
        try:
            cached_target = resolve_contained_path(cache_dir, safe_cache_filename(current_url))
            if cached_target.exists() and cached_target.stat().st_size > 128:
                cached_bytes = cached_target.read_bytes()
                if is_valid_mp3_bytes(cached_bytes):
                    return {
                        "url": url,
                        "http_status": 200,
                        "content_type": "audio/mpeg",
                        "size_bytes": len(cached_bytes),
                        "valid_content_type": True,
                        "valid_mp3_header": True,
                        "cache_path": str(cached_target),
                        "error": None,
                    }
        except OSError as exc:
            logger.debug("Local cache read skipped for %s: %s", current_url, exc)

    try:
        for _ in range(MAX_REDIRECTS + 1):
            async with client.stream("GET", current_url, follow_redirects=False) as resp:
                if resp.status_code in {301, 302, 303, 307, 308}:
                    loc = resp.headers.get("location")
                    if not loc:
                        return {
                            "url": url,
                            "http_status": resp.status_code,
                            "content_type": resp.headers.get("content-type", ""),
                            "size_bytes": 0,
                            "valid_content_type": False,
                            "valid_mp3_header": False,
                            "cache_path": None,
                            "error": "empty_redirect",
                        }
                    nxt = validate_surayt_url(urljoin(current_url, loc))
                    if not nxt:
                        return {
                            "url": url,
                            "http_status": resp.status_code,
                            "content_type": resp.headers.get("content-type", ""),
                            "size_bytes": 0,
                            "valid_content_type": False,
                            "valid_mp3_header": False,
                            "cache_path": None,
                            "error": "disallowed_redirect",
                        }
                    current_url = nxt
                    continue

                ct = resp.headers.get("content-type", "")
                if resp.status_code != 200:
                    return {
                        "url": url,
                        "http_status": resp.status_code,
                        "content_type": ct,
                        "size_bytes": 0,
                        "valid_content_type": False,
                        "valid_mp3_header": False,
                        "cache_path": None,
                        "error": f"http_{resp.status_code}",
                    }

                valid_ct = is_valid_audio_content_type(ct)
                chunks: list[bytes] = []
                total = 0
                async for chunk in resp.aiter_bytes():
                    total += len(chunk)
                    if total > MAX_AUDIO_BYTES:
                        return {
                            "url": url,
                            "http_status": 200,
                            "content_type": ct,
                            "size_bytes": total,
                            "valid_content_type": valid_ct,
                            "valid_mp3_header": False,
                            "cache_path": None,
                            "error": "exceeds_max_bytes",
                        }
                    chunks.append(chunk)

                body = b"".join(chunks)
                valid_mp3 = is_valid_mp3_bytes(body)
                cache_path: str | None = None
                if valid_ct and valid_mp3:
                    fname = safe_cache_filename(current_url)
                    target = resolve_contained_path(cache_dir, fname)
                    if not target.exists() or target.stat().st_size != len(body):
                        target.write_bytes(body)
                    cache_path = str(target)

                return {
                    "url": url,
                    "http_status": 200,
                    "content_type": ct,
                    "size_bytes": len(body),
                    "valid_content_type": valid_ct,
                    "valid_mp3_header": valid_mp3,
                    "cache_path": cache_path,
                    "error": None if (valid_ct and valid_mp3) else "invalid_audio_payload",
                }
    except Exception as exc:
        return {
            "url": url,
            "http_status": 0,
            "content_type": "",
            "size_bytes": 0,
            "valid_content_type": False,
            "valid_mp3_header": False,
            "cache_path": None,
            "error": str(exc)[:120],
        }

    return {
        "url": url,
        "http_status": 0,
        "content_type": "",
        "size_bytes": 0,
        "valid_content_type": False,
        "valid_mp3_header": False,
        "cache_path": None,
        "error": "too_many_redirects",
    }


async def validate_all_audio_urls(
    urls: set[str],
    cache_dir: Path,
    max_concurrency: int = 16,
    force_refresh: bool = False,
) -> dict[str, dict[str, Any]]:
    """
    Validates every unique MP3 URL via cache-aware HTTP 200 + Content-Type + MP3-header
    check, followed by ffmpeg acoustic analysis (AUDIBLE / QUIET / SILENT / BROKEN).
    """
    cache_dir.mkdir(parents=True, exist_ok=True)
    sorted_urls = sorted(u for u in urls if u)
    logger.info("Running strict HTTP + MP3 validation on %d unique audio URLs...", len(sorted_urls))

    sem = asyncio.Semaphore(max_concurrency)
    probe_results: dict[str, dict[str, Any]] = {}

    async def _probe_one(client: httpx.AsyncClient, u: str) -> None:
        async with sem:
            probe_results[u] = await probe_and_fetch_mp3(
                client, u, cache_dir, force_refresh=force_refresh
            )

    async with httpx.AsyncClient(
        timeout=20.0,
        follow_redirects=False,
        headers={"User-Agent": "Mozilla/5.0"},
    ) as client:
        await asyncio.gather(*(_probe_one(client, u) for u in sorted_urls))

    index_path = cache_dir / "_acoustic_index.json"
    acoustic_index: dict[str, dict[str, Any]] = {}
    if index_path.exists():
        try:
            acoustic_index = json.loads(index_path.read_text(encoding="utf-8"))
        except Exception:
            acoustic_index = {}

    to_analyze: list[tuple[str, Path]] = []
    seen_fnames: set[str] = set()
    for info in probe_results.values():
        cpath = info.get("cache_path")
        if not cpath:
            continue
        p = Path(cpath)
        fname = p.name
        if fname in seen_fnames:
            continue
        seen_fnames.add(fname)
        cached = acoustic_index.get(fname)
        if not cached or cached.get("size_bytes") != info["size_bytes"]:
            to_analyze.append((fname, p))

    if to_analyze:
        logger.info("Running ffmpeg acoustic analysis on %d MP3 files...", len(to_analyze))
        with ThreadPoolExecutor(max_workers=10) as pool:
            analyzed = list(pool.map(lambda pair: (pair[0], analyze_mp3_file(pair[1])), to_analyze))
        for fname, ac_info in analyzed:
            acoustic_index[fname] = ac_info
        index_path.write_text(json.dumps(acoustic_index, indent=2), encoding="utf-8")

    for info in probe_results.values():
        cpath = info.get("cache_path")
        if cpath:
            ac = acoustic_index.get(Path(cpath).name, {"status": "BROKEN"})
            info["acoustic_status"] = ac.get("status", "BROKEN")
            info["duration_sec"] = ac.get("duration_sec", 0.0)
            info["max_volume_db"] = ac.get("max_volume_db", -99.0)
        else:
            info["acoustic_status"] = "BROKEN"
            info["duration_sec"] = 0.0
            info["max_volume_db"] = -99.0
        info.pop("cache_path", None)

    return probe_results


def classify_item_audio(
    candidates: list[str],
    url_results: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    """Computes final audio validation status and best working URL for a single item."""
    if not candidates:
        return {"status": "MISSING_LINK", "best_url": None, "checked": []}

    checked = [url_results[u] for u in candidates if u in url_results]
    for status_target, label in (("AUDIBLE", "VALID_AUDIBLE"), ("QUIET", "VALID_QUIET")):
        for entry in checked:
            if (
                entry["http_status"] == 200
                and entry["valid_content_type"]
                and entry["valid_mp3_header"]
                and entry["acoustic_status"] == status_target
            ):
                return {"status": label, "best_url": entry["url"], "checked": checked}

    if any(
        e["http_status"] == 200 and e["valid_mp3_header"] and e["acoustic_status"] == "SILENT"
        for e in checked
    ):
        return {"status": "SILENT", "best_url": None, "checked": checked}

    return {"status": "INVALID_OR_EMPTY", "best_url": None, "checked": checked}
