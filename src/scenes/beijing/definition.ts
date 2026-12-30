import type { SceneDefinition } from "../registry.ts";
import { createBeijing, refreshBeijingPaper } from "./painting.ts";
import { bakeBeijingLayers } from "./render/bake.ts";
import { createBeijingActor } from "./render/beijing-actor.ts";
import { fragment } from "./render/main-shader.ts";
import { drawStaticBeijing } from "./render/static.ts";

let reducedMotion: MediaQueryList | undefined;

export const definition: SceneDefinition = {
	create: createBeijing,
	refreshPaper: refreshBeijingPaper,
	drawStatic: drawStaticBeijing,
	fragment,
	uniforms: () => ({
		u_hasMagpie: { value: 1, type: "f32" },
	}),
	bake: bakeBeijingLayers,
	createActor: createBeijingActor,
	update(uniforms) {
		reducedMotion ??= matchMedia("(prefers-reduced-motion: reduce)");
		if (reducedMotion.matches) uniforms.u_time = 0;
	},
};
