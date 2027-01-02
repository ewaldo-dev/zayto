"""
Writes the reviewed paradigms (data/paradigms.json) to surayt.db.

A paradigm is one complete table of forms: a verb tense, a fixed table such as "to have",
or the forms of an adjective, person or animal. Every form has Latin, Serto and Dutch.

Usage: python processors/paradigm_builder.py [--dry-run] [--bump-version 38]
"""

from __future__ import annotations

import argparse
import json
import logging
import re
import sqlite3
import unicodedata
from collections.abc import Collection
from pathlib import Path
from typing import Any

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

SCRAPER_DIR = Path(__file__).resolve().parent.parent
PARADIGMS_PATH = SCRAPER_DIR / "data" / "paradigms.json"
DEFAULT_DB_PATH = SCRAPER_DIR.parent / "mobile" / "assets" / "database" / "surayt.db"

# Keep in step with PARADIGM_DDL in mobile/src/db/paradigmContent.ts.
PARADIGM_DDL = (
    """
    CREATE TABLE IF NOT EXISTS paradigms (
        id TEXT PRIMARY KEY NOT NULL,
        kind TEXT NOT NULL CHECK (
            kind IN ('verb', 'fixed', 'color', 'adjective', 'person', 'animal')
        ),
        name_nl TEXT NOT NULL CHECK (name_nl <> ''),
        root TEXT CHECK (root <> ''),
        stem TEXT CHECK (stem <> ''),
        tense TEXT CHECK (tense IN ('present', 'past')),
        note_nl TEXT CHECK (note_nl <> ''),
        order_index INTEGER NOT NULL UNIQUE
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS paradigm_forms (
        paradigm_id TEXT NOT NULL REFERENCES paradigms(id) ON DELETE CASCADE,
        person TEXT NOT NULL CHECK (person <> ''),
        surayt_lat TEXT NOT NULL CHECK (surayt_lat <> ''),
        surayt_serto TEXT NOT NULL CHECK (surayt_serto <> ''),
        translation_nl TEXT NOT NULL CHECK (translation_nl <> ''),
        origin TEXT NOT NULL CHECK (origin IN ('source', 'learner')),
        word_id TEXT CHECK (word_id <> '') REFERENCES words(id) ON DELETE SET NULL,
        order_index INTEGER NOT NULL,
        PRIMARY KEY (paradigm_id, person),
        UNIQUE (paradigm_id, order_index)
    )
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_paradigm_forms_word_id ON paradigm_forms(word_id)
    """,
    """
    CREATE TABLE IF NOT EXISTS lesson_paradigms (
        lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
        paradigm_id TEXT NOT NULL REFERENCES paradigms(id) ON DELETE CASCADE,
        order_index INTEGER NOT NULL,
        PRIMARY KEY (lesson_id, paradigm_id)
    )
    """,
)
PARADIGM_COLUMNS = (
    "id",
    "kind",
    "name_nl",
    "root",
    "stem",
    "tense",
    "note_nl",
    "order_index",
)
FORM_COLUMNS = (
    "person",
    "surayt_lat",
    "surayt_serto",
    "translation_nl",
    "origin",
    "word_id",
    "order_index",
)

PERSONAL = frozenset("1sg 1sg_m 1sg_f 2sg 2sg_m 2sg_f 3sg 3sg_m 3sg_f 1pl 2pl 3pl".split())
PERSONS_BY_KIND = {
    "verb": PERSONAL,
    "fixed": PERSONAL,
    "color": frozenset({"m", "f", "pl"}),
    "adjective": frozenset({"m", "f", "pl"}),
    "person": frozenset({"m", "f", "pl"}),
    "animal": frozenset({"sg", "pl"}),
}
STEMS = frozenset({"I", "II", "III", "Ip"})
TENSES = frozenset({"present", "past"})
ORIGINS = frozenset({"source", "learner"})

# Digits occur nowhere else in an id, so two different roots never share one.
ID_LETTERS = str.maketrans(
    {
        "š": "s1",
        "ṣ": "s2",
        "ḥ": "h1",
        "ṭ": "t1",
        "ṯ": "t2",
        "ḏ": "d1",
        "ġ": "g1",
        "ž": "z1",
        "ʾ": "a1",
    }
)

# Syame (plural dots), half circle below and tilde below: used with Syriac letters, but
# encoded outside the Syriac block.
SERTO_EXTRA_MARKS = frozenset("\u0308\u032e\u0330")


