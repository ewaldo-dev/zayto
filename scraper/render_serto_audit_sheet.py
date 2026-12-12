"""Render a PNG contact sheet overlaying NotoSansSyriacWestern glyphs and body coverage points."""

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
    _FlattenContoursPen,
    _rasterize_contours_even_odd,
    _shape_glyph_id,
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


def _draw_dot(
    img: np.ndarray, cx: int, cy: int, color: tuple[int, int, int], radius: int = 3
) -> None:
    h, w, _ = img.shape
    for dy in range(-radius, radius + 1):
        for dx in range(-radius, radius + 1):
            if dx * dx + dy * dy <= radius * radius:
                yy, xx = cy + dy, cx + dx
                if 0 <= yy < h and 0 <= xx < w:
                    img[yy, xx] = color


def render_audit_sheet(out_png: Path) -> int:
    """Render all 72 consonant forms with exact font fill + body coverage points."""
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
    entries = json.loads(json_path.read_text(encoding="utf-8"))["consonants"]

    cols = 9
    rows = math.ceil(len(entries) / cols)
    cell_w, cell_h = 136, 136
    pad = 8
    sheet = np.full((rows * cell_h, cols * cell_w, 3), (250, 246, 240), dtype=np.uint8)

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

        all_pts = [pt for c in contours for pt in c]
        bx1, bx2 = min(p[0] for p in all_pts), max(p[0] for p in all_pts)
        by1, by2 = min(p[1] for p in all_pts), max(p[1] for p in all_pts)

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

        _, base_y = to_px(0.0, 0.0)
        if 0 <= base_y < cell_h:
            tile[base_y, 6 : cell_w - 6] = (210, 195, 175)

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

        for bp in entry["bodyPoints"]:
            bx, by = to_px(bp["x"], bp["y"])
            _draw_dot(tile, bx, by, (140, 29, 36), radius=2)

        if "dotCenter" in entry:
            dx, dy = to_px(entry["dotCenter"]["x"], entry["dotCenter"]["y"])
            _draw_dot(tile, dx, dy, (212, 165, 24), radius=4)

        tile[:1, :] = (223, 211, 189)
        tile[-1:, :] = (223, 211, 189)
        tile[:, :1] = (223, 211, 189)
        tile[:, -1:] = (223, 211, 189)
        sheet[r_idx * cell_h : (r_idx + 1) * cell_h, c_idx * cell_w : (c_idx + 1) * cell_w] = tile

    tt_font.close()
    _write_png_rgb(out_png, sheet)
    return len(entries)


if __name__ == "__main__":
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("serto_audit_sheet.png")
    total = render_audit_sheet(out)
    print(f"Rendered {out} ({total} forms).")
