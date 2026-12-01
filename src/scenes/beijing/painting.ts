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
import { daylightPaper, daylightPigments } from "./pigments.ts";
import { paintPressureStrokes } from "./pressure-strokes.ts";
import { roofStrokes } from "./roof-data.ts";

const inkLayers = ["far", "city", "foreground"] as const;
export const beijingLayers = ["paper", ...inkLayers] as const;
type InkLayer = (typeof inkLayers)[number];
type Frame = readonly [x: number, y: number, width: number, height: number];

const paths = new Map<
	InkLayer,
	readonly { path: Path2D; color: string; opacity: number }[]
>();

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

function softWash(
	ctx: CanvasRenderingContext2D,
	cx: number,
	cy: number,
	rx: number,
	ry: number,
	rgb: string,
	alpha: number,
	angle = 0,
) {
	ctx.save();
	ctx.translate(cx, cy);
	if (angle) ctx.rotate(angle);
	ctx.scale(rx, ry);
	const g = ctx.createRadialGradient(0, 0, 0.08, 0, 0, 1);
	g.addColorStop(0, `rgba(${rgb},${alpha})`);
	g.addColorStop(0.55, `rgba(${rgb},${alpha * 0.45})`);
	g.addColorStop(1, `rgba(${rgb},0)`);
	ctx.fillStyle = g;
	ctx.fillRect(-1, -1, 2, 2);
	ctx.restore();
}

/**
 * Pure tonal ink-wash shading inside existing Temple of Heaven & red-wall contours
 * (zero outline strokes), separating glazed blue-slate eaves, gold finial, and marble steps.
 */
function paintTempleSoftWashes(ctx: CanvasRenderingContext2D) {
	ctx.save();
	ctx.globalCompositeOperation = "source-atop";
	ctx.globalAlpha = 1;

	softWash(ctx, 1020, 392, 46, 12, "46,66,84", 0.24);
	softWash(ctx, 1020, 422, 62, 13, "46,66,84", 0.24);
	softWash(ctx, 1020, 446, 74, 14, "46,66,84", 0.25);

	softWash(ctx, 1020, 353, 8, 13, "188,150,74", 0.34);

	softWash(ctx, 1020, 464, 48, 14, "148,72,58", 0.14);
	softWash(ctx, 1205, 485, 84, 24, "148,72,58", 0.12, -0.1);

	softWash(ctx, 1200, 461, 84, 8, "56,62,68", 0.18, -0.11);

	softWash(ctx, 1004, 480, 82, 5, "96,112,126", 0.16);
	softWash(ctx, 996, 492, 88, 5, "96,112,126", 0.16);
	softWash(ctx, 986, 505, 86, 6, "96,112,126", 0.15);

	ctx.restore();
}

type CrownStroke = [
	number,
	number,
	number,
	number,
	number,
	number,
	number,
	number,
	string,
];

function seededRng(seed: number) {
	let s = seed >>> 0;
	return () => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return s / 4294967296;
	};
}

/**
 * Paint an asymmetrical, densely stippled ancient cypress (古柏) crown directly onto
 * the portrait foreground canvas (y = -62..+26 in design coords) matching the contrast,
 * compact leaf-pad texture, and heavy snow ledges of the canopy below.
 */
