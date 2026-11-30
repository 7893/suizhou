"""Fit scalable ink-wash contours to the approved painting, once, offline.

Usage: python3 scripts/fit-tiantan.py /path/to/approved.png
Requires Pillow, NumPy, and OpenCV. The painter reads the resulting contours;
the source painting is never part of the browser build.
"""

import argparse
import base64
from pathlib import Path

import cv2
import numpy as np
from PIL import Image


WIDTH, HEIGHT = 1280, 720
ROOT = Path(__file__).resolve().parents[1]
PAPER = (238, 214, 188)
PAPER_EDGE = (232, 204, 171)
INK = (43, 40, 37)
SNOW = (253, 245, 229)
RED = (170, 94, 66)
LUMINANCE = np.array([0.23, 0.64, 0.13], dtype=np.float32)
INK_LEVELS = (
    .014, .029, .047, .069, .094, .124, .16, .206, .26, .323, .39,
    .46, .532, .604, .677, .745, .81, .87, .93, .975,
)
SNOW_LEVELS = (.035, .075, .13, .2, .29, .41, .56, .73, .9)
RED_LEVELS = (.025, .07, .135, .218, .32, .44, .58)


def smoothstep(start, end, values):
    t = np.clip((values - start) / (end - start), 0, 1)
    return t * t * (3 - 2 * t)


def css(color):
    return "#" + "".join(f"{component:02x}" for component in color)


def paper_at(x, y):
    # Solve for the radius of the same off-centre Canvas radial gradient.
    dx, dy = (x - .47) * WIDTH, (y - .38) * HEIGHT
    cx, cy = .03 * WIDTH, .12 * HEIGHT
    rr = (.75 * WIDTH) ** 2 - cx * cx - cy * cy
    dot = dx * cx + dy * cy
    t = (-dot + np.sqrt(dot * dot + rr * (dx * dx + dy * dy))) / rr
    return np.array(PAPER) + np.clip(t, 0, 1)[..., None] * (
        np.array(PAPER_EDGE) - PAPER
    )


def pigments(image, paper, x, y):
    light = image @ LUMINANCE
    paper_light = paper @ LUMINANCE
    ink, snow, red = (np.array(rgb) for rgb in (INK, SNOW, RED))
    ink_light, snow_light, red_light = (rgb @ LUMINANCE for rgb in (ink, snow, red))
    dark_range = paper_light - ink_light
    grey = np.maximum(0, (paper_light - light) / dark_range)
    neutral = paper + (ink - paper) * grey[..., None]
    red_neutral = paper + (ink - paper) * (
        (paper_light - red_light) / dark_range
    )[..., None]
    tint = red - red_neutral
    red_mask = smoothstep(.713, .77, x) * smoothstep(.47, .53, y) * (
        1 - smoothstep(.736, .803, y)
    )
    red_alpha = np.clip(np.sum((image - neutral) * tint, axis=2) / np.sum(tint * tint, axis=2), 0, .68)
    red_alpha = red_alpha * red_mask * smoothstep(.062, .15, grey)
    underlight = (light - red_alpha * red_light) / (1 - red_alpha)
    dark = np.clip((paper_light - underlight) / dark_range, 0, .994)
    snow = np.clip((underlight - paper_light) / (snow_light - paper_light), 0, .98)
    return dark, snow, red_alpha


def split_pigment(alpha, weight):
    # Splitting optical density lets two feathered masks rejoin at equal opacity.
    return 1 - (1 - alpha) ** weight


def write_varint(data, value):
    while value >= 128:
        data.append((value & 127) | 128)
        value >>= 7
    data.append(value)


def path_data(contours, tolerance, min_area):
    paths = bytearray()
    for contour in contours:
        if cv2.contourArea(contour) < min_area:
            continue
        points = cv2.approxPolyDP(contour, tolerance, True).reshape(-1, 2)
        if len(points) < 3:
            continue
        write_varint(paths, len(points))
        write_varint(paths, int(points[0, 0]))
        write_varint(paths, int(points[0, 1]))
        for dx, dy in np.diff(points, axis=0).tolist():
            if -5 <= dx <= 5 and -5 <= dy <= 5:
                paths.append((dx + 5) * 11 + dy + 5)
            else:
                paths.append(255)
                write_varint(paths, 2 * abs(dx) - (dx < 0))
                write_varint(paths, 2 * abs(dy) - (dy < 0))
    return base64.b64encode(paths).decode("ascii")


