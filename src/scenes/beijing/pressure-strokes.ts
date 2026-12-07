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

export function paintPressureStrokes(
	ctx: CanvasRenderingContext2D,
	strokes: readonly Stroke[],
) {
	for (const [x0, y0, cx, cy, x1, y1, width, opacity, ink] of strokes) {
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
			const pressure = 0.29 + 0.71 * Math.sqrt(Math.sin(Math.PI * t));
			const normal =
				(width * pressure) / (2 * Math.max(0.001, Math.hypot(dx, dy)));
			upper.push([x - dy * normal, y + dx * normal]);
			lower.push([x + dy * normal, y - dx * normal]);
		}
		ctx.beginPath();
		ctx.moveTo(...upper[0]);
		for (const [x, y] of upper.slice(1)) ctx.lineTo(x, y);
		for (const [x, y] of lower.reverse()) ctx.lineTo(x, y);
		ctx.closePath();
		ctx.fillStyle = daylightPigments[ink] ?? ink;
		ctx.globalAlpha = opacity;
		ctx.fill();
	}
	ctx.globalAlpha = 1;
}
