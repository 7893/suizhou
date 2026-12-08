// Distant Western Hills & winter bare woods painting + seamless portrait horizon extension.
import type { Frame } from "../composition.ts";
import { drawingHeight, drawingWidth } from "../composition.ts";
import type { CompiledWash } from "../craft/contour.ts";
import { compileWashes, fillWashes } from "../craft/contour.ts";
import { watercolorWash } from "../craft/watercolor.ts";
import { farWashes } from "./data.ts";

let compiledFar: readonly CompiledWash[] | undefined;

export function paintFarHills(ctx: CanvasRenderingContext2D, frame: Frame) {
	compiledFar ??= compileWashes(farWashes);
	const [x, y, width, height] = frame;
	ctx.save();
	ctx.translate(x, y);
	ctx.scale(width / drawingWidth, height / drawingHeight);
	fillWashes(ctx, compiledFar);
	ctx.restore();
}

export function softenTop(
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
 * scroll margin on portrait viewports by sampling the authentic ink-wash grove itself.
 */
export function extendPortraitDistantHorizon(
	ctx: CanvasRenderingContext2D,
	farFrame: Frame,
	W: number,
	H: number,
) {
	const [fx, fy, fw, fh] = farFrame;
	const backingScale = ctx.canvas.width / W;
	const designX = Math.max(0, fx + fw * 0.475);
	const designW = fw * 0.19;
	const designY = Math.max(0, fy + fh * 0.4);
	const designH = fh * 0.35;
	const seamX = fx + fw * 0.495;
	const horizonY = fy + fh * 0.715;
	if (seamX <= 4 || designW < 10 || designH < 10) return;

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
		sctx.globalCompositeOperation = "destination-in";
		const mask = sctx.createLinearGradient(0, 0, srcW, 0);
		mask.addColorStop(0, "rgba(0,0,0,0)");
		mask.addColorStop(0.24, "rgba(0,0,0,1)");
		mask.addColorStop(0.76, "rgba(0,0,0,1)");
		mask.addColorStop(1, "rgba(0,0,0,0)");
		sctx.fillStyle = mask;
		sctx.fillRect(0, 0, srcW, srcH);
	}

	softenLeft(ctx, fx + fw * 0.46, fw * 0.055, H);

	ctx.save();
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
