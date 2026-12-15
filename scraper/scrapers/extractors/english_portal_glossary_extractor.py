"""
Structured HTML extractor for Section 5.1 (Surayt-Aramaic > English Glossary)
on the English Slomo Surayt portal.
"""

from __future__ import annotations

import re
from typing import Any

from bs4 import BeautifulSoup

from processors.unicode_normalizer import SuraytUnicodeNormalizer
from scrapers.dom_helpers import (
    SYRIAC_CHAR_RE,
    extract_clean_inline_text,
    strip_navigation_and_get_main,
)

ROOT_STEM_RE = re.compile(
    r"\[\s*([A-Za-z\u00C0-\u024F\u1E00-\u1EFFʾʿʻ'`ʔʕ]+)\s+"
    r"([IVX]+[a-z]?)\s+([\u0710-\u074F\s]+)\s*\]"
)
LESSON_REF_RE = re.compile(r"\((?:L|G|Q)\.?\s*[\d,a-zA-Z\s-]+\)")
GLOSSARY_PLURAL_RE = re.compile(r"\bpl\.\s*([^;|\[\(\u2474-\u2487]+)", re.IGNORECASE)
CIRCLED_NUM_RE = re.compile(r"[\u2474-\u2487]")
STYLE_HEADWORD_RE = re.compile(r"#000070", re.IGNORECASE)
STYLE_SERTO_RE = re.compile(r"Serto", re.IGNORECASE)
STYLE_GLOSS_RE = re.compile(r"#066606", re.IGNORECASE)
STYLE_EXAMPLE_RE = re.compile(r"#706d10", re.IGNORECASE)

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
            colored = st.find("span", style=STYLE_HEADWORD_RE)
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
        for sp in p.find_all("span", style=STYLE_SERTO_RE):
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

        # English glosses: color #066606 (scanned once per paragraph)
        glosses: list[str] = []
        for sp in p.find_all("span", style=STYLE_GLOSS_RE):
            g = extract_clean_inline_text(sp).strip(" ,;|")
            if g and g not in glosses:
                glosses.append(g)

        # Plural extraction: strip any English glosses or circled sense numbers
        plural_lat: str | None = None
        if re.search(r"\bpl\.", full_text, re.IGNORECASE):
            m_pl = GLOSSARY_PLURAL_RE.search(full_text)
            if m_pl:
                pl_slice = SYRIAC_CHAR_RE.sub("", m_pl.group(1))
                for gt in sorted(glosses, key=len, reverse=True):
                    if gt and gt in pl_slice:
                        pl_slice = pl_slice.split(gt, 1)[0]
                pl_slice = CIRCLED_NUM_RE.split(pl_slice, maxsplit=1)[0]
                pl_clean = re.sub(r"\s+", " ", pl_slice).strip(" ,;-()")
                if pl_clean and re.search(r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]", pl_clean):
                    plural_lat = normalizer.normalize_latin(pl_clean)

        # Usage examples: color #706d10
        examples: list[str] = []
        for sp in p.find_all("span", style=STYLE_EXAMPLE_RE):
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
