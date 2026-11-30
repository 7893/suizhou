"""Search the snowfall parameters used by the Temple of Heaven shader on CUDA."""

import json

import torch


def fit_snow():
    device = torch.device("cuda")
    print(f"CUDA device: {torch.cuda.get_device_name(device)}", flush=True)
    generator = torch.Generator(device=device).manual_seed(3014)

    # Grid scale, probability of an occupied cell, brush radius, pigment opacity,
    # fall speed, quiet drift, extra gust speed and vertical brush elongation.
    lower = torch.tensor(
        [[30, .016, .047, .24, .11, .010, .043, .19],
         [56, .023, .034, .13, .060, .005, .027, .29]],
        device=device,
    )
    upper = torch.tensor(
        [[40, .040, .097, .43, .18, .041, .127, .58],
         [77, .060, .077, .30, .101, .025, .083, .77]],
        device=device,
    )
    population = 131_072
    candidates = lower + torch.rand(
        (population, 2, 8), device=device, generator=generator
    ) * (upper - lower)
    grid, density, radius, opacity, fall, drift, surge, stretch = candidates.unbind(-1)
    # Sample a full gust and the radius variation that each painted flake uses.
    gust = (.5 + .5 * torch.linspace(0, 2 * torch.pi, 24, device=device).sin()).square()
    lean = (drift[..., None] + surge[..., None] * gust) / fall[..., None]
    scale = torch.linspace(.64, 1.32, 12, device=device)
    radius_px = 900 * radius[..., None] * scale / grid[..., None]
    length_px = radius_px[..., None] * (1 + stretch[..., None, None] * gust)
    aspect = torch.tensor([16 / 9, 390 / 844], device=device)
    flakes = (grid.square() * density * .76)[..., None] * aspect
    ink_area = torch.pi * radius_px.mean(-1) * length_px.mean(dim=(-2, -1))
    contrast = ink_area * opacity * flakes[..., 0] / (1600 * 900)
    targets = {
        "light": ([32, 168], [.24, .37], [.23, .39], [0.00011, 0.00014]),
        "balanced": ([42, 235], [.33, .51], [.30, .50], [0.00017, 0.00022]),
        "wind": ([47, 268], [.49, .66], [.39, .61], [0.00020, 0.00026]),
    }

    def error(actual, target):
        return (actual / torch.as_tensor(target, device=device) - 1).square()

    profiles = {}
    for name, (count, mean_lean, gust_lean, coverage) in targets.items():
        loss = (
            error(flakes[..., 0], count)
            + .5 * error(flakes[..., 1], [count[0] * .26, count[1] * .26])
            + error(radius_px.mean(-1), [1.65, .78])
            + error(lean.mean(-1), mean_lean)
            + error((surge / fall), gust_lean)
            + .8 * error(contrast, coverage)
            + .5 * error(fall, [.145, .078])
            + .5 * error(length_px.amax(dim=(-2, -1)), [3.1, 1.65])
        ).sum(-1)
        best = int(loss.argmin())
        profiles[name] = [
            [round(value, 4) for value in layer]
            for layer in candidates[best].tolist()
        ]
        desktop, mobile = flakes[best].transpose(0, 1).round().int().tolist()
        print(f"{name}: about {desktop} flakes wide, {mobile} narrow", flush=True)

    print(f"Compared {population:,} two-depth parameter sets.", flush=True)
    print("SNOW_PRESETS=" + json.dumps(profiles, separators=(",", ":")), flush=True)


if __name__ == "__main__":
    fit_snow()
