import { daylightPigments } from "../pigments.ts";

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
		hex === "#dbd0bb" ||
		hex === "#c8cdcf" ||
		hex === "#f8fafb" ||
		hex === "#e7ecef"
	);
}

let ribbonX0 = new Float32Array(64);
let ribbonY0 = new Float32Array(64);
let ribbonX1 = new Float32Array(64);
let ribbonY1 = new Float32Array(64);
let bristleX = new Float32Array(64);
let bristleY = new Float32Array(64);

function ensureRibbonBuf(need: number) {
	if (ribbonX0.length >= need) return;
	const size = Math.max(need, ribbonX0.length * 2);
	ribbonX0 = new Float32Array(size);
	ribbonY0 = new Float32Array(size);
	ribbonX1 = new Float32Array(size);
	ribbonY1 = new Float32Array(size);
}

function ensureBristleBuf(need: number) {
	if (bristleX.length >= need) return;
	const size = Math.max(need, bristleX.length * 2);
	bristleX = new Float32Array(size);
	bristleY = new Float32Array(size);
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
	const count = steps + 1;
	ensureRibbonBuf(count);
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
		// Subtle cangfeng (藏锋) entry weight & calligraphic "提锋收尖" trailing tip taper
		const arch = Math.sin(Math.PI * t);
		const entry = 1 + 0.12 * Math.exp(-((t - 0.12) * (t - 0.12)) / 0.01);
		const tipLift = 1 - 0.86 * t ** 2.6;
		const pressure =
			roughness > 0
				? (0.22 * (1 - t) + 0.82 * arch ** 0.58) * entry * tipLift
				: 0.29 + 0.71 * Math.sqrt(arch);
		const half = width * pressure * 0.5;
		// Smooth low-frequency organic edge contour (zero harsh jagged spikes)
		const waveU =
			roughness > 0
				? Math.sin(t * 7.5 + seed) * width * roughness * 0.5 * arch
				: 0;
		const waveL =
			roughness > 0
				? Math.cos(t * 6.8 + seed * 1.3) * width * roughness * 0.5 * arch
				: 0;
		ribbonX0[step] = x + nx * (half + waveU);
		ribbonY0[step] = y + ny * (half + waveU);
		ribbonX1[step] = x - nx * (half + waveL);
		ribbonY1[step] = y - ny * (half + waveL);
	}
	ctx.beginPath();
	ctx.moveTo(ribbonX0[0], ribbonY0[0]);
	for (let i = 1; i < count; i++) ctx.lineTo(ribbonX0[i], ribbonY0[i]);
	for (let i = count - 1; i >= 0; i--) ctx.lineTo(ribbonX1[i], ribbonY1[i]);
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
	const isFine = width < 5.0;
	ctx.strokeStyle = color;
	ctx.lineCap = "butt";
	ctx.lineJoin = "round";

	for (let b = 0; b < bristles.length; b++) {
		const offsetFrac = bristles[b];
		const h0 = strokeHash(seed + b * 19.1, x0 * 0.11);
		const h1 = strokeHash(seed + b * 27.3, y0 * 0.13);
		// Each outer bristle starts slightly later and finishes dry earlier, leaving natural
		// white Xuan-paper hair streaks ("飞白") while letting the fine ribbon tip taper cleanly.
		const edgeFactor = Math.abs(offsetFrac);
		const tStart = edgeFactor * 0.18 * h0 + (isFine ? 0.05 : 0);
		const tEnd = (isFine ? 0.84 : 0.96) - edgeFactor * (0.26 + 0.3 * h1);
		if (tEnd <= tStart + 0.15) continue;

		const bristleW = Math.max(
			0.45,
			(width / (bristles.length + 0.85)) * (0.92 - edgeFactor * 0.36),
		);
		const count = steps + 1;
		ensureBristleBuf(count);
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

			const arch = Math.sin(Math.PI * t);
			const tipLift = 1 - 0.82 * t ** 2.4;
			const pressure = (0.2 * (1 - t) + 0.8 * arch ** 0.58) * tipLift;
			// Gentle bristle splay toward the drier trailing half
			const splay = 1 + t * (isFine ? 0.12 : 0.22);
			const drift = Math.sin(t * 5.2 + seed + b * 2.1) * 0.05;
			const dist = (offsetFrac * splay + drift) * width * pressure;
			bristleX[step] = x + nx * dist;
			bristleY[step] = y + ny * dist;
		}

		// Two-stage tapered hair stroke: rooted body transitioning to a fine dry trailing wisp.
		const mid = Math.max(2, Math.floor(count * 0.62));
		const baseAlpha = Math.min(
			0.92,
			opacity * (0.84 - edgeFactor * 0.35) * (0.78 + 0.34 * h0),
		);
		ctx.beginPath();
		ctx.moveTo(bristleX[0], bristleY[0]);
		for (let i = 1; i <= mid; i++) ctx.lineTo(bristleX[i], bristleY[i]);
		ctx.lineWidth = bristleW;
		ctx.globalAlpha = baseAlpha;
		ctx.stroke();

		ctx.beginPath();
		ctx.moveTo(bristleX[mid], bristleY[mid]);
		for (let i = mid + 1; i < count; i++) ctx.lineTo(bristleX[i], bristleY[i]);
		ctx.lineWidth = Math.max(0.35, bristleW * 0.52);
		ctx.globalAlpha = baseAlpha * 0.62;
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
			// Keep pale strokes on dark bark/rock as whisper-soft organic frost highlights
			// without split twin-bristle streaks that can read like pale scratches at 1:1 zoom.
			const isBroad = mode === "dryBrush" && width >= 5.0;
			paintWetRibbon(
				ctx,
				x0,
				y0,
				cx,
				cy,
				x1,
				y1,
				width * (isBroad ? 0.56 : 0.8),
				opacity * (isBroad ? 0.22 : 0.68),
				color,
				0.14,
				seed,
			);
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
