"""
Declarative linguistic tables and overrides for precomputing Block D2
(`sentence_build`) proclitic word chunks in `sentences.build_chunks_json`.
"""

from __future__ import annotations

# Bounds for Block D2 (sentence_build): 3-7 chunks.
# 2-chunk sentences stay D1-only (dialogue_listen) because they lack real sentence structure.
MIN_BUILD_CHUNKS = 3
MAX_BUILD_CHUNKS = 7

# Latin Surayt proclitics that attach to the following word on a single chip.
# Includes definite articles (u, i), prepositions/conjunctions (d, b, l, w, du, di, bu, bi,
# lu, li, aw), and assimilated plural definite articles (an/at/as/... and d/b/l + aC).
_ASSIM_CONSONANTS = "bcdfghjklmnpqrstvwxyz"
_LATIN_PROCLITIC_EXCLUDES: frozenset[str] = frozenset({"bas", "bar"})
LATIN_PROCLITICS: frozenset[str] = frozenset(
    (
        {
            "u",
            "i",
            "d",
            "de",
            "b",
            "be",
            "l",
            "le",
            "w",
            "we",
            "du",
            "di",
            "bu",
            "bi",
            "lu",
            "li",
            "aw",
            "bay",
            "day",
            "lay",
            "mu",
            "mi",
        }
        | {f"a{c}" for c in _ASSIM_CONSONANTS}
        | {f"da{c}" for c in _ASSIM_CONSONANTS}
        | {f"ba{c}" for c in _ASSIM_CONSONANTS}
        | {f"la{c}" for c in _ASSIM_CONSONANTS}
    )
    - _LATIN_PROCLITIC_EXCLUDES
)

# Bare (unvocalized) Serto single-letter and two-letter proclitics.
_SERTO_CONSONANTS = "ܒܓܕܗܘܙܚܛܝܟܠܡܢܣܥܦܨܩܪܫܬ"
SERTO_BASE_PROCLITICS: frozenset[str] = frozenset(
    {
        "ܕ",
        "ܒ",
        "ܠ",
        "ܘ",
        "ܐܘ",
        "ܐܝ",
        "ܕܘ",
        "ܕܝ",
        "ܒܘ",
        "ܒܝ",
        "ܠܘ",
        "ܠܝ",
        "ܘܐܘ",
        "ܘܐܝ",
        "ܡܘ",
        "ܡܝ",
    }
)
SERTO_PROCLITICS_BARE: frozenset[str] = frozenset(
    SERTO_BASE_PROCLITICS
    | {f"ܐ{c}" for c in _SERTO_CONSONANTS if c not in {"ܐ", "ܘ", "ܝ"}}
    | {f"ܕ{c}" for c in _SERTO_CONSONANTS}
    | {f"ܒ{c}" for c in _SERTO_CONSONANTS}
    | {f"ܠ{c}" for c in _SERTO_CONSONANTS}
)

# Normalized Latin proper nouns whose initial capital letter is preserved even when
# lowercasing the first chunk of a sentence to prevent positional giveaways.
PROPER_NOUN_KEEP_CAPITALS: frozenset[str] = frozenset(
    {
        "abrohem",
        "aday",
        "afrem",
        "aloho",
        "amsterdam",
        "barbara",
        "berlin",
        "brahem",
        "gabriyel",
        "holanda",
        "holandayto",
        "holandoye",
        "holandoyo",
        "marawge",
        "matay",
        "meryam",
        "nahrin",
        "peter",
        "saro",
        "smuni",
        "surayt",
        "suryayto",
        "suryoye",
        "suryoyo",
        "tuma",
        "turabdin",
        "turcabdin",
        "yohannes",
    }
)

# Declarative overrides for specific sentences where textbook spacing/orthography
# needs manual chunk alignment (sentence_id -> list of {serto, latin} chips).
SENTENCE_CHUNK_OVERRIDES: dict[str, list[dict[str, str]]] = {
    "s_u04_029e4c9994": [
        {"serto": "ܐܝܩܰܪܬ݂ܐ", "latin": "iqarṯo"},
        {"serto": "ܕܒܶܐ", "latin": "d Be"},
        {"serto": "ܒܪܰܗܷܡ", "latin": "Brahëm"},
    ],
}
