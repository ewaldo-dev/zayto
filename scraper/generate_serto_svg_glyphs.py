"""Extract exact SVG outlines and medial-axis centerlines for Western Syriac (Serto) glyphs.

Uses uharfbuzz for OpenType contextual shaping (isolated, initial, medial, final),
fontTools for exact vector outlines, and pure-NumPy Zhang-Suen thinning for exact
RTL-ordered centerline strokes aligned 1-to-1 with the rendered SVG outline.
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

SERTO_DIACRITICS: tuple[tuple[int, str], ...] = (
    (0x0730, "Pthoho above"),
    (0x0731, "Pthoho below"),
    (0x0733, "Zqofo above"),
    (0x0734, "Zqofo below"),
    (0x0736, "Rboso above"),
    (0x0737, "Rboso below"),
    (0x073A, "Hboso above"),
    (0x073B, "Hboso below"),
    (0x073D, "Esoso above"),
    (0x073E, "Esoso below"),
    (0x0308, "Seyome"),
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
    centerline_strokes: tuple[tuple[tuple[float, float], ...], ...] = ()
    dot_center: tuple[float, float] | None = None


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
    px_per_unit: float = 150.0,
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


def _zhang_suen_thin(binary: np.ndarray) -> np.ndarray:
    """Pure-NumPy Zhang-Suen thinning to extract a 1-pixel medial axis."""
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


def _rdp_simplify(
    points: list[tuple[float, float]],
    epsilon: float,
) -> list[tuple[float, float]]:
    """Ramer-Douglas-Peucker polyline simplification."""
    if len(points) <= 2:
        return points
    x1, y1 = points[0]
    x2, y2 = points[-1]
    dx = x2 - x1
    dy = y2 - y1
    denom = math.hypot(dx, dy)

    max_dist = -1.0
    max_idx = 0
    for i in range(1, len(points) - 1):
        px, py = points[i]
        if denom < 1e-9:
            dist = math.hypot(px - x1, py - y1)
        else:
            dist = abs(dy * px - dx * py + x2 * y1 - y2 * x1) / denom
        if dist > max_dist:
            max_dist = dist
            max_idx = i

    if max_dist > epsilon:
        left = _rdp_simplify(points[: max_idx + 1], epsilon)
        right = _rdp_simplify(points[max_idx:], epsilon)
        return left[:-1] + right
    return [points[0], points[-1]]


def _extract_centerline_strokes(
    contours: list[list[tuple[float, float]]],
    *,
    exclude_dot_contour: bool,
) -> tuple[tuple[tuple[tuple[float, float], ...], ...], tuple[float, float] | None]:
    """Compute exact RTL-ordered centerline polylines from flattened glyph contours."""
    if not contours:
        return (), None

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
    skel = _zhang_suen_thin(mask)
    coords = set(zip(*np.where(skel), strict=True))
    if not coords:
        return (((_round_num((min_x + max_x) / 2), _round_num((min_y + max_y) / 2)),),), dot_center

    is_tall_vertical = (max_y - min_y) > (max_x - min_x) * 1.45

    def neighbors_of(pt: tuple[int, int]) -> list[tuple[int, int]]:
        r, c = pt
        out = []
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                if dr == 0 and dc == 0:
                    continue
                nb = (r + dr, c + dc)
                if nb in coords:
                    out.append(nb)
        return out

    def start_priority(pt: tuple[int, int]) -> float:
        r, c = pt
        # Lower score = preferred start pixel (top-right for tall letters, rightmost for RTL)
        if is_tall_vertical:
            return r - 0.35 * c
        return -c + 0.18 * r

    visited: set[tuple[int, int]] = set()
    raw_paths: list[list[tuple[int, int]]] = []

    while len(visited) < len(coords):
        remaining = coords - visited
        endpoints = [
            p for p in remaining if len([n for n in neighbors_of(p) if n in remaining]) <= 1
        ]
        candidates = endpoints if endpoints else list(remaining)
        start = min(candidates, key=start_priority)

        # Iterative O(N) walk preferring the straightest continuation at any junction
        path: list[tuple[int, int]] = [start]
        visited.add(start)

        while True:
            curr = path[-1]
            unvisited_nbs = [n for n in neighbors_of(curr) if n not in visited]
            if not unvisited_nbs:
                break
            if len(path) >= 2 and len(unvisited_nbs) > 1:
                pr, pc = path[-2]
                vr, vc = curr[0] - pr, curr[1] - pc
                vmag = max(math.hypot(vr, vc), 1e-6)
                nxt = max(
                    unvisited_nbs,
                    key=lambda nb, c=curr, dr=vr, dc=vc, vm=vmag: (
                        ((nb[0] - c[0]) * dr + (nb[1] - c[1]) * dc)
                        / (math.hypot(nb[0] - c[0], nb[1] - c[1]) * vm)
                    ),
                )
            else:
                nxt = min(
                    unvisited_nbs,
                    key=lambda nb: abs(nb[0] - curr[0]) + abs(nb[1] - curr[1]),
                )
            path.append(nxt)
            visited.add(nxt)

        if len(path) >= 4 or not raw_paths:
            raw_paths.append(path)

    # Keep the single primary connected skeleton stroke per consonant
    raw_paths.sort(key=len, reverse=True)
    primary = raw_paths[0]
    world = [(ox + (c + 0.5) / ppu, oy + (r + 0.5) / ppu) for r, c in primary]
    simplified = _rdp_simplify(world, epsilon=0.011)
    out_stroke = tuple((_round_num(x), _round_num(y)) for x, y in simplified)

    return (out_stroke,), dot_center


def _shape_glyph_id(
    hb_font: hb.Font,
    code_point: int,
    form: ContextualForm,
) -> tuple[int, int]:
    """Return (glyph_id, x_advance) for a consonant in the requested contextual form."""
    ch = chr(code_point)
    if form == "initial":
        text = ch + ZWJ
        target_cluster = 0
    elif form == "medial":
        text = ZWJ + ch + ZWJ
        target_cluster = 1
    elif form == "final":
        text = ZWJ + ch
        target_cluster = 1
    else:
        text = ch
        target_cluster = 0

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


def extract_glyph_outline(
    tt_font: TTFont,
    hb_font: hb.Font,
    code_point: int,
    form: ContextualForm,
    *,
    is_diacritic: bool = False,
) -> ExtractedGlyphOutline:
    """Extract normalized SVG path, exact metrics, and medial-axis centerlines for one glyph."""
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

    centerline_strokes: tuple[tuple[tuple[float, float], ...], ...] = ()
    dot_center: tuple[float, float] | None = None

    if not is_diacritic:
        flat_pen = _FlattenContoursPen(glyph_set)
        glyph.draw(TransformPen(flat_pen, transform))
        centerline_strokes, dot_center = _extract_centerline_strokes(
            flat_pen.contours,
            exclude_dot_contour=code_point in (0x0715, 0x072A),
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
        centerline_strokes=centerline_strokes,
        dot_center=dot_center,
    )


def extract_all_serto_outlines(
    font_path: Path,
) -> tuple[list[ExtractedGlyphOutline], list[ExtractedGlyphOutline]]:
    """Extract all 72 consonant contextual outlines + centerlines and 11 diacritics."""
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

    tt_font.close()
    return consonant_outlines, diacritic_outlines


def build_outline_payload(
    consonants: list[ExtractedGlyphOutline],
    diacritics: list[ExtractedGlyphOutline],
) -> dict[str, list[dict[str, object]]]:
    """Build compact JSON-serializable payload for sertoFontOutlines.json."""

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
            "centerlineStrokes": [
                [{"x": x, "y": y} for x, y in stroke] for stroke in g.centerline_strokes
            ],
        }
        if g.dot_center is not None:
            entry["dotCenter"] = {"x": g.dot_center[0], "y": g.dot_center[1]}
        return entry

    return {
        "consonants": [serialize(g) for g in consonants],
        "diacritics": [serialize(d) for d in diacritics],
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
            'import { StrokePoint } from "./writingTypes";',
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
            "  centerlineStrokes: readonly (readonly StrokePoint[])[];",
            "  dotCenter?: StrokePoint;",
            "}",
            "",
            "interface RawOutlinePayload {",
            "  consonants: FontGlyphOutline[];",
            "  diacritics: FontGlyphOutline[];",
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
            "    OUTLINE_MAP.get(`${codePoint}:${form}`) ??",
            "    OUTLINE_MAP.get(`${codePoint}:isolated`) ??",
            "    null",
            "  );",
            "}",
            "",
            "export function lookupDiacriticOutline(codePoint: number): FontGlyphOutline | null {",
            "  return DIACRITIC_OUTLINE_MAP.get(codePoint) ?? null;",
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

    consonants, diacritics = extract_all_serto_outlines(font_path)
    payload = build_outline_payload(consonants, diacritics)
    json_path.write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    ts_path.write_text(render_typescript_module(consonants, diacritics), encoding="utf-8")
    print(
        f"Generated {json_path.relative_to(repo_root)} and {ts_path.relative_to(repo_root)} "
        f"({len(consonants)} consonant forms with centerlines, {len(diacritics)} diacritics)."
    )


if __name__ == "__main__":
    main()
