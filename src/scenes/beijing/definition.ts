import type { SceneDefinition } from "../registry.ts";
import { createBeijing } from "./painting.ts";
import { fragment } from "./shaders/main.ts";
import { drawStaticBeijing } from "./static.ts";

export const definition: SceneDefinition = {
	create: createBeijing,
	drawStatic: drawStaticBeijing,
	fragment,
};
