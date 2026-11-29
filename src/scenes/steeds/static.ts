import type { Painting } from "../types.ts";

// Static Canvas 2D fallback reusing identical pure mathematical ink layer over Xuan paper.
export function drawStaticSteeds(
	ctx: CanvasRenderingContext2D,
	painting: Painting,
	_boat: HTMLCanvasElement,
) {
	ctx.drawImage(painting.layers.paper, 0, 0);
	ctx.drawImage(painting.layers.inkWork, 0, 0);
}
