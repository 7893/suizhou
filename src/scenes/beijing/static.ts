import type { Painting } from "../types.ts";

export function drawStaticBeijing(
	ctx: CanvasRenderingContext2D,
	{ layers }: Painting,
) {
	for (const layer of ["paper", "far", "city", "snow", "foreground"])
		ctx.drawImage(layers[layer], 0, 0);
}
