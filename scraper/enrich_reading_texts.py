"""
Enriches Qeryono reading_texts in surayt_seed.json and mobile/assets/database/surayt.db with:
1. Inline Serto footnote markers (serto_marked) aligned to glossary surayt_serto entries.
2. Sentence-level Dutch translations (sentences_nl) aligned to sentence-split Surayt pairs.
3. Curated Dutch translations, paragraph hints, and model answers for reading exercises.
4. Validated story paragraph audio URLs (audio_verified) and content_version bump.
"""

from __future__ import annotations

import json
import re
import sqlite3
import sys
from pathlib import Path
from typing import Any

SCRAPER_ROOT = Path(__file__).resolve().parent
REPO_ROOT = SCRAPER_ROOT.parent
if str(SCRAPER_ROOT) not in sys.path:
    sys.path.insert(0, str(SCRAPER_ROOT))

from core.url_security import validate_surayt_url  # noqa: E402
from data.reading_exercise_enrichments import EXERCISE_ENRICHMENTS  # noqa: E402
from data.reading_grammar_enrichments import (  # noqa: E402
    BACKGROUND_NOTES,
    GRAMMAR_EXERCISE_SPECS,
)

FOOTNOTE_RE = re.compile(r"\[\[fn:(\d+)\]\]")
SYRIAC_DIACRITICS_RE = re.compile(r"[\u0730-\u074A\u064B-\u065F\u0670\u0300-\u036F]")
SYRIAC_WORD_RE = re.compile(r"[\u0710-\u074F]+")
SYRIAC_PROCLITICS = ("ܒ", "ܕ", "ܘ", "ܠ", "ܡ")

LATIN_SENT_SPLIT_RE = re.compile(
    r'(?<=[.?!])\s+(?=[A-ZÀ-ÖØ-ÞĀ-žḤṢṬḎṮĠŠČ“"])|(?<=[.?!][”"])\s+(?=[A-ZÀ-ÖØ-ÞĀ-žḤṢṬḎṮĠŠČ“"])'
)
SERTO_SENT_SPLIT_RE = re.compile(r"(?<=[.?!؟܀])\s+")
NL_SENT_SPLIT_RE = re.compile(
    r'(?<=[.?!])\s+(?=[A-ZÀ-ÖØ-Þ“"‘\'0-9])|(?<=[.?!][”"])\s+(?=[A-ZÀ-ÖØ-Þ“"‘\'0-9])'
)

# Manual sentence-level Dutch splits for the 4 paragraphs whose natural Dutch
# punctuation joins or splits one sentence relative to Surayt.
MANUAL_NL_SENTENCE_OVERRIDES: dict[tuple[str, int], list[str]] = {
    ("read_01", 1): [
        "De grootmoeder ging naar de kerk en bad een lang gebed.",
        "Na de dienst praatte zij met veel mensen.",
        "In de tijd dat de grootmoeder in de kerk was, kreeg de vos erg honger.",
        "Hij kreeg trek in de melk.",
        "Hij vergat wat de grootmoeder hem had gezegd.",
        "Langzaam liep de vos erheen en dronk alle melk op.",
    ],
    ("read_03", 3): [
        'Mijn opa zei voor de grap tegen de pastoor: "Abuna, u bent gekomen en hebt de elektriciteit bij ons uitgeschakeld, hopelijk betekent dat goed nieuws?"',
        "Terwijl mijn opa dat zei, stak mijn vader de olielamp aan en werd het licht binnen.",
        'De pastoor lachte en zei: "Yaḥqo, elektriciteit is een genade van God.',
        "Maar de olielamp is ook een genade van God.",
        "Je ziet dat deze olielamp ons uit de duisternis heeft gered.",
        'Maar wij moeten vragen om het licht dat helderder is dan de elektriciteit, het hemelse licht dat nooit wordt uitgeschakeld."',
        'Mijn opa zei: "Nu weet ik zeker dat uw komst iets goeds brengt, zeg het maar, Abuna!"',
    ],
    ("read_03", 7): [
        'Mijn jongste broertje had naar hen geluisterd, werd nieuwsgierig en vroeg aan de pastoor: "Abuna, wat is een paluta?"',
        'De pastoor was blij met zijn vraag en zei: "Zodra jouw moeder mijn glas nog een keer met thee heeft gevuld, zal ik je uitleggen wat de paluta is."',
        'Mijn moeder stond meteen op, vulde zijn glas met thee en zei tegen hem: "Neem het mij niet kwalijk, Abuna, het is mij helemaal ontschoten!" Daarna ging zij weer op haar plaats zitten.',
    ],
    ("read_03", 10): [
        "Degene voor wie de paluta wordt georganiseerd, bereidt voor zijn helpers een voedzaam en rijkelijk middageten.",
        "Twee of drie vrouwen komen samen, zetten een grote kookpot met vlees op het vuur en koken daarbij rijst en bonen.",
        "Tijdens de vastentijd worden linzen bereid met uien en druivenstroop.",
        "Wanneer het middaguur aanbreekt, komen alle helpers naar het huis van degene voor wie gewerkt wordt om daar te lunchen.",
        "Daarna gaan zij weer naar de berg, de wijngaard of het veld.",
        "Tot in de namiddag gaan zij door met het werk.",
        'De helpers van de paluta nemen in hun rugzakken ook ḥälile, bastiq en zoete worsten van druivensiroop mee naar de berg, samen met plat brood uit de steenoven en rozijnen."',
    ],
}


