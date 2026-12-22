"""
Idempotent builder for `sentences.build_chunks_json` in surayt.db.

Single source of truth for Block D2 (`sentence_build`) proclitic word chunks:
1. Ensures additive column `build_chunks_json TEXT` exists on `sentences`.
2. Strips leading speaker prefixes (`Name: `) from both Serto and Latin.
3. Attaches Surayt proclitics (`u`, `i`, `d`, `b`, `l`, `w`, `du`/`di`/`bu`/`bi`/`lu`/`li`,
   and assimilated plural articles) to the following word in both scripts.
4. Strips sentence-ending punctuation and lowercases the initial Latin letter of chunk 0
   (unless it is a proper noun) to eliminate positional giveaways.
5. Writes JSON `[{"serto": "...", "latin": "..."}, ...]` ONLY when Serto and Latin chunk
   counts match exactly and the count is within 3..7 chunks; writes NULL otherwise.
"""

from __future__ import annotations

import argparse
import json
import logging
import re
import sqlite3
import sys
import unicodedata
from pathlib import Path

SCRAPER_DIR = Path(__file__).resolve().parent.parent
if str(SCRAPER_DIR) not in sys.path:
    sys.path.insert(0, str(SCRAPER_DIR))

from data.sentence_chunks_data import (  # noqa: E402
    LATIN_PROCLITICS,
    MAX_BUILD_CHUNKS,
    MIN_BUILD_CHUNKS,
    PROPER_NOUN_KEEP_CAPITALS,
    SENTENCE_CHUNK_OVERRIDES,
    SERTO_BASE_PROCLITICS,
    SERTO_PROCLITICS_BARE,
)
from data.sentence_hygiene_data import INVISIBLE_CHARS  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

DEFAULT_DB_PATH = SCRAPER_DIR.parent / "mobile" / "assets" / "database" / "surayt.db"

_SPEAKER_PREFIX_RE = re.compile(r"^[^\s:]{2,25}:\s+")
_PUNCT_STRIP_RE = re.compile(
    r'^[.,?!:;"\'()\[\]«»“”‘’،؟؛\u2014–\-]+|[.,?!:;"\'()\[\]«»“”‘’،؟؛\u2014–\-]+$'
)
_SERTO_VOWELS_RE = re.compile(r"[\u0730-\u074A\u0640\u200C]")
_SERTO_PTOHO_CHARS = ("\u0730", "\u0731", "\u0732")


def _strip_invisible(text: str | None) -> str:
    if not text:
        return ""
    cleaned = text
    for ch in INVISIBLE_CHARS:
        cleaned = cleaned.replace(ch, "")
    return cleaned.strip()


def _normalize_lat_key(raw: str) -> str:
    decomposed = unicodedata.normalize("NFD", raw)
    stripped = "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^a-z0-9]", "", stripped.lower())


def _clean_chip_punct(token: str) -> str:
    """Strips surrounding sentence punctuation from a chip token."""
    return _PUNCT_STRIP_RE.sub("", token).strip()


def _is_serto_proclitic(token: str) -> bool:
    cleaned = _clean_chip_punct(token)
    if not cleaned:
        return True
    bare = _SERTO_VOWELS_RE.sub("", cleaned)
    if not bare:
        return True
    if bare in SERTO_BASE_PROCLITICS:
        return True
    # Allow a single leading waw (ܘ) attached directly to a 2-letter base/assimilated proclitic.
    candidate = bare[1:] if len(bare) == 3 and bare.startswith("ܘ") else bare
    if candidate in SERTO_BASE_PROCLITICS:
        return True
    # Assimilated plural articles (ܐܰC, ܕܰC, ܒܰC, ܠܰC) carry Western ptoho (U+0730) on the first
    # letter or match the bare proclitic set when length == 2.
    if len(candidate) == 2 and candidate in SERTO_PROCLITICS_BARE:
        if any(ch in cleaned for ch in _SERTO_PTOHO_CHARS) or candidate in {
            "ܐܢ",
            "ܐܬ",
            "ܐܣ",
            "ܐܫ",
            "ܐܛ",
            "ܕܢ",
            "ܕܬ",
            "ܕܣ",
            "ܕܫ",
            "ܒܢ",
            "ܒܬ",
            "ܒܣ",
            "ܒܫ",
            "ܠܢ",
            "ܠܬ",
            "ܠܣ",
            "ܠܫ",
        }:
            return True
    return False


def _chunk_latin(text: str) -> list[str]:
    cleaned = _SPEAKER_PREFIX_RE.sub("", _strip_invisible(text))
    cleaned = re.sub(r"([,;])(\S)", r"\1 \2", cleaned)
    cleaned = re.sub(r'\s+([”"’\'])', r"\1", cleaned)
    tokens = [t for t in re.split(r"\s+", cleaned) if t]

    chunks: list[str] = []
    buf: list[str] = []
    for tok in tokens:
        part = _clean_chip_punct(tok)
        if not part:
            continue
        norm = _normalize_lat_key(part)
        buf.append(part)
        if norm in LATIN_PROCLITICS:
            continue
        chunks.append(" ".join(buf))
        buf = []

    if buf:
        if chunks:
            chunks[-1] = f"{chunks[-1]} {' '.join(buf)}"
        else:
            chunks.append(" ".join(buf))
    return chunks


