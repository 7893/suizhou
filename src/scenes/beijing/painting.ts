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

const paths = new Map<
	InkLayer,
	readonly { path: Path2D; color: string; opacity: number }[]
>();
let crownWashPaths:
	| readonly { path: Path2D; color: string; opacity: number }[]
	| undefined;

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

	softWash(ctx, 1020, 392, 46, 12, "44,64,84", 0.25);
	softWash(ctx, 1020, 422, 62, 13, "44,64,84", 0.25);
	softWash(ctx, 1020, 446, 74, 14, "44,64,84", 0.26);

	softWash(ctx, 1020, 353, 8, 13, "190,152,74", 0.36);

	softWash(ctx, 1020, 464, 48, 14, "148,72,58", 0.14);
	softWash(ctx, 1205, 485, 84, 24, "148,72,58", 0.13, -0.1);

	softWash(ctx, 1200, 461, 84, 8, "56,62,68", 0.18, -0.11);

	softWash(ctx, 1004, 480, 82, 5, "96,112,126", 0.16);
	softWash(ctx, 996, 492, 88, 5, "96,112,126", 0.16);
	softWash(ctx, 986, 505, 86, 6, "96,112,126", 0.15);

	ctx.restore();
}

/**
 * Paint the botanical GPU-distilled ancient cypress crown on mobile portrait scrolls
 * using exact packed vector contours + tapered calligraphic strokes (zero geometric polygons).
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
	ctx.save();
	ctx.translate(ox, oy);
	for (const { color, opacity, path } of crownWashPaths) {
		ctx.fillStyle = color;
		ctx.globalAlpha = opacity;
		ctx.fill(path, "evenodd");
	}
	ctx.restore();
	ctx.globalAlpha = 1;
	paintPressureStrokes(ctx, portraitCrownStrokes);
	ctx.restore();
}

/**
 * Whisper-soft snowdrift undulations & winter-afternoon cool cast shadows across the
 * lower-right snowfield, linking the warm upper-right sun-break with spatial depth.
 */
function paintRightSnowfieldContour(
	ctx: CanvasRenderingContext2D,
	W: number,
	H: number,
	portrait: boolean,
) {
	const drifts = portrait
		? [
				{ x: 0.76, y: 0.785, rx: 0.28, ry: 0.026, a: 0.1, rot: -0.06 },
				{ x: 0.62, y: 0.895, rx: 0.34, ry: 0.032, a: 0.085, rot: 0.04 },
				{ x: 0.44, y: 0.84, rx: 0.22, ry: 0.028, a: 0.095, rot: 0.08 },
			]
		: [
				// Soft cool shadow cast subtly below palace red wall & marble terrace
				{ x: 0.86, y: 0.745, rx: 0.22, ry: 0.024, a: 0.115, rot: -0.05 },
				// Long afternoon snow-slope shadow sweeping gently right from foreground rocks
				{ x: 0.53, y: 0.855, rx: 0.22, ry: 0.034, a: 0.105, rot: 0.06 },
				{ x: 0.71, y: 0.815, rx: 0.25, ry: 0.028, a: 0.085, rot: -0.04 },
				{ x: 0.88, y: 0.885, rx: 0.24, ry: 0.032, a: 0.095, rot: -0.06 },
				{ x: 0.61, y: 0.935, rx: 0.26, ry: 0.028, a: 0.075, rot: 0.03 },
			];

	for (const d of drifts) {
		softWash(
			ctx,
			W * d.x,
			H * d.y,
			W * d.rx,
			H * d.ry,
			"128,146,164",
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
