// High-level orchestrator assembling Beijing's four depth layers from paper to foreground cypress.
import { createBrush } from "../../drawing/brush.ts";
import { paintingLayers } from "../../drawing/layers.ts";
import { paintPaper } from "../ink/paper.ts";
import type { Painting } from "../types.ts";
import type { Frame } from "./composition.ts";
import { landscapeHeight, portraitFrames } from "./composition.ts";
import {
	clearPortraitFloatingTrees,
	paintCypressCrown,
	paintCypressLayer,
} from "./cypress/paint.ts";
import {
	extendPortraitDistantHorizon,
	paintFarHills,
	softenTop,
} from "./hills/paint.ts";
import { paintBeijingInscription } from "./paper/inscription.ts";
import { paintSkyAtmosphere } from "./paper/sky.ts";
import { paintRightSnowfieldContour } from "./paper/snowfield.ts";
import { daylightPaper } from "./pigments.ts";
import { paintTempleLayer } from "./temple/paint.ts";

export const beijingLayers = ["paper", "far", "city", "foreground"] as const;

function paintPaperLayer(
	ctx: CanvasRenderingContext2D,
	W: number,
	H: number,
	portrait: boolean,
) {
	// 1. Xuan paper ground, winter cloud sky ("染天留雪"), snowfield contours & scroll inscription.
	paintPaper(createBrush(ctx, 101), W, H, false, daylightPaper);
	paintSkyAtmosphere(ctx, W, H, portrait);
	paintRightSnowfieldContour(ctx, W, H, portrait);
	paintBeijingInscription(ctx, W, H, portrait);
}

export function refreshBeijingPaper(painting: Painting) {
	const paper = painting.layers.paper;
	const ctx = paper?.getContext("2d");
	if (!paper || !ctx) return false;
	const portrait = painting.width / painting.height < 0.85;
	const W = portrait ? 760 : 1600;
	const H = (W * painting.height) / painting.width;
	const scale = painting.width / W;
	ctx.save();
	ctx.setTransform(scale, 0, 0, scale, 0, 0);
	ctx.clearRect(0, 0, W, H);
	paintPaperLayer(ctx, W, H, portrait);
	ctx.restore();
	return true;
}

export function createBeijing(width: number, height: number) {
	const { layers, contexts, W, H, portrait } = paintingLayers(
		width,
		height,
		beijingLayers,
	);

	paintPaperLayer(contexts.paper, W, H, portrait);

	// 2. Depth layers in traditional far-to-near ink order: Western Hills -> Temple -> Ancient Cypress.
	const artHeight = Math.max(
		W * landscapeHeight.min,
		Math.min(H, W * landscapeHeight.max),
	);
	const landscapeFrame: Frame = [0, H - artHeight, W, artHeight];
	const frames = portrait ? portraitFrames(W, H) : undefined;

	paintFarHills(contexts.far, frames?.far ?? landscapeFrame);
	paintTempleLayer(contexts.city, frames?.city ?? landscapeFrame);
	paintCypressLayer(contexts.foreground, frames?.foreground ?? landscapeFrame);

	// 3. Aspect-specific scroll seam transitions & portrait/half-screen apex crowning.
	if (frames) {
		softenTop(contexts.far, W, frames.far[1], frames.far[3] * 0.24);
		extendPortraitDistantHorizon(contexts.far, frames.far, W, H);
		clearPortraitFloatingTrees(contexts.foreground, frames.foreground);
		softenTop(
			contexts.foreground,
			W,
			frames.foreground[1] - 1,
			frames.foreground[3] * 0.018,
		);
		paintCypressCrown(contexts.foreground, frames.foreground);
	} else if (landscapeFrame[1] > 2) {
		softenTop(contexts.far, W, landscapeFrame[1] - 2, artHeight * 0.24);
		softenTop(contexts.foreground, W, landscapeFrame[1] - 1, artHeight * 0.018);
		paintCypressCrown(contexts.foreground, landscapeFrame);
	} else {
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