def _chunk_serto(text: str) -> list[str]:
    cleaned = _SPEAKER_PREFIX_RE.sub("", _strip_invisible(text))
    cleaned = re.sub(r"([،؟؛,;])(\S)", r"\1 \2", cleaned)
    tokens = [t for t in re.split(r"\s+", cleaned) if t]

    chunks: list[str] = []
    buf: list[str] = []
    for tok in tokens:
        part = _clean_chip_punct(tok)
        if not part:
            continue
        buf.append(part)
        if _is_serto_proclitic(part):
            continue
        chunks.append(" ".join(buf))
        buf = []

    if buf:
        if chunks:
            chunks[-1] = f"{chunks[-1]} {' '.join(buf)}"
        else:
            chunks.append(" ".join(buf))
    return chunks


def _lowercase_initial_latin_unless_proper(chunk: str) -> str:
    """Lowercases the first token of chunk 0 unless it is a known proper noun."""
    parts = chunk.split(" ")
    if not parts:
        return chunk
    first = parts[0]
    if not first or not first[0].isupper():
        return chunk
    if _normalize_lat_key(first) in PROPER_NOUN_KEEP_CAPITALS:
        return chunk
    parts[0] = first[0].lower() + first[1:]
    return " ".join(parts)


def build_sentence_chunks(
    sentence_id: str,
    surayt_serto: str | None,
    surayt_lat: str | None,
) -> list[dict[str, str]] | None:
    """
    Returns validated 3-7 proclitic-aligned {serto, latin} chunks for a sentence,
    or None if the sentence is misaligned or outside the 3-7 chunk range.
    """
    override = SENTENCE_CHUNK_OVERRIDES.get(sentence_id)
    if override is not None:
        if MIN_BUILD_CHUNKS <= len(override) <= MAX_BUILD_CHUNKS:
            return override
        return None

    if not surayt_serto or not surayt_lat:
        return None

    lat_chunks = _chunk_latin(surayt_lat)
    serto_chunks = _chunk_serto(surayt_serto)

    if len(lat_chunks) != len(serto_chunks):
        return None
    if not (MIN_BUILD_CHUNKS <= len(lat_chunks) <= MAX_BUILD_CHUNKS):
        return None

    lat_chunks[0] = _lowercase_initial_latin_unless_proper(lat_chunks[0])

    result: list[dict[str, str]] = []
    for serto_c, lat_c in zip(serto_chunks, lat_chunks, strict=True):
        if not serto_c or not lat_c:
            return None
        result.append({"serto": serto_c, "latin": lat_c})
    return result


def ensure_build_chunks_column(conn: sqlite3.Connection) -> None:
    cols = {row[1] for row in conn.execute("PRAGMA table_info(sentences)").fetchall()}
    if "build_chunks_json" not in cols:
        conn.execute("ALTER TABLE sentences ADD COLUMN build_chunks_json TEXT")


def rebuild_sentence_chunks(
    db_path: Path,
    conn: sqlite3.Connection | None = None,
    commit: bool = True,
) -> dict[str, int]:
    """Populates `sentences.build_chunks_json` idempotently for all sentences."""
    owns_conn = conn is None
    active_conn = conn
    if active_conn is None:
        active_conn = sqlite3.connect(str(db_path))
        active_conn.execute("PRAGMA foreign_keys = ON")
        active_conn.row_factory = sqlite3.Row
    try:
        ensure_build_chunks_column(active_conn)
        rows = active_conn.execute(
            "SELECT id, sentence_kind, audio_url, surayt_serto, surayt_lat, build_chunks_json "
            "FROM sentences"
        ).fetchall()

        total_conv = 0
        populated = 0
        cleared = 0
        updates: list[tuple[str | None, str]] = []

        for row in rows:
            existing_json = row["build_chunks_json"]
            next_json: str | None = None
            if row["sentence_kind"] == "conversation" and row["audio_url"]:
                total_conv += 1
                chunks = build_sentence_chunks(row["id"], row["surayt_serto"], row["surayt_lat"])
                if chunks is not None:
                    next_json = json.dumps(chunks, ensure_ascii=False)
                    populated += 1
                else:
                    cleared += 1
            if next_json != existing_json:
                updates.append((next_json, row["id"]))

        if updates:
            if commit:
                with active_conn:
                    active_conn.executemany(
                        "UPDATE sentences SET build_chunks_json = ? WHERE id = ?",
                        updates,
                    )
            else:
                active_conn.executemany(
                    "UPDATE sentences SET build_chunks_json = ? WHERE id = ?",
                    updates,
                )

        return {
            "total_conversation_with_audio": total_conv,
            "populated": populated,
            "cleared": cleared,
            "updated": len(updates),
        }
    finally:
        if owns_conn:
            active_conn.close()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Precompute sentences.build_chunks_json")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB_PATH)
    args = parser.parse_args(argv)
    stats = rebuild_sentence_chunks(args.db)
    logger.info("Sentence chunks rebuilt: %s", stats)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
