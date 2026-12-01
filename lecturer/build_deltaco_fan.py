"""Parametric 3D-to-2D Warm Swiss 30 deg Isometric SVG generator for the Deltaco FT-532 fan kit.

Generates 4 reusable views in docs/assets/fan/, syncs the Slide 11 badge copy in
docs/assets/slides/stakeholder/deltaco-ft-532.svg, and builds the standalone
offline-capable lecturer asset catalog in lecturer/asset-catalog.html (never deployed
to GitHub Pages because Pages deploys strictly from ./docs).
"""

from __future__ import annotations

import base64
import math
from pathlib import Path
from typing import Iterable

REPO_ROOT = Path(__file__).resolve().parent.parent
FAN_DIR = REPO_ROOT / "docs" / "assets" / "fan"
SLIDE11_FAN = REPO_ROOT / "docs" / "assets" / "slides" / "stakeholder" / "deltaco-ft-532.svg"
CATALOG_HTML = REPO_ROOT / "lecturer" / "asset-catalog.html"

COS30 = math.sqrt(3.0) / 2.0
VIEW_W = 280.0
VIEW_H = 320.0

# Warm Swiss palette tokens matching .agents/skills/design-guidelines/SKILL.md
PALETTE = {
    "bg_hi": "#fffbee",
    "top": "#f7f2e2",
    "side_a": "#ebe4d0",
    "side_b": "#dfd6be",
    "shade": "#cfc4a8",
    "deep": "#bfb292",
    "ink": "#3d3d3d",
    "ink_mid": "#595959",
    "wire_front": "rgba(61,61,61,0.48)",
    "wire_front_badge": "rgba(61,61,61,0.58)",
    "wire_rear": "rgba(89,89,89,0.24)",
    "wire_rear_badge": "rgba(89,89,89,0.16)",
    "blade_fill": "#d7e5e2",
    "blade_fill_badge": "#cbe0dc",
    "blade_hi": "#eff5f3",
    "blade_stroke": "#435351",
    "accent_stop": "#c06038",
    "accent_max": "#2b6f6b",
}


def make_projector(phi_deg: float, head_pitch_deg: float = 7.5, pivot=(-18.0, 0.0, 114.0)):
    """Return 3D->2D isometric projection helpers for azimuth phi_deg."""
    phi = math.radians(phi_deg)
    c_phi, s_phi = math.cos(phi), math.sin(phi)
    pitch = math.radians(head_pitch_deg)
    c_p, s_p = math.cos(pitch), math.sin(pitch)
    px, py, pz = pivot

    def head_to_world(hx: float, hy: float, hz: float) -> tuple[float, float, float]:
        wx = px + hx * c_p - hz * s_p
        wy = py + hy
        wz = pz + hx * s_p + hz * c_p
        return wx, wy, wz

    def world_to_cam(x: float, y: float, z: float) -> tuple[float, float, float]:
        rx = x * c_phi - y * s_phi
        ry = x * s_phi + y * c_phi
        return rx, ry, z

    def project_raw(x: float, y: float, z: float) -> tuple[float, float]:
        rx, ry, rz = world_to_cam(x, y, z)
        sx = (ry - rx) * COS30
        sy = (ry + rx) * 0.5 - rz
        return sx, sy

    def depth(x: float, y: float, z: float) -> float:
        rx, ry, rz = world_to_cam(x, y, z)
        return rx + ry + 0.35 * rz

    return head_to_world, project_raw, depth


def poly_path(pts: list[tuple[float, float]], closed: bool = True) -> str:
    head = f"M{pts[0][0]:.2f},{pts[0][1]:.2f} " + " ".join(f"L{x:.2f},{y:.2f}" for x, y in pts[1:])
    return head + (" Z" if closed else "")


def smooth_closed_path(pts: list[tuple[float, float]]) -> str:
    """Catmull-Rom to cubic Bezier closed smooth path."""
    n = len(pts)
    if n < 3:
        return poly_path(pts)
    parts = [f"M{pts[0][0]:.2f},{pts[0][1]:.2f}"]
    for i in range(n):
        p0 = pts[(i - 1) % n]
        p1 = pts[i]
        p2 = pts[(i + 1) % n]
        p3 = pts[(i + 2) % n]
        c1x = p1[0] + (p2[0] - p0[0]) / 6.0
        c1y = p1[1] + (p2[1] - p0[1]) / 6.0
        c2x = p2[0] - (p3[0] - p1[0]) / 6.0
        c2y = p2[1] - (p3[1] - p1[1]) / 6.0
        parts.append(f"C{c1x:.2f},{c1y:.2f} {c2x:.2f},{c2y:.2f} {p2[0]:.2f},{p2[1]:.2f}")
    parts.append("Z")
    return " ".join(parts)


def surface_of_rev_outline(proj_fn, profile_zr: list[tuple[float, float]], cx: float, cy: float) -> list[tuple[float, float]]:
    """Trace smooth extreme silhouette points of a vertical surface of revolution centered at (cx, cy)."""
    left_pts: list[tuple[float, float]] = []
    right_pts: list[tuple[float, float]] = []
    angles = [2.0 * math.pi * i / 144.0 for i in range(144)]
    for z, r in profile_zr:
        ring = [proj_fn(cx + r * math.cos(a), cy + r * math.sin(a), z) for a in angles]
        left_pts.append(min(ring, key=lambda p: p[0]))
        right_pts.append(max(ring, key=lambda p: p[0]))

    z_bot, r_bot = profile_zr[0]
    bot_ring = [proj_fn(cx + r_bot * math.cos(a), cy + r_bot * math.sin(a), z_bot) for a in angles]
    i_bot_min = min(range(len(bot_ring)), key=lambda i: bot_ring[i][0])
    i_bot_max = max(range(len(bot_ring)), key=lambda i: bot_ring[i][0])

    arc_a, idx = [], i_bot_max
    while idx != i_bot_min:
        arc_a.append(bot_ring[idx])
        idx = (idx + 1) % len(bot_ring)
    arc_b, idx = [], i_bot_max
    while idx != i_bot_min:
        arc_b.append(bot_ring[idx])
        idx = (idx - 1) % len(bot_ring)
    front_arc = (
        arc_a
        if sum(p[1] for p in arc_a) / max(len(arc_a), 1)
        > sum(p[1] for p in arc_b) / max(len(arc_b), 1)
        else arc_b
    )

    z_top, r_top = profile_zr[-1]
    top_ring = [proj_fn(cx + r_top * math.cos(a), cy + r_top * math.sin(a), z_top) for a in angles]
    i_top_min = min(range(len(top_ring)), key=lambda i: top_ring[i][0])
    i_top_max = max(range(len(top_ring)), key=lambda i: top_ring[i][0])
    t_a, idx = [], i_top_min
    while idx != i_top_max:
        t_a.append(top_ring[idx])
        idx = (idx + 1) % len(top_ring)
    t_b, idx = [], i_top_min
    while idx != i_top_max:
        t_b.append(top_ring[idx])
        idx = (idx - 1) % len(top_ring)
    back_top_arc = (
        t_a
        if sum(p[1] for p in t_a) / max(len(t_a), 1)
        < sum(p[1] for p in t_b) / max(len(t_b), 1)
        else t_b
    )

    return left_pts + back_top_arc[::2] + list(reversed(right_pts)) + front_arc[::2]


