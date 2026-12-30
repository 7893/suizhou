import { seededRandom } from "../../../drawing/canvas.ts";
import type { Painting } from "../../types.ts";
import { beijingLayers } from "../painting.ts";
import { snowPigment } from "./snow-profile.ts";

type StaticMagpiePainter = (
	ctx: CanvasRenderingContext2D,
	width: number,
	height: number,
) => void;

let cachedStaticMagpies: StaticMagpiePainter | undefined;
let staticMagpiesLoading: Promise<StaticMagpiePainter> | undefined;

function loadStaticMagpies() {
	if (cachedStaticMagpies) return Promise.resolve(cachedStaticMagpies);
	if (staticMagpiesLoading) return staticMagpiesLoading;
	staticMagpiesLoading = import("../magpie/actor.ts").then(
		({ drawStaticMagpies }) => {
			cachedStaticMagpies = drawStaticMagpies;
			return drawStaticMagpies;
		},
	);
	return staticMagpiesLoading;
}

// Sparse, delicate "雪后初晴" powder flakes for static Canvas 2D fallback (zero oversized blobs).
function dustSnow(
	ctx: CanvasRenderingContext2D,
	width: number,
	height: number,
	count: number,
	minR: number,
	maxR: number,
	maxAlpha: number,
	seed: number,
) {
	const random = seededRandom(seed);
	ctx.save();
	ctx.fillStyle = `rgb(${snowPigment.join(",")})`;
	for (let i = 0; i < count; i++) {
		const cx = random() * width;
		const cy = random() * height * 0.94;
		const grain = random();
		const r = minR + (maxR - minR) * grain;
		const nearTitle = cx / width > 0.58 && cy / height < 0.42;
		ctx.globalAlpha = maxAlpha * (0.45 + 0.55 * grain) * (nearTitle ? 0.28 : 1);
		ctx.beginPath();
		ctx.arc(cx, cy, r, 0, 2 * Math.PI);
		ctx.fill();
	}
	ctx.restore();
}

function paintStaticComposite(
	ctx: CanvasRenderingContext2D,
	{ layers, width, height, portrait }: Painting,
	drawMagpies?: StaticMagpiePainter,
) {
	for (const name of beijingLayers) {
		ctx.drawImage(layers[name], 0, 0, width, height);
		if (name === "city") dustSnow(ctx, width, height, 42, 0.8, 1.5, 0.28, 13);
	}
	drawMagpies?.(ctx, width, height);
	dustSnow(ctx, width, height, 48, 1.2, 2.2, 0.42, 83);

	// Match WebGL2's warm winter sun-break and antique Xuan scroll patina on Canvas2D fallback.
	ctx.save();
	const tx = width * (portrait ? 0.7 : 0.79);
	const ty = height * (portrait ? 0.37 : 0.41);
	const sun = ctx.createRadialGradient(
		tx,
		ty,
		0,
		tx,
		ty,
		Math.max(width, height) * 0.42,
	);
	sun.addColorStop(0, "rgba(255,248,232,0.16)");
	sun.addColorStop(0.55, "rgba(254,249,238,0.06)");
	sun.addColorStop(1, "rgba(254,249,238,0)");
	ctx.globalCompositeOperation = "soft-light";
	ctx.fillStyle = sun;
	ctx.fillRect(0, 0, width, height);

	const edge = ctx.createRadialGradient(
		width * 0.5,
		height * 0.5,
		Math.min(width, height) * 0.34,
		width * 0.5,
		height * 0.5,
		Math.hypot(width, height) * 0.58,
	);
	edge.addColorStop(0, "rgba(244,240,232,0)");
	edge.addColorStop(1, "rgba(182,174,160,0.12)");
	ctx.globalCompositeOperation = "multiply";
	ctx.fillStyle = edge;
	ctx.fillRect(0, 0, width, height);
	ctx.restore();
}

export function drawStaticBeijing(
	ctx: CanvasRenderingContext2D,
	painting: Painting,
) {
	paintStaticComposite(ctx, painting, cachedStaticMagpies);
	if (!cachedStaticMagpies) {
		const { width, height } = painting;
		void loadStaticMagpies()
			.then((drawMagpies) => {
				if (ctx.canvas.width !== width || ctx.canvas.height !== height) return;
				paintStaticComposite(ctx, painting, drawMagpies);
			})
			.catch(() => {});
	}
}
