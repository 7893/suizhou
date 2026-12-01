"""Fit crisp focal details (blue temple eaves, gold finial, marble terrace, rock snow-shadows,
foreground twigs, and midground tree tips) on CUDA while preserving misty atmospheric softness elsewhere.

Run with `--dry-run` locally first (NumPy + OpenCV only) before executing on Colab GPU (`L4`).
"""

from __future__ import annotations

import argparse
import json
import math
from pathlib import Path

import cv2
import numpy as np


DESIGN_W, DESIGN_H = 1280, 720
LUMINANCE = np.array([0.23, 0.64, 0.13], dtype=np.float32)

# Pigments (mapped in src/scenes/beijing/pigments.ts)
INK_DARK = "#2d2923"
INK_MID = "#51483e"
INK_BLUE_TILE = "#344756"
INK_SNOW_SHADOW = "#78848c"
INK_GOLD = "#b69254"
INK_WARM = "#aa5e42"
SNOW_LIGHT = "#f9eed8"

PALETTE_RGB = {
    INK_DARK: np.array([45, 41, 35], dtype=np.float32) / 255.0,
    INK_MID: np.array([81, 72, 62], dtype=np.float32) / 255.0,
    INK_BLUE_TILE: np.array([52, 71, 86], dtype=np.float32) / 255.0,
    INK_SNOW_SHADOW: np.array([120, 132, 140], dtype=np.float32) / 255.0,
    INK_GOLD: np.array([182, 146, 84], dtype=np.float32) / 255.0,
    INK_WARM: np.array([170, 94, 66], dtype=np.float32) / 255.0,
    SNOW_LIGHT: np.array([249, 238, 216], dtype=np.float32) / 255.0,
}

# Region A: Temple blue-glazed eaves, gold finial, marble terrace & midground tree tops (city layer)
CITY_FOCAL_BOX = (710, 336, 1280, 524)
# Region B: Foreground rocks, snow underside shadows & winter twigs (foreground layer)
ROCK_TWIG_BOX = (0, 410, 690, 720)
# Region C: Outer cypress needle tips against sky for crisp silhouette contrast (foreground layer)
TIP_BOX = (260, 0, 610, 360)


def blur(field: np.ndarray, sigma: float) -> np.ndarray:
    return cv2.GaussianBlur(field, (0, 0), sigma)


