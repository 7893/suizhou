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

function drawTaperedRibbon(
	ctx: CanvasRenderingContext2D,
	x0: number,
	y0: number,
	cx: number,
	cy: number,
	x1: number,
	y1: number,
	width: number,
	lateralOffset: number,
	steps: number,
) {
	const upper: [number, number][] = [];
	const lower: [number, number][] = [];
	for (let step = 0; step <= steps; step++) {
		const t = step / steps;
		const u = 1 - t;
		const x = u * u * x0 + 2 * u * t * cx + t * t * x1;
		const y = u * u * y0 + 2 * u * t * cy + t * t * y1;
		const dx = u * (cx - x0) + t * (x1 - cx);
		const dy = u * (cy - y0) + t * (y1 - cy);
		const len = Math.max(0.001, Math.hypot(dx, dy));
		const nx = -dy / len;
		const ny = dx / len;
		const tWarp = t > 0 ? t ** 0.86 : 0;
		const pressure = 0.06 + 0.94 * Math.sin(Math.PI * tWarp) ** 0.72;
		const half = width * pressure * 0.5;
		const off = lateralOffset * pressure;
		upper.push([x + nx * (off + half), y + ny * (off + half)]);
		lower.push([x + nx * (off - half), y + ny * (off - half)]);
	}
	ctx.beginPath();
	ctx.moveTo(...upper[0]);
	for (const [x, y] of upper.slice(1)) ctx.lineTo(x, y);
	for (const [x, y] of lower.reverse()) ctx.lineTo(x, y);
	ctx.closePath();
	ctx.fill();
}

export function paintPressureStrokes(
	ctx: CanvasRenderingContext2D,
	strokes: readonly Stroke[],
) {
	for (const [x0, y0, cx, cy, x1, y1, width, opacity, ink] of strokes) {
		const steps = Math.max(7, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2));
		ctx.fillStyle = daylightPigments[ink] ?? ink;
		ctx.globalAlpha = opacity;
		drawTaperedRibbon(ctx, x0, y0, cx, cy, x1, y1, width, 0, steps);
	}
	ctx.globalAlpha = 1;
}

/**
 * Dry-brush feibai (枯笔飞白): splits each calligraphic stroke into a crisp tapered core
 * and two fine parallel bristle filaments, giving authentic Xuan-paper dry-ink bite.
 */
export function paintDryBrushStrokes(
	ctx: CanvasRenderingContext2D,
	strokes: readonly Stroke[],
) {
	for (const [x0, y0, cx, cy, x1, y1, width, opacity, ink] of strokes) {
		const steps = Math.max(8, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2));
		ctx.fillStyle = daylightPigments[ink] ?? ink;
		ctx.globalAlpha = opacity;
		drawTaperedRibbon(ctx, x0, y0, cx, cy, x1, y1, width * 0.56, 0, steps);
		ctx.globalAlpha = opacity * 0.56;
		drawTaperedRibbon(
			ctx,
			x0,
			y0,
			cx,
			cy,
			x1,
			y1,
			width * 0.34,
			width * 0.3,
			steps,
		);
		drawTaperedRibbon(
			ctx,
			x0,
			y0,
			cx,
			cy,
			x1,
			y1,
			width * 0.34,
			-width * 0.3,
			steps,
		);
	}
	ctx.globalAlpha = 1;
}
