import type { Painting } from "../types.ts";
import { beijingLayers } from "./painting.ts";

export function drawStaticBeijing(
	ctx: CanvasRenderingContext2D,
	{ layers }: Painting,
) {
	for (const layer of beijingLayers) ctx.drawImage(layers[layer], 0, 0);
}
