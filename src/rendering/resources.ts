import type {
	Geometry,
	TextureSource,
	UniformData,
	WebGLRenderer,
} from "pixi.js";
import { CanvasSource, Texture } from "pixi.js";
import type { SceneActor } from "../scenes/registry.ts";
import { getDefinition, usesBoat } from "../scenes/registry.ts";
import type { Scene, SceneName } from "../scenes/types.ts";
import type { Pass } from "./pass.ts";
import { createPass } from "./pass.ts";

function texture(canvas: HTMLCanvasElement, nearest = false) {
	return new CanvasSource({
		resource: canvas,
		alphaMode: "no-premultiply-alpha",
		scaleMode: nearest ? "nearest" : "linear",
		autoGenerateMipmaps: false,
	});
}

function shared(): Record<string, UniformData> {
	return {
		u_size: { value: [0, 0], type: "vec2<f32>" },
		u_time: { value: 0, type: "f32" },
		u_touch: { value: [0, 0, -100], type: "vec3<f32>" },
		u_wind: { value: [0, 0, 0, 0], type: "vec4<f32>" },
		u_environment: { value: [0, 0, 0], type: "vec3<f32>" },
		u_boatCenter: { value: [0, 0], type: "vec2<f32>" },
		u_boat: { value: [0, 0], type: "vec2<f32>" },
		u_actorScale: { value: [0, 0], type: "vec2<f32>" },
	};
}

export function createResources(
	renderer: WebGLRenderer,
	geometry: Geometry,
	getBoatSource: () => TextureSource,
) {
	const passes = new Map<SceneName, Pass>();
	const textures = new Map<SceneName, Record<string, CanvasSource>>();
	const baked = new Map<
		SceneName,
		{
			keys: string[];
			refreshPaper?: (paperSource: TextureSource) => void;
			dispose: () => void;
		}
	>();
	const actors = new Map<SceneName, SceneActor>();
	let painting: Scene;

	function clear() {
		textures.forEach((sources, name) => {
			const pass = passes.get(name);
			for (const [key, source] of Object.entries(sources)) {
				if (pass) pass.shader.resources[key] = Texture.EMPTY.source;
				source.destroy();
			}
		});
		textures.clear();
		baked.forEach((entry, name) => {
			const pass = passes.get(name);
			if (pass) {
				for (const key of entry.keys)
					pass.shader.resources[key] = Texture.EMPTY.source;
			}
			entry.dispose();
		});
		baked.clear();
	}

	function upload(next: Scene) {
		clear();
		painting = next;
	}

	function prepare(name: SceneName) {
		if (textures.has(name) || baked.has(name)) return passes.get(name)!;
		const definition = getDefinition(name);
		const sources: Record<string, TextureSource> = usesBoat(name)
			? { u_boatLayer: getBoatSource() }
			: {};
		let sceneActor = actors.get(name);
		if (!sceneActor && definition.createActor) {
			sceneActor = definition.createActor();
			actors.set(name, sceneActor);
		}
		if (sceneActor) {
			sources[sceneActor.resourceName] = sceneActor.texture.source;
			if (sceneActor.extraTextures) {
				for (const [k, tex] of Object.entries(sceneActor.extraTextures)) {
					sources[k] = tex.source;
				}
			}
		}

		const owned: Record<string, CanvasSource> = {};
		try {
			for (const [key, canvas] of Object.entries(painting.get(name).layers)) {
				const source = texture(canvas, definition.nearest?.includes(key));
				const uniformKey = `u_${key}`;
				sources[uniformKey] = source;
				owned[uniformKey] = source;
			}
			let bakedEntry:
				| {
						keys: string[];
						refreshPaper?: (paperSource: TextureSource) => void;
						dispose: () => void;
				  }
				| undefined;
			if (definition.bake) {
				const result = definition.bake(
					renderer,
					sources,
					geometry,
					painting.width,
					painting.height,
				);
				Object.assign(sources, result.resources);
				bakedEntry = {
					keys: Object.keys(result.resources),
					refreshPaper: result.refreshPaper,
					dispose: result.dispose,
				};
				// Raw CanvasSources are only needed for the one-time bake; free their GPU memory now.
				for (const source of Object.values(owned)) source.destroy();
			}
			let pass = passes.get(name);
			if (!pass) {
				pass = createPass(
					definition.fragment,
					{
						...shared(),
						...definition.uniforms?.(),
					},
					sources,
					geometry,
				);
				passes.set(name, pass);
			} else {
				Object.assign(pass.shader.resources, sources);
			}
			if (bakedEntry) baked.set(name, bakedEntry);
			else textures.set(name, owned);
			return pass;
		} catch (error) {
			Object.values(owned).forEach((source) => source.destroy());
			throw error;
		}
	}

	function refreshPaper(name: SceneName) {
		if (!painting?.refreshPaper(name)) return false;
		const definition = getDefinition(name);
		const paperCanvas = painting.get(name).layers.paper;
		const entry = baked.get(name);
		if (entry?.refreshPaper && paperCanvas) {
			const source = texture(
				paperCanvas,
				definition.nearest?.includes("paper"),
			);
			try {
				entry.refreshPaper(source);
			} finally {
				source.destroy();
			}
			return true;
		}
		const owned = textures.get(name);
		if (owned?.u_paper) {
			owned.u_paper.update();
			return true;
		}
		return false;
	}

	function drawActor(
		name: SceneName,
		activeRenderer: WebGLRenderer,
		time: number,
		width: number,
		height: number,
	) {
		const actor = actors.get(name);
		actor?.draw(activeRenderer, time, width, height);
		return actor?.isActive ? actor.isActive() : true;
	}

	return {
		upload,
		prepare,
		refreshPaper,
		drawActor,
		dispose() {
			passes.forEach((pass) => pass.dispose());
			passes.clear();
			clear();
			actors.forEach((actor) => actor.dispose());
			actors.clear();
		},
		get preparedScenes() {
			return [...new Set([...textures.keys(), ...baked.keys()])];
		},
	};
}
