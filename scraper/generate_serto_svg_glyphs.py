"""Extract exact SVG outlines and filled body coverage points for Western Syriac (Serto) glyphs.

Uses uharfbuzz for OpenType contextual shaping (isolated, initial, medial, final) and
fontTools + pure-NumPy rasterization to emit stroke-order-free shape data:
- exact SVG path (`svgPath`) for 100% authentic ghost overlays
- evenly spaced interior `bodyPoints` ({x, y, r}) with local ink thickness
- inherent dot center (`dotCenter`) for Dolath / Rish
- `expectedInkLength` for simple anti-scribble / half-letter length checks.
"""

from __future__ import annotations

import json
import math
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

import numpy as np
import uharfbuzz as hb
from fontTools.misc.transform import Transform
from fontTools.pens.basePen import BasePen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ContextualForm = Literal["isolated", "initial", "medial", "final"]

ZWJ = "\u200d"

RIGHT_JOIN_ONLY: frozenset[int] = frozenset(
    {
        0x0710,  # Olaph
        0x0715,  # Dolath
        0x0717,  # He
        0x0718,  # Waw
        0x0719,  # Zayn
        0x0728,  # Sadhe
        0x072A,  # Rish
        0x072C,  # Taw
    }
)

SERTO_CONSONANTS: tuple[tuple[int, str], ...] = (
    (0x0710, "Olaph"),
    (0x0712, "Beth"),
    (0x0713, "Gomal"),
    (0x0714, "Gomal-j"),
    (0x0715, "Dolath"),
    (0x0717, "He"),
    (0x0718, "Waw"),
    (0x0719, "Zayn"),
    (0x071A, "Heth"),
    (0x071B, "Teth"),
    (0x071D, "Yudh"),
    (0x071F, "Koph"),
    (0x0720, "Lamadh"),
    (0x0721, "Mim"),
    (0x0722, "Nun"),
    (0x0723, "Semkath"),
    (0x0725, "E"),
    (0x0726, "Pe"),
    (0x0728, "Sadhe"),
    (0x0729, "Qoph"),
    (0x072A, "Rish"),
    (0x072B, "Shin"),
    (0x072C, "Taw"),
)

CONSONANT_MODIFIER_MARKS: tuple[int, ...] = (0x073C, 0x0741, 0x0742, 0x0330)

SERTO_DIACRITICS: tuple[tuple[int, str], ...] = (
    (0x0730, "Pthoho above"),
    (0x0731, "Pthoho below"),
    (0x0733, "Zqofo above"),
    (0x0734, "Zqofo below"),
    (0x0736, "Rboso above"),
    (0x0737, "Rboso below"),
    (0x0739, "Dotted Zlama below"),
    (0x073A, "Hboso above"),
    (0x073B, "Hboso below"),
    (0x073C, "Dot below"),
    (0x073D, "Esoso above"),
    (0x073E, "Esoso below"),
    (0x0741, "Qushoyo above"),
    (0x0742, "Rukokho below"),
    (0x0308, "Seyome"),
    (0x0330, "Tilde below"),
)

VOWEL_ANCHOR_PROBES: tuple[tuple[str, int], ...] = (
    ("above", 0x0730),  # Pthoho above
    ("below", 0x0731),  # Pthoho below
)

SPECIAL_SHAPED_GLYPHS: tuple[tuple[str, str, str, int, ContextualForm], ...] = (
    ("tatweel", "\u0640", "uni0640", 0x0640, "isolated"),
    ("lamadh_init_liga", "\u0720\u0710", "uni0720.init.liga", 0x0720, "initial"),
    ("lamadh_medi_liga", ZWJ + "\u0720\u0710", "uni0720.medi.liga", 0x0720, "medial"),
    ("olaph_fina_liga", "\u0720\u0710", "uni0710.fina.liga", 0x0710, "final"),
    ("olaph_taw_fin2", "\u072c\u0710", "uni0710.fin2", 0x0710, "final"),
)


@dataclass(frozen=True)
class ExtractedGlyphOutline:
    code_point: int
    form: ContextualForm
    svg_path: str
    advance_width: float
    min_x: float
    min_y: float
    max_x: float
    max_y: float
    body_points: tuple[tuple[float, float, float], ...] = ()
    expected_ink_length: float = 0.0
    dot_center: tuple[float, float] | None = None
    mark_anchors: tuple[tuple[int, float, float], ...] = ()
    vowel_anchors: tuple[tuple[str, float, float], ...] = ()


