"""
Structured HTML extractors for the English Slomo Surayt online course portal
(https://textbook.surayt.com/en/Online%20Course/).

Handles:
1. Chapter .1 dialogue pages (including multi-table Serto + Latin/EN pairs
   separated by an intervening header_table h2).
2. Chapter .2 and .5 exercise pages (curated D X.2 phrase lists with hidden
   English glosses and embedded spoken dialogues such as 4.3 Maryam and Tuma).
3. Chapter .6 vocabulary tables with English glosses and separate Latin/Serto MP3s.
4. Section 5.1 full Surayt-Aramaic > English glossary (<p> entries with POS,
   gender, plural, verb root/stem, lesson refs, glosses, and usage examples).
"""

from __future__ import annotations

import re
from typing import Any
from urllib.parse import urljoin

from bs4 import BeautifulSoup, Tag

from core.url_security import validate_surayt_url
from processors.unicode_normalizer import SuraytUnicodeNormalizer
from scrapers.dom_helpers import (
    BASE_URL,
    SYRIAC_CHAR_RE,
    extract_clean_inline_text,
    normalize_audio_url,
    strip_navigation_and_get_main,
)

SPEAKER_LAT_RE = re.compile(r"^([A-Za-z\u00C0-\u024F\u1E00-\u1EFF][A-Za-z0-9\s.'-]{0,24}):\s*(.+)$")
SPEAKER_SYR_RE = re.compile(r"^([\u0710-\u074F\s]{2,28}):\s*(.+)$")
PHRASE_HEADING_RE = re.compile(
    r"learn\s+the\s+following|words\s+and\s+(?:phrases|expressions)|useful\s+(?:phrases|expressions)",
    re.IGNORECASE,
)
DIALOGUE_HEADING_RE = re.compile(
    r"practice\s+this\s+dialogue|dialogue|dialog|conversation",
    re.IGNORECASE,
)
ROOT_STEM_RE = re.compile(
    r"\[\s*([A-Za-z\u00C0-\u024F\u1E00-\u1EFFʾʿʻ'`ʔʕ]+)\s+"
    r"([IVX]+[a-z]?)\s+([\u0710-\u074F\s]+)\s*\]"
)
LESSON_REF_RE = re.compile(r"\((?:L|G|Q)\.?\s*[\d,a-zA-Z\s-]+\)")
GLOSSARY_PLURAL_RE = re.compile(r"\bpl\.\s*([^;|\[\(\u2474-\u2487]+)", re.IGNORECASE)
CIRCLED_NUM_RE = re.compile(r"[\u2474-\u2487]")

POS_TAG_MAP: dict[str, tuple[str, str | None]] = {
    "m.": ("noun", "m"),
    "f.": ("noun", "f"),
    "pl.": ("noun", "pl"),
    "sg.": ("noun", None),
    "n.": ("noun", None),
    "n. m.": ("noun", "m"),
    "n. f.": ("noun", "f"),
    "adj.": ("adjective", None),
    "adv.": ("adverb", None),
    "interj.": ("interjection", None),
    "pron.": ("pronoun", None),
    "prep.": ("preposition", None),
    "conj.": ("conjunction", None),
    "num.": ("numeral", None),
    "part.": ("particle", None),
    "v.": ("verb", None),
    "vb.": ("verb", None),
}


def resolve_portal_audio_urls(raw_href: str | None, page_url: str) -> list[str]:
    """
    Resolves a relative MP3 href against page_url first, then appends the canonical
    /files/<id>.mp3 URL if distinct, keeping only allowlisted HTTPS URLs.
    """
    if not raw_href:
        return []
    raw = str(raw_href).strip()
    if ".mp3" not in raw.lower():
        return []

    urls: list[str] = []
    joined = validate_surayt_url(urljoin(page_url, raw))
    if joined:
        urls.append(joined)
    canonical = normalize_audio_url(raw, BASE_URL)
    if canonical and canonical not in urls:
        urls.append(canonical)
    return urls


