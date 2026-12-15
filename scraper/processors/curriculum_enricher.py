"""
Deterministic family-first curriculum enricher for surayt.db.

Applies:
1. Schema columns: words.priority_tier (1=core spoken, 2=standard, 3=alphabet/phonetic)
   and lesson_words.order_index (explicit pedagogical order within each lesson).
2. Communicative family-first lesson ordering (lessons.order_index 1..24) while
   preserving all existing lesson.id keys so user SRS/exam progress stays intact.
3. Upserts 606 validated spoken dialogue lines into sentences (with verified audio
   and natural Dutch translations).
4. Upserts 123 curated D X.2 everyday phrases into words + lesson_words with
   priority_tier=1 and order_index=1..99.
5. Promotes high-frequency household/family words (including water & bread from Part 2)
   to priority_tier=1 and demotes Alphabet I/II phonetic examples to priority_tier=3.
6. Merges 5.1 Glossary linguistic metadata (part_of_speech, gender, plural_lat,
   root_radicals) into words and bumps app_meta.content_version to '12'.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import logging
import re
import sqlite3
import sys
from pathlib import Path

SCRAPER_DIR = Path(__file__).resolve().parent.parent
if str(SCRAPER_DIR) not in sys.path:
    sys.path.insert(0, str(SCRAPER_DIR))

from data.spiral_curriculum_data import (  # noqa: E402
    H6_CONSTRUCTION_SEARCH_KEYS,
    SPIRAL_EXTRA_LESSONS,
    SPIRAL_LESSON_ORDER,
    SPIRAL_SPLIT_GROUPS,
)
from processors.db_builder import MOBILE_DB_PATH, SuraytDatabaseBuilder  # noqa: E402
from processors.unicode_normalizer import SuraytUnicodeNormalizer  # noqa: E402
from scrapers.extractors.course_extractors import make_sentence_id  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

TRANSLATED_STAGING_PATH = SCRAPER_DIR / "data" / "en_portal_nl_translated.json"
NEW_CONTENT_VERSION = "17"
CIRCLED_NUM_RE = re.compile(r"[\u2474-\u2487]")

# Maps textbook chapter number (1..24) -> stable lesson_id
CHAPTER_TO_LESSON_ID: dict[int, str] = {
    1: "lesson_01_olafbeth-1",
    2: "lesson_02_olafbeth-2",
    3: "lesson_03_slomo",
    4: "lesson_04_iqartho",
    5: "lesson_05_madrasto",
    6: "lesson_06_bayto",
    7: "lesson_07_suqo",
    8: "lesson_08_zabno",
    9: "lesson_09_surgodo",
    10: "lesson_10_muklo",
    11: "lesson_11_jule-w-gawne",
    12: "lesson_12_mazracto",
    13: "lesson_13_cedo-zcuro",
    14: "lesson_14_su-taxtor",
    15: "lesson_15_spor",
    16: "lesson_16_tlobo-w-gworo",
    17: "lesson_17_mazlo-l-turabdin",
    18: "lesson_18_muzogo-w-maye",
    19: "lesson_19_me-turabdin-l-berlin",
    20: "lesson_20_yulfono",
    21: "lesson_21_sohdutho-du-qloco",
    22: "lesson_22_zabno-xalyo",
    23: "lesson_23_muklo-w-mastyo",
    24: "lesson_24_mutoyo",
}

# Communicative family-first order_index (1..24) preserving stable lesson IDs
FAMILY_FIRST_LESSON_ORDER: dict[str, tuple[int, str, str]] = {
    "lesson_03_slomo": (
        1,
        "Begroeten & voorstellen",
        "Start direct met alledaags Suryoyo: begroeten, voorstellen en vragen hoe het gaat.",
    ),
    "lesson_04_iqartho": (
        2,
        "Familie (oom, opa & oma)",
        "Praat over je ouders, broers, zussen, ooms, tantes, opa en oma.",
    ),
    "lesson_10_muklo": (
        3,
        "Op bezoek, eten & gastvrijheid",
        "Ontvang familie, bied koffie, thee, water en brood aan en spreek over eten.",
    ),
    "lesson_06_bayto": (
        4,
        "Thuis & het huis",
        "Benoem kamers, spullen in huis en dagelijkse bezigheden thuis.",
    ),
    "lesson_08_zabno": (
        5,
        "Tijd & afspreken",
        "Klokkijken, dagdelen benoemen en eenvoudig met familie afspreken.",
    ),
    "lesson_14_su-taxtor": (
        6,
        "Bellen & gezondheid",
        "Familie opbellen, vragen hoe iemand zich voelt en praten over gezondheid.",
    ),
    "lesson_07_suqo": (
        7,
        "Het lichaam",
        "Lichaamsdelen benoemen en aangeven waar iets pijn doet.",
    ),
    "lesson_05_madrasto": (
        8,
        "School & leren",
        "Vertellen over school, studie, lessen en leren.",
    ),
    "lesson_09_surgodo": (
        9,
        "Kalender & seizoenen",
        "Dagen van de week, maanden, verjaardagen en seizoenen.",
    ),
    "lesson_11_jule-w-gawne": (
        10,
        "Kleding & kleuren",
        "Kleding kopen, kleuren benoemen en complimenten geven.",
    ),
    "lesson_12_mazracto": (
        11,
        "Op bezoek op het dorp",
        "Gasten ontvangen, dieren en het leven op het platteland.",
    ),
    "lesson_13_cedo-zcuro": (
        12,
        "Feestdagen & Kerstmis",
        "Kerst, nieuwjaar en familiefeesten vieren in de diaspora.",
    ),
    "lesson_15_spor": (
        13,
        "Sport & vrije tijd",
        "Praten over voetbal, hobby's en wat je in het weekend doet.",
    ),
    "lesson_16_tlobo-w-gworo": (
        14,
        "Liefde & huwelijk",
        "Felicitaties, verloving, bruiloft en tradities.",
    ),
    "lesson_01_olafbeth-1": (
        15,
        "Schriftverdieping: alfabet I",
        "Extra lees- en klankwoorden bij deel I van het Serto-alfabet.",
    ),
    "lesson_02_olafbeth-2": (
        16,
        "Schriftverdieping: klanken & klinkers",
        "Extra fonetische oefenwoorden en klinkertekens bij deel II.",
    ),
    "lesson_17_mazlo-l-turabdin": (
        17,
        "Reis naar Tur Abdin",
        "Reizen en familiebezoek in Tur Abdin.",
    ),
    "lesson_18_muzogo-w-maye": (18, "Klimaat & water", "Het weer, klimaat en natuur."),
    "lesson_19_me-turabdin-l-berlin": (
        19,
        "Van Tur Abdin naar Berlijn",
        "Geschiedenis en verhalen uit de diaspora.",
    ),
    "lesson_20_yulfono": (20, "Studie & opleiding", "Hoger onderwijs, beroep en toekomst."),
    "lesson_21_sohdutho-du-qloco": (21, "Rijbewijs & verkeer", "Onderweg, rijden en verkeer."),
    "lesson_22_zabno-xalyo": (22, "Vrije tijd II", "Uitgebreid praten over vrije tijd en cultuur."),
    "lesson_23_muklo-w-mastyo": (23, "Eten & drinken II", "Uitgebreide keuken en recepten."),
    "lesson_24_mutoyo": (24, "Communicatie", "Media, telefoongesprekken en moderne communicatie."),
}

# Core everyday words (normalized search keys) that always get priority_tier=1
CORE_SPOKEN_SEARCH_KEYS: set[str] = {
    "slomo",
    "b sayno",
    "tawdi",
    "aydarbo",
    "tawwo",
    "tawto",
    "tawwe",
    "e",
    "lo",
    "ono",
    "hat",
    "hatu",
    "esmo",
    "esmi",
    "esmux",
    "esmax",
    "subqono",
    "fes be slomo",
    "zoxu be slomo",
    "babo",
    "emo",
    "ahuno",
    "hoto",
    "cammo",
    "camto",
    "holo",
    "holto",
    "qasso",
    "qasto",
    "abro",
    "barto",
    "iqarto",
    "gawro",
    "atto",
    "bayto",
    "maye",
    "lahmo",
    "qahwa",
    "cay",
    "muklo",
    "hanyuto",
    "cal cayni",
    "basimo",
    "galabe",
    "men",
    "mayko",
    "ayko",
    "kmo",
    "ema",
    "harke",
    "tamo",
    "yawmo",
    "adyauma",
    "ramhul",
    "atmal",
}

# Essential words from Part 2 promoted into early practical lessons via lesson_words
EARLY_WORD_PROMOTIONS: list[tuple[str, str, int]] = [
    # (surayt_lat_search, target_lesson_id, order_index)
    ("maye", "lesson_10_muklo", 105),
    ("lahmo", "lesson_10_muklo", 106),
]

ALPHABET_LESSON_IDS: frozenset[str] = frozenset({"lesson_01_olafbeth-1", "lesson_02_olafbeth-2"})


def _ensure_columns(cur: sqlite3.Cursor) -> None:
    word_cols = {r[1] for r in cur.execute("PRAGMA table_info(words)").fetchall()}
    if "priority_tier" not in word_cols:
        cur.execute("ALTER TABLE words ADD COLUMN priority_tier INTEGER NOT NULL DEFAULT 2")

    lw_cols = {r[1] for r in cur.execute("PRAGMA table_info(lesson_words)").fetchall()}
    if "order_index" not in lw_cols:
        cur.execute("ALTER TABLE lesson_words ADD COLUMN order_index INTEGER NOT NULL DEFAULT 1000")


def _make_phrase_word_id(chapter_num: int, surayt_lat: str) -> str:
    clean_slug = re.sub(r"[^a-z0-9]", "", surayt_lat.lower())[:12]
    short_hash = hashlib.md5(
        surayt_lat.strip().lower().encode("utf-8"), usedforsecurity=False
    ).hexdigest()[:6]
    return f"w_p{chapter_num:02d}_{clean_slug}_{short_hash}"


def enrich_surayt_database(
    db_path: Path = MOBILE_DB_PATH,
    staging_path: Path = TRANSLATED_STAGING_PATH,
) -> dict[str, int]:
    """Applies the family-first curriculum, translated dialogues/phrases, and 5.1 metadata."""
    normalizer = SuraytUnicodeNormalizer()
    staging = json.loads(staging_path.read_text(encoding="utf-8"))

    conn = sqlite3.connect(str(db_path))
    try:
        conn.execute("PRAGMA foreign_keys = ON;")
        cur = conn.cursor()
        _ensure_columns(cur)

        stats = {
            "lessons_reordered": 0,
            "dialogues_upserted": 0,
            "phrases_upserted": 0,
            "metadata_upgraded": 0,
            "tier1_words": 0,
            "tier3_words": 0,
        }

        # 1. Upsert spiral extra lessons and reorder all lessons (1..31)
        existing_lessons = {r[0] for r in cur.execute("SELECT id FROM lessons").fetchall()}
        for extra in SPIRAL_EXTRA_LESSONS:
            # Only insert spiral extra lessons when their parent chapter exists in this DB
            parent_prefix = str(extra["id"]).split("_")[1][:2]
            if not any(lid.startswith(f"lesson_{parent_prefix}_") for lid in existing_lessons):
                continue
            cur.execute(
                """
                INSERT INTO lessons (
                    id, slug, title_nl, title_surayt_lat, title_surayt_serto,
                    location_theme, cefr_level, order_index, course_part,
                    source_section, description_nl
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    slug = excluded.slug,
                    title_nl = excluded.title_nl,
                    title_surayt_lat = excluded.title_surayt_lat,
                    title_surayt_serto = excluded.title_surayt_serto,
                    location_theme = excluded.location_theme,
                    cefr_level = excluded.cefr_level,
                    order_index = excluded.order_index,
                    course_part = excluded.course_part,
                    source_section = excluded.source_section,
                    description_nl = excluded.description_nl
                """,
                (
                    extra["id"],
                    extra["slug"],
                    extra["title_nl"],
                    extra["title_surayt_lat"],
                    extra["title_surayt_serto"],
                    extra["location_theme"],
                    extra["cefr_level"],
                    extra["order_index"],
                    extra["course_part"],
                    extra["source_section"],
                    extra["description_nl"],
                ),
            )
            existing_lessons.add(str(extra["id"]))

        for lid, (new_order, new_title, new_desc) in SPIRAL_LESSON_ORDER.items():
            if lid not in existing_lessons:
                continue
            cur.execute(
                """
                UPDATE lessons
                SET order_index = ?, title_nl = ?, description_nl = ?
                WHERE id = ?
                """,
                (new_order, new_title, new_desc, lid),
            )
            stats["lessons_reordered"] += 1

        # 2. Upsert all validated spoken dialogue lines into sentences
        for d in staging.get("dialogues", []):
            ch_num = int(d.get("chapter_num") or 0)
            lesson_id = CHAPTER_TO_LESSON_ID.get(ch_num)
            if not lesson_id or lesson_id not in existing_lessons:
                continue
            surayt_lat = normalizer.normalize_latin(d["surayt_lat"])
            serto_voc, serto_unvoc = normalizer.normalize_serto(d["surayt_serto"])
            nl_tr = d.get("nl", "").strip()
            en_tr = d.get("en", "").strip()
            audio_url = d.get("audio_url")
            if not surayt_lat or not serto_voc or not nl_tr or not audio_url:
                continue

            sent_id = make_sentence_id(ch_num, surayt_lat)
            tokens = [
                normalizer.normalize_latin(t)
                for t in re.split(r"[\s,.?!:;]+", surayt_lat)
                if t.strip()
            ]
            cefr = "A1" if ch_num <= 8 else ("A2" if ch_num <= 15 else "B1")
            cur.execute(
                """
                INSERT INTO sentences (
                    id, lesson_id, source_section, surayt_lat, surayt_serto,
                    surayt_serto_unvocalized, translation_nl, translation_en, translation_de,
                    cefr_level, category, audio_url, audio_alt_url, audio_verified,
                    audio_local, word_tokens_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', ?, 'dialoog', ?, NULL, 1, NULL, ?)
                ON CONFLICT(id) DO UPDATE SET
                    lesson_id = excluded.lesson_id,
                    source_section = excluded.source_section,
                    translation_nl = CASE
                        WHEN length(excluded.translation_nl) > 0 THEN excluded.translation_nl
                        ELSE sentences.translation_nl
                    END,
                    translation_en = CASE
                        WHEN length(excluded.translation_en) > 0 THEN excluded.translation_en
                        ELSE sentences.translation_en
                    END,
                    audio_url = COALESCE(excluded.audio_url, sentences.audio_url),
                    audio_verified = 1
                """,
                (
                    sent_id,
                    lesson_id,
                    d.get("section", ""),
                    surayt_lat,
                    serto_voc,
                    serto_unvoc,
                    nl_tr,
                    en_tr,
                    cefr,
                    audio_url,
                    json.dumps(tokens, ensure_ascii=False),
                ),
            )
            stats["dialogues_upserted"] += 1

        # Build lookup of existing words by normalized surayt_lat
        word_id_by_lat: dict[str, str] = {}
        for row in cur.execute("SELECT id, surayt_lat FROM words").fetchall():
            if row[1]:
                k = normalizer.normalize_latin(row[1]).lower()
                word_id_by_lat.setdefault(k, row[0])

        # 3. Upsert curated D X.2 everyday phrases as priority_tier=1 with order_index 1..99
        for p in staging.get("phrase_lists", []):
            ch_num = int(p.get("chapter_num") or 0)
            lesson_id = CHAPTER_TO_LESSON_ID.get(ch_num)
            if not lesson_id or lesson_id not in existing_lessons:
                continue
            surayt_lat = normalizer.normalize_latin(p["surayt_lat"])
            serto_voc, serto_unvoc = normalizer.normalize_serto(p["surayt_serto"])
            nl_tr = p.get("nl", "").strip()
            en_tr = p.get("en", "").strip()
            audio_url = p.get("audio_url")
            if not surayt_lat or not serto_voc or not nl_tr or not audio_url:
                continue

            lat_key = surayt_lat.lower()
            existing_wid = word_id_by_lat.get(lat_key)
            raw_order = int(p.get("order_index") or 50)
            is_multi_word = len(surayt_lat.split()) > 1
            # Single-word building blocks come FIRST (1..49); multi-word phrases come AFTER (150..249)
            order_idx = (150 + raw_order) if is_multi_word else raw_order

            if existing_wid:
                cur.execute(
                    """
                    UPDATE words
                    SET priority_tier = 1,
                        translation_en = CASE
                            WHEN length(translation_en) = 0 THEN ?
                            ELSE translation_en
                        END
                    WHERE id = ?
                    """,
                    (en_tr, existing_wid),
                )
                wid = existing_wid
            else:
                wid = _make_phrase_word_id(ch_num, surayt_lat)
                lat_search = SuraytDatabaseBuilder.strip_latin_diacritics_for_search(surayt_lat)
                pos = "phrase" if " " in surayt_lat else "other"
                cefr = "A1" if ch_num <= 8 else ("A2" if ch_num <= 15 else "B1")
                cur.execute(
                    """
                    INSERT INTO words (
                        id, lesson_id, source_section, surayt_lat, surayt_lat_search,
                        surayt_serto, surayt_serto_unvocalized, root_radicals, part_of_speech,
                        gender, plural_lat, plural_serto, translation_nl, translation_en,
                        translation_de, audio_url, audio_alt_url, audio_verified, audio_local,
                        cefr_level, category, priority_tier
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, NULL, NULL, NULL, ?, ?, '', ?, NULL, 1, NULL, ?, 'alledaags', 1)
                    ON CONFLICT(id) DO UPDATE SET
                        translation_nl = excluded.translation_nl,
                        translation_en = excluded.translation_en,
                        audio_url = excluded.audio_url,
                        audio_verified = 1,
                        priority_tier = 1
                    """,
                    (
                        wid,
                        lesson_id,
                        p.get("section", ""),
                        surayt_lat,
                        lat_search,
                        serto_voc,
                        serto_unvoc,
                        pos,
                        nl_tr,
                        en_tr,
                        audio_url,
                        cefr,
                    ),
                )
                word_id_by_lat[lat_key] = wid
                stats["phrases_upserted"] += 1

            cur.execute(
                """
                INSERT INTO lesson_words (lesson_id, word_id, source_section, context_translation_nl, order_index)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(lesson_id, word_id) DO UPDATE SET
                    order_index = excluded.order_index,
                    context_translation_nl = COALESCE(excluded.context_translation_nl, lesson_words.context_translation_nl)
                """,
                (lesson_id, wid, p.get("section", ""), nl_tr, order_idx),
            )

        # 4. Promote single-word core everyday building blocks (1..49) strictly BEFORE phrases (150..249)
        for row in cur.execute(
            "SELECT id, lesson_id, surayt_lat, surayt_lat_search FROM words"
        ).fetchall():
            wid, lid, lat_raw, lat_search = (
                row[0],
                row[1],
                (row[2] or "").strip(),
                (row[3] or "").strip().lower(),
            )
            is_multi_word = len(lat_raw.split()) > 1
            if lat_search in CORE_SPOKEN_SEARCH_KEYS:
                cur.execute("UPDATE words SET priority_tier = 1 WHERE id = ?", (wid,))
                target_ord = 155 if is_multi_word else 40
                cur.execute(
                    """
                    UPDATE lesson_words
                    SET order_index = CASE
                        WHEN ? THEN MAX(order_index, 150)
                        ELSE MIN(order_index, ?)
                    END
                    WHERE word_id = ?
                    """,
                    (1 if is_multi_word else 0, target_ord, wid),
                )
            elif lid in ALPHABET_LESSON_IDS:
                cur.execute(
                    "UPDATE words SET priority_tier = 3 WHERE id = ? AND priority_tier = 2",
                    (wid,),
                )

        # 5. Promote essential Part 2 words (water, bread) into early practical lessons
        for search_key, target_lid, target_order in EARLY_WORD_PROMOTIONS:
            if target_lid not in existing_lessons:
                continue
            match = cur.execute(
                "SELECT id, translation_nl FROM words WHERE surayt_lat_search = ? LIMIT 1",
                (search_key,),
            ).fetchone()
            if match:
                cur.execute("UPDATE words SET priority_tier = 1 WHERE id = ?", (match[0],))
                cur.execute(
                    """
                    INSERT INTO lesson_words (lesson_id, word_id, source_section, context_translation_nl, order_index)
                    VALUES (?, ?, 'promoted_core', ?, ?)
                    ON CONFLICT(lesson_id, word_id) DO UPDATE SET
                        order_index = MIN(lesson_words.order_index, excluded.order_index)
                    """,
                    (target_lid, match[0], match[1], target_order),
                )

        # 6. Merge 5.1 Glossary metadata upgrades & sanitize polluted plural_lat values
        def _sanitize_plural(raw_pl: str | None, en_glosses: list[str]) -> str | None:
            if not raw_pl:
                return None
            cleaned = CIRCLED_NUM_RE.split(raw_pl, maxsplit=1)[0]
            cleaned = cleaned.split("→", 1)[0]
            for g_txt in sorted(en_glosses, key=len, reverse=True):
                if g_txt and g_txt in cleaned:
                    cleaned = cleaned.split(g_txt, 1)[0]
            # Strip trailing comma-joined English glosses like 'matter,thing,procedure' or 'subway,city train'
            cleaned = re.sub(r"\s+[a-z][a-z\s-]*,.*$", "", cleaned)
            cleaned = re.sub(r"\s+", " ", cleaned).strip(" ,;-()")
            if not cleaned or not re.search(r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]", cleaned):
                return None
            return normalizer.normalize_latin(cleaned)

        # First clear any previously polluted plural_lat rows in surayt.db
        for row in cur.execute(
            "SELECT id, plural_lat FROM words WHERE plural_lat IS NOT NULL"
        ).fetchall():
            wid_p, pl_val = row[0], row[1]
            if (
                CIRCLED_NUM_RE.search(pl_val)
                or ")" in pl_val
                or "→" in pl_val
                or re.search(r"\s+[a-z][a-z\s-]*,", pl_val)
            ):
                repaired = _sanitize_plural(pl_val, [])
                cur.execute("UPDATE words SET plural_lat = ? WHERE id = ?", (repaired, wid_p))

        for g in staging.get("glossary_metadata", []):
            lat_key = normalizer.normalize_latin(g["surayt_lat"]).lower()
            wid = word_id_by_lat.get(lat_key)
            if not wid:
                continue
            pos = g.get("part_of_speech")
            gender = g.get("gender")
            plural_lat = _sanitize_plural(g.get("plural_lat"), g.get("en_glosses", []))
            root_rad = g.get("root_radicals")
            en_gloss = ", ".join(g.get("en_glosses", [])[:3]).strip()

            cur.execute(
                """
                UPDATE words
                SET part_of_speech = CASE
                        WHEN part_of_speech = 'noun' AND ? NOT IN ('noun', 'other') THEN ?
                        ELSE part_of_speech
                    END,
                    gender = COALESCE(gender, ?),
                    plural_lat = COALESCE(plural_lat, ?),
                    root_radicals = COALESCE(root_radicals, ?),
                    translation_en = CASE
                        WHEN length(translation_en) = 0 AND length(?) > 0 THEN ?
                        ELSE translation_en
                    END
                WHERE id = ?
                """,
                (pos, pos, gender, plural_lat, root_rad, en_gloss, en_gloss, wid),
            )
            if cur.rowcount > 0:
                stats["metadata_upgraded"] += 1

        # 7. Idempotently partition big starter chapters into spiral lessons (zero lost words)
        for parent_id, targets in SPIRAL_SPLIT_GROUPS:
            if parent_id not in existing_lessons:
                continue
            active_targets = [t for t in targets if t[0] in existing_lessons]
            if len(active_targets) <= 1:
                continue
            group_ids = [t[0] for t in active_targets]
            pool_rows: list[tuple[object, ...]] = []
            for gid in group_ids:
                pool_rows.extend(
                    cur.execute(
                        """
                        SELECT
                            lw.word_id, lw.source_section, lw.context_translation_nl, lw.order_index,
                            w.priority_tier, w.surayt_lat, w.surayt_lat_search
                        FROM lesson_words lw
                        JOIN words w ON w.id = lw.word_id
                        WHERE lw.lesson_id = ?
                        """,
                        (gid,),
                    ).fetchall()
                )
            if not pool_rows:
                continue

            by_wid: dict[str, tuple[object, ...]] = {}
            for r in pool_rows:
                wid = str(r[0])
                if wid not in by_wid or int(r[3]) < int(by_wid[wid][3]):
                    by_wid[wid] = r

            remaining = list(by_wid.values())
            for gid in group_ids:
                cur.execute("DELETE FROM lesson_words WHERE lesson_id = ?", (gid,))

            for target_lid, max_count, prefer_phrases in active_targets:
                if max_count is None:
                    chosen = list(remaining)
                    remaining = []
                else:

                    def _sort_key(
                        row: tuple[object, ...],
                        _parent: str = parent_id,
                        _prefer_phrases: bool = prefer_phrases,
                    ) -> tuple[int, int, int, int, str]:
                        lat = str(row[5] or "")
                        search = str(row[6] or "").strip().lower()
                        is_multi = 1 if len(lat.split()) > 1 else 0
                        is_h6_const = (
                            1
                            if _parent == "lesson_06_bayto"
                            and search in H6_CONSTRUCTION_SEARCH_KEYS
                            else 0
                        )
                        if _prefer_phrases:
                            return (
                                0 if is_multi else 1,
                                int(row[4]),
                                int(row[3]),
                                is_h6_const,
                                str(row[0]),
                            )
                        return (is_h6_const, is_multi, int(row[4]), int(row[3]), str(row[0]))

                    remaining.sort(key=_sort_key)
                    chosen = remaining[:max_count]
                    remaining = remaining[max_count:]

                for seq_idx, r in enumerate(chosen, start=1):
                    cur.execute(
                        """
                        INSERT OR REPLACE INTO lesson_words
                            (lesson_id, word_id, source_section, context_translation_nl, order_index)
                        VALUES (?, ?, ?, ?, ?)
                        """,
                        (target_lid, r[0], r[1], r[2], seq_idx),
                    )

        # Bump content_version so existing mobile clients sync non-destructively
        cur.execute(
            "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('content_version', ?)",
            (NEW_CONTENT_VERSION,),
        )

        stats["tier1_words"] = cur.execute(
            "SELECT COUNT(*) FROM words WHERE priority_tier = 1"
        ).fetchone()[0]
        stats["tier3_words"] = cur.execute(
            "SELECT COUNT(*) FROM words WHERE priority_tier = 3"
        ).fetchone()[0]

        conn.commit()
        logger.info("Curriculum enrichment complete: %s", stats)
        return stats
    finally:
        conn.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="Apply family-first curriculum to surayt.db.")
    parser.add_argument("--db", type=Path, default=MOBILE_DB_PATH)
    parser.add_argument("--staging", type=Path, default=TRANSLATED_STAGING_PATH)
    args = parser.parse_args()
    enrich_surayt_database(args.db, args.staging)


if __name__ == "__main__":
    main()
