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
SENTENCE_KIND_OVERRIDES: dict[str, str] = {}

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
}

# Characters stripped from display text and token lists without altering valid diacritics.
INVISIBLE_CHARS: tuple[str, ...] = ("\xad", "\u200b", "\ufeff")
