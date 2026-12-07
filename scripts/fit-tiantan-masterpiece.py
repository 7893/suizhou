"""Distill museum-grade calligraphic strokes for the Temple of Heaven winter scroll on CUDA.

Three GPU-optimized targets (full 3-channel RGB loss, tapered calligraphic & dry-brush feibai kernels):
  1. Temple of Heaven Jiehua bone & mineral pigments (sapphire-slate eaves, antique gold finial,
     cool marble terrace balustrade rhythm, cinnabar wall depth) on `city` layer.
  2. Foreground dry-brush feibai & chisel-axe (斧劈皴) strokes on ancient cypress trunk & snow rocks.
  3. Seamless botanical portrait cypress crown (replacing geometric polygons on mobile vertical scroll).

Validate locally with `--dry-run` (NumPy + OpenCV) before running on Colab CUDA GPU.
"""

from __future__ import annotations

import argparse
import json
import math
from pathlib import Path

import cv2
import numpy as np

from ink_contours import pack_contours

DESIGN_W, DESIGN_H = 1280, 720
LUMINANCE = np.array([0.23, 0.64, 0.13], dtype=np.float32)

# Mineral ink & daylight pigments (mapped in src/scenes/beijing/pigments.ts)
INK_CHARCOAL = "#232628"      # 焦墨枯笔
INK_DARK = "#2d2923"          # 浓墨
INK_MID = "#51483e"           # 中墨
INK_LIGHT = "#78848c"         # 淡青灰雪影
INK_SAPPHIRE = "#2b465e"      # 石青/花青琉璃瓦
INK_BLUE_TILE = "#344756"     # 黛蓝瓦影
INK_GOLD = "#c29648"          # 沉静暗金宝顶
INK_CINNABAR = "#9c4e41"      # 宫墙旧朱砂
SNOW_BRIGHT = "#f8fafb"       # 积雪亮面
SNOW_SOFT = "#e7ecef"         # 积雪过渡

PALETTE_RGB = {
    INK_CHARCOAL: np.array([35, 38, 40], dtype=np.float32) / 255.0,
    INK_DARK: np.array([43, 46, 48], dtype=np.float32) / 255.0,
    INK_MID: np.array([75, 81, 83], dtype=np.float32) / 255.0,
    INK_LIGHT: np.array([118, 131, 142], dtype=np.float32) / 255.0,
    INK_SAPPHIRE: np.array([43, 70, 94], dtype=np.float32) / 255.0,
    INK_BLUE_TILE: np.array([59, 79, 94], dtype=np.float32) / 255.0,
    INK_GOLD: np.array([194, 150, 72], dtype=np.float32) / 255.0,
    INK_CINNABAR: np.array([156, 78, 65], dtype=np.float32) / 255.0,
    SNOW_BRIGHT: np.array([248, 250, 251], dtype=np.float32) / 255.0,
    SNOW_SOFT: np.array([231, 236, 239], dtype=np.float32) / 255.0,
}

# Region 1: Temple of Heaven + marble circular terrace + red palace wall
TEMPLE_BOX = (880, 336, 1280, 522)
# Region 2: Ancient cypress trunk + foreground chiseled snow rocks (no open right snowfield)
FEIBAI_BOX = (0, 160, 470, 720)
# Region 3: Portrait crown design coordinates x=110..490, y=-72..+48 (380x120)
CROWN_OX, CROWN_OY = 110, -72
CROWN_W, CROWN_H = 380, 120


def blur(field: np.ndarray, sigma: float) -> np.ndarray:
    return cv2.GaussianBlur(field, (0, 0), sigma)