function paintPortraitCrown(ctx: CanvasRenderingContext2D, frame: Frame) {
	const [fx, fy, fw, fh] = frame;
	const rand = seededRng(20260314);
	ctx.save();
	ctx.translate(fx, fy);
	ctx.scale(fw / drawingWidth, fh / drawingHeight);

	const washPoly = (
		cx: number,
		cy: number,
		rx: number,
		ry: number,
		rot: number,
		pts: number,
		rgb: string,
		alpha: number,
	) => {
		ctx.save();
		ctx.translate(cx, cy);
		ctx.rotate(rot);
		ctx.beginPath();
		for (let i = 0; i < pts; i++) {
			const a = (i / pts) * Math.PI * 2;
			const jit = 0.62 + rand() * 0.64;
			const px = Math.cos(a) * rx * jit;
			const py = Math.sin(a) * ry * jit;
			if (i === 0) ctx.moveTo(px, py);
			else ctx.lineTo(px, py);
		}
		ctx.closePath();
		ctx.fillStyle = `rgba(${rgb},${alpha})`;
		ctx.fill();
		ctx.restore();
	};

	// Asymmetric ancient cypress cloud tiers spanning x = 148..425 across y = 0..+24
	const tiers = [
		// Lower solid bridge over the softened y=0 crop zone
		{ x: 172, y: 12, rx: 32, ry: 17 },
		{ x: 224, y: 8, rx: 38, ry: 19 },
		{ x: 282, y: 10, rx: 40, ry: 20 },
		{ x: 344, y: 13, rx: 36, ry: 18 },
		{ x: 402, y: 18, rx: 32, ry: 16 },
		// Mid layered cypress foliage pads
		{ x: 196, y: -12, rx: 28, ry: 15 },
		{ x: 256, y: -16, rx: 36, ry: 18 },
		{ x: 318, y: -10, rx: 33, ry: 16 },
		{ x: 372, y: -2, rx: 26, ry: 13 },
		// Upper off-center crest
		{ x: 238, y: -34, rx: 27, ry: 14 },
		{ x: 288, y: -30, rx: 26, ry: 13 },
		{ x: 264, y: -46, rx: 19, ry: 11 },
	];

	const twigStubs: CrownStroke[] = [];
	const needleColors = ["#2d2923", "#2b2825", "#51483e"] as const;

	// 1. Multi-layered ragged watercolor ink polygons (matching vector wash contours below)
	for (const t of tiers) {
		washPoly(t.x, t.y + 3, t.rx * 0.92, t.ry * 0.85, 0, 12, "75,81,83", 0.24);
		for (let i = 0; i < 20; i++) {
			const ang = rand() * Math.PI * 2;
			const rad = rand() ** 0.58;
			const ox = Math.cos(ang) * t.rx * 0.86 * rad;
			const oy = Math.sin(ang) * t.ry * 0.82 * rad;
			const prx = 4 + rand() * 8.5;
			const pry = 2.8 + rand() * 5.8;
			const tone =
				i % 3 === 0 ? "43,45,46" : i % 2 === 0 ? "75,81,83" : "93,98,99";
			washPoly(
				t.x + ox,
				t.y + oy,
				prx,
				pry,
				(rand() - 0.5) * 1.1,
				8,
				tone,
				0.2 + rand() * 0.24,
			);
		}
		// Short irregular leaf-scale needle touches breaking outer silhouette cleanly
		for (let k = 0; k < 14; k++) {
			const ang = -Math.PI * (0.05 + rand() * 0.9);
			const ox = (rand() - 0.5) * t.rx * 1.45;
			const oy = (rand() - 0.5) * t.ry * 1.15;
			const len = 3 + rand() * 5.5;
			const bx = t.x + ox;
			const by = t.y + oy;
			twigStubs.push([
				bx,
				by,
				bx + Math.cos(ang) * len * 0.5,
				by + Math.sin(ang) * len * 0.5,
				bx + Math.cos(ang) * len,
				by + Math.sin(ang) * len,
				2.3 + rand() * 1.4,
				0.24 + rand() * 0.2,
				needleColors[k % needleColors.length],
			]);
		}
	}

	paintPressureStrokes(ctx, twigStubs);

	// 2. Irregular organic snow drifts resting along top foliage steps (polygon drifts, not round pills)
	const snowLedges = [
		{ x: 263, y: -50, w: 24, h: 6.5 },
		{ x: 234, y: -38, w: 28, h: 7 },
		{ x: 292, y: -33, w: 26, h: 6.5 },
		{ x: 192, y: -17, w: 30, h: 7.5 },
		{ x: 258, y: -21, w: 32, h: 8 },
		{ x: 322, y: -15, w: 28, h: 7 },
		{ x: 374, y: -6, w: 22, h: 6 },
		{ x: 168, y: 4, w: 26, h: 6.5 },
	];
	for (const s of snowLedges) {
		for (let j = 0; j < 4; j++) {
			const ox = (j - 1.5) * (s.w * 0.22) + (rand() - 0.5) * 4;
			const oy = Math.abs(j - 1.5) * 1.1 + (rand() - 0.5) * 1.6;
			const rw = s.w * (0.24 + rand() * 0.16);
			const rh = s.h * (0.45 + rand() * 0.28);
			washPoly(
				s.x + ox,
				s.y + oy + rh * 0.45,
				rw * 0.92,
				rh * 0.72,
				(rand() - 0.5) * 0.2,
				8,
				"192,199,202",
				0.55,
			);
			washPoly(
				s.x + ox,
				s.y + oy,
				rw,
				rh,
				(rand() - 0.5) * 0.25,
				9,
				j % 2 === 0 ? "248,250,251" : "240,243,244",
				0.9,
			);
		}
	}

	ctx.restore();
}

/**
 * Whisper-soft snowdrift undulations across the lower-right open field,
 * preserving serene whitespace without stiff ink lines.
 */
