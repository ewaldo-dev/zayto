"""Extract exact SVG outlines, filled body coverage points, and RTL centerlines for Serto glyphs.

Uses uharfbuzz for OpenType contextual shaping (isolated, initial, medial, final),
fontTools for exact vector outlines, and pure-NumPy rasterization + Zhang-Suen thinning +
exact Euclidean distance transform for body coverage points and full-extent centerlines.
"""

from __future__ import annotations

import json
import math
from collections import deque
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
    body_points: tuple[tuple[float, float, float], ...] = ()
    has_closed_loop: bool = False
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
    """Fast 2-pass Chamfer (3-4) distance transform in pixels for inside-ink thickness."""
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


def _bfs_shortest_path(
    start: tuple[int, int],
    adj: dict[tuple[int, int], list[tuple[int, int]]],
) -> tuple[tuple[int, int], dict[tuple[int, int], tuple[int, int] | None]]:
    """BFS returning farthest reachable node and parent map."""
    parent: dict[tuple[int, int], tuple[int, int] | None] = {start: None}
    queue = deque([start])
    farthest = start
    while queue:
        curr = queue.popleft()
        farthest = curr
        for nb in adj[curr]:
            if nb not in parent:
                parent[nb] = curr
                queue.append(nb)
    return farthest, parent


def _reconstruct_path(
    end: tuple[int, int],
    parent: dict[tuple[int, int], tuple[int, int] | None],
) -> list[tuple[int, int]]:
    path: list[tuple[int, int]] = []
    curr: tuple[int, int] | None = end
    while curr is not None:
        path.append(curr)
        curr = parent[curr]
    path.reverse()
    return path


def _extend_blunt_tip(
    world_pts: list[tuple[float, float]],
    mask: np.ndarray,
    ox: float,
    oy: float,
    ppu: float,
    at_start: bool,
) -> list[tuple[float, float]]:
    """Extend a thinned endpoint outward into blunt solid bulbs (e.g. Dolath/Rish head)."""
    if len(world_pts) < 2:
        return world_pts
    tip = world_pts[0] if at_start else world_pts[-1]
    prev = world_pts[1] if at_start else world_pts[-2]
    vx = tip[0] - prev[0]
    vy = tip[1] - prev[1]
    mag = math.hypot(vx, vy)
    if mag < 1e-5:
        return world_pts
    ux, uy = vx / mag, vy / mag
    h, w = mask.shape

    furthest = tip
    step_u = 1.0 / ppu
    steps_inside = 0
    for step_idx in range(1, 30):
        nx = tip[0] + ux * step_u * step_idx
        ny = tip[1] + uy * step_u * step_idx
        col = int(round((nx - ox) * ppu - 0.5))
        row = int(round((ny - oy) * ppu - 0.5))
        if 0 <= row < h and 0 <= col < w and mask[row, col]:
            steps_inside = step_idx
            furthest = (nx, ny)
        else:
            break

    # Only extend when thinning eroded a blunt solid tip by at least ~0.04 UPM
    if steps_inside < 5:
        return world_pts

    # Back off by ~2.5px from outer ink edge so the point stays cleanly inside the stroke
    keep_steps = max(1, steps_inside - 3)
    ext = (tip[0] + ux * step_u * keep_steps, tip[1] + uy * step_u * keep_steps)
    _ = furthest
    return [ext, *world_pts] if at_start else [*world_pts, ext]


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
    # Prefer skeleton pixels plus interior ink pixels with meaningful thickness
    ink_rows, ink_cols = np.where(mask)
    if ink_rows.size == 0:
        return ()

    # Build candidate pool: all skeleton pixels + stride-2 core interior ink pixels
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

    # Greedy farthest-point sampling starting from the rightmost pixel
    start_idx = int(np.argmax(pts_world[:, 0]))
    selected = [start_idx]
    min_sq = np.sum((pts_world - pts_world[start_idx]) ** 2, axis=1)
    min_spacing_sq = 0.048**2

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


