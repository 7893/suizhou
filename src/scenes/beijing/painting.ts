import { createBrush } from "../../drawing/brush.ts";
import { paintingLayers } from "../../drawing/layers.ts";
import { paintPaper } from "../ink/paper.ts";
import {
	landscapeHeight,
	portraitScroll,
	templeAnchor,
} from "./composition.ts";
import { canopyStrokes, foregroundClarityStrokes } from "./detail-strokes.ts";
import { foregroundAccents } from "./foreground-data.ts";
import { texturedStrokes } from "./foreground-strokes.ts";
import { drawingHeight, drawingWidth, inkWashes } from "./ink-data.ts";
import {
	jiaomoAccentStrokes,
	portraitCrownOrigin,
	portraitCrownStrokes,
	portraitCrownWashes,
} from "./masterpiece-data.ts";
import { daylightPaper, daylightPigments } from "./pigments.ts";
import { paintPressureStrokes } from "./pressure-strokes.ts";
import { roofStrokes } from "./roof-data.ts";

const inkLayers = ["far", "city", "foreground"] as const;
export const beijingLayers = ["paper", ...inkLayers] as const;
type InkLayer = (typeof inkLayers)[number];
type Frame = readonly [x: number, y: number, width: number, height: number];
type Pt = readonly [number, number];

const paths = new Map<
	InkLayer,
	readonly { path: Path2D; color: string; opacity: number }[]
>();
let crownWashPaths:
	| readonly { path: Path2D; color: string; opacity: number }[]
	| undefined;

