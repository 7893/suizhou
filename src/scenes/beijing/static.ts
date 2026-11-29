import type { Painting } from "../types.ts";

export function drawStaticBeijing(
	ctx: CanvasRenderingContext2D,
	painting: Painting,
	_boat: HTMLCanvasElement,
) {
	ctx.drawImage(painting.layers.paper, 0, 0);
	ctx.drawImage(painting.layers.artWork, 0, 0);
}
