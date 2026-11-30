import { createBrush } from "../../drawing/brush.ts";
import { contourAt, silhouette } from "../../drawing/contour.ts";
import { paintingLayers } from "../../drawing/layers.ts";
import type { Brush, Points } from "../../drawing/types.ts";
import { paintLimestone } from "../ink/limestone.ts";
import { paintPaper } from "../ink/paper.ts";
import { paintGate, paintRoof, paintWall } from "./architecture.ts";
import { paintPine } from "./pine.ts";

const ridgeProfiles: Points[] = [
	[
		[0, 0],
		[0.09, 0.26],
		[0.23, 0.74],
		[0.31, 0.53],
		[0.45, 1],
		[0.54, 0.67],
		[0.68, 0.49],
		[0.77, 0.66],
		[0.9, 0.19],
		[1, 0],
	],
	[
		[0, 0],
		[0.13, 0.23],
		[0.3, 0.52],
		[0.43, 0.71],
		[0.54, 0.61],
		[0.74, 0.96],
		[0.84, 0.58],
		[1, 0],
	],
];

const landscape = {
	sun: [0.713, 0.235],
	gate: [0.686, 0.641, 0.204],
	pine: [0.129, 0.824, 0.379],
	wall: [-0.047, 0.806, 0.466, 0.109],
	roofs: [
		[0.385, 0.628, 0.102],
		[0.445, 0.65, 0.077],
		[0.574, 0.665, 0.097],
		[0.82, 0.66, 0.107],
		[0.892, 0.676, 0.068],
	],
};
const portraitLayout = {
	sun: [0.299, 0.255],
	gate: [0.624, 0.616, 0.315],
	pine: [0.134, 0.821, 0.606],
	wall: [-0.19, 0.805, 0.91, 0.081],
	roofs: [
		[0.047, 0.606, 0.165],
		[0.18, 0.623, 0.13],
		[0.403, 0.639, 0.14],
		[0.832, 0.64, 0.188],
		[0.973, 0.654, 0.13],
	],
};

function paintSun({ ctx, noise }: Brush, x: number, y: number, radius: number) {
	const glow = ctx.createRadialGradient(
		x,
		y,
		radius * 0.25,
		x,
		y,
		radius * 3.3,
	);
	glow.addColorStop(0, "rgba(187,147,111,0.105)");
	glow.addColorStop(1, "rgba(187,147,111,0)");
	ctx.fillStyle = glow;
	ctx.fillRect(x - radius * 3.3, y - radius * 3.3, radius * 6.6, radius * 6.6);
	const pigment = ctx.createLinearGradient(x, y - radius, x, y + radius);
	pigment.addColorStop(0, "rgba(170,104,75,0.32)");
	pigment.addColorStop(0.59, "rgba(178,122,88,0.21)");
	pigment.addColorStop(1, "rgba(186,132,98,0.03)");
	ctx.fillStyle = pigment;
	ctx.beginPath();
	for (let i = 0; i < 112; i++) {
		const angle = (i / 112) * Math.PI * 2;
		const r =
			radius * (1 + noise(Math.cos(angle) * 21, Math.sin(angle) * 19) * 0.012);
		ctx.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
	}
	ctx.closePath();
	ctx.fill();
}

function paintRidge(
	tools: Brush,
	x: number,
	base: number,
	width: number,
	height: number,
	strength: number,
	variant: number,
) {
	const { ctx, noise } = tools;
	const top = (t: number) =>
		base -
		height *
			(contourAt(ridgeProfiles[variant], t) +
				Math.sin(t * Math.PI) * 0.047 * noise(t * 41, variant));
	const path = silhouette(x, width, base + height * 0.21, top, 140);
	ctx.save();
	ctx.clip(path);
	const wash = ctx.createLinearGradient(0, base - height, 0, base);
	wash.addColorStop(0, `rgba(83,98,91,${strength})`);
	wash.addColorStop(0.71, `rgba(106,117,106,${strength * 0.49})`);
	wash.addColorStop(1, "rgba(106,117,106,0)");
	ctx.fillStyle = wash;
	ctx.fill(path);
	paintLimestone(tools, {
		left: x,
		span: width,
		base,
		elevation: height,
		strength,
		ridge: top,
	});
	ctx.restore();
}

