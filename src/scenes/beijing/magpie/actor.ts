// Single-draw-call WebGL2 Xieyi ink-wash spline renderer for the Beijing Azure-winged Magpies
// ("北京灰喜鹊 · 写意活禽"), rendering GPU-distilled 46-slot coherent 3D brushstrokes with
// per-frame 3D Z-sorting, soft snow-buried claws, fading footprints, and snow-dust puffs (0 images).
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
out vec2 vLocal;
out vec4 vColor;
out float vSoft;
void main() {
  vLocal = aLocal;
  vColor = aColor;
  vSoft = aSoft;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const fragment = `#version 300 es
precision highp float;
in vec2 vLocal;
in vec4 vColor;
in float vSoft;
out vec4 outColor;
void main() {
  float d2 = dot(vLocal, vLocal);
  if (d2 >= 1.0) discard;
  float d = sqrt(d2 + 1e-6);
  float t = clamp((d - (1.0 - vSoft)) / max(0.03, vSoft), 0.0, 1.0);
  float mask = 1.0 - t * t * (3.0 - 2.0 * t);
  float a = vColor.a * mask;
  outColor = vec4(vColor.rgb * a, a);
}
`;

// 9 floats per vertex: x, y (clip), lx, ly (-1..1), r, g, b, a, softness
const FLOATS_PER_VERT = 9;
// Budget: 2 birds * (46 strokes + 2 shadow/snow-lip) + 14 prints * 6 + 32 puffs = 212 max quads
const MAX_QUADS = 240;

const CORNERS: readonly (readonly [number, number])[] = [
	[-1, -1],
	[1, -1],
	[1, 1],
	[-1, 1],
];

// Atmospheric winter snow-haze veil matching the painting's cool Xuan ink palette
function applySnowMist(
	r255: number,
	g255: number,
	b255: number,
	alpha: number,
	mistVeil: number,
	visAlpha: number,
): [number, number, number, number] {
	const m = Math.max(0, Math.min(0.88, mistVeil));
	const r = (r255 / 255) * (1 - m) + 0.915 * m;
	const g = (g255 / 255) * (1 - m) + 0.92 * m;
	const b = (b255 / 255) * (1 - m) + 0.918 * m;
	return [r, g, b, alpha * visAlpha * (1 - m * 0.25)];
}

export function createMagpieLayer() {
	const sim = createMagpieSimulation(9057);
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

	const texture = RenderTexture.create({
		width: 1,
		height: 1,
		resolution: 1,
		antialias: false,
		scaleMode: "linear",
		autoGenerateMipmaps: false,
	});

	// Reusable tiny Z-sort index array (46 elements -> ~0.002ms insertion sort!)
	const sortOrder = new Uint8Array(MAGPIE_SLOTS);
	for (let i = 0; i < MAGPIE_SLOTS; i++) sortOrder[i] = i;

	let curW = 0;
	let curH = 0;

	return {
		texture,
		sim,
		draw(renderer: WebGLRenderer, time: number, width: number, height: number) {
			if (width !== curW || height !== curH) {
				curW = width;
				curH = height;
				texture.resize(width, height);
				sim.resize(width, height);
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
			) {
				if (quadCount >= MAX_QUADS || a <= 0.003) return;
				quadCount++;
				const cs = Math.cos(theta);
				const sn = Math.sin(theta);
				for (let k = 0; k < 4; k++) {
					const lx = CORNERS[k][0];
					const ly = CORNERS[k][1];
					const dx = lx * rxPx * cs - ly * ryPx * sn;
					const dy = lx * rxPx * sn + ly * ryPx * cs;
					vertexData[ptr++] = (px + dx) * invW - 1;
					vertexData[ptr++] = 1 - (py + dy) * invH;
					vertexData[ptr++] = lx;
					vertexData[ptr++] = ly;
					vertexData[ptr++] = r;
					vertexData[ptr++] = g;
					vertexData[ptr++] = b;
					vertexData[ptr++] = a;
					vertexData[ptr++] = soft;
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
				);
			}

			const frames = sim.frames;

			// 1. Delicate fading snow claw prints left on the slope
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
							0.36,
							0.42,
							0.48,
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
				// Soft cool snow contact shadow ONLY when near/on snow slope!
				if (
					bird.phase === "on_slope" ||
					(bird.phase === "landing" && bird.clipTime > 0.52) ||
					(bird.phase === "takeoff" && bird.clipTime < 0.36)
				) {
					// Track pelvis horizontal X (slot 8 torso center) for accurate ground shadow during hop!
					const torsoX = pose[8 * STRIDE] * bird.dir;
					const torsoLift = Math.max(0, -pose[8 * STRIDE + 1] - 0.36);
					const liftFade = Math.max(0.25, 1 - torsoLift * 1.4);
					const shAlpha = 0.15 * (1 - bird.mistVeil) * bird.visAlpha * liftFade;
					pushQuad(
						baseX + torsoX * unitPx,
						baseY + unitPx * 0.01,
						unitPx * 0.24 * liftFade,
						unitPx * 0.055 * liftFade,
						0,
						0.3,
						0.36,
						0.43,
						shAlpha,
						0.88,
					);
				}

				// Insertion-sort 46 coherent slots back-to-front by live interpolated 3D Z depth!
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
					const tailPlump = slot >= 14 && slot <= 18 ? 1.24 : 1.0;
					const ryPx = Math.max(0.65, pose[k + 3] * unitPx * tailPlump);
					const th = pose[k + 4] * bird.dir;
					const [r, g, b, a] = applySnowMist(
						style[0],
						style[1],
						style[2],
						al,
						bird.mistVeil,
						bird.visAlpha,
					);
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
					);
				}

				// Whisper-soft powder snow lip right over bottommost 1.5px of toes ("踏雪没爪")
				if (bird.phase === "on_slope" && bird.clip !== "hop") {
					pushQuad(
						baseX + pose[8 * STRIDE] * bird.dir * unitPx * 0.4,
						baseY + unitPx * 0.015,
						unitPx * 0.2,
						unitPx * 0.032,
						0,
						0.96,
						0.965,
						0.968,
						0.45 * bird.visAlpha,
						0.85,
					);
				}
			}

			// 3. Delicate snow-dust motes shaken from cypress bough / landing / pecking / feather ruffle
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

			vertexData.fill(0, quadCount * 4 * FLOATS_PER_VERT);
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

/** Static Canvas2D fallback: renders one poised & one probing Xieyi magpie on the snow slope. */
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
			unitNorm: 0.05,
			mist: 0.26,
			clip: "alert" as const,
			uT: 0.35,
		},
		{
			u: 0.456,
			v: 0.865,
			dir: 1 as const,
			unitNorm: 0.056,
			mist: 0.2,
			clip: "peck" as const,
			uT: 0.46,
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

		ctx.fillStyle = `rgba(76, 92, 110, ${(0.14 * (1 - sp.mist)).toFixed(3)})`;
		ctx.beginPath();
		ctx.ellipse(
			baseX,
			baseY + unitPx * 0.01,
			unitPx * 0.22,
			unitPx * 0.05,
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
			ctx.fillStyle = `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${a.toFixed(3)})`;
			ctx.beginPath();
			ctx.ellipse(
				0,
				0,
				Math.max(0.75, pose[k + 2] * unitPx),
				Math.max(0.65, pose[k + 3] * unitPx),
				0,
				0,
				Math.PI * 2,
			);
			ctx.fill();
			ctx.restore();
		}
	}
	ctx.restore();
}