def washes(alpha, levels, color, tolerance, min_area):
    result = []
    previous = 0
    for index, level in enumerate(levels):
        # Place the isocontour halfway between successive representable tones.
        mask = np.uint8(alpha >= (previous + level) * .5)
        contours, _ = cv2.findContours(mask, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
        path = path_data(contours, tolerance, min_area if index > 2 else min_area * 2.4)
        if path:
            opacity = (level - previous) / (1 - previous)
            result.append((css(color), opacity, path))
        previous = level
    return result


def fit(source):
    image = Image.open(source).convert("RGB").resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS)
    rgb = np.asarray(image, dtype=np.float32)
    y, x = np.meshgrid(
        np.linspace(0, 1, HEIGHT, dtype=np.float32),
        np.linspace(0, 1, WIDTH, dtype=np.float32),
        indexing="ij",
    )
    # Keep the finest structure in the trees and roofs. Soft sky needs only broad washes.
    low = cv2.GaussianBlur(rgb, (0, 0), 2.5)
    high = cv2.GaussianBlur(rgb, (0, 0), .60)
    paper = paper_at(x, y)
    detail = smoothstep(5, 35, ((paper - low) @ LUMINANCE))[..., None]
    image = low + (high - low) * detail
    dark, snow, red = pigments(image, paper, x, y)
    # The foreground mask must contain whole cypress branches so a portrait
    # layout can move the trees without leaving a second silhouette behind.
    left_edge = np.interp(y, [0, .15, .35, .59, .73, 1], [.452, .51, .51, .523, .495, .639])
    near = 1 - smoothstep(left_edge - .038, left_edge + .066, x)
    city = smoothstep(.54, .69, x) * smoothstep(.35, .49, y) * (
        1 - smoothstep(.777, .889, y)
    ) * (1 - near)
    far = 1 - near - city
    names = (("far", far, .78, 6), ("city", city, .58, 2.1), ("foreground", near, .54, 1.95))
    result = {
        name: (
            washes(split_pigment(dark, weight), INK_LEVELS, INK, tolerance, min_area)
            + washes(split_pigment(snow, weight), SNOW_LEVELS, SNOW, tolerance + .13, min_area * 1.7)
        )
        for name, weight, tolerance, min_area in names
    }
    result["city"] += washes(red, RED_LEVELS, RED, .56, 2)
    return result


def emit(layers, target):
    content = [
        "// Generated by scripts/fit-tiantan.py. Each wash is a color, opacity, and packed vector contours.\n",
        f"export const drawingWidth = {WIDTH};\nexport const drawingHeight = {HEIGHT};\n",
        f'export const paperTones = ["{css(PAPER)}", "{css(PAPER_EDGE)}"] as const;\n',
        "export const inkWashes = {\n",
    ]
    for name, washes_ in layers.items():
        content.append(f"\t{name}: [\n")
        for color, opacity, path in washes_:
            opacity_text = f"{opacity:.6f}".rstrip("0").rstrip(".")
            row = f'\t\t["{color}", {opacity_text}, "{path}"],'
            if len(row) + 2 <= 80:
                content.append(row + "\n")
            else:
                content.append(
                    f'\t\t[\n\t\t\t"{color}",\n\t\t\t{opacity_text},\n'
                    f'\t\t\t"{path}",\n\t\t],\n'
                )
        content.append("\t],\n")
    content.append("} as const;\n")
    target.write_text("".join(content), encoding="utf-8")
    for name, washes_ in layers.items():
        print(f"{name}: {len(washes_)} washes, {sum(len(p) for _, _, p in washes_):,} path characters")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("--output", type=Path, default=ROOT / "src/scenes/beijing/ink-data.ts")
    args = parser.parse_args()
    emit(fit(args.source), args.output)
