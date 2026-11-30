"""Fit the locally authored cypress and snow-rock washes for the Temple scroll.

Run in Colab or locally with Pillow, NumPy, OpenCV and PyTorch:
    python fit-tiantan-foreground.py approved.png canvas.png foreground-data.ts

The painting and a text-free Canvas rendering can be full width or left crops.
Both are work inputs. The output contains only mutually masked vector washes.
"""

import argparse
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
import torch

from ink_contours import pack_contours


DESIGN_SIZE = (1280, 720)
CROP = (0, 0, 660, 720)
INK = (44, 40, 34)
SNOW = (252, 241, 219)
LUMA = np.array([.23, .64, .13], dtype=np.float32)
INK_LEVELS = (.026, .058, .094, .136, .182, .233, .288, .344, .403)
SNOW_LEVELS = (.04, .087, .145, .215, .3, .395, .49, .58)

# These paths flank the central trunks and follow the angled stone ledges.
# The last value is the approximate, feathered reach of the brush in design units.
TRUNK_SHADOW = (
    ([(94, 510), (111, 466), (130, 415), (148, 381), (180, 337), (202, 300), (217, 253), (236, 220), (249, 189)], 29),
    ([(260, 508), (295, 455), (313, 413), (333, 379), (377, 365), (408, 363)], 20),
)
TRUNK_LIGHT = (
    ([(134, 506), (152, 458), (165, 419), (187, 366), (208, 315), (230, 285), (249, 225), (264, 177)], 15),
    ([(277, 506), (316, 444), (333, 395), (366, 374)], 12),
)
STONE_SHADOW = (
    ([(7, 569), (46, 546), (97, 530), (153, 530), (206, 542), (268, 546), (308, 565)], 25),
    ([(7, 637), (96, 613), (147, 598), (223, 598), (287, 611), (334, 635)], 23),
    ([(59, 718), (142, 689), (204, 669), (261, 646), (322, 658), (366, 681)], 28),
    ([(423, 621), (473, 613), (515, 618), (553, 645)], 17),
    ([(450, 714), (509, 694), (552, 688), (604, 703)], 23),
)
SNOW_CAPS = (
    ([(13, 538), (60, 514), (118, 514), (175, 521), (241, 526), (294, 528), (343, 555)], 15),
    ([(5, 596), (66, 593), (134, 581), (188, 574), (251, 585), (293, 596), (344, 612)], 13),
    ([(89, 665), (146, 651), (215, 640), (257, 627), (329, 646), (354, 653)], 11),
    ([(397, 607), (441, 605), (479, 598), (524, 608), (548, 620)], 12),
)


def load(path):
    image = Image.open(path).convert("RGB")
    if image.size != (CROP[2], CROP[3]):
        image = image.resize(DESIGN_SIZE, Image.Resampling.LANCZOS).crop(CROP)
    return np.asarray(image, dtype=np.float32) / 255


def smooth(start, end, values):
    t = ((values - start) / (end - start)).clamp(0, 1)
    return t * t * (3 - 2 * t)


def brush_field(pos, paths):
    field = torch.zeros_like(pos[..., 0])
    for points, reach in paths:
        for a, b in zip(points, points[1:]):
            a = pos.new_tensor(a)
            v = pos.new_tensor(b) - a
            t = ((pos - a) * v).sum(dim=-1) / (v @ v)
            closest = a + t.clamp(0, 1)[..., None] * v
            dist = (pos - closest).square().sum(dim=-1).sqrt() / reach
            field = torch.maximum(field, 1 - smooth(.23, 1.24, dist))
    return field


