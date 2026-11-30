import { paintingLayers } from "../../drawing/layers.ts";
import {
	landscapeHeight,
	portraitScroll,
	templeAnchor,
} from "./composition.ts";
import { foregroundAccents } from "./foreground-data.ts";
import { texturedStrokes } from "./foreground-strokes.ts";
import { drawingHeight, drawingWidth, inkWashes } from "./ink-data.ts";
import {
	nightPigments,
	paintNightPaper,
	roofSnow,
	snowWash,
} from "./night-ink.ts";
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
			color,
			opacity,
		}));
		paths.set(name, washes);
	}

	const [x, y, width, height] = frame;
	ctx.save();
	ctx.translate(x, y);
	ctx.scale(width / drawingWidth, height / drawingHeight);
	const snow = snowWash(ctx, drawingHeight);
	for (const { color, opacity, path } of washes) {
		ctx.fillStyle =
			color === "#fdf5e5" ? snow : (nightPigments[color] ?? color);
		ctx.globalAlpha = opacity;
		ctx.fill(path, "evenodd");
	}
	if (name === "city") {
		paintPressureStrokes(ctx, roofStrokes, nightPigments);
		paintPressureStrokes(ctx, roofSnow, nightPigments);
	}
	if (name === "foreground")
		paintPressureStrokes(ctx, texturedStrokes, nightPigments);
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
) {
	const veil = ctx.createLinearGradient(0, top, 0, top + fade);
	veil.addColorStop(0, "#000");
	veil.addColorStop(0.32, "rgba(0,0,0,0.83)");
	veil.addColorStop(1, "rgba(0,0,0,0)");
	ctx.save();
	ctx.globalCompositeOperation = "destination-out";
	ctx.fillStyle = veil;
	ctx.fillRect(0, top - 1, width, fade + 1);
	ctx.restore();
}

export function createBeijing(width: number, height: number) {
	const { layers, contexts, W, H, portrait } = paintingLayers(
		width,
		height,
		beijingLayers,
	);
	const artHeight = Math.max(
		W * landscapeHeight.min,
		Math.min(H, W * landscapeHeight.max),
	);
	const landscapeFrame: Frame = [0, H - artHeight, W, artHeight];
	const frames = portrait ? portraitFrames(W, H) : undefined;
	const [, courtTop, , courtHeight] = frames?.city ?? landscapeFrame;
	paintNightPaper(
		contexts.paper,
		W,
		H,
		(courtTop + courtHeight * templeAnchor.foot) / H,
	);
	for (const name of inkLayers)
		paintWashes(contexts[name], name, frames?.[name] ?? landscapeFrame);

	if (frames) {
		// The reframed upper edges dissolve into the open paper of the tall scroll.
		softenTop(contexts.far, W, frames.far[1], H * 0.16);
		softenTop(contexts.foreground, W, frames.foreground[1], H * 0.135);
	}

	return { layers, width, height, portrait };
}
