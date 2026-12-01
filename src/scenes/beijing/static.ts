import { seededRandom } from "../../drawing/canvas.ts";
import type { Painting } from "../types.ts";
import { beijingLayers } from "./painting.ts";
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
	{ layers, width, height }: Painting,
) {
	for (const name of beijingLayers) {
		ctx.drawImage(layers[name], 0, 0);
		if (name === "city") dustSnow(ctx, width, height, snowProfile.middle, 13);
	}
	dustSnow(ctx, width, height, snowProfile.near, 83);
}