def barrel_silhouette(
    proj_fn,
    h2w,
    profile_xr: list[tuple[float, float]],
) -> list[tuple[float, float]]:
    """Compute exact 2D silhouette of a closed-end or cylindrical barrel along head hx-axis."""
    angles = [2.0 * math.pi * i / 120.0 for i in range(120)]
    c_start = proj_fn(*h2w(profile_xr[0][0], 0.0, 0.0))
    c_end = proj_fn(*h2w(profile_xr[-1][0], 0.0, 0.0))
    dx, dy = c_end[0] - c_start[0], c_end[1] - c_start[1]
    length = math.hypot(dx, dy) or 1.0
    nx, ny = -dy / length, dx / length

    side_plus: list[tuple[float, float]] = []
    side_minus: list[tuple[float, float]] = []
    for hx, r in profile_xr:
        if r <= 0.15:
            p = proj_fn(*h2w(hx, 0.0, 0.0))
            side_plus.append(p)
            side_minus.append(p)
            continue
        ring = [proj_fn(*h2w(hx, r * math.cos(a), r * math.sin(a))) for a in angles]
        p_hi = max(ring, key=lambda p: (p[0] - c_start[0]) * nx + (p[1] - c_start[1]) * ny)
        p_lo = min(ring, key=lambda p: (p[0] - c_start[0]) * nx + (p[1] - c_start[1]) * ny)
        side_plus.append(p_hi)
        side_minus.append(p_lo)

    # Round off open leading edge using visible extreme arc if profile[0] has non-zero radius
    lead_arc: list[tuple[float, float]] = []
    hx0, r0 = profile_xr[0]
    if r0 > 0.2:
        lead_ring = [proj_fn(*h2w(hx0, r0 * math.cos(a), r0 * math.sin(a))) for a in angles]
        i_hi = max(range(len(lead_ring)), key=lambda i: (lead_ring[i][0] - c_start[0]) * nx + (lead_ring[i][1] - c_start[1]) * ny)
        i_lo = min(range(len(lead_ring)), key=lambda i: (lead_ring[i][0] - c_start[0]) * nx + (lead_ring[i][1] - c_start[1]) * ny)
        arc1, idx = [], i_lo
        while idx != i_hi:
            arc1.append(lead_ring[idx])
            idx = (idx + 1) % len(lead_ring)
        arc2, idx = [], i_lo
        while idx != i_hi:
            arc2.append(lead_ring[idx])
            idx = (idx - 1) % len(lead_ring)
        # Choose arc pointing opposite to barrel axis (outward edge)
        ux, uy = dx / length, dy / length
        s1 = sum((p[0] - c_start[0]) * ux + (p[1] - c_start[1]) * uy for p in arc1) / max(len(arc1), 1)
        s2 = sum((p[0] - c_start[0]) * ux + (p[1] - c_start[1]) * uy for p in arc2) / max(len(arc2), 1)
        lead_arc = arc1 if s1 < s2 else arc2

    # Round off open trailing edge if last radius > 0.2
    trail_arc: list[tuple[float, float]] = []
    hx1, r1 = profile_xr[-1]
    if r1 > 0.2:
        trail_ring = [proj_fn(*h2w(hx1, r1 * math.cos(a), r1 * math.sin(a))) for a in angles]
        i_hi = max(range(len(trail_ring)), key=lambda i: (trail_ring[i][0] - c_end[0]) * nx + (trail_ring[i][1] - c_end[1]) * ny)
        i_lo = min(range(len(trail_ring)), key=lambda i: (trail_ring[i][0] - c_end[0]) * nx + (trail_ring[i][1] - c_end[1]) * ny)
        arc1, idx = [], i_hi
        while idx != i_lo:
            arc1.append(trail_ring[idx])
            idx = (idx + 1) % len(trail_ring)
        arc2, idx = [], i_hi
        while idx != i_lo:
            arc2.append(trail_ring[idx])
            idx = (idx - 1) % len(trail_ring)
        ux, uy = dx / length, dy / length
        s1 = sum((p[0] - c_end[0]) * ux + (p[1] - c_end[1]) * uy for p in arc1) / max(len(arc1), 1)
        s2 = sum((p[0] - c_end[0]) * ux + (p[1] - c_end[1]) * uy for p in arc2) / max(len(arc2), 1)
        trail_arc = arc1 if s1 > s2 else arc2

    outline = side_plus + trail_arc[::2] + list(reversed(side_minus)) + lead_arc[::2]
    clean: list[tuple[float, float]] = []
    for p in outline:
        if not clean or math.hypot(p[0] - clean[-1][0], p[1] - clean[-1][1]) > 0.45:
            clean.append(p)
    return clean