function seededRng(seed: number) {
	let s = seed | 0;
	return () => {
		s = (s + 0x6d2b79f5) | 0;
		let t = Math.imul(s ^ (s >>> 15), 1 | s);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function gauss(rng: () => number) {
	return ((rng() + rng() + rng()) / 3 - 0.5) * 2.4;
}

/**
 * Recursive midpoint polygon deformation (Tyler Hobbs generative watercolor method):
 * displaces midpoints orthogonally with Gaussian variance scaled by segment length.
 */
function deformPoly(
	pts: readonly Pt[],
	rng: () => number,
	variance: number,
	rounds: number,
): Pt[] {
	let cur: Pt[] = [...pts];
	let scale = variance;
	for (let r = 0; r < rounds; r++) {
		const next: Pt[] = [];
		const n = cur.length;
		for (let i = 0; i < n; i++) {
			const a = cur[i];
			const b = cur[(i + 1) % n];
			const dx = b[0] - a[0];
			const dy = b[1] - a[1];
			const len = Math.hypot(dx, dy) || 1;
			const nx = -dy / len;
			const ny = dx / len;
			const offset = gauss(rng) * len * scale;
			next.push(a);
			next.push([
				(a[0] + b[0]) * 0.5 + nx * offset,
				(a[1] + b[1]) * 0.5 + ny * offset,
			]);
		}
		cur = next;
		scale *= 0.62;
	}
	return cur;
}

/**
 * Multi-layer organic watercolor wash: builds a gently deformed base ellipse and stacks
 * translucent independently perturbed glazes for hand-brushed pigment pooling (zero airbrush ovals).
 */
function watercolorWash(
	ctx: CanvasRenderingContext2D,
	cx: number,
	cy: number,
	rx: number,
	ry: number,
	rgb: string,
	alpha: number,
	seed: number,
	angle = 0,
	layers = 10,
	variance = 0.24,
) {
	const rng = seededRng(seed);
	const sides = 12;
	const oval: Pt[] = [];
	for (let i = 0; i < sides; i++) {
		const th = (i / sides) * Math.PI * 2;
		oval.push([Math.cos(th), Math.sin(th)]);
	}
	const base = deformPoly(oval, rng, variance * 0.72, 2);

	ctx.save();
	ctx.translate(cx, cy);
	if (angle) ctx.rotate(angle);
	ctx.scale(rx, ry);
	const perLayer = (alpha / layers) * 1.18;
	for (let l = 0; l < layers; l++) {
		const spread = 0.76 + (l / Math.max(1, layers - 1)) * 0.36;
		const poly = deformPoly(base, rng, variance * 0.85, 1);
		ctx.beginPath();
		for (let i = 0; i < poly.length; i++) {
			const px = poly[i][0] * spread;
			const py = poly[i][1] * spread;
			if (i === 0) ctx.moveTo(px, py);
			else ctx.lineTo(px, py);
		}
		ctx.closePath();
		ctx.fillStyle = `rgba(${rgb},${perLayer.toFixed(4)})`;
		ctx.fill();
	}
	ctx.restore();
}

function traceContours(contours: string) {
	const data = atob(contours);
	const path = new Path2D();
	let offset = 0;
	const read = () => {
		let value = 0;
		let shift = 0;
		let byte: number;
		do {
			byte = data.charCodeAt(offset++);
			value |= (byte & 127) << shift;
			shift += 7;
		} while (byte >= 128);
		return value;
	};
	const signed = (value: number) => (value & 1 ? -(value + 1) / 2 : value / 2);
	while (offset < data.length) {
		const count = read();
		let x = read();
		let y = read();
		path.moveTo(x, y);
		for (let i = 1; i < count; i++) {
			const step = data.charCodeAt(offset++);
			if (step === 255) {
				x += signed(read());
				y += signed(read());
			} else {
				x += Math.floor(step / 11) - 5;
				y += (step % 11) - 5;
			}
			path.lineTo(x, y);
		}
		path.closePath();
	}
	return path;
}

/**
 * Pure organic shallow-jiang (浅绛) mineral watercolor washes inside existing Temple of Heaven
 * & palace wall contours (strictly source-atop, zero hard outline lines).
 */
function paintTempleSoftWashes(ctx: CanvasRenderingContext2D) {
	ctx.save();
	ctx.globalCompositeOperation = "source-atop";
	ctx.globalAlpha = 1;

	// Triple glazed blue-slate eaves ("花青" mineral wash pooling beneath snow rims)
	watercolorWash(ctx, 1020, 392, 46, 11, "32,56,82", 0.33, 1011, 0, 5, 0.2);
	watercolorWash(ctx, 1020, 422, 62, 12, "32,56,82", 0.34, 1023, 0, 5, 0.2);
	watercolorWash(ctx, 1020, 446, 74, 13, "30,54,80", 0.35, 1037, 0, 5, 0.2);

	// Crisp warm mineral gold finial ("泥金" crowning the triple eaves without outer yellow halo)
	watercolorWash(ctx, 1020, 353, 6.5, 12, "198,154,62", 0.48, 1049, 0, 5, 0.14);

	// Weathered cinnabar & subtle aged ochre mottling ("朱磦" + "淡赭") on pavilion columns & palace wall
	watercolorWash(ctx, 1020, 464, 50, 14, "148,70,56", 0.19, 1061, 0, 4, 0.22);
	watercolorWash(
		ctx,
		1205,
		486,
		86,
		25,
		"146,68,54",
		0.16,
		1073,
		-0.1,
		4,
		0.26,
	);
	watercolorWash(
		ctx,
		1185,
		489,
		54,
		17,
		"134,82,58",
		0.09,
		1087,
		-0.08,
		3,
		0.28,
	);
	watercolorWash(
		ctx,
		1236,
		482,
		48,
		16,
		"152,66,52",
		0.085,
		1099,
		-0.12,
		3,
		0.28,
	);

	// Subtle cool ink-slate coping shadow under the snow-draped red wall ridge
	watercolorWash(ctx, 1200, 461, 85, 7, "48,58,68", 0.24, 1117, -0.11, 4, 0.18);

	// Three-tier white marble circular altar ("汉白玉须弥座" clear cool-stone recessed shadows)
	watercolorWash(ctx, 1004, 480, 82, 4.2, "78,94,110", 0.24, 1129, 0, 4, 0.16);
	watercolorWash(ctx, 996, 492, 88, 4.4, "78,94,110", 0.25, 1141, 0, 4, 0.16);
	watercolorWash(ctx, 986, 505, 86, 4.8, "76,92,108", 0.23, 1153, 0, 4, 0.16);

	ctx.restore();
}

/**
 * Paint the botanical GPU-distilled ancient cypress crown on portrait & half-screen scrolls
 * using exact packed vector contours + tapered calligraphic strokes, plus a stepped left
 * shoulder bough cloned from the same ink washes so y=0 never needs a blurry radial eraser.
 */
function paintPortraitCrown(ctx: CanvasRenderingContext2D, frame: Frame) {
	if (!crownWashPaths) {
		crownWashPaths = portraitCrownWashes.map(([color, opacity, contours]) => ({
			path: traceContours(contours),
			color: daylightPigments[color] ?? color,
			opacity,
		}));
	}
	const [fx, fy, fw, fh] = frame;
	const [ox, oy] = portraitCrownOrigin;
	ctx.save();
	ctx.translate(fx, fy);
	ctx.scale(fw / drawingWidth, fh / drawingHeight);

	// Stepped natural pine-needle left shoulder bridging x=22..182 across y=0 cleanly
	ctx.save();
	ctx.translate(212, -26);
	ctx.scale(-0.56, 0.52);
	for (const { color, opacity, path } of crownWashPaths) {
		ctx.fillStyle = color;
		ctx.globalAlpha = opacity * 0.92;
		ctx.fill(path, "evenodd");
	}
	ctx.restore();

	// Main botanical cypress apex crown (x=151..423, y=-61..33)
	ctx.save();
	ctx.translate(ox, oy);
	for (const { color, opacity, path } of crownWashPaths) {
		ctx.fillStyle = color;
		ctx.globalAlpha = opacity;
		ctx.fill(path, "evenodd");
	}
	ctx.restore();
	ctx.globalAlpha = 1;
	paintPressureStrokes(ctx, portraitCrownStrokes, "bristle");
	ctx.restore();
}

/**
 * Whisper-light warm-neutral snowdrift contours across the lower-right snowfield,
 * keeping open Xuan paper snow clean and luminous ("雪后初晴") without cool-purple mud.
 */
function paintRightSnowfieldContour(
	ctx: CanvasRenderingContext2D,
	W: number,
	H: number,
	portrait: boolean,
) {
	const drifts = portrait
		? [
				{
					x: 0.78,
					y: 0.545,
					rx: 0.26,
					ry: 0.018,
					a: 0.048,
					rot: -0.04,
					s: 2101,
				},
				{
					x: 0.64,
					y: 0.645,
					rx: 0.3,
					ry: 0.022,
					a: 0.036,
					rot: 0.03,
					s: 2113,
				},
				{
					x: 0.74,
					y: 0.875,
					rx: 0.28,
					ry: 0.024,
					a: 0.034,
					rot: -0.03,
					s: 2141,
				},
			]
		: [
				// Soft cool-ash shadow tucked gently beneath palace red wall & marble terrace
				{
					x: 0.86,
					y: 0.742,
					rx: 0.22,
					ry: 0.021,
					a: 0.058,
					rot: -0.04,
					s: 2203,
				},
				// Gentle snow-slope undulations near foreground rock toe & lower margin
				{
					x: 0.52,
					y: 0.865,
					rx: 0.22,
					ry: 0.028,
					a: 0.042,
					rot: 0.05,
					s: 2219,
				},
				{
					x: 0.86,
					y: 0.89,
					rx: 0.22,
					ry: 0.026,
					a: 0.04,
					rot: -0.05,
					s: 2251,
				},
				{
					x: 0.64,
					y: 0.94,
					rx: 0.25,
					ry: 0.024,
					a: 0.034,
					rot: 0.02,
					s: 2269,
				},
			];

	for (const d of drifts) {
		watercolorWash(
			ctx,
			W * d.x,
			H * d.y,
			W * d.rx,
			H * d.ry,
			"170,173,174",
			d.a,
			d.s,
			d.rot,
			9,
			0.24,
		);
	}

	// Luminous warm snow-crest clearing catching the winter sun-break
	watercolorWash(
		ctx,
		W * (portrait ? 0.65 : 0.68),
		H * (portrait ? 0.6 : 0.78),
		W * (portrait ? 0.34 : 0.28),
		H * 0.04,
		"253,250,244",
		0.2,
		2293,
		-0.02,
		8,
		0.22,
	);
}

function paintWashes(
	ctx: CanvasRenderingContext2D,
	name: InkLayer,
	frame: Frame,
) {
	let washes = paths.get(name);
	if (!washes) {
		const entries =
			name === "foreground"
				? [...inkWashes.foreground, ...foregroundAccents]
				: inkWashes[name];
		washes = entries.map(([color, opacity, contours]) => ({
			path: traceContours(contours),
			color: daylightPigments[color] ?? color,
			opacity,
		}));
		paths.set(name, washes);
	}

	const [x, y, width, height] = frame;
	ctx.save();
	ctx.translate(x, y);
	ctx.scale(width / drawingWidth, height / drawingHeight);
	for (const { color, opacity, path } of washes) {
		ctx.fillStyle = color;
		ctx.globalAlpha = opacity;
		ctx.fill(path, "evenodd");
	}
	ctx.globalAlpha = 1;
	if (name === "city") {
		paintTempleSoftWashes(ctx);
		paintPressureStrokes(ctx, roofStrokes, "wet");
	}
	if (name === "foreground") {
		paintPressureStrokes(ctx, texturedStrokes, "dryBrush");
		paintPressureStrokes(ctx, canopyStrokes, "bristle");
		paintPressureStrokes(ctx, foregroundClarityStrokes, "bristle");
		paintPressureStrokes(ctx, jiaomoAccentStrokes, "bristle");
	}
	ctx.restore();
}

function portraitFrames(W: number, H: number): Record<InkLayer, Frame> {
	const { temple, cypress } = portraitScroll;
	const ratio = drawingHeight / drawingWidth;
	// Preserve true 16:9 proportions across all layers so nothing looks vertically squashed,
	// and align far & city onto one continuous distant horizon above an open breathing snowfield.
	const cityWidth = Math.min(W * temple.width, H * 1.08);
	const cityHeight = cityWidth * ratio;
	const cityFrame: Frame = [
		W * temple.x - cityWidth * templeAnchor.x,
		H * temple.y - cityHeight * templeAnchor.y,
		cityWidth,
		cityHeight,
	];
	const fgWidth = Math.min(W * cypress.width, H * 0.92);
	const fgHeight = fgWidth * ratio * 1.05;
	const fgFrame: Frame = [
		-W * cypress.crop,
		H - fgHeight * 0.925,
		fgWidth,
		fgHeight,
	];
	return {
		far: cityFrame,
		city: cityFrame,
		foreground: fgFrame,
	};
}

/**
 * On portrait vertical scrolls where foreground sits lower than the distant horizon,
 * softly fade out the faint background-horizon wood clump baked into the right edge of
 * foreground so no pale trees float disconnected in the open lower snowfield.
 */
function clearPortraitFloatingTrees(
	ctx: CanvasRenderingContext2D,
	frame: Frame,
) {
	const [fx, fy, fw, fh] = frame;
	const eraseElliptical = (
		nx: number,
		ny: number,
		rx: number,
		ry: number,
		peak = 1,
	) => {
		ctx.save();
		ctx.globalCompositeOperation = "destination-out";
		ctx.translate(fx + fw * nx, fy + fh * ny);
		ctx.scale(fw * rx, fh * ry);
		const g = ctx.createRadialGradient(0, 0, 0.12, 0, 0, 1);
		g.addColorStop(0, `rgba(0,0,0,${peak})`);
		g.addColorStop(0.62, `rgba(0,0,0,${peak * 0.85})`);
		g.addColorStop(1, "rgba(0,0,0,0)");
		ctx.fillStyle = g;
		ctx.fillRect(-1, -1, 2, 2);
		ctx.restore();
	};
	// Pale distant woods peeking to the right of the lower cypress bough (keeps dark cypress & twigs intact)
	eraseElliptical(0.515, 0.61, 0.088, 0.17, 0.98);
	eraseElliptical(0.435, 0.695, 0.095, 0.09, 0.92);
	eraseElliptical(0.47, 0.48, 0.095, 0.085, 0.85);
}

function softenTop(
	ctx: CanvasRenderingContext2D,
	width: number,
	top: number,
	fade: number,
) {
	const veil = ctx.createLinearGradient(0, top, 0, top + fade);
	veil.addColorStop(0, "#000");
	veil.addColorStop(0.45, "rgba(0,0,0,0.78)");
	veil.addColorStop(1, "rgba(0,0,0,0)");
	ctx.save();
	ctx.globalCompositeOperation = "destination-out";
	ctx.fillStyle = veil;
	ctx.fillRect(0, 0, width, top + fade + 1);
	ctx.restore();
}

/**
 * Dissolve the raw data-crop edge on the left side of u_far before seamlessly extending
 * the distant Western Hills & misty bare winter woods to the left margin on portrait scrolls.
 */
function softenLeft(
	ctx: CanvasRenderingContext2D,
	left: number,
	width: number,
	height: number,
) {
	const veil = ctx.createLinearGradient(left, 0, left + width, 0);
	veil.addColorStop(0, "#000");
	veil.addColorStop(0.5, "rgba(0,0,0,0.72)");
	veil.addColorStop(1, "rgba(0,0,0,0)");
	ctx.save();
	ctx.globalCompositeOperation = "destination-out";
	ctx.fillStyle = veil;
	ctx.fillRect(0, 0, left + width + 1, height);
	ctx.restore();
}

/**
 * Seamlessly extend the misty Western Hills ridge and receding winter woods to the left
 * scroll margin on portrait/tablet viewports by sampling the authentic ink-wash grove
 * itself (horizontally mirrored, slightly smaller & mistier — zero artificial stick lines).
 */
function extendPortraitDistantHorizon(
	ctx: CanvasRenderingContext2D,
	farFrame: Frame,
	W: number,
	H: number,
) {
	const [fx, fy, fw, fh] = farFrame;
	// Original u_far grove spans drawing x=0.47..0.67, y=0.42..0.74.
	const backingScale = ctx.canvas.width / W;
	const designX = Math.max(0, fx + fw * 0.475);
	const designW = fw * 0.19;
	const designY = Math.max(0, fy + fh * 0.4);
	const designH = fh * 0.35;
	const seamX = fx + fw * 0.495;
	const horizonY = fy + fh * 0.715;
	if (seamX <= 4 || designW < 10 || designH < 10) return;

	// Snapshot the real ink-wash grove in backing-store pixels before modifying ctx.
	const srcX = Math.floor(designX * backingScale);
	const srcY = Math.floor(designY * backingScale);
	const srcW = Math.max(1, Math.floor(designW * backingScale));
	const srcH = Math.max(1, Math.floor(designH * backingScale));
	const stamp = document.createElement("canvas");
	stamp.width = srcW;
	stamp.height = srcH;
	const sctx = stamp.getContext("2d");
	if (sctx) {
		sctx.drawImage(ctx.canvas, srcX, srcY, srcW, srcH, 0, 0, srcW, srcH);
		// Feather both vertical edges of the stamp so mirrored overlaps never show a seam.
		sctx.globalCompositeOperation = "destination-in";
		const mask = sctx.createLinearGradient(0, 0, srcW, 0);
		mask.addColorStop(0, "rgba(0,0,0,0)");
		mask.addColorStop(0.24, "rgba(0,0,0,1)");
		mask.addColorStop(0.76, "rgba(0,0,0,1)");
		mask.addColorStop(1, "rgba(0,0,0,0)");
		sctx.fillStyle = mask;
		sctx.fillRect(0, 0, srcW, srcH);
	}

	// Gently dissolve the raw left crop edge of u_far before bridging across it.
	softenLeft(ctx, fx + fw * 0.46, fw * 0.055, H);

	ctx.save();
	// 1. Continue the soft misty Western Hills ridge smoothly toward the left scroll margin
	watercolorWash(
		ctx,
		seamX * 0.58,
		fy + fh * 0.525,
		Math.max(seamX * 0.68, fw * 0.12),
		fh * 0.056,
		"158,163,166",
		0.13,
		4101,
		-0.06,
		9,
		0.28,
	);
	watercolorWash(
		ctx,
		seamX * 0.14,
		fy + fh * 0.555,
		Math.max(seamX * 0.48, fw * 0.11),
		fh * 0.048,
		"166,170,172",
		0.085,
		4117,
		0.05,
		8,
		0.28,
	);

	// 2. Stamp 3 organically stepped, mirrored, progressively smaller & mistier groves
	//    continuing the exact real ink brushwork seamlessly to the left edge (x <= 0).
	if (sctx) {
		const patches = [
			{
				rightX: seamX + designW * 0.18,
				scaleX: -0.92,
				scaleY: 0.88,
				alpha: 0.74,
			},
			{
				rightX: seamX - designW * 0.44,
				scaleX: 0.84,
				scaleY: 0.76,
				alpha: 0.5,
			},
			{
				rightX: seamX - designW * 0.98,
				scaleX: -0.78,
				scaleY: 0.68,
				alpha: 0.32,
			},
		];
		for (const p of patches) {
			const drawW = designW * Math.abs(p.scaleX);
			const drawH = designH * p.scaleY;
			const drawY = horizonY - drawH * 0.895;
			ctx.save();
			ctx.globalAlpha = p.alpha;
			if (p.scaleX < 0) {
				ctx.translate(p.rightX, drawY);
				ctx.scale(-1, 1);
				ctx.drawImage(stamp, 0, 0, drawW, drawH);
			} else {
				ctx.drawImage(stamp, p.rightX - drawW, drawY, drawW, drawH);
			}
			ctx.restore();
		}
	}

	// 3. Soft horizontal valley snow-mist along the foot of the receding woods
	const footMist = ctx.createLinearGradient(
		0,
		horizonY - fh * 0.025,
		0,
		horizonY + fh * 0.022,
	);
	footMist.addColorStop(0, "rgba(0,0,0,0)");
	footMist.addColorStop(0.65, "rgba(0,0,0,0.52)");
	footMist.addColorStop(1, "rgba(0,0,0,0.95)");
	ctx.globalCompositeOperation = "destination-out";
	ctx.fillStyle = footMist;
	ctx.fillRect(0, horizonY - fh * 0.025, seamX * 1.12, fh * 0.06);
	ctx.restore();
}

function paintSkyAtmosphere(
	ctx: CanvasRenderingContext2D,
	W: number,
	H: number,
	portrait: boolean,
) {
	// Gentle base atmospheric gradient so upper scroll never drops to sterile white ("染天留雪").
	const sky = ctx.createLinearGradient(0, 0, 0, H * (portrait ? 0.56 : 0.62));
	sky.addColorStop(0, "rgba(154,162,164,0.24)");
	sky.addColorStop(0.4, "rgba(182,188,189,0.11)");
	sky.addColorStop(1, "rgba(216,220,219,0)");
	ctx.fillStyle = sky;
	ctx.fillRect(0, 0, W, H * 0.64);

	// Hand-brushed wide-wash winter ink-ash cloud veils (Tyler Hobbs layered watercolor washes)
	// backing the snow-capped cypress crown and upper sky so the paper snow truly shines.
	watercolorWash(
		ctx,
		W * (portrait ? 0.34 : 0.28),
		H * (portrait ? 0.14 : 0.16),
		W * (portrait ? 0.56 : 0.44),
		H * (portrait ? 0.22 : 0.25),
		"152,160,160",
		0.14,
		3014,
		-0.08,
		12,
		0.28,
	);
	watercolorWash(
		ctx,
		W * (portrait ? 0.68 : 0.56),
		H * (portrait ? 0.1 : 0.12),
		W * (portrait ? 0.46 : 0.38),
		H * (portrait ? 0.17 : 0.2),
		"162,168,167",
		0.1,
		3037,
		0.05,
		11,
		0.26,
	);
	watercolorWash(
		ctx,
		W * (portrait ? 0.24 : 0.44),
		H * (portrait ? 0.3 : 0.32),
		W * (portrait ? 0.42 : 0.32),
		H * 0.16,
		"168,173,172",
		0.075,
		3061,
		-0.04,
		10,
		0.25,
	);

	// Organic luminous winter sun-break clearing ("雪后初晴") around Temple of Heaven & inscription.
	watercolorWash(
		ctx,
		W * (portrait ? 0.72 : 0.78),
		H * (portrait ? 0.34 : 0.35),
		W * (portrait ? 0.48 : 0.34),
		H * (portrait ? 0.24 : 0.32),
		"252,248,239",
		0.4,
		3089,
		-0.12,
		12,
		0.24,
	);
	watercolorWash(
		ctx,
		W * (portrait ? 0.72 : 0.77),
		H * (portrait ? 0.38 : 0.42),
		W * (portrait ? 0.32 : 0.22),
		H * (portrait ? 0.16 : 0.2),
		"254,251,244",
		0.18,
		3109,
		0.06,
		9,
		0.22,
	);
}

export function createBeijing(width: number, height: number) {
	const { layers, contexts, W, H, portrait } = paintingLayers(
		width,
		height,
		beijingLayers,
	);
	paintPaper(createBrush(contexts.paper, 101), W, H, false, daylightPaper);
	paintSkyAtmosphere(contexts.paper, W, H, portrait);
	paintRightSnowfieldContour(contexts.paper, W, H, portrait);

	const artHeight = Math.max(
		W * landscapeHeight.min,
		Math.min(H, W * landscapeHeight.max),
	);
	const landscapeFrame: Frame = [0, H - artHeight, W, artHeight];
	const frames = portrait ? portraitFrames(W, H) : undefined;
	for (const name of inkLayers)
		paintWashes(contexts[name], name, frames?.[name] ?? landscapeFrame);

	if (frames) {
		// Distant hills dissolve seamlessly into the tall sky; extend distant Western Hills
		// and bare winter woods continuously to the left margin before crowning foreground.
		softenTop(contexts.far, W, frames.far[1], frames.far[3] * 0.24);
		extendPortraitDistantHorizon(contexts.far, frames.far, W, H);
		clearPortraitFloatingTrees(contexts.foreground, frames.foreground);
		softenTop(
			contexts.foreground,
			W,
			frames.foreground[1] - 1,
			frames.foreground[3] * 0.018,
		);
		paintPortraitCrown(contexts.foreground, frames.foreground);
	} else if (landscapeFrame[1] > 2) {
		// Half-screen desktop / square / 4:3 viewports where the 16:9 scroll sits below y=0:
		// seamlessly crown the ancient cypress and dissolve far's top seam without any eraser hole.
		softenTop(contexts.far, W, landscapeFrame[1] - 2, artHeight * 0.24);
		softenTop(contexts.foreground, W, landscapeFrame[1] - 1, artHeight * 0.018);
		paintPortraitCrown(contexts.foreground, landscapeFrame);
	} else {
		// Dissolve faint upper-sky contour blotches on u_far while preserving the Western Hills ridges.
		softenTop(contexts.far, W, H * 0.14, H * 0.24);
	}

	return {
		layers,
		width,
		height,
		portrait,
		boatCenter: [0.69, 0.85] as const,
	};
}
