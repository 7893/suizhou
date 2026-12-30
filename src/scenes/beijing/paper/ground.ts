// Fast Xuan paper ground for Beijing: exact radial daylight wash + cached 256x256
// 3-batch fiber tile (replacing 14,000 per-stroke Canvas2D calls with a single pattern fill).
import { seededRandom } from "../../../drawing/canvas.ts";
import { daylightPaper } from "../pigments.ts";

let fiberTile: HTMLCanvasElement | undefined;

function getFiberTile() {
	if (fiberTile) return fiberTile;
	const size = 256;
	const tile = document.createElement("canvas");
	tile.width = size;
	tile.height = size;
	const ctx = tile.getContext("2d");
	if (!ctx) return tile;

	const random = seededRandom(101);
	const buckets = [
		{ alpha: 0.022, width: 0.42, count: 220 },
		{ alpha: 0.036, width: 0.52, count: 220 },
		{ alpha: 0.05, width: 0.62, count: 200 },
	];
	ctx.lineCap = "round";
	for (const bucket of buckets) {
		ctx.beginPath();
		for (let i = 0; i < bucket.count; i++) {
			const x = random() * size;
			const y = random() * size;
			const dx = 0.4 + random() * 1.8;
			const dy = -0.7 + random() * 1.4;
			ctx.moveTo(x, y);
			ctx.lineTo(x + dx, y + dy);
		}
		ctx.strokeStyle = `rgba(102,91,65,${bucket.alpha})`;
		ctx.lineWidth = bucket.width;
		ctx.stroke();
	}
	fiberTile = tile;
	return tile;
}

export function paintBeijingPaperGround(
	ctx: CanvasRenderingContext2D,
	W: number,
	H: number,
) {
	const wash = ctx.createRadialGradient(
		W * 0.47,
		H * 0.38,
		0,
		W * 0.5,
		H * 0.5,
		Math.max(W, H) * 0.75,
	);
	wash.addColorStop(0, daylightPaper[0]);
	wash.addColorStop(1, daylightPaper[1]);
	ctx.fillStyle = wash;
	ctx.fillRect(0, 0, W, H);

	const pattern = ctx.createPattern(getFiberTile(), "repeat");
	if (pattern) {
		ctx.fillStyle = pattern;
		ctx.fillRect(0, 0, W, H);
	}
}