def build_fan_svg(
    *,
    view_id: str,
    aria_label: str,
    phi_deg: float,
    badge: bool = False,
) -> str:
    """Render one complete self-contained SVG string for a given view."""
    prefix = f"dft-{view_id}"
    x_neck = -9.5
    base_cx, base_cy = -2.0, 0.0
    h2w, proj_raw, depth = make_projector(phi_deg=phi_deg, head_pitch_deg=7.5, pivot=(x_neck, 0.0, 114.0))

    # Measure model bounds for clean consistent framing inside 280 x 320
    sample_pts: list[tuple[float, float]] = []
    for a in range(32):
        ang = 2.0 * math.pi * a / 32.0
        sample_pts.append(proj_raw(base_cx + 53.0 * math.cos(ang), 53.0 * math.sin(ang), 0.0))
        sample_pts.append(proj_raw(*h2w(24.0, 74.0 * math.cos(ang), 74.0 * math.sin(ang))))
        sample_pts.append(proj_raw(*h2w(8.0, 74.0 * math.cos(ang), 74.0 * math.sin(ang))))
    sample_pts.append(proj_raw(*h2w(-58.0, 0.0, 0.0)))
    sample_pts.append(proj_raw(*h2w(-34.0, 0.0, 42.0)))

    min_x, max_x = min(p[0] for p in sample_pts), max(p[0] for p in sample_pts)
    min_y, max_y = min(p[1] for p in sample_pts), max(p[1] for p in sample_pts)

    usable_w = VIEW_W - 26.0
    usable_h = VIEW_H - 26.0
    scale = min(usable_w / (max_x - min_x), usable_h / (max_y - min_y))
    cx_raw = 0.5 * (min_x + max_x)
    cy_raw = 0.5 * (min_y + max_y)

    def P(x: float, y: float, z: float) -> tuple[float, float]:
        rx, ry = proj_raw(x, y, z)
        return (
            VIEW_W * 0.5 + (rx - cx_raw) * scale,
            VIEW_H * 0.5 + (ry - cy_raw) * scale + 4.0,
        )

    def PH(hx: float, hy: float, hz: float) -> tuple[float, float]:
        return P(*h2w(hx, hy, hz))

    sw_main = 2.45 if badge else 1.35
    sw_sub = 1.75 if badge else 0.95
    sw_wire = 1.15 if badge else 0.62
    sw_wire_rear = 0.72 if badge else 0.45
    wire_front_col = PALETTE["wire_front_badge"] if badge else PALETTE["wire_front"]
    wire_rear_col = PALETTE["wire_rear_badge"] if badge else PALETTE["wire_rear"]
    blade_col = PALETTE["blade_fill_badge"] if badge else PALETTE["blade_fill"]

    is_rear = abs(((phi_deg + 180.0) % 360.0) - 180.0) > 75.0
    phi_r = math.radians(phi_deg)
    front_faces_cam = (math.cos(phi_r) + math.sin(phi_r)) > 0

    # --- Layer 1: Ground Contact Shadow ---
    shadow_pts = [
        P(base_cx + 57.0 * math.cos(2.0 * math.pi * i / 48), 57.0 * math.sin(2.0 * math.pi * i / 48), 0.0)
        for i in range(48)
    ]
    g_shadow = f"""  <g id="fan-shadow" pointer-events="none">
    <path d="{poly_path(shadow_pts)}" fill="rgba(61,61,61,0.09)" />
  </g>"""

    # --- Layer 2: Circular Two-Tier Domed Pedestal Base (x=-2, y=0) ---
    base_profile = [
        (0.0, 52.0),
        (5.5, 52.0),
        (7.5, 50.0),
        (11.0, 46.5),
        (15.0, 41.0),
        (19.0, 34.5),
        (21.5, 29.0),
        (23.0, 25.5),
    ]
    base_outer = surface_of_rev_outline(P, base_profile, base_cx, base_cy)
    base_top_ring = [
        P(base_cx + 25.5 * math.cos(2 * math.pi * i / 48), base_cy + 25.5 * math.sin(2 * math.pi * i / 48), 22.8)
        for i in range(48)
    ]

    angles_56 = [2.0 * math.pi * i / 56.0 for i in range(56)]
    lip_items = [
        (
            P(base_cx + 50.0 * math.cos(a), base_cy + 50.0 * math.sin(a), 6.5),
            depth(base_cx + 50.0 * math.cos(a), base_cy + 50.0 * math.sin(a), 6.5),
        )
        for a in angles_56
    ]
    lip_sorted = [it for it in lip_items if it[1] > depth(base_cx, base_cy, 6.5) - 6.0]
    lip_seam_svg = ""
    if len(lip_sorted) >= 6:
        bc_2d = P(base_cx, base_cy, 6.5)
        lip_sorted.sort(key=lambda t: math.atan2(t[0][1] - bc_2d[1], t[0][0] - bc_2d[0]), reverse=True)
        lip_seam_svg = f'    <path d="{poly_path([t[0] for t in lip_sorted], closed=False)}" fill="none" stroke="rgba(61,61,61,0.28)" stroke-width="{max(0.7, sw_wire * 0.85):.2f}" />'

    neck_seam_ring = [
        P(x_neck + 15.2 * math.cos(2 * math.pi * i / 36), 15.2 * math.sin(2 * math.pi * i / 36), 22.0)
        for i in range(36)
    ]
    g_base = f"""  <g id="fan-base">
    <path d="{poly_path(base_outer)}" fill="url(#{prefix}-baseGrad)" stroke="{PALETTE['ink']}" stroke-width="{sw_main:.2f}" stroke-linejoin="round" />
{lip_seam_svg}
    <path d="{poly_path(base_top_ring)}" fill="{PALETTE['bg_hi']}" fill-opacity="0.48" stroke="rgba(89,89,89,0.22)" stroke-width="0.7" />
    <path d="{poly_path(neck_seam_ring)}" fill="{PALETTE['side_b']}" fill-opacity="0.35" stroke="rgba(61,61,61,0.34)" stroke-width="0.75" />
  </g>"""

    # --- Layer 3: Recessed 4-Button Island (0=Red -> 1..3=Increasing Teal) ---
    btn_svg_parts = []
    bezel_pts_inner = []
    arc_steps = 16
    for k in range(arc_steps + 1):
        th = math.radians(-26.0 + 52.0 * k / arc_steps)
        bezel_pts_inner.append(P(base_cx + 43.0 * math.cos(th), 43.0 * math.sin(th), 10.0))
    for k in range(arc_steps, -1, -1):
        th = math.radians(-26.0 + 52.0 * k / arc_steps)
        bezel_pts_inner.append(P(base_cx + 28.5 * math.cos(th), 28.5 * math.sin(th), 17.5))
    btn_svg_parts.append(
        f'    <path d="{poly_path(bezel_pts_inner)}" fill="{PALETTE["side_b"]}" stroke="{PALETTE["ink_mid"]}" stroke-width="{max(0.75, sw_wire * 0.9):.2f}" stroke-linejoin="round" />'
    )

    button_specs = [
        (-17.5, PALETTE["accent_stop"]),   # 0 (Red / Terracotta)
        (-5.8, "#a9cec9"),                # 1 (Light Sage-Teal)
        (5.8, "#5e9d97"),                 # 2 (Medium Teal)
        (17.5, PALETTE["accent_max"]),    # 3 (Deep Teal)
    ]
    # Sort back-to-front by world depth of button center
    button_specs_sorted = sorted(
        button_specs,
        key=lambda sp: depth(base_cx + 35.8 * math.cos(math.radians(sp[0])), 35.8 * math.sin(math.radians(sp[0])), 13.6),
    )
    for deg_ang, fill_top in button_specs_sorted:
        th = math.radians(deg_ang)
        bx = base_cx + 35.8 * math.cos(th)
        by = 35.8 * math.sin(th)
        bz = 13.6
        ux, uy = math.cos(th), math.sin(th)
        tx, ty = -uy, ux
        w_rad, w_tan = 4.4, 3.6
        top_corners = [
            P(bx - w_rad * ux - w_tan * tx, by - w_rad * uy - w_tan * ty, bz + 2.8),
            P(bx + w_rad * ux - w_tan * tx, by + w_rad * uy - w_tan * ty, bz + 0.8),
            P(bx + w_rad * ux + w_tan * tx, by + w_rad * uy + w_tan * ty, bz + 0.8),
            P(bx - w_rad * ux + w_tan * tx, by - w_rad * uy + w_tan * ty, bz + 2.8),
        ]
        bot_corners = [
            P(bx - w_rad * ux - w_tan * tx, by - w_rad * uy - w_tan * ty, bz - 0.5),
            P(bx + w_rad * ux - w_tan * tx, by + w_rad * uy - w_tan * ty, bz - 1.8),
            P(bx + w_rad * ux + w_tan * tx, by + w_rad * uy + w_tan * ty, bz - 1.8),
            P(bx - w_rad * ux + w_tan * tx, by - w_rad * uy + w_tan * ty, bz - 0.5),
        ]
        skirt_pts = [bot_corners[1], bot_corners[2], top_corners[2], top_corners[1]]
        side_pts = [bot_corners[0], bot_corners[1], top_corners[1], top_corners[0]]
        btn_svg_parts.append(
            f'    <path d="{poly_path(skirt_pts)}" fill="{PALETTE["shade"]}" stroke="{PALETTE["ink"]}" stroke-width="{max(0.65, sw_wire * 0.85):.2f}" stroke-linejoin="round" />'
        )
        btn_svg_parts.append(
            f'    <path d="{poly_path(side_pts)}" fill="{PALETTE["side_b"]}" stroke="{PALETTE["ink"]}" stroke-width="{max(0.65, sw_wire * 0.85):.2f}" stroke-linejoin="round" />'
        )
        btn_svg_parts.append(
            f'    <path d="{poly_path(top_corners)}" fill="{fill_top}" stroke="{PALETTE["ink"]}" stroke-width="{max(0.7, sw_wire * 0.95):.2f}" stroke-linejoin="round" />'
        )

    g_buttons = f"""  <g id="fan-buttons">
{chr(10).join(btn_svg_parts)}
  </g>"""

    # --- Layer 4: Upright Column Stand & Rounded Pivot Yoke ---
    neck_profile = [
        (22.0, 15.2),
        (24.0, 13.6),
        (28.0, 12.6),
        (62.0, 11.4),
        (92.0, 10.2),
        (104.0, 9.2),
    ]
    neck_outer = surface_of_rev_outline(P, neck_profile, x_neck, 0.0)
    saddle_ring = [
        P(x_neck + 9.2 * math.cos(2 * math.pi * i / 28), 9.2 * math.sin(2 * math.pi * i / 28), 104.0)
        for i in range(28)
    ]
    knob_sign = 1.0 if depth(x_neck, 14.0, 114.0) > depth(x_neck, -14.0, 114.0) else -1.0
    thumb_outer = [
        P(x_neck + 4.8 * math.cos(2 * math.pi * i / 20), knob_sign * 13.8, 107.0 + 4.8 * math.sin(2 * math.pi * i / 20))
        for i in range(20)
    ]
    thumb_stem = [
        P(x_neck, 0.0, 107.0 - 2.6),
        P(x_neck, knob_sign * 13.8, 107.0 - 2.6),
        P(x_neck, knob_sign * 13.8, 107.0 + 2.6),
        P(x_neck, 0.0, 107.0 + 2.6),
    ]
    cord_svg = ""
    if is_rear:
        c0 = P(-23.5, 0.0, 20.5)
        c1 = P(-36.0, 4.0, 12.0)
        c2 = P(-47.0, 13.0, 4.5)
        cord_svg = f'    <path d="M{c0[0]:.2f},{c0[1]:.2f} Q{c1[0]:.2f},{c1[1]:.2f} {c2[0]:.2f},{c2[1]:.2f}" fill="none" stroke="{PALETTE["ink_mid"]}" stroke-width="{sw_sub * 1.4:.2f}" stroke-linecap="round" />'

    g_neck = f"""  <g id="fan-neck">
{cord_svg}
    <path d="{poly_path(neck_outer)}" fill="url(#{prefix}-neckGrad)" stroke="{PALETTE['ink']}" stroke-width="{sw_main:.2f}" stroke-linejoin="round" />
    <path d="{poly_path(saddle_ring)}" fill="{PALETTE['side_b']}" fill-opacity="0.4" stroke="rgba(61,61,61,0.28)" stroke-width="0.65" />
    <path d="{poly_path(thumb_stem)}" fill="{PALETTE['side_b']}" stroke="{PALETTE['ink']}" stroke-width="{sw_wire:.2f}" />
    <path d="{poly_path(thumb_outer)}" fill="{PALETTE['top']}" stroke="{PALETTE['ink']}" stroke-width="{sw_sub:.2f}" />
  </g>"""

    # --- Layer 5: Motor Nacelle, Rear Cage Mount Collar, Cooling Louvres & Oscillation Pin ---
    # Closed nose-to-tail smooth bullet capsule from hx=4 to hx=-58
    motor_profile = [
        (3.0, 18.0),
        (1.0, 21.5),
        (-16.0, 22.8),
        (-38.0, 22.0),
        (-48.5, 18.8),
        (-54.5, 13.0),
        (-57.5, 4.0),
        (-58.2, 0.1),
    ]
    motor_outline = barrel_silhouette(P, h2w, motor_profile)
    # Oscillation pull-pin on top of motor (hx=-34)
    pin_shaft_l = PH(-36.0, 0.0, 21.8)
    pin_shaft_r = PH(-32.0, 0.0, 21.8)
    pin_top_l = PH(-35.8, 0.0, 37.5)
    pin_top_r = PH(-32.2, 0.0, 37.5)
    pin_base_ring = [
        PH(-34.0 + 4.8 * math.cos(2 * math.pi * i / 24), 4.8 * math.sin(2 * math.pi * i / 24), 22.2)
        for i in range(24)
    ]
    pin_cap_bot = [
        PH(-34.0 + 5.8 * math.cos(2 * math.pi * i / 24), 5.8 * math.sin(2 * math.pi * i / 24), 36.2)
        for i in range(24)
    ]
    pin_cap_top = [
        PH(-34.0 + 5.8 * math.cos(2 * math.pi * i / 24), 5.8 * math.sin(2 * math.pi * i / 24), 39.2)
        for i in range(24)
    ]

    # Authentic lateral & rear cooling slots along camera-facing flank (hz near 0, hy facing viewer)
    vent_lines = []
    center_d = depth(*h2w(-42.0, 0.0, 0.0))
    n_vents = 5 if is_rear else 3
    if badge:
        n_vents = 2
    for vi in range(16):
        va = math.radians(-165.0 + vi * 22.0)
        w_mid = h2w(-42.0, 21.0 * math.cos(va), 21.0 * math.sin(va))
        if depth(*w_mid) <= center_d + 4.5:
            continue
        # Keep vents neatly across upper-mid flank without cluttering top pin
        if math.sin(va) > 0.72:
            continue
        p_a = PH(-34.0, 22.2 * math.cos(va), 22.2 * math.sin(va))
        p_b = PH(-49.5, 18.2 * math.cos(va), 18.2 * math.sin(va))
        vent_lines.append(
            f'    <line x1="{p_a[0]:.2f}" y1="{p_a[1]:.2f}" x2="{p_b[0]:.2f}" y2="{p_b[1]:.2f}" stroke="rgba(61,61,61,0.48)" stroke-width="{max(0.85, sw_wire * 1.05):.2f}" stroke-linecap="round" />'
        )
        if len(vent_lines) >= n_vents:
            break

    # Subtle step ring where motor meets rear cage dish (visible neatly in rear view)
    collar_ring_motor = [
        PH(-2.0, 22.2 * math.cos(2 * math.pi * i / 32), 22.2 * math.sin(2 * math.pi * i / 32))
        for i in range(32)
    ]

    g_motor = f"""  <g id="fan-motor">
    <path d="{poly_path(motor_outline)}" fill="url(#{prefix}-motorGrad)" stroke="{PALETTE['ink']}" stroke-width="{sw_main:.2f}" stroke-linejoin="round" />
    <path d="{poly_path(collar_ring_motor)}" fill="none" stroke="rgba(61,61,61,0.28)" stroke-width="{sw_wire:.2f}" />
{chr(10).join(vent_lines)}
    <path d="{poly_path(pin_base_ring)}" fill="{PALETTE['top']}" stroke="{PALETTE['ink']}" stroke-width="{sw_wire:.2f}" />
    <path d="M{pin_shaft_l[0]:.2f},{pin_shaft_l[1]:.2f} L{pin_top_l[0]:.2f},{pin_top_l[1]:.2f} L{pin_top_r[0]:.2f},{pin_top_r[1]:.2f} L{pin_shaft_r[0]:.2f},{pin_shaft_r[1]:.2f} Z" fill="{PALETTE['side_a']}" stroke="{PALETTE['ink']}" stroke-width="{sw_wire:.2f}" />
    <path d="{poly_path(pin_cap_bot)}" fill="{PALETTE['side_b']}" stroke="{PALETTE['ink']}" stroke-width="{sw_wire:.2f}" />
    <path d="{poly_path(pin_cap_top)}" fill="{PALETTE['bg_hi']}" stroke="{PALETTE['ink']}" stroke-width="{sw_sub * 0.85:.2f}" />
  </g>"""

    # --- Layer 6: Rear Wire Guard Cage ---
    R_CAGE = 74.0

    def rear_cage_hx(r: float) -> float:
        return -2.0 + 10.0 * (r / R_CAGE) ** 1.4

    rear_outer_ring = [
        PH(8.0, R_CAGE * math.cos(2 * math.pi * i / 64), R_CAGE * math.sin(2 * math.pi * i / 64))
        for i in range(64)
    ]
    rear_spokes_n = 6 if badge else 18
    rear_wires = []
    for i in range(rear_spokes_n):
        th = 2.0 * math.pi * i / rear_spokes_n
        p0 = PH(rear_cage_hx(20.0), 20.0 * math.cos(th), 20.0 * math.sin(th))
        p1 = PH(rear_cage_hx(48.0), 48.0 * math.cos(th), 48.0 * math.sin(th))
        p2 = PH(8.0, R_CAGE * math.cos(th), R_CAGE * math.sin(th))
        rear_wires.append(
            f'    <path d="M{p0[0]:.2f},{p0[1]:.2f} Q{p1[0]:.2f},{p1[1]:.2f} {p2[0]:.2f},{p2[1]:.2f}" fill="none" stroke="{wire_rear_col}" stroke-width="{sw_wire_rear:.2f}" />'
        )
    for rr in ([48.0] if badge else [34.0, 50.0, 64.0]):
        ring_pts = [
            PH(rear_cage_hx(rr), rr * math.cos(2 * math.pi * i / 48), rr * math.sin(2 * math.pi * i / 48))
            for i in range(48)
        ]
        rear_wires.append(
            f'    <path d="{poly_path(ring_pts)}" fill="none" stroke="{wire_rear_col}" stroke-width="{sw_wire_rear:.2f}" />'
        )

    g_cage_rear = f"""  <g id="fan-cage-rear">
    <path d="{poly_path(rear_outer_ring)}" fill="{PALETTE['top']}" fill-opacity="{0.78 if is_rear else 0.58}" stroke="{PALETTE['ink']}" stroke-width="{sw_main:.2f}" />
{chr(10).join(rear_wires)}
  </g>"""

    # --- Layer 7: Shroud Depth Rim Band ---
    rim_outline = barrel_silhouette(P, h2w, [(8.0, R_CAGE), (22.0, R_CAGE)])
    front_outer_ring = [
        PH(22.0, R_CAGE * math.cos(2 * math.pi * i / 64), R_CAGE * math.sin(2 * math.pi * i / 64))
        for i in range(64)
    ]
    g_rim = f"""  <g id="fan-rim-band">
    <path d="{poly_path(rim_outline)}" fill="{PALETTE['side_b']}" fill-opacity="0.72" stroke="{PALETTE['ink']}" stroke-width="{sw_main:.2f}" stroke-linejoin="round" />
  </g>"""

    # --- Layer 8: 3 Deltaco Rounded Asymmetric Paddle Blades ---
    blade_profile_local = [
        (16.0, -14.0, 2.0),
        (29.0, -28.0, 2.8),
        (46.0, -34.0, 3.0),
        (60.0, -26.0, 2.2),
        (66.5, -10.0, 0.8),
        (67.0, 8.0, -0.8),
        (60.0, 24.0, -2.0),
        (44.0, 29.0, -2.5),
        (27.0, 22.0, -2.0),
        (16.0, 12.0, -1.2),
    ]
    blade_svgs = []
    for base_deg in (32.0, 152.0, 272.0):
        pts_3d_screen = [
            PH(15.0 + dhx, r * math.cos(math.radians(base_deg + d_deg)), r * math.sin(math.radians(base_deg + d_deg)))
            for r, d_deg, dhx in blade_profile_local
        ]
        blade_svgs.append(
            f'    <path d="{smooth_closed_path(pts_3d_screen)}" fill="{blade_col}" fill-opacity="{0.96 if badge else 0.90}" stroke="{PALETTE["blade_stroke"]}" stroke-width="{sw_sub:.2f}" stroke-linejoin="round" />'
        )
        if not badge:
            vein_a = PH(16.2, 23.0 * math.cos(math.radians(base_deg - 10)), 23.0 * math.sin(math.radians(base_deg - 10)))
            vein_b = PH(15.2, 57.0 * math.cos(math.radians(base_deg - 14)), 57.0 * math.sin(math.radians(base_deg - 14)))
            blade_svgs.append(
                f'    <line x1="{vein_a[0]:.2f}" y1="{vein_a[1]:.2f}" x2="{vein_b[0]:.2f}" y2="{vein_b[1]:.2f}" stroke="{PALETTE["blade_hi"]}" stroke-width="1.25" stroke-linecap="round" />'
            )

    rotor_cone = [
        PH(15.0, 17.5 * math.cos(2 * math.pi * i / 32), 17.5 * math.sin(2 * math.pi * i / 32))
        for i in range(32)
    ]
    blade_svgs.append(
        f'    <path d="{poly_path(rotor_cone)}" fill="{PALETTE["top"]}" stroke="{PALETTE["ink"]}" stroke-width="{sw_wire:.2f}" />'
    )
    g_blades = f"""  <g id="fan-blades">
{chr(10).join(blade_svgs)}
  </g>"""

    # --- Layer 9: Front Wire Grille + 4 Rim Clips + Domed Center Medallion Cap ---
    def front_cage_hx(r: float) -> float:
        return 22.0 + 6.5 * (1.0 - (r / R_CAGE) ** 1.7)

    front_spokes_n = 8 if badge else 24
    front_wires = [
        f'    <path d="{poly_path(front_outer_ring)}" fill="{PALETTE["bg_hi"]}" fill-opacity="{0.24 if is_rear else (0.18 if badge else 0.30)}" stroke="{PALETTE["ink"]}" stroke-width="{sw_main * 1.06:.2f}" />'
    ]
    for i in range(front_spokes_n):
        th = 2.0 * math.pi * i / front_spokes_n
        p0 = PH(front_cage_hx(19.0), 19.0 * math.cos(th), 19.0 * math.sin(th))
        p1 = PH(front_cage_hx(48.0), 48.0 * math.cos(th), 48.0 * math.sin(th))
        p2 = PH(22.0, R_CAGE * math.cos(th), R_CAGE * math.sin(th))
        front_wires.append(
            f'    <path d="M{p0[0]:.2f},{p0[1]:.2f} Q{p1[0]:.2f},{p1[1]:.2f} {p2[0]:.2f},{p2[1]:.2f}" fill="none" stroke="{wire_front_col}" stroke-width="{sw_wire:.2f}" />'
        )
    for rr in ([48.0] if badge else [35.0, 50.0, 64.0]):
        ring_pts = [
            PH(front_cage_hx(rr), rr * math.cos(2 * math.pi * i / 56), rr * math.sin(2 * math.pi * i / 56))
            for i in range(56)
        ]
        front_wires.append(
            f'    <path d="{poly_path(ring_pts)}" fill="none" stroke="{wire_front_col}" stroke-width="{sw_wire:.2f}" />'
        )

    for clip_deg in (0.0, 90.0, 180.0, 270.0):
        th = math.radians(clip_deg)
        th_a, th_b = th - math.radians(3.5), th + math.radians(3.5)
        r_out = R_CAGE + 2.5
        clip_pts = [
            PH(19.5, r_out * math.cos(th_a), r_out * math.sin(th_a)),
            PH(23.5, r_out * math.cos(th_a), r_out * math.sin(th_a)),
            PH(23.5, r_out * math.cos(th_b), r_out * math.sin(th_b)),
            PH(19.5, r_out * math.cos(th_b), r_out * math.sin(th_b)),
        ]
        front_wires.append(
            f'    <path d="{poly_path(clip_pts)}" fill="{PALETTE["side_a"]}" stroke="{PALETTE["ink"]}" stroke-width="{max(0.7, sw_wire * 0.9):.2f}" stroke-linejoin="round" />'
        )

    cap_outer = [
        PH(28.5, 19.5 * math.cos(2 * math.pi * i / 36), 19.5 * math.sin(2 * math.pi * i / 36))
        for i in range(36)
    ]
    cap_inner = [
        PH(29.2, 11.5 * math.cos(2 * math.pi * i / 28), 11.5 * math.sin(2 * math.pi * i / 28))
        for i in range(28)
    ]
    front_wires.append(
        f'    <path d="{poly_path(cap_outer)}" fill="url(#{prefix}-capGrad)" stroke="{PALETTE["ink"]}" stroke-width="{sw_sub:.2f}" />'
    )
    if not badge:
        front_wires.append(
            f'    <path d="{poly_path(cap_inner)}" fill="none" stroke="rgba(61,61,61,0.28)" stroke-width="{max(0.55, sw_wire * 0.8):.2f}" />'
        )

    g_cage_front = f"""  <g id="fan-cage-front">
{chr(10).join(front_wires)}
  </g>"""

    # --- Painter's Order ---
    if front_faces_cam:
        layers = [g_shadow, g_base, g_buttons, g_neck, g_motor, g_cage_rear, g_rim, g_blades, g_cage_front]
    else:
        layers = [g_shadow, g_base, g_cage_front, g_blades, g_rim, g_cage_rear, g_neck, g_motor]

    defs = f"""  <defs>
    <linearGradient id="{prefix}-baseGrad" x1="15%" y1="10%" x2="85%" y2="90%">
      <stop offset="0%" stop-color="{PALETTE['bg_hi']}" />
      <stop offset="52%" stop-color="{PALETTE['top']}" />
      <stop offset="100%" stop-color="{PALETTE['side_b']}" />
    </linearGradient>
    <linearGradient id="{prefix}-neckGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="{PALETTE['top']}" />
      <stop offset="55%" stop-color="{PALETTE['side_a']}" />
      <stop offset="100%" stop-color="{PALETTE['shade']}" />
    </linearGradient>
    <linearGradient id="{prefix}-motorGrad" x1="15%" y1="0%" x2="75%" y2="100%">
      <stop offset="0%" stop-color="{PALETTE['bg_hi']}" />
      <stop offset="48%" stop-color="{PALETTE['side_a']}" />
      <stop offset="100%" stop-color="{PALETTE['shade']}" />
    </linearGradient>
    <linearGradient id="{prefix}-capGrad" x1="15%" y1="15%" x2="85%" y2="85%">
      <stop offset="0%" stop-color="{PALETTE['bg_hi']}" />
      <stop offset="65%" stop-color="{PALETTE['top']}" />
      <stop offset="100%" stop-color="{PALETTE['side_a']}" />
    </linearGradient>
  </defs>"""

    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {int(VIEW_W)} {int(VIEW_H)}" role="img" aria-label="{aria_label}">\n'
        + defs
        + "\n"
        + "\n".join(layers)
        + "\n</svg>\n"
    )


