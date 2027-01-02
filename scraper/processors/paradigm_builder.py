"""
Writes the reviewed paradigms (data/paradigms.json) to surayt.db.

A paradigm is one complete table of forms: a verb tense, a fixed table such as "to have",
or the forms of an adjective, person or animal. Every form has Latin, Serto and Dutch.
"""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Collection
from typing import Any

PERSONAL = frozenset(
    "1sg 1sg_m 1sg_f 2sg 2sg_m 2sg_f 3sg 3sg_m 3sg_f 1pl 2pl 3pl".split()
)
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


def _text_errors(field: str, value: Any) -> list[str]:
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


def _script_errors(form: dict[str, Any]) -> list[str]:
    errors = []
    for field, allowed in (("surayt_serto", _is_serto), ("surayt_lat", _is_latin)):
        wrong = [c for c in form.get(field) or "" if not allowed(c)]
        if wrong:
            errors.append(f"{field} has unexpected characters {', '.join(map(_code, wrong))}")
    return errors


def _optional_errors(item: dict[str, Any], fields: tuple[str, ...]) -> list[str]:
    errors = []
    for field in fields:
        if field not in item:
            errors.append(f"{field} is missing, use null")
        elif item[field] is not None:
            errors += _text_errors(field, item[field])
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
    errors = _text_errors("name_nl", paradigm.get("name_nl"))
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
    if root and tense:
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
            found += _text_errors(field, form.get(field))
        found += _script_errors(form)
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