def strip_syriac_diacritics(text: string_like) -> str:
    return SYRIAC_DIACRITICS_RE.sub("", text or "").strip()


string_like = str


def split_latin_sentences(text: str) -> list[str]:
    trimmed = (text or "").strip()
    if not trimmed:
        return []
    parts = [p.strip() for p in LATIN_SENT_SPLIT_RE.split(trimmed) if p.strip()]
    return parts or [trimmed]


def split_serto_sentences(text: str) -> list[str]:
    trimmed = (text or "").strip()
    if not trimmed:
        return []
    parts = [p.strip() for p in SERTO_SENT_SPLIT_RE.split(trimmed) if p.strip()]
    return parts or [trimmed]


def split_nl_sentences(text: str) -> list[str]:
    trimmed = (text or "").strip()
    if not trimmed:
        return []
    parts = [p.strip() for p in NL_SENT_SPLIT_RE.split(trimmed) if p.strip()]
    return parts or [trimmed]


def extract_serto_candidates(gloss_serto: str) -> list[str]:
    """Extract clean Syriac candidate tokens from a glossary surayt_serto field."""
    cleaned = re.sub(r"\([^)]*\)", " ", gloss_serto or "")
    cleaned = re.sub(r"[/,;:.?!؟܀«»\"']", " ", cleaned)
    tokens = SYRIAC_WORD_RE.findall(cleaned)
    # Prefer longer, more specific content words first
    unique: list[str] = []
    for tok in sorted(tokens, key=lambda t: len(strip_syriac_diacritics(t)), reverse=True):
        if tok not in unique and len(strip_syriac_diacritics(tok)) >= 2:
            unique.append(tok)
    return unique


def strip_proclitics(unvoc: str) -> set[str]:
    variants = {unvoc}
    cur = unvoc
    for _ in range(2):
        if len(cur) > 3 and cur[0] in SYRIAC_PROCLITICS:
            cur = cur[1:]
            variants.add(cur)
    return variants


def _match_score(token_raw: str, cand_raw: str) -> int:
    if token_raw == cand_raw:
        return 100
    t_unvoc = strip_syriac_diacritics(token_raw)
    c_unvoc = strip_syriac_diacritics(cand_raw)
    if not t_unvoc or not c_unvoc:
        return 0
    if t_unvoc == c_unvoc:
        return 90
    t_vars = strip_proclitics(t_unvoc)
    c_vars = strip_proclitics(c_unvoc)
    if t_vars & c_vars:
        return 80
    # Shared prefix/stem for inflected Syriac forms (e.g. verb/noun suffixes)
    for tv in t_vars:
        for cv in c_vars:
            if len(tv) >= 3 and len(cv) >= 3:
                if tv.startswith(cv[:3]) and (tv in cv or cv in tv):
                    return 65
                if len(tv) >= 4 and len(cv) >= 4 and tv[:4] == cv[:4]:
                    return 55
    return 0


def mark_serto_segment(
    serto_seg: str,
    footnote_nums: list[int],
    glossary_by_num: dict[int, dict[str, Any]],
) -> tuple[str, int]:
    """Attach [[fn:N]] markers to matching Syriac words in a Serto segment."""
    if not serto_seg or not footnote_nums:
        return serto_seg, 0

    matches = list(SYRIAC_WORD_RE.finditer(serto_seg))
    if not matches:
        return serto_seg, 0

    assigned: dict[int, int] = {}  # match_index -> footnote_num
    matched_count = 0

    for num in footnote_nums:
        g_item = glossary_by_num.get(num)
        if not g_item:
            continue
        cands = extract_serto_candidates(g_item.get("surayt_serto", ""))
        if not cands:
            continue

        best_idx = -1
        best_score = 0
        for m_idx, m in enumerate(matches):
            if m_idx in assigned:
                continue
            tok = m.group(0)
            for cand in cands:
                sc = _match_score(tok, cand)
                if sc > best_score:
                    best_score = sc
                    best_idx = m_idx
        if best_idx >= 0 and best_score >= 55:
            assigned[best_idx] = num
            matched_count += 1

    if not assigned:
        return serto_seg, 0

    out_parts: list[str] = []
    cursor = 0
    for m_idx, m in enumerate(matches):
        out_parts.append(serto_seg[cursor : m.end()])
        if m_idx in assigned:
            out_parts.append(f"[[fn:{assigned[m_idx]}]]")
        cursor = m.end()
    out_parts.append(serto_seg[cursor:])
    return "".join(out_parts), matched_count