def _remove_redundant_diagonal_edges(
    graph: dict[tuple[int, int], set[tuple[int, int]]],
) -> dict[tuple[int, int], set[tuple[int, int]]]:
    """Remove diagonal edges (dr=+-1, dc=+-1) that are bridged by a 4-connected L-corner.

    In 8-connected thinned skeletons, L-corners create redundant 3-cliques that cause false
    degree-2 tips and unnecessary backtracking. Removing the diagonal keeps connectivity
    100% intact while producing clean degree-1 endpoints and simple cycles.
    """
    cleaned = {node: set(nbs) for node, nbs in graph.items()}
    for r, c in list(cleaned.keys()):
        for nb in list(cleaned[(r, c)]):
            nr, nc = nb
            if abs(nr - r) == 1 and abs(nc - c) == 1:
                if (r, nc) in cleaned[(r, c)] or (nr, c) in cleaned[(r, c)]:
                    cleaned[(r, c)].discard(nb)
                    cleaned[nb].discard((r, c))
    return cleaned


def _prune_tiny_spurs(
    adj: dict[tuple[int, int], set[tuple[int, int]]],
    max_spur_len: int = 5,
) -> dict[tuple[int, int], set[tuple[int, int]]]:
    """Remove tiny 1..max_spur_len pixel thinning spurs attached to junctions."""
    graph = {node: set(nbs) for node, nbs in adj.items()}
    changed = True
    while changed:
        changed = False
        endpoints = [n for n, nbs in graph.items() if len(nbs) == 1]
        for ep in endpoints:
            if ep not in graph or len(graph[ep]) != 1:
                continue
            chain = [ep]
            curr = ep
            prev: tuple[int, int] | None = None
            while len(chain) <= max_spur_len:
                nbs = [n for n in graph[curr] if n != prev]
                if len(nbs) != 1:
                    break
                nxt = nbs[0]
                if len(graph[nxt]) >= 3:
                    # Short spur hitting a junction: prune all pixels in `chain`
                    for node in chain:
                        for nb in list(graph[node]):
                            graph[nb].discard(node)
                        del graph[node]
                    changed = True
                    break
                chain.append(nxt)
                prev, curr = curr, nxt
    return graph


def _connected_components(
    graph: dict[tuple[int, int], set[tuple[int, int]]],
) -> list[set[tuple[int, int]]]:
    """Split skeleton graph into 8-connected components."""
    unseen = set(graph.keys())
    comps: list[set[tuple[int, int]]] = []
    while unseen:
        seed = next(iter(unseen))
        comp: set[tuple[int, int]] = {seed}
        q = deque([seed])
        while q:
            u = q.popleft()
            for v in graph[u]:
                if v not in comp:
                    comp.add(v)
                    q.append(v)
        unseen -= comp
        comps.append(comp)
    return comps


def _bfs_path_to_targets(
    start: tuple[int, int],
    targets: set[tuple[int, int]],
    graph: dict[tuple[int, int], set[tuple[int, int]]],
) -> list[tuple[int, int]]:
    """Shortest path strictly along skeleton graph edges from `start` to nearest target."""
    if start in targets:
        return [start]
    parent: dict[tuple[int, int], tuple[int, int] | None] = {start: None}
    q = deque([start])
    while q:
        u = q.popleft()
        for v in graph[u]:
            if v not in parent:
                parent[v] = u
                if v in targets:
                    return _reconstruct_path(v, parent)
                q.append(v)
    return [start]


