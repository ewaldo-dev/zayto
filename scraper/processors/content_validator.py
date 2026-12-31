"""
Read-only JSON-aware integrity validator for surayt.db text and reference fields.

Scans both plain TEXT columns and nested JSON strings (blocks_json, tables_json,
paragraphs_json, exercises_json, glossary_json, items_json, examples_json,
begadkefat_json) using a stack-aware bracket checker and strict regression rules
covering every typo, spacing, quote, backslash, and German-leak issue fixed by
dictionary_cleaner.py and content_hygiene.py.
"""

from __future__ import annotations

import json
import re
import sqlite3
from collections.abc import Iterator
from typing import Any

from processors.translation_checks import find_translation_duplicates, find_typo_words

_SURAYT_CROSS_REF_RE = re.compile(
    r"\(\s*(?:zie|siehe|vgl|cf|s)(?:\.|:|\s)[^)]*\)", re.IGNORECASE
)

SKIP_JSON_KEYS = frozenset(
    {
        "url",
        "audio_url",
        "audio_alt_url",
        "image_url",
        "src",
        "href",
        "imgs",
        "id",
        "word_id",
        "lesson_id",
    }
)

# Explicit static SQL queries (avoids dynamic table/column interpolation lint warnings)
TEXT_AND_JSON_QUERIES: tuple[tuple[str, str, str], ...] = (
    ("words", "surayt_lat", "SELECT id, surayt_lat FROM words"),
    ("words", "plural_lat", "SELECT id, plural_lat FROM words"),
    ("words", "translation_nl", "SELECT id, translation_nl FROM words"),
    ("words", "translation_en", "SELECT id, translation_en FROM words"),
    ("sentences", "surayt_lat", "SELECT id, surayt_lat FROM sentences"),
    ("sentences", "translation_nl", "SELECT id, translation_nl FROM sentences"),
    ("sentences", "translation_en", "SELECT id, translation_en FROM sentences"),
    (
        "lesson_words",
        "context_translation_nl",
        "SELECT rowid, context_translation_nl FROM lesson_words",
    ),
    ("lessons", "title_nl", "SELECT id, title_nl FROM lessons"),
    ("lessons", "description_nl", "SELECT id, description_nl FROM lessons"),
    (
        "alphabet_letters",
        "pronunciation_note_nl",
        "SELECT id, pronunciation_note_nl FROM alphabet_letters",
    ),
    ("alphabet_letters", "begadkefat_json", "SELECT id, begadkefat_json FROM alphabet_letters"),
    ("alphabet_letters", "examples_json", "SELECT id, examples_json FROM alphabet_letters"),
    ("alphabet_vowels", "explanation_nl", "SELECT id, explanation_nl FROM alphabet_vowels"),
    ("alphabet_vowels", "examples_json", "SELECT id, examples_json FROM alphabet_vowels"),
    ("grammar_sections", "title_nl", "SELECT id, title_nl FROM grammar_sections"),
    ("grammar_sections", "summary_nl", "SELECT id, summary_nl FROM grammar_sections"),
    ("grammar_sections", "blocks_json", "SELECT id, blocks_json FROM grammar_sections"),
    ("culture_notes", "title_nl", "SELECT id, title_nl FROM culture_notes"),
    ("culture_notes", "body_nl", "SELECT id, body_nl FROM culture_notes"),
    ("culture_notes", "tables_json", "SELECT id, tables_json FROM culture_notes"),
    ("reading_texts", "title_nl", "SELECT id, title_nl FROM reading_texts"),
    ("reading_texts", "paragraphs_json", "SELECT id, paragraphs_json FROM reading_texts"),
    ("reading_texts", "commentary_nl", "SELECT id, commentary_nl FROM reading_texts"),
    ("reading_texts", "glossary_json", "SELECT id, glossary_json FROM reading_texts"),
    ("reading_texts", "exercises_json", "SELECT id, exercises_json FROM reading_texts"),
    ("lesson_exercises", "instruction_nl", "SELECT id, instruction_nl FROM lesson_exercises"),
    ("lesson_exercises", "items_json", "SELECT id, items_json FROM lesson_exercises"),
)

