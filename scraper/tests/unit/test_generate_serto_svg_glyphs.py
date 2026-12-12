"""Unit tests for scraper/generate_serto_svg_glyphs.py."""

from pathlib import Path

from generate_serto_svg_glyphs import (
    SERTO_CONSONANTS,
    SERTO_DIACRITICS,
    extract_all_serto_outlines,
    render_typescript_module,
)

REPO_ROOT = Path(__file__).resolve().parents[3]
FONT_PATH = REPO_ROOT / "mobile" / "assets" / "fonts" / "NotoSansSyriacWestern-Regular.ttf"


def test_extract_all_serto_outlines_covers_all_forms_with_body_points() -> None:
    consonants, diacritics, special_glyphs = extract_all_serto_outlines(FONT_PATH)

    # 8 right-join-only x 2 forms (16) + 15 dual-joining x 4 forms (60) = 76
    assert len(consonants) == 76
    assert len(diacritics) == len(SERTO_DIACRITICS)
    assert len(diacritics) == 16
    assert len(special_glyphs) == 5
    assert set(special_glyphs.keys()) == {
        "tatweel",
        "lamadh_init_liga",
        "lamadh_medi_liga",
        "olaph_fina_liga",
        "olaph_taw_fin2",
    }
    for sg in special_glyphs.values():
        assert sg.svg_path.startswith("M")
        assert sg.advance_width > 0
        assert len(sg.body_points) >= 6
    assert len({g.code_point for g in consonants}) == len(SERTO_CONSONANTS)

    for glyph in consonants:
        assert glyph.svg_path.startswith("M"), (
            f"Expected valid SVG path for U+{glyph.code_point:04X} ({glyph.form})"
        )
        assert glyph.advance_width > 0
        assert len(glyph.body_points) >= 8
        assert glyph.expected_ink_length > 0.2

    by_key = {(g.code_point, g.form): g for g in consonants}
    # Semkat isolated body points must span both loops across full horizontal width
    semkat_xs = [pt[0] for pt in by_key[(0x0723, "isolated")].body_points]
    assert max(semkat_xs) > -0.15 and min(semkat_xs) < -0.90
    # Shin initial body points must cover full width including crown
    shin_pts = by_key[(0x072B, "initial")].body_points
    assert min(pt[0] for pt in shin_pts) < -0.55 and min(pt[1] for pt in shin_pts) < -0.20
    # He isolated body points must cover both right stem and left circle
    he_xs = [pt[0] for pt in by_key[(0x0717, "isolated")].body_points]
    assert max(he_xs) > -0.16 and min(he_xs) < -0.60

    for diac in diacritics:
        assert diac.svg_path.startswith("M"), f"Expected valid SVG path for U+{diac.code_point:04X}"


def test_dolath_rish_and_gomal_j_dot_centers() -> None:
    consonants, _, _ = extract_all_serto_outlines(FONT_PATH)
    by_key = {(g.code_point, g.form): g for g in consonants}

    dolath_iso = by_key[(0x0715, "isolated")]
    rish_iso = by_key[(0x072A, "isolated")]

    assert dolath_iso.dot_center is not None
    assert rish_iso.dot_center is not None
    assert dolath_iso.dot_center[1] > 0.1
    assert rish_iso.dot_center[1] < -0.2

    for form in ("isolated", "initial", "medial", "final"):
        gomal_j = by_key[(0x0714, form)]
        assert gomal_j.dot_center is not None
        assert 0.04 < gomal_j.dot_center[1] < 0.20


def test_variant_mark_anchors_track_contextual_forms() -> None:
    consonants, _, _ = extract_all_serto_outlines(FONT_PATH)
    by_key = {(g.code_point, g.form): g for g in consonants}

    beth_iso = dict((cp, (x, y)) for cp, x, y in by_key[(0x0712, "isolated")].mark_anchors)
    beth_init = dict((cp, (x, y)) for cp, x, y in by_key[(0x0712, "initial")].mark_anchors)
    assert beth_iso[0x0742][1] > 0.05
    assert beth_init[0x0742][1] > 0.05

    kof_iso = dict((cp, (x, y)) for cp, x, y in by_key[(0x071F, "isolated")].mark_anchors)
    kof_init = dict((cp, (x, y)) for cp, x, y in by_key[(0x071F, "initial")].mark_anchors)
    # Kof isolated descends below baseline while Kof initial sits on baseline
    assert kof_iso[0x073C][1] > kof_init[0x073C][1] + 0.10

    fe_iso = dict((cp, (x, y)) for cp, x, y in by_key[(0x0726, "isolated")].mark_anchors)
    assert fe_iso[0x0741][1] < -0.45

    shin_iso = dict((cp, (x, y)) for cp, x, y in by_key[(0x072B, "isolated")].mark_anchors)
    assert shin_iso[0x0330][1] > 0.05


def test_render_typescript_module_contains_lookup_helpers() -> None:
    consonants, diacritics, _ = extract_all_serto_outlines(FONT_PATH)
    ts_code = render_typescript_module(consonants, diacritics)

    assert "export const SERTO_FONT_OUTLINES" in ts_code
    assert "export function lookupFontOutline" in ts_code
    assert "export function lookupDiacriticOutline" in ts_code
    assert "export function lookupSpecialGlyphOutline" in ts_code
    assert "centerlineStrokes" not in ts_code


def test_ligature_outlines_preserve_contextual_forms_and_anchors() -> None:
    _, _, special = extract_all_serto_outlines(FONT_PATH)

    assert special["tatweel"].form == "isolated"
    assert special["tatweel"].vowel_anchors == ()
    assert special["tatweel"].mark_anchors == ()

    assert special["lamadh_init_liga"].form == "initial"
    assert special["lamadh_medi_liga"].form == "medial"
    assert special["olaph_fina_liga"].form == "final"
    assert special["olaph_taw_fin2"].form == "final"

    for key in ("lamadh_init_liga", "lamadh_medi_liga", "olaph_fina_liga", "olaph_taw_fin2"):
        assert len(special[key].vowel_anchors) > 0, f"Expected vowel anchors for {key}"
