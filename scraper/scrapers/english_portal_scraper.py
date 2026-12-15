"""
Targeted scraper and strict audio validator for the English Slomo Surayt portal
(https://textbook.surayt.com/en/Online%20Course/0).

Extracts unique/missing spoken dialogues, D X.2 phrase lists, chapter vocabulary,
and 5.1 Glossary linguistic metadata into a standalone staging JSON file without
translating to Dutch or mutating surayt.db.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import logging
import re
import sqlite3
import sys
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from urllib.parse import urljoin

import httpx
from bs4 import BeautifulSoup

SCRAPER_DIR = Path(__file__).resolve().parent.parent
if str(SCRAPER_DIR) not in sys.path:
    sys.path.insert(0, str(SCRAPER_DIR))

from core.url_security import (  # noqa: E402
    ALLOWED_SURAYT_HOSTS,
    MAX_AUDIO_BYTES,
    MAX_HTML_BYTES,
    MAX_REDIRECTS,
    is_valid_mp3_bytes,
    resolve_contained_path,
    safe_cache_filename,
    safe_get_bytes,
    validate_surayt_url,
)
from processors.audio_verifier import analyze_mp3_file  # noqa: E402
from processors.unicode_normalizer import SuraytUnicodeNormalizer  # noqa: E402
from scrapers.dom_helpers import BASE_URL  # noqa: E402
from scrapers.extractors.english_portal_extractors import (  # noqa: E402
    extract_en_chapter_vocab,
    extract_en_dialogue_page,
    extract_en_exercise_dialogues_and_phrases,
    extract_en_glossary_5_1,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

EN_ROOT_URL = f"{BASE_URL}/en/Online%20Course/0"
EN_SECTION_RE = re.compile(r"/en/Online%20Course/(\d+(?:\.\d+)*)")
DEFAULT_DB_PATH = SCRAPER_DIR.parent / "mobile" / "assets" / "database" / "surayt.db"
DEFAULT_OUTPUT_PATH = SCRAPER_DIR / "data" / "en_portal_staging.json"
DEFAULT_CACHE_DIR = SCRAPER_DIR / "audio_cache"

VALID_AUDIO_CONTENT_TYPES = (
    "audio/mpeg",
    "audio/mp3",
    "audio/x-mpeg",
    "application/octet-stream",
)


@dataclass(frozen=True)
class EnTocEntry:
    section: str
    url: str
    title: str
    part: int
    chapter_num: int | None
    kind: str


def _classify_en_section(section: str, title: str) -> tuple[int, int | None, str]:
    parts = section.split(".")
    part = int(parts[0])
    chapter_num = int(parts[1]) if len(parts) >= 2 and parts[1].isdigit() else None
    t_low = title.lower()

    if part == 1 and chapter_num is not None and 1 <= chapter_num <= 16:
        if len(parts) == 2:
            return part, chapter_num, "chapter_overview"
        if section.endswith(".1") and chapter_num >= 3:
            return part, chapter_num, "dialogue"
        if "vocabulary" in t_low:
            return part, chapter_num, "vocab"
        if "exercises" in t_low:
            return part, chapter_num, "exercise"
        if "grammar" in t_low:
            return part, chapter_num, "grammar"
        if "culture" in t_low:
            return part, chapter_num, "culture"
        return part, chapter_num, "other"

    if part == 2 and chapter_num is not None and 1 <= chapter_num <= 8:
        global_ch = 16 + chapter_num
        if len(parts) == 2:
            return part, global_ch, "chapter_overview"
        if section.endswith(".1"):
            return part, global_ch, "dialogue"
        if "vocabulary" in t_low:
            return part, global_ch, "vocab"
        if "exercises" in t_low:
            return part, global_ch, "exercise"
        if "grammar" in t_low:
            return part, global_ch, "grammar"
        if "culture" in t_low:
            return part, global_ch, "culture"
        return part, global_ch, "other"

    if section == "5.1":
        return 5, None, "glossary_5_1"
    if section == "1.17":
        return 1, None, "glossary_part1"
    if section == "1.18":
        return 1, None, "verb_conjugation"
    return part, chapter_num, "other"


def _parse_toc_links(html: str, base_url: str = BASE_URL) -> dict[str, EnTocEntry]:
    soup = BeautifulSoup(html, "lxml")
    found: dict[str, EnTocEntry] = {}
    for a in soup.select("nav a[href], #toc a[href], a[href*='/en/Online%20Course/']"):
        href = str(a.get("href") or "")
        m = EN_SECTION_RE.search(href)
        if not m:
            continue
        sec = m.group(1)
        if sec == "0" or sec in found:
            continue
        resolved = validate_surayt_url(urljoin(base_url, href))
        if not resolved:
            continue
        title = " ".join(a.get_text(" ", strip=True).split())
        if not title:
            continue
        part, ch_num, kind = _classify_en_section(sec, title)
        found[sec] = EnTocEntry(
            section=sec,
            url=resolved,
            title=title,
            part=part,
            chapter_num=ch_num,
            kind=kind,
        )
    return found


async def crawl_en_toc(client: httpx.AsyncClient) -> list[EnTocEntry]:
    """
    Recursively discovers the English portal TOC starting at /en/Online%20Course/0.
    The sidebar only populates links for ancestors, siblings, and direct children of
    the current page, so we expand parts (1, 2, 5) and each chapter overview page.
    """
    discovered: dict[str, EnTocEntry] = {}

    async def _visit_and_collect(url: str) -> None:
        status, body = await safe_get_bytes(client, url, max_bytes=MAX_HTML_BYTES)
        if status != 200:
            logger.warning("TOC fetch status %s for %s", status, url)
            return
        links = _parse_toc_links(body.decode("utf-8", errors="replace"))
        for sec, entry in links.items():
            if sec not in discovered:
                discovered[sec] = entry

    await _visit_and_collect(EN_ROOT_URL)

    # Expand top-level parts 1, 2, 5 to discover all chapters and glossary sub-pages
    part_urls = [discovered[p].url for p in ("1", "2", "5") if p in discovered]
    await asyncio.gather(*(_visit_and_collect(u) for u in part_urls))

    # Expand every chapter overview page (1.1..1.16, 2.1..2.8) to discover .1..6 sub-pages
    sem = asyncio.Semaphore(8)

    async def _visit_bounded(url: str) -> None:
        async with sem:
            await _visit_and_collect(url)

    chapter_urls = [
        e.url for e in discovered.values() if e.kind == "chapter_overview" and e.part in (1, 2)
    ]
    await asyncio.gather(*(_visit_bounded(u) for u in chapter_urls))

    def _sort_key(e: EnTocEntry) -> tuple[int, ...]:
        return tuple(int(p) for p in e.section.split(".") if p.isdigit())

    return sorted(discovered.values(), key=_sort_key)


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
) -> dict[str, Any]:
    """
    Strictly validates an MP3 URL:
    1. HTTPS allowlisted GET (no unsafe redirects)
    2. HTTP 200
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
) -> dict[str, dict[str, Any]]:
    """
    Validates every unique MP3 URL via live HTTP 200 + Content-Type + MP3-header
    check, followed by ffmpeg acoustic analysis (AUDIBLE / QUIET / SILENT / BROKEN).
    """
    cache_dir.mkdir(parents=True, exist_ok=True)
    sorted_urls = sorted(u for u in urls if u)
    logger.info("Running strict HTTP + MP3 validation on %d unique audio URLs...", len(sorted_urls))

    sem = asyncio.Semaphore(max_concurrency)
    probe_results: dict[str, dict[str, Any]] = {}

    async def _probe_one(client: httpx.AsyncClient, u: str) -> None:
        async with sem:
            probe_results[u] = await probe_and_fetch_mp3(client, u, cache_dir)

    async with httpx.AsyncClient(
        timeout=20.0,
        follow_redirects=False,
        headers={"User-Agent": "Mozilla/5.0"},
    ) as client:
        await asyncio.gather(*(_probe_one(client, u) for u in sorted_urls))

    # Load acoustic index cache for already-analyzed files with matching byte size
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


