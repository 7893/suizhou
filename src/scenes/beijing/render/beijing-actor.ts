// Unified Beijing live actor orchestrating 2.5D landing snow (u_snowLayer)
// and GPU-fitted articulated Black-and-White Double Magpies (u_magpieLayer).
import type { WebGLRenderer } from "pixi.js";
import type { SceneActor } from "../../registry.ts";
import { createMagpieLayer } from "../magpie/actor.ts";
import { createSnowActor } from "./snow-actor.ts";

export function createBeijingActor(): SceneActor {
	const snow = createSnowActor();
	const magpies = createMagpieLayer();

	return {
		resourceName: snow.resourceName,
		texture: snow.texture,
		extraTextures: {
			u_magpieLayer: magpies.texture,
		},
		isActive: magpies.isActive,
		draw(renderer: WebGLRenderer, time: number, width: number, height: number) {
			snow.draw(renderer, time, width, height);
			magpies.draw(renderer, time, width, height);
		},
		dispose() {
			snow.dispose();
			magpies.dispose();
		},
	};
}
