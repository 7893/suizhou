import type { SceneDefinition } from "../registry.ts";
import { bakeBeijingLayers } from "./bake.ts";
import { createBeijing } from "./painting.ts";
import { fragment } from "./shaders/main.ts";
import { drawStaticBeijing } from "./static.ts";

let reducedMotion: MediaQueryList | undefined;

export const definition: SceneDefinition = {
	create: createBeijing,
	drawStatic: drawStaticBeijing,
	fragment,
	bake: bakeBeijingLayers,
	update(uniforms) {
		reducedMotion ??= matchMedia("(prefers-reduced-motion: reduce)");
		if (reducedMotion.matches) uniforms.u_time = 0;
	},
};