def paradigm_id(kind: str, *, root: str | None, stem: str | None, tense: str | None) -> str:
    """Id of a verb paradigm. Other kinds have a hand-picked id: par_<kind>_<name>."""
    if kind != "verb" or not root or not tense:
        raise ValueError(f"only a verb with a root and tense has a derived id, got {kind}")
    parts = ["par", root.translate(ID_LETTERS), (stem or "").lower(), tense]
    return "_".join(part for part in parts if part)


def _code(char: str) -> str:
    return f"U+{ord(char):04X}"


def text_errors(field: str, value: Any) -> list[str]:
    if not isinstance(value, str) or not value:
        return [f"{field} must be a non-empty text"]
    errors = []
    hidden = [c for c in value if c != " " and unicodedata.category(c)[0] in "CZ"]
    if hidden:
        errors.append(f"{field} has hidden characters {', '.join(map(_code, hidden))}")
    if value != value.strip(" ") or "  " in value:
        errors.append(f"{field} has extra spaces")
    if value != unicodedata.normalize("NFC", value):
        errors.append(f"{field} is not NFC")
    return errors


def _is_serto(char: str) -> bool:
    # Letters and vowel marks only: no punctuation and no Sogdian or Persian letters.
    return "\u0710" <= char <= "\u074a" or char in SERTO_EXTRA_MARKS or char == " "


def _is_latin(char: str) -> bool:
    return char in " ʾ" or unicodedata.name(char, "").startswith("LATIN ")


def script_errors(form: dict[str, Any]) -> list[str]:
    errors = []
    for field, allowed in (("surayt_serto", _is_serto), ("surayt_lat", _is_latin)):
        value = form.get(field)
        if not isinstance(value, str):
            continue
        wrong = [c for c in value if not allowed(c)]
        if wrong:
            errors.append(f"{field} has unexpected characters {', '.join(map(_code, wrong))}")
    return errors


def _optional_errors(item: dict[str, Any], fields: tuple[str, ...]) -> list[str]:
    errors = []
    for field in fields:
        if field not in item:
            errors.append(f"{field} is missing, use null")
        elif item[field] is not None:
            errors += text_errors(field, item[field])
    return errors


def _order_errors(item: dict[str, Any], seen: set[int]) -> list[str]:
    order = item.get("order_index")
    if type(order) is not int:
        return ["order_index must be a whole number"]
    if order in seen:
        return [f"duplicate order_index {order}"]
    seen.add(order)
    return []


def _header_errors(paradigm: dict[str, Any]) -> list[str]:
    kind, root, tense = paradigm.get("kind"), paradigm.get("root"), paradigm.get("tense")
    stem = paradigm.get("stem")
    errors = text_errors("name_nl", paradigm.get("name_nl"))
    errors += _optional_errors(paradigm, ("root", "stem", "tense", "note_nl"))
    if kind not in PERSONS_BY_KIND:
        return [*errors, f"unknown kind {kind}"]
    if kind != "verb":
        errors += [
            f"{field} must be null for {kind}"
            for field in ("root", "stem", "tense")
            if paradigm.get(field) is not None
        ]
        if not re.fullmatch(rf"par_{kind}(_[a-z0-9]+)+", str(paradigm.get("id"))):
            errors.append(f"id must look like par_{kind}_<name>")
        return errors
    if stem is not None and stem not in STEMS:
        errors.append(f"unknown stem {stem}")
    if tense not in TENSES:
        errors.append(f"unknown tense {tense}")
    if not root:
        errors.append("root is required for a verb")
    if (
        isinstance(root, str)
        and root
        and isinstance(tense, str)
        and tense
        and (stem is None or isinstance(stem, str))
    ):
        expected = paradigm_id("verb", root=root, stem=stem, tense=tense)
        if paradigm.get("id") != expected:
            errors.append(f"expected {expected} as id")
    return errors


def _form_errors(
    paradigm: dict[str, Any], word_ids: Collection[str], allowed_persons: Collection[str]
) -> list[str]:
    forms = paradigm.get("forms")
    if not forms:
        return ["no forms"]
    errors: list[str] = []
    persons: set[str] = set()
    orders: set[int] = set()
    for form in forms:
        person, word_id = form.get("person"), form.get("word_id")
        found = []
        for field in ("surayt_lat", "surayt_serto", "translation_nl"):
            found += text_errors(field, form.get(field))
        found += script_errors(form)
        found += _optional_errors(form, ("word_id",))
        found += _order_errors(form, orders)
        if person not in allowed_persons:
            found.append(f"unknown person {person}")
        if person in persons:
            found.append("duplicate person")
        persons.add(person)
        if form.get("origin") not in ORIGINS:
            found.append(f"unknown origin {form.get('origin')}")
        if word_id and word_id not in word_ids:
            found.append(f"word_id {word_id} does not exist")
        errors += [f"{person}: {error}" for error in found]
    return errors