class _FlattenContoursPen(BasePen):
    """Collects closed polygon contours by flattening quadratic/cubic curves."""

    def __init__(self, glyph_set, steps: int = 10) -> None:
        super().__init__(glyph_set)
        self.steps = steps
        self.contours: list[list[tuple[float, float]]] = []
        self._current: list[tuple[float, float]] = []

    def _moveTo(self, pt: tuple[float, float]) -> None:
        if self._current:
            self.contours.append(self._current)
        self._current = [(float(pt[0]), float(pt[1]))]

    def _lineTo(self, pt: tuple[float, float]) -> None:
        self._current.append((float(pt[0]), float(pt[1])))

    def _curveToOne(
        self,
        pt1: tuple[float, float],
        pt2: tuple[float, float],
        pt3: tuple[float, float],
    ) -> None:
        p0 = self._current[-1]
        for i in range(1, self.steps + 1):
            t = i / self.steps
            u = 1.0 - t
            x = (u**3) * p0[0] + 3 * (u**2) * t * pt1[0] + 3 * u * (t**2) * pt2[0] + (t**3) * pt3[0]
            y = (u**3) * p0[1] + 3 * (u**2) * t * pt1[1] + 3 * u * (t**2) * pt2[1] + (t**3) * pt3[1]
            self._current.append((x, y))

    def _qCurveToOne(self, pt1: tuple[float, float], pt2: tuple[float, float]) -> None:
        p0 = self._current[-1]
        for i in range(1, self.steps + 1):
            t = i / self.steps
            u = 1.0 - t
            x = (u**2) * p0[0] + 2 * u * t * pt1[0] + (t**2) * pt2[0]
            y = (u**2) * p0[1] + 2 * u * t * pt1[1] + (t**2) * pt2[1]
            self._current.append((x, y))

    def _closePath(self) -> None:
        if self._current:
            self.contours.append(self._current)
            self._current = []

    def _endPath(self) -> None:
        self._closePath()


def _round_num(value: float) -> float:
    return round(float(value), 4)


def _contour_bbox(contour: list[tuple[float, float]]) -> tuple[float, float, float, float]:
    xs = [p[0] for p in contour]
    ys = [p[1] for p in contour]
    return min(xs), min(ys), max(xs), max(ys)


def _rasterize_contours_even_odd(
    contours: list[list[tuple[float, float]]],
    min_x: float,
    min_y: float,
    max_x: float,
    max_y: float,
    px_per_unit: float = 120.0,
) -> tuple[np.ndarray, float, float, float]:
    """Rasterize closed contours with even-odd rule so inner loops stay hollow."""
    margin = 3
    w = max(12, int(math.ceil((max_x - min_x) * px_per_unit)) + margin * 2)
    h = max(12, int(math.ceil((max_y - min_y) * px_per_unit)) + margin * 2)
    ox = min_x - margin / px_per_unit
    oy = min_y - margin / px_per_unit

    mask = np.zeros((h, w), dtype=bool)
    ys = oy + (np.arange(h) + 0.5) / px_per_unit
    xs = ox + (np.arange(w) + 0.5) / px_per_unit

    for contour in contours:
        n = len(contour)
        if n < 3:
            continue
        for i in range(n):
            x1, y1 = contour[i]
            x2, y2 = contour[(i + 1) % n]
            if abs(y2 - y1) < 1e-9:
                continue
            y_lo = min(y1, y2)
            y_hi = max(y1, y2)
            row_idx = np.where((ys > y_lo) & (ys <= y_hi))[0]
            if row_idx.size == 0:
                continue
            x_int = x1 + (ys[row_idx] - y1) * (x2 - x1) / (y2 - y1)
            mask[row_idx, :] ^= xs[None, :] < x_int[:, None]

    return mask, ox, oy, px_per_unit


