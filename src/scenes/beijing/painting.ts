import { createBrush } from "../../drawing/brush.ts";
import { canvasLayer } from "../../drawing/canvas.ts";
import type { Brush } from "../../drawing/types.ts";
import { BEIJING_MATH_LAYERS } from "./math-data.ts";

function paintXuanPaper(
	{ ctx, random, between, line }: Brush,
	W: number,
	H: number,
): void {
	const wash = ctx.createRadialGradient(
		W * 0.5,
		H * 0.44,
		0,
		W * 0.5,
		H * 0.5,
		Math.max(W, H) * 0.78,
	);
	wash.addColorStop(0, "#f4f0e4");
	wash.addColorStop(0.72, "#ede7d6");
	wash.addColorStop(1, "#e2dbc8");
	ctx.fillStyle = wash;
	ctx.fillRect(0, 0, W, H);

	for (let i = 0; i < 15000; i++) {
		const x = random() * W;
		const y = random() * H;
		line(
			[
				[x, y],
				[x + between(0.5, 2.5), y + between(-0.75, 0.75)],
			],
			`rgba(102,91,65,${between(0.014, 0.048)})`,
			between(0.3, 0.75),
		);
	}
}

// Pure mathematical evaluation of 5-layer full-color Beer-Lambert curved tapered brushes.
function renderBeijingMathCanvas(): HTMLCanvasElement {
	const mw = 800;
	const mh = 450;
	const aspect = mw / mh;
	const n = mw * mh;

	const paperR = 0.957;
	const paperG = 0.941;
	const paperB = 0.894;

	const canvasR = new Float32Array(n).fill(paperR);
	const canvasG = new Float32Array(n).fill(paperG);
	const canvasB = new Float32Array(n).fill(paperB);

	const sumTau = new Float32Array(n);
	const sumRTau = new Float32Array(n);
	const sumGTau = new Float32Array(n);
	const sumBTau = new Float32Array(n);

	for (let li = 0; li < BEIJING_MATH_LAYERS.length; li++) {
		const prms = BEIJING_MATH_LAYERS[li];
		sumTau.fill(0);
		sumRTau.fill(0);
		sumGTau.fill(0);
		sumBTau.fill(0);

		for (let i = 0; i < prms.length; i++) {
			const [cx, cy, rx, ry, theta, kappa, gamma, rgb24, alpha, k] = prms[i];
			const rVal = ((rgb24 >> 16) & 255) / 255.0;
			const gVal = ((rgb24 >> 8) & 255) / 255.0;
			const bVal = (rgb24 & 255) / 255.0;

			const ct = Math.cos(theta);
			const st = Math.sin(theta);

			const maxD = Math.sqrt(Math.max(1.0, 1.0 + 7.5 / k));
			const maxU = rx * maxD;
			const maxV =
				maxD * ry * (1.0 + Math.abs(gamma) * 1.3) + Math.abs(kappa) * rx * 1.34;
			const boundX = (Math.abs(ct) * maxU + Math.abs(st) * maxV) / aspect;
			const boundY = Math.abs(st) * maxU + Math.abs(ct) * maxV;

			const x0 = Math.max(0, Math.floor((cx - boundX) * mw));
			const x1 = Math.min(mw - 1, Math.ceil((cx + boundX) * mw));
			const y0 = Math.max(0, Math.floor((cy - boundY) * mh));
			const y1 = Math.min(mh - 1, Math.ceil((cy + boundY) * mh));

			const invRx = 1.0 / rx;
			const invRx2 = invRx * invRx;
			const bendScale = kappa * rx;

			for (let py = y0; py <= y1; py++) {
				const dy = (py + 0.5) / mh - cy;
				const rowOff = py * mw;
				for (let px = x0; px <= x1; px++) {
					const dx = ((px + 0.5) / mw - cx) * aspect;
					const u = dx * ct + dy * st;
					const v = -dx * st + dy * ct;
					const ur = u * invRx;
					const s = ur < -1.3 ? -1.3 : ur > 1.3 ? 1.3 : ur;
					const vCurved = v - bendScale * (s * s - 0.35);
					const taperRaw = 1.0 + gamma * s;
					const taper =
						taperRaw < 0.18 ? 0.18 : taperRaw > 1.85 ? 1.85 : taperRaw;
					const wTaper = ry * taper;
					const d2 = u * u * invRx2 + (vCurved * vCurved) / (wTaper * wTaper);
					const arg = k * (1.0 - d2);
					if (arg < -8.0) continue;
					const sig = arg > 12.0 ? 1.0 : 1.0 / (1.0 + Math.exp(-arg));
					const tau = alpha * sig;
					const idx = rowOff + px;
					sumTau[idx] += tau;
					sumRTau[idx] += tau * rVal;
					sumGTau[idx] += tau * gVal;
					sumBTau[idx] += tau * bVal;
				}
			}
		}

		for (let j = 0; j < n; j++) {
			const tau = sumTau[j];
			if (tau <= 1e-6) continue;
			const t = Math.exp(-tau);
			const invT = 1.0 / (tau + 1e-5);
			const oneMinusT = 1.0 - t;
			canvasR[j] = canvasR[j] * t + sumRTau[j] * invT * oneMinusT;
			canvasG[j] = canvasG[j] * t + sumGTau[j] * invT * oneMinusT;
			canvasB[j] = canvasB[j] * t + sumBTau[j] * invT * oneMinusT;
		}
	}

	const outCanvas = document.createElement("canvas");
	outCanvas.width = mw;
	outCanvas.height = mh;
	const ctx = outCanvas.getContext("2d")!;
	const imgData = ctx.createImageData(mw, mh);
	const data = imgData.data;

	for (let py = 0; py < mh; py++) {
		const yn = py / mh;
		for (let px = 0; px < mw; px++) {
			const xn = px / mw;
			const idx = py * mw + px;

			let r = canvasR[idx];
			let g = canvasG[idx];
			let b = canvasB[idx];

			// Soft top-right halo so vertical calligraphy over autumn canopy reads effortlessly
			const rightMask = Math.max(0, Math.min(1, (xn - 0.7) / 0.18));
			const topMask = Math.max(0, Math.min(1, (0.42 - yn) / 0.18));
			const halo = rightMask * topMask * 0.56;
			r += (paperR - r) * halo;
			g += (paperG - g) * halo;
			b += (paperB - b) * halo;

			// Soft border vignette for seamless portrait scroll edges
			const edgeV = Math.min(1, yn / 0.04) * Math.min(1, (1.0 - yn) / 0.03);
			const edgeH = Math.min(1, xn / 0.025) * Math.min(1, (1.0 - xn) / 0.025);
			const env = edgeV * edgeH;

			const p4 = idx * 4;
			data[p4] = Math.round(Math.max(0, Math.min(1, r)) * 255);
			data[p4 + 1] = Math.round(Math.max(0, Math.min(1, g)) * 255);
			data[p4 + 2] = Math.round(Math.max(0, Math.min(1, b)) * 255);
			data[p4 + 3] = Math.round(env * 255);
		}
	}

	ctx.putImageData(imgData, 0, 0);
	return outCanvas;
}

export function createBeijing(width: number, height: number) {
	const portrait = width / height < 0.85;
	const W = portrait ? 760 : 1600;
	const H = (W * height) / width;

	const layers: Record<string, HTMLCanvasElement> = {};
	const { canvas: paperCanvas, ctx: paperCtx } = canvasLayer(width, height, W);
	paintXuanPaper(createBrush(paperCtx, 209), W, H);
	layers.paper = paperCanvas;

	const mathArt = renderBeijingMathCanvas();
	const { canvas: artCanvas, ctx: artCtx } = canvasLayer(width, height, W);

	if (portrait) {
		const drawW = W * 1.26;
		const drawH = (drawW * 9) / 16;
		const dx = -W * 0.18;
		const dy = H * 0.42;
		artCtx.drawImage(mathArt, dx, dy, drawW, drawH);
	} else {
		const drawW = Math.max(W, (H * 16) / 9);
		const drawH = (drawW * 9) / 16;
		const dx = (W - drawW) * 0.5;
		const dy = H - drawH + (drawH - H) * 0.35;
		artCtx.drawImage(mathArt, dx, dy, drawW, drawH);
	}

	layers.artWork = artCanvas;
	return { layers, width, height, portrait };
}