def ramp(a: float, b: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - a) / max(1e-6, b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def composite_on_paper(
    rgba: np.ndarray,
    paper_rgb: tuple[float, float, float] = (0.935, 0.937, 0.935),
) -> tuple[np.ndarray, np.ndarray]:
    rgb = rgba[:, :, :3].astype(np.float32) / 255.0
    alpha = rgba[:, :, 3:4].astype(np.float32) / 255.0
    bg = np.asarray(paper_rgb, dtype=np.float32)[None, None, :]
    comp = rgb * alpha + bg * (1.0 - alpha)
    return comp[:, :, ::-1].copy(), alpha[:, :, 0]


def band(shape: tuple[int, int], p0: tuple[float, float], p1: tuple[float, float], width: float, sigma: float = 1.0) -> np.ndarray:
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


def curve_band(shape: tuple[int, int], pts: list[tuple[float, float]], width: float, sigma: float = 1.0) -> np.ndarray:
    m = np.zeros(shape, dtype=np.float32)
    cv2.polylines(m, [np.asarray(pts, dtype=np.int32)], False, 1.0, max(1, int(round(width))), cv2.LINE_AA)
    return blur(m, sigma) if sigma > 0 else m


def prepare_city_focal(city_rgba: np.ndarray) -> dict:
    ox, oy, x1, y1 = CITY_FOCAL_BOX
    comp_rgb, alpha = composite_on_paper(city_rgba[oy:y1, ox:x1])
    luma = comp_rgb @ LUMINANCE
    h, w = luma.shape
    yy, xx = np.mgrid[:h, :w].astype(np.float32)

    # 1. Iconic three-tiered blue-glazed eaves (underside shadow bands)
    eaves = np.zeros((h, w), dtype=np.float32)
    eave_curves = (
        [(974 - ox, 396 - oy), (1020 - ox, 381 - oy), (1066 - ox, 396 - oy)],
        [(958 - ox, 428 - oy), (1020 - ox, 411 - oy), (1082 - ox, 427 - oy)],
        [(948 - ox, 452 - oy), (1020 - ox, 434 - oy), (1094 - ox, 450 - oy)],
    )
    for pts in eave_curves:
        eaves = np.maximum(eaves, curve_band((h, w), pts, 5, 0.9))

    # 2. Gold finial spire at peak
    finial = band((h, w), (1020 - ox, 345 - oy), (1020 - ox, 360 - oy), 6, 0.9)

    # 3. Three-tier white marble terrace balustrades (cool slate-blue shadow undersides)
    terrace = np.zeros((h, w), dtype=np.float32)
    for ty, lx, rx in ((478, 922, 1086), (490, 908, 1082), (503, 900, 1068)):
        terrace = np.maximum(terrace, band((h, w), (lx - ox, ty - oy), (rx - ox, ty - oy), 4, 0.9))
        for px in range(lx + 4, rx, 14):
            terrace = np.maximum(terrace, band((h, w), (px - ox, ty - 4 - oy), (px - ox, ty + 2 - oy), 2, 0.7))

    # 4. Red wall coping eave & snow teeth
    wall_eave = np.maximum(
        band((h, w), (1064 - ox, 473 - oy), (1118 - ox, 471 - oy), 5, 0.9),
        band((h, w), (1118 - ox, 466 - oy), (1278 - ox, 446 - oy), 6, 0.9),
    )

    # 5. Midground bare tree upper twigs (720..925, 380..475) - keep lower mist blurry, sharpen upper twigs!
    gy, gx = np.gradient(blur(luma, 0.8))
    ridge_mag = np.sqrt(gx * gx + gy * gy)
    tree_zone = ramp(715 - ox, 745 - ox, xx) * (1.0 - ramp(910 - ox, 940 - ox, xx)) * (1.0 - ramp(462 - oy, 488 - oy, yy))
    mid_twigs = np.clip(tree_zone * ramp(0.012, 0.045, ridge_mag) * np.clip(alpha * 2.0, 0.0, 1.0), 0.0, 1.0)

    support = np.clip(
        np.maximum.reduce([eaves * 0.95, finial * 0.95, terrace * 0.86, wall_eave * 0.92, mid_twigs * 0.78]),
        0.0,
        1.0,
    )

    # Sharpening target: crisp dark/blue under-eaves, crisp cool terrace shadow, crisp upper tree twigs
    fine = luma - blur(luma, 0.95)
    mid = blur(luma, 0.75) - blur(luma, 2.8)
    desired = luma + support * (1.35 * np.clip(fine, -0.055, 0.055) + 0.85 * np.clip(mid, -0.06, 0.06))
    desired -= eaves * 0.075 + terrace * 0.048 + wall_eave * 0.068 + mid_twigs * 0.045
    desired += finial * 0.028
    desired = np.clip(desired, 0.2, 0.97)

    smooth = blur(luma, 1.1)
    sgy, sgx = np.gradient(smooth)
    gxx, gyy, gxy = blur(sgx * sgx, 2.0), blur(sgy * sgy, 2.0), blur(sgx * sgy, 2.0)
    angle = 0.5 * np.arctan2(2.0 * gxy, gxx - gyy) + math.pi * 0.5
    anisotropy = np.sqrt((gxx - gyy) ** 2 + 4.0 * gxy * gxy)
    regional = np.where(finial > 0.3, math.pi * 0.5, np.where(wall_eave > 0.3, -0.11, 0.0)).astype(np.float32)
    orientation = np.where(anisotropy > 0.00012, angle, regional).astype(np.float32)

    return {
        "origin": (ox, oy),
        "current": luma,
        "desired": desired,
        "support": support,
        "orientation": orientation,
        "alpha": alpha,
        "zone_maps": {
            "eaves": eaves,
            "finial": finial,
            "terrace": terrace,
        },
    }


def prepare_rock_twig_fields(fg_rgba: np.ndarray) -> dict:
    ox, oy, x1, y1 = ROCK_TWIG_BOX
    comp_rgb, alpha = composite_on_paper(fg_rgba[oy:y1, ox:x1])
    luma = comp_rgb @ LUMINANCE
    h, w = luma.shape
    yy, xx = np.mgrid[:h, :w].astype(np.float32)

    # Detect crisp rock fissures, snow-cap underside edges, and bare winter twigs
    smooth = blur(luma, 0.9)
    gy, gx = np.gradient(smooth)
    edge = np.sqrt(gx * gx + gy * gy)

    # Snow underside rim: bright snow directly above darker rock (positive vertical gradient gy > 0)
    snow_rim = ramp(0.025, 0.09, np.maximum(0.0, gy)) * ramp(0.55, 0.85, blur(luma, 2.0))

    # Foreground bare twigs (cluster A around x=300..450, y=450..605; cluster B around x=565..680, y=620..720)
    twig_a = ramp(295 - ox, 325 - ox, xx) * (1.0 - ramp(435 - ox, 465 - ox, xx)) * ramp(455 - oy, 480 - oy, yy) * (1.0 - ramp(590 - oy, 615 - oy, yy))
    twig_b = ramp(565 - ox, 590 - ox, xx) * ramp(620 - oy, 645 - oy, yy)
    twig_zone = np.maximum(twig_a, twig_b) * ramp(0.014, 0.06, edge)

    # Rock facet edges (exclude soft misty far trees at y < 525, x > 380)
    rock_zone = (1.0 - ramp(360 - ox, 450 - ox, xx) * (1.0 - ramp(540 - oy, 595 - oy, yy))) * ramp(0.022, 0.085, edge)

    support = np.clip(np.maximum.reduce([snow_rim * 0.9, twig_zone * 0.95, rock_zone * 0.72]) * np.clip(alpha * 1.8, 0.0, 1.0), 0.0, 1.0)

    fine = luma - blur(luma, 0.95)
    mid = blur(luma, 0.8) - blur(luma, 2.6)
    desired = luma + support * (1.35 * np.clip(fine, -0.065, 0.065) + 0.8 * np.clip(mid, -0.06, 0.06))
    # Deepen twig contrast & snow underside shadow slightly for crisp 3D relief
    desired -= snow_rim * 0.052 + twig_zone * 0.085
    desired = np.clip(desired, 0.14, 0.97)

    gxx, gyy, gxy = blur(gx * gx, 2.0), blur(gy * gy, 2.0), blur(gx * gy, 2.0)
    angle = 0.5 * np.arctan2(2.0 * gxy, gxx - gyy) + math.pi * 0.5
    anisotropy = np.sqrt((gxx - gyy) ** 2 + 4.0 * gxy * gxy)
    orientation = np.where(anisotropy > 0.00014, angle, np.where(twig_zone > 0.25, -1.25, 0.0)).astype(np.float32)

    return {
        "origin": (ox, oy),
        "current": luma,
        "desired": desired,
        "support": support,
        "orientation": orientation,
        "alpha": alpha,
        "snow_rim": snow_rim,
    }


def prepare_cypress_tips(fg_rgba: np.ndarray) -> dict:
    ox, oy, x1, y1 = TIP_BOX
    comp_rgb, alpha = composite_on_paper(fg_rgba[oy:y1, ox:x1])
    luma = comp_rgb @ LUMINANCE
    smooth = blur(luma, 0.9)
    gy, gx = np.gradient(smooth)
    edge = np.sqrt(gx * gx + gy * gy)

    # Focus strictly on outer silhouette edges & fine needle clusters against pale sky
    silhouette_band = ramp(0.12, 0.45, alpha) * (1.0 - ramp(0.75, 0.98, alpha))
    detail_band = ramp(0.02, 0.075, edge) * ramp(0.28, 0.52, luma) * (1.0 - ramp(0.78, 0.92, luma))
    support = np.clip(np.maximum(silhouette_band * 0.9, detail_band * 0.8) * np.clip(alpha * 2.0, 0.0, 1.0), 0.0, 1.0)

    fine = luma - blur(luma, 0.9)
    desired = np.clip(luma + support * (1.4 * np.clip(fine, -0.06, 0.06)) - silhouette_band * 0.045, 0.16, 0.97)

    gxx, gyy, gxy = blur(gx * gx, 2.0), blur(gy * gy, 2.0), blur(gx * gy, 2.0)
    angle = 0.5 * np.arctan2(2.0 * gxy, gxx - gyy) + math.pi * 0.5
    anisotropy = np.sqrt((gxx - gyy) ** 2 + 4.0 * gxy * gxy)
    orientation = np.where(anisotropy > 0.00014, angle, 0.15).astype(np.float32)

    return {
        "origin": (ox, oy),
        "current": luma,
        "desired": desired,
        "support": support,
        "orientation": orientation,
        "alpha": alpha,
    }


def seed_points(
    error: np.ndarray,
    strength: np.ndarray,
    alpha: np.ndarray,
    spacing: int,
    limit: int,
    threshold: float,
) -> list[tuple[int, int]]:
    h, w = error.shape
    salience = np.abs(error) * strength * (alpha > 0.12)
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


def pick_inks_for_city(field_data: dict, y: int, x: int) -> tuple[str, ...]:
    zm = field_data["zone_maps"]
    if zm["finial"][y, x] > 0.35:
        return (INK_GOLD, INK_DARK, SNOW_LIGHT)
    if zm["eaves"][y, x] > 0.3:
        return (INK_BLUE_TILE, INK_DARK, SNOW_LIGHT)
    if zm["terrace"][y, x] > 0.25:
        return (INK_SNOW_SHADOW, INK_MID, SNOW_LIGHT)
    return (INK_DARK, INK_MID, INK_WARM, SNOW_LIGHT)


def optimize_cuda(
    field_data: dict,
    scales: tuple,
    ink_selector,
    max_opacity: float,
    device,
) -> tuple[list, np.ndarray]:
    import torch

    ox, oy = field_data["origin"]
    current = field_data["current"]
    desired = field_data["desired"]
    support = field_data["support"]
    orientation = field_data["orientation"]
    alpha_np = field_data["alpha"]

    state = torch.as_tensor(current.copy(), device=device)
    goal = torch.as_tensor(desired, device=device)
    mask = torch.as_tensor(support, device=device)
    alpha_mask = torch.as_tensor((alpha_np > 0.08).astype(np.float32), device=device)

    all_inks = tuple(PALETTE_RGB.keys())
    ink_luma_map = {
        k: torch.tensor(float(PALETTE_RGB[k] @ LUMINANCE), dtype=torch.float32, device=device)
        for k in all_inks
    }

    rows = []
    for spacing, ll, lh, brush_width, limit, thresh in scales:
        seeds = seed_points(state.cpu().numpy() - desired, support, alpha_np, spacing, limit, thresh)
        offsets, lengths, bends = torch.meshgrid(
            torch.tensor([-0.26, 0.0, 0.26], device=device),
            torch.tensor([float(ll), (ll + lh) * 0.5, float(lh)], device=device),
            torch.tensor([-0.14, 0.0, 0.14], device=device),
            indexing="ij",
        )
        lengths, bends, offsets = [v.reshape(-1) for v in (lengths, bends, offsets)]
        widths = torch.where(lengths < (ll + lh) * 0.5, brush_width * 0.72, brush_width).reshape(-1, 1, 1)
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
            dist = ((across - bow).square() + cap.square() + 1e-4).sqrt()
            pressure = 0.29 + 0.71 * (math.pi * t).sin().clamp_min(0.0).sqrt()
            cov = ((widths * 0.5 * pressure - dist + 0.6).clamp(0.0, 1.2) / 1.2) * alpha_mask[y0:y1, x0:x1][None, :, :]

            patch = state[y0:y1, x0:x1]
            target_patch = goal[y0:y1, x0:x1]
            weight = 0.2 + 0.8 * mask[y0:y1, x0:x1]
            base_err = (weight * (patch - target_patch).square()).sum()

            cov_flat = cov.reshape(cov.shape[0], -1)
            diff_flat = (target_patch - patch).reshape(1, -1)
            w_flat = weight.reshape(1, -1)

            inks = ink_selector(field_data, y, x)
            best_gain = 0.0
            best_choice = None
            for ink_name in inks:
                ink_l = ink_luma_map[ink_name]
                delta = (ink_l - patch).reshape(1, -1) * cov_flat
                denom = (w_flat * delta.square()).sum(dim=1).clamp_min(1e-7)
                alpha_opt = ((w_flat * diff_flat * delta).sum(dim=1) / denom).clamp(0.0, max_opacity)
                cand_err = (w_flat * (diff_flat - alpha_opt[:, None] * delta).square()).sum(dim=1)
                idx = int(cand_err.argmin())
                gain = float(base_err - cand_err[idx])
                if gain > best_gain and float(alpha_opt[idx]) > 0.045:
                    best_gain = gain
                    best_choice = (idx, float(alpha_opt[idx]), ink_name)

            if best_choice is not None and best_gain > 0.003:
                c_idx, op, ink_name = best_choice
                ink_l = ink_luma_map[ink_name]
                a_map = op * cov[c_idx]
                state[y0:y1, x0:x1] = patch * (1.0 - a_map) + ink_l * a_map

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


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--city", required=True)
    parser.add_argument("--foreground", required=True)
    parser.add_argument("--out-dir", default=".")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    city_rgba = cv2.imread(args.city, cv2.IMREAD_UNCHANGED)
    fg_rgba = cv2.imread(args.foreground, cv2.IMREAD_UNCHANGED)
    assert city_rgba is not None and city_rgba.shape[:2] == (DESIGN_H, DESIGN_W)
    assert fg_rgba is not None and fg_rgba.shape[:2] == (DESIGN_H, DESIGN_W)

    city_focal = prepare_city_focal(city_rgba)
    rock_twigs = prepare_rock_twig_fields(fg_rgba)
    cypress_tips = prepare_cypress_tips(fg_rgba)

    city_scales = (
        (13, 6, 15, 2.2, 95, 0.004),
        (8, 4, 9, 1.35, 110, 0.0035),
    )
    rock_scales = (
        (14, 7, 16, 2.6, 115, 0.006),
        (8, 4, 10, 1.4, 140, 0.005),
    )
    tip_scales = (
        (10, 4, 10, 1.65, 130, 0.006),
    )

    if args.dry_run:
        c_seeds = sum(len(seed_points(city_focal["current"] - city_focal["desired"], city_focal["support"], city_focal["alpha"], sp, lim, th)) for sp, _, _, _, lim, th in city_scales)
        r_seeds = sum(len(seed_points(rock_twigs["current"] - rock_twigs["desired"], rock_twigs["support"], rock_twigs["alpha"], sp, lim, th)) for sp, _, _, _, lim, th in rock_scales)
        t_seeds = sum(len(seed_points(cypress_tips["current"] - cypress_tips["desired"], cypress_tips["support"], cypress_tips["alpha"], sp, lim, th)) for sp, _, _, _, lim, th in tip_scales)
        print(f"[dry-run] city_focal seeds={c_seeds}, rock_twig seeds={r_seeds}, cypress_tips seeds={t_seeds}")
        cv2.imwrite(str(out_dir / "dry-clarity-city.png"), (city_focal["support"] * 255).astype(np.uint8))
        cv2.imwrite(str(out_dir / "dry-clarity-rocks.png"), (rock_twigs["support"] * 255).astype(np.uint8))
        cv2.imwrite(str(out_dir / "dry-clarity-tips.png"), (cypress_tips["support"] * 255).astype(np.uint8))
        return

    import torch

    if not torch.cuda.is_available():
        raise RuntimeError("CUDA GPU required")
    device = torch.device("cuda")
    print(f"CUDA device: {torch.cuda.get_device_name(device)}", flush=True)

    city_strokes, city_after = optimize_cuda(city_focal, city_scales, pick_inks_for_city, 0.36, device)
    rock_strokes, rock_after = optimize_cuda(
        rock_twigs,
        rock_scales,
        lambda fd, y, x: (INK_SNOW_SHADOW, INK_DARK, SNOW_LIGHT) if fd["snow_rim"][y, x] > 0.3 else (INK_DARK, INK_MID, SNOW_LIGHT),
        0.38,
        device,
    )
    tip_strokes, tip_after = optimize_cuda(
        cypress_tips,
        tip_scales,
        lambda _fd, _y, _x: (INK_DARK, INK_MID, SNOW_LIGHT),
        0.34,
        device,
    )

    result = {
        "cityClarityStrokes": city_strokes,
        "foregroundClarityStrokes": rock_strokes + tip_strokes,
    }
    (out_dir / "fitted-clarity.json").write_text(json.dumps(result, separators=(",", ":")))
    cv2.imwrite(str(out_dir / "clarity-city-after.png"), (np.clip(city_after, 0, 1) * 255).astype(np.uint8))
    cv2.imwrite(str(out_dir / "clarity-rocks-after.png"), (np.clip(rock_after, 0, 1) * 255).astype(np.uint8))
    print(f"Fitted {len(city_strokes)} city clarity strokes, {len(rock_strokes)} rock/twig strokes, {len(tip_strokes)} cypress tip strokes.", flush=True)


if __name__ == "__main__":
    main()
