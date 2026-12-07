import { daylightPigments } from "./pigments.ts";

export type Stroke = readonly [
	x0: number,
	y0: number,
	cx: number,
	cy: number,
	x1: number,
	y1: number,
	width: number,
	opacity: number,
	ink: string,
];

export type BrushMode = "wet" | "bristle" | "dryBrush";

function strokeHash(a: number, b: number) {
	const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
	return v - Math.floor(v);
}

function isSnowPigment(hex: string) {
	return (
		hex === "#f9eed8" ||
		hex === "#fdf5e5" ||
		hex === "#fcf1db" ||
		hex === "#faf0dd" ||
		hex === "#f8fafb" ||
		hex === "#e7ecef"
	);
}

function paintWetRibbon(
	ctx: CanvasRenderingContext2D,
	x0: number,
	y0: number,
	cx: number,
	cy: number,
	x1: number,
	y1: number,
	width: number,
	opacity: number,
	color: string,
	roughness: number,
	seed: number,
) {
	const steps = Math.max(6, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2));
	const upper: [number, number][] = [];
	const lower: [number, number][] = [];
	for (let step = 0; step <= steps; step++) {
		const t = step / steps;
		const u = 1 - t;
		const x = u * u * x0 + 2 * u * t * cx + t * t * x1;
		const y = u * u * y0 + 2 * u * t * cy + t * t * y1;
		const dx = u * (cx - x0) + t * (x1 - cx);
		const dy = u * (cy - y0) + t * (y1 - cy);
		const invLen = 1 / Math.max(0.001, Math.hypot(dx, dy));
		const nx = -dy * invLen;
		const ny = dx * invLen;
		// Subtle cangfeng (藏锋) entry weight & smooth calligraphic pressure taper
		const entry = 1 + 0.12 * Math.exp(-((t - 0.12) * (t - 0.12)) / 0.01);
		const pressure =
			(0.29 + 0.71 * Math.sqrt(Math.sin(Math.PI * t))) *
			(roughness > 0 ? entry : 1);
		const half = width * pressure * 0.5;
		// Smooth low-frequency organic edge contour (zero harsh jagged spikes)
		const waveU =
			roughness > 0
				? Math.sin(t * 7.5 + seed) *
					width *
					roughness *
					0.5 *
					Math.sin(Math.PI * t)
				: 0;
		const waveL =
			roughness > 0
				? Math.cos(t * 6.8 + seed * 1.3) *
					width *
					roughness *
					0.5 *
					Math.sin(Math.PI * t)
				: 0;
		upper.push([x + nx * (half + waveU), y + ny * (half + waveU)]);
		lower.push([x - nx * (half + waveL), y - ny * (half + waveL)]);
	}
	ctx.beginPath();
	ctx.moveTo(upper[0][0], upper[0][1]);
	for (let i = 1; i < upper.length; i++) ctx.lineTo(upper[i][0], upper[i][1]);
	for (let i = lower.length - 1; i >= 0; i--)
		ctx.lineTo(lower[i][0], lower[i][1]);
	ctx.closePath();
	ctx.fillStyle = color;
	ctx.globalAlpha = opacity;
	ctx.fill();
}

/**
 * Continuous split-bristle dry-brush ("渴笔飞白") hair streaks:
 * draws smooth, continuous, slightly splaying fine bristle hairs that taper dryly toward
 * the trailing end without breaking into mechanical dots or dashed hatches.
 */