FORBIDDEN_TYPO_SUBSTRINGS: tuple[str, ...] = (
    "de verjaardag)",
    "(< ytb (",
    "waterslang opent)",
    "heft altijd",
    "Onrelegematige",
    "3e ersonen",
    "Vragend voornaamwoorden",
    "!!",
    "Šlomo,dat",
    "Šlomo!en",
    "zoalsdomax",
    "tijdIn de",
    "loܠܐbij",
    "metbë",
    "(m.)vader",
    "aclayna,aclan",
    "acmayna,acman",
    "sidayna,sidan",
    "cawodo,v.",
    "rašamto,mv.",
    "v.ṭabaxto,mv.",
    "qaṣobo,v.qaṣabto",
    "omuro,v.omurto",
    "komoyadli(A)cam",
    "komasalmënne(A)lu",
    "komaḥtënne(A)baq",
    "Maryamw Yohannes:",
    "E,e,",
    "Ja,zo,",
    "vuurwerk.De",
    "šufer, v./",
    "iqaryoṯe family",
    "Präteritum",
    "und G.12a",
    "Maryam und Johannes:",
    "Lesen und übersetzen",
    "Bei intransitiven Verben",
    "Wenn das Prädikat",
    "einem vragend voornaamwoord",
    "Abweichend von den in den Tabellen",
    "Reisen in den Turabdin",
    "Natur und Leben im Turabdin",
    "Woher kommst du?",
    "Die familiären Wurzeln",
    "traditi onell",
    "rawmoܪܰܘܡܐ",
    # Calendar leaks (gram_4_12)
    "Montag",
    "Dienstag",
    "Mittwoch",
    "Donnerstag",
    "Freitag",
    "Samstag",
    "Sonntag",
    "März",
    "Oktober",
    "Dezember",
    "Frühling",
    "Sommer",
    "Herbst",
    "yamwe dë tre",
    # Column headers, titles, and grammar/word/sentence German & English leaks
    "Subjekt →",
    "SubjeKt →",
    "Objekt ↓",
    "Dir. obj. ↓",
    "Subject →",
    "Subject Verleden tijd",
    "Präsensbasis",
    "Präsens (G.7b)",
    "Imperfekt (G.12b)",
    "Futur (G.7b)",
    "Konditionalis (G.22b)",
    "Plusquampräteritum",
    "als dritten Wurzelkonsonanten",
    "Akkusativ",
    "Dativ",
    "Wird nur verwendet",
    "2. Intransitive Verben",
    "huidige basis",
    "in de preterite",
    "preterite:",
    "de preterite van",
    "de preteritum",
    "verbs of this category",
    "“to do, maken”",
    "3. f. ev.",
    "2.f.ev.",
    "1. rv.",
    "sie zogen",
    "du (m.) zogst",
    "ihr zogt",
    "ich zog",
    "wir zogen",
    "regelmäßig",
    "das boek",
    "Objectmarkerung",
    "(mit L-Suffixen)",
    "Nach sieben Jahren",
    "In een paar Tagen",
    "“wollen”",
    "“wissen”",
    "„achter“ und ṭaḥt",
    "„kunnen“ und layb-",
    "abhängig (von), bedürftig",
    "Im Jahr gibt es vier Jahreszeiten",
)

_GRAMMAR_LABEL_MISSING_SPACE_RE = re.compile(r"(?m)^[a-z0-9]\)[A-ZÀ-ÿa-z]")
# Whole-word match avoids false positives against English "January" / "February"
_GERMAN_MONTH_WORD_RE = re.compile(r"\b(?:Januar|Februar)\b")
_MIXED_QUOTE_SENTENCE_IDS = frozenset(
    {
        "s_u05_152ea3ef6b",
        "s_u05_3120d8f364",
        "s_u05_36e423f49e",
        "s_u05_51f8d5216c",
        "s_u05_5f014eb82e",
        "s_u05_94ebc1c1dc",
        "s_u05_dc03352382",
        "s_u13_17d644e347",
        "s_u13_85756dbf1f",
        "s_u14_0b8bdef20c",
        "s_u14_1eb75e6e9f",
        "s_u14_214ab018ae",
        "s_u14_26e7ca4982",
        "s_u14_4ceb840ecf",
        "s_u14_90fc52139e",
        "s_u14_d357a2fed0",
        "s_u16_2eba8408d8",
        "s_u16_fc0410670d",
        "s_u17_10405cc606",
        "s_u17_b3f6aa4649",
        "s_u20_ab0620e72e",
        "s_u21_32d0081563",
    }
)


def check_brackets_stack_aware(text: str) -> str | None:
    """Validates (), [], {} nesting while ignoring top-level list markers like 'a)' or '1)'."""
    pairs = {"(": ")", "[": "]", "{": "}"}
    closing = {v: k for k, v in pairs.items()}
    stack: list[tuple[str, int]] = []
    for idx, ch in enumerate(text):
        if ch in pairs:
            stack.append((ch, idx))
        elif ch in closing:
            if not stack:
                is_list_marker = (
                    ch == ")"
                    and idx > 0
                    and text[idx - 1].isalnum()
                    and (idx == 1 or text[idx - 2] in " \t\n:;,./")
                )
                if not is_list_marker:
                    return f"unmatched '{ch}' at {idx}"
            elif stack[-1][0] != closing[ch]:
                return f"mismatched '{ch}' at {idx}"
            else:
                stack.pop()
    if stack:
        open_ch, pos = stack[0]
        return f"unclosed '{open_ch}' at {pos}"
    return None