def _distance_transform_approx(mask: np.ndarray) -> np.ndarray:
    """2-pass Chamfer distance transform in pixels for local stroke half-thickness."""
    h, w = mask.shape
    dist = np.where(mask, 1e6, 0.0)
    diag = math.sqrt(2.0)

    for r in range(1, h - 1):
        for c in range(1, w - 1):
            if dist[r, c] > 0:
                d = min(
                    dist[r - 1, c] + 1.0,
                    dist[r, c - 1] + 1.0,
                    dist[r - 1, c - 1] + diag,
                    dist[r - 1, c + 1] + diag,
                )
                if d < dist[r, c]:
                    dist[r, c] = d

    for r in range(h - 2, 0, -1):
        for c in range(w - 2, 0, -1):
            if dist[r, c] > 0:
                d = min(
                    dist[r + 1, c] + 1.0,
                    dist[r, c + 1] + 1.0,
                    dist[r + 1, c + 1] + diag,
                    dist[r + 1, c - 1] + diag,
                )
                if d < dist[r, c]:
                    dist[r, c] = d

    return dist


def _zhang_suen_thin(binary: np.ndarray) -> np.ndarray:
    """Pure-NumPy 1px thinning used solely to estimate unbiased 1-line ink length and medial seeds."""
    img = binary.astype(np.uint8).copy()
    for _ in range(40):
        changed = False
        for step in (0, 1):
            p2 = img[:-2, 1:-1]
            p3 = img[:-2, 2:]
            p4 = img[1:-1, 2:]
            p5 = img[2:, 2:]
            p6 = img[2:, 1:-1]
            p7 = img[2:, :-2]
            p8 = img[1:-1, :-2]
            p9 = img[:-2, :-2]

            neighbors = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9
            transitions = (
                ((p2 == 0) & (p3 == 1)).astype(np.uint8)
                + ((p3 == 0) & (p4 == 1)).astype(np.uint8)
                + ((p4 == 0) & (p5 == 1)).astype(np.uint8)
                + ((p5 == 0) & (p6 == 1)).astype(np.uint8)
                + ((p6 == 0) & (p7 == 1)).astype(np.uint8)
                + ((p7 == 0) & (p8 == 1)).astype(np.uint8)
                + ((p8 == 0) & (p9 == 1)).astype(np.uint8)
                + ((p9 == 0) & (p2 == 1)).astype(np.uint8)
            )
            center = img[1:-1, 1:-1] == 1
            if step == 0:
                c1 = (p2 * p4 * p6) == 0
                c2 = (p4 * p6 * p8) == 0
            else:
                c1 = (p2 * p4 * p8) == 0
                c2 = (p2 * p6 * p8) == 0

            remove = center & (neighbors >= 2) & (neighbors <= 6) & (transitions == 1) & c1 & c2
            if np.any(remove):
                img[1:-1, 1:-1][remove] = 0
                changed = True
        if not changed:
            break
    return img.astype(bool)


def _sample_body_points(
    mask: np.ndarray,
    skel: np.ndarray,
    dist_px: np.ndarray,
    ox: float,
    oy: float,
    ppu: float,
    max_points: int = 34,
) -> tuple[tuple[float, float, float], ...]:
    """Sample evenly spaced interior body points (x, y, localRadius) covering 100% of glyph ink."""
    ink_rows, ink_cols = np.where(mask)
    if ink_rows.size == 0:
        return ()

    skel_rows, skel_cols = np.where(skel)
    cand_set: set[tuple[int, int]] = set(zip(skel_rows.tolist(), skel_cols.tolist(), strict=True))
    max_dt = float(np.max(dist_px)) if dist_px.size > 0 else 1.0
    interior_thresh = max(2.2, max_dt * 0.42)
    for r, c in zip(ink_rows[::2].tolist(), ink_cols[::2].tolist(), strict=True):
        if dist_px[r, c] >= interior_thresh:
            cand_set.add((r, c))

    if not cand_set:
        cand_set = set(zip(ink_rows.tolist(), ink_cols.tolist(), strict=True))

    candidates = sorted(cand_set)
    pts_world = np.array(
        [[ox + (c + 0.5) / ppu, oy + (r + 0.5) / ppu] for r, c in candidates],
        dtype=np.float64,
    )
    radii = np.array([max(0.02, dist_px[r, c] / ppu) for r, c in candidates], dtype=np.float64)

    # Farthest-point sampling from rightmost pixel for uniform coverage without ordering bias
    start_idx = int(np.argmax(pts_world[:, 0]))
    selected = [start_idx]
    min_sq = np.sum((pts_world - pts_world[start_idx]) ** 2, axis=1)
    min_spacing_sq = 0.046**2

    while len(selected) < max_points:
        nxt = int(np.argmax(min_sq))
        if min_sq[nxt] < min_spacing_sq and len(selected) >= 12:
            break
        selected.append(nxt)
        d_sq = np.sum((pts_world - pts_world[nxt]) ** 2, axis=1)
        min_sq = np.minimum(min_sq, d_sq)

    return tuple(
        (_round_num(pts_world[i, 0]), _round_num(pts_world[i, 1]), _round_num(radii[i]))
        for i in selected
    )