function paintContinuousBristles(
	ctx: CanvasRenderingContext2D,
	x0: number,
	y0: number,
	cx: number,
	cy: number,
	x1: number,
	y1: number,
	width: number,
	opacity: number,
	color: string,
	seed: number,
	bristles: readonly number[],
) {
	const len = Math.hypot(x1 - x0, y1 - y0);
	const steps = Math.max(7, Math.ceil(len / 2.2));
	ctx.strokeStyle = color;
	ctx.lineCap = "round";
	ctx.lineJoin = "round";

	for (let b = 0; b < bristles.length; b++) {
		const offsetFrac = bristles[b];
		const h0 = strokeHash(seed + b * 19.1, x0 * 0.11);
		const h1 = strokeHash(seed + b * 27.3, y0 * 0.13);
		// Each outer bristle starts slightly later and finishes dry earlier, leaving natural
		// white Xuan-paper hair streaks ("飞白") running continuously along the stroke spine.
		const edgeFactor = Math.abs(offsetFrac);
		const tStart = edgeFactor * 0.18 * h0;
		const tEnd = 1 - edgeFactor * (0.28 + 0.32 * h1);
		if (tEnd <= tStart + 0.15) continue;

		const bristleW = Math.max(
			0.55,
			(width / (bristles.length + 0.8)) * (0.95 - edgeFactor * 0.35),
		);
		ctx.beginPath();
		let started = false;
		for (let step = 0; step <= steps; step++) {
			const t = tStart + (step / steps) * (tEnd - tStart);
			const u = 1 - t;
			const x = u * u * x0 + 2 * u * t * cx + t * t * x1;
			const y = u * u * y0 + 2 * u * t * cy + t * t * y1;
			const dx = u * (cx - x0) + t * (x1 - cx);
			const dy = u * (cy - y0) + t * (y1 - cy);
			const invLen = 1 / Math.max(0.001, Math.hypot(dx, dy));
			const nx = -dy * invLen;
			const ny = dx * invLen;

			const pressure = 0.29 + 0.71 * Math.sqrt(Math.sin(Math.PI * t));
			// Gentle bristle splay toward the drier trailing half
			const splay = 1 + t * 0.22;
			const drift = Math.sin(t * 5.2 + seed + b * 2.1) * 0.06;
			const dist = (offsetFrac * splay + drift) * width * pressure;
			const px = x + nx * dist;
			const py = y + ny * dist;
			if (!started) {
				ctx.moveTo(px, py);
				started = true;
			} else {
				ctx.lineTo(px, py);
			}
		}
		ctx.lineWidth = bristleW;
		ctx.globalAlpha = Math.min(
			0.92,
			opacity * (0.85 - edgeFactor * 0.35) * (0.78 + 0.34 * h0),
		);
		ctx.stroke();
	}
}

export function paintPressureStrokes(
	ctx: CanvasRenderingContext2D,
	strokes: readonly Stroke[],
	mode: BrushMode = "wet",
) {
	ctx.save();
	for (let idx = 0; idx < strokes.length; idx++) {
		const [x0, y0, cx, cy, x1, y1, width, opacity, ink] = strokes[idx];
		const color = daylightPigments[ink] ?? ink;
		const seed = idx * 13.37 + x0 * 0.17 + y0 * 0.23;

		if (mode === "wet") {
			paintWetRibbon(
				ctx,
				x0,
				y0,
				cx,
				cy,
				x1,
				y1,
				width,
				opacity,
				color,
				0,
				seed,
			);
			continue;
		}

		if (isSnowPigment(ink)) {
			// Soften pale strokes on dark bark/rock so they read as delicate dry paper highlights
			// rather than opaque oval spots.
			const isBroad = mode === "dryBrush" && width >= 5.0;
			paintWetRibbon(
				ctx,
				x0,
				y0,
				cx,
				cy,
				x1,
				y1,
				width * (isBroad ? 0.62 : 0.85),
				opacity * (isBroad ? 0.42 : 0.78),
				color,
				0.18,
				seed,
			);
			if (isBroad) {
				paintContinuousBristles(
					ctx,
					x0,
					y0,
					cx,
					cy,
					x1,
					y1,
					width * 0.78,
					opacity * 0.48,
					color,
					seed + 11.3,
					[-0.24, 0.22],
				);
			}
			continue;
		}

		if (mode === "dryBrush" && width >= 5.0) {
			// Broad foreground bark ("鱼鳞皴") & cliff rock ("斧劈皴"):
			// lean organic core + 3 continuous splaying bristle hairs leaving fine dry "飞白" streaks.
			paintWetRibbon(
				ctx,
				x0,
				y0,
				cx,
				cy,
				x1,
				y1,
				width * 0.62,
				opacity * 0.44,
				color,
				0.2,
				seed,
			);
			paintContinuousBristles(
				ctx,
				x0,
				y0,
				cx,
				cy,
				x1,
				y1,
				width * 1.06,
				opacity * 0.96,
				color,
				seed + 7.1,
				[-0.38, 0.0, 0.36],
			);
			continue;
		}

		// Fine wolf-hair bristle mode ("狼毫点厾 / 细锋枯枝") for cypress needles & foreground twigs:
		paintWetRibbon(
			ctx,
			x0,
			y0,
			cx,
			cy,
			x1,
			y1,
			width * 0.82,
			opacity * 0.68,
			color,
			0.14,
			seed,
		);
		paintContinuousBristles(
			ctx,
			x0,
			y0,
			cx,
			cy,
			x1,
			y1,
			width * 0.96,
			opacity * 0.66,
			color,
			seed + 19.3,
			[-0.24, 0.24],
		);
	}
	ctx.restore();
	ctx.globalAlpha = 1;
}
