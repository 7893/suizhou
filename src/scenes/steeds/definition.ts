import type { SceneDefinition } from "../registry.ts";
import { createSteeds } from "./painting.ts";
import { fragment } from "./shaders/main.ts";
import { drawStaticSteeds } from "./static.ts";

export const definition: SceneDefinition = {
	create: createSteeds,
	drawStatic: drawStaticSteeds,
	fragment,
};
