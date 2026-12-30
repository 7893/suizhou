// Unified Beijing live actor orchestrating 2.5D landing snow (u_snowLayer)
// and lazily loaded Black-and-White Double Magpies (u_magpieLayer) so first paint
// never waits on magpie clip decoding (birds emerge after an initial quiet interval).
import type { WebGLRenderer } from "pixi.js";
import { RenderTexture } from "pixi.js";
import type { SceneActor } from "../../registry.ts";
import type { createMagpieLayer } from "../magpie/actor.ts";
import { createSnowActor } from "./snow-actor.ts";

export function createBeijingActor(): SceneActor {
	const snow = createSnowActor();
	const magpieTexture = RenderTexture.create({
		width: 1,
		height: 1,
		resolution: 1,
		antialias: false,
		scaleMode: "linear",
		autoGenerateMipmaps: false,
	});
	let magpies: ReturnType<typeof createMagpieLayer> | null = null;
	let disposed = false;

	void import("../magpie/actor.ts")
		.then(({ createMagpieLayer: initMagpies }) => {
			if (disposed) return;
			magpies = initMagpies(magpieTexture);
		})
		.catch((error) => {
			console.warn("Deferring magpie layer.", error);
		});

	return {
		resourceName: snow.resourceName,
		texture: snow.texture,
		extraTextures: {
			u_magpieLayer: magpieTexture,
		},
		isActive: () => magpies?.isActive() ?? false,
		draw(renderer: WebGLRenderer, time: number, width: number, height: number) {
			snow.draw(renderer, time, width, height);
			magpies?.draw(renderer, time, width, height);
		},
		dispose() {
			disposed = true;
			snow.dispose();
			magpies?.dispose();
			magpies = null;
			magpieTexture.destroy(true);
		},
	};
}