def _extract_shape_metrics(
    contours: list[list[tuple[float, float]]],
    *,
    exclude_dot_contour: bool,
) -> tuple[tuple[tuple[float, float, float], ...], float, tuple[float, float] | None]:
    """Compute interior body points, estimated 1-line ink length, and optional dot center."""
    if not contours:
        return (), 0.0, None

    dot_center: tuple[float, float] | None = None
    body_contours = contours

    if exclude_dot_contour and len(contours) >= 2:
        areas = []
        for idx, c in enumerate(contours):
            x1, y1, x2, y2 = _contour_bbox(c)
            areas.append(((x2 - x1) * (y2 - y1), idx, (x1, y1, x2, y2)))
        areas.sort(key=lambda item: item[0])
        _, dot_idx, (dx1, dy1, dx2, dy2) = areas[0]
        dot_center = (_round_num((dx1 + dx2) / 2.0), _round_num((dy1 + dy2) / 2.0))
        body_contours = [c for idx, c in enumerate(contours) if idx != dot_idx]

    all_pts = [pt for c in body_contours for pt in c]
    xs = [p[0] for p in all_pts]
    ys = [p[1] for p in all_pts]
    min_x, max_x = min(xs), max(xs)
    min_y, max_y = min(ys), max(ys)

    mask, ox, oy, ppu = _rasterize_contours_even_odd(body_contours, min_x, min_y, max_x, max_y)
    dist_px = _distance_transform_approx(mask)
    skel = _zhang_suen_thin(mask)
    body_points = _sample_body_points(mask, skel, dist_px, ox, oy, ppu)

    # Estimate natural 1-line finger length (accounting for diagonal pixel steps and blunt tips)
    skel_len = (float(np.sum(skel)) / ppu) * 1.12
    bbox_diag = math.hypot(max_x - min_x, max_y - min_y)
    expected_len = _round_num(max(skel_len, bbox_diag * 0.82))

    return body_points, expected_len, dot_center


def _format_contextual_text(seq: str, form: ContextualForm) -> tuple[str, int]:
    """Wrap a Syriac grapheme sequence with ZWJ markers for contextual HarfBuzz shaping."""
    if form == "initial":
        return seq + ZWJ, 0
    if form == "medial":
        return ZWJ + seq + ZWJ, 1
    if form == "final":
        return ZWJ + seq, 1
    return seq, 0


def _shape_glyph_id(
    hb_font: hb.Font,
    code_point: int,
    form: ContextualForm,
) -> tuple[int, int]:
    """Return (glyph_id, x_advance) for a consonant in the requested contextual form."""
    text, target_cluster = _format_contextual_text(chr(code_point), form)

    buf = hb.Buffer()
    buf.add_str(text)
    buf.direction = "rtl"
    buf.script = "Syrc"
    buf.guess_segment_properties()
    hb.shape(hb_font, buf)

    for info, pos in zip(buf.glyph_infos, buf.glyph_positions, strict=True):
        if info.cluster == target_cluster and pos.x_advance > 0:
            return info.codepoint, pos.x_advance

    for info, pos in zip(buf.glyph_infos, buf.glyph_positions, strict=True):
        if pos.x_advance > 0:
            return info.codepoint, pos.x_advance

    return buf.glyph_infos[0].codepoint, buf.glyph_positions[0].x_advance