function paintRightSnowfieldContour(
	ctx: CanvasRenderingContext2D,
	W: number,
	H: number,
	portrait: boolean,
) {
	const drifts = portrait
		? [
				{ x: 0.76, y: 0.785, rx: 0.28, ry: 0.026, a: 0.08, rot: -0.06 },
				{ x: 0.62, y: 0.895, rx: 0.34, ry: 0.032, a: 0.07, rot: 0.04 },
			]
		: [
				{ x: 0.68, y: 0.795, rx: 0.24, ry: 0.026, a: 0.075, rot: -0.04 },
				{ x: 0.88, y: 0.865, rx: 0.22, ry: 0.032, a: 0.09, rot: -0.07 },
				{ x: 0.58, y: 0.925, rx: 0.24, ry: 0.028, a: 0.06, rot: 0.03 },
			];

	for (const d of drifts) {
		softWash(
			ctx,
			W * d.x,
			H * d.y,
			W * d.rx,
			H * d.ry,
			"144,158,170",
			d.a,
			d.rot,
		);
	}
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
		paintPressureStrokes(ctx, roofStrokes);
	}
	if (name === "foreground") {
		paintPressureStrokes(ctx, texturedStrokes);
		paintPressureStrokes(ctx, canopyStrokes);
		paintPressureStrokes(ctx, foregroundClarityStrokes);
	}
	ctx.restore();
}

function portraitFrames(W: number, H: number): Record<InkLayer, Frame> {
	const { temple, cypress, distance } = portraitScroll;
	const cityWidth = W * temple.width;
	const cityHeight = cityWidth * (drawingHeight / drawingWidth);
	return {
		far: [-W * 0.09, H * distance.top, W * 1.18, H * distance.height],
		city: [
			W * temple.x - cityWidth * templeAnchor.x,
			H * temple.y - cityHeight * templeAnchor.y,
			cityWidth,
			cityHeight,
		],
		foreground: [-W * cypress.crop, H * 0.345, W * cypress.width, H * 0.695],
	};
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

function paintSkyAtmosphere(
	ctx: CanvasRenderingContext2D,
	W: number,
	H: number,
	portrait: boolean,
) {
	// Deep cold slate-ash winter cloud mass overhead so snow ridges & Temple eaves shine ("借纸为雪").
	const sky = ctx.createLinearGradient(0, 0, 0, H * (portrait ? 0.56 : 0.64));
	sky.addColorStop(0, "rgba(150,162,168,0.34)");
	sky.addColorStop(0.36, "rgba(182,191,195,0.17)");
	sky.addColorStop(1, "rgba(216,220,219,0)");
	ctx.fillStyle = sky;
	ctx.fillRect(0, 0, W, H * 0.66);

	// Luminous winter sun-break halo warming the air around the Temple of Heaven & inscription.
	const sunX = W * (portrait ? 0.72 : 0.78);
	const sunY = H * (portrait ? 0.42 : 0.34);
	const radius = Math.min(W, H) * (portrait ? 0.5 : 0.45);
	const sunGlow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, radius);
	sunGlow.addColorStop(0, "rgba(252,247,236,0.44)");
	sunGlow.addColorStop(0.52, "rgba(247,242,232,0.16)");
	sunGlow.addColorStop(1, "rgba(246,241,232,0)");
	ctx.fillStyle = sunGlow;
	ctx.fillRect(sunX - radius, sunY - radius, radius * 2, radius * 2);
}

export function createBeijing(width: number, height: number) {
	const { layers, contexts, W, H, portrait } = paintingLayers(
		width,
		height,
		beijingLayers,
	);
	paintPaper(createBrush(contexts.paper, 101), W, H, false, daylightPaper);
	paintSkyAtmosphere(contexts.paper, W, H, portrait);

	const artHeight = Math.max(
		W * landscapeHeight.min,
		Math.min(H, W * landscapeHeight.max),
	);
	const landscapeFrame: Frame = [0, H - artHeight, W, artHeight];
	const frames = portrait ? portraitFrames(W, H) : undefined;
	for (const name of inkLayers)
		paintWashes(contexts[name], name, frames?.[name] ?? landscapeFrame);

	paintRightSnowfieldContour(contexts.city, W, H, portrait);

	if (frames) {
		// Distant hills dissolve seamlessly into the tall sky; soften foreground y=0 crop edge before crowning.
		softenTop(contexts.far, W, frames.far[1], H * 0.2);
		softenTop(contexts.foreground, W, frames.foreground[1] - 2, H * 0.028);
		paintPortraitCrown(contexts.foreground, frames.foreground);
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
