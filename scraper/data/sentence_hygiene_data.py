"""
Declarative sentence hygiene rules for surayt.db.

Pure data module: contains no SQLite calls or control flow.
New chapters and future scrape runs are classified automatically using the
thresholds and regex patterns below. Add explicit overrides only for true
exceptions that cannot be expressed cleanly as a rule.
"""

from __future__ import annotations

SENTENCE_KINDS: tuple[str, ...] = (
    "dialogue",
    "title_audio",
    "instruction",
    "empty_translation",
)

# Audio-size thresholds separating full-chapter title recordings from real sentences.
# In the current corpus all 20 title outliers are >= 161 KB (41.8 KB/w to 1.35 MB/w),
# while the largest genuine 1-word reply ("Ḥamšacsar.") is 22.1 KB.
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

# Explicit per-sentence classification overrides for future edge cases.
SENTENCE_KIND_OVERRIDES: dict[str, str] = {}

# Characters stripped from display text and token lists without altering valid diacritics.
INVISIBLE_CHARS: tuple[str, ...] = ("\xad", "\u200b", "\ufeff")
