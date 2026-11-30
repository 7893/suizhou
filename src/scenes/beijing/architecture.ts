import type { Brush, Points } from "../../drawing/types.ts";

export function paintRoof(
	{ ctx, between, brush, ink }: Brush,
	x: number,
	y: number,
	width: number,
	rise: number,
	strength: number,
) {
	const left = x - width * 0.51;
	const right = x + width * 0.49;
	const ridgeLeft = x - width * 0.28;
	const ridgeRight = x + width * 0.24;
	const ridgeY = y - rise;
	const roof = new Path2D();
	roof.moveTo(left, y - rise * 0.12);
	roof.quadraticCurveTo(x - width * 0.39, y + rise * 0.08, ridgeLeft, ridgeY);
	roof.quadraticCurveTo(x, ridgeY + rise * 0.07, ridgeRight, ridgeY);
	roof.quadraticCurveTo(
		x + width * 0.36,
		y - rise * 0.04,
		right,
		y - rise * 0.19,
	);
	roof.quadraticCurveTo(
		x + width * 0.14,
		y + rise * 0.23,
		left,
		y - rise * 0.12,
	);

	const wash = ctx.createLinearGradient(x, ridgeY, x, y + rise * 0.2);
	wash.addColorStop(0, ink(strength * 0.24));
	wash.addColorStop(0.7, ink(strength * 0.57));
	wash.addColorStop(1, ink(strength * 0.36));
	ctx.fillStyle = wash;
	ctx.fill(roof);
	ctx.save();
	ctx.clip(roof);
	for (let i = 0; i < Math.floor(width * 0.13); i++) {
		const t = between(0.03, 0.97);
		const tile = x + (t - 0.5) * width;
		brush(
			[
				[x + (t - 0.5) * width * 0.57, ridgeY + between(0, rise * 0.38)],
				[x + (t - 0.5) * width * 0.76, y - rise * 0.39],
				[tile, y + rise * 0.06],
			],
			strength * between(0.06, 0.27),
			between(0.45, 1.25),
		);
	}
	ctx.restore();
	brush(
		[
			[left, y - rise * 0.13],
			[x - width * 0.32, y + rise * 0.045],
			[x + width * 0.1, y + rise * 0.075],
			[x + width * 0.36, y],
			[right, y - rise * 0.19],
		],
		strength * 0.58,
		Math.max(0.7, width * 0.008),
	);
	const snow = `rgba(247,244,232,${0.45 + strength * 0.25})`;
	ctx.strokeStyle = snow;
	ctx.lineWidth = Math.max(1.4, width * 0.022);
	ctx.beginPath();
	ctx.moveTo(ridgeLeft + width * 0.025, ridgeY + rise * 0.06);
	ctx.quadraticCurveTo(
		x,
		ridgeY + rise * 0.13,
		ridgeRight - width * 0.035,
		ridgeY + rise * 0.06,
	);
	ctx.stroke();
}

function facade(
	{ ctx, brush }: Brush,
	x: number,
	top: number,
	bottom: number,
	width: number,
	strength: number,
) {
	const wash = ctx.createLinearGradient(x, top, x, bottom);
	wash.addColorStop(0, `rgba(114,79,65,${strength * 0.48})`);
	wash.addColorStop(1, `rgba(114,79,65,${strength * 0.1})`);
	ctx.fillStyle = wash;
	ctx.fillRect(x - width * 0.5, top, width, bottom - top);
	for (const t of [-0.47, -0.29, -0.1, 0.1, 0.29, 0.47]) {
		const inset = x + t * width;
		brush(
			[
				[inset, top],
				[inset + width * 0.005, bottom - (bottom - top) * 0.135],
			],
			strength * 0.36,
			Math.max(0.65, width * 0.012),
		);
	}
}

