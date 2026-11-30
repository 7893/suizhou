"""Fit translucent eave and tile brush strokes on a Colab runtime.

Inputs: approved painting and a matching Canvas rendering without type.
The script accepts complete frames or the matching roof crops (214 × 147).
Output: the code-only brush parameters for src/scenes/beijing/roof-data.ts.
"""

import argparse
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image
import torch


# The crop and strokes are in the 1280 × 720 design space of ink-data.ts.
DESIGN_SIZE = (1280, 720)
ROOF_BOX = (910, 328, 1124, 475)
CROP_ORIGIN = ROOF_BOX[:2]
DARK = "#51483e"
SNOW = "#faf0dd"
TIERS = (
    # Each tier has a snow lip, a dark lower eave, and a small fan of tile seams.
    {
        "snow": (978, 389, 1019, 371, 1062, 389),
        "ink": (975, 399, 1018, 382, 1066, 398),
        "ribs": (1019, 384, 975, 396, 1067, 395, -10),
    },
    {
        "snow": (961, 420, 1020, 402, 1080, 417),
        "ink": (960, 432, 1019, 409, 1081, 428),
        "ribs": (1018, 413, 961, 426, 1077, 425, -12),
    },
    {
        "snow": (952, 443, 1023, 428, 1090, 440),
        "ink": (948, 455, 1021, 430, 1095, 452),
        "ribs": (1020, 439, 950, 452, 1090, 450, -12),
    },
)


def make_strokes():
    curves = []
    for tier in TIERS:
        curves.extend([
            (*tier["snow"], 1.6, 1),
            (*tier["ink"], 1.8, 0),
        ])
        cx, cy, lx, ly, rx, ry, rise = tier["ribs"]
        for t in np.linspace(.06, .94, 17):
            bottom_x = lx + (rx - lx) * t
            bottom_y = ly + (ry - ly) * t + rise * (4 * t * (1 - t))
            top_x = cx + (bottom_x - cx) * .73
            top_y = cy + (bottom_y - cy) * .39 - 3.2
            curves.append((
                top_x, top_y,
                (top_x + bottom_x) * .5, (top_y + bottom_y) * .5 - .45,
                bottom_x, bottom_y, .82, 0,
            ))
    return curves


def parse_color(color):
    return np.asarray([int(color[i:i + 2], 16) for i in [1, 3, 5]], dtype=np.float32)


def load_crop(path):
    image = Image.open(path).convert("RGB")
    crop_size = (ROOF_BOX[2] - ROOF_BOX[0], ROOF_BOX[3] - ROOF_BOX[1])
    if image.size != crop_size:
        image = image.resize(DESIGN_SIZE, Image.Resampling.LANCZOS).crop(ROOF_BOX)
    return np.asarray(image, dtype=np.float32)


