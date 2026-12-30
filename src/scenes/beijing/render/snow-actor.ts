// Single-draw-call WebGL2 particle actor rendering Beijing's 2.5D depth-aware landing snow
// into u_snowLayer: R = mid snow (behind cypress), G = near & bough-shed snow, B = settled melt.
import type { WebGLRenderer } from "pixi.js";
import {
	Buffer,
	Geometry,
	GlProgram,
	Mesh,
	RenderTexture,
	Shader,
	State,
} from "pixi.js";
import type { SceneActor } from "../../registry.ts";
import { createSnowSimulation, MAX_SNOW_PARTICLES } from "./snow-sim.ts";

const vertex = `#version 300 es
in vec2 aPos;
in vec2 aLocal;
in vec3 aColor;
out vec2 vLocal;
out vec3 vColor;
void main() {
  vLocal = aLocal;
  vColor = aColor;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const fragment = `#version 300 es
precision highp float;
in vec2 vLocal;
in vec3 vColor;
out vec4 outColor;
void main() {
  float r2 = dot(vLocal, vLocal);
  if (r2 > 1.0) discard;
  float r = sqrt(r2);
  // Soft powdery snow falloff (clear luminous core, feathered powder edge — never a hard dot).
  float soft = pow(1.0 - smoothstep(0.05, 1.0, r), 1.35);
  outColor = vec4(vColor * soft, 1.0);
}
`;

// 7 floats per vertex: x, y (clip), lx, ly (-1..1), r, g, b (depth channels)
const FLOATS_PER_VERT = 7;

export function createSnowActor(): SceneActor {
	const sim = createSnowSimulation(3014);
	const vertexData = new Float32Array(MAX_SNOW_PARTICLES * 4 * FLOATS_PER_VERT);
	const indices = new Uint32Array(MAX_SNOW_PARTICLES * 6);
	for (let i = 0; i < MAX_SNOW_PARTICLES; i++) {
		const v = i * 4;
		const k = i * 6;
		indices[k] = v;
		indices[k + 1] = v + 1;
		indices[k + 2] = v + 2;
		indices[k + 3] = v;
		indices[k + 4] = v + 2;
		indices[k + 5] = v + 3;
	}

	const vertexBuffer = new Buffer({
		data: vertexData,
		usage: 1 | 2, // VERTEX | COPY_DST (dynamic upload each frame)
	});

	const geometry = new Geometry({
		attributes: {
			aPos: {
				buffer: vertexBuffer,
				format: "float32x2",
				stride: FLOATS_PER_VERT * 4,
				offset: 0,
			},
			aLocal: {
				buffer: vertexBuffer,
				format: "float32x2",
				stride: FLOATS_PER_VERT * 4,
				offset: 2 * 4,
			},
			aColor: {
				buffer: vertexBuffer,
				format: "float32x3",
				stride: FLOATS_PER_VERT * 4,
				offset: 4 * 4,
			},
		},
		indexBuffer: indices,
	});

	const shader = new Shader({
		glProgram: GlProgram.from({
			vertex,
			fragment,
			preferredFragmentPrecision: "highp",
		}),
	});
	const state = State.for2d();
	state.blend = true;
	state.blendMode = "add";

	const mesh = new Mesh({ geometry, shader, state });
	mesh.eventMode = "none";

	const texture = RenderTexture.create({
		width: 1,
		height: 1,
		resolution: 1,
		antialias: false,
		scaleMode: "linear",
		autoGenerateMipmaps: false,
	});

	let curW = 0;
	let curH = 0;
	let curTexW = 0;
	let curTexH = 0;

	return {
		resourceName: "u_snowLayer",
		texture,
		draw(renderer: WebGLRenderer, time: number, width: number, height: number) {
			const dpr = width / Math.max(360, innerWidth || width);
			const fboScale = dpr > 1.25 ? Math.max(0.6, Math.min(1, 1.15 / dpr)) : 1;
			const texW = Math.max(1, Math.round(width * fboScale));
			const texH = Math.max(1, Math.round(height * fboScale));
			if (width !== curW || height !== curH) {
				curW = width;
				curH = height;
				sim.resize(width, height);
			}
			if (texW !== curTexW || texH !== curTexH) {
				curTexW = texW;
				curTexH = texH;
				texture.resize(texW, texH);
			}
			sim.advanceTo(time);

			// Keep flakes delicate yet clearly legible on 1x desktop, 2x Retina, and mobile screens.
			const cssScale = Math.max(1, Math.min(2.2, Math.max(dpr, width / 960)));
			let ptr = 0;
			const parts = sim.particles;

			for (let i = 0; i < parts.length; i++) {
				const p = parts[i];
				if (p.state === 0) {
					// Collapse inactive shed particle to degenerate zero-area quad
					for (let c = 0; c < 4 * FLOATS_PER_VERT; c++) vertexData[ptr++] = 0;
					continue;
				}

				// Keep upper-right calligraphy area calm and readable
				const inInscription =
					Math.max(0, Math.min(1, (p.x - 0.56) / 0.24)) *
					Math.max(0, Math.min(1, (0.44 - p.y) / 0.22));
				const vis = 1 - 0.72 * inInscription;

				let alpha = p.baseAlpha * vis;
				let rxPx = p.radiusPx * cssScale;
				let ryPx = rxPx;
				let rCh = 0;
				let gCh = 0;
				let bCh = 0;

				if (p.state === 2) {
					// Settled right on the snow rock or ground: clear brief touch-down, then melt softly away.
					const prog = Math.min(1, p.settleAge / Math.max(0.01, p.settleDur));
					const rise = Math.min(1, prog / 0.09);
					const melt = 1 - Math.max(0, (prog - 0.36) / 0.64);
					const env = rise * melt * melt;
					alpha *= env * 1.25;
					// Gently flattened horizontally so it visibly rests ON the rock / snow surface plane
					rxPx *= 1.52 + prog * 0.24;
					ryPx *= 0.62;
					if (p.layer === 0) rCh = alpha * 0.85;
					else bCh = alpha;
				} else {
					// Gently fade in near top spawn edge
					const topFade = Math.max(0, Math.min(1, (p.y + 0.02) / 0.08));
					alpha *= topFade;
					// Slight natural elongation along flutter tilt
					rxPx *= 0.92;
					ryPx *= 1.15;
					if (p.layer === 0) rCh = alpha;
					else gCh = alpha;
				}

				const cx = p.x * 2 - 1;
				const cy = (1 - p.y) * 2 - 1;
				const rx = (rxPx * 2) / Math.max(1, width);
				const ry = (ryPx * 2) / Math.max(1, height);
				const cs = Math.cos(p.state === 2 ? 0 : p.tilt);
				const sn = Math.sin(p.state === 2 ? 0 : p.tilt);

				// 4 quad corners in rotated local space
				const corners: readonly (readonly [number, number])[] = [
					[-1, -1],
					[1, -1],
					[1, 1],
					[-1, 1],
				];
				for (let k = 0; k < 4; k++) {
					const lx = corners[k][0];
					const ly = corners[k][1];
					const ox = (lx * cs - ly * sn) * rx;
					const oy = (lx * sn + ly * cs) * ry;
					vertexData[ptr++] = cx + ox;
					vertexData[ptr++] = cy + oy;
					vertexData[ptr++] = lx;
					vertexData[ptr++] = ly;
					vertexData[ptr++] = rCh;
					vertexData[ptr++] = gCh;
					vertexData[ptr++] = bCh;
				}
			}

			vertexBuffer.update();
			renderer.render({
				container: mesh,
				target: texture,
				clear: true,
				clearColor: [0, 0, 0, 0],
			});
		},
		dispose() {
			mesh.destroy();
			shader.destroy();
			geometry.destroy();
			vertexBuffer.destroy();
			texture.destroy(true);
		},
	};
}
