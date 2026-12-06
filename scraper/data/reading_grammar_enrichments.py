"""
Curated Dutch instructions, semantic exercise types, grammar term keys,
worked-example explanations, and verified answer keys for all Qeryono
grammar and structured exercises across read_01 through read_10.

All user-facing Dutch text strictly obeys repository style rules:
- Zero emojis
- Zero middle dots (U+00B7)
- Zero em dashes (U+2014)
"""

from __future__ import annotations

from typing import Any

# Background notes attached to specific (exercise_id, row_index) open questions
# where the original workbook asked learners to search the internet.
BACKGROUND_NOTES: dict[tuple[str, int], str] = {
    ("ex_3_7_2_07", 3): (
        "Arkaḥ (Turks: Üçköy) is een historisch Suryoyo-dorp in Tur Abdin "
        "(provincie Mardin, zuidoost-Turkije), vlak bij het klooster Mor Malke. "
        "Van oudsher woonden er Syrisch-orthodoxe families die leefden van landbouw "
        "en veeteelt; een groot deel van de gemeenschap woont vandaag in de diaspora "
        "in Europa, onder meer in Nederland, Duitsland en Zweden."
    ),
    ("ex_3_9_2_07", 4): (
        "Voorbeelden van hedendaagse Suryoyo-media: tijdschriften zoals Qolo, "
        "Suroyo TV en Suryoyo Sat (televisie), online radiozenders, websites zoals "
        "Beth Mardutho en het Surayt-Aramees Online Project, en actieve groepen op "
        "sociale media."
    ),
}

# Semantic enrichment specs keyed by exercise_id for all structured Section B
# exercises across read_01..read_10.
# Each spec defines:
#   exercise_kind: "grammar_rows" | "sentence_transform" | "text_rewrite" | "fill_in_blank" | "open_question"
#   task_label_nl: short Dutch badge label
#   instruction_nl: clear Dutch instruction
#   grammar_terms: list of term keys matching mobile grammarTermGlossary.ts
#   merge_following_ids: optional list of subsequent exercise IDs to merge into this card
#   example: optional dict { prompt_lat, prompt_serto, answer_lat, answer_serto, answer_fields, explanation_nl }
#   items: list of structured sub-items, each with:
#       prompt_lat, prompt_serto, question_nl (optional),
#       answer_nl (optional), answer_lat (optional), answer_serto (optional),
#       answer_fields (optional list of {label_nl, latin, serto, note_nl})

from data.reading_grammar.stories_1_to_3 import GRAMMAR_SPECS_1_TO_3
from data.reading_grammar.stories_4_to_6 import GRAMMAR_SPECS_4_TO_6
from data.reading_grammar.stories_7_to_8 import GRAMMAR_SPECS_7_TO_8
from data.reading_grammar.stories_9_to_10 import GRAMMAR_SPECS_9_TO_10


def _merge_grammar_shards(*shards: dict[str, dict[str, Any]]) -> dict[str, dict[str, Any]]:
    """Merge sharded grammar exercise specs while asserting zero key collisions."""
    merged: dict[str, dict[str, Any]] = {}
    for shard in shards:
        overlap = merged.keys() & shard.keys()
        if overlap:
            raise ValueError(
                f"Duplicate grammar exercise spec keys across shards: {sorted(overlap)}"
            )
        merged.update(shard)
    return merged


GRAMMAR_EXERCISE_SPECS: dict[str, dict[str, Any]] = _merge_grammar_shards(
    GRAMMAR_SPECS_1_TO_3,
    GRAMMAR_SPECS_4_TO_6,
    GRAMMAR_SPECS_7_TO_8,
    GRAMMAR_SPECS_9_TO_10,
)
