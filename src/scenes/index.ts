import { paintBoat } from "../drawing/boat.ts";
import { createBrush } from "../drawing/brush.ts";
import { canvasLayer } from "../drawing/canvas.ts";
import { getDefinition, usesBoat } from "./registry.ts";
import type { Painting, SceneName } from "./types.ts";

export function createScene(width: number, height: number) {
	const portrait = width / height < 0.85;
	const W = portrait ? 760 : 1600,
		H = (W * height) / width;
	const boatCenter = [portrait ? 0.64 : 0.69, portrait ? 0.815 : 0.805];
	let staticDayBoat: HTMLCanvasElement | undefined;
	let staticNightBoat: HTMLCanvasElement | undefined;
	let emptyBoat: HTMLCanvasElement | undefined;
	const cache = new Map<SceneName, Painting>();
	function get(name: SceneName) {
		const definition = getDefinition(name);
		if (!cache.has(name)) cache.set(name, definition.create(width, height));
		return cache.get(name)!;
	}
	return {
		width,
		height,
		portrait,
		boatCenter,
		get,
		refreshPaper(name: SceneName) {
			const cached = cache.get(name);
			if (!cached) return false;
			return getDefinition(name).refreshPaper?.(cached) ?? false;
		},
		get preparedScenes() {
			return [...cache.keys()];
		},
		drawStatic(name: SceneName, context: CanvasRenderingContext2D) {
			let boat: HTMLCanvasElement;
			if (!usesBoat(name)) {
				if (!emptyBoat) {
					emptyBoat = document.createElement("canvas");
					emptyBoat.width = 1;
					emptyBoat.height = 1;
				}
				boat = emptyBoat;
			} else {
				const withLantern = name === "city";
				let cachedBoat = withLantern ? staticNightBoat : staticDayBoat;
				if (!cachedBoat) {
					const layer = canvasLayer(width, height, W);
					paintBoat(
						createBrush(layer.ctx, 707),
						W * boatCenter[0],
						H * boatCenter[1],
						portrait ? 1.35 : 1.6,
						true,
						withLantern,
					);
					cachedBoat = layer.canvas;
					if (withLantern) staticNightBoat = cachedBoat;
					else staticDayBoat = cachedBoat;
				}
				boat = cachedBoat;
			}
			getDefinition(name).drawStatic(context, get(name), boat);
		},
	};
}