def _extract_mark_anchors(
    tt_font: TTFont,
    hb_font: hb.Font,
    code_point: int,
    form: ContextualForm,
    adv_units: int,
    scale: float,
) -> tuple[tuple[int, float, float], ...]:
    """Extract exact HarfBuzz GPOS centers for consonant-modifier marks on (code_point, form)."""
    glyph_set = tt_font.getGlyphSet()
    cmap = tt_font.getBestCmap()
    anchors: list[tuple[int, float, float]] = []

    for mark_code in CONSONANT_MODIFIER_MARKS:
        mark_glyph_name = cmap.get(mark_code)
        if not mark_glyph_name:
            continue

        text, target_cluster = _format_contextual_text(chr(code_point) + chr(mark_code), form)
        buf = hb.Buffer()
        buf.add_str(text)
        buf.direction = "rtl"
        buf.script = "Syrc"
        buf.guess_segment_properties()
        hb.shape(hb_font, buf)

        mark_pos = None
        for info, pos in zip(buf.glyph_infos, buf.glyph_positions, strict=True):
            gname = tt_font.getGlyphName(info.codepoint)
            if info.cluster == target_cluster and gname == mark_glyph_name:
                mark_pos = pos
                break
        if mark_pos is None:
            continue

        bounds_pen = BoundsPen(glyph_set)
        glyph_set[mark_glyph_name].draw(bounds_pen)
        if bounds_pen.bounds is None:
            continue
        mx1, my1, mx2, my2 = bounds_pen.bounds
        cx = (mx1 + mx2) / 2.0 + mark_pos.x_offset
        cy = (my1 + my2) / 2.0 + mark_pos.y_offset
        tx = _round_num((cx - adv_units) * scale)
        ty = _round_num(-cy * scale)
        anchors.append((mark_code, tx, ty))

    return tuple(anchors)


def _extract_vowel_anchors(
    tt_font: TTFont,
    hb_font: hb.Font,
    code_point: int,
    form: ContextualForm,
    adv_units: int,
    scale: float,
) -> tuple[tuple[str, float, float], ...]:
    """Extract representative above/below HarfBuzz GPOS vowel centers for a consonant form."""
    glyph_set = tt_font.getGlyphSet()
    cmap = tt_font.getBestCmap()
    anchors: list[tuple[str, float, float]] = []

    for side, mark_code in VOWEL_ANCHOR_PROBES:
        mark_glyph_name = cmap.get(mark_code)
        if not mark_glyph_name:
            continue
        text, target_cluster = _format_contextual_text(chr(code_point) + chr(mark_code), form)
        buf = hb.Buffer()
        buf.add_str(text)
        buf.direction = "rtl"
        buf.script = "Syrc"
        buf.guess_segment_properties()
        hb.shape(hb_font, buf)

        mark_pos = None
        for info, pos in zip(buf.glyph_infos, buf.glyph_positions, strict=True):
            if (
                info.cluster == target_cluster
                and tt_font.getGlyphName(info.codepoint) == mark_glyph_name
            ):
                mark_pos = pos
                break
        if mark_pos is None:
            continue

        bounds_pen = BoundsPen(glyph_set)
        glyph_set[mark_glyph_name].draw(bounds_pen)
        if bounds_pen.bounds is None:
            continue
        mx1, my1, mx2, my2 = bounds_pen.bounds
        cx = (mx1 + mx2) / 2.0 + mark_pos.x_offset
        cy = (my1 + my2) / 2.0 + mark_pos.y_offset
        anchors.append((side, _round_num((cx - adv_units) * scale), _round_num(-cy * scale)))

    return tuple(anchors)