def fit(target_path, base_path, output):
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    target = load_crop(target_path)
    base = load_crop(base_path)
    x0, y0 = CROP_ORIGIN
    steps = 115
    if device.type == "cuda":
        print(torch.cuda.get_device_name(device), flush=True)
    else:
        torch.set_num_threads(4)
        # Keep the same roof samples while skipping empty rows around the fit.
        x0, y0 = 946, 371
        region = np.s_[y0 - CROP_ORIGIN[1]:457 - CROP_ORIGIN[1],
                       x0 - CROP_ORIGIN[0]:1099 - CROP_ORIGIN[0]]
        target, base = target[region], base[region]
        steps = 85
        print("CPU, restricted to the roof fit region", flush=True)
    height, width = base.shape[:2]
    target_rgb = torch.tensor(target / 255, device=device)
    base_rgb = torch.tensor(base / 255, device=device)
    contrast = torch.tensor(np.stack([parse_color(DARK), parse_color(SNOW)]) / 255, device=device)
    shade = torch.tensor([.23, .64, .13], device=device)
    base_shade = base_rgb @ shade
    target_shade = target_rgb @ shade
    initial = torch.tensor(make_strokes(), dtype=torch.float32, device=device)
    colors = contrast[initial[:, 7].long()]
    strokes = initial[:, :6].reshape(-1, 3, 2)
    nominal_width = initial[:, 6]
    ink_delta = (colors @ shade)[:, None, None] - base_shade
    start_alpha = torch.full((len(strokes),), -2.3, device=device, requires_grad=True)
    shift = torch.zeros_like(strokes, requires_grad=True)
    size = torch.zeros_like(nominal_width, requires_grad=True)
    optimizer = torch.optim.Adam([
        {"params": [shift], "lr": .07},
        {"params": [size, start_alpha], "lr": .10},
    ])
    y, x = torch.meshgrid(
        torch.arange(height, dtype=torch.float32, device=device) + y0 + .5,
        torch.arange(width, dtype=torch.float32, device=device) + x0 + .5,
        indexing="ij",
    )
    pos = torch.stack((x, y), dim=-1)[None, ...]
    holdout = ((x.long() * 3 + y.long() * 7) % 11) == 0
    # Emphasise eave edges over the uneditable composition around the crop.
    study = (x >= 946) & (x <= 1098) & (y >= 371) & (y <= 456)
    active = study & ~holdout
    goal = base_shade + (target_shade - base_shade) * .91

    def draw():
        limit = torch.tensor([3.3, 4.5], device=device)
        curves = strokes + torch.tanh(shift) * limit
        width = nominal_width * (.70 + .64 * torch.sigmoid(size))
        opacity = .47 * torch.sigmoid(start_alpha)
        begin, control, end = [curves[:, i, None, None, :] for i in range(3)]
        chord = end - begin
        t = ((pos - begin) * chord).sum(dim=-1) / chord.square().sum(dim=-1)
        along = t.clamp(0, 1)[..., None]
        # Refine the projection twice; a chord-only projection misses a curved eave.
        for _ in range(2):
            u = 1 - along
            center = u.square() * begin + 2 * u * along * control + along.square() * end
            tangent = 2 * (u * (control - begin) + along * (end - control))
            correction = ((pos - center) * tangent).sum(dim=-1, keepdim=True) / tangent.square().sum(dim=-1, keepdim=True).clamp_min(.01)
            along = (along + correction).clamp(0, 1)
        u = 1 - along
        center = u.square() * begin + 2 * u * along * control + along.square() * end
        distance = ((pos - center).square().sum(dim=-1) + .0001).sqrt()
        pressure = .29 + .71 * torch.sin(math.pi * along[..., 0]).clamp_min(.001).sqrt()
        coverage = torch.sigmoid(4.6 * (width[:, None, None] * pressure / 2 - distance))
        mask = opacity[:, None, None] * coverage
        return base_shade + (ink_delta * mask).sum(dim=0), curves, width, opacity

    for step in range(steps):
        optimizer.zero_grad()
        sketch, curves, width, opacity = draw()
        residual = (sketch - goal)[active]
        data_loss = (residual.square() + .0001).sqrt().mean()
        loss = data_loss + .00028 * torch.tanh(shift).square().mean() + .00024 * opacity.mean()
        loss.backward()
        optimizer.step()
        if step == 0 or (step + 1) % 20 == 0 or step + 1 == steps:
            print(f"Step {step + 1}: mean held-out difference {float((sketch[study & holdout] - target_shade[study & holdout]).abs().mean().detach() * 255):.3f}", flush=True)

    with torch.no_grad():
        result, curves, width, opacities = draw()
        before = (base_shade[study & holdout] - target_shade[study & holdout]).abs().mean() * 255
        after = (result[study & holdout] - target_shade[study & holdout]).abs().mean() * 255
        print(f"Held-out roof samples: {before.item():.3f} → {after.item():.3f}", flush=True)
        if after >= before:
            raise RuntimeError("The fitted strokes did not improve the held-out samples.")
        rows = []
        for curve, width_, alpha, tone in zip(
            curves.reshape(-1, 6).cpu().tolist(),
            width.cpu().tolist(),
            opacities.cpu().tolist(),
            initial[:, 7].cpu().tolist(),
        ):
            if alpha >= .018:
                rows.append((*[round(value, 2) for value in curve], round(width_, 2),
                             round(alpha, 3), (DARK, SNOW)[int(tone)]))
        print(f"Selected {len(rows)} curved strokes", flush=True)
        lines = [
            "// Fitted with scripts/fit-tiantan-roof.py; x/y coordinates match ink-data.ts.",
            "// Each row is a quadratic curve, then brush width, opacity and pigment.",
            "export const roofStrokes = [",
            *["\t" + json.dumps(row, ensure_ascii=False) + "," for row in rows],
            "] as const;",
            "",
        ]
        output.write_text("\n".join(lines), encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("target", type=Path)
    parser.add_argument("base", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    fit(args.target, args.base, args.output)