def _iter_strings(node: Any, path: str) -> Iterator[tuple[str, str]]:
    if isinstance(node, str):
        stripped = node.strip()
        if (stripped.startswith("{") and stripped.endswith("}")) or (
            stripped.startswith("[") and stripped.endswith("]")
        ):
            try:
                parsed = json.loads(node)
            except ValueError:
                yield (f"{path}[INVALID_JSON]", node)
                return
            yield from _iter_strings(parsed, path)
            return
        yield (path, node)
    elif isinstance(node, list):
        for idx, item in enumerate(node):
            yield from _iter_strings(item, f"{path}[{idx}]")
    elif isinstance(node, dict):
        for key, val in node.items():
            if key in SKIP_JSON_KEYS:
                continue
            yield from _iter_strings(val, f"{path}.{key}" if path else key)


def validate_database_content(conn: sqlite3.Connection) -> list[str]:
    """Runs all JSON-aware bracket, typo, spacing, quote, and German-leak checks on surayt.db."""
    issues: list[str] = []
    table_cols_cache: dict[str, set[str]] = {}

    for table, col, query in TEXT_AND_JSON_QUERIES:
        if table not in table_cols_cache:
            table_cols_cache[table] = {
                row[1] for row in conn.execute(f"PRAGMA table_info({table})").fetchall()
            }
        if col not in table_cols_cache[table]:
            continue

        for rid, raw_val in conn.execute(query):
            if not isinstance(raw_val, str) or raw_val == "":
                continue
            for path, text in _iter_strings(raw_val, col):
                loc = f"{table}[{rid}].{path}"
                if "[INVALID_JSON]" in path:
                    issues.append(f"invalid_json: {loc}")
                    continue

                bracket_err = check_brackets_stack_aware(text)
                if bracket_err:
                    issues.append(f"unbalanced_bracket ({bracket_err}): {loc} -> {text[:120]!r}")

                if col.endswith(("_nl", "_json")):
                    issues.extend(find_typo_words(loc, text))

                if "\\" in text:
                    issues.append(f"backslash: {loc} -> {text[:120]!r}")

                if table == "grammar_sections" and _GRAMMAR_LABEL_MISSING_SPACE_RE.search(text):
                    issues.append(f"grammar_label_nospace: {loc} -> {text[:100]!r}")

                for bad in FORBIDDEN_TYPO_SUBSTRINGS:
                    if bad in text:
                        issues.append(f"forbidden_substring({bad!r}): {loc}")

                if _GERMAN_MONTH_WORD_RE.search(text):
                    issues.append(f"forbidden_german_month: {loc} -> {text[:100]!r}")

    # Strict words table assertions
    for wid, _nl in conn.execute(
        "SELECT id, translation_nl FROM words WHERE translation_nl IS NULL OR trim(translation_nl) = ''"
    ):
        issues.append(f"empty_word_translation_nl: words[{wid}]")

    for wid, plural_lat in conn.execute(
        "SELECT id, plural_lat FROM words WHERE plural_lat LIKE '% ,%' OR plural_lat LIKE '%,  %'"
    ):
        issues.append(f"plural_comma_spacing: words[{wid}] -> {plural_lat!r}")

    for wid, lat, search, serto in conn.execute(
        "SELECT id, surayt_lat, surayt_lat_search, surayt_serto FROM words ORDER BY id"
    ):
        for col_name, val in (
            ("surayt_lat", lat),
            ("surayt_lat_search", search),
            ("surayt_serto", serto),
        ):
            if val and _SURAYT_CROSS_REF_RE.search(val):
                issues.append(f"surayt_cross_ref: words[{wid}].{col_name} -> {val!r}")

    # Strict sentences checks for previously trailing commas and mismatched quotes
    for sid, lat, serto, nl in conn.execute(
        "SELECT id, surayt_lat, surayt_serto, translation_nl FROM sentences ORDER BY id"
    ):
        for col_name, val in (("surayt_lat", lat), ("surayt_serto", serto)):
            if val and _SURAYT_CROSS_REF_RE.search(val):
                issues.append(f"surayt_cross_ref: sentences[{sid}].{col_name} -> {val!r}")
        if sid in ("s_u11_fee5c9269c", "s_u19_b0ad07fbcb"):
            for col_name, val in (("surayt_lat", lat), ("translation_nl", nl)):
                if val and val.rstrip().endswith(","):
                    issues.append(f"trailing_comma: sentences[{sid}].{col_name} -> {val[-40:]!r}")
        if sid in _MIXED_QUOTE_SENTENCE_IDS:
            for col_name, val in (("surayt_lat", lat), ("translation_nl", nl)):
                if not val:
                    continue
                if val.count('"') % 2 != 0:
                    issues.append(f"unbalanced_dquote: sentences[{sid}].{col_name} -> {val!r}")
                if any(ch in val for ch in ("„", "“", "”")):
                    issues.append(f"curly_quote_remaining: sentences[{sid}].{col_name} -> {val!r}")

    issues.extend(find_translation_duplicates(conn))
    return issues
