import type { SceneDefinition } from "../registry.ts";
import { createBeijing } from "./painting.ts";
import { bakeBeijingLayers } from "./render/bake.ts";
import { createBeijingActor } from "./render/beijing-actor.ts";
import { fragment } from "./render/main-shader.ts";
import { drawStaticBeijing } from "./render/static.ts";

let reducedMotion: MediaQueryList | undefined;

export const definition: SceneDefinition = {
	create: createBeijing,
	drawStatic: drawStaticBeijing,
	fragment,
	bake: bakeBeijingLayers,
	createActor: createBeijingActor,
	update(uniforms) {
		reducedMotion ??= matchMedia("(prefers-reduced-motion: reduce)");
		if (reducedMotion.matches) uniforms.u_time = 0;
	},
};
