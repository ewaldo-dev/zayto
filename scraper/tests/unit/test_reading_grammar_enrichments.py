"""Unit tests validating the sharded Qeryono grammar exercise enrichments."""

from __future__ import annotations

import json
import re

from data.reading_grammar.stories_1_to_3 import GRAMMAR_SPECS_1_TO_3
from data.reading_grammar.stories_4_to_6 import GRAMMAR_SPECS_4_TO_6
from data.reading_grammar.stories_7_to_8 import GRAMMAR_SPECS_7_TO_8
from data.reading_grammar.stories_9_to_10 import GRAMMAR_SPECS_9_TO_10
from data.reading_grammar_enrichments import BACKGROUND_NOTES, GRAMMAR_EXERCISE_SPECS

VALID_KINDS = {
    "open_question",
    "sentence_transform",
    "grammar_rows",
    "text_rewrite",
    "fill_in_blank",
}
EMOJI_RE = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]")


def test_grammar_shards_have_zero_overlap_and_complete_coverage() -> None:
    shards = [
        GRAMMAR_SPECS_1_TO_3,
        GRAMMAR_SPECS_4_TO_6,
        GRAMMAR_SPECS_7_TO_8,
        GRAMMAR_SPECS_9_TO_10,
    ]
    total_count = sum(len(s) for s in shards)
    assert total_count == 46
    assert len(GRAMMAR_EXERCISE_SPECS) == total_count
    assert len(BACKGROUND_NOTES) >= 2

    # Ensure every story 3.1 through 3.10 is represented
    for story_num in range(1, 11):
        prefix = f"ex_3_{story_num}_"
        assert any(k.startswith(prefix) for k in GRAMMAR_EXERCISE_SPECS), (
            f"Missing grammar specs for story 3.{story_num}"
        )


def test_grammar_specs_schema_and_style_clean() -> None:
    for ex_id, spec in GRAMMAR_EXERCISE_SPECS.items():
        assert spec.get("exercise_kind") in VALID_KINDS, f"{ex_id} has invalid exercise_kind"
        assert spec.get("instruction_nl", "").strip(), f"{ex_id} missing instruction_nl"
        assert spec.get("task_label_nl", "").strip(), f"{ex_id} missing task_label_nl"
        items = spec.get("items")
        assert isinstance(items, list) and len(items) > 0, f"{ex_id} has empty items"

    blob = json.dumps(GRAMMAR_EXERCISE_SPECS, ensure_ascii=False) + json.dumps(
        list(BACKGROUND_NOTES.values()), ensure_ascii=False
    )
    assert "\u00b7" not in blob, "Middle dot found in grammar enrichments"
    assert "\u2014" not in blob, "Em dash found in grammar enrichments"
    assert not EMOJI_RE.search(blob), "Emoji found in grammar enrichments"