def load_existing_db_snapshot(db_path: Path, normalizer: SuraytUnicodeNormalizer) -> dict[str, Any]:
    """Reads existing surayt.db strictly read-only to identify missing/upgradable items."""
    if not db_path.exists():
        return {"sentences": set(), "words": {}, "exercise_blob": ""}

    conn = sqlite3.connect(f"file:{db_path.as_posix()}?mode=ro", uri=True)
    try:
        cur = conn.cursor()
        sent_set = {
            normalizer.normalize_latin(row[0]).lower()
            for row in cur.execute("SELECT surayt_lat FROM sentences").fetchall()
            if row[0]
        }
        words_map: dict[str, dict[str, Any]] = {}
        for row in cur.execute(
            "SELECT id, surayt_lat, part_of_speech, gender, plural_lat, root_radicals FROM words"
        ).fetchall():
            if not row[1]:
                continue
            key = normalizer.normalize_latin(row[1]).lower()
            words_map[key] = {
                "id": row[0],
                "part_of_speech": row[2],
                "gender": row[3],
                "plural_lat": row[4],
                "root_radicals": row[5],
            }
        ex_blob = "\n".join(
            str(row[0])
            for row in cur.execute("SELECT items_json FROM lesson_exercises").fetchall()
            if row[0]
        ).lower()
        return {"sentences": sent_set, "words": words_map, "exercise_blob": ex_blob}
    finally:
        conn.close()