def validate_paradigms(paradigms: list[dict[str, Any]], word_ids: Collection[str]) -> None:
    """Raise one ValueError that lists every problem, each with its paradigm id."""
    if not paradigms:
        raise ValueError("no paradigms")
    errors: list[str] = []
    ids: set[str] = set()
    orders: set[int] = set()
    for paradigm in paradigms:
        current = paradigm.get("id")
        found = _header_errors(paradigm) + _order_errors(paradigm, orders)
        if current in ids:
            found.append("duplicate id")
        ids.add(current)
        allowed = PERSONS_BY_KIND.get(paradigm.get("kind"), PERSONAL)
        found += _form_errors(paradigm, word_ids, allowed)
        errors += [f"{current}: {error}" for error in found]
    if errors:
        raise ValueError(f"{len(errors)} invalid paradigm values:\n" + "\n".join(errors))


def load_paradigms(path: Path = PARADIGMS_PATH) -> list[dict[str, Any]]:
    return json.loads(path.read_text(encoding="utf-8"))


def write_paradigms(
    conn: sqlite3.Connection, paradigms: list[dict[str, Any]], dry_run: bool = False
) -> dict[str, int]:
    """Replace all paradigms. Run after every change to words; the caller commits."""
    word_ids = {row[0] for row in conn.execute("SELECT id FROM words")}
    validate_paradigms(paradigms, word_ids)
    stats = {"paradigms": len(paradigms), "forms": sum(len(p["forms"]) for p in paradigms)}
    if dry_run:
        return stats

    if not conn.in_transaction:
        conn.execute("BEGIN")
    for statement in PARADIGM_DDL:
        conn.execute(statement)
    links = conn.execute("SELECT lesson_id, paradigm_id, order_index FROM lesson_paradigms")
    links = links.fetchall()
    conn.execute("DELETE FROM lesson_paradigms")
    conn.execute("DELETE FROM paradigm_forms")
    conn.execute("DELETE FROM paradigms")
    conn.executemany(
        """
        INSERT INTO paradigms (id, kind, name_nl, root, stem, tense, note_nl, order_index)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        [tuple(p[column] for column in PARADIGM_COLUMNS) for p in paradigms],
    )
    conn.executemany(
        """
        INSERT INTO paradigm_forms (
            paradigm_id, person, surayt_lat, surayt_serto,
            translation_nl, origin, word_id, order_index
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        [
            (p["id"], *(form[column] for column in FORM_COLUMNS))
            for p in paradigms
            for form in p["forms"]
        ],
    )
    write_paradigm_links(conn, links)
    return stats


def write_paradigm_links(conn: sqlite3.Connection, links: list[tuple[str, str, int]]) -> None:
    """Replace the paradigms of the chapters: (lesson_id, paradigm_id, order_index)."""
    known = {row[0] for row in conn.execute("SELECT id FROM paradigms")}
    unknown = sorted({paradigm for _, paradigm, _ in links} - known)
    if unknown:
        raise ValueError(f"chapters use unknown paradigms: {', '.join(unknown)}")
    conn.execute("DELETE FROM lesson_paradigms")
    conn.executemany(
        "INSERT INTO lesson_paradigms (lesson_id, paradigm_id, order_index) VALUES (?, ?, ?)",
        links,
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Write data/paradigms.json to surayt.db.")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB_PATH)
    parser.add_argument("--source", type=Path, default=PARADIGMS_PATH)
    parser.add_argument("--bump-version", type=int, default=None)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    conn = sqlite3.connect(args.db)
    try:
        conn.execute("PRAGMA foreign_keys = ON")
        stats = write_paradigms(conn, load_paradigms(args.source), dry_run=args.dry_run)
        if not args.dry_run:
            if args.bump_version is not None:
                conn.execute(
                    "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('content_version', ?)",
                    (str(args.bump_version),),
                )
            conn.commit()
        logger.info("Paradigms %s: %s", "checked" if args.dry_run else "written", stats)
    finally:
        conn.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
