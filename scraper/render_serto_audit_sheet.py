"""Render a high-resolution PNG contact sheet overlaying NotoSansSyriacWestern glyphs and centerlines.

Each tile displays:
- Light gray fill: exact rasterized NotoSansSyriacWestern-Regular.ttf glyph outline
- Crimson line: generated centerlineStrokes from sertoFontOutlines.json
- Gold dot: stroke start (RTL entry)
- Green dot: stroke end (RTL exit)
- Subtle brown baseline at y = 0
- Red tile border if skeleton coverage misses > 6% or a segment jumps outside ink.
"""

from __future__ import annotations

import json
import math
import struct
import sys
import zlib
from pathlib import Path

import numpy as np
import uharfbuzz as hb
from fontTools.misc.transform import Transform
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

from generate_serto_svg_glyphs import (
    _contour_bbox,
    _FlattenContoursPen,
    _rasterize_contours_even_odd,
    _shape_glyph_id,
    _zhang_suen_thin,
)


def _write_png_rgb(path: Path, rgb: np.ndarray) -> None:
    """Encode an HxWx3 uint8 NumPy array directly to PNG without external dependencies."""
    h, w, _ = rgb.shape
    raw_rows = b"".join(b"\x00" + rgb[r].tobytes() for r in range(h))
    compressed = zlib.compress(raw_rows, level=6)

    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack("!I", len(data)) + tag + data + struct.pack("!I", crc)

    ihdr = struct.pack("!IIBBBBB", w, h, 8, 2, 0, 0, 0)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", compressed)
        + chunk(b"IEND", b"")
    )
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png)


def _draw_line(
    img: np.ndarray, x0: int, y0: int, x1: int, y1: int, color: tuple[int, int, int], r: int = 1
) -> None:
    h, w, _ = img.shape
    steps = max(1, int(math.hypot(x1 - x0, y1 - y0)) * 2)
    for i in range(steps + 1):
        t = i / steps
        x = int(round(x0 + (x1 - x0) * t))
        y = int(round(y0 + (y1 - y0) * t))
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                if dx * dx + dy * dy <= r * r:
                    yy, xx = y + dy, x + dx
                    if 0 <= yy < h and 0 <= xx < w:
                        img[yy, xx] = color


def _draw_dot(
    img: np.ndarray, cx: int, cy: int, color: tuple[int, int, int], radius: int = 4
) -> None:
    h, w, _ = img.shape
    for dy in range(-radius, radius + 1):
        for dx in range(-radius, radius + 1):
            if dx * dx + dy * dy <= radius * radius:
                yy, xx = cy + dy, cx + dx
                if 0 <= yy < h and 0 <= xx < w:
                    img[yy, xx] = color