def _tag_sentence_db_status(surayt_lat: str, db_snap: dict[str, Any]) -> str:
    key = surayt_lat.strip().lower()
    if key in db_snap["sentences"]:
        return "already_in_db"
    if len(key) >= 6 and key in db_snap["exercise_blob"]:
        return "trapped_in_exercises_only"
    return "missing_from_db"


def _tag_word_db_status(surayt_lat: str, db_snap: dict[str, Any]) -> str:
    key = surayt_lat.strip().lower()
    if key in db_snap["words"]:
        return "already_in_db"
    if len(key) >= 4 and key in db_snap["exercise_blob"]:
        return "trapped_in_exercises_only"
    return "missing_from_db"


def _tag_glossary_db_status(entry: dict[str, Any], db_snap: dict[str, Any]) -> str:
    key = entry["surayt_lat"].strip().lower()
    existing = db_snap["words"].get(key)
    if not existing:
        return "missing_from_db"
    pos_upgrade = existing.get("part_of_speech") == "noun" and entry["part_of_speech"] not in (
        "noun",
        "other",
    )
    root_upgrade = not existing.get("root_radicals") and bool(entry.get("root_radicals"))
    plural_upgrade = not existing.get("plural_lat") and bool(entry.get("plural_lat"))
    gender_upgrade = not existing.get("gender") and bool(entry.get("gender"))
    if pos_upgrade or root_upgrade or plural_upgrade or gender_upgrade:
        return "metadata_upgrade"
    return "already_in_db"


