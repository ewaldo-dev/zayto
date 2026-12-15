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
    MAX_HTML_BYTES,
    safe_get_bytes,
    validate_surayt_url,
)
from processors.unicode_normalizer import SuraytUnicodeNormalizer  # noqa: E402
from scrapers.dom_helpers import BASE_URL  # noqa: E402
from scrapers.english_portal_audio import (  # noqa: E402
    VALID_AUDIO_CONTENT_TYPES,
    classify_item_audio,
    is_valid_audio_content_type,
    probe_and_fetch_mp3,
    validate_all_audio_urls,
)
from scrapers.extractors.english_portal_extractors import (  # noqa: E402
    extract_en_chapter_vocab,
    extract_en_dialogue_page,
    extract_en_exercise_dialogues_and_phrases,
    extract_en_glossary_5_1,
)

__all__ = [
    "VALID_AUDIO_CONTENT_TYPES",
    "classify_item_audio",
    "is_valid_audio_content_type",
    "probe_and_fetch_mp3",
    "validate_all_audio_urls",
]

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

EN_ROOT_URL = f"{BASE_URL}/en/Online%20Course/0"
EN_SECTION_RE = re.compile(r"/en/Online%20Course/(\d+(?:\.\d+)*)")
DEFAULT_DB_PATH = SCRAPER_DIR.parent / "mobile" / "assets" / "database" / "surayt.db"
DEFAULT_OUTPUT_PATH = SCRAPER_DIR / "data" / "en_portal_staging.json"
DEFAULT_CACHE_DIR = SCRAPER_DIR / "audio_cache"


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


def _collect_exercise_strings(obj: Any, out: set[str], normalizer: SuraytUnicodeNormalizer) -> None:
    if isinstance(obj, str):
        cleaned = normalizer.normalize_latin(obj).strip().lower()
        if len(cleaned) >= 4:
            out.add(cleaned)
    elif isinstance(obj, list):
        for item in obj:
            _collect_exercise_strings(item, out, normalizer)
    elif isinstance(obj, dict):
        for val in obj.values():
            _collect_exercise_strings(val, out, normalizer)


def load_existing_db_snapshot(db_path: Path, normalizer: SuraytUnicodeNormalizer) -> dict[str, Any]:
    """Reads existing surayt.db strictly read-only to identify missing/upgradable items."""
    if not db_path.exists():
        return {"sentences": set(), "words": {}, "exercise_strings": set()}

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
        ex_strings: set[str] = set()
        for row in cur.execute("SELECT items_json FROM lesson_exercises").fetchall():
            if not row[0]:
                continue
            try:
                parsed = json.loads(row[0])
                _collect_exercise_strings(parsed, ex_strings, normalizer)
            except json.JSONDecodeError as exc:
                logger.debug("Skipping malformed exercise JSON: %s", exc)
        return {"sentences": sent_set, "words": words_map, "exercise_strings": ex_strings}
    finally:
        conn.close()


def _tag_sentence_db_status(surayt_lat: str, db_snap: dict[str, Any]) -> str:
    key = surayt_lat.strip().lower()
    if key in db_snap["sentences"]:
        return "already_in_db"
    if len(key) >= 6 and key in db_snap["exercise_strings"]:
        return "trapped_in_exercises_only"
    return "missing_from_db"


def _tag_word_db_status(surayt_lat: str, db_snap: dict[str, Any]) -> str:
    key = surayt_lat.strip().lower()
    if key in db_snap["words"]:
        return "already_in_db"
    if len(key) >= 4 and key in db_snap["exercise_strings"]:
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