def _extract_special_glyph_outline(
    tt_font: TTFont,
    hb_font: hb.Font,
    sample_text: str,
    target_glyph_name: str,
    code_point: int,
    form: ContextualForm,
) -> ExtractedGlyphOutline:
    """Extract an exact outline and body points for a ligature half or Tatweel."""
    upm = float(tt_font["head"].unitsPerEm)
    scale = 1.0 / upm
    buf = hb.Buffer()
    buf.add_str(sample_text)
    buf.direction = "rtl"
    buf.script = "Syrc"
    buf.guess_segment_properties()
    hb.shape(hb_font, buf)

    adv_units = 0
    found = False
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions, strict=True):
        if tt_font.getGlyphName(info.codepoint) == target_glyph_name:
            adv_units = pos.x_advance
            found = True
            break
    if not found:
        raise ValueError(f"Expected shaped glyph {target_glyph_name} in {sample_text!r}")

    glyph_set = tt_font.getGlyphSet()
    glyph = glyph_set[target_glyph_name]
    transform = Transform(scale, 0, 0, -scale, -adv_units * scale, 0.0)

    svg_pen = SVGPathPen(glyph_set, ntos=lambda v: f"{v:.3f}".rstrip("0").rstrip("."))
    glyph.draw(TransformPen(svg_pen, transform))

    bounds_pen = BoundsPen(glyph_set)
    glyph.draw(TransformPen(bounds_pen, transform))
    bx1, by1, bx2, by2 = bounds_pen.bounds

    flat_pen = _FlattenContoursPen(glyph_set)
    glyph.draw(TransformPen(flat_pen, transform))
    body_points, expected_ink_length, _ = _extract_shape_metrics(
        flat_pen.contours, exclude_dot_contour=False
    )
    mark_anchors = (
        _extract_mark_anchors(tt_font, hb_font, code_point, form, adv_units, scale)
        if code_point != 0x0640
        else ()
    )
    vowel_anchors = (
        _extract_vowel_anchors(tt_font, hb_font, code_point, form, adv_units, scale)
        if code_point != 0x0640
        else ()
    )

    return ExtractedGlyphOutline(
        code_point=code_point,
        form=form,
        svg_path=svg_pen.getCommands(),
        advance_width=_round_num(adv_units * scale),
        min_x=_round_num(bx1),
        min_y=_round_num(by1),
        max_x=_round_num(bx2),
        max_y=_round_num(by2),
        body_points=body_points,
        expected_ink_length=expected_ink_length,
        mark_anchors=mark_anchors,
        vowel_anchors=vowel_anchors,
    )


def extract_glyph_outline(
    tt_font: TTFont,
    hb_font: hb.Font,
    code_point: int,
    form: ContextualForm,
    *,
    is_diacritic: bool = False,
) -> ExtractedGlyphOutline:
    """Extract normalized SVG path, exact metrics, and body coverage points for one glyph."""
    upm = float(tt_font["head"].unitsPerEm)
    scale = 1.0 / upm

    if is_diacritic:
        cmap = tt_font.getBestCmap()
        glyph_name = cmap.get(code_point)
        if not glyph_name:
            raise ValueError(f"Missing diacritic glyph for U+{code_point:04X}")
        adv_units = 0
    else:
        gid, adv_units = _shape_glyph_id(hb_font, code_point, form)
        glyph_name = tt_font.getGlyphName(gid)

    glyph_set = tt_font.getGlyphSet()
    glyph = glyph_set[glyph_name]

    raw_bounds = BoundsPen(glyph_set)
    glyph.draw(raw_bounds)
    if raw_bounds.bounds is None:
        return ExtractedGlyphOutline(
            code_point=code_point,
            form=form,
            svg_path="",
            advance_width=_round_num(adv_units * scale),
            min_x=0.0,
            min_y=0.0,
            max_x=0.0,
            max_y=0.0,
        )

    rx1, ry1, rx2, ry2 = raw_bounds.bounds
    if is_diacritic:
        cx = (rx1 + rx2) / 2.0
        cy = (ry1 + ry2) / 2.0
        transform = Transform(scale, 0, 0, -scale, -cx * scale, cy * scale)
    else:
        transform = Transform(scale, 0, 0, -scale, -adv_units * scale, 0.0)

    svg_pen = SVGPathPen(glyph_set, ntos=lambda v: f"{v:.3f}".rstrip("0").rstrip("."))
    glyph.draw(TransformPen(svg_pen, transform))

    bounds_pen = BoundsPen(glyph_set)
    glyph.draw(TransformPen(bounds_pen, transform))
    bx1, by1, bx2, by2 = bounds_pen.bounds

    body_points: tuple[tuple[float, float, float], ...] = ()
    expected_ink_length = 0.0
    dot_center: tuple[float, float] | None = None
    mark_anchors: tuple[tuple[int, float, float], ...] = ()
    vowel_anchors: tuple[tuple[str, float, float], ...] = ()

    if not is_diacritic:
        flat_pen = _FlattenContoursPen(glyph_set)
        glyph.draw(TransformPen(flat_pen, transform))
        body_points, expected_ink_length, dot_center = _extract_shape_metrics(
            flat_pen.contours,
            exclude_dot_contour=code_point in (0x0714, 0x0715, 0x072A),
        )
        mark_anchors = _extract_mark_anchors(tt_font, hb_font, code_point, form, adv_units, scale)
        vowel_anchors = _extract_vowel_anchors(tt_font, hb_font, code_point, form, adv_units, scale)

    return ExtractedGlyphOutline(
        code_point=code_point,
        form=form,
        svg_path=svg_pen.getCommands(),
        advance_width=_round_num(adv_units * scale),
        min_x=_round_num(bx1),
        min_y=_round_num(by1),
        max_x=_round_num(bx2),
        max_y=_round_num(by2),
        body_points=body_points,
        expected_ink_length=expected_ink_length,
        dot_center=dot_center,
        mark_anchors=mark_anchors,
        vowel_anchors=vowel_anchors,
    )