def align_serto_footnotes(
    serto_text: str,
    latin_marked: str,
    glossary_by_num: dict[int, dict[str, Any]],
) -> tuple[str, int, int]:
    """Align [[fn:N]] footnote markers from latin_marked onto serto_text."""
    lat_sents = split_latin_sentences(latin_marked)
    serto_sents = split_serto_sentences(serto_text)

    if len(lat_sents) > 1 and len(lat_sents) == len(serto_sents):
        out_sents: list[str] = []
        total_fn = 0
        matched_fn = 0
        for l_seg, s_seg in zip(lat_sents, serto_sents):
            nums = [int(n) for n in FOOTNOTE_RE.findall(l_seg)]
            total_fn += len(nums)
            marked_s, m_cnt = mark_serto_segment(s_seg, nums, glossary_by_num)
            matched_fn += m_cnt
            out_sents.append(marked_s)
        return " ".join(out_sents), matched_fn, total_fn

    nums = [int(n) for n in FOOTNOTE_RE.findall(latin_marked)]
    marked, m_cnt = mark_serto_segment(serto_text, nums, glossary_by_num)
    return marked, m_cnt, len(nums)


def align_dutch_sentences(
    nl_text: str,
    expected_count: int,
    story_id: str,
    para_idx: int,
) -> list[str]:
    """Return sentence-aligned Dutch translations matching expected_count when possible."""
    override = MANUAL_NL_SENTENCE_OVERRIDES.get((story_id, para_idx))
    if override and len(override) == expected_count:
        return override
    if expected_count <= 1:
        trimmed = (nl_text or "").strip()
        return [trimmed] if trimmed else []
    parts = split_nl_sentences(nl_text)
    if len(parts) == expected_count:
        return parts
    return []


def _extract_prompt_pair(cells: list[str]) -> tuple[str, str]:
    """Extract (latin_prompt, serto_prompt) from a raw cell list."""
    lat = ""
    serto = ""
    for raw in cells:
        txt = (raw or "").strip()
        if not txt:
            continue
        if SYRIAC_WORD_RE.search(txt):
            if not serto:
                serto = txt
        else:
            if not lat:
                lat = txt
    return lat, serto


def _auto_find_hint_paragraph(
    prompt_lat: str,
    prompt_serto: str,
    paragraphs: list[dict[str, Any]],
) -> int | None:
    """Find the first story paragraph containing a distinctive token from the prompt."""
    if not paragraphs:
        return None
    # Prefer Syriac word tokens (stripped of diacritics) of length >= 3
    serto_tokens = [
        strip_syriac_diacritics(t)
        for t in SYRIAC_WORD_RE.findall(prompt_serto or "")
    ]
    serto_tokens = [t for t in serto_tokens if len(t) >= 3]
    for p_idx, para in enumerate(paragraphs):
        para_unvoc = strip_syriac_diacritics(para.get("serto", ""))
        for tok in serto_tokens:
            if tok in para_unvoc:
                return p_idx

    lat_tokens = [
        w.lower()
        for w in re.findall(r"[A-Za-zÀ-žḤṢṬḎṮĠŠČḥṣṭḏṯġščëË]{4,}", prompt_lat or "")
    ]
    for p_idx, para in enumerate(paragraphs):
        para_lat = (para.get("latin", "") or "").lower()
        for tok in lat_tokens:
            if tok in para_lat:
                return p_idx
    return None