def extract_cell_audio_bindings(node: Tag | None, page_url: str) -> list[dict[str, Any]]:
    """
    Extracts ordered (text, url, fallback_urls) audio bindings from a DOM cell.
    Merges consecutive split anchors sharing the same primary URL and drops
    punctuation-only stray links when real lexical bindings exist.
    """
    if node is None:
        return []

    raw_bindings: list[dict[str, Any]] = []
    for el in node.select(
        "a[href*='.mp3'], audio source[src], audio[src], [data-audio], [data-src]"
    ):
        raw_val: str | None = None
        for attr in ("href", "src", "data-audio", "data-src"):
            val = el.get(attr)
            if val and ".mp3" in str(val).lower():
                raw_val = str(val)
                break
        resolved = resolve_portal_audio_urls(raw_val, page_url)
        if not resolved:
            continue
        primary = resolved[0]
        fallbacks = resolved[1:]
        text = extract_clean_inline_text(el)
        if raw_bindings and raw_bindings[-1]["url"] == primary:
            if text:
                raw_bindings[-1]["text"] = (raw_bindings[-1]["text"] + text).strip()
            continue
        raw_bindings.append({"text": text, "url": primary, "fallbacks": fallbacks})

    if not raw_bindings:
        return []

    def _has_lexical(txt: str) -> bool:
        return bool(
            SYRIAC_CHAR_RE.search(txt) or re.search(r"[A-Za-z0-9\u00C0-\u024F\u1E00-\u1EFF]", txt)
        )

    lexical = [b for b in raw_bindings if _has_lexical(b["text"])]
    chosen = lexical if lexical else raw_bindings

    deduped: list[dict[str, Any]] = []
    seen: set[str] = set()
    for b in chosen:
        if b["url"] not in seen:
            seen.add(b["url"])
            deduped.append(b)
    return deduped


def _collect_binding_urls(bindings: list[dict[str, Any]]) -> list[str]:
    urls: list[str] = []
    for b in bindings:
        for u in [b["url"], *b.get("fallbacks", [])]:
            if u not in urls:
                urls.append(u)
    return urls


def _extract_leaf_tables_with_meta(html: str, page_url: str) -> list[dict[str, Any]]:
    """Extracts all leaf tables in DOM order along with CSS class metadata."""
    main = strip_navigation_and_get_main(html)
    results: list[dict[str, Any]] = []

    for tbl in main.find_all("table"):
        if tbl.find("table") is not None:
            continue
        classes = [c.strip().lower() for c in (tbl.get("class") or []) if c.strip()]
        is_header_tbl = "header_table" in classes
        is_infobox = "infobox" in classes

        rows: list[list[dict[str, Any]]] = []
        for tr in tbl.find_all("tr"):
            if tr.find_parent("table") != tbl:
                continue
            tds = tr.find_all(["th", "td"], recursive=False)
            if not tds:
                continue
            row_cells: list[dict[str, Any]] = []
            for td in tds:
                txt = extract_clean_inline_text(td)
                bindings = extract_cell_audio_bindings(td, page_url)
                row_cells.append({"text": txt, "bindings": bindings})
            if any(c["text"] or c["bindings"] for c in row_cells):
                rows.append(row_cells)

        if rows:
            results.append(
                {
                    "classes": classes,
                    "is_header": is_header_tbl,
                    "is_infobox": is_infobox,
                    "rows": rows,
                }
            )
    return results


def _split_speaker_lat(text: str) -> tuple[str | None, str]:
    m = SPEAKER_LAT_RE.match(text.strip())
    if not m:
        return None, text.strip()
    return m.group(1).strip(), m.group(2).strip()


def _split_speaker_syr(text: str) -> tuple[str | None, str]:
    m = SPEAKER_SYR_RE.match(text.strip())
    if not m:
        return None, text.strip()
    return m.group(1).strip(), m.group(2).strip()


