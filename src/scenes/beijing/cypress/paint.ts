// Foreground ancient cypress, snow-draped cliff rocks, dry-brush bark, apex crown & jiaomo accents.
import type { Frame } from "../composition.ts";
import { drawingHeight, drawingWidth } from "../composition.ts";
import { paintPressureStrokes } from "../craft/brush.ts";
import type { CompiledWash } from "../craft/contour.ts";
import { compileWashes, fillWashes } from "../craft/contour.ts";
import { canopyStrokes, twigClarityStrokes } from "./canopy-strokes.ts";
import {
	portraitCrownOrigin,
	portraitCrownStrokes,
	portraitCrownWashes,
} from "./crown-data.ts";
import { jiaomoAccentStrokes } from "./jiaomo-data.ts";
import { trunkStrokes } from "./trunk-strokes.ts";
import { cypressAccents, cypressWashes } from "./washes.ts";

let compiledCypress: readonly CompiledWash[] | undefined;
let compiledCrown: readonly CompiledWash[] | undefined;

export function paintCypressLayer(ctx: CanvasRenderingContext2D, frame: Frame) {
	compiledCypress ??= compileWashes([...cypressWashes, ...cypressAccents]);
	const [x, y, width, height] = frame;
	ctx.save();
	ctx.translate(x, y);
	ctx.scale(width / drawingWidth, height / drawingHeight);
	fillWashes(ctx, compiledCypress);
	paintPressureStrokes(ctx, trunkStrokes, "dryBrush");
	paintPressureStrokes(ctx, canopyStrokes, "bristle");
	paintPressureStrokes(ctx, twigClarityStrokes, "bristle");
	paintPressureStrokes(ctx, jiaomoAccentStrokes, "bristle");
	ctx.restore();
}

/**
 * Paint the botanical apex crown on portrait & half-screen scrolls using packed vector contours
 * and calligraphic strokes, plus a stepped left shoulder bough bridging y=0 seamlessly.
 */
export function paintCypressCrown(ctx: CanvasRenderingContext2D, frame: Frame) {
	compiledCrown ??= compileWashes(portraitCrownWashes);
	const [fx, fy, fw, fh] = frame;
	const [ox, oy] = portraitCrownOrigin;
	ctx.save();
	ctx.translate(fx, fy);
	ctx.scale(fw / drawingWidth, fh / drawingHeight);

	ctx.save();
	ctx.translate(212, -26);
	ctx.scale(-0.56, 0.52);
	fillWashes(ctx, compiledCrown, 0.92);
	ctx.restore();

	ctx.save();
	ctx.translate(ox, oy);
	fillWashes(ctx, compiledCrown);
	ctx.restore();

	paintPressureStrokes(ctx, portraitCrownStrokes, "bristle");
	ctx.restore();
}

/**
 * On portrait vertical scrolls where foreground sits below the distant horizon, softly fade out
 * the faint background wood clump baked into the right edge of foreground so no pale trees float.
 */
export function clearPortraitFloatingTrees(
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
	eraseElliptical(0.515, 0.61, 0.088, 0.17, 0.98);
	eraseElliptical(0.435, 0.695, 0.095, 0.09, 0.92);
	eraseElliptical(0.47, 0.48, 0.095, 0.085, 0.85);
}