// Two tiered eaves and three recessed passages suggest a Beijing gate tower.
export function paintGate(
	tools: Brush,
	x: number,
	foot: number,
	width: number,
) {
	const { ctx, brush, ink } = tools;
	const top = foot - width * 0.62;
	const base = ctx.createLinearGradient(
		x,
		foot - width * 0.19,
		x,
		foot + width * 0.08,
	);
	base.addColorStop(0, "rgba(111,94,76,0.34)");
	base.addColorStop(1, "rgba(111,94,76,0)");
	ctx.fillStyle = base;
	ctx.fillRect(
		x - width * 0.58,
		foot - width * 0.19,
		width * 1.16,
		width * 0.27,
	);
	for (const t of [-0.28, 0, 0.28]) {
		const cx = x + t * width;
		const span = width * (t === 0 ? 0.115 : 0.085);
		const height = span * 0.75;
		const bottom = foot + width * 0.008;
		ctx.fillStyle = ink(t === 0 ? 0.26 : 0.17);
		ctx.beginPath();
		ctx.moveTo(cx - span * 0.5, bottom);
		ctx.lineTo(cx - span * 0.5, bottom - height * 0.54);
		ctx.quadraticCurveTo(
			cx,
			bottom - height * 1.5,
			cx + span * 0.5,
			bottom - height * 0.54,
		);
		ctx.lineTo(cx + span * 0.5, bottom);
		ctx.fill();
	}
	facade(tools, x, top + width * 0.23, foot - width * 0.17, width * 0.74, 0.64);
	paintRoof(tools, x, top + width * 0.24, width, width * 0.19, 0.66);
	facade(tools, x, top, top + width * 0.17, width * 0.57, 0.64);
	paintRoof(tools, x, top, width * 0.78, width * 0.145, 0.72);
	brush(
		[
			[x - width * 0.44, foot - width * 0.182],
			[x + width * 0.09, foot - width * 0.175],
			[x + width * 0.48, foot - width * 0.184],
		],
		0.26,
		width * 0.009,
	);
}

export function paintWall(
	{ ctx, between, brush, ink, noise }: Brush,
	x: number,
	y: number,
	width: number,
	height: number,
) {
	const crest = (t: number) =>
		y - height * (0.7 * t + 0.055 * noise(t * 11, 5));
	const outline = Array.from({ length: 31 }, (_, i) => {
		const t = i / 30;
		return [x + width * t, crest(t)];
	});
	const wall = new Path2D();
	wall.moveTo(x, crest(0));
	for (const [px, py] of outline) wall.lineTo(px, py);
	wall.quadraticCurveTo(
		x + width * 0.9,
		y + height * 0.28,
		x + width * 0.51,
		y + height * 0.73,
	);
	wall.quadraticCurveTo(
		x + width * 0.19,
		y + height * 1.1,
		x,
		y + height * 0.93,
	);
	wall.closePath();
	ctx.save();
	ctx.clip(wall);
	const wash = ctx.createLinearGradient(
		0,
		y - height * 0.18,
		0,
		y + height * 0.89,
	);
	wash.addColorStop(0, ink(0.38));
	wash.addColorStop(0.37, ink(0.24));
	wash.addColorStop(1, ink(0));
	ctx.fillStyle = wash;
	ctx.fill(wall);
	for (let i = 0; i < 165; i++) {
		const t = between(0, 0.98);
		const tx = x + width * t;
		const ty = crest(t) + between(0.12, 1.2) * height;
		const length = between(0.004, 0.045) * width;
		brush(
			[
				[tx, ty],
				[tx + length * 0.42, ty - height * 0.015],
				[tx + length, ty - height * 0.023],
			],
			between(0.025, 0.16) * (1 - t),
			between(0.5, 1.7),
		);
	}
	ctx.restore();
	for (let i = 0; i < 31; i++) {
		const t = i / 30;
		const [px, py] = outline[i];
		const length = width * between(0.02, 0.06);
		const edge: Points = [
			[px, py],
			[px + length * 0.5, crest(t + (length * 0.5) / width)],
			[px + length, crest(t + length / width)],
		];
		brush(edge, (1 - t) * between(0.08, 0.3), between(1.2, 4.6));
		ctx.strokeStyle = `rgba(247,244,232,${(1 - t) * between(0.48, 0.91)})`;
		ctx.lineWidth = between(3, 10);
		ctx.beginPath();
		ctx.moveTo(px, py - height * 0.035);
		ctx.lineTo(
			px + length * 0.82,
			crest(t + (length * 0.82) / width) - height * 0.036,
		);
		ctx.stroke();
	}
	ctx.save();
	ctx.globalCompositeOperation = "destination-out";
	const fade = ctx.createLinearGradient(
		x + width * 0.52,
		0,
		x + width * 0.96,
		0,
	);
	fade.addColorStop(0, "rgba(0,0,0,0)");
	fade.addColorStop(1, "#000");
	ctx.fillStyle = fade;
	ctx.fillRect(x + width * 0.52, y - height, width * 0.51, height * 2.2);
	ctx.restore();
}