def _build_dialogue_line(
    section: str,
    chapter_num: int,
    dialogue_title: str,
    line_index: int,
    lat_raw: str,
    en_raw: str,
    serto_raw: str,
    audio_candidates: list[str],
    normalizer: SuraytUnicodeNormalizer,
) -> dict[str, Any]:
    speaker_lat, lat_body = _split_speaker_lat(lat_raw)
    _, en_body = _split_speaker_lat(en_raw) if en_raw else (None, "")
    speaker_syr, serto_body = _split_speaker_syr(serto_raw)

    surayt_lat = normalizer.normalize_latin(lat_body)
    serto_voc, serto_unvoc = normalizer.normalize_serto(serto_body)

    return {
        "section": section,
        "chapter_num": chapter_num,
        "dialogue_title": dialogue_title,
        "line_index": line_index,
        "speaker": speaker_lat,
        "speaker_serto": speaker_syr,
        "surayt_lat": surayt_lat,
        "surayt_serto": serto_voc,
        "surayt_serto_unvocalized": serto_unvoc,
        "en": en_body.strip(),
        "audio_candidates": audio_candidates,
    }


def extract_en_dialogue_page(
    html: str,
    page_url: str,
    section: str,
    chapter_num: int,
    normalizer: SuraytUnicodeNormalizer,
) -> list[dict[str, Any]]:
    """
    Extracts all intro and dialogue lines from a chapter .1 page.
    Handles separated Serto and Latin+EN tables even when a header_table (h2/h3)
    sits between them (fixing the missing 19-line Dialogue 3.1 bug).
    """
    tables = _extract_leaf_tables_with_meta(html, page_url)
    lines: list[dict[str, Any]] = []
    current_title = f"Section {section}"

    idx = 0
    while idx < len(tables):
        t_obj = tables[idx]
        rows = t_obj["rows"]

        if t_obj["is_header"]:
            hdr_text = " | ".join(c["text"] for c in rows[0] if c["text"])
            if hdr_text:
                current_title = hdr_text
            idx += 1
            continue

        is_single_col_serto = all(len(r) == 1 for r in rows) and any(
            SYRIAC_CHAR_RE.search(r[0]["text"]) for r in rows
        )
        if is_single_col_serto:
            # Look ahead past up to 2 header_table blocks for a matching Latin+EN table
            paired_idx: int | None = None
            paired_title = current_title
            for look in range(idx + 1, min(idx + 4, len(tables))):
                cand = tables[look]
                if cand["is_header"]:
                    hdr = " | ".join(c["text"] for c in cand["rows"][0] if c["text"])
                    if hdr and not SYRIAC_CHAR_RE.search(hdr):
                        paired_title = hdr
                    continue
                if len(cand["rows"]) == len(rows) and any(
                    len(r) >= 1 and not SYRIAC_CHAR_RE.search(r[0]["text"]) for r in cand["rows"]
                ):
                    paired_idx = look
                break

            if paired_idx is not None:
                lat_rows = tables[paired_idx]["rows"]
                for line_no, (s_row, l_row) in enumerate(zip(rows, lat_rows, strict=True), start=1):
                    serto_raw = s_row[0]["text"]
                    lat_raw = l_row[0]["text"]
                    en_raw = l_row[1]["text"] if len(l_row) >= 2 else ""
                    if not lat_raw or not SYRIAC_CHAR_RE.search(serto_raw):
                        continue
                    cands = _collect_binding_urls(l_row[0]["bindings"])
                    for u in _collect_binding_urls(s_row[0]["bindings"]):
                        if u not in cands:
                            cands.append(u)
                    lines.append(
                        _build_dialogue_line(
                            section,
                            chapter_num,
                            paired_title,
                            line_no,
                            lat_raw,
                            en_raw,
                            serto_raw,
                            cands,
                            normalizer,
                        )
                    )
                idx = paired_idx + 1
                continue

        # Direct 2- or 3-column table (Latin | optional EN | Serto)
        for line_no, row in enumerate(rows, start=1):
            if len(row) < 2:
                continue
            left_text = row[0]["text"]
            right_text = row[-1]["text"]
            mid_text = row[1]["text"] if len(row) >= 3 else ""
            if (
                left_text
                and not SYRIAC_CHAR_RE.search(left_text)
                and SYRIAC_CHAR_RE.search(right_text)
            ):
                cands: list[str] = []
                for cell in row:
                    for u in _collect_binding_urls(cell["bindings"]):
                        if u not in cands:
                            cands.append(u)
                lines.append(
                    _build_dialogue_line(
                        section,
                        chapter_num,
                        current_title,
                        line_no,
                        left_text,
                        mid_text,
                        right_text,
                        cands,
                        normalizer,
                    )
                )
        idx += 1

    return lines