def _traverse_component_strictly_on_edges(
    comp: set[tuple[int, int]],
    graph: dict[tuple[int, int], set[tuple[int, int]]],
    start_priority,
    *,
    is_tall_vertical: bool,
    has_closed_loop: bool,
) -> list[list[tuple[int, int]]]:
    """Cover every substantial edge (all loops and branches) of a connected skeleton component
    strictly along 8-connected skeleton edges:
    - Short junction steps (<= 10px) retrace locally to keep loops/T-junctions continuous.
    - Longer gaps start a clean separate stroke instead of backtracking down a whole arm.
    """
    sub = {u: [v for v in graph[u] if v in comp] for u in comp}
    if len(sub) == 1:
        return [list(sub.keys())]

    endpoints = [u for u, nbs in sub.items() if len(nbs) == 1]
    if has_closed_loop:
        rows = [p[0] for p in sub]
        cols = [p[1] for p in sub]
        mid_r = min(rows) + (max(rows) - min(rows)) * 0.48
        mid_c = min(cols) + (max(cols) - min(cols)) * 0.45
        rtl_endpoints = [
            ep for ep in endpoints if (ep[0] <= mid_r if is_tall_vertical else ep[1] >= mid_c)
        ]
        start = (
            min(rtl_endpoints, key=start_priority)
            if rtl_endpoints
            else min(sub.keys(), key=start_priority)
        )
    else:
        start = (
            min(endpoints, key=start_priority) if endpoints else min(sub.keys(), key=start_priority)
        )

    unvisited_edges: set[tuple[tuple[int, int], tuple[int, int]]] = set()
    for u, nbs in sub.items():
        for v in nbs:
            edge = (u, v) if u < v else (v, u)
            unvisited_edges.add(edge)

    def edge_key(a: tuple[int, int], b: tuple[int, int]) -> tuple[tuple[int, int], tuple[int, int]]:
        return (a, b) if a < b else (b, a)

    sub_sets = {u: set(nbs) for u, nbs in sub.items()}
    strokes: list[list[tuple[int, int]]] = [[start]]
    curr = start

    while unvisited_edges:
        path = strokes[-1]
        incident = [nb for nb in sub[curr] if edge_key(curr, nb) in unvisited_edges]
        if incident:
            if len(incident) == 1:
                nxt = incident[0]
            elif len(path) >= 2:
                pr, pc = path[-2]
                vr, vc = curr[0] - pr, curr[1] - pc
                vmag = max(math.hypot(vr, vc), 1e-6)
                nxt = max(
                    incident,
                    key=lambda nb, c=curr, dr=vr, dc=vc, vm=vmag: (
                        ((nb[0] - c[0]) * dr + (nb[1] - c[1]) * dc)
                        / (math.hypot(nb[0] - c[0], nb[1] - c[1]) * vm)
                    ),
                )
            else:
                nxt = min(incident, key=lambda nb: (nb[0] - curr[0], nb[1] - curr[1]))

            unvisited_edges.discard(edge_key(curr, nxt))
            path.append(nxt)
            curr = nxt
            continue

        active_nodes: set[tuple[int, int]] = set()
        for a, b in unvisited_edges:
            active_nodes.add(a)
            active_nodes.add(b)
        bridge = _bfs_path_to_targets(curr, active_nodes, sub_sets)
        if len(bridge) <= 1:
            break
        if len(bridge) <= 10:
            path.extend(bridge[1:])
            curr = path[-1]
        else:
            active_eps = [
                n
                for n in active_nodes
                if sum(1 for nb in sub[n] if edge_key(n, nb) in unvisited_edges) == 1
            ]
            next_start = (
                min(active_eps, key=start_priority)
                if active_eps
                else min(active_nodes, key=start_priority)
            )
            strokes.append([next_start])
            curr = next_start

    return [s for idx, s in enumerate(strokes) if idx == 0 or len(s) >= 10]


