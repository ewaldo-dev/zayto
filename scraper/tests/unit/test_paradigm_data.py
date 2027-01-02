"""Checks on the reviewed content itself: scraper/data/paradigms.json."""

from __future__ import annotations

from collections import Counter

import pytest

from processors.paradigm_builder import load_paradigms, validate_paradigms


@pytest.fixture(scope="module")
def paradigms() -> dict[str, dict]:
    return {paradigm["id"]: paradigm for paradigm in load_paradigms()}


@pytest.fixture(scope="module")
def forms(paradigms) -> list[dict]:
    return [form for paradigm in paradigms.values() for form in paradigm["forms"]]


def latin(paradigm: dict) -> dict[str, str]:
    return {form["person"]: form["surayt_lat"] for form in paradigm["forms"]}


def dutch(paradigm: dict) -> dict[str, str]:
    return {form["person"]: form["translation_nl"] for form in paradigm["forms"]}


def test_file_is_valid(paradigms, forms):
    # That the linked words exist is checked against surayt.db itself.
    validate_paradigms(list(paradigms.values()), {form["word_id"] for form in forms})


def test_counts_match_the_review(paradigms, forms):
    assert Counter(paradigm["kind"] for paradigm in paradigms.values()) == {
        "verb": 237,
        "fixed": 22,
        "color": 11,
        "adjective": 19,
        "person": 13,
        "animal": 21,
    }
    assert len(forms) == 2257
    # learner: 1109 reviewed proposals plus 161 source forms with a reviewed Serto spelling.
    assert Counter(form["origin"] for form in forms) == {"learner": 1270, "source": 987}


def test_every_form_has_latin_serto_and_dutch(forms):
    for field in ("surayt_lat", "surayt_serto", "translation_nl"):
        assert [form for form in forms if not form[field]] == []


def test_past_of_to_understand_has_no_l(paradigms):
    assert latin(paradigms["par_fhm_i_past"]) == {
        "1sg_m": "fahëmno",
        "1sg_f": "fahimono",
        "2sg": "fahimat",
        "3sg_m": "fahëm",
        "3sg_f": "fahimo",
        "1pl": "fahimina",
        "2pl": "fahimitu",
        "3pl": "fahimi",
    }


def test_present_of_to_build_up_has_no_helping_vowel(paradigms):
    forms = paradigms["par_rkw_iii_present"]["forms"]
    assert {form["surayt_lat"]: form["surayt_serto"] for form in forms} == {
        "markawno": "ܡܰܪܟܰܘܢܐ",
        "markwono": "ܡܰܪܟܘܳܢܐ",
        "markwat": "ܡܰܪܟܘܰܬ",
        "markaw": "ܡܰܪܟܰܘ",
        "markwo": "ܡܰܪܟܘܐ",
        "markwina": "ܡܰܪܟܘܝܢܰܐ",
        "markwitu": "ܡܰܪܟܘܝܬܘ",
        "markwi": "ܡܰܪܟܘܝ",
    }


def test_rejected_proposals_are_gone(forms):
    assert {"fhëmle", "markëwo", "markëwat"} & {form["surayt_lat"] for form in forms} == set()


def test_every_written_short_vowel_is_marked_in_serto(forms):
    marks = {"\u0730": "a", "\u0733": "o", "\u0736": "e", "\u0737": "ë"}
    for form in forms:
        latin_vowels = "".join(c for c in form["surayt_lat"].lower() if c in "aeëo")
        serto_vowels = "".join(marks.get(c, "") for c in form["surayt_serto"])
        # A final o is written with olaf and has no mark.
        final_o = latin_vowels[:-1] if form["surayt_lat"].endswith("o") else latin_vowels
        assert serto_vowels in (latin_vowels, final_o), form


def test_source_spelling_mistakes_are_corrected(paradigms):
    eat = {f["surayt_lat"]: f["surayt_serto"] for f in paradigms["par_a1xl_i_past"]["forms"]}
    throw = {f["surayt_lat"]: f["surayt_serto"] for f in paradigms["par_h1lq_ii_past"]["forms"]}
    assert eat["xile"] == "ܟ݂ܝܠܶܗ"  # the word list had the spelling of hule, he gave
    assert throw["mḥalaqlux"] == "ܡܚܰܠܰܩܠܘܟ݂"  # the word list missed the last dot


def test_names_and_note_from_the_review(paradigms):
    assert paradigms["par_h1d1r_i_present"]["name_nl"] == "gereed zijn"
    assert paradigms["par_rg1s1_iii_present"]["name_nl"] == "voelen, merken"
    assert paradigms["par_s1fc_iii_present"]["name_nl"] == "doorbrengen"
    assert paradigms["par_s1fc_i_present"]["name_nl"] == "voorbijgaan"
    assert paradigms["par_lzm_i_present"]["note_nl"] == (
        "Lozamno betekent: ik ben nodig. Ik heb nodig is kolozamli."
    )
    assert paradigms["par_hwy_i_present"]["note_nl"] == "Howe betekent ook: het gebeurt."
    assert paradigms["par_hwy_i_past"]["note_nl"] == "Hawi betekent ook: het gebeurde."