def extract_en_exercise_dialogues_and_phrases(
    html: str,
    page_url: str,
    section: str,
    chapter_num: int,
    normalizer: SuraytUnicodeNormalizer,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """
    Extracts two high-value structures from .2 (Exercises I) and .5 (Exercises II):
      1. Embedded spoken dialogues (e.g., 1.4.5 '7. Practice this dialogue.').
      2. Curated D X.2 phrase lists ('Learn the following words and phrases/expressions').
    """
    tables = _extract_leaf_tables_with_meta(html, page_url)
    dialogues: list[dict[str, Any]] = []
    phrases: list[dict[str, Any]] = []
    current_heading = ""

    for t_obj in tables:
        rows = t_obj["rows"]
        if t_obj["is_header"]:
            current_heading = " ".join(c["text"] for c in rows[0] if c["text"]).strip()
            continue
        if t_obj["is_infobox"]:
            continue

        three_col_rows = [
            r
            for r in rows
            if len(r) >= 3
            and r[0]["text"]
            and not SYRIAC_CHAR_RE.search(r[0]["text"])
            and SYRIAC_CHAR_RE.search(r[-1]["text"])
        ]
        if not three_col_rows:
            continue

        speaker_count = sum(1 for r in three_col_rows if _split_speaker_lat(r[0]["text"])[0])
        is_dialogue = bool(DIALOGUE_HEADING_RE.search(current_heading)) or (
            speaker_count >= 3 and speaker_count >= len(three_col_rows) * 0.5
        )
        is_phrase_list = bool(PHRASE_HEADING_RE.search(current_heading))

        if is_dialogue:
            title = current_heading or f"Dialogue {section}"
            for line_no, r in enumerate(three_col_rows, start=1):
                cands: list[str] = []
                for cell in r:
                    for u in _collect_binding_urls(cell["bindings"]):
                        if u not in cands:
                            cands.append(u)
                dialogues.append(
                    _build_dialogue_line(
                        section,
                        chapter_num,
                        title,
                        line_no,
                        r[0]["text"],
                        r[1]["text"],
                        r[-1]["text"],
                        cands,
                        normalizer,
                    )
                )
        elif is_phrase_list:
            for item_no, r in enumerate(three_col_rows, start=1):
                surayt_lat = normalizer.normalize_latin(r[0]["text"])
                serto_voc, serto_unvoc = normalizer.normalize_serto(r[-1]["text"])
                if not surayt_lat or not serto_voc:
                    continue
                lat_cands = _collect_binding_urls(r[0]["bindings"])
                serto_cands = _collect_binding_urls(r[-1]["bindings"])
                combined = list(lat_cands)
                for u in serto_cands:
                    if u not in combined:
                        combined.append(u)
                phrases.append(
                    {
                        "section": section,
                        "chapter_num": chapter_num,
                        "heading": current_heading,
                        "order_index": item_no,
                        "surayt_lat": surayt_lat,
                        "surayt_serto": serto_voc,
                        "surayt_serto_unvocalized": serto_unvoc,
                        "en": r[1]["text"].strip(),
                        "audio_lat_candidates": lat_cands,
                        "audio_serto_candidates": serto_cands,
                        "audio_candidates": combined,
                    }
                )

    return dialogues, phrases


def _parse_en_vocab_lemma(raw_lat: str, raw_serto: str) -> dict[str, Any]:
    cleaned_lat = LESSON_REF_RE.sub("", raw_lat).strip()
    gender: str | None = None
    if re.search(r"\(f\.\)", cleaned_lat, re.IGNORECASE):
        gender = "f"
    elif re.search(r"\(m\.\)", cleaned_lat, re.IGNORECASE):
        gender = "m"
    elif re.search(r"^\s*\(?pl\.\)?", cleaned_lat, re.IGNORECASE):
        gender = "pl"

    plural_lat: str | None = None
    pl_split = re.split(r",?\s*\(?pl\.\)?\s*", cleaned_lat, maxsplit=1, flags=re.IGNORECASE)
    lemma_lat = pl_split[0].strip()
    if len(pl_split) > 1 and pl_split[1].strip():
        plural_lat = pl_split[1].strip().rstrip(",;")

    lemma_lat = re.sub(r"\s*\((?:m\.|f\.|sg\.|pl\.)\)", "", lemma_lat, flags=re.IGNORECASE).strip(
        " ,;"
    )

    serto_cleaned = LESSON_REF_RE.sub("", raw_serto).strip()
    serto_cleaned = re.sub(r"\s*\([\u0710-\u074F]+\)", "", serto_cleaned).strip()
    serto_parts = re.split(r"[,\u060C;\u061B/]+", serto_cleaned, maxsplit=1)
    lemma_serto = serto_parts[0].strip()
    plural_serto = (
        serto_parts[1].strip() if len(serto_parts) > 1 and serto_parts[1].strip() else None
    )

    return {
        "lemma_lat": lemma_lat,
        "gender": gender,
        "plural_lat": plural_lat,
        "lemma_serto": lemma_serto,
        "plural_serto": plural_serto,
    }


def extract_en_chapter_vocab(
    html: str,
    page_url: str,
    section: str,
    chapter_num: int,
    normalizer: SuraytUnicodeNormalizer,
) -> list[dict[str, Any]]:
    """Extracts English chapter .6 Vocabulary (Luho d mele) tables with audio links."""
    tables = _extract_leaf_tables_with_meta(html, page_url)
    words: list[dict[str, Any]] = []

    for t_obj in tables:
        if t_obj["is_header"] or t_obj["is_infobox"]:
            continue
        for row in t_obj["rows"]:
            if len(row) < 3:
                continue
            raw_left, raw_mid, raw_right = row[0]["text"], row[1]["text"], row[-1]["text"]
            if not raw_left or not SYRIAC_CHAR_RE.search(raw_right):
                continue
            if raw_left.lower().startswith("luḥo d mele"):
                continue

            parsed = _parse_en_vocab_lemma(raw_left, raw_right)
            surayt_lat = normalizer.normalize_latin(parsed["lemma_lat"])
            serto_voc, serto_unvoc = normalizer.normalize_serto(parsed["lemma_serto"])
            if not surayt_lat or not serto_voc:
                continue

            lat_b = row[0]["bindings"]
            serto_b = row[-1]["bindings"]
            lat_cands = _collect_binding_urls(lat_b[:1])
            serto_cands = _collect_binding_urls(serto_b[:1])
            combined = list(lat_cands)
            for u in serto_cands:
                if u not in combined:
                    combined.append(u)

            words.append(
                {
                    "section": section,
                    "chapter_num": chapter_num,
                    "surayt_lat": surayt_lat,
                    "surayt_serto": serto_voc,
                    "surayt_serto_unvocalized": serto_unvoc,
                    "en": raw_mid.strip(),
                    "gender": parsed["gender"],
                    "plural_lat": (
                        normalizer.normalize_latin(parsed["plural_lat"])
                        if parsed["plural_lat"]
                        else None
                    ),
                    "plural_serto": (
                        normalizer.normalize_serto(parsed["plural_serto"])[0]
                        if parsed["plural_serto"]
                        else None
                    ),
                    "audio_lat_candidates": lat_cands,
                    "audio_serto_candidates": serto_cands,
                    "audio_candidates": combined,
                }
            )
    return words


def extract_en_glossary_5_1(
    html: str,
    normalizer: SuraytUnicodeNormalizer,
) -> list[dict[str, Any]]:
    """
    Parses the inline-styled <p> entries on 5.1 Surayt-Aramaic > English into
    clean linguistic metadata (POS, gender, plural, verb root/stem, glosses, examples).
    """
    soup = BeautifulSoup(html, "lxml")
    main = soup.select_one("article section") or strip_navigation_and_get_main(html)
    entries: list[dict[str, Any]] = []

    for p in main.find_all("p"):
        full_text = extract_clean_inline_text(p)
        if not full_text or len(full_text) < 4:
            continue

        # Headword spans: <strong><span style="color: #000070;">...</span></strong>
        headwords_raw: list[str] = []
        for st in p.find_all("strong"):
            colored = st.find("span", style=re.compile(r"#000070", re.IGNORECASE))
            txt = extract_clean_inline_text(colored or st)
            if txt and not SYRIAC_CHAR_RE.search(txt):
                headwords_raw.append(txt.strip(" ,;-"))
        if not headwords_raw:
            continue

        primary_lat = normalizer.normalize_latin(headwords_raw[0])
        if not primary_lat:
            continue

        # Serto spans (Serto Jerusalem font or Syriac text)
        serto_chunks: list[str] = []
        for sp in p.find_all("span", style=re.compile(r"Serto", re.IGNORECASE)):
            txt = extract_clean_inline_text(sp)
            if txt and SYRIAC_CHAR_RE.search(txt):
                serto_chunks.append(txt.strip(" ,،;"))
        primary_serto = ""
        primary_serto_unvoc = ""
        if serto_chunks:
            first_serto = re.split(r"[,\u060C;]+", serto_chunks[0], maxsplit=1)[0].strip()
            primary_serto, primary_serto_unvoc = normalizer.normalize_serto(first_serto)

        # Verb root & stem: [bdy I ܒܕܝ]
        root_radicals: str | None = None
        verb_stem: str | None = None
        root_serto: str | None = None
        m_root = ROOT_STEM_RE.search(full_text)
        if m_root:
            root_radicals = m_root.group(1).strip()
            verb_stem = m_root.group(2).strip()
            root_serto = m_root.group(3).strip()

        # POS & gender from <em>(...)</em>
        part_of_speech: str | None = "verb" if root_radicals else None
        gender: str | None = None
        for em in p.find_all("em"):
            em_txt = extract_clean_inline_text(em).strip("() ").lower()
            if em_txt in POS_TAG_MAP:
                pos_val, gen_val = POS_TAG_MAP[em_txt]
                if part_of_speech is None:
                    part_of_speech = pos_val
                if gen_val and gender is None:
                    gender = gen_val

        # Plural extraction: read ONLY bold Latin spans after 'pl.' and strip any English glosses
        plural_lat: str | None = None
        if re.search(r"\bpl\.", full_text, re.IGNORECASE):
            # Collect English gloss strings so we never leak glosses into plural_lat
            gloss_texts = {
                extract_clean_inline_text(sp).strip(" ,;|")
                for sp in p.find_all("span", style=re.compile(r"#066606", re.IGNORECASE))
            }
            m_pl = GLOSSARY_PLURAL_RE.search(full_text)
            if m_pl:
                pl_slice = SYRIAC_CHAR_RE.sub("", m_pl.group(1))
                for gt in sorted(gloss_texts, key=len, reverse=True):
                    if gt and gt in pl_slice:
                        pl_slice = pl_slice.split(gt, 1)[0]
                pl_slice = CIRCLED_NUM_RE.split(pl_slice, maxsplit=1)[0]
                pl_clean = re.sub(r"\s+", " ", pl_slice).strip(" ,;-()")
                if pl_clean and re.search(r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]", pl_clean):
                    plural_lat = normalizer.normalize_latin(pl_clean)

        # English glosses: color #066606
        glosses: list[str] = []
        for sp in p.find_all("span", style=re.compile(r"#066606", re.IGNORECASE)):
            g = extract_clean_inline_text(sp).strip(" ,;|")
            if g and g not in glosses:
                glosses.append(g)

        # Usage examples: color #706d10
        examples: list[str] = []
        for sp in p.find_all("span", style=re.compile(r"#706d10", re.IGNORECASE)):
            ex = extract_clean_inline_text(sp).strip(" |")
            if ex and ex not in examples:
                examples.append(ex)

        lesson_refs = [m.group(0).strip("()") for m in LESSON_REF_RE.finditer(full_text)]

        entries.append(
            {
                "surayt_lat": primary_lat,
                "headwords_lat": headwords_raw,
                "surayt_serto": primary_serto,
                "surayt_serto_unvocalized": primary_serto_unvoc,
                "part_of_speech": part_of_speech or "other",
                "gender": gender,
                "plural_lat": plural_lat,
                "root_radicals": root_radicals,
                "verb_stem": verb_stem,
                "root_serto": root_serto,
                "en_glosses": glosses,
                "examples": examples,
                "lesson_refs": lesson_refs,
            }
        )

    return entries