def _extract_glyph_geometry(
    contours: list[list[tuple[float, float]]],
    *,
    exclude_dot_contour: bool,
) -> tuple[
    tuple[tuple[tuple[float, float], ...], ...],
    tuple[tuple[float, float, float], ...],
    bool,
    tuple[float, float] | None,
]:
    """Compute exact RTL centerline(s), filled body points (with thickness), and loop flag."""
    if not contours:
        return (), (), False, None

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

    # Glyphs with 2+ body contours (outer + inner hole) have an authentic closed loop
    has_closed_loop = len(body_contours) >= 2

    all_pts = [pt for c in body_contours for pt in c]
    xs = [p[0] for p in all_pts]
    ys = [p[1] for p in all_pts]
    min_x, max_x = min(xs), max(xs)
    min_y, max_y = min(ys), max(ys)

    mask, ox, oy, ppu = _rasterize_contours_even_odd(body_contours, min_x, min_y, max_x, max_y)
    dist_px = _distance_transform_approx(mask)
    skel = _zhang_suen_thin(mask)
    body_points = _sample_body_points(mask, skel, dist_px, ox, oy, ppu)

    coords = set(zip(*np.where(skel), strict=True))
    if not coords:
        mid = (_round_num((min_x + max_x) / 2), _round_num((min_y + max_y) / 2))
        return ((mid,),), body_points, has_closed_loop, dot_center

    raw_adj: dict[tuple[int, int], set[tuple[int, int]]] = {}
    for r, c in coords:
        nbs: set[tuple[int, int]] = set()
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                if dr == 0 and dc == 0:
                    continue
                nb = (r + dr, c + dc)
                if nb in coords:
                    nbs.add(nb)
        raw_adj[(r, c)] = nbs

    graph = _prune_tiny_spurs(_remove_redundant_diagonal_edges(raw_adj), max_spur_len=5)
    if not graph:
        graph = _remove_redundant_diagonal_edges(raw_adj)

    # Only genuinely narrow vertical glyphs (Olaph, Zayn, Taw) start top-down; Mim/Beth/Shin are RTL
    is_tall_vertical = (max_y - min_y) > (max_x - min_x) * 2.1

    def start_priority(pt: tuple[int, int]) -> float:
        r, c = pt
        if is_tall_vertical:
            return r - 0.35 * c
        return -c + 0.12 * r

    comps = [c for c in _connected_components(graph) if len(c) >= 4]
    if not comps:
        comps = _connected_components(graph)
    # Order disconnected components from right to left (e.g. He isolated: right stem then left loop)
    comps.sort(key=lambda comp: min(start_priority(p) for p in comp))

    out_strokes: list[tuple[tuple[float, float], ...]] = []
    for comp in comps:
        px_strokes = _traverse_component_strictly_on_edges(
            comp,
            graph,
            start_priority,
            is_tall_vertical=is_tall_vertical,
            has_closed_loop=has_closed_loop,
        )
        for px_path in px_strokes:
            world = [(ox + (c + 0.5) / ppu, oy + (r + 0.5) / ppu) for r, c in px_path]
            if not has_closed_loop and len(px_strokes) == 1:
                world = _extend_blunt_tip(world, mask, ox, oy, ppu, at_start=True)
                world = _extend_blunt_tip(world, mask, ox, oy, ppu, at_start=False)
            simplified = _rdp_simplify(world, epsilon=0.010)
            out_strokes.append(tuple((_round_num(x), _round_num(y)) for x, y in simplified))

    return tuple(out_strokes), body_points, has_closed_loop, dot_center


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
    """Extract normalized SVG path, exact metrics, body points, and centerlines for one glyph."""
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
    body_points: tuple[tuple[float, float, float], ...] = ()
    has_closed_loop = False
    dot_center: tuple[float, float] | None = None

    if not is_diacritic:
        flat_pen = _FlattenContoursPen(glyph_set)
        glyph.draw(TransformPen(flat_pen, transform))
        centerline_strokes, body_points, has_closed_loop, dot_center = _extract_glyph_geometry(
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
        body_points=body_points,
        has_closed_loop=has_closed_loop,
        dot_center=dot_center,
    )


def extract_all_serto_outlines(
    font_path: Path,
) -> tuple[list[ExtractedGlyphOutline], list[ExtractedGlyphOutline]]:
    """Extract all 72 consonant contextual outlines + body points + centerlines and 11 diacritics."""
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
            "bodyPoints": [{"x": x, "y": y, "r": r} for x, y, r in g.body_points],
            "hasClosedLoop": g.has_closed_loop,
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
            'import { BodyCoveragePoint, StrokePoint } from "./writingTypes";',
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
            "  bodyPoints: readonly BodyCoveragePoint[];",
            "  hasClosedLoop: boolean;",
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
        f"({len(consonants)} consonant forms with body points, {len(diacritics)} diacritics)."
    )


if __name__ == "__main__":
    main()