def normalize_story_exercises(
    raw_exercises: list[dict[str, Any]],
    enriched_paras: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], int]:
    """Normalize and enrich all exercises for a story into semantic exercise blocks."""
    absorbed_ids: set[str] = set()
    for spec in GRAMMAR_EXERCISE_SPECS.values():
        for merged_id in spec.get("merge_following_ids", []):
            absorbed_ids.add(merged_id)

    enriched_exercises: list[dict[str, Any]] = []
    enriched_count = 0

    for ex in raw_exercises:
        ex_id = str(ex.get("id", ""))
        if ex_id in absorbed_ids:
            continue

        ex_copy = dict(ex)
        spec = GRAMMAR_EXERCISE_SPECS.get(ex_id)
        if spec:
            raw_items = ex_copy.get("items", [])
            orig_lat = str(ex_copy.get("prompt_lat") or "")
            orig_serto = str(ex_copy.get("prompt_serto") or "")
            if not orig_lat and not orig_serto:
                orig_lat, orig_serto = _extract_prompt_pair(
                    raw_items[0].get("cells", []) if raw_items else []
                )
            ex_copy["layout"] = "grouped"
            ex_copy["exercise_kind"] = spec["exercise_kind"]
            ex_copy["task_label_nl"] = spec["task_label_nl"]
            ex_copy["instruction_nl"] = spec["instruction_nl"]
            ex_copy["prompt_lat"] = orig_lat
            ex_copy["prompt_serto"] = orig_serto
            ex_copy["grammar_terms"] = list(spec.get("grammar_terms", []))

            structured_items: list[dict[str, Any]] = []
            example_spec = spec.get("example")
            if example_spec:
                ex_cells = [
                    c
                    for c in (
                        example_spec.get("prompt_lat", ""),
                        example_spec.get("prompt_serto", ""),
                    )
                    if c
                ]
                ex_row: dict[str, Any] = {
                    "cells": ex_cells,
                    "audio_candidates": [],
                    "is_example": True,
                }
                if example_spec.get("answer_lat"):
                    ex_row["answer_lat"] = example_spec["answer_lat"]
                if example_spec.get("answer_serto"):
                    ex_row["answer_serto"] = example_spec["answer_serto"]
                if example_spec.get("answer_fields"):
                    ex_row["answer_fields"] = example_spec["answer_fields"]
                if example_spec.get("explanation_nl"):
                    ex_row["example_explanation_nl"] = example_spec["explanation_nl"]
                structured_items.append(ex_row)

            for sub in spec.get("items", []):
                p_lat = sub.get("prompt_lat", "")
                p_serto = sub.get("prompt_serto", "")
                sub_cells = [c for c in (p_lat, p_serto) if c]
                row_obj: dict[str, Any] = {
                    "cells": sub_cells,
                    "audio_candidates": [],
                }
                if sub.get("question_nl"):
                    row_obj["question_nl"] = sub["question_nl"]
                if sub.get("answer_nl"):
                    row_obj["answer_nl"] = sub["answer_nl"]
                if sub.get("answer_lat"):
                    row_obj["answer_lat"] = sub["answer_lat"]
                if sub.get("answer_serto"):
                    row_obj["answer_serto"] = sub["answer_serto"]
                if sub.get("answer_fields"):
                    row_obj["answer_fields"] = sub["answer_fields"]
                hint_idx = _auto_find_hint_paragraph(p_lat, p_serto, enriched_paras)
                if hint_idx is not None:
                    row_obj["hint_paragraph_index"] = hint_idx
                structured_items.append(row_obj)
                enriched_count += 1

            ex_copy["items"] = structured_items
            enriched_exercises.append(ex_copy)
            continue

        # Standard open-question exercises (Section A, C, and standalone Section B items)
        ex_copy["exercise_kind"] = "open_question"
        ex_copy["task_label_nl"] = (
            "Begripsvraag"
            if ex_copy.get("section_key") == "A"
            else "Grammaticavraag"
            if ex_copy.get("section_key") == "B"
            else "Verdiepingsvraag"
        )
        new_items: list[dict[str, Any]] = []
        for r_idx, row in enumerate(ex_copy.get("items", [])):
            row_copy = dict(row)
            enr = EXERCISE_ENRICHMENTS.get((ex_id, r_idx))
            if enr:
                if "question_nl" in enr:
                    row_copy["question_nl"] = enr["question_nl"]
                if "answer_nl" in enr:
                    row_copy["answer_nl"] = enr["answer_nl"]
                if "hint_paragraph_index" in enr:
                    row_copy["hint_paragraph_index"] = enr["hint_paragraph_index"]
                enriched_count += 1

            bg_note = BACKGROUND_NOTES.get((ex_id, r_idx))
            if bg_note:
                row_copy["background_note_nl"] = bg_note

            # Fold dangling unenriched sub-labels (e.g. 'Mor Gabriel:', 'qonuno:') into parent card
            has_enrichment = bool(row_copy.get("question_nl") or row_copy.get("answer_nl"))
            if not has_enrichment and new_items:
                lat_sub, serto_sub = _extract_prompt_pair(row_copy.get("cells", []))
                if lat_sub or serto_sub:
                    parent = new_items[-1]
                    subs = list(parent.get("sub_prompts", []))
                    subs.append({"latin": lat_sub, "serto": serto_sub})
                    parent["sub_prompts"] = subs
                continue

            new_items.append(row_copy)

        ex_copy["items"] = new_items
        enriched_exercises.append(ex_copy)

    return enriched_exercises, enriched_count


