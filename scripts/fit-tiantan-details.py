"""Fit fine cypress-canopy and Temple-of-Heaven architectural pressure strokes on CUDA.

Designed to be validated locally with `--dry-run` (NumPy + OpenCV only, no GPU needed)
and then executed on Colab GPU (`T4`/`L4`) for full batched PyTorch stroke optimization.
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

# Palette matches src/scenes/beijing/pigments.ts so daylightPigments maps them cleanly.
INK_DARK = "#2d2923"
INK_MID = "#51483e"
INK_WARM = "#aa5e42"
INK_MIST = "#6a6354"
SNOW_LIGHT = "#f9eed8"
PALETTE_RGB = {
    INK_DARK: np.array([45, 41, 35], dtype=np.float32) / 255.0,
    INK_MID: np.array([81, 72, 62], dtype=np.float32) / 255.0,
    INK_WARM: np.array([170, 94, 66], dtype=np.float32) / 255.0,
    INK_MIST: np.array([106, 99, 84], dtype=np.float32) / 255.0,
    SNOW_LIGHT: np.array([249, 238, 216], dtype=np.float32) / 255.0,
}

# Region 1: Cypress foliage & outer twigs (foreground layer, excluding already-detailed lower trunk & rocks)
CANOPY_BOX = (0, 0, 620, 440)  # x0, y0, x1, y1
# Region 2: Temple of Heaven, marble balustrade terrace & red wall (city layer)
TEMPLE_BOX = (890, 336, 1280, 524)

# Existing trunk paths that already received dense strokes in foreground-strokes.ts
EXISTING_TRUNK_POLYS = (
    [(94, 510), (111, 466), (130, 415), (148, 381), (180, 337), (202, 300), (217, 253), (236, 220), (249, 189)],
    [(260, 508), (295, 455), (313, 413), (333, 379), (377, 365), (408, 363)],
)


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
    return comp, alpha[:, :, 0]


def prepare_canopy_fields(fg_rgba: np.ndarray) -> dict:
    x0, y0, x1, y1 = CANOPY_BOX
    crop_rgba = fg_rgba[y0:y1, x0:x1]
    comp_rgb, alpha = composite_on_paper(crop_rgba)
    comp_rgb = comp_rgb[:, :, ::-1].copy()
    luma = comp_rgb @ LUMINANCE
    h, w = luma.shape
    yy, xx = np.mgrid[:h, :w].astype(np.float32)

    trunk_mask = np.zeros((h, w), dtype=np.float32)
    for pts in EXISTING_TRUNK_POLYS:
        cv2.polylines(trunk_mask, [np.asarray(pts, dtype=np.int32)], False, 1.0, 48, cv2.LINE_AA)
    trunk_mask = blur(trunk_mask, 10.0)

    rock_cut = 1.0 - ramp(380.0, 440.0, yy) * (1.0 - ramp(280.0, 460.0, xx))
    foliage_support = np.clip(alpha * 1.6, 0.0, 1.0) * (1.0 - np.clip(trunk_mask, 0.0, 0.92)) * rock_cut
    ink_tones = ramp(0.24, 0.42, luma) * (1.0 - ramp(0.86, 0.95, luma))
    edge_tones = ramp(0.55, 0.85, np.abs(blur(luma, 0.8) - blur(luma, 3.2)) * 8.0)
    support = np.clip(foliage_support * np.maximum(ink_tones, edge_tones * 0.65), 0.0, 1.0)

    fine = luma - blur(luma, 1.15)
    mid = blur(luma, 0.9) - blur(luma, 3.4)
    broad = blur(luma, 2.6) - blur(luma, 9.5)
    desired = luma + support * (
        0.95 * np.clip(fine, -0.065, 0.065)
        + 0.82 * np.clip(mid, -0.075, 0.075)
        + 0.35 * np.clip(broad, -0.055, 0.055)
    )
    desired = np.clip(desired, 0.16, 0.96)

    smooth = blur(luma, 1.4)
    gy, gx = np.gradient(smooth)
    gxx, gyy, gxy = blur(gx * gx, 2.8), blur(gy * gy, 2.8), blur(gx * gy, 2.8)
    angle = 0.5 * np.arctan2(2.0 * gxy, gxx - gyy) + math.pi * 0.5
    anisotropy = np.sqrt((gxx - gyy) ** 2 + 4.0 * gxy * gxy)
    regional = np.where(xx < 300, -0.24, 0.18).astype(np.float32)
    orientation = np.where(anisotropy > 0.00018, angle, regional).astype(np.float32)

    return {
        "origin": (x0, y0),
        "current": luma,
        "desired": desired,
        "support": support,
        "orientation": orientation,
        "alpha": alpha,
    }


def paint_line_band(
    shape: tuple[int, int],
    p0: tuple[float, float],
    p1: tuple[float, float],
    width: float,
    sigma: float = 1.2,
) -> np.ndarray:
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


def prepare_temple_fields(city_rgba: np.ndarray) -> dict:
    x0, y0, x1, y1 = TEMPLE_BOX
    crop_rgba = city_rgba[y0:y1, x0:x1]
    comp_rgb, alpha = composite_on_paper(crop_rgba)
    comp_rgb = comp_rgb[:, :, ::-1].copy()
    luma = comp_rgb @ LUMINANCE
    h, w = luma.shape
    ox, oy = x0, y0

    # 1. Finial & conical roof apex
    finial = paint_line_band((h, w), (1020 - ox, 344 - oy), (1020 - ox, 366 - oy), 11, 1.4)
    # 2. Circular hall columns & shaded recess under lowest eave
    hall_cols = np.zeros((h, w), dtype=np.float32)
    for cx in (979, 991, 1004, 1016, 1026, 1038, 1050, 1062):
        hall_cols = np.maximum(hall_cols, paint_line_band((h, w), (cx - ox, 449 - oy), (cx - ox, 474 - oy), 4, 1.0))
    # 3. Three-tier white marble terrace balustrades
    terrace = np.zeros((h, w), dtype=np.float32)
    for ty, lx, rx in ((477, 926, 1088), (489, 912, 1086), (502, 902, 1072)):
        terrace = np.maximum(terrace, paint_line_band((h, w), (lx - ox, ty - oy), (rx - ox, ty - oy), 5, 1.1))
        for px in range(lx, rx + 1, 16):
            terrace = np.maximum(terrace, paint_line_band((h, w), (px - ox, ty - 4 - oy), (px - ox, ty + 2 - oy), 2, 0.8))
    # 4. Red courtyard wall coping eave shadow & tile snow crest (1065..1280)
    wall_eave = np.maximum(
        paint_line_band((h, w), (1064 - ox, 473 - oy), (1118 - ox, 471 - oy), 6, 1.1),
        paint_line_band((h, w), (1118 - ox, 466 - oy), (1278 - ox, 446 - oy), 7, 1.1),
    )
    wall_snow = np.maximum(
        paint_line_band((h, w), (1064 - ox, 466 - oy), (1118 - ox, 464 - oy), 4, 1.0),
        paint_line_band((h, w), (1118 - ox, 458 - oy), (1278 - ox, 439 - oy), 5, 1.0),
    )

    arch_mask = np.clip(finial * 0.95 + hall_cols * 0.88 + terrace * 0.82 + wall_eave * 0.92 + wall_snow * 0.72, 0.0, 1.0)
    support = np.clip(arch_mask * np.clip(alpha * 1.4, 0.55, 1.0), 0.0, 1.0)

    fine = luma - blur(luma, 1.0)
    mid = blur(luma, 0.8) - blur(luma, 3.0)
    desired = luma.copy()
    desired += support * (1.25 * np.clip(fine, -0.055, 0.055) + 0.95 * np.clip(mid, -0.065, 0.065))
    desired -= terrace * 0.056 + wall_eave * 0.078 + hall_cols * 0.072 + finial * 0.048
    desired += wall_snow * 0.032
    desired = np.clip(desired, 0.22, 0.97)

    smooth = blur(luma, 1.2)
    gy, gx = np.gradient(smooth)
    gxx, gyy, gxy = blur(gx * gx, 2.2), blur(gy * gy, 2.2), blur(gx * gy, 2.2)
    angle = 0.5 * np.arctan2(2.0 * gxy, gxx - gyy) + math.pi * 0.5
    anisotropy = np.sqrt((gxx - gyy) ** 2 + 4.0 * gxy * gxy)
    regional = np.where(
        (hall_cols > 0.35) | (finial > 0.35),
        math.pi * 0.5,
        np.where(wall_eave > 0.3, -0.11, 0.0),
    ).astype(np.float32)
    orientation = np.where(anisotropy > 0.00015, angle, regional).astype(np.float32)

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
    threshold: float = 0.005,
) -> list[tuple[int, int]]:
    h, w = error.shape
    salience = np.abs(error) * strength * (alpha > 0.14)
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


def optimize_strokes_cuda(
    field_data: dict,
    scales: tuple,
    inks: tuple[str, ...],
    max_opacity: float,
    device,
):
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
    ink_lumas = torch.as_tensor(
        [float(PALETTE_RGB[c] @ LUMINANCE) for c in inks],
        dtype=torch.float32,
        device=device,
    )

    rows = []
    for spacing, ll, lh, brush_width, limit, thresh in scales:
        seeds = seed_points(state.cpu().numpy() - desired, support, alpha_np, spacing, limit, thresh)
        offsets, lengths, bends = torch.meshgrid(
            torch.tensor([-0.28, 0.0, 0.28], device=device),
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
            cov = ((widths * 0.5 * pressure - dist + 0.65).clamp(0.0, 1.3) / 1.3) * alpha_mask[y0:y1, x0:x1][None, :, :]

            patch = state[y0:y1, x0:x1]
            target_patch = goal[y0:y1, x0:x1]
            weight = 0.2 + 0.8 * mask[y0:y1, x0:x1]

            best_gain = 0.0
            best_choice = None
            base_err = (weight * (patch - target_patch).square()).sum()

            cov_flat = cov.reshape(cov.shape[0], -1)
            diff_flat = (target_patch - patch).reshape(1, -1)
            w_flat = weight.reshape(1, -1)
            for ink_idx, ink_name in enumerate(inks):
                ink_l = ink_lumas[ink_idx]
                delta = (ink_l - patch).reshape(1, -1) * cov_flat
                denom = (w_flat * delta.square()).sum(dim=1).clamp_min(1e-7)
                alpha_opt = ((w_flat * diff_flat * delta).sum(dim=1) / denom).clamp(0.0, max_opacity)
                cand_err = (w_flat * (diff_flat - alpha_opt[:, None] * delta).square()).sum(dim=1)
                idx = int(cand_err.argmin())
                gain = float(base_err - cand_err[idx])
                if gain > best_gain and float(alpha_opt[idx]) > 0.045:
                    best_gain = gain
                    best_choice = (idx, float(alpha_opt[idx]), ink_name)

            if best_choice is not None and best_gain > 0.004:
                c_idx, op, ink_name = best_choice
                ink_l = ink_lumas[inks.index(ink_name)]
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
    parser.add_argument("--city", required=True, help="1280x720 city RGBA PNG")
    parser.add_argument("--foreground", required=True, help="1280x720 foreground RGBA PNG")
    parser.add_argument("--out-dir", default=".", help="Directory for previews / fitted JSON")
    parser.add_argument("--dry-run", action="store_true", help="Run NumPy/OpenCV mask & field verification locally without PyTorch/CUDA")
    args = parser.parse_args()

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    city_rgba = cv2.imread(args.city, cv2.IMREAD_UNCHANGED)
    fg_rgba = cv2.imread(args.foreground, cv2.IMREAD_UNCHANGED)
    if city_rgba is None or fg_rgba is None:
        raise FileNotFoundError("Could not read --city or --foreground PNG")
    assert city_rgba.shape[:2] == (DESIGN_H, DESIGN_W)
    assert fg_rgba.shape[:2] == (DESIGN_H, DESIGN_W)

    canopy = prepare_canopy_fields(fg_rgba)
    temple = prepare_temple_fields(city_rgba)

    canopy_scales = (
        (18, 8, 17, 3.8, 140, 0.008),
        (11, 5, 11, 2.3, 180, 0.007),
    )
    temple_scales = (
        (14, 7, 16, 2.4, 75, 0.005),
        (9, 4, 10, 1.45, 75, 0.004),
    )

    if args.dry_run:
        c_seeds = sum(len(seed_points(canopy["current"] - canopy["desired"], canopy["support"], canopy["alpha"], sp, lim, th)) for sp, _, _, _, lim, th in canopy_scales)
        t_seeds = sum(len(seed_points(temple["current"] - temple["desired"], temple["support"], temple["alpha"], sp, lim, th)) for sp, _, _, _, lim, th in temple_scales)
        print(f"[dry-run] canopy shape={canopy['current'].shape}, mean_support={canopy['support'].mean():.4f}, seeds={c_seeds}")
        print(f"[dry-run] temple shape={temple['current'].shape}, mean_support={temple['support'].mean():.4f}, seeds={t_seeds}")
        cv2.imwrite(str(out_dir / "dry-canopy-support.png"), (canopy["support"] * 255).astype(np.uint8))
        cv2.imwrite(str(out_dir / "dry-temple-support.png"), (temple["support"] * 255).astype(np.uint8))
        cv2.imwrite(str(out_dir / "dry-temple-desired.png"), (temple["desired"] * 255).astype(np.uint8))
        return

    import torch

    if not torch.cuda.is_available():
        raise RuntimeError("CUDA GPU is required when not running with --dry-run")
    device = torch.device("cuda")
    print(f"CUDA device: {torch.cuda.get_device_name(device)}", flush=True)

    canopy_strokes, canopy_after = optimize_strokes_cuda(
        canopy,
        canopy_scales,
        (INK_DARK, INK_MID, SNOW_LIGHT),
        max_opacity=0.34,
        device=device,
    )
    temple_strokes, temple_after = optimize_strokes_cuda(
        temple,
        temple_scales,
        (INK_DARK, INK_MID, INK_WARM, SNOW_LIGHT),
        max_opacity=0.32,
        device=device,
    )

    result = {
        "canopyStrokes": canopy_strokes,
        "templeDetailStrokes": temple_strokes,
    }
    (out_dir / "fitted-details.json").write_text(json.dumps(result, separators=(",", ":")))
    cv2.imwrite(str(out_dir / "fitted-canopy-after.png"), (np.clip(canopy_after, 0, 1) * 255).astype(np.uint8))
    cv2.imwrite(str(out_dir / "fitted-temple-after.png"), (np.clip(temple_after, 0, 1) * 255).astype(np.uint8))
    print(f"Fitted {len(canopy_strokes)} canopy strokes and {len(temple_strokes)} temple detail strokes.", flush=True)


if __name__ == "__main__":
    main()
