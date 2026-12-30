// Single-draw-call WebGL2 Xieyi ink-wash spline renderer for the Traditional Chinese Ink
// Black-and-White Double Magpies ("黑白双喜鹊"), rendering 56 GPU VGG-16 distilled coherent
// brushstrokes with per-frame 3D Z-sorting, soft snow-buried claws, fading footprints & snow puffs.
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
import { computeNormalizedFrames } from "../composition.ts";
import {
	getMagpieClips,
	MAGPIE_SLOT_STYLES,
	MAGPIE_SLOTS,
	STRIDE,
	sampleClipPose,
} from "./clips.ts";
import { createMagpieSimulation, type MagpieAgent } from "./sim.ts";

const vertex = `#version 300 es
in vec2 aPos;
in vec2 aLocal;
in vec4 aColor;
in float aSoft;
in float aTaper;
out vec2 vLocal;
out vec4 vColor;
out float vSoft;
out float vTaper;
void main() {
  vLocal = aLocal;
  vColor = aColor;
  vSoft = aSoft;
  vTaper = aTaper;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const fragment = `#version 300 es
precision highp float;
in vec2 vLocal;
in vec4 vColor;
in float vSoft;
in float vTaper;
out vec4 outColor;
void main() {
  float ax = abs(vLocal.x);
  if (ax >= 1.0) discard;
  float yScale = vTaper > 0.001 ? pow(max(1e-4, 1.0 - ax * ax), 0.42 * vTaper) : 1.0;
  vec2 q = vec2(vLocal.x, vLocal.y / max(0.08, yScale));
  float d2 = dot(q, q);
  if (d2 >= 1.0) discard;
  float d = sqrt(d2 + 1e-6);
  float tooth = vTaper > 0.05
    ? sin(gl_FragCoord.x * 1.37 + gl_FragCoord.y * 0.91) *
      sin(gl_FragCoord.x * 0.43 - gl_FragCoord.y * 1.63) *
      0.075 * vTaper * smoothstep(0.32, 0.96, d)
    : 0.0;
  float t = clamp((d + tooth - (1.0 - vSoft)) / max(0.03, vSoft), 0.0, 1.0);
  float mask = 1.0 - t * t * (3.0 - 2.0 * t);
  float tipFade = 1.0 - 0.16 * vTaper * ax * ax;
  float a = vColor.a * mask * tipFade;
  outColor = vec4(vColor.rgb * a, a);
}
`;

// 10 floats per vertex: x, y (clip), lx, ly (-1..1), r, g, b, a, softness, taper
const FLOATS_PER_VERT = 10;
// Budget: 2 birds * (56 strokes + 2 shadow/snow-lip) + 14 prints * 6 + 32 puffs = 232 max quads
const MAX_QUADS = 260;

const CORNERS: readonly (readonly [number, number])[] = [
	[-1, -1],
	[1, -1],
	[1, 1],
	[-1, 1],
];

// Atmospheric winter snow-haze integration preserving crisp traditional ink black-and-white contrast
function applySnowMist(
	r255: number,
	g255: number,
	b255: number,
	alpha: number,
	mistVeil: number,
	visAlpha: number,
): [number, number, number, number] {
	const m = Math.max(0, Math.min(0.88, mistVeil));
	const r = (r255 / 255) * (1 - m) + 0.918 * m;
	const g = (g255 / 255) * (1 - m) + 0.922 * m;
	const b = (b255 / 255) * (1 - m) + 0.92 * m;
	return [r, g, b, alpha * visAlpha * (1 - m * 0.22)];
}

export function createMagpieLayer(sharedTexture?: RenderTexture) {
	const sim = createMagpieSimulation(9182);
	const vertexData = new Float32Array(MAX_QUADS * 4 * FLOATS_PER_VERT);
	const indices = new Uint32Array(MAX_QUADS * 6);
	for (let i = 0; i < MAX_QUADS; i++) {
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
		usage: 1 | 2,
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
				format: "float32x4",
				stride: FLOATS_PER_VERT * 4,
				offset: 4 * 4,
			},
			aSoft: {
				buffer: vertexBuffer,
				format: "float32",
				stride: FLOATS_PER_VERT * 4,
				offset: 8 * 4,
			},
			aTaper: {
				buffer: vertexBuffer,
				format: "float32",
				stride: FLOATS_PER_VERT * 4,
				offset: 9 * 4,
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
	state.blendMode = "normal";

	const mesh = new Mesh({ geometry, shader, state });
	mesh.eventMode = "none";

	const ownsTexture = !sharedTexture;
	const texture =
		sharedTexture ??
		RenderTexture.create({
			width: 1,
			height: 1,
			resolution: 1,
			antialias: false,
			scaleMode: "linear",
			autoGenerateMipmaps: false,
		});

	const sortOrder = new Uint8Array(MAGPIE_SLOTS);
	for (let i = 0; i < MAGPIE_SLOTS; i++) sortOrder[i] = i;

	let curW = 0;
	let curH = 0;
	let prevQuadCount = MAX_QUADS;
	let wasEmpty = false;
	let active = false;

	return {
		texture,
		sim,
		isActive: () => active,
		draw(renderer: WebGLRenderer, time: number, width: number, height: number) {
			if (width !== curW || height !== curH) {
				curW = width;
				curH = height;
				texture.resize(width, height);
				sim.resize(width, height);
				wasEmpty = false;
			}
			sim.advanceTo(time);

			let quadCount = 0;
			let ptr = 0;
			const invW = 2 / Math.max(1, width);
			const invH = 2 / Math.max(1, height);

			function pushQuad(
				px: number,
				py: number,
				rxPx: number,
				ryPx: number,
				theta: number,
				r: number,
				g: number,
				b: number,
				a: number,
				soft: number,
				taper = 0,
			) {
				if (quadCount >= MAX_QUADS || a <= 0.003) return;
				quadCount++;
				let rx = rxPx;
				let ry = ryPx;
				let ang = theta;
				if (taper > 0 && ry > rx) {
					rx = ryPx;
					ry = rxPx;
					ang += Math.PI * 0.5;
				}
				const cs = Math.cos(ang);
				const sn = Math.sin(ang);
				for (let k = 0; k < 4; k++) {
					const lx = CORNERS[k][0];
					const ly = CORNERS[k][1];
					const dx = lx * rx * cs - ly * ry * sn;
					const dy = lx * rx * sn + ly * ry * cs;
					vertexData[ptr++] = (px + dx) * invW - 1;
					vertexData[ptr++] = 1 - (py + dy) * invH;
					vertexData[ptr++] = lx;
					vertexData[ptr++] = ly;
					vertexData[ptr++] = r;
					vertexData[ptr++] = g;
					vertexData[ptr++] = b;
					vertexData[ptr++] = a;
					vertexData[ptr++] = soft;
					vertexData[ptr++] = taper;
				}
			}

			function pushSegment(
				x0: number,
				y0: number,
				x1: number,
				y1: number,
				halfW: number,
				r: number,
				g: number,
				b: number,
				a: number,
				soft = 0.5,
				taper = 0.45,
			) {
				const dx = x1 - x0;
				const dy = y1 - y0;
				const len = Math.hypot(dx, dy);
				if (len < 0.25) return;
				pushQuad(
					(x0 + x1) * 0.5,
					(y0 + y1) * 0.5,
					len * 0.54,
					halfW,
					Math.atan2(dy, dx),
					r,
					g,
					b,
					a,
					soft,
					taper,
				);
			}

			const frames = sim.frames;

			// 1. Fading snow claw prints left on the snow slope
			for (const pr of sim.prints) {
				const fade = 1 - pr.age / Math.max(0.01, pr.maxAge);
				const a = fade * fade * 0.26;
				if (a <= 0.006) continue;
				const cx = (frames.fx + frames.fw * pr.u) * width;
				const cy = (frames.fy + frames.fh * pr.v) * height;
				const uPx = pr.unitNorm * frames.fh * height;
				const toeLen = Math.max(2.0, uPx * 0.075);
				const toeW = Math.max(0.6, uPx * 0.016);
				for (const footOff of [-uPx * 0.04, uPx * 0.045]) {
					const fx = cx + footOff * pr.dir;
					const fy = cy + (footOff > 0 ? -uPx * 0.015 : 0);
					for (const ang of [-0.42, 0.0, 0.42]) {
						const dAng = (pr.dir > 0 ? 0 : Math.PI) + ang;
						pushSegment(
							fx,
							fy,
							fx + Math.cos(dAng) * toeLen,
							fy + Math.sin(dAng) * toeLen * 0.46,
							toeW,
							0.34,
							0.38,
							0.43,
							a,
							0.62,
						);
					}
				}
			}

			// 2. Render Bird 1 (step deeper back) then Bird 0 (slightly closer)
			const drawList: MagpieAgent[] = [sim.birds[1], sim.birds[0]];
			for (const bird of drawList) {
				if (bird.phase === "away" || bird.visAlpha <= 0.005) continue;
				const unitPx = bird.unitNorm * bird.scaleMul * frames.fh * height;
				const baseX = bird.screenX * width;
				const baseY = bird.screenY * height;
				if (baseX < -unitPx * 3 || baseX > width + unitPx * 3) continue;

				const pose = bird.outPose;
				// Soft cool snow contact shadow when standing on slope or perched on snow-capped cypress bough
				if (
					bird.phase === "on_slope" ||
					bird.phase === "perched" ||
					(bird.phase === "dropping" && bird.clipTime > 0.42)
				) {
					const torsoLift = Math.max(0, -pose[8 * STRIDE + 1] - 0.36);
					const liftFade = Math.max(0.28, 1 - torsoLift * 1.4);
					const shAlpha =
						(bird.phase === "perched" ? 0.16 : 0.22) *
						(1 - bird.mistVeil) *
						bird.visAlpha *
						liftFade;
					pushQuad(
						baseX,
						baseY + unitPx * 0.01,
						unitPx * 0.23 * liftFade,
						unitPx * 0.044 * liftFade,
						0,
						0.26,
						0.3,
						0.36,
						shAlpha,
						0.74,
					);
					pushQuad(
						baseX,
						baseY + unitPx * 0.006,
						unitPx * 0.11 * liftFade,
						unitPx * 0.024 * liftFade,
						0,
						0.22,
						0.26,
						0.32,
						shAlpha * 0.55,
						0.66,
					);
				}

				// Insertion-sort 56 coherent slots back-to-front by live interpolated 3D Z depth
				for (let i = 1; i < MAGPIE_SLOTS; i++) {
					const idx = sortOrder[i];
					const z = pose[idx * STRIDE + 6];
					let j = i - 1;
					while (j >= 0 && pose[sortOrder[j] * STRIDE + 6] > z) {
						sortOrder[j + 1] = sortOrder[j];
						j--;
					}
					sortOrder[j + 1] = idx;
				}

				for (let i = 0; i < MAGPIE_SLOTS; i++) {
					const slot = sortOrder[i];
					const k = slot * STRIDE;
					const al = pose[k + 5];
					if (al <= 0.012) continue;
					const style = MAGPIE_SLOT_STYLES[slot];
					const cx = pose[k] * bird.dir;
					const cy = pose[k + 1];
					const rxPx = Math.max(0.75, pose[k + 2] * unitPx);
					const ryPx = Math.max(0.65, pose[k + 3] * unitPx);
					const th = pose[k + 4] * bird.dir;
					const [r, g, b, a] = applySnowMist(
						style[0],
						style[1],
						style[2],
						al,
						bird.mistVeil,
						bird.visAlpha,
					);
					const elongation =
						Math.max(rxPx, ryPx) / Math.max(0.5, Math.min(rxPx, ryPx));
					const taper =
						elongation > 1.85 ? Math.min(0.76, (elongation - 1.85) * 0.24) : 0;
					pushQuad(
						baseX + cx * unitPx,
						baseY + cy * unitPx,
						rxPx,
						ryPx,
						th,
						r,
						g,
						b,
						a,
						style[3],
						taper,
					);
				}

				// Soft powder snow-lip feathering across bottom toe tips when standing on snow slope ("踏雪没爪")
				if (
					bird.phase === "on_slope" &&
					bird.clip !== "hop_step" &&
					bird.clip !== "hop_turn"
				) {
					pushQuad(
						baseX,
						baseY + unitPx * 0.016,
						unitPx * 0.2,
						unitPx * 0.032,
						0,
						0.962,
						0.966,
						0.968,
						0.46 * bird.visAlpha,
						0.85,
					);
				}
			}

			// 3. Delicate snow-dust motes shaken from cypress bough / touchdown / snow probes
			const dpr = Math.max(
				1,
				Math.min(2, width / Math.max(360, innerWidth || width)),
			);
			for (const pf of sim.puffs) {
				const prog = pf.age / Math.max(0.01, pf.maxAge);
				const env = Math.sin(Math.min(1, prog) * Math.PI);
				const rPx = pf.radiusPx * dpr * (0.9 + prog * 0.45);
				pushQuad(
					pf.x * width,
					pf.y * height,
					rPx,
					rPx,
					0,
					0.985,
					0.986,
					0.982,
					env * 0.72,
					0.78,
				);
			}

			if (quadCount === 0) {
				active = false;
				if (wasEmpty) return;
				if (prevQuadCount > 0) {
					vertexData.fill(0, 0, prevQuadCount * 4 * FLOATS_PER_VERT);
					vertexBuffer.update();
					prevQuadCount = 0;
				}
				renderer.render({
					container: mesh,
					target: texture,
					clear: true,
					clearColor: [0, 0, 0, 0],
				});
				wasEmpty = true;
				return;
			}

			active = true;
			wasEmpty = false;
			if (quadCount < prevQuadCount) {
				vertexData.fill(
					0,
					quadCount * 4 * FLOATS_PER_VERT,
					prevQuadCount * 4 * FLOATS_PER_VERT,
				);
			}
			prevQuadCount = quadCount;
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
			if (ownsTexture) texture.destroy(true);
		},
	};
}

/** Static Canvas2D fallback: renders our traditional ink Black-and-White Double Magpies. */
export function drawStaticMagpies(
	ctx: CanvasRenderingContext2D,
	width: number,
	height: number,
) {
	const clips = getMagpieClips();
	const frames = computeNormalizedFrames(width, height);
	const pose = new Float32Array(MAGPIE_SLOTS * STRIDE);
	const order = Array.from({ length: MAGPIE_SLOTS }, (_, i) => i);

	const staticSpecs = [
		{
			u: 0.494,
			v: 0.852,
			dir: -1 as const,
			unitNorm: 0.051,
			mist: 0.23,
			clip: "calm_stand" as const,
			uT: 0.55,
		},
		{
			u: 0.456,
			v: 0.865,
			dir: 1 as const,
			unitNorm: 0.056,
			mist: 0.18,
			clip: "peck_calm" as const,
			uT: 0.42,
		},
	];

	ctx.save();
	for (const sp of staticSpecs) {
		const unitPx = sp.unitNorm * frames.fh * height;
		const baseX = (frames.fx + frames.fw * sp.u) * width;
		const baseY = (frames.fy + frames.fh * sp.v) * height;
		if (baseX < -unitPx * 2 || baseX > width + unitPx * 2) continue;

		sampleClipPose(clips[sp.clip], sp.uT, pose);
		order.sort((a, b) => pose[a * STRIDE + 6] - pose[b * STRIDE + 6]);

		ctx.fillStyle = `rgba(72, 82, 96, ${(0.14 * (1 - sp.mist)).toFixed(3)})`;
		ctx.beginPath();
		ctx.ellipse(
			baseX,
			baseY + unitPx * 0.01,
			unitPx * 0.22,
			unitPx * 0.048,
			0,
			0,
			Math.PI * 2,
		);
		ctx.fill();

		for (const slot of order) {
			const k = slot * STRIDE;
			const al = pose[k + 5];
			if (al <= 0.015) continue;
			const sty = MAGPIE_SLOT_STYLES[slot];
			const [r, g, b, a] = applySnowMist(
				sty[0],
				sty[1],
				sty[2],
				al,
				sp.mist,
				1,
			);
			ctx.save();
			ctx.translate(
				baseX + pose[k] * sp.dir * unitPx,
				baseY + pose[k + 1] * unitPx,
			);
			ctx.rotate(pose[k + 4] * sp.dir);
			const rx = Math.max(0.75, pose[k + 2] * unitPx);
			const ry = Math.max(0.65, pose[k + 3] * unitPx);
			ctx.fillStyle = `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${a.toFixed(3)})`;
			ctx.beginPath();
			if (Math.max(rx, ry) / Math.max(0.5, Math.min(rx, ry)) > 2.0) {
				const maj = Math.max(rx, ry);
				const min = Math.min(rx, ry);
				if (ry > rx) ctx.rotate(Math.PI * 0.5);
				ctx.moveTo(-maj, 0);
				ctx.quadraticCurveTo(0, -min * 1.28, maj, 0);
				ctx.quadraticCurveTo(0, min * 1.28, -maj, 0);
				ctx.closePath();
			} else {
				ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
			}
			ctx.fill();
			ctx.restore();
		}
	}
	ctx.restore();
}
