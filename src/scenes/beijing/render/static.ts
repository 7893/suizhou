import { seededRandom } from "../../../drawing/canvas.ts";
import type { Painting } from "../../types.ts";
import { beijingLayers } from "../painting.ts";
import { snowPigment, snowProfile } from "./snow-profile.ts";

function dustSnow(
	ctx: CanvasRenderingContext2D,
	width: number,
	height: number,
	layer: (typeof snowProfile)[keyof typeof snowProfile],
	seed: number,
) {
	const { grid, density, radius, opacity, fall, drift } = layer;
	const random = seededRandom(seed);
	const cell = height / grid;
	const lean = Math.atan2(drift, fall);
	ctx.save();
	ctx.fillStyle = `rgb(${snowPigment.join(",")})`;
	for (let y = 0; y < height; y += cell) {
		for (let x = 0; x < width; x += cell) {
			if (random() > density) continue;
			const centerX = x + (0.31 + 0.38 * random()) * cell;
			const centerY = y + (0.31 + 0.38 * random()) * cell;
			const grain = random();
			const size = (0.64 + 0.68 * grain) * radius * cell;
			const nearTitle = centerX / width > 0.65 && centerY / height < 0.38;
			ctx.globalAlpha = opacity * (0.48 + 0.52 * grain) * (nearTitle ? 0.3 : 1);
			ctx.beginPath();
			ctx.ellipse(centerX, centerY, size, size * 1.12, -lean, 0, 2 * Math.PI);
			ctx.fill();
		}
	}
	ctx.restore();
}

export function drawStaticBeijing(
	ctx: CanvasRenderingContext2D,
	{ layers, width, height, portrait }: Painting,
) {
	for (const name of beijingLayers) {
		ctx.drawImage(layers[name], 0, 0);
		if (name === "city") dustSnow(ctx, width, height, snowProfile.middle, 13);
	}
	dustSnow(ctx, width, height, snowProfile.near, 83);

	// Match WebGL2's warm winter sun-break and antique Xuan scroll patina on Canvas2D fallback.
	ctx.save();
	const tx = width * (portrait ? 0.7 : 0.78);
	const ty = height * (portrait ? 0.36 : 0.4);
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
