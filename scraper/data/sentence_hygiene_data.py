"""
Declarative sentence hygiene rules for surayt.db.

Pure data module: contains no SQLite calls or control flow.
New chapters and future scrape runs are classified automatically using the
thresholds, section classifications, and regex patterns below. Add explicit
overrides only for true exceptions that cannot be expressed cleanly as a rule.
"""

from __future__ import annotations

SENTENCE_KINDS: tuple[str, ...] = (
    "conversation",
    "narrative",
    "fragment",
    "title_audio",
    "instruction",
    "empty_translation",
)

# Audio-size thresholds separating full-chapter title recordings from real sentences.
# In the current corpus all 20 title outliers are >= 161 KB (41.8 KB/w to 1.35 MB/w),
# while the largest genuine 1-word reply ("Hamsacsar.") is 22.1 KB.
SHORT_WORD_COUNT_LIMIT = 2
SHORT_MAX_BYTES = 100_000
TITLE_MAX_WORDS = 5
TITLE_MIN_BYTES = 150_000
TITLE_BYTES_PER_WORD_THRESHOLD = 35_000

# Website/exercise instruction patterns that must never appear as listening questions.
META_INSTRUCTION_PATTERNS: tuple[str, ...] = (
    r"\bmuis\b",
    r"\bafbeelding(?:en)?\b",
    r"\bbeweeg\b",
    r"\bklik\s+op\b",
    r"\bluister\s+nu\b",
    r"\bzeg\s+mij\s+na\b",
    r"\bhieronder\s+ziet\s+u\b",
    r"\bonderstaande\b",
    r"\bvul\s+in\b",
    r"\blees\s+de\b",
    r"\bzoals\s*:",
)

# Textbook source sections that are continuous third-person prose/stories rather than
# standalone conversational dialogue lines. Reserved for Story Mode (Phase 3).
NARRATIVE_SOURCE_SECTIONS: frozenset[str] = frozenset(
    {
        "1.4.1",
        "1.5.1",
        "1.6.1",
        "1.7.1",
        "1.11.1",
        "1.13.1",
        "1.15.1",
        "1.16.1",
        "2.1.1",
        "2.3.1",
        "2.4.1",
        "2.5.1",
    }
)

# Dutch lead-in patterns indicating third-person story narration inside mixed sections.
NARRATIVE_NL_PATTERNS: tuple[str, ...] = (
    r"^op een dag\b",
    r"^in die tijd\b",
    r"^uiteindelijk\b",
    r"^na verloop van tijd\b",
    r"^vanaf die dag\b",
    r"\bantwoordde\b",
    r"\bvroeg (?:hem|haar|hen)\b",
    r"\bzei (?:hij|zij|ze)\b",
)

# Explicit per-sentence classification overrides for true corpus edge cases.
SENTENCE_KIND_OVERRIDES: dict[str, str] = {
    # "Nu gaan we de externe organen zien" announces a picture that the story does not show.
    "s_u07_2eddad4564": "instruction",
}

# Verified Dutch translation typo corrections applied idempotently during hygiene runs.
WORD_TRANSLATION_FIXES: dict[str, str] = {
    "w_u06_azzn_bccd27": "ze zijn gegaan",
    "w_u07_komcawni_a49383": "zij helpen",
    "w_u23_coliqe_c65989": "walnoten in druivenstroop",
    "w_u06_tl_9d84ff": "drie (v.)",
    "w_u22_croe_1d175b": "wilde ezels",
    "w_u22_komoyadkomoy_c45d04": (
        "hij neemt mee - hij neemt mij mee - hij neemt boeken mee voor mij"
    ),
    "w_u24_ktlilaxktlil_faa961": "ik heb voor jou - ik heb een paar vragen voor jou",
    "w_u22_loeroloe_2b7a2c": "hij komt niet - hij hoeft niet te komen",
    "w_u23_koenlbola_9a15d7": "zij onthoudt ze",
    "w_u22_komasalmikom_9b2384": (
        "zij leveren ze - zij leveren ze aan de politie - zij leveren de brief van de patriarch af"
    ),
    "w_u24_taknoloiya_68c3ec": "technologie",
    "w_u24_foobfootlfon_903bdb": "videogesprekken - videotelefonie",
    "w_u24_tlfontlfondi_0d6f6d": "telefoon - mobiele telefoon - videotelefonie",
    "w_u10_gduxlina_dbd290": "wij gaan eten",
    "w_u24_mtalfanla_bb3da3": "zij belde",
    "w_u12_dxu_c64cd1": "van jullie",
    "w_u08_bailene_fe6cd1": "zij zijn vrij, zij zijn moe",
    "w_u10_cnwe_740a54": "druiven",
    "w_u14_mawaliip_18ffde": "hij werd verplaatst, overgeplaatst",
    "w_u23_urcabdinoyo_50ba43": "Turabdiner",
    "w_u18_bololatlimed_680905": "ik heb niets in gedachten",
    "w_u10_rucye_8dac7f": "herders",
    "w_u10_zalaadarrucy_57efbd": "herderssalade",
    "w_u02_arantin_c11284": "Argentinië",
    "w_u07_bri_89d0c3": "achter mij",
    "w_u07_rakiwoyo_62ae51": "hij bestaat uit",
    "w_u07_komdabar_0e972b": "hij bestuurt, leidt",
    "w_u17_mqadamle_449fd3": "hij is dichterbij gekomen",
    "w_u23_maclalle_3b05fb": "zij hebben opgetild",
}

# Plural forms that had an English gloss behind them in the source.
WORD_PLURAL_FIXES: dict[str, str] = {
    "w_u03_mo_411998": "ëšmone",
    "w_u02_fujo_62b8d8": "fuje",
    "w_u07_gumo_ae6d88": "gušme",
    "w_u10_kilo_823df7": "kilowat",
    "w_u23_kuko_77e0ad": "kuke",
    "w_u17_marduo_570600": "mardwoṯe",
    "w_u06_matryal_f4bae9": "matëryale",
    "w_u06_mabax_6bf5b9": "maṭbaxe",
    "w_u17_mito_dccf37": "mḏinoṯe",
    "w_u08_mlyun_592dc2": "mëlyune",
    "w_u24_mkono_a822c9": "mkone",
    "w_u02_muse_98a99c": "musat",
    "w_u24_muoyo_e6c362": "muṭoye",
    "w_u11_nsyono_5eac7a": "nësyone",
    "w_u07_niro_e41c09": "nḥire",
    "w_u21_polis_fa2961": "polisat",
    "w_u16_luo_17bd49": "ṣlawoṯe",
}

# Characters stripped from display text and token lists without altering valid diacritics.
INVISIBLE_CHARS: tuple[str, ...] = ("\xad", "\u200b", "\ufeff")
