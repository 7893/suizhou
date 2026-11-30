import type { SceneName } from "../scenes/types.ts";

export const sceneOrder: SceneName[] = [
	"beijing",
	"ink",
	"city",
	"coast",
	"garden",
];
export const hiddenScenes = new Set<SceneName>([
	"ink",
	"city",
	"coast",
	"garden",
	"room",
]);
export const publicScenes = sceneOrder.filter(
	(name) => !hiddenScenes.has(name),
);
