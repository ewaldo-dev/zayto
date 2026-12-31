"""
Reviewed data for processors/translation_checks.py.

Pure data module: contains no SQLite calls or control flow.
"""

from __future__ import annotations

# Misspellings found in textbook data. Matched as whole words.
FORBIDDEN_TYPO_WORDS: tuple[str, ...] = (
    "aarts",
    "alstubleft",
    "assyrisches",
    "gekome",
    "instegram",
    "kledingsstukken",
    "registreerd",
    "tweeenveertig",
    "turabdinn",
    "vervelden",
    "vijfenegentig",
)

# Correct Dutch forms that differ by one letter. Each pair is sorted.
ALLOWED_NEAR_DUPLICATE_WORDS: frozenset[tuple[str, str]] = frozenset(
    {
        ("aangekomen", "aangenomen"),
        ("antwoord", "antwoordt"),
        ("assyrisch", "assyrische"),
        ("barsawmo", "barṣawmo"),
        ("beginnen", "beginner"),
        ("beginnen", "begonnen"),
        ("behouden", "gehouden"),
        ("daarover", "waarover"),
        ("deelnemen", "deelnemer"),
        ("deelnemer", "deelnemers"),
        ("gebruikt", "gebruikte"),
        ("gewoonte", "gewoonten"),
        ("gezellig", "gezellige"),
        ("historisch", "historische"),
        ("huidarts", "huisarts"),
        ("huishoudelijk", "huishoudelijke"),
        ("klooster", "kloosters"),
        ("lichamelijk", "lichamelijke"),
        ("menselijk", "menselijke"),
        ("nederland", "nederlands"),
        ("nederlander", "nederlanders"),
        ("nederlands", "nederlandse"),
        ("onderwijs", "onderwijst"),
        ("ontstaan", "ontstaat"),
        ("oprichter", "oprichters"),
        ("overlegd", "overlegde"),
        ("pantalon", "pantalons"),
        ("pleister", "pleisters"),
        ("scheidde", "scheidden"),
        ("traditie", "tradities"),
        ("veranderd", "verandert"),
        ("verborgen", "verzorgen"),
        ("verdeelden", "verveelden"),
        ("verheugd", "verheugde"),
        ("verheugde", "verheugden"),
        ("verheugden", "verheugen"),
        ("verkopen", "verkoper"),
        ("vertrekken", "vertrokken"),
        ("voorspellen", "voorstellen"),
        ("voorstel", "voorstelt"),
        ("vrienden", "vriendin"),
        ("zoetwater", "zoutwater"),
    }
)

# True synonym pairs that share a Dutch translation inside one lesson without artificial qualifiers.
KNOWN_SAME_MEANING_IN_LESSON: frozenset[tuple[str, str]] = frozenset(
    {
        ("w_u04_law_829a56", "w_u24_hawzielaw_13c3c7"),
        ("w_u04_mied_a0b3da", "w_u05_cald_f80cee"),
        ("w_u08_sidan_3ca5fe", "w_u12_gaban_3bbe19"),
        ("w_u08_sidan_3ca5fe", "w_u12_gabayna_7e348d"),
        ("w_u12_gaban_3bbe19", "w_u12_gabayna_7e348d"),
        ("w_u21_mftaxarmftax_f4071f", "w_u21_mtabharmtabh_e817be"),
    }
)
