import { createBrush } from "../../drawing/brush.ts";
import { paintingLayers } from "../../drawing/layers.ts";
import { paintPaper } from "../ink/paper.ts";
import {
	landscapeHeight,
	portraitScroll,
	templeAnchor,
} from "./composition.ts";
import {
	canopyStrokes,
	cityClarityStrokes,
	foregroundClarityStrokes,
	templeDetailStrokes,
} from "./detail-strokes.ts";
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
	if (name === "city") {
		paintPressureStrokes(ctx, roofStrokes);
		paintPressureStrokes(ctx, templeDetailStrokes);
		paintPressureStrokes(ctx, cityClarityStrokes);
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
		foreground: [-W * cypress.crop, H * 0.318, W * cypress.width, H * 0.725],
	};
}

function softenTop(
	ctx: CanvasRenderingContext2D,
	width: number,
	top: number,
	fade: number,
	tilt = 0,
) {
	const veil = ctx.createLinearGradient(0, top, width * tilt, top + fade);
	veil.addColorStop(0, "#000");
	veil.addColorStop(0.28, "rgba(0,0,0,0.84)");
	veil.addColorStop(0.68, "rgba(0,0,0,0.28)");
	veil.addColorStop(1, "rgba(0,0,0,0)");
	ctx.save();
	ctx.globalCompositeOperation = "destination-out";
	ctx.fillStyle = veil;
	ctx.fillRect(0, top - 1, width, fade * 1.15 + 1);
	ctx.restore();
}

function paintSkyAtmosphere(
	ctx: CanvasRenderingContext2D,
	W: number,
	H: number,
	portrait: boolean,
) {
	// Cold slate-ash snow clouds resting high in the sky so snow ridges & temple roof glow ("借纸为雪").
	const sky = ctx.createLinearGradient(0, 0, 0, H * (portrait ? 0.56 : 0.64));
	sky.addColorStop(0, "rgba(164,174,178,0.29)");
	sky.addColorStop(0.38, "rgba(188,196,198,0.14)");
	sky.addColorStop(1, "rgba(216,220,219,0)");
	ctx.fillStyle = sky;
	ctx.fillRect(0, 0, W, H * 0.66);

	// Delicate warm winter sunlight clearing near the Temple of Heaven & inscription.
	const sunX = W * (portrait ? 0.72 : 0.78);
	const sunY = H * (portrait ? 0.42 : 0.34);
	const radius = Math.min(W, H) * (portrait ? 0.48 : 0.42);
	const sunGlow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, radius);
	sunGlow.addColorStop(0, "rgba(251,246,236,0.38)");
	sunGlow.addColorStop(0.55, "rgba(246,241,232,0.14)");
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

	if (frames) {
		// The reframed upper edges dissolve into the open paper of the tall scroll.
		softenTop(contexts.far, W, frames.far[1], H * 0.16);
		softenTop(contexts.foreground, W, frames.foreground[1], H * 0.145, 0.18);
	}

	return { layers, width, height, portrait };
}
