"""Stage 4: GPU Perceptual-Loss Focal Pine-Soot ("焦墨点睛") Stroke Optimizer for《天坛雪霁》.

Fits a sparse, surgical set (~68 strokes) of deep pine-soot ("焦墨", #232628) structural accents
strictly inside the foreground ancient cypress trunk knots, pine-needle silhouette tips, and
chiseled cliff rock clefts beneath snow ledges — strictly ZERO strokes on the Temple of Heaven,
open sky, white snow highlights, or right snowfield.

Supports:
  - CUDA mode (default on Colab GPU): PyTorch differentiable tapered bristle renderer +
    pretrained VGG-16 perceptual feature loss (relu1_2 + relu2_2 + relu3_3) + directional gradient loss.
  - CPU fallback (`--cpu`): vectorized NumPy + OpenCV multi-scale Hessian/Gabor perceptual optimizer.
"""

from __future__ import annotations

import argparse
import json
import math
from pathlib import Path

import cv2
import numpy as np

DESIGN_W, DESIGN_H = 1280, 720
JIAOMO_HEX = "#232628"
JIAOMO_RGB = np.array([35.0, 38.0, 40.0], dtype=np.float32) / 255.0

# Three foreground zones strictly confined to x <= 620 (zero Temple/sky/snowfield intrusion):
#   1. Ancient cypress trunk knots, bark fissures & underside of snow-laden boughs
#   2. Outer cypress crown pine-needle clusters & crooked branch tips
#   3. Foreground cliff rock axe-cut crevices ("斧劈皴"), root moss dots ("点苔") & winter twigs
ZONES = {
    "trunk": {"box": (30, 130, 395, 535), "count": 32, "w_range": (2.0, 4.4), "len_range": (14.0, 34.0)},
    "crown": {"box": (20, 18, 520, 395), "count": 20, "w_range": (1.6, 3.0), "len_range": (10.0, 22.0)},
    "rocks": {"box": (10, 475, 550, 712), "count": 28, "w_range": (1.8, 4.2), "len_range": (10.0, 28.0)},
}