def fit_fields(approved, rendered):
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    if device.type == "cpu":
        torch.set_num_threads(4)
    name = torch.cuda.get_device_name(device) if device.type == "cuda" else "CPU"
    print(f"Fitting cypress and stone washes on {name}", flush=True)

    target = torch.as_tensor(approved @ LUMA, device=device)
    base = torch.as_tensor(rendered @ LUMA, device=device)
    grain = target - torch.as_tensor(
        cv2.GaussianBlur(approved @ LUMA, (0, 0), 2.7), device=device
    )
    y, x = torch.meshgrid(
        torch.arange(target.shape[0], dtype=torch.float32, device=device) + .5,
        torch.arange(target.shape[1], dtype=torch.float32, device=device) + .5,
        indexing="ij",
    )
    xy = torch.stack((x, y), dim=-1)
    dark_wood = brush_field(xy, TRUNK_SHADOW)
    light_wood = brush_field(xy, TRUNK_LIGHT)
    dark_stone = brush_field(xy, STONE_SHADOW)
    light_snow = brush_field(xy, SNOW_CAPS)

    # Restrain dark ink to actual wood or rock pigment. Bright edges follow
    # existing breaks in the bark and the snow line, where paper should show.
    ink_support = (1 - smooth(.43, .73, target)) * smooth(.15, .29, base)
    wood_light = smooth(.44, .68, target) * smooth(.1, .36, 0.27 + grain * 4)
    stone_dark = dark_stone * ink_support * (1 - .42 * smooth(.62, .78, target))
    wood_dark = dark_wood * ink_support
    bark_gaps = light_wood * wood_light * smooth(.37, .58, base)
    snow_plate = light_snow * smooth(.69, .85, target) * smooth(.54, .72, base)

    ink_luma = float(np.array(INK, dtype=np.float32) @ LUMA / 255)
    snow_luma = float(np.array(SNOW, dtype=np.float32) @ LUMA / 255)
    dark_masks = torch.stack((wood_dark, stone_dark))
    light_masks = torch.stack((bark_gaps, snow_plate))
    working = torch.maximum(dark_masks.amax(0), light_masks.amax(0)) > .03

    # The target adds modest contrast to the approved composition. Fit the
    # pigment opacities, so every change remains a restorable wash or paper gap.
    intended = base - wood_dark * .079 - stone_dark * .099 + bark_gaps * .049 + snow_plate * .062
    intended += (target - base).clamp(-.045, .045) * working * .27
    strengths = torch.tensor((.22, .25, .24, .34), device=device, requires_grad=True)
    fit = torch.optim.Adam([strengths], lr=.025)
    for _ in range(72):
        fit.zero_grad()
        ink = (dark_masks * strengths[:2, None, None]).sum(0).clamp(0, .42)
        white = (light_masks * strengths[2:, None, None]).sum(0).clamp(0, .62)
        under = base + (ink_luma - base) * ink
        painted = under + (snow_luma - under) * white
        error = (painted - intended)[working].square().mean()
        error.backward()
        fit.step()
        with torch.no_grad():
            strengths.clamp_(.04, .49)
    with torch.no_grad():
        ink = (dark_masks * strengths[:2, None, None]).sum(0).clamp(0, .42)
        white = (light_masks * strengths[2:, None, None]).sum(0).clamp(0, .62)
        under = base + (ink_luma - base) * ink
        painted = under + (snow_luma - under) * white
        changed = torch.abs(painted - base) >= .035
        print(f"Design pixels with at least nine brightness levels of change: {int(changed.sum())}", flush=True)
        return ink.cpu().numpy(), white.cpu().numpy()


def emit(ink, snow, output):
    lines = [
        "// Generated by scripts/fit-tiantan-foreground.py.",
        "// Each row is pigment, opacity, and packed contour coordinates.",
        "export const foregroundAccents = [",
    ]
    for field, levels, color in ((ink, INK_LEVELS, INK), (snow, SNOW_LEVELS, SNOW)):
        previous = 0
        for level in levels:
            mask = np.uint8(field >= (previous + level) * .5)
            path = pack_contours(mask, tolerance=.57, min_area=2.6)
            opacity = f"{(level - previous) / (1 - previous):.6f}".rstrip("0").rstrip(".")
            previous = level
            if not path:
                continue
            css = "#" + "".join(f"{value:02x}" for value in color)
            row = f'\t["{css}", {opacity}, "{path}"],'
            if len(row) + 1 <= 80:
                lines.append(row)
            else:
                lines.extend(["\t[", f'\t\t"{css}",', f"\t\t{opacity},", f'\t\t"{path}",', "\t],"])
    lines.extend(["] as const;", ""])
    output.write_text("\n".join(lines), encoding="utf-8")
    print(f"Packed {len(lines)} lines of foreground parameters", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("approved", type=Path)
    parser.add_argument("canvas", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    emit(*fit_fields(load(args.approved), load(args.canvas)), args.output)
