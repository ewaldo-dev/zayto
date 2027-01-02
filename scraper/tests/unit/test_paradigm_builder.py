"""Validation and writing of the paradigm tables (see processors/paradigm_builder.py)."""

from __future__ import annotations

import copy

import pytest

from processors.paradigm_builder import paradigm_id, validate_paradigms

WORD_ID = "w_u01_foham_000001"


def make_paradigms() -> list[dict]:
    return [
        {
            "id": "par_fhm_i_past",
            "kind": "verb",
            "name_nl": "verstaan",
            "root": "fhm",
            "stem": "I",
            "tense": "past",
            "note_nl": None,
            "order_index": 1,
            "forms": [
                {
                    "person": "3sg_m",
                    "surayt_lat": "fahëm",
                    "surayt_serto": "ܦܰܗܷܡ",
                    "translation_nl": "hij verstond",
                    "origin": "learner",
                    "word_id": WORD_ID,
                    "order_index": 1,
                },
                {
                    "person": "3sg_f",
                    "surayt_lat": "fahimo",
                    "surayt_serto": "ܦܰܗܝܡܐ",
                    "translation_nl": "zij verstond",
                    "origin": "source",
                    "word_id": None,
                    "order_index": 2,
                },
            ],
        },
        {
            "id": "par_animal_egel",
            "kind": "animal",
            "name_nl": "egel",
            "root": None,
            "stem": None,
            "tense": None,
            "note_nl": None,
            "order_index": 2,
            "forms": [
                {
                    "person": "pl",
                    "surayt_lat": "žiže",
                    "surayt_serto": "ܙ̰ܝܙ̰ܶܐ",
                    "translation_nl": "egels",
                    "origin": "learner",
                    "word_id": None,
                    "order_index": 1,
                }
            ],
        },
    ]


def change(path: tuple, value) -> list[dict]:
    data = copy.deepcopy(make_paradigms())
    target = data
    for key in path[:-1]:
        target = target[key]
    target[path[-1]] = value
    return data


def test_valid_paradigms_pass_including_the_tilde_below_of_zh():
    validate_paradigms(make_paradigms(), {WORD_ID})


@pytest.mark.parametrize(
    "serto",
    [
        "ܣܘܪ̈ܝܳܝܶܐ",  # U+0308, syame on a plural
        "ܦ̮ܰܗܷܡ",  # U+032E, half circle below pe
    ],
)
def test_serto_marks_used_by_surayt_are_accepted(serto):
    validate_paradigms(change((0, "forms", 0, "surayt_serto"), serto), {WORD_ID})


FORM = (0, "forms", 0)


@pytest.mark.parametrize(
    ("path", "value", "message"),
    [
        ((1, "id"), "par_fhm_i_past", "duplicate id"),
        ((1, "order_index"), 1, "duplicate order_index"),
        ((0, "forms", 1, "person"), "3sg_m", "duplicate person"),
        ((0, "forms", 1, "order_index"), 1, "duplicate order_index"),
        ((0, "order_index"), None, "order_index"),
        ((0, "name_nl"), "", "name_nl"),
        ((0, "forms"), [], "no forms"),
        ((*FORM, "surayt_lat"), "", "surayt_lat"),
        ((*FORM, "surayt_serto"), None, "surayt_serto"),
        ((*FORM, "translation_nl"), None, "translation_nl"),
        ((0, "note_nl"), "", "note_nl"),
        ((0, "stem"), "", "stem"),
        ((*FORM, "word_id"), "", "word_id"),
        ((0, "kind"), "noun", "kind"),
        ((0, "stem"), "IV", "stem"),
        ((0, "tense"), "future", "tense"),
        ((0, "root"), None, "root"),
        ((*FORM, "person"), "4sg", "person"),
        ((*FORM, "person"), "pl", "person"),
        ((*FORM, "origin"), "gemini", "origin"),
        ((1, "root"), "zwz", "root"),
        ((1, "stem"), "I", "stem"),
        ((1, "tense"), "past", "tense"),
        ((*FORM, "word_id"), "w_missing", "w_missing"),
        ((0, "id"), "par_fhm_i_present", "expected par_fhm_i_past"),
        ((1, "id"), "par_color_egel", "id"),
        ((*FORM, "surayt_serto"), "fahëm", "U+0066"),
        ((*FORM, "surayt_serto"), "ܦܰܗـܷܡ", "U+0640"),
        ((*FORM, "surayt_serto"), "ܦܰܗܷܡ܀", "U+0700"),
        ((*FORM, "surayt_serto"), "ܦܰܗܷܡ؟", "U+061F"),
        ((*FORM, "surayt_serto"), "\u070fܦܰܗܷܡ", "U+070F"),
        ((*FORM, "surayt_lat"), "fahёm", "U+0451"),
        ((*FORM, "surayt_lat"), "ܦܰܗܷܡ", "U+0726"),
        ((*FORM, "surayt_lat"), "fahe\u0308m", "NFC"),
        ((*FORM, "surayt_serto"), "\u200fܦܰܗܷܡ", "U+200F"),
        ((*FORM, "translation_nl"), "hij\u200b verstond", "U+200B"),
        ((*FORM, "translation_nl"), "hij  verstond", "spaces"),
        ((*FORM, "translation_nl"), "hij verstond ", "spaces"),
        ((0, "name_nl"), " verstaan", "spaces"),
        ((0, "name_nl"), "ver\u00a0staan", "U+00A0"),
    ],
)
def test_invalid_value_is_rejected_with_the_paradigm_id(path, value, message):
    data = change(path, value)
    with pytest.raises(ValueError, match="paradigm") as error:
        validate_paradigms(data, {WORD_ID})
    assert message in str(error.value)
    assert data[path[0]]["id"] in str(error.value)


def test_missing_field_is_rejected():
    data = make_paradigms()
    del data[0]["forms"][0]["surayt_serto"]
    with pytest.raises(ValueError, match="surayt_serto"):
        validate_paradigms(data, {WORD_ID})


def test_empty_list_is_rejected():
    with pytest.raises(ValueError, match="no paradigms"):
        validate_paradigms([], set())


def test_all_errors_are_reported_together():
    data = change((0, "name_nl"), "")
    data[1]["forms"][0]["surayt_serto"] = ""
    with pytest.raises(ValueError, match="name_nl") as error:
        validate_paradigms(data, {WORD_ID})
    assert "par_animal_egel" in str(error.value)


def test_ids_keep_similar_roots_and_stems_apart():
    roots = ["šfc", "sfc", "ṣfc", "shfc", "ḥky", "hky", "ṭry", "try", "ṯry", "ḏcr", "dcr"]
    roots += ["ġzl", "gzl", "ʾzl", "azl", "žwn", "zwn"]
    ids = {
        paradigm_id("verb", root=root, stem=stem, tense=tense)
        for root in roots
        for stem in (None, "I", "II", "III", "Ip")
        for tense in ("present", "past")
    }
    assert len(ids) == len(roots) * 5 * 2
    assert paradigm_id("verb", root="šfc", stem="III", tense="present") == "par_s1fc_iii_present"
    assert paradigm_id("verb", root="tlfn", stem=None, tense="past") == "par_tlfn_past"