def ramp(a: float, b: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - a) / max(1e-6, b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def composite_on_paper(
    rgba: np.ndarray,
    paper_rgb: tuple[float, float, float] = (0.935, 0.938, 0.937),
) -> tuple[np.ndarray, np.ndarray]:
    bgr = rgba[:, :, :3].astype(np.float32) / 255.0
    rgb = bgr[:, :, ::-1].copy()
    alpha = rgba[:, :, 3:4].astype(np.float32) / 255.0
    bg = np.asarray(paper_rgb, dtype=np.float32)[None, None, :]
    comp = rgb * alpha + bg * (1.0 - alpha)
    return comp, alpha[:, :, 0]


def band(shape: tuple[int, int], p0: tuple[float, float], p1: tuple[float, float], width: float, sigma: float = 0.9) -> np.ndarray:
    m = np.zeros(shape, dtype=np.float32)
    cv2.line(
        m,
        (int(round(p0[0])), int(round(p0[1]))),
        (int(round(p1[0])), int(round(p1[1]))),
        1.0,
        max(1, int(round(width))),
        cv2.LINE_AA,
    )
    return blur(m, sigma) if sigma > 0 else m


def curve_band(shape: tuple[int, int], pts: list[tuple[float, float]], width: float, sigma: float = 0.9) -> np.ndarray:
    m = np.zeros(shape, dtype=np.float32)
    cv2.polylines(m, [np.asarray(pts, dtype=np.int32)], False, 1.0, max(1, int(round(width))), cv2.LINE_AA)
    return blur(m, sigma) if sigma > 0 else m


def prepare_temple_field(city_rgba: np.ndarray) -> dict:
    ox, oy, x1, y1 = TEMPLE_BOX
    comp_rgb, alpha = composite_on_paper(city_rgba[oy:y1, ox:x1])
    h, w, _ = comp_rgb.shape
    luma = comp_rgb @ LUMINANCE

    # 1. Three-tiered sapphire-glazed eaves (both cool glaze band and crisp underside shadow)
    eaves_glaze = np.zeros((h, w), dtype=np.float32)
    eaves_under = np.zeros((h, w), dtype=np.float32)
    eave_specs = (
        ([(974 - ox, 394 - oy), (1020 - ox, 378 - oy), (1066 - ox, 394 - oy)], 7),
        ([(956 - ox, 426 - oy), (1020 - ox, 408 - oy), (1084 - ox, 425 - oy)], 8),
        ([(946 - ox, 451 - oy), (1020 - ox, 432 - oy), (1096 - ox, 449 - oy)], 8),
    )
    for pts, bw in eave_specs:
        eaves_glaze = np.maximum(eaves_glaze, curve_band((h, w), pts, bw, 1.2))
        under_pts = [(px, py + 3) for px, py in pts]
        eaves_under = np.maximum(eaves_under, curve_band((h, w), under_pts, 3, 0.7))

    # 2. Gold finial spire
    finial = band((h, w), (1020 - ox, 344 - oy), (1020 - ox, 362 - oy), 6, 0.8)

    # 3. Three-tier white marble circular altar balustrades & rhythmic vertical stanchions
    terrace_h = np.zeros((h, w), dtype=np.float32)
    terrace_v = np.zeros((h, w), dtype=np.float32)
    for ty, lx, rx in ((477, 922, 1086), (489, 908, 1082), (502, 900, 1068)):
        terrace_h = np.maximum(terrace_h, band((h, w), (lx - ox, ty - oy), (rx - ox, ty - oy), 3, 0.7))
        for px in range(lx + 6, rx - 4, 13):
            terrace_v = np.maximum(terrace_v, band((h, w), (px - ox, ty - 5 - oy), (px - ox, ty + 1 - oy), 2, 0.6))
    terrace = np.clip(np.maximum(terrace_h, terrace_v * 0.9), 0.0, 1.0)

    # 4. Palace red wall tile coping & cinnabar body
    wall_eave = np.maximum(
        band((h, w), (1064 - ox, 472 - oy), (1118 - ox, 470 - oy), 4, 0.7),
        band((h, w), (1118 - ox, 465 - oy), (1278 - ox, 445 - oy), 5, 0.8),
    )
    wall_body = np.zeros((h, w), dtype=np.float32)
    wall_poly = np.asarray(
        [[1120 - ox, 469 - oy], [1279 - ox, 450 - oy], [1279 - ox, 512 - oy], [1120 - ox, 512 - oy]],
        dtype=np.int32,
    )
    cv2.fillPoly(wall_body, [wall_poly], 1.0)
    wall_body = blur(wall_body, 1.5) * ramp(0.25, 0.65, alpha)

    # Strict inside-contour support so we never draw detached floating lines
    solid = ramp(0.18, 0.45, alpha)
    support = np.clip(
        np.maximum.reduce([
            eaves_glaze * 0.92,
            eaves_under * 1.0,
            finial * 1.0,
            terrace * 0.85,
            wall_eave * 0.92,
            wall_body * 0.55,
        ]) * solid,
        0.0,
        1.0,
    )

    # Build RGB target: preserve original watercolor tonal harmony while infusing crisp mineral hues & architectural bone
    fine = comp_rgb - blur(comp_rgb, 0.9)
    desired = comp_rgb + support[:, :, None] * 1.45 * np.clip(fine, -0.06, 0.06)

    sapphire = PALETTE_RGB[INK_SAPPHIRE][None, None, :]
    charcoal = PALETTE_RGB[INK_CHARCOAL][None, None, :]
    gold = PALETTE_RGB[INK_GOLD][None, None, :]
    marble_shadow = PALETTE_RGB[INK_LIGHT][None, None, :]
    cinnabar = PALETTE_RGB[INK_CINNABAR][None, None, :]

    desired = desired * (1.0 - eaves_glaze[:, :, None] * 0.24) + sapphire * (eaves_glaze[:, :, None] * 0.24)
    desired = desired * (1.0 - eaves_under[:, :, None] * 0.30) + charcoal * (eaves_under[:, :, None] * 0.30)
    desired = desired * (1.0 - finial[:, :, None] * 0.34) + gold * (finial[:, :, None] * 0.34)
    desired = desired * (1.0 - terrace[:, :, None] * 0.22) + marble_shadow * (terrace[:, :, None] * 0.22)
    desired = desired * (1.0 - wall_eave[:, :, None] * 0.26) + charcoal * (wall_eave[:, :, None] * 0.26)
    desired = desired * (1.0 - wall_body[:, :, None] * 0.14) + cinnabar * (wall_body[:, :, None] * 0.14)
    desired = np.clip(desired, 0.14, 0.98)

    smooth = blur(luma, 1.0)
    sgy, sgx = np.gradient(smooth)
    gxx, gyy, gxy = blur(sgx * sgx, 2.0), blur(sgy * sgy, 2.0), blur(sgx * sgy, 2.0)
    angle = 0.5 * np.arctan2(2.0 * gxy, gxx - gyy) + math.pi * 0.5
    anisotropy = np.sqrt((gxx - gyy) ** 2 + 4.0 * gxy * gxy)
    regional = np.where(
        (finial > 0.3) | (terrace_v > 0.35),
        math.pi * 0.5,
        np.where(wall_eave > 0.3, -0.11, 0.0),
    ).astype(np.float32)
    orientation = np.where(anisotropy > 0.00012, angle, regional).astype(np.float32)

    return {
        "origin": (ox, oy),
        "current": comp_rgb,
        "desired": desired,
        "support": support,
        "orientation": orientation,
        "alpha": alpha,
        "zones": {
            "eaves": np.maximum(eaves_glaze, eaves_under),
            "finial": finial,
            "terrace": terrace,
            "wall": np.maximum(wall_eave, wall_body),
        },
    }


def prepare_feibai_field(fg_rgba: np.ndarray) -> dict:
    """Dry-brush feibai & chisel-axe (斧劈皴) strokes strictly inside solid ancient cypress trunk & rock facets."""
    ox, oy, x1, y1 = FEIBAI_BOX
    comp_rgb, alpha = composite_on_paper(fg_rgba[oy:y1, ox:x1])
    luma = comp_rgb @ LUMINANCE
    h, w = luma.shape
    yy, xx = np.mgrid[:h, :w].astype(np.float32)

    smooth = blur(luma, 0.9)
    gy, gx = np.gradient(smooth)
    edge = np.sqrt(gx * gx + gy * gy)

    # Strictly inside solid rock/trunk mass (alpha > 0.42), zero floating snow specks!
    solid_mass = ramp(0.42, 0.72, alpha)
    # Exclude open right snowfield region above rocks (x > 340, y > 470 & y < 605)
    open_snow_excl = 1.0 - ramp(330 - ox, 370 - ox, xx) * ramp(470 - oy, 500 - oy, yy) * (1.0 - ramp(585 - oy, 620 - oy, yy))

    # Trunk fissures (dark/mid vertical diagonal grain) + rock axe-cut edges
    dark_fissure = ramp(0.024, 0.09, edge) * (1.0 - ramp(0.58, 0.80, luma))
    snow_ledge_shadow = ramp(0.03, 0.10, np.maximum(0.0, gy)) * ramp(0.45, 0.82, blur(luma, 2.2))

    support = np.clip(np.maximum(dark_fissure * 0.95, snow_ledge_shadow * 0.85) * solid_mass * open_snow_excl, 0.0, 1.0)

    fine = comp_rgb - blur(comp_rgb, 1.0)
    desired = comp_rgb + support[:, :, None] * 1.4 * np.clip(fine, -0.07, 0.07)
    charcoal = PALETTE_RGB[INK_CHARCOAL][None, None, :]
    cool_sh = PALETTE_RGB[INK_LIGHT][None, None, :]
    desired = desired * (1.0 - dark_fissure[:, :, None] * solid_mass[:, :, None] * 0.22) + charcoal * (dark_fissure[:, :, None] * solid_mass[:, :, None] * 0.22)
    desired = desired * (1.0 - snow_ledge_shadow[:, :, None] * solid_mass[:, :, None] * 0.16) + cool_sh * (snow_ledge_shadow[:, :, None] * solid_mass[:, :, None] * 0.16)
    desired = np.clip(desired, 0.10, 0.97)

    gxx, gyy, gxy = blur(gx * gx, 2.2), blur(gy * gy, 2.2), blur(gx * gy, 2.2)
    angle = 0.5 * np.arctan2(2.0 * gxy, gxx - gyy) + math.pi * 0.5
    anisotropy = np.sqrt((gxx - gyy) ** 2 + 4.0 * gxy * gxy)
    # Default along cypress trunk upward lean (~ -1.15 rad) in upper half, horizontal rock strata in lower half
    fallback_ang = np.where(yy + oy < 480, -1.12, 0.08).astype(np.float32)
    orientation = np.where(anisotropy > 0.00018, angle, fallback_ang).astype(np.float32)

    return {
        "origin": (ox, oy),
        "current": comp_rgb,
        "desired": desired,
        "support": support,
        "orientation": orientation,
        "alpha": alpha,
        "snow_ledge": snow_ledge_shadow,
    }


def prepare_portrait_crown_target(fg_rgba: np.ndarray) -> dict:
    """Build an organic botanical portrait cypress crown target by compositing genuine GPU-fitted
    foliage patches sampled from the real upper canopy (y=24..148) — zero geometric polygons!"""
    paper = np.asarray([0.935, 0.938, 0.937], dtype=np.float32)
    target_rgba = np.zeros((CROWN_H, CROWN_W, 4), dtype=np.float32)

    # Extract 4 authentic organic foliage patches from the real upper canopy of fg_rgba
    # (these already contain authentic Song cypress stipple, ink washes & natural snow ledges!)
    patches = [
        fg_rgba[28:116, 155:295].astype(np.float32) / 255.0,  # rich central canopy cluster with snow
        fg_rgba[40:128, 250:395].astype(np.float32) / 255.0,  # right-reaching bough cluster
        fg_rgba[55:145, 75:210].astype(np.float32) / 255.0,   # left deep ink bough
        fg_rgba[118:198, 305:455].astype(np.float32) / 255.0, # graceful outer snow-dusted tip
    ]

    def stamp_patch(patch_bgra: np.ndarray, cx: float, cy: float, scale_x: float, scale_y: float, flip_x: bool = False, alpha_gain: float = 1.0):
        ph, pw = patch_bgra.shape[:2]
        nw, nh = max(8, int(round(pw * scale_x))), max(8, int(round(ph * scale_y)))
        p = cv2.resize(patch_bgra, (nw, nh), interpolation=cv2.INTER_AREA)
        if flip_x:
            p = p[:, ::-1, :]
        # Soft organic elliptical feather so patches blend invisibly with zero rectangular seams
        yy, xx = np.mgrid[:nh, :nw].astype(np.float32)
        ny = (yy - nh * 0.5) / max(1.0, nh * 0.46)
        nx = (xx - nw * 0.5) / max(1.0, nw * 0.46)
        r = np.sqrt(nx * nx + ny * ny)
        feather = 1.0 - ramp(0.58, 1.0, r)
        p_rgb = p[:, :, :3][:, :, ::-1]
        p_a = np.clip(p[:, :, 3] * feather * alpha_gain, 0.0, 1.0)

        x0 = int(round(cx - CROWN_OX - nw * 0.5))
        y0 = int(round(cy - CROWN_OY - nh * 0.5))
        sx0, sy0 = max(0, -x0), max(0, -y0)
        dx0, dy0 = max(0, x0), max(0, y0)
        ex, ey = min(CROWN_W, x0 + nw), min(CROWN_H, y0 + nh)
        cw, ch = ex - dx0, ey - dy0
        if cw <= 0 or ch <= 0:
            return
        src_rgb = p_rgb[sy0 : sy0 + ch, sx0 : sx0 + cw]
        src_a = p_a[sy0 : sy0 + ch, sx0 : sx0 + cw, None]
        dst = target_rgba[dy0 : dy0 + ch, dx0 : dx0 + cw]
        dst_rgb = dst[:, :, :3]
        dst_a = dst[:, :, 3:4]
        out_a = src_a + dst_a * (1.0 - src_a)
        out_rgb = np.where(out_a > 1e-5, (src_rgb * src_a + dst_rgb * dst_a * (1.0 - src_a)) / np.maximum(out_a, 1e-5), 0.0)
        target_rgba[dy0 : dy0 + ch, dx0 : dx0 + cw, :3] = out_rgb
        target_rgba[dy0 : dy0 + ch, dx0 : dx0 + cw, 3:4] = out_a

    # Compose an asymmetric ancient Song-style cypress crown bridging seamlessly over y=0..+24
    # Lower bridge matching y=0 crop zone (x=155..435)
    stamp_patch(patches[2], 188, 18, 0.78, 0.62, False, 0.96)
    stamp_patch(patches[0], 265, 14, 0.88, 0.66, False, 1.00)
    stamp_patch(patches[1], 350, 16, 0.84, 0.62, False, 0.96)
    stamp_patch(patches[3], 420, 24, 0.72, 0.55, False, 0.90)
    # Mid layered foliage pads (shifted asymmetrically left-of-center like natural ancient cypress)
    stamp_patch(patches[0], 218, -10, 0.74, 0.58, True, 0.96)
    stamp_patch(patches[1], 294, -14, 0.80, 0.60, False, 1.00)
    stamp_patch(patches[3], 366, -2, 0.68, 0.52, False, 0.92)
    # Upper windswept ancient crest
    stamp_patch(patches[0], 254, -36, 0.64, 0.50, False, 0.95)
    stamp_patch(patches[3], 312, -30, 0.56, 0.44, True, 0.88)
    stamp_patch(patches[2], 270, -49, 0.44, 0.36, True, 0.86)

    alpha = np.clip(target_rgba[:, :, 3], 0.0, 1.0)
    # Fade softly at the very bottom (y > 26) so it feathers seamlessly into the native foreground layer
    yy = np.arange(CROWN_H, dtype=np.float32)[:, None] + CROWN_OY
    bottom_fade = 1.0 - ramp(20.0, 38.0, yy)
    alpha = alpha * bottom_fade

    # Starting canvas is pure Xuan paper; goal is target_rgba composited on Xuan paper
    bg = np.broadcast_to(paper[None, None, :], (CROWN_H, CROWN_W, 3)).copy()
    goal_rgb = target_rgba[:, :, :3] * alpha[:, :, None] + bg * (1.0 - alpha[:, :, None])

    luma = goal_rgb @ LUMINANCE
    smooth = blur(luma, 1.2)
    gy, gx = np.gradient(smooth)
    gxx, gyy, gxy = blur(gx * gx, 2.2), blur(gy * gy, 2.2), blur(gx * gy, 2.2)
    angle = 0.5 * np.arctan2(2.0 * gxy, gxx - gyy) + math.pi * 0.5
    anisotropy = np.sqrt((gxx - gyy) ** 2 + 4.0 * gxy * gxy)
    orientation = np.where(anisotropy > 0.0001, angle, 0.06).astype(np.float32)

    return {
        "origin": (CROWN_OX, CROWN_OY),
        "current": bg,
        "desired": np.clip(goal_rgb, 0.12, 0.98),
        "support": ramp(0.08, 0.35, alpha),
        "orientation": orientation,
        "alpha": alpha,
    }


def seed_points_rgb(
    err_rgb: np.ndarray,
    strength: np.ndarray,
    alpha: np.ndarray,
    spacing: int,
    limit: int,
    threshold: float,
) -> list[tuple[int, int]]:
    h, w, _ = err_rgb.shape
    err_mag = np.sqrt((err_rgb * err_rgb).mean(axis=2))
    salience = err_mag * strength * (alpha > 0.10)
    seeds = []
    for top in range(0, h, spacing):
        for left in range(0, w, spacing):
            block = salience[top : top + spacing, left : left + spacing]
            idx = np.unravel_index(np.argmax(block), block.shape)
            score = float(block[idx])
            if score > threshold:
                seeds.append((score, top + int(idx[0]), left + int(idx[1])))
    seeds.sort(reverse=True)
    return [(y, x) for _, y, x in seeds[:limit]]


def extract_crown_contours(crown_field: dict) -> tuple[list, np.ndarray]:
    """Encode the botanical portrait crown target into exact multi-level packed vector contours
    (12 ink levels + 6 snow levels) — identical to fit-tiantan.py so the mobile crown matches
    the native cypress brushwork seamlessly with zero geometric polygons."""
    goal_rgb = crown_field["desired"]
    alpha = crown_field["alpha"]
    paper = np.asarray([0.935, 0.938, 0.937], dtype=np.float32)
    luma = goal_rgb @ LUMINANCE
    paper_luma = float(paper @ LUMINANCE)

    # Ink darkness (0 = paper, 1 = deepest charcoal) and bright snow highlight
    darkness = np.clip((paper_luma - luma) / max(0.05, paper_luma - 0.16), 0.0, 1.0) * (alpha > 0.14)
    snow_bright = np.clip((luma - 0.78) / 0.17, 0.0, 1.0) * ramp(0.42, 0.72, alpha)

    ink_levels = (0.06, 0.12, 0.19, 0.27, 0.36, 0.46, 0.56, 0.66, 0.75, 0.83, 0.90, 0.96)
    snow_levels = (0.14, 0.30, 0.48, 0.66, 0.82, 0.92)

    washes = []
    preview = np.broadcast_to(paper[None, None, :], goal_rgb.shape).copy()
    ink_rgb = PALETTE_RGB[INK_DARK]
    snow_rgb = PALETTE_RGB[SNOW_BRIGHT]

    for lvl in ink_levels:
        mask = (darkness >= lvl).astype(np.uint8) * 255
        mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
        encoded = pack_contours(mask, 0.75, 4.0)
        if encoded:
            op = 0.118
            washes.append([INK_DARK, op, encoded])
            m = (mask > 0).astype(np.float32)[:, :, None] * op
            preview = preview * (1.0 - m) + ink_rgb * m

    for lvl in snow_levels:
        mask = (snow_bright >= lvl).astype(np.uint8) * 255
        encoded = pack_contours(mask, 0.75, 4.0)
        if encoded:
            op = 0.32
            washes.append([SNOW_BRIGHT, op, encoded])
            m = (mask > 0).astype(np.float32)[:, :, None] * op
            preview = preview * (1.0 - m) + snow_rgb * m

    return washes, preview


def optimize_cuda_rgb(
    field_data: dict,
    scales: tuple,
    ink_selector,
    max_opacity: float,
    device,
    dry_brush: bool = False,
    min_gain: float = 0.004,
    angle_spread: float = 0.24,
) -> tuple[list, np.ndarray]:
    import torch

    ox, oy = field_data["origin"]
    current = field_data["current"]
    desired = field_data["desired"]
    support = field_data["support"]
    orientation = field_data["orientation"]
    alpha_np = field_data["alpha"]

    state = torch.as_tensor(current.copy(), device=device)      # (H, W, 3)
    goal = torch.as_tensor(desired, device=device)              # (H, W, 3)
    mask = torch.as_tensor(support, device=device)              # (H, W)
    alpha_mask = torch.as_tensor((alpha_np > 0.08).astype(np.float32), device=device)

    ink_rgb_map = {
        k: torch.tensor(v, dtype=torch.float32, device=device).view(1, 1, 3)
        for k, v in PALETTE_RGB.items()
    }

    rows = []
    for spacing, ll, lh, brush_width, limit, thresh in scales:
        err_np = state.cpu().numpy() - desired
        seeds = seed_points_rgb(err_np, support, alpha_np, spacing, limit, thresh)
        offsets, lengths, bends = torch.meshgrid(
            torch.tensor([-angle_spread, 0.0, angle_spread], device=device),
            torch.tensor([float(ll), (ll + lh) * 0.5, float(lh)], device=device),
            torch.tensor([-0.13, 0.0, 0.13], device=device),
            indexing="ij",
        )
        lengths, bends, offsets = [v.reshape(-1) for v in (lengths, bends, offsets)]
        widths = torch.where(lengths < (ll + lh) * 0.5, brush_width * 0.76, brush_width).reshape(-1, 1, 1)
        rad = math.ceil(lh * 0.68 + brush_width + 3)

        for y, x in seeds:
            x0, x1 = max(0, x - rad), min(state.shape[1], x + rad + 1)
            y0, y1 = max(0, y - rad), min(state.shape[0], y + rad + 1)
            yy, xx = torch.meshgrid(
                torch.arange(y0, y1, device=device, dtype=torch.float32) + 0.5 - y,
                torch.arange(x0, x1, device=device, dtype=torch.float32) + 0.5 - x,
                indexing="ij",
            )
            angle = offsets + float(orientation[y, x])
            cosine, sine = angle.cos()[:, None, None], angle.sin()[:, None, None]
            along = xx * cosine + yy * sine
            across = -xx * sine + yy * cosine
            t = (along / lengths[:, None, None] + 0.5).clamp(0.0, 1.0)
            bow = 4.0 * t * (1.0 - t) * bends[:, None, None] * lengths[:, None, None]
            cap = (along.abs() - lengths[:, None, None] * 0.5).clamp_min(0.0)
            # True calligraphic tapered tip (6% entry/exit, asymmetric belly) — matches browser Canvas 2D!
            t_warp = t.clamp_min(1e-4).pow(0.86)
            pressure = 0.06 + 0.94 * (math.pi * t_warp).sin().clamp_min(0.0).pow(0.72)

            if dry_brush:
                # 3-filament feibai (枯笔飞白) dry brush kernel
                off_c = across - bow
                w_half = widths * 0.5 * pressure
                d0 = (off_c.square() + cap.square() + 1e-4).sqrt()
                d1 = ((off_c - widths * 0.30 * pressure).square() + cap.square() + 1e-4).sqrt()
                d2 = ((off_c + widths * 0.30 * pressure).square() + cap.square() + 1e-4).sqrt()
                c0 = ((w_half * 0.56 - d0 + 0.55).clamp(0.0, 1.1) / 1.1)
                c1 = ((w_half * 0.34 - d1 + 0.50).clamp(0.0, 1.0) / 1.0) * 0.58
                c2 = ((w_half * 0.34 - d2 + 0.50).clamp(0.0, 1.0) / 1.0) * 0.58
                cov = (c0 + c1 + c2).clamp(0.0, 1.0) * alpha_mask[y0:y1, x0:x1][None, :, :]
            else:
                dist = ((across - bow).square() + cap.square() + 1e-4).sqrt()
                cov = ((widths * 0.5 * pressure - dist + 0.55).clamp(0.0, 1.1) / 1.1) * alpha_mask[y0:y1, x0:x1][None, :, :]

            patch = state[y0:y1, x0:x1]        # (ph, pw, 3)
            target_patch = goal[y0:y1, x0:x1]  # (ph, pw, 3)
            weight = (0.18 + 0.82 * mask[y0:y1, x0:x1]).unsqueeze(-1)  # (ph, pw, 1)
            base_err = (weight * (patch - target_patch).square()).sum()

            cov_flat = cov.reshape(cov.shape[0], -1, 1)                 # (C, N, 1)
            diff_flat = (target_patch - patch).reshape(1, -1, 3)        # (1, N, 3)
            w_flat = weight.reshape(1, -1, 1)                           # (1, N, 1)
            patch_flat = patch.reshape(1, -1, 3)

            inks = ink_selector(field_data, y, x)
            best_gain = 0.0
            best_choice = None
            for ink_name in inks:
                ink_c = ink_rgb_map[ink_name]  # (1, 1, 3)
                delta = (ink_c - patch_flat) * cov_flat                 # (C, N, 3)
                denom = (w_flat * delta.square()).sum(dim=(1, 2)).clamp_min(1e-7)
                alpha_opt = ((w_flat * diff_flat * delta).sum(dim=(1, 2)) / denom).clamp(0.0, max_opacity)
                cand_err = (w_flat * (diff_flat - alpha_opt[:, None, None] * delta).square()).sum(dim=(1, 2))
                idx = int(cand_err.argmin())
                gain = float(base_err - cand_err[idx])
                if gain > best_gain and float(alpha_opt[idx]) > 0.055:
                    best_gain = gain
                    best_choice = (idx, float(alpha_opt[idx]), ink_name)

            if best_choice is not None and best_gain > min_gain:
                c_idx, op, ink_name = best_choice
                ink_c = ink_rgb_map[ink_name]
                a_map = (op * cov[c_idx]).unsqueeze(-1)
                state[y0:y1, x0:x1] = patch * (1.0 - a_map) + ink_c * a_map

                a = float(angle[c_idx])
                length = float(lengths[c_idx])
                bend = float(bends[c_idx])
                width = float(widths[c_idx, 0, 0])
                dx, dy = math.cos(a) * length * 0.5, math.sin(a) * length * 0.5
                nx, ny = -math.sin(a), math.cos(a)
                sx, sy = ox + x - dx, oy + y - dy
                ex, ey = ox + x + dx, oy + y + dy
                cx = ox + x + nx * (2.0 * bend * length)
                cy = oy + y + ny * (2.0 * bend * length)
                rows.append([
                    round(sx, 2),
                    round(sy, 2),
                    round(cx, 2),
                    round(cy, 2),
                    round(ex, 2),
                    round(ey, 2),
                    round(width, 2),
                    round(op, 3),
                    ink_name,
                ])
    return rows, state.cpu().numpy()


def pick_temple_inks(fd: dict, y: int, x: int) -> tuple[str, ...]:
    z = fd["zones"]
    if z["finial"][y, x] > 0.30:
        return (INK_GOLD, INK_DARK, SNOW_BRIGHT)
    if z["eaves"][y, x] > 0.25:
        return (INK_SAPPHIRE, INK_BLUE_TILE, INK_CHARCOAL, SNOW_BRIGHT)
    if z["terrace"][y, x] > 0.22:
        return (INK_LIGHT, INK_BLUE_TILE, SNOW_BRIGHT)
    if z["wall"][y, x] > 0.25:
        return (INK_CINNABAR, INK_CHARCOAL, INK_BLUE_TILE, SNOW_BRIGHT)
    return (INK_DARK, INK_MID, SNOW_BRIGHT)


def optimize_numpy_rgb(
    field_data: dict,
    scales: tuple,
    ink_selector,
    max_opacity: float,
    dry_brush: bool = False,
    min_gain: float = 0.004,
    angle_spread: float = 0.24,
) -> tuple[list, np.ndarray]:
    """Exact identical vectorized NumPy implementation of optimize_cuda_rgb for fallback/local runs."""
    ox, oy = field_data["origin"]
    state = field_data["current"].copy()
    goal = field_data["desired"]
    mask = field_data["support"]
    orientation = field_data["orientation"]
    alpha_np = field_data["alpha"]
    alpha_mask = (alpha_np > 0.08).astype(np.float32)

    rows = []
    for spacing, ll, lh, brush_width, limit, thresh in scales:
        seeds = seed_points_rgb(state - goal, mask, alpha_np, spacing, limit, thresh)
        off_g, len_g, bend_g = np.meshgrid(
            np.array([-angle_spread, 0.0, angle_spread], dtype=np.float32),
            np.array([float(ll), (ll + lh) * 0.5, float(lh)], dtype=np.float32),
            np.array([-0.13, 0.0, 0.13], dtype=np.float32),
            indexing="ij",
        )
        offsets = off_g.reshape(-1)
        lengths = len_g.reshape(-1)
        bends = bend_g.reshape(-1)
        widths = np.where(lengths < (ll + lh) * 0.5, brush_width * 0.76, brush_width).reshape(-1, 1, 1).astype(np.float32)
        rad = math.ceil(lh * 0.68 + brush_width + 3)

        for y, x in seeds:
            x0, x1 = max(0, x - rad), min(state.shape[1], x + rad + 1)
            y0, y1 = max(0, y - rad), min(state.shape[0], y + rad + 1)
            yy, xx = np.meshgrid(
                np.arange(y0, y1, dtype=np.float32) + 0.5 - y,
                np.arange(x0, x1, dtype=np.float32) + 0.5 - x,
                indexing="ij",
            )
            angle = offsets + float(orientation[y, x])
            cosine, sine = np.cos(angle)[:, None, None], np.sin(angle)[:, None, None]
            along = xx[None, :, :] * cosine + yy[None, :, :] * sine
            across = -xx[None, :, :] * sine + yy[None, :, :] * cosine
            t = np.clip(along / lengths[:, None, None] + 0.5, 0.0, 1.0)
            bow = 4.0 * t * (1.0 - t) * bends[:, None, None] * lengths[:, None, None]
            cap = np.maximum(0.0, np.abs(along) - lengths[:, None, None] * 0.5)
            t_warp = np.power(np.maximum(t, 1e-4), 0.86)
            pressure = 0.06 + 0.94 * np.power(np.maximum(0.0, np.sin(math.pi * t_warp)), 0.72)

            if dry_brush:
                off_c = across - bow
                w_half = widths * 0.5 * pressure
                d0 = np.sqrt(off_c * off_c + cap * cap + 1e-4)
                d1 = np.sqrt((off_c - widths * 0.30 * pressure) ** 2 + cap * cap + 1e-4)
                d2 = np.sqrt((off_c + widths * 0.30 * pressure) ** 2 + cap * cap + 1e-4)
                c0 = np.clip(w_half * 0.56 - d0 + 0.55, 0.0, 1.1) / 1.1
                c1 = (np.clip(w_half * 0.34 - d1 + 0.50, 0.0, 1.0) / 1.0) * 0.58
                c2 = (np.clip(w_half * 0.34 - d2 + 0.50, 0.0, 1.0) / 1.0) * 0.58
                cov = np.clip(c0 + c1 + c2, 0.0, 1.0) * alpha_mask[y0:y1, x0:x1][None, :, :]
            else:
                dist = np.sqrt((across - bow) ** 2 + cap * cap + 1e-4)
                cov = (np.clip(widths * 0.5 * pressure - dist + 0.55, 0.0, 1.1) / 1.1) * alpha_mask[y0:y1, x0:x1][None, :, :]

            patch = state[y0:y1, x0:x1]
            target_patch = goal[y0:y1, x0:x1]
            weight = (0.18 + 0.82 * mask[y0:y1, x0:x1])[:, :, None]
            base_err = float((weight * (patch - target_patch) ** 2).sum())

            cov_flat = cov.reshape(cov.shape[0], -1, 1)
            diff_flat = (target_patch - patch).reshape(1, -1, 3)
            w_flat = weight.reshape(1, -1, 1)
            patch_flat = patch.reshape(1, -1, 3)

            inks = ink_selector(field_data, y, x)
            best_gain = 0.0
            best_choice = None
            for ink_name in inks:
                ink_c = PALETTE_RGB[ink_name].reshape(1, 1, 3)
                delta = (ink_c - patch_flat) * cov_flat
                denom = np.maximum((w_flat * delta * delta).sum(axis=(1, 2)), 1e-7)
                alpha_opt = np.clip((w_flat * diff_flat * delta).sum(axis=(1, 2)) / denom, 0.0, max_opacity)
                cand_err = (w_flat * (diff_flat - alpha_opt[:, None, None] * delta) ** 2).sum(axis=(1, 2))
                idx = int(np.argmin(cand_err))
                gain = base_err - float(cand_err[idx])
                if gain > best_gain and float(alpha_opt[idx]) > 0.055:
                    best_gain = gain
                    best_choice = (idx, float(alpha_opt[idx]), ink_name)

            if best_choice is not None and best_gain > min_gain:
                c_idx, op, ink_name = best_choice
                ink_c = PALETTE_RGB[ink_name].reshape(1, 1, 3)
                a_map = (op * cov[c_idx])[:, :, None]
                state[y0:y1, x0:x1] = patch * (1.0 - a_map) + ink_c * a_map

                a = float(angle[c_idx])
                length = float(lengths[c_idx])
                bend = float(bends[c_idx])
                width = float(widths[c_idx, 0, 0])
                dx, dy = math.cos(a) * length * 0.5, math.sin(a) * length * 0.5
                nx, ny = -math.sin(a), math.cos(a)
                sx, sy = ox + x - dx, oy + y - dy
                ex, ey = ox + x + dx, oy + y + dy
                cx = ox + x + nx * (2.0 * bend * length)
                cy = oy + y + ny * (2.0 * bend * length)
                rows.append([
                    round(sx, 2),
                    round(sy, 2),
                    round(cx, 2),
                    round(cy, 2),
                    round(ex, 2),
                    round(ey, 2),
                    round(width, 2),
                    round(op, 3),
                    ink_name,
                ])
    return rows, state


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--city", required=True)
    parser.add_argument("--foreground", required=True)
    parser.add_argument("--out-dir", default=".")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--cpu", action="store_true")
    args = parser.parse_args()

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    city_rgba = cv2.imread(args.city, cv2.IMREAD_UNCHANGED)
    fg_rgba = cv2.imread(args.foreground, cv2.IMREAD_UNCHANGED)
    assert city_rgba is not None and city_rgba.shape[:2] == (DESIGN_H, DESIGN_W)
    assert fg_rgba is not None and fg_rgba.shape[:2] == (DESIGN_H, DESIGN_W)

    temple_field = prepare_temple_field(city_rgba)
    feibai_field = prepare_feibai_field(fg_rgba)
    crown_field = prepare_portrait_crown_target(fg_rgba)

    temple_scales = (
        (11, 9, 20, 2.4, 95, 0.004),
        (8, 6, 13, 1.55, 110, 0.0035),
    )
    feibai_scales = (
        (16, 12, 26, 2.5, 100, 0.008),
        (11, 8, 16, 1.65, 120, 0.007),
    )
    crown_washes, crown_base = extract_crown_contours(crown_field)
    crown_refine = {**crown_field, "current": crown_base}
    crown_scales = (
        (9, 5, 11, 2.4, 115, 0.014),
    )

    if args.dry_run:
        t_n = sum(len(seed_points_rgb(temple_field["current"] - temple_field["desired"], temple_field["support"], temple_field["alpha"], sp, lim, th)) for sp, _, _, _, lim, th in temple_scales)
        f_n = sum(len(seed_points_rgb(feibai_field["current"] - feibai_field["desired"], feibai_field["support"], feibai_field["alpha"], sp, lim, th)) for sp, _, _, _, lim, th in feibai_scales)
        c_n = sum(len(seed_points_rgb(crown_refine["current"] - crown_refine["desired"], crown_refine["support"], crown_refine["alpha"], sp, lim, th)) for sp, _, _, _, lim, th in crown_scales)
        print(f"[dry-run] temple seeds={t_n}, feibai seeds={f_n}, crown_washes={len(crown_washes)}, crown_refine seeds={c_n}")
        cv2.imwrite(str(out_dir / "dry-master-crown-target.png"), (crown_field["desired"][:, :, ::-1] * 255).astype(np.uint8))
        cv2.imwrite(str(out_dir / "dry-master-temple-target.png"), (temple_field["desired"][:, :, ::-1] * 255).astype(np.uint8))
        return

    if args.cpu:
        print("Running exact vectorized NumPy optimizer on CPU...", flush=True)
        temple_strokes, temple_after = optimize_numpy_rgb(
            temple_field, temple_scales, pick_temple_inks, 0.25, dry_brush=False, min_gain=0.004, angle_spread=0.07
        )
        feibai_strokes, feibai_after = optimize_numpy_rgb(
            feibai_field,
            feibai_scales,
            lambda fd, y, x: (INK_LIGHT, INK_CHARCOAL, SNOW_BRIGHT) if fd["snow_ledge"][y, x] > 0.28 else (INK_CHARCOAL, INK_DARK, INK_MID, SNOW_BRIGHT),
            0.34,
            dry_brush=True,
            min_gain=0.008,
        )
        crown_strokes, crown_after = optimize_numpy_rgb(
            crown_refine,
            crown_scales,
            lambda _fd, _y, _x: (INK_DARK, INK_MID, SNOW_BRIGHT),
            0.36,
            dry_brush=False,
            min_gain=0.006,
        )
    else:
        import torch

        if not torch.cuda.is_available():
            raise RuntimeError("CUDA GPU required (or pass --cpu)")
        device = torch.device("cuda")
        print(f"CUDA device: {torch.cuda.get_device_name(device)}", flush=True)

        temple_strokes, temple_after = optimize_cuda_rgb(
            temple_field, temple_scales, pick_temple_inks, 0.25, device, dry_brush=False, min_gain=0.004, angle_spread=0.07
        )
        feibai_strokes, feibai_after = optimize_cuda_rgb(
            feibai_field,
            feibai_scales,
            lambda fd, y, x: (INK_LIGHT, INK_CHARCOAL, SNOW_BRIGHT) if fd["snow_ledge"][y, x] > 0.28 else (INK_CHARCOAL, INK_DARK, INK_MID, SNOW_BRIGHT),
            0.34,
            device,
            dry_brush=True,
            min_gain=0.008,
        )
        crown_strokes, crown_after = optimize_cuda_rgb(
            crown_refine,
            crown_scales,
            lambda _fd, _y, _x: (INK_DARK, INK_MID, SNOW_BRIGHT),
            0.36,
            device,
            dry_brush=False,
            min_gain=0.006,
        )

    result = {
        "templeBoneStrokes": temple_strokes,
        "feibaiStrokes": feibai_strokes,
        "portraitCrownOrigin": [CROWN_OX, CROWN_OY],
        "portraitCrownWashes": crown_washes,
        "portraitCrownStrokes": crown_strokes,
    }
    (out_dir / "fitted-masterpiece.json").write_text(json.dumps(result, separators=(",", ":")))
    cv2.imwrite(str(out_dir / "master-temple-after.png"), (np.clip(temple_after[:, :, ::-1], 0, 1) * 255).astype(np.uint8))
    cv2.imwrite(str(out_dir / "master-feibai-after.png"), (np.clip(feibai_after[:, :, ::-1], 0, 1) * 255).astype(np.uint8))
    cv2.imwrite(str(out_dir / "master-crown-after.png"), (np.clip(crown_after[:, :, ::-1], 0, 1) * 255).astype(np.uint8))
    print(
        f"Fitted {len(temple_strokes)} temple bone strokes, {len(feibai_strokes)} feibai strokes, "
        f"{len(crown_washes)} crown washes + {len(crown_strokes)} crown strokes.",
        flush=True,
    )


if __name__ == "__main__":
    main()