def _svg_data_uri(svg_text: str) -> str:
    encoded = base64.b64encode(svg_text.encode("utf-8")).decode("ascii")
    return f"data:image/svg+xml;base64,{encoded}"


def build_asset_catalog_html(svg_by_key: dict[str, str]) -> str:
    """Build a 100% standalone, offline-ready lecturer catalog HTML inside lecturer/."""
    uri_fl = _svg_data_uri(svg_by_key["fl"])
    uri_fr = _svg_data_uri(svg_by_key["fr"])
    uri_rr = _svg_data_uri(svg_by_key["rr"])
    uri_bg = _svg_data_uri(svg_by_key["bg"])
    # Inline SVG in Section 3 uses unique gradient prefix so no ID collisions occur
    inline_fl = svg_by_key["fl"].replace("dft-fl-", "dft-cat-inline-")

    cards = [
        (
            "FAN-FL",
            "Front-Left (Hero)",
            "deltaco-ft-532-front-left.svg",
            "docs/assets/fan/deltaco-ft-532-front-left.svg",
            "--c-vib",
            uri_fl,
            "Standard-Bühnenansicht (<code>φ = 0°</code>): 24 Drahtstreben, 3 Ringe, 3er-Flügel und 4 Stufen-Tasten (0 Rot → 1–3 Teal).",
        ),
        (
            "FAN-FR",
            "Front-Right (Flow)",
            "deltaco-ft-532-front-right.svg",
            "docs/assets/fan/deltaco-ft-532-front-right.svg",
            "--c-press",
            uri_fr,
            "Orthogonale Gegenansicht (<code>φ = +90°</code>) für links-nach-rechts Datenfluss- oder Systemdiagramme.",
        ),
        (
            "FAN-RR",
            "Rear-Right (Motor &amp; Sensorik)",
            "deltaco-ft-532-rear-right.svg",
            "docs/assets/fan/deltaco-ft-532-rear-right.svg",
            "--c-temp",
            uri_rr,
            "Rückansicht (<code>φ = -90°</code>): Motorkapsel mit Kühlschlitzen, Oszillationspin, Kipp-Gelenk &amp; Kabelauslass.",
        ),
        (
            "FAN-BADGE",
            "Compact Badge (Icon)",
            "deltaco-ft-532-badge.svg",
            "docs/assets/fan/deltaco-ft-532-badge.svg",
            "--c-snd",
            uri_bg,
            "1.8× stärkere Aussenkontur, 8 Gitterstreben &amp; 1 Ring — optimiert für 36–64 px Badges und Slide 11.",
        ),
    ]

    cards_html = []
    for asset_id, title, filename, rel_path, accent_var, data_uri, desc in cards:
        copy_payload = f"{asset_id} ({rel_path})"
        cards_html.append(
            f"""      <article class="info-box pv-card" style="--accent: var({accent_var});">
        <div class="pv-card-top">
          <span class="pv-id-badge">{asset_id}</span>
          <button type="button" class="btn pv-copy-btn" data-copy="{copy_payload}">Ref kopieren</button>
        </div>
        <div class="pv-card-stage">
          <img src="{data_uri}" alt="Deltaco FT-532 {title}" />
        </div>
        <h3 class="pv-card-title">{title}</h3>
        <span class="pv-card-file">{rel_path}</span>
        <p class="pv-card-desc">{desc}</p>
      </article>"""
        )

    return f"""<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Lokaler Asset-Katalog — Deltaco FT-532 (lecturer/ · nicht auf GitHub Pages)</title>
  <style>
    :root {{
      --bg: #fffbee;
      --bg-subtle: #f7f2e2;
      --text: #595959;
      --text-strong: #3d3d3d;
      --text-muted: #8a867a;
      --border: rgba(89, 89, 89, 0.16);
      --border-strong: rgba(89, 89, 89, 0.35);
      --c-vib: #2b6f6b;
      --c-press: #3d6b99;
      --c-temp: #c06038;
      --c-snd: #88743e;
      --font-sans: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      --font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Consolas, monospace;
    }}
    *, *::before, *::after {{ box-sizing: border-box; margin: 0; padding: 0; }}
    html {{ background: var(--bg); color: var(--text); font-family: var(--font-sans); line-height: 1.5; }}
    body {{
      padding: clamp(1.2rem, 2.5vw, 2.2rem) clamp(1.2rem, 3.5vw, 3rem);
      max-width: 1240px;
      margin: 0 auto;
    }}
    code {{
      font-family: var(--font-mono);
      font-size: 0.86em;
      background: var(--bg-subtle);
      padding: 0.08rem 0.3rem;
      border-radius: 2px;
    }}
    .info-box {{
      display: flex;
      flex-direction: column;
      background: var(--bg);
      border: 1px solid rgba(89, 89, 89, 0.28);
      border-left: 4px solid var(--accent, var(--c-vib));
      border-radius: 2px;
    }}
    .btn {{
      appearance: none;
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      font-family: var(--font-mono);
      font-size: 0.72rem;
      font-weight: 500;
      color: var(--text-strong);
      background: var(--bg);
      border: 1px solid var(--border-strong);
      border-radius: 0;
      padding: 0.36rem 0.72rem;
      cursor: pointer;
      text-decoration: none;
      transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
    }}
    .btn:hover {{
      background: var(--bg-subtle);
      border-color: var(--text-strong);
    }}
    .btn:focus-visible {{
      outline: 2px solid var(--c-vib);
      outline-offset: 2px;
    }}
    .pv-header {{
      border-bottom: 1px solid var(--border-strong);
      padding-bottom: 0.9rem;
      margin-bottom: 1.5rem;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 1rem;
      flex-wrap: wrap;
    }}
    .pv-kicker {{
      font-family: var(--font-mono);
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--c-vib);
      margin-bottom: 0.25rem;
    }}
    .pv-title {{
      font-size: clamp(1.35rem, 2.2vw, 1.85rem);
      color: var(--text-strong);
      line-height: 1.2;
    }}
    .pv-sub {{
      font-size: 0.92rem;
      color: var(--text-muted);
      margin-top: 0.3rem;
    }}
    .pv-local-pill {{
      font-family: var(--font-mono);
      font-size: 0.71rem;
      font-weight: 600;
      color: var(--text-strong);
      background: var(--bg-subtle);
      border: 1px solid rgba(89, 89, 89, 0.28);
      border-left: 4px solid var(--c-temp);
      padding: 0.38rem 0.72rem;
      border-radius: 2px;
      white-space: nowrap;
    }}
    .pv-section {{ margin-bottom: 2rem; }}
    .pv-sec-head {{
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 1rem;
      flex-wrap: wrap;
      margin-bottom: 0.85rem;
    }}
    .pv-sec-title {{ font-size: 1.08rem; color: var(--text-strong); }}
    .pv-sec-meta {{ font-family: var(--font-mono); font-size: 0.72rem; color: var(--text-muted); }}
    .pv-grid-4 {{
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 0.95rem;
    }}
    .pv-card {{
      padding: 0.85rem 0.9rem 0.95rem;
      gap: 0.55rem;
      align-items: center;
      text-align: center;
    }}
    .pv-card-top {{
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
    }}
    .pv-id-badge {{
      font-family: var(--font-mono);
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: var(--accent, var(--c-vib));
      background: var(--bg-subtle);
      border: 1px solid rgba(89, 89, 89, 0.24);
      padding: 0.2rem 0.46rem;
      border-radius: 2px;
    }}
    .pv-copy-btn {{ padding: 0.22rem 0.52rem; font-size: 0.67rem; }}
    .pv-copy-btn.is-copied {{
      background: var(--c-vib);
      color: var(--bg);
      border-color: var(--c-vib);
    }}
    .pv-card-stage {{
      width: 100%;
      height: 238px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--bg-subtle);
      border: 1px solid var(--border);
      border-radius: 2px;
      padding: 0.45rem;
    }}
    .pv-card-stage img {{
      width: 205px;
      height: 226px;
      object-fit: contain;
      display: block;
    }}
    .pv-card-title {{ font-size: 0.94rem; font-weight: 700; color: var(--text-strong); }}
    .pv-card-file {{ font-family: var(--font-mono); font-size: 0.66rem; color: var(--text-muted); word-break: break-all; }}
    .pv-card-desc {{ font-size: 0.8rem; line-height: 1.38; color: var(--text); }}
    .pv-scale-box {{ padding: 1rem 1.15rem; gap: 0.95rem; }}
    .pv-scale-row {{
      display: grid;
      grid-template-columns: 11.5rem repeat(5, minmax(0, 1fr)) 10rem;
      align-items: center;
      gap: 0.75rem;
      padding: 0.65rem 0;
      border-top: 1px solid var(--border);
    }}
    .pv-scale-row:first-child {{ border-top: 0; padding-top: 0.1rem; }}
    .pv-scale-label {{ font-family: var(--font-mono); font-size: 0.74rem; font-weight: 700; color: var(--text-strong); }}
    .pv-scale-sub {{ display: block; font-weight: 400; font-size: 0.68rem; color: var(--text-muted); margin-top: 0.15rem; }}
    .pv-size-cell {{ display: flex; flex-direction: column; align-items: center; gap: 0.35rem; }}
    .pv-size-frame {{
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--bg-subtle);
      border: 1px dashed rgba(89, 89, 89, 0.28);
      padding: 4px;
    }}
    .pv-size-cap {{ font-family: var(--font-mono); font-size: 0.66rem; color: var(--text-muted); }}
    .pv-halo-demo {{ display: flex; flex-direction: column; align-items: center; gap: 0.35rem; }}
    .pv-layer-box {{
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(260px, 340px);
      gap: 1.25rem;
      padding: 1.1rem;
      align-items: center;
    }}
    .pv-layer-canvas {{
      min-height: 310px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--bg-subtle);
      border: 1px solid var(--border);
      padding: 0.75rem;
    }}
    .pv-layer-canvas svg {{ width: 280px; height: 320px; display: block; }}
    .pv-layer-canvas svg g {{ transition: opacity 0.2s ease, filter 0.2s ease; }}
    .pv-layer-canvas svg.is-filtered g:not(.is-highlighted) {{ opacity: 0.18; }}
    .pv-layer-canvas svg.is-filtered g.is-highlighted {{ opacity: 1; filter: drop-shadow(0 2px 5px rgba(43, 111, 107, 0.26)); }}
    .pv-btn-list {{ display: flex; flex-direction: column; gap: 0.5rem; }}
    .pv-btn-list .btn {{ width: 100%; justify-content: space-between; text-align: left; }}
    .pv-btn-list .btn.is-active {{ background: var(--text-strong); color: var(--bg); border-color: var(--text-strong); }}
    .pv-layer-note {{
      font-size: 0.82rem;
      line-height: 1.44;
      color: var(--text);
      margin-top: 0.55rem;
      padding-top: 0.55rem;
      border-top: 1px solid var(--border);
    }}
    @media (max-width: 980px) {{
      .pv-grid-4 {{ grid-template-columns: repeat(2, minmax(0, 1fr)); }}
      .pv-scale-row {{ grid-template-columns: 1fr; }}
      .pv-layer-box {{ grid-template-columns: 1fr; }}
    }}
  </style>
</head>
<body>
  <header class="pv-header">
    <div>
      <div class="pv-kicker">Lokaler Dozenten-Katalog · Warm Swiss 30° Isometric</div>
      <h1 class="pv-title">Deltaco FT-532 — Asset-Referenz &amp; Skalierungs-Check</h1>
      <p class="pv-sub">Nenne mir einfach die ID (z. B. <code>FAN-RR</code> oder <code>FAN-FR</code>) — diese Datei liegt unter <code>lecturer/</code> und wird <strong>nicht</strong> auf GitHub Pages veröffentlicht.</p>
    </div>
    <span class="pv-local-pill">Lokal · nicht auf GitHub Pages (<code>lecturer/</code>)</span>
  </header>

  <section class="pv-section" aria-label="Vier Ansichten im Vergleich">
    <div class="pv-sec-head">
      <h2 class="pv-sec-title">1 · Kanonische Ansichten (einheitliche ViewBox 280 × 320)</h2>
      <span class="pv-sec-meta">7.5° Kopfneigung · bündiger Dom-Sockel · 4 Stufen-Tasten (0 Rot → 1–3 Teal)</span>
    </div>

    <div class="pv-grid-4">
{chr(10).join(cards_html)}
    </div>
  </section>

  <section class="pv-section" aria-label="Skalierbarkeitsprüfung">
    <div class="pv-sec-head">
      <h2 class="pv-sec-title">2 · Skalierbarkeits-Prüfung (36 px bis 206 px &amp; Slide-11-Halo)</h2>
      <span class="pv-sec-meta">Oben: getuntes Badge · Unten: Hero-Detailgrad im Direktvergleich</span>
    </div>

    <div class="info-box pv-scale-box" style="--accent: var(--c-vib);">
      <div class="pv-scale-row">
        <div class="pv-scale-label">
          FAN-BADGE
          <span class="pv-scale-sub">empfohlen ≤ 72 px</span>
        </div>
        <div class="pv-size-cell">
          <div class="pv-size-frame"><img src="{uri_bg}" width="36" height="42" alt="36px Badge" /></div>
          <span class="pv-size-cap">36 × 42 px</span>
        </div>
        <div class="pv-size-cell">
          <div class="pv-size-frame"><img src="{uri_bg}" width="48" height="55" alt="48px Badge" /></div>
          <span class="pv-size-cap">48 × 55 px</span>
        </div>
        <div class="pv-size-cell">
          <div class="pv-size-frame"><img src="{uri_bg}" width="84" height="96" alt="96px Badge" /></div>
          <span class="pv-size-cap">84 × 96 px</span>
        </div>
        <div class="pv-size-cell">
          <div class="pv-size-frame"><img src="{uri_bg}" width="132" height="150" alt="150px Badge" /></div>
          <span class="pv-size-cap">132 × 150 px</span>
        </div>
        <div class="pv-size-cell">
          <div class="pv-size-frame"><img src="{uri_bg}" width="180" height="206" alt="206px Badge" /></div>
          <span class="pv-size-cap">180 × 206 px</span>
        </div>
        <div class="pv-halo-demo">
          <svg width="72" height="72" viewBox="0 0 72 72" aria-label="Slide 11 Zentrum-Halo Demo">
            <circle cx="36" cy="36" r="28" fill="#fffbee" stroke="rgba(89,89,89,0.28)" stroke-width="1" />
            <image href="{uri_bg}" x="15" y="11" width="42" height="48" />
          </svg>
          <span class="pv-size-cap">Slide-11 Halo (r=28)</span>
        </div>
      </div>

      <div class="pv-scale-row">
        <div class="pv-scale-label">
          FAN-FL (Hero)
          <span class="pv-scale-sub">empfohlen ≥ 96 px</span>
        </div>
        <div class="pv-size-cell">
          <div class="pv-size-frame"><img src="{uri_fl}" width="36" height="42" alt="36px Hero" /></div>
          <span class="pv-size-cap">36 × 42 px</span>
        </div>
        <div class="pv-size-cell">
          <div class="pv-size-frame"><img src="{uri_fl}" width="48" height="55" alt="48px Hero" /></div>
          <span class="pv-size-cap">48 × 55 px</span>
        </div>
        <div class="pv-size-cell">
          <div class="pv-size-frame"><img src="{uri_fl}" width="84" height="96" alt="96px Hero" /></div>
          <span class="pv-size-cap">84 × 96 px</span>
        </div>
        <div class="pv-size-cell">
          <div class="pv-size-frame"><img src="{uri_fl}" width="132" height="150" alt="150px Hero" /></div>
          <span class="pv-size-cap">132 × 150 px</span>
        </div>
        <div class="pv-size-cell">
          <div class="pv-size-frame"><img src="{uri_fl}" width="180" height="206" alt="206px Hero" /></div>
          <span class="pv-size-cap">180 × 206 px</span>
        </div>
        <div class="pv-halo-demo">
          <img src="{uri_rr}" width="76" height="86" alt="Rear Mini" />
          <span class="pv-size-cap">FAN-RR (76 px)</span>
        </div>
      </div>
    </div>
  </section>

  <section class="pv-section" aria-label="Semantische Layer-Hooks">
    <div class="pv-sec-head">
      <h2 class="pv-sec-title">3 · Semantische SVG-Layer für spätere Folien (Highlight-Test)</h2>
      <span class="pv-sec-meta">Komplett offline eingebettet · stabile &lt;g id="fan-..."&gt; Gruppen</span>
    </div>

    <div class="info-box pv-layer-box" style="--accent: var(--c-press);">
      <div id="pvLayerCanvas" class="pv-layer-canvas">
{inline_fl}
      </div>
      <div>
        <div class="pv-btn-list" id="pvLayerBtns">
          <button type="button" class="btn is-active" data-layers="all">Alle Layer anzeigen <span>9 Gruppen</span></button>
          <button type="button" class="btn" data-layers="fan-motor,fan-neck">Motor &amp; Sensor-Montagezone <span>#fan-motor</span></button>
          <button type="button" class="btn" data-layers="fan-blades">Rotor &amp; Flügelgeometrie <span>#fan-blades</span></button>
          <button type="button" class="btn" data-layers="fan-cage-front,fan-rim-band,fan-cage-rear">Schutzgitter &amp; Korb <span>#fan-cage-*</span></button>
          <button type="button" class="btn" data-layers="fan-base,fan-buttons">Standfuss &amp; 4-Tasten-Insel <span>#fan-buttons</span></button>
        </div>
        <p class="pv-layer-note">
          Auf späteren Folien (z.&nbsp;B. Arduino-Sensorik auf dem Motorgehäuse oder Luftstrom-Blockade am Gitter) können einzelne Baugruppen gezielt hervorgehoben oder animiert werden, ohne die Grafik neu zu zeichnen.
        </p>
      </div>
    </div>
  </section>

  <script>
    (function () {{
      const svgEl = document.querySelector('#pvLayerCanvas svg');
      const btns = Array.from(document.querySelectorAll('#pvLayerBtns .btn'));
      btns.forEach((btn) => {{
        btn.addEventListener('click', () => {{
          btns.forEach((b) => b.classList.remove('is-active'));
          btn.classList.add('is-active');
          const spec = btn.dataset.layers;
          if (!svgEl) return;
          const groups = Array.from(svgEl.querySelectorAll(':scope > g[id]'));
          if (spec === 'all') {{
            svgEl.classList.remove('is-filtered');
            groups.forEach((g) => g.classList.remove('is-highlighted'));
            return;
          }}
          const targets = new Set(spec.split(','));
          svgEl.classList.add('is-filtered');
          groups.forEach((g) => {{
            g.classList.toggle('is-highlighted', targets.has(g.id));
          }});
        }});
      }});

      function fallbackCopy(text) {{
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        try {{ document.execCommand('copy'); }} catch (_err) {{}}
        document.body.removeChild(ta);
      }}

      Array.from(document.querySelectorAll('.pv-copy-btn')).forEach((btn) => {{
        btn.addEventListener('click', () => {{
          const payload = btn.dataset.copy || '';
          if (navigator.clipboard && navigator.clipboard.writeText) {{
            navigator.clipboard.writeText(payload).catch(() => fallbackCopy(payload));
          }} else {{
            fallbackCopy(payload);
          }}
          btn.textContent = 'Kopiert ✓';
          btn.classList.add('is-copied');
          window.setTimeout(() => {{
            btn.textContent = 'Ref kopieren';
            btn.classList.remove('is-copied');
          }}, 1400);
        }});
      }});
    }})();
  </script>
</body>
</html>
"""


