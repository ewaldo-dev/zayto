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


def test_extract_all_serto_outlines_covers_all_forms_with_non_empty_paths() -> None:
    consonants, diacritics = extract_all_serto_outlines(FONT_PATH)

    # 8 right-join-only x 2 forms (16) + 14 dual-joining x 4 forms (56) = 72
    assert len(consonants) == 72
    assert len(diacritics) == len(SERTO_DIACRITICS)
    assert len({g.code_point for g in consonants}) == len(SERTO_CONSONANTS)

    for glyph in consonants:
        assert glyph.svg_path.startswith("M"), (
            f"Expected valid SVG path for U+{glyph.code_point:04X} ({glyph.form})"
        )
        assert glyph.advance_width > 0

    for diac in diacritics:
        assert diac.svg_path.startswith("M"), f"Expected valid SVG path for U+{diac.code_point:04X}"


def test_dolath_and_rish_dot_centers_have_opposite_vertical_sides() -> None:
    consonants, _ = extract_all_serto_outlines(FONT_PATH)
    by_key = {(g.code_point, g.form): g for g in consonants}

    dolath_iso = by_key[(0x0715, "isolated")]
    rish_iso = by_key[(0x072A, "isolated")]

    assert dolath_iso.dot_center is not None
    assert rish_iso.dot_center is not None
    # In SVG coordinates (y downward), Dolath dot is below baseline (> 0), Rish dot is above (< 0)
    assert dolath_iso.dot_center[1] > 0.1
    assert rish_iso.dot_center[1] < -0.2


def test_render_typescript_module_contains_lookup_helpers() -> None:
    consonants, diacritics = extract_all_serto_outlines(FONT_PATH)
    ts_code = render_typescript_module(consonants, diacritics)

    assert "export const SERTO_FONT_OUTLINES" in ts_code
    assert "export function lookupFontOutline" in ts_code
    assert "export function lookupDiacriticOutline" in ts_code
    assert 'svgPath: ""' not in ts_code