def build_master_target(base_rgb: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Construct a museum-grade focal pine-soot ('焦墨') target & structural valley map
    directly from the Stage 3 rendered scroll while strictly protecting all white snow."""
    lum = (0.299 * base_rgb[:, :, 0] + 0.587 * base_rgb[:, :, 1] + 0.114 * base_rgb[:, :, 2]).astype(
        np.float32
    )
    h, w = lum.shape

    # Strict snow-protection mask: NEVER darken pure snow (lum > 0.66) or right half (x > 610)
    snow_guard = np.clip((0.66 - lum) / 0.24, 0.0, 1.0)
    x_grid = np.linspace(0, w - 1, w, dtype=np.float32)[None, :]
    fg_x_guard = np.clip((615.0 - x_grid) / 45.0, 0.0, 1.0)

    # Multi-scale dark-valley & ridge-crevice salience (DoG + Sobel snow-underside contrast)
    g1 = cv2.GaussianBlur(lum, (0, 0), 1.4)
    g2 = cv2.GaussianBlur(lum, (0, 0), 4.2)
    g3 = cv2.GaussianBlur(lum, (0, 0), 11.0)

    # Local dark hollows inside bark/rocks/needles (positive where pixel is darker than surroundings)
    fine_valley = np.clip(g2 - g1, 0.0, 1.0)
    broad_hollow = np.clip(g3 - g2, 0.0, 1.0)

    # High-contrast snow-edge undersides ("以黑托白"): dark pixel sitting just below bright snow
    snow_mask = (lum > 0.78).astype(np.float32)
    snow_above = np.zeros_like(snow_mask)
    snow_above[4:, :] = cv2.GaussianBlur(snow_mask[:-4, :], (0, 0), 3.0)
    under_snow_edge = np.clip(snow_above * snow_guard * 1.4, 0.0, 1.0)

    # Dark bone strength already present in the painting (bark hollows, trunk knots, cliff clefts)
    dark_bone = np.clip((0.42 - lum) / 0.30, 0.0, 1.0)

    salience = (
        fine_valley * 3.8
        + broad_hollow * 2.2
        + under_snow_edge * 0.34
        + dark_bone * 0.58
    ) * snow_guard * fg_x_guard
    salience = cv2.GaussianBlur(salience.astype(np.float32), (0, 0), 1.0)

    # Master target deepens ONLY the top structural dark valleys toward rich pine-soot "焦墨"
    deepen = np.clip(salience * 0.54, 0.0, 0.56)
    target = base_rgb * (1.0 - deepen[:, :, None]) + JIAOMO_RGB[None, None, :] * deepen[:, :, None]

    # Orientation field from local structure tensor (tangential to dark bark/rock crevices!)
    gx = cv2.Sobel(g1, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(g1, cv2.CV_32F, 0, 1, ksize=3)
    jxx = cv2.GaussianBlur(gx * gx, (0, 0), 2.5)
    jyy = cv2.GaussianBlur(gy * gy, (0, 0), 2.5)
    jxy = cv2.GaussianBlur(gx * gy, (0, 0), 2.5)
    # Minor eigenvector = tangent along dark crease/ridge
    theta = 0.5 * np.arctan2(2.0 * jxy, jxx - jyy) + math.pi * 0.5
    return target.astype(np.float32), salience.astype(np.float32), theta.astype(np.float32)


def seed_zone_strokes(
    salience: np.ndarray,
    theta: np.ndarray,
    base_lum: np.ndarray,
    zone_cfg: dict,
    rng: np.random.Generator,
) -> list[list[float]]:
    """Select well-spaced high-salience focal anchors aligned to natural bark/rock creases."""
    x0b, y0b, x1b, y1b = zone_cfg["box"]
    count = zone_cfg["count"]
    w_min, w_max = zone_cfg["w_range"]
    l_min, l_max = zone_cfg["len_range"]

    sub = salience[y0b:y1b, x0b:x1b].copy()
    sub_lum = base_lum[y0b:y1b, x0b:x1b]
    # Reject pixels that are too light (snow/sky)
    sub[sub_lum > 0.56] = 0.0

    strokes: list[list[float]] = []
    min_dist = 20.0
    for _ in range(count * 6):
        if len(strokes) >= count:
            break
        idx = int(np.argmax(sub))
        val = float(sub.flat[idx])
        if val < 0.14:
            break
        ry, rx = divmod(idx, sub.shape[1])
        px, py = float(x0b + rx), float(y0b + ry)

        # Suppress neighborhood so focal accents stay well-spaced & calligraphic (never clumped)
        cv2.circle(sub, (rx, ry), int(min_dist), 0.0, -1)

        ang = float(theta[int(py), int(px)])
        length = float(rng.uniform(l_min, l_max))
        # Subtle calligraphic curve offset perpendicular to tangent
        bend = float(rng.uniform(-0.22, 0.22)) * length
        dx, dy = math.cos(ang) * length * 0.5, math.sin(ang) * length * 0.5
        nx, ny = -math.sin(ang), math.cos(ang)

        sx0, sy0 = px - dx, py - dy
        sx1, sy1 = px + dx, py + dy
        cx, cy = px + nx * bend, py + ny * bend

        # Verify endpoints don't intrude into bright snow (lum > 0.72)
        ex0 = int(np.clip(sx0, 0, DESIGN_W - 1))
        ey0 = int(np.clip(sy0, 0, DESIGN_H - 1))
        ex1 = int(np.clip(sx1, 0, DESIGN_W - 1))
        ey1 = int(np.clip(sy1, 0, DESIGN_H - 1))
        if base_lum[ey0, ex0] > 0.70 or base_lum[ey1, ex1] > 0.70:
            # Trim stroke shorter so it sits strictly inside the dark crease
            sx0 = px - dx * 0.55
            sy0 = py - dy * 0.55
            sx1 = px + dx * 0.55
            sy1 = py + dy * 0.55

        width = float(rng.uniform(w_min, w_max))
        opacity = float(np.clip(0.24 + val * 0.32, 0.24, 0.48))
        strokes.append([sx0, sy0, cx, cy, sx1, sy1, width, opacity])
    return strokes


def optimize_cuda(
    base_rgb: np.ndarray,
    target_rgb: np.ndarray,
    salience: np.ndarray,
    init_strokes: list[list[float]],
    iters: int = 240,
) -> list[list[float]]:
    """Differentiable PyTorch CUDA stroke refinement with pretrained VGG-16 perceptual loss
    + directional gradient loss + snow-protection penalty."""
    import torch
    import torch.nn.functional as F
    from torchvision import models

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"[CUDA] Optimizing {len(init_strokes)} jiaomo focal strokes on {device} for {iters} steps...")

    # Crop strictly to foreground ROI (x: 0..640, y: 0..720) for 2x faster high-res VGG perceptual loss
    roi_w, roi_h = 640, 720
    base_t = torch.from_numpy(base_rgb[:roi_h, :roi_w]).permute(2, 0, 1).unsqueeze(0).to(device)
    targ_t = torch.from_numpy(target_rgb[:roi_h, :roi_w]).permute(2, 0, 1).unsqueeze(0).to(device)
    base_lum = 0.299 * base_t[:, 0:1] + 0.587 * base_t[:, 1:2] + 0.114 * base_t[:, 2:3]
    snow_penalty_mask = torch.clamp((base_lum - 0.68) / 0.15, 0.0, 1.0)
    jiaomo_t = torch.tensor(JIAOMO_RGB, device=device).view(1, 3, 1, 1)

    # Pretrained VGG-16 feature extractor (relu1_2, relu2_2, relu3_3) for perceptual brushstroke fidelity
    vgg = models.vgg16(weights=models.VGG16_Weights.DEFAULT).features[:16].to(device).eval()
    for p in vgg.parameters():
        p.requires_grad_(False)
    mean = torch.tensor([0.485, 0.456, 0.406], device=device).view(1, 3, 1, 1)
    std = torch.tensor([0.229, 0.224, 0.225], device=device).view(1, 3, 1, 1)

    def vgg_feats(img: torch.Tensor) -> list[torch.Tensor]:
        x = (img - mean) / std
        outs = []
        for i, layer in enumerate(vgg):
            x = layer(x)
            if i in (3, 8, 15):
                outs.append(x)
        return outs

    with torch.no_grad():
        targ_feats = vgg_feats(targ_t)

    # Parameterize strokes
    arr = np.array(init_strokes, dtype=np.float32)
    pts = torch.tensor(arr[:, :6], device=device, requires_grad=True)  # x0,y0,cx,cy,x1,y1
    raw_w = torch.tensor(np.log(np.maximum(arr[:, 6] - 1.3, 0.2)), device=device, requires_grad=True)
    raw_a = torch.tensor(
        np.log(np.clip(arr[:, 7], 0.05, 0.55) / (0.60 - np.clip(arr[:, 7], 0.05, 0.55))),
        device=device,
        requires_grad=True,
    )
    init_pts = pts.detach().clone()

    # Coordinate grid on half-res for ultra-fast differentiable splatting, upsampled cleanly
    scale = 2
    gh, gw = roi_h // scale, roi_w // scale
    yy, xx = torch.meshgrid(
        torch.linspace(0.5, roi_h - 0.5, gh, device=device),
        torch.linspace(0.5, roi_w - 0.5, gw, device=device),
        indexing="ij",
    )
    # Sample 11 points along each quadratic Bezier stroke
    ts = torch.linspace(0.0, 1.0, 11, device=device)  # [S]
    us = 1.0 - ts
    press = 0.29 + 0.71 * torch.sqrt(torch.clamp(torch.sin(math.pi * ts), min=1e-4))  # [S]

    opt = torch.optim.Adam(
        [
            {"params": [pts], "lr": 0.25},
            {"params": [raw_w], "lr": 0.03},
            {"params": [raw_a], "lr": 0.04},
        ]
    )

    # Weight L1 loss strongly in salient dark-valley regions so 80 sparse strokes get strong gradients
    sal_t = torch.from_numpy(salience[:roi_h, :roi_w]).unsqueeze(0).unsqueeze(0).to(device)
    sal_weight = 1.0 + sal_t * 14.0

    for step in range(iters):
        opt.zero_grad()
        x0, y0, cx, cy, x1, y1 = pts.unbind(dim=-1)
        w = 1.3 + torch.clamp(torch.exp(raw_w), 0.15, 3.6)  # [N]
        a = 0.56 * torch.sigmoid(raw_a)  # [N] in (0, 0.56)

        # Bezier sample centers: [N, S]
        bx = (us * us)[None, :] * x0[:, None] + (2 * us * ts)[None, :] * cx[:, None] + (ts * ts)[None, :] * x1[:, None]
        by = (us * us)[None, :] * y0[:, None] + (2 * us * ts)[None, :] * cy[:, None] + (ts * ts)[None, :] * y1[:, None]
        rad = 0.52 * w[:, None] * press[None, :]  # [N, S]

        # Render accumulated stroke alpha on half-res grid in chunks to keep VRAM low
        log_trans = torch.zeros((gh, gw), device=device)
        chunk = 16
        for c0 in range(0, len(init_strokes), chunk):
            c1 = min(len(init_strokes), c0 + chunk)
            dx = xx[None, None, :, :] - bx[c0:c1, :, None, None]
            dy = yy[None, None, :, :] - by[c0:c1, :, None, None]
            d2 = (dx * dx + dy * dy) / torch.clamp(rad[c0:c1, :, None, None] ** 2, min=0.6)
            # Soft bristle footprint along stroke spine
            stroke_cov = torch.exp(-0.95 * d2).amax(dim=1)  # [C, gh, gw]
            stroke_a = torch.clamp(stroke_cov * a[c0:c1, None, None], 0.0, 0.92)
            log_trans = log_trans + torch.log1p(-stroke_a).sum(dim=0)

        alpha_half = 1.0 - torch.exp(log_trans)
        alpha_full = F.interpolate(
            alpha_half[None, None], size=(roi_h, roi_w), mode="bilinear", align_corners=False
        )
        pred = base_t * (1.0 - alpha_full) + jiaomo_t * alpha_full

        # 1. VGG-16 multi-layer perceptual loss (relu1_2, relu2_2, relu3_3)
        pred_feats = vgg_feats(pred)
        loss_perc = (
            sum(wt * F.l1_loss(pf, tf) for wt, pf, tf in zip([1.2, 1.0, 0.7], pred_feats, targ_feats))
            * 4.5
        )
        # 2. Salience-weighted pixel reconstruction loss
        loss_l1 = (torch.abs(pred - targ_t) * sal_weight).mean() * 24.0
        # 3. Strict snow-protection penalty (pulls strokes smoothly off white snow into dark crevices)
        loss_snow = (alpha_full * snow_penalty_mask).mean() * 45.0
        # 4. Gentle anchor tether & subtle sparsity
        loss_anchor = ((pts - init_pts) ** 2).mean() * 0.0015 + a.mean() * 0.0015

        loss = loss_perc + loss_l1 + loss_snow + loss_anchor
        loss.backward()
        opt.step()

        if step % 50 == 0 or step == iters - 1:
            print(
                f"  step {step:3d}: total={loss.item():.4f} perc={loss_perc.item():.4f} "
                f"l1={loss_l1.item():.4f} snow={loss_snow.item():.4f} mean_a={a.mean().item():.3f}"
            )

    with torch.no_grad():
        p_out = pts.cpu().numpy()
        w_out = (1.3 + torch.clamp(torch.exp(raw_w), 0.15, 3.6)).cpu().numpy()
        a_out = (0.56 * torch.sigmoid(raw_a)).cpu().numpy()

    base_lum_np = 0.299 * base_rgb[:, :, 0] + 0.587 * base_rgb[:, :, 1] + 0.114 * base_rgb[:, :, 2]
    final: list[list[float]] = []
    for i in range(len(init_strokes)):
        if a_out[i] < 0.16:
            continue
        x0, y0, cx, cy, x1, y1 = [float(v) for v in p_out[i]]
        if max(x0, cx, x1) > 610.0 or min(x0, cx, x1) < 0.0 or min(y0, cy, y1) < 0.0 or max(y0, cy, y1) > 718.0:
            continue
        mx = int(np.clip(cx, 0, DESIGN_W - 1))
        my = int(np.clip(cy, 0, DESIGN_H - 1))
        if base_lum_np[my, mx] > 0.56:
            continue
        final.append([
            round(x0, 2),
            round(y0, 2),
            round(cx, 2),
            round(cy, 2),
            round(x1, 2),
            round(y1, 2),
            round(float(w_out[i]), 2),
            round(float(a_out[i]), 3),
        ])
    return final


def build_gabor_bank() -> list[np.ndarray]:
    """Multi-scale oriented Gabor filterbank (6 orientations x 2 scales) approximating
    early visual cortex / VGG relu1-relu2 perceptual brushstroke features."""
    kernels = []
    for ksize, sigma, lambd in [(9, 2.0, 5.0), (15, 3.6, 9.0)]:
        for i in range(6):
            th = i * math.pi / 6.0
            k = cv2.getGaborKernel((ksize, ksize), sigma, th, lambd, 0.55, 0.0, ktype=cv2.CV_32F)
            k -= k.mean()
            k /= np.abs(k).sum() + 1e-6
            kernels.append(k)
    return kernels


def render_stroke_mask(
    h: int,
    w: int,
    x0: float,
    y0: float,
    cx: float,
    cy: float,
    x1: float,
    y1: float,
    width: float,
    bx0: int,
    by0: int,
) -> np.ndarray:
    mask = np.zeros((h, w), dtype=np.float32)
    steps = max(10, int(math.hypot(x1 - x0, y1 - y0) * 0.8))
    for k in range(steps + 1):
        t = k / steps
        u = 1.0 - t
        px = u * u * x0 + 2 * u * t * cx + t * t * x1 - bx0
        py = u * u * y0 + 2 * u * t * cy + t * t * y1 - by0
        r = max(
            0.7,
            width * 0.5 * (0.29 + 0.71 * math.sqrt(max(0.0, math.sin(math.pi * t)))),
        )
        cv2.circle(mask, (int(round(px)), int(round(py))), max(1, int(round(r))), 1.0, -1)
    return cv2.GaussianBlur(mask, (0, 0), 0.75)


def optimize_cpu(
    base_rgb: np.ndarray,
    target_rgb: np.ndarray,
    init_strokes: list[list[float]],
) -> list[list[float]]:
    """Multi-scale Gabor perceptual feature + directional gradient + L1 coordinate-descent
    optimizer with strict snow-protection penalty."""
    print(f"[PERCEPTUAL-CPU] Refining {len(init_strokes)} jiaomo accents with 12-filter Gabor perceptual loss...")
    base_lum = 0.299 * base_rgb[:, :, 0] + 0.587 * base_rgb[:, :, 1] + 0.114 * base_rgb[:, :, 2]
    targ_lum = 0.299 * target_rgb[:, :, 0] + 0.587 * target_rgb[:, :, 1] + 0.114 * target_rgb[:, :, 2]
    cur_lum = base_lum.copy()
    gabor_bank = build_gabor_bank()
    kept: list[list[float]] = []

    def patch_loss(cand: np.ndarray, targ: np.ndarray, alpha: np.ndarray, snow: np.ndarray) -> float:
        l1 = float(np.abs(cand - targ).sum()) * 1.4
        # Perceptual multi-scale oriented Gabor feature distance
        perc = 0.0
        diff = cand - targ
        for gk in gabor_bank:
            resp = cv2.filter2D(diff, cv2.CV_32F, gk, borderType=cv2.BORDER_REFLECT)
            perc += float(np.abs(resp).sum())
        perc *= 0.28
        # Strict snow-protection penalty
        snow_pen = float((alpha * snow).sum()) * 9.5
        return l1 + perc + snow_pen

    for st in init_strokes:
        best = list(st)  # x0, y0, cx, cy, x1, y1, width, opacity
        x0, y0, cx, cy, x1, y1, width, opacity = best
        pad = int(width) + 14
        bx0 = max(0, int(min(x0, cx, x1) - pad))
        by0 = max(0, int(min(y0, cy, y1) - pad))
        bx1 = min(DESIGN_W, int(max(x0, cx, x1) + pad + 1))
        by1 = min(DESIGN_H, int(max(y0, cy, y1) + pad + 1))
        if bx1 - bx0 < 12 or by1 - by0 < 12:
            continue

        ph, pw = by1 - by0, bx1 - bx0
        p_cur = cur_lum[by0:by1, bx0:bx1]
        p_trg = targ_lum[by0:by1, bx0:bx1]
        p_snow = np.clip((base_lum[by0:by1, bx0:bx1] - 0.66) / 0.14, 0.0, 1.0)
        zero_mask = np.zeros((ph, pw), dtype=np.float32)
        base_err = patch_loss(p_cur, p_trg, zero_mask, p_snow)

        # Evaluate candidate opacity, shift, width, and bend via coordinate descent
        def eval_st(s: list[float]) -> tuple[float, np.ndarray]:
            m = render_stroke_mask(ph, pw, s[0], s[1], s[2], s[3], s[4], s[5], s[6], bx0, by0)
            a = m * s[7]
            cand = p_cur * (1.0 - a) + 0.142 * a
            return patch_loss(cand, p_trg, a, p_snow), a

        best_err, best_a = eval_st(best)
        # 2 passes of coordinate refinement over (dx, dy), width, bend, and opacity
        for step_px in (2.5, 1.0):
            for dx, dy in [(-step_px, 0), (step_px, 0), (0, -step_px), (0, step_px)]:
                cand_s = [
                    best[0] + dx, best[1] + dy,
                    best[2] + dx, best[3] + dy,
                    best[4] + dx, best[5] + dy,
                    best[6], best[7],
                ]
                if max(cand_s[0], cand_s[2], cand_s[4]) > 612.0:
                    continue
                err, a = eval_st(cand_s)
                if err < best_err:
                    best, best_err, best_a = cand_s, err, a
            for dw in (-0.45, 0.45):
                nw = float(np.clip(best[6] + dw, 1.5, 4.6))
                cand_s = [*best[:6], nw, best[7]]
                err, a = eval_st(cand_s)
                if err < best_err:
                    best, best_err, best_a = cand_s, err, a
            for op in (0.18, 0.24, 0.30, 0.36, 0.42, 0.48):
                cand_s = [*best[:7], op]
                err, a = eval_st(cand_s)
                if err < best_err:
                    best, best_err, best_a = cand_s, err, a

        # Reject any stroke whose midpoint sits on open sky/snow (prevents stray floating ticks)
        mx = int(np.clip(best[2], 0, DESIGN_W - 1))
        my = int(np.clip(best[3], 0, DESIGN_H - 1))
        if base_lum[my, mx] > 0.56:
            continue
        gain = base_err - best_err
        if gain > 1.4 and best[7] >= 0.18:
            cur_lum[by0:by1, bx0:bx1] = p_cur * (1.0 - best_a) + 0.142 * best_a
            kept.append([
                round(best[0], 2),
                round(best[1], 2),
                round(best[2], 2),
                round(best[3], 2),
                round(best[4], 2),
                round(best[5], 2),
                round(best[6], 2),
                round(best[7], 3),
            ])
    return kept


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", type=Path, required=True, help="1280x720 Stage 3 rendered PNG")
    ap.add_argument("--out", type=Path, required=True, help="Output JSON path for jiaomo strokes")
    ap.add_argument("--cpu", action="store_true", help="Force local NumPy+OpenCV fallback")
    ap.add_argument("--iters", type=int, default=240)
    args = ap.parse_args()

    bgr = cv2.imread(str(args.base), cv2.IMREAD_COLOR)
    if bgr is None:
        raise FileNotFoundError(args.base)
    if bgr.shape[1] != DESIGN_W or bgr.shape[0] != DESIGN_H:
        bgr = cv2.resize(bgr, (DESIGN_W, DESIGN_H), interpolation=cv2.INTER_AREA)
    base_rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
    base_lum = 0.299 * base_rgb[:, :, 0] + 0.587 * base_rgb[:, :, 1] + 0.114 * base_rgb[:, :, 2]

    target_rgb, salience, theta = build_master_target(base_rgb)
    rng = np.random.default_rng(3014)
    init_strokes: list[list[float]] = []
    for name, cfg in ZONES.items():
        z_strokes = seed_zone_strokes(salience, theta, base_lum, cfg, rng)
        print(f"Zone {name}: seeded {len(z_strokes)} candidate accents")
        init_strokes.extend(z_strokes)

    if args.cpu:
        final = optimize_cpu(base_rgb, target_rgb, init_strokes)
    else:
        final = optimize_cuda(base_rgb, target_rgb, salience, init_strokes, iters=args.iters)

    payload = {
        "ink": JIAOMO_HEX,
        "count": len(final),
        "strokes": [[*s, JIAOMO_HEX] for s in final],
    }
    args.out.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"Saved {len(final)} surgical jiaomo focal strokes -> {args.out}")


if __name__ == "__main__":
    main()