function paintDistantTrees(
	{ between, brush }: Brush,
	x: number,
	foot: number,
	span: number,
	maxHeight: number,
	strength: number,
) {
	for (let i = 0; i < 9; i++) {
		const px = x + span * between(-0.15, 0.92);
		const py = foot + maxHeight * between(-0.19, 0.2);
		const h = maxHeight * between(0.27, 1.04);
		const lean = h * between(-0.22, 0.25);
		brush(
			[
				[px, py],
				[px + lean * 0.27, py - h * 0.62],
				[px + lean, py - h],
			],
			strength,
			Math.max(0.63, h * 0.028),
		);
		for (const side of [-1, 1, -1]) {
			const y = py - h * between(0.41, 0.79);
			const dx = lean * 0.46 + h * between(0.15, 0.35) * side;
			brush(
				[
					[px + lean * 0.35, y],
					[px + dx * 0.56, y - h * 0.1],
					[px + dx, y - h * 0.255],
				],
				strength * between(0.47, 0.79),
				0.64,
			);
		}
	}
}

function paintSnow(
	{ ctx, between, brush, noise }: Brush,
	W: number,
	H: number,
) {
	const drift: Points = [
		[0, 0.825],
		[0.18, 0.8],
		[0.34, 0.83],
		[0.49, 0.79],
		[0.68, 0.83],
		[0.83, 0.776],
		[1, 0.747],
	];
	const edge = (t: number) =>
		H * (contourAt(drift, t) + noise(t * 17, 3) * 0.009);
	ctx.save();
	ctx.translate(W * 0.82, H * 0.832);
	ctx.scale(W * 0.33, H * 0.094);
	const wash = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
	wash.addColorStop(0, "rgba(123,137,130,0.075)");
	wash.addColorStop(0.63, "rgba(123,137,130,0.034)");
	wash.addColorStop(1, "rgba(123,137,130,0)");
	ctx.fillStyle = wash;
	ctx.fillRect(-1, -1, 2, 2);
	ctx.restore();
	for (let i = 0; i < 62; i++) {
		const t = between(0.03, 0.995);
		const x = W * t;
		const y = edge(t) + between(-0.012, 0.075) * H;
		const scale = W * between(0.0011, 0.0095);
		const depth = Math.max(0, 1 - Math.abs((t - 0.19) * 2.8));
		brush(
			[
				[x, y],
				[x + scale * 0.57, y - scale * 0.13],
				[x + scale, y - scale * 0.18],
			],
			between(0.019, 0.12) * (0.38 + depth * 0.62),
			between(0.46, 1.26),
		);
	}
}

export function createBeijing(width: number, height: number) {
	const { layers, contexts, W, H, portrait } = paintingLayers(width, height, [
		"paper",
		"far",
		"city",
		"snow",
		"foreground",
	]);
	const layout = portrait ? portraitLayout : landscape;
	const unit = Math.min(W, H);
	const paper = createBrush(contexts.paper, 101);
	paintPaper(paper, W, H, false);
	paintSun(paper, layout.sun[0] * W, layout.sun[1] * H, unit * 0.032);

	const far = createBrush(contexts.far, 241);
	paintRidge(far, -W * 0.26, H * 0.603, W * 1.19, H * 0.186, 0.15, 1);
	paintRidge(far, W * 0.37, H * 0.632, W * 0.91, H * 0.135, 0.12, 0);
	paintRidge(far, -W * 0.16, H * 0.655, W * 0.91, H * 0.172, 0.26, 0);
	paintDistantTrees(far, W * 0.17, H * 0.64, W * 0.22, unit * 0.072, 0.15);

	const city = createBrush(contexts.city, 439);
	paintDistantTrees(city, W * 0.31, H * 0.67, W * 0.18, unit * 0.078, 0.22);
	paintDistantTrees(city, W * 0.86, H * 0.694, W * 0.15, unit * 0.062, 0.19);
	for (const [x, y, w] of layout.roofs) {
		const span = w * unit;
		const eave = y * H;
		const wall = city.ctx.createLinearGradient(0, eave, 0, eave + span * 0.24);
		wall.addColorStop(0, "rgba(113,107,90,0.19)");
		wall.addColorStop(1, "rgba(113,107,90,0)");
		city.ctx.fillStyle = wall;
		city.ctx.fillRect(x * W - span * 0.36, eave, span * 0.72, span * 0.24);
		paintRoof(city, x * W, eave, span, span * 0.23, 0.32);
	}
	const [gateX, gateY, gateWidth] = layout.gate;
	paintGate(city, gateX * W, gateY * H, gateWidth * unit);

	paintSnow(createBrush(contexts.snow, 683), W, H);
	const foreground = createBrush(contexts.foreground, 819);
	const [wallX, wallY, wallWidth, wallHeight] = layout.wall;
	paintWall(foreground, wallX * W, wallY * H, wallWidth * W, wallHeight * H);
	const [pineX, pineY, pineHeight] = layout.pine;
	paintPine(foreground, pineX * W, pineY * H, pineHeight * unit);
	return { layers, width, height, portrait };
}