def render_audit_sheet(out_png: Path) -> tuple[int, int]:
    """Render all 72 consonant forms and return (flagged_count, total_count)."""
    repo_root = Path(__file__).resolve().parent.parent
    font_path = repo_root / "mobile" / "assets" / "fonts" / "NotoSansSyriacWestern-Regular.ttf"
    json_path = (
        repo_root / "mobile" / "src" / "features" / "writing" / "model" / "sertoFontOutlines.json"
    )

    tt_font = TTFont(font_path)
    hb_font = hb.Font(hb.Face(font_path.read_bytes()))
    glyph_set = tt_font.getGlyphSet()
    upm = float(tt_font["head"].unitsPerEm)
    scale_upm = 1.0 / upm
    data = json.loads(json_path.read_text(encoding="utf-8"))
    entries = data["consonants"]

    cols = 9
    rows = math.ceil(len(entries) / cols)
    cell_w, cell_h = 136, 136
    pad = 8
    sheet = np.full((rows * cell_h, cols * cell_w, 3), (250, 246, 240), dtype=np.uint8)

    flagged = 0
    for idx, entry in enumerate(entries):
        cp = entry["codePoint"]
        form = entry["form"]
        r_idx, c_idx = divmod(idx, cols)
        tile = np.full((cell_h, cell_w, 3), (255, 253, 249), dtype=np.uint8)

        gid, adv = _shape_glyph_id(hb_font, cp, form)
        glyph = glyph_set[tt_font.getGlyphName(gid)]
        tr = Transform(scale_upm, 0, 0, -scale_upm, -adv * scale_upm, 0.0)
        fp = _FlattenContoursPen(glyph_set)
        glyph.draw(TransformPen(fp, tr))
        contours = fp.contours

        # Separate body vs dot for coverage calculation
        body_contours = contours
        if cp in (0x0715, 0x072A) and len(contours) >= 2:
            areas = sorted(
                ((b[2] - b[0]) * (b[3] - b[1]), ci)
                for ci, c in enumerate(contours)
                for b in [_contour_bbox(c)]
            )
            body_contours = [c for ci, c in enumerate(contours) if ci != areas[0][1]]

        all_pts = [pt for c in contours for pt in c]
        bx1, bx2 = min(p[0] for p in all_pts), max(p[0] for p in all_pts)
        by1, by2 = min(p[1] for p in all_pts), max(p[1] for p in all_pts)

        # Render full glyph mask (including dots) directly into tile space
        vb_w = max(bx2 - bx1, 0.35) + 0.24
        vb_h = max(by2 - by1, 0.45) + 0.24
        px_per_u = min((cell_w - pad * 2) / vb_w, (cell_h - pad * 2) / vb_h)
        cx_u = (bx1 + bx2) / 2.0
        cy_u = (by1 + by2) / 2.0

        def to_px(
            ux: float,
            uy: float,
            cx: float = cx_u,
            cy: float = cy_u,
            scale: float = px_per_u,
        ) -> tuple[int, int]:
            return (
                int(round(cell_w / 2.0 + (ux - cx) * scale)),
                int(round(cell_h / 2.0 + (uy - cy) * scale)),
            )

        # Baseline
        _, base_y = to_px(0.0, 0.0)
        if 0 <= base_y < cell_h:
            tile[base_y, 6 : cell_w - 6] = (210, 195, 175)

        # Rasterize exact font outline onto tile
        mask_full, ox, oy, ppu = _rasterize_contours_even_odd(
            contours, bx1, by1, bx2, by2, px_per_unit=px_per_u
        )
        m_rows, m_cols = np.where(mask_full)
        for mr, mc in zip(m_rows.tolist(), m_cols.tolist(), strict=True):
            ux = ox + (mc + 0.5) / ppu
            uy = oy + (mr + 0.5) / ppu
            tx, ty = to_px(ux, uy)
            if 0 <= ty < cell_h and 0 <= tx < cell_w:
                tile[ty, tx] = (198, 190, 180)

        # Compute coverage & jump quality against body skeleton
        body_pts = [pt for c in body_contours for pt in c]
        bbx1, bbx2 = min(p[0] for p in body_pts), max(p[0] for p in body_pts)
        bby1, bby2 = min(p[1] for p in body_pts), max(p[1] for p in body_pts)
        mask_body, box_x, box_y, bppu = _rasterize_contours_even_odd(
            body_contours, bbx1, bby1, bbx2, bby2, px_per_unit=100.0
        )
        sk = _zhang_suen_thin(mask_body)
        sk_rc = np.argwhere(sk)
        sk_xy = np.column_stack(
            [box_x + (sk_rc[:, 1] + 0.5) / bppu, box_y + (sk_rc[:, 0] + 0.5) / bppu]
        )

        strokes = entry["centerlineStrokes"]
        sampled_stroke_pts = []
        has_jump = False
        for stroke in strokes:
            for i in range(len(stroke) - 1):
                a, b = stroke[i], stroke[i + 1]
                p0 = to_px(a["x"], a["y"])
                p1 = to_px(b["x"], b["y"])
                _draw_line(tile, p0[0], p0[1], p1[0], p1[1], (168, 28, 36), r=1)
                seg_len = math.hypot(b["x"] - a["x"], b["y"] - a["y"])
                n = max(2, int(seg_len / 0.01))
                out_of_ink = 0
                for k in range(n + 1):
                    t = k / n
                    sx = a["x"] + (b["x"] - a["x"]) * t
                    sy = a["y"] + (b["y"] - a["y"]) * t
                    sampled_stroke_pts.append((sx, sy))
                    mc = int(round((sx - box_x) * bppu - 0.5))
                    mr = int(round((sy - box_y) * bppu - 0.5))
                    if not (
                        0 <= mr < mask_body.shape[0]
                        and 0 <= mc < mask_body.shape[1]
                        and mask_body[mr, mc]
                    ):
                        out_of_ink += 1
                if seg_len > 0.12 and out_of_ink / (n + 1) > 0.45:
                    has_jump = True

        if strokes and strokes[0]:
            s0 = to_px(strokes[0][0]["x"], strokes[0][0]["y"])
            e0 = to_px(strokes[-1][-1]["x"], strokes[-1][-1]["y"])
            _draw_dot(tile, s0[0], s0[1], (212, 165, 24), radius=4)
            _draw_dot(tile, e0[0], e0[1], (46, 130, 68), radius=3)

        miss_frac = 1.0
        if sampled_stroke_pts and sk_xy.size > 0:
            s_arr = np.array(sampled_stroke_pts)
            dists = np.min(
                np.hypot(
                    sk_xy[:, None, 0] - s_arr[None, :, 0], sk_xy[:, None, 1] - s_arr[None, :, 1]
                ),
                axis=1,
            )
            miss_frac = float(np.mean(dists > 0.045))

        is_bad = miss_frac > 0.06 or has_jump
        border_color = (200, 35, 35) if is_bad else (223, 211, 189)
        if is_bad:
            flagged += 1
        bw = 2 if is_bad else 1
        tile[:bw, :] = border_color
        tile[-bw:, :] = border_color
        tile[:, :bw] = border_color
        tile[:, -bw:] = border_color

        sheet[r_idx * cell_h : (r_idx + 1) * cell_h, c_idx * cell_w : (c_idx + 1) * cell_w] = tile

    tt_font.close()
    _write_png_rgb(out_png, sheet)
    return flagged, len(entries)


if __name__ == "__main__":
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("serto_audit_sheet.png")
    bad_count, total = render_audit_sheet(out)
    print(f"Rendered {out} ({total} forms, {bad_count} flagged).")