def extract_all_serto_outlines(
    font_path: Path,
) -> tuple[
    list[ExtractedGlyphOutline],
    list[ExtractedGlyphOutline],
    dict[str, ExtractedGlyphOutline],
]:
    """Extract all 76 consonant forms, 16 diacritics, and 5 ligature/Tatweel special glyphs."""
    font_bytes = font_path.read_bytes()
    hb_face = hb.Face(font_bytes)
    hb_font = hb.Font(hb_face)
    tt_font = TTFont(font_path)

    consonant_outlines: list[ExtractedGlyphOutline] = []
    for code_point, _name in SERTO_CONSONANTS:
        forms: tuple[ContextualForm, ...] = (
            ("isolated", "final")
            if code_point in RIGHT_JOIN_ONLY
            else ("isolated", "initial", "medial", "final")
        )
        for form in forms:
            consonant_outlines.append(extract_glyph_outline(tt_font, hb_font, code_point, form))

    diacritic_outlines: list[ExtractedGlyphOutline] = []
    for code_point, _name in SERTO_DIACRITICS:
        diacritic_outlines.append(
            extract_glyph_outline(tt_font, hb_font, code_point, "isolated", is_diacritic=True)
        )

    special_outlines: dict[str, ExtractedGlyphOutline] = {}
    for key, sample_text, glyph_name, cp, form in SPECIAL_SHAPED_GLYPHS:
        special_outlines[key] = _extract_special_glyph_outline(
            tt_font, hb_font, sample_text, glyph_name, cp, form
        )

    tt_font.close()
    return consonant_outlines, diacritic_outlines, special_outlines


def build_outline_payload(
    consonants: list[ExtractedGlyphOutline],
    diacritics: list[ExtractedGlyphOutline],
    special_glyphs: dict[str, ExtractedGlyphOutline],
) -> dict[str, object]:
    """Build compact JSON payload for sertoFontOutlines.json."""

    def serialize(g: ExtractedGlyphOutline) -> dict[str, object]:
        entry: dict[str, object] = {
            "codePoint": g.code_point,
            "form": g.form,
            "svgPath": g.svg_path,
            "advanceWidth": g.advance_width,
            "minX": g.min_x,
            "minY": g.min_y,
            "maxX": g.max_x,
            "maxY": g.max_y,
            "bodyPoints": [{"x": x, "y": y, "r": r} for x, y, r in g.body_points],
            "expectedInkLength": g.expected_ink_length,
        }
        if g.dot_center is not None:
            entry["dotCenter"] = {"x": g.dot_center[0], "y": g.dot_center[1]}
        if g.mark_anchors:
            entry["markAnchors"] = {str(cp): {"x": x, "y": y} for cp, x, y in g.mark_anchors}
        if g.vowel_anchors:
            entry["vowelAnchors"] = {side: {"x": x, "y": y} for side, x, y in g.vowel_anchors}
        return entry

    return {
        "consonants": [serialize(g) for g in consonants],
        "diacritics": [serialize(d) for d in diacritics],
        "specialGlyphs": {key: serialize(g) for key, g in special_glyphs.items()},
    }