def enrich_reading_record(story: dict[str, Any]) -> tuple[dict[str, Any], dict[str, int]]:
    """Enrich a single reading_texts record (paragraphs + exercises) in-place copy."""
    story_id = story["id"]
    glossary_by_num = {int(g["num"]): g for g in story.get("glossary", []) if "num" in g}

    stats = {
        "paragraphs": 0,
        "sentences_nl_aligned": 0,
        "fn_total": 0,
        "fn_matched": 0,
        "audio_verified": 0,
        "exercises_enriched": 0,
    }

    enriched_paras: list[dict[str, Any]] = []
    for p_idx, para in enumerate(story.get("paragraphs", [])):
        p = dict(para)
        stats["paragraphs"] += 1

        serto_raw = p.get("serto", "")
        lat_marked = p.get("latin_marked") or p.get("latin") or ""
        serto_marked, m_cnt, t_cnt = align_serto_footnotes(serto_raw, lat_marked, glossary_by_num)
        p["serto_marked"] = serto_marked
        stats["fn_matched"] += m_cnt
        stats["fn_total"] += t_cnt

        lat_sents = split_latin_sentences(lat_marked)
        serto_sents = split_serto_sentences(serto_raw)
        expected = len(lat_sents) if len(lat_sents) == len(serto_sents) else 1
        sents_nl = align_dutch_sentences(p.get("nl", ""), expected, story_id, p_idx)
        if sents_nl:
            p["sentences_nl"] = sents_nl
            stats["sentences_nl_aligned"] += 1

        safe_audio = validate_surayt_url(p.get("audio_url"))
        if safe_audio:
            p["audio_url"] = safe_audio
            p["audio_verified"] = True
            stats["audio_verified"] += 1
        else:
            p["audio_verified"] = False

        enriched_paras.append(p)

    enriched_exercises, ex_cnt = normalize_story_exercises(
        story.get("exercises", []),
        enriched_paras,
    )
    stats["exercises_enriched"] = ex_cnt

    out = dict(story)
    out["paragraphs"] = enriched_paras
    out["exercises"] = enriched_exercises
    return out, stats


def run_enrichment(seed_path: Path, db_path: Path, new_content_version: str = "11") -> dict[str, int]:
    """Apply reading_texts enrichments to both surayt_seed.json and surayt.db."""
    totals = {
        "stories": 0,
        "paragraphs": 0,
        "sentences_nl_aligned": 0,
        "fn_total": 0,
        "fn_matched": 0,
        "audio_verified": 0,
        "exercises_enriched": 0,
    }

    seed_data = json.loads(seed_path.read_text(encoding="utf-8"))
    seed_stories = seed_data.get("reading_texts", [])
    enriched_by_id: dict[str, dict[str, Any]] = {}
    new_seed_stories: list[dict[str, Any]] = []

    for story in seed_stories:
        enriched, st = enrich_reading_record(story)
        new_seed_stories.append(enriched)
        enriched_by_id[enriched["id"]] = enriched
        totals["stories"] += 1
        for k, v in st.items():
            totals[k] += v

    seed_data["reading_texts"] = new_seed_stories
    seed_path.write_text(json.dumps(seed_data, ensure_ascii=False, indent=2), encoding="utf-8")

    conn = sqlite3.connect(str(db_path))
    try:
        cur = conn.cursor()
        for story_id, enriched in enriched_by_id.items():
            cur.execute(
                """
                UPDATE reading_texts
                SET paragraphs_json = ?, exercises_json = ?
                WHERE id = ?
                """,
                (
                    json.dumps(enriched["paragraphs"], ensure_ascii=False),
                    json.dumps(enriched["exercises"], ensure_ascii=False),
                    story_id,
                ),
            )
        cur.execute(
            "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('content_version', ?)",
            (new_content_version,),
        )
        conn.commit()
    finally:
        conn.close()

    return totals


if __name__ == "__main__":
    seed = SCRAPER_ROOT / "surayt_seed.json"
    db = REPO_ROOT / "mobile" / "assets" / "database" / "surayt.db"
    summary = run_enrichment(seed, db, new_content_version="11")
    print("Reading enrichment summary:", json.dumps(summary, indent=2))