async def run_en_portal_scrape(
    output_path: Path,
    db_path: Path,
    cache_dir: Path,
) -> dict[str, Any]:
    normalizer = SuraytUnicodeNormalizer()
    db_snap = load_existing_db_snapshot(db_path, normalizer)

    async with httpx.AsyncClient(
        timeout=30.0,
        follow_redirects=False,
        headers={"User-Agent": "Mozilla/5.0"},
    ) as client:
        logger.info("Crawling English portal TOC from %s ...", EN_ROOT_URL)
        toc = await crawl_en_toc(client)
        logger.info("Discovered %d English portal TOC pages.", len(toc))

        target_kinds = {"dialogue", "exercise", "vocab", "glossary_5_1"}
        targets = [e for e in toc if e.kind in target_kinds]
        logger.info("Fetching %d target content pages...", len(targets))

        sem = asyncio.Semaphore(8)
        html_by_section: dict[str, tuple[EnTocEntry, str]] = {}

        async def _fetch_page(entry: EnTocEntry) -> None:
            async with sem:
                status, body = await safe_get_bytes(client, entry.url, max_bytes=MAX_HTML_BYTES)
                if status == 200:
                    html_by_section[entry.section] = (entry, body.decode("utf-8", errors="replace"))
                else:
                    logger.warning(
                        "Failed to fetch %s (%s): HTTP %s", entry.section, entry.url, status
                    )

        await asyncio.gather(*(_fetch_page(e) for e in targets))

    dialogues: list[dict[str, Any]] = []
    phrase_lists: list[dict[str, Any]] = []
    chapter_vocab: list[dict[str, Any]] = []
    glossary_metadata: list[dict[str, Any]] = []

    for entry in targets:
        if entry.section not in html_by_section:
            continue
        _, html = html_by_section[entry.section]
        ch_num = entry.chapter_num or 0

        if entry.kind == "dialogue":
            dialogues.extend(
                extract_en_dialogue_page(html, entry.url, entry.section, ch_num, normalizer)
            )
        elif entry.kind == "exercise":
            ex_dialogues, ex_phrases = extract_en_exercise_dialogues_and_phrases(
                html, entry.url, entry.section, ch_num, normalizer
            )
            dialogues.extend(ex_dialogues)
            phrase_lists.extend(ex_phrases)
        elif entry.kind == "vocab":
            chapter_vocab.extend(
                extract_en_chapter_vocab(html, entry.url, entry.section, ch_num, normalizer)
            )
        elif entry.kind == "glossary_5_1":
            glossary_metadata.extend(extract_en_glossary_5_1(html, normalizer))

    # Tag DB diff statuses
    for d in dialogues:
        d["db_status"] = _tag_sentence_db_status(d["surayt_lat"], db_snap)
    for p in phrase_lists:
        p["db_status"] = _tag_word_db_status(p["surayt_lat"], db_snap)
    for w in chapter_vocab:
        w["db_status"] = _tag_word_db_status(w["surayt_lat"], db_snap)
    for g in glossary_metadata:
        g["db_status"] = _tag_glossary_db_status(g, db_snap)

    # Collect all unique MP3 URLs for strict validation
    all_urls: set[str] = set()
    for group in (dialogues, phrase_lists, chapter_vocab):
        for item in group:
            all_urls.update(item.get("audio_candidates", []))

    url_results = await validate_all_audio_urls(all_urls, cache_dir=cache_dir)

    for item in dialogues:
        item["audio_validation"] = classify_item_audio(item["audio_candidates"], url_results)
    for item in phrase_lists:
        item["audio_validation"] = classify_item_audio(item["audio_candidates"], url_results)
    for item in chapter_vocab:
        item["audio_validation"] = classify_item_audio(item["audio_candidates"], url_results)

    # Build strict audio validation summary
    def _summarize_audio(items: list[dict[str, Any]]) -> dict[str, int]:
        counts = {
            "total": len(items),
            "VALID_AUDIBLE": 0,
            "VALID_QUIET": 0,
            "SILENT": 0,
            "INVALID_OR_EMPTY": 0,
            "MISSING_LINK": 0,
        }
        for it in items:
            st = it["audio_validation"]["status"]
            counts[st] = counts.get(st, 0) + 1
        return counts

    url_summary = {
        "unique_urls_checked": len(url_results),
        "http_200_valid_mp3_audible": sum(
            1
            for r in url_results.values()
            if r["http_status"] == 200
            and r["valid_content_type"]
            and r["valid_mp3_header"]
            and r["acoustic_status"] == "AUDIBLE"
        ),
        "http_200_valid_mp3_quiet": sum(
            1
            for r in url_results.values()
            if r["http_status"] == 200
            and r["valid_content_type"]
            and r["valid_mp3_header"]
            and r["acoustic_status"] == "QUIET"
        ),
        "http_200_silent_mp3": sum(
            1
            for r in url_results.values()
            if r["http_status"] == 200
            and r["valid_mp3_header"]
            and r["acoustic_status"] == "SILENT"
        ),
        "invalid_content_type_or_header": sum(
            1
            for r in url_results.values()
            if r["http_status"] == 200
            and (not r["valid_content_type"] or not r["valid_mp3_header"])
        ),
        "http_non_200_or_error": sum(1 for r in url_results.values() if r["http_status"] != 200),
    }

    payload = {
        "meta": {
            "source_root": EN_ROOT_URL,
            "generated_at": datetime.now(UTC).isoformat(),
            "translated_to_nl": False,
            "db_mutated": False,
        },
        "toc_summary": {
            "total_pages_discovered": len(toc),
            "pages_fetched": len(html_by_section),
            "sections_by_kind": {
                k: sum(1 for e in toc if e.kind == k) for k in sorted({e.kind for e in toc})
            },
        },
        "counts": {
            "dialogues_total": len(dialogues),
            "dialogues_missing_or_trapped": sum(
                1 for d in dialogues if d["db_status"] != "already_in_db"
            ),
            "phrase_lists_total": len(phrase_lists),
            "phrase_lists_missing_or_trapped": sum(
                1 for p in phrase_lists if p["db_status"] != "already_in_db"
            ),
            "chapter_vocab_total": len(chapter_vocab),
            "chapter_vocab_missing_or_trapped": sum(
                1 for w in chapter_vocab if w["db_status"] != "already_in_db"
            ),
            "glossary_5_1_total": len(glossary_metadata),
            "glossary_5_1_metadata_upgrades": sum(
                1 for g in glossary_metadata if g["db_status"] == "metadata_upgrade"
            ),
            "glossary_5_1_missing_from_db": sum(
                1 for g in glossary_metadata if g["db_status"] == "missing_from_db"
            ),
        },
        "audio_report": {
            "urls": url_summary,
            "by_category": {
                "dialogues": _summarize_audio(dialogues),
                "phrase_lists": _summarize_audio(phrase_lists),
                "chapter_vocab": _summarize_audio(chapter_vocab),
            },
        },
        "dialogues": dialogues,
        "phrase_lists": phrase_lists,
        "chapter_vocab": chapter_vocab,
        "glossary_metadata": glossary_metadata,
    }

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    logger.info("Wrote staging output to %s", output_path)
    return payload


def main() -> None:
    parser = argparse.ArgumentParser(description="Scrape and validate English Slomo Surayt portal.")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT_PATH)
    parser.add_argument("--db", type=Path, default=DEFAULT_DB_PATH)
    parser.add_argument("--cache-dir", type=Path, default=DEFAULT_CACHE_DIR)
    args = parser.parse_args()
    asyncio.run(run_en_portal_scrape(args.output, args.db, args.cache_dir))


if __name__ == "__main__":
    main()