def render_typescript_module(
    consonants: list[ExtractedGlyphOutline],
    diacritics: list[ExtractedGlyphOutline],
) -> str:
    """Render thin typed TypeScript wrapper importing sertoFontOutlines.json."""
    _ = (consonants, diacritics)
    return "\n".join(
        [
            "/*",
            " * AUTO-GENERATED by scraper/generate_serto_svg_glyphs.py",
            " * Source: mobile/assets/fonts/NotoSansSyriacWestern-Regular.ttf",
            " * Coordinate space: baseline y = 0 (up negative), right-origin x = 0 (RTL), 1.0 = 1 UPM.",
            " */",
            'import { SertoContextualForm } from "../../../engine/suraytLinguistics";',
            'import rawOutlines from "./sertoFontOutlines.json";',
            'import { BodyCoveragePoint, StrokePoint } from "./writingTypes";',
            "",
            "export type SpecialGlyphKey =",
            '  | "tatweel"',
            '  | "lamadh_init_liga"',
            '  | "lamadh_medi_liga"',
            '  | "olaph_fina_liga"',
            '  | "olaph_taw_fin2";',
            "",
            "export interface FontGlyphOutline {",
            "  codePoint: number;",
            "  form: SertoContextualForm;",
            "  svgPath: string;",
            "  advanceWidth: number;",
            "  minX: number;",
            "  minY: number;",
            "  maxX: number;",
            "  maxY: number;",
            "  bodyPoints: readonly BodyCoveragePoint[];",
            "  expectedInkLength: number;",
            "  dotCenter?: StrokePoint;",
            "  markAnchors?: Readonly<Record<string, StrokePoint>>;",
            '  vowelAnchors?: Readonly<Partial<Record<"above" | "below", StrokePoint>>>;',
            "}",
            "",
            "interface RawOutlinePayload {",
            "  consonants: FontGlyphOutline[];",
            "  diacritics: FontGlyphOutline[];",
            "  specialGlyphs: Readonly<Record<SpecialGlyphKey, FontGlyphOutline>>;",
            "}",
            "",
            "const payload = rawOutlines as RawOutlinePayload;",
            "",
            "export const SERTO_FONT_OUTLINES: readonly FontGlyphOutline[] = payload.consonants;",
            "export const SERTO_DIACRITIC_OUTLINES: readonly FontGlyphOutline[] = payload.diacritics;",
            "",
            "const OUTLINE_MAP = new Map<string, FontGlyphOutline>();",
            "for (const entry of SERTO_FONT_OUTLINES) {",
            "  OUTLINE_MAP.set(`${entry.codePoint}:${entry.form}`, entry);",
            "}",
            "",
            "const DIACRITIC_OUTLINE_MAP = new Map<number, FontGlyphOutline>();",
            "for (const entry of SERTO_DIACRITIC_OUTLINES) {",
            "  DIACRITIC_OUTLINE_MAP.set(entry.codePoint, entry);",
            "}",
            "",
            "export function lookupFontOutline(",
            "  codePoint: number,",
            "  form: SertoContextualForm",
            "): FontGlyphOutline | null {",
            "  return (",
            "    OUTLINE_MAP.get(`${codePoint}:${form}`) ?? OUTLINE_MAP.get(`${codePoint}:isolated`) ?? null",
            "  );",
            "}",
            "",
            "export function lookupDiacriticOutline(codePoint: number): FontGlyphOutline | null {",
            "  return DIACRITIC_OUTLINE_MAP.get(codePoint) ?? null;",
            "}",
            "",
            "export function lookupSpecialGlyphOutline(key: SpecialGlyphKey): FontGlyphOutline | null {",
            "  return payload.specialGlyphs[key] ?? null;",
            "}",
            "",
        ]
    )


def main() -> None:
    repo_root = Path(__file__).resolve().parent.parent
    font_path = repo_root / "mobile" / "assets" / "fonts" / "NotoSansSyriacWestern-Regular.ttf"
    model_dir = repo_root / "mobile" / "src" / "features" / "writing" / "model"
    json_path = model_dir / "sertoFontOutlines.json"
    ts_path = model_dir / "sertoFontOutlines.ts"

    consonants, diacritics, special_glyphs = extract_all_serto_outlines(font_path)
    payload = build_outline_payload(consonants, diacritics, special_glyphs)
    json_path.write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    ts_path.write_text(render_typescript_module(consonants, diacritics), encoding="utf-8")
    print(
        f"Generated {json_path.relative_to(repo_root)} and {ts_path.relative_to(repo_root)} "
        f"({len(consonants)} consonant forms, {len(diacritics)} diacritics, "
        f"{len(special_glyphs)} special glyphs)."
    )


if __name__ == "__main__":
    main()