@pytest.mark.parametrize(
    ("paradigm_id", "expected"),
    [
        # plain
        ("par_fhm_i_present", {"1sg_m": "ik (m.) versta, begrijp"}),
        ("par_fhm_i_past", {"3pl": "zij verstonden, begrepen"}),
        # separable
        ("par_qym_i_present", {"1sg_m": "ik (m.) sta op", "2sg": "jij staat op"}),
        ("par_qym_i_past", {"3sg_m": "hij stond op", "1pl": "wij stonden op"}),
        ("par_mt1y_i_present", {"2pl": "jullie komen aan"}),
        # reflexive
        ("par_lws1_i_present", {"1sg_m": "ik (m.) draag, kleed me aan"}),
        ("par_lws1_i_present", {"2sg": "jij draagt, kleedt je aan"}),
        ("par_lws1_i_past", {"3sg_m": "hij droeg, kleedde zich aan"}),
        ("par_lws1_i_past", {"1pl": "wij droegen, kleedden ons aan"}),
        # to be + adjective
        ("par_h1d1r_i_present", {"1sg_m": "ik (m.) ben gereed", "2sg": "jij bent gereed"}),
        ("par_h1d1r_i_present", {"3sg_m": "hij is gereed", "3pl": "zij zijn gereed"}),
        ("par_lzm_i_present", {"1sg_m": "ik (m.) ben nodig"}),
        # irregular
        ("par_qdr_i_present", {"2sg": "jij kunt", "3sg_m": "hij kan"}),
        ("par_a1bc_i_present", {"2sg": "jij wilt", "3sg_m": "hij wil"}),
        # meaning as in the source, in natural Dutch
        ("par_dbr_ii_present", {"3sg_m": "hij bestuurt, leidt"}),
        ("par_cly_iii_past", {"3pl": "zij tilden op, verhoogden"}),
        ("par_nyh1_i_past", {"3sg_m": "hij werd beter"}),
        ("par_swc_i_present", {"3sg_m": "hij raakt vol"}),
        ("par_qdm_ii_past", {"3sg_m": "hij kwam dichterbij, diende in"}),
        ("par_kt2w_iii_present", {"1sg_m": "ik (m.) schrijf in"}),
        ("par_a1d1c_i_past", {"1pl": "wij wisten, kenden"}),
        ("par_h1wy_iii_present", {"2sg_m": "jij (m.) laat zien, ziet eruit"}),
        # other kinds
        ("par_fixed_kijk_daar", {"2sg_m": "kijk, daar ben jij (m.)"}),
        ("par_fixed_kijk_daar", {"2sg_f": "kijk, daar ben jij (v.)", "3sg_m": "kijk, daar is hij"}),
        ("par_fixed_ik_jij_hij", {"3sg_f": "zij", "3pl": "zij (mv.)"}),
        ("par_color_oranje", {"m": "oranje"}),
        ("par_fixed_hebben", {"1sg": "ik heb", "2sg_f": "jij (v.) hebt", "3sg_f": "zij heeft"}),
        ("par_fixed_met", {"1pl": "met ons", "3pl": "met hen"}),
        ("par_color_wit", {"m": "wit (m.)", "f": "wit (v.)", "pl": "wit (mv.)"}),
        ("par_color_geel", {"m": "geel (m.)", "f": "geel (v.)", "pl": "geel (mv.)"}),
        ("par_color_blauw", {"m": "blauw (m.)", "f": "blauw (v.)", "pl": "blauw (mv.)"}),
        ("par_color_grijs", {"m": "grijs (m.)", "f": "grijs (v.)", "pl": "grijs (mv.)"}),
        ("par_color_paars", {"m": "paars (m.)", "f": "paars (v.)", "pl": "paars (mv.)"}),
        ("par_person_leraar", {"m": "leraar", "f": "lerares", "pl": "leraren"}),
        ("par_animal_egel", {"sg": "egel", "pl": "egels"}),
    ],
)
def test_dutch_is_conjugated_normally(paradigms, paradigm_id, expected):
    actual = dutch(paradigms[paradigm_id])
    assert {person: actual.get(person) for person in expected} == expected


def test_name_and_forms_have_the_same_meanings(paradigms):
    one_translation = {"par_hwy_i_present", "par_hwy_i_past"}  # the note gives "to happen"
    one_translation |= {"par_qdr_i_present", "par_qdr_i_past"}  # two names for one meaning
    for paradigm in paradigms.values():
        if paradigm["kind"] != "verb" or paradigm["id"] in one_translation:
            continue
        name, text = paradigm["name_nl"], paradigm["forms"][-1]["translation_nl"]
        assert name.count(",") == text.count(","), paradigm["id"]
        assert ("zich" in name) == ("zich" in text), paradigm["id"]


def test_dutch_has_no_unfinished_infinitives(paradigms):
    for paradigm in paradigms.values():
        if paradigm["kind"] == "verb":
            for form in paradigm["forms"]:
                text = form["translation_nl"]
                assert text.split()[0] in {"ik", "jij", "hij", "zij", "wij", "jullie"}, text
                assert "{" not in text and " zijn nodig zijn" not in text


def test_cards_with_another_meaning_are_not_linked(paradigms):
    links = {
        (paradigm["id"], form["surayt_lat"]): form["word_id"]
        for paradigm in paradigms.values()
        for form in paradigm["forms"]
    }
    assert links[("par_gwr_i_present", "gawro")] is None  # card: man
    assert links[("par_gwr_i_past", "gawiro")] is None  # card: married
    assert links[("par_myd_i_past", "mëdde")] is None  # card: period
    assert links[("par_adjective_blij", "fṣiḥo")] is None  # card: she was happy
    assert links[("par_hwy_i_present", "hawyo")] is None  # card: she became
    assert links[("par_hwy_i_past", "hawyo")] is not None
    assert sum(word_id is not None for word_id in links.values()) == 251