def main() -> None:
    FAN_DIR.mkdir(parents=True, exist_ok=True)
    specs = [
        ("fl", FAN_DIR / "deltaco-ft-532-front-left.svg", "Isometrischer Deltaco FT-532 Ventilator — Frontansicht links", 0.0, False),
        ("fr", FAN_DIR / "deltaco-ft-532-front-right.svg", "Isometrischer Deltaco FT-532 Ventilator — Frontansicht rechts", 90.0, False),
        ("rr", FAN_DIR / "deltaco-ft-532-rear-right.svg", "Isometrischer Deltaco FT-532 Ventilator — Rückansicht Motor und Sensorik", -90.0, False),
        ("bg", FAN_DIR / "deltaco-ft-532-badge.svg", "Isometrischer Deltaco FT-532 Ventilator — Kompaktes Icon", 0.0, True),
    ]
    svg_by_key: dict[str, str] = {}
    for vid, out_path, label, phi, is_badge in specs:
        svg_text = build_fan_svg(view_id=vid, aria_label=label, phi_deg=phi, badge=is_badge)
        out_path.write_text(svg_text, encoding="utf-8")
        svg_by_key[vid] = svg_text
        print(f"Wrote {out_path} ({len(svg_text)} bytes)")

    SLIDE11_FAN.write_text(svg_by_key["bg"], encoding="utf-8")
    print(f"Synced Slide 11 asset: {SLIDE11_FAN}")

    catalog_text = build_asset_catalog_html(svg_by_key)
    CATALOG_HTML.write_text(catalog_text, encoding="utf-8")
    print(f"Built standalone local catalog: {CATALOG_HTML} ({len(catalog_text)} bytes)")


if __name__ == "__main__":
    main()
