// Single-draw-call WebGL2 articulated vector-stroke actor for the two foraging
// Beijing Azure-winged Magpies ("北京灰喜鹊 · 雪坡觅食"), rendered strictly from
// GPU-fitted soft-brush strokes (0 bitmap images).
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
import {
	MAGPIE_HEAD_STROKES,
	MAGPIE_TAIL_STROKES,
	MAGPIE_TORSO_STROKES,
	type MagpieStroke,
} from "./data.ts";
import {
	createMagpieSimulation,
	FOOT_ANCHOR,
	HIP_PIVOT,
	type MagpieState,
	NECK_PIVOT,
	TAIL_PIVOT,
} from "./sim.ts";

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
  // Exact match to our GPU differentiable brush-wash renderer (smooth core -> feathered Xuan edge).
  float t = clamp((d - (1.0 - vSoft)) / max(0.02, vSoft), 0.0, 1.0);
  float mask = 1.0 - t * t * (3.0 - 2.0 * t);
  float a = vColor.a * mask;
  // Premultiplied output for exact Porter-Duff source-over compositing in PixiJS v8 normal blend.
  outColor = vec4(vColor.rgb * a, a);
}
`;

// 9 floats per vertex: x, y (clip), lx, ly (-1..1), r, g, b, a, softness
const FLOATS_PER_VERT = 9;
// Budget: 2 birds * (121 strokes + 8 leg/shadow quads) + 12 prints * 6 + 20 puffs = ~350 max quads
const MAX_QUADS = 384;

const CORNERS: readonly (readonly [number, number])[] = [
	[-1, -1],
	[1, -1],
	[1, 1],
	[-1, 1],
];

function rotPt(
	x: number,
	y: number,
	px: number,
	py: number,
	ang: number,
): [number, number] {
	const dx = x - px;
	const dy = y - py;
	const c = Math.cos(ang);
	const s = Math.sin(ang);
	return [px + dx * c - dy * s, py + dx * s + dy * c];
}

// Recessed snow-slope winter mist integration (matching A1-甲 atmosphere)
function applyWinterVeil(
	r255: number,
	g255: number,
	b255: number,
	alpha: number,
	mistVeil: number,
): [number, number, number, number] {
	let r = r255 / 255;
	let g = g255 / 255;
	let b = b255 / 255;
	const lum = r * 0.299 + g * 0.587 + b * 0.114;
	const desat = 0.15;
	r = r * (1 - desat) + lum * desat;
	g = g * (1 - desat) + lum * desat;
	b = b * (1 - desat) + lum * desat;
	// Lift harsh pine-soot ink gently toward cool snow-mist Xuan tone
	r = r * (1 - mistVeil) + 0.91 * mistVeil;
	g = g * (1 - mistVeil) + 0.914 * mistVeil;
	b = b * (1 - mistVeil) + 0.906 * mistVeil;
	return [r, g, b, alpha * (1 - mistVeil * 0.22)];
}

export function createMagpieLayer() {
	const sim = createMagpieSimulation(8042);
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
		usage: 1 | 2, // VERTEX | COPY_DST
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
				if (quadCount >= MAX_QUADS || a <= 0.002) return;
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
				soft = 0.45,
			) {
				const mx = (x0 + x1) * 0.5;
				const my = (y0 + y1) * 0.5;
				const dx = x1 - x0;
				const dy = y1 - y0;
				const len = Math.hypot(dx, dy);
				if (len < 0.25) return;
				pushQuad(
					mx,
					my,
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

			// 1. Delicate fading snow claw prints left behind after snow-hops
			for (const pr of sim.prints) {
				const fade = 1 - pr.age / Math.max(0.01, pr.maxAge);
				const a = fade * fade * 0.28;
				if (a <= 0.005) continue;
				const cx = (frames.fx + frames.fw * pr.u) * width;
				const cy = (frames.fy + frames.fh * pr.v) * height;
				const boxPx = pr.scale * frames.fh * height;
				const toeLen = Math.max(2.2, boxPx * 0.068);
				const toeW = Math.max(0.65, boxPx * 0.015);
				for (const footOff of [-boxPx * 0.04, boxPx * 0.055]) {
					const fx = cx + footOff * pr.facing;
					const fy = cy + (footOff > 0 ? -boxPx * 0.018 : 0);
					// 3 radiating avian toes pressed gently into pale blue-grey snow
					for (const ang of [-0.42, 0.0, 0.42]) {
						const dir = (pr.facing > 0 ? Math.PI : 0) + ang;
						pushSegment(
							fx,
							fy,
							fx + Math.cos(dir) * toeLen,
							fy + Math.sin(dir) * toeLen * 0.48,
							toeW,
							0.34,
							0.4,
							0.47,
							a,
							0.6,
						);
					}
				}
			}

			// 2. Render Bird 1 (step farther back) BEFORE Bird 0 (slightly nearer)
			const drawOrder: MagpieState[] = [sim.birds[1], sim.birds[0]];
			for (const bird of drawOrder) {
				const boxPx = bird.boxHeightNorm * frames.fh * height;
				const baseX = bird.screenX * width;
				const groundY = (frames.fy + frames.fh * bird.v) * height;
				const birdY = bird.screenY * height;

				// Cull gracefully if portrait framing places the slope outside the narrow screen
				if (baseX < -boxPx || baseX > width + boxPx) continue;

				// Soft cool-indigo snow indentation shadow right under belly/feet
				const hopScale = Math.max(0.55, 1 - (bird.hopLift / 0.015) * 0.38);
				const shadowAlpha = 0.17 * (1 - bird.mistVeil) * hopScale;
				pushQuad(
					baseX + bird.facing * boxPx * 0.04,
					groundY + boxPx * 0.005,
					boxPx * 0.16 * hopScale,
					boxPx * 0.042 * hopScale,
					0,
					0.28,
					0.34,
					0.42,
					shadowAlpha,
					0.86,
				);

				// Helper mapping canonical [0..1] bird coordinate to screen pixel
				const mapPt = (nx: number, ny: number): [number, number] => [
					baseX + (nx - FOOT_ANCHOR[0]) * bird.facing * boxPx,
					birdY + (ny - FOOT_ANCHOR[1]) * boxPx,
				];

				// Crisp slender ink legs & claws softly nestled into fresh snow ("踏雪没爪")
				const legFlex = bird.action === "hop" ? 0.045 : 0;
				const [legR, legG, legB, legA] = applyWinterVeil(
					46,
					44,
					42,
					0.72,
					bird.mistVeil,
				);
				const legThick = Math.max(0.85, boxPx * 0.0145);
				const [t1x, t1y] = mapPt(102 / 256, 134 / 256);
				const [f1x, f1y] = mapPt(82 / 256, 165 / 256 - legFlex);
				const [t2x, t2y] = mapPt(116 / 256, 130 / 256);
				const [f2x, f2y] = mapPt(103 / 256, 158 / 256 - legFlex);
				// Back leg (slightly lighter) then front leg
				pushSegment(
					t2x,
					t2y,
					f2x,
					f2y,
					legThick * 0.9,
					legR,
					legG,
					legB,
					legA * 0.78,
				);
				pushSegment(t1x, t1y, f1x, f1y, legThick, legR, legG, legB, legA);
				// Softened claws tucked gently into snow powder (lower alpha so never "pasted")
				const clawLen = Math.max(2.4, boxPx * 0.062);
				for (const [fx, fy, fa] of [
					[f2x, f2y, legA * 0.45],
					[f1x, f1y, legA * 0.58],
				] as const) {
					pushSegment(
						fx + bird.facing * clawLen * 0.42,
						fy + boxPx * 0.004,
						fx - bird.facing * clawLen * 0.78,
						fy + boxPx * 0.008,
						legThick * 0.8,
						legR,
						legG,
						legB,
						fa,
						0.62,
					);
				}

				const emitPart = (
					strokes: readonly MagpieStroke[],
					partPivot: readonly [number, number] | null,
					partAngle: number,
				) => {
					for (let i = 0; i < strokes.length; i++) {
						const s = strokes[i];
						let x = s[0];
						let y = s[1];
						let ang = s[4];
						if (partPivot) {
							[x, y] = rotPt(x, y, partPivot[0], partPivot[1], partAngle);
							ang += partAngle;
						}
						[x, y] = rotPt(x, y, HIP_PIVOT[0], HIP_PIVOT[1], bird.bodyPitch);
						ang += bird.bodyPitch;

						const [sx, sy] = mapPt(x, y);
						const [r, g, b, a] = applyWinterVeil(
							s[5],
							s[6],
							s[7],
							s[8],
							bird.mistVeil,
						);
						pushQuad(
							sx,
							sy,
							Math.max(0.7, s[2] * boxPx),
							Math.max(0.6, s[3] * boxPx),
							ang * bird.facing,
							r,
							g,
							b,
							a,
							s[9],
						);
					}
				};

				// Seamless back-to-front painter's order: Tail -> Torso & Azure Wing -> Head & Beak
				emitPart(MAGPIE_TAIL_STROKES, TAIL_PIVOT, bird.tailPitch);
				emitPart(MAGPIE_TORSO_STROKES, null, 0);
				emitPart(MAGPIE_HEAD_STROKES, NECK_PIVOT, bird.headPitch);
			}

			// 3. Delicate snow-dust motes kicked up by pecking beaks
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
					0.985,
					0.978,
					env * 0.72,
					0.78,
				);
			}

			// Collapse remaining unused quads to zero area cleanly
			const usedFloats = quadCount * 4 * FLOATS_PER_VERT;
			vertexData.fill(0, usedFloats);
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

/** Static Canvas2D fallback renderer for the two A1-甲 foraging Beijing Azure-winged Magpies. */
export function drawStaticMagpies(
	ctx: CanvasRenderingContext2D,
	width: number,
	height: number,
) {
	const sim = createMagpieSimulation(8042);
	sim.resize(width, height);
	const frames = sim.frames;
	ctx.save();
	for (const bird of [sim.birds[1], sim.birds[0]]) {
		const boxPx = bird.boxHeightNorm * frames.fh * height;
		const baseX = bird.screenX * width;
		const birdY = bird.screenY * height;
		if (baseX < -boxPx || baseX > width + boxPx) continue;

		// Soft snow contact shadow
		ctx.fillStyle = `rgba(72, 86, 106, ${(0.14 * (1 - bird.mistVeil)).toFixed(3)})`;
		ctx.beginPath();
		ctx.ellipse(
			baseX + bird.facing * boxPx * 0.04,
			birdY + boxPx * 0.005,
			boxPx * 0.15,
			boxPx * 0.04,
			0,
			0,
			Math.PI * 2,
		);
		ctx.fill();

		const mapPt = (nx: number, ny: number): [number, number] => [
			baseX + (nx - FOOT_ANCHOR[0]) * bird.facing * boxPx,
			birdY + (ny - FOOT_ANCHOR[1]) * boxPx,
		];

		// Subtle legs
		const [lr, lg, lb, la] = applyWinterVeil(46, 44, 42, 0.68, bird.mistVeil);
		ctx.strokeStyle = `rgba(${Math.round(lr * 255)},${Math.round(lg * 255)},${Math.round(lb * 255)},${la.toFixed(3)})`;
		ctx.lineWidth = Math.max(1, boxPx * 0.022);
		ctx.lineCap = "round";
		for (const [tx, ty, fx, fy] of [
			[116 / 256, 130 / 256, 103 / 256, 158 / 256],
			[102 / 256, 134 / 256, 82 / 256, 165 / 256],
		]) {
			const [x0, y0] = mapPt(tx, ty);
			const [x1, y1] = mapPt(fx, fy);
			ctx.beginPath();
			ctx.moveTo(x0, y0);
			ctx.lineTo(x1, y1);
			ctx.stroke();
		}

		const drawPart = (
			strokes: readonly MagpieStroke[],
			pivot: readonly [number, number] | null,
			partAng: number,
		) => {
			for (const s of strokes) {
				let x = s[0];
				let y = s[1];
				let ang = s[4];
				if (pivot) {
					[x, y] = rotPt(x, y, pivot[0], pivot[1], partAng);
					ang += partAng;
				}
				[x, y] = rotPt(x, y, HIP_PIVOT[0], HIP_PIVOT[1], bird.bodyPitch);
				ang += bird.bodyPitch;
				const [sx, sy] = mapPt(x, y);
				const [r, g, b, a] = applyWinterVeil(
					s[5],
					s[6],
					s[7],
					s[8],
					bird.mistVeil,
				);
				ctx.save();
				ctx.translate(sx, sy);
				ctx.rotate(ang * bird.facing);
				ctx.fillStyle = `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${a.toFixed(3)})`;
				ctx.beginPath();
				ctx.ellipse(
					0,
					0,
					Math.max(0.7, s[2] * boxPx),
					Math.max(0.6, s[3] * boxPx),
					0,
					0,
					Math.PI * 2,
				);
				ctx.fill();
				ctx.restore();
			}
		};

		drawPart(MAGPIE_TAIL_STROKES, TAIL_PIVOT, bird.tailPitch);
		drawPart(MAGPIE_TORSO_STROKES, null, 0);
		drawPart(MAGPIE_HEAD_STROKES, NECK_PIVOT, bird.headPitch);
	}
	ctx.restore();
}
