import type { Brush, Points } from "../../drawing/types.ts";
import {
	charcoal,
	dryStroke,
	inkWashEllipse,
	paintSnowPillow,
	slateInk,
	smoothPoints,
	snowWhite,
	taperStroke,
} from "./ink-brush.ts";

// Sculptural gnarled Song-style pine spine (control knots subdivided via Catmull-Rom).
const trunkKnots: Points = [
	[0.0, 0.02],
	[-0.036, -0.12],
	[-0.082, -0.27],
	[-0.088, -0.42],
	[-0.048, -0.57],
	[0.008, -0.72],
	[0.072, -0.86],
	[0.145, -0.96],
];

interface PadCluster {
	t: number;
	dx: number;
	dy: number;
	span: number;
	heightRatio: number;
	snow: number;
}

interface BoughSpec {
	rootT: number;
	knots: Points; // relative to foot (x, y) scaled by height
	baseWidth: number;
	pads: readonly PadCluster[];
}

// Expressive sinuous boughs with classic Chinese scroll negative space (疏密有致、屈铁盘虬)
const boughs: readonly BoughSpec[] = [
	// Hero sweeping lower-right welcoming bough (迎客苍枝)
	{
		rootT: 0.4,
		knots: [
			[0.03, -0.37],
			[0.16, -0.33],
			[0.31, -0.39],
			[0.45, -0.37],
			[0.57, -0.43],
		],
		baseWidth: 0.032,
		pads: [
			{
				t: 0.42,
				dx: 0.01,
				dy: -0.048,
				span: 0.175,
				heightRatio: 0.44,
				snow: 0.9,
			},
			{
				t: 0.68,
				dx: 0.02,
				dy: -0.04,
				span: 0.205,
				heightRatio: 0.4,
				snow: 0.94,
			},
			{
				t: 0.94,
				dx: 0.04,
				dy: -0.026,
				span: 0.165,
				heightRatio: 0.36,
				snow: 0.85,
			},
		],
	},
	// Leftward counter-balancing bough
	{
		rootT: 0.54,
		knots: [
			[-0.14, -0.54],
			[-0.25, -0.51],
			[-0.36, -0.57],
		],
		baseWidth: 0.025,
		pads: [
			{
				t: 0.56,
				dx: -0.01,
				dy: -0.04,
				span: 0.16,
				heightRatio: 0.42,
				snow: 0.86,
			},
			{
				t: 0.95,
				dx: -0.03,
				dy: -0.03,
				span: 0.155,
				heightRatio: 0.38,
				snow: 0.9,
			},
		],
	},
	// Mid-upper rightward bough creating layered depth
	{
		rootT: 0.68,
		knots: [
			[0.07, -0.66],
			[0.2, -0.69],
			[0.33, -0.65],
			[0.44, -0.7],
		],
		baseWidth: 0.023,
		pads: [
			{
				t: 0.44,
				dx: 0.0,
				dy: -0.042,
				span: 0.165,
				heightRatio: 0.42,
				snow: 0.88,
			},
			{
				t: 0.82,
				dx: 0.01,
				dy: -0.038,
				span: 0.185,
				heightRatio: 0.38,
				snow: 0.92,
			},
		],
	},
	// Upper-left bough framing the snow peak behind
	{
		rootT: 0.8,
		knots: [
			[-0.05, -0.8],
			[-0.17, -0.78],
			[-0.27, -0.84],
		],
		baseWidth: 0.019,
		pads: [
			{
				t: 0.55,
				dx: 0.0,
				dy: -0.036,
				span: 0.15,
				heightRatio: 0.4,
				snow: 0.86,
			},
			{
				t: 0.96,
				dx: -0.02,
				dy: -0.028,
				span: 0.14,
				heightRatio: 0.36,
				snow: 0.88,
			},
		],
	},
	// Broad Song crown canopy (华盖松顶)
	{
		rootT: 0.93,
		knots: [
			[0.14, -0.94],
			[0.24, -0.97],
			[0.33, -0.94],
		],
		baseWidth: 0.017,
		pads: [
			{
				t: 0.25,
				dx: -0.06,
				dy: -0.044,
				span: 0.185,
				heightRatio: 0.44,
				snow: 0.94,
			},
			{
				t: 0.68,
				dx: 0.0,
				dy: -0.048,
				span: 0.205,
				heightRatio: 0.42,
				snow: 0.96,
			},
			{
				t: 1.0,
				dx: 0.03,
				dy: -0.028,
				span: 0.14,
				heightRatio: 0.36,
				snow: 0.84,
			},
		],
	},
];

function sampleCurve(
	pts: readonly [number, number][],
	t: number,
): [number, number] {
	const clamped = Math.max(0, Math.min(1, t));
	const scaled = clamped * (pts.length - 1);
	const i = Math.min(pts.length - 2, Math.floor(scaled));
	const f = scaled - i;
	return [
		pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f,
		pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f,
	];
}

/**
 * Single traditional Chinese ink pine needle fan rosette (扇形松针).
 */
function paintNeedleFan(
	{ ctx, between }: Brush,
	cx: number,
	cy: number,
	radius: number,
	strength: number,
	tilt = 0,
	fanSpread = 0.88,
) {
	const needles = Math.floor(between(14, 21));
	const halfSpan = Math.PI * 0.5 * fanSpread;
	const startA = -Math.PI * 0.5 - halfSpan + tilt;
	const endA = -Math.PI * 0.5 + halfSpan + tilt;
	ctx.save();
	ctx.lineCap = "round";
	for (let i = 0; i < needles; i++) {
		const u = i / (needles - 1);
		const a = startA + (endA - startA) * u + between(-0.05, 0.05);
		const r =
			radius * (0.72 + 0.34 * Math.sin(u * Math.PI)) * between(0.82, 1.16);
		const ex = cx + Math.cos(a) * r;
		const ey = cy + Math.sin(a) * r * 0.7;
		ctx.strokeStyle = charcoal(strength * between(0.45, 0.94));
		ctx.lineWidth = Math.max(0.55, radius * between(0.03, 0.052));
		ctx.beginPath();
		ctx.moveTo(cx, cy);
		ctx.lineTo(ex, ey);
		ctx.stroke();
	}
	ctx.restore();
}

/**
 * Irregular, lush, multi-tiered ink pine needle clump (松盖) with staggered fans,
 * soft ink under-wash, dappled snow cushions, and crisp needle tips poking through the snow.
 */
function paintPineCluster(
	tools: Brush,
	cx: number,
	cy: number,
	span: number,
	heightRatio: number,
	snowAmount: number,
) {
	const { ctx, between } = tools;
	const rx = span * 0.52;
	const ry = span * heightRatio * 0.52;

	// 1. Irregular layered ink-wash volume behind the needles (浓淡松阴)
	for (let w = 0; w < 3; w++) {
		const wx = cx + (w - 1) * rx * 0.42 + between(-span * 0.05, span * 0.05);
		const wy = cy + between(-ry * 0.15, ry * 0.35);
		inkWashEllipse(
			ctx,
			wx,
			wy,
			rx * between(0.48, 0.72),
			ry * between(0.65, 0.95),
			w === 1 ? charcoal : slateInk,
			between(0.16, 0.25),
			between(-0.18, 0.18),
		);
	}

	// 2. Staggered back & lower dark-ink fan clusters (breaks any oval symmetry!)
	const subCount = 8;
	const crestPoints: [number, number][] = [];
	for (let i = 0; i < subCount; i++) {
		const u = (i / (subCount - 1)) * 2 - 1;
		// Asymmetric organic lumpiness: higher near center-left or center-right, ragged edges
		const dome = Math.cos(u * Math.PI * 0.48) ** 0.8;
		const fx = cx + u * rx * between(0.76, 0.96);
		const fy = cy + ry * 0.48 - dome * ry * between(0.45, 0.98);
		const fanR = span * (0.22 + dome * 0.13) * between(0.84, 1.15);
		paintNeedleFan(
			tools,
			fx,
			fy,
			fanR,
			between(0.46, 0.72),
			u * 0.22 + between(-0.1, 0.1),
			0.92,
		);
	}

	// 3. Front crisp ink needle rosettes in 2–3 overlapping sub-lobes
	const frontCount = 7;
	for (let i = 0; i < frontCount; i++) {
		const u = (i / (frontCount - 1)) * 2 - 1;
		const dome = Math.cos(u * Math.PI * 0.48) ** 0.72;
		const fx = cx + u * rx * between(0.82, 1.0);
		const fy = cy + ry * 0.22 - dome * ry * between(0.55, 1.05);
		const fanR = span * (0.24 + dome * 0.12) * between(0.85, 1.14);
		paintNeedleFan(
			tools,
			fx,
			fy,
			fanR,
			between(0.66, 0.94),
			u * 0.2 + between(-0.12, 0.12),
			0.88,
		);
		crestPoints.push([fx, fy - fanR * 0.48]);
	}

	// 4. Dappled, broken snow tufts resting naturally inside the upper pine canopy
	if (snowAmount > 0.2) {
		// Split snow across 2 irregular sub-pillows instead of one uniform cap
		const split = Math.floor(crestPoints.length * 0.55);
		paintSnowPillow(
			tools,
			crestPoints.slice(0, split + 1),
			Math.max(2.6, span * 0.088 * snowAmount),
			0.9 * snowAmount,
			0.14,
		);
		paintSnowPillow(
			tools,
			crestPoints.slice(Math.max(0, split - 1)),
			Math.max(2.2, span * 0.078 * snowAmount),
			0.86 * snowAmount,
			0.12,
		);
		// Fine scattered snow flecks catching individual upper needles
		for (let i = 0; i < 12; i++) {
			const u = between(-0.82, 0.82);
			const sx = cx + u * rx * 0.9;
			const sy =
				cy - Math.cos(u * 1.4) * ry * 0.75 + between(-span * 0.04, span * 0.06);
			ctx.fillStyle = snowWhite(between(0.42, 0.82) * snowAmount);
			ctx.beginPath();
			ctx.ellipse(
				sx,
				sy,
				span * between(0.018, 0.052),
				span * between(0.007, 0.018),
				between(-0.25, 0.25),
				0,
				Math.PI * 2,
			);
			ctx.fill();
		}

		// 5. Paint a few crisp dark pine needle tips poking RIGHT THROUGH the snow!
		for (let i = 1; i < crestPoints.length - 1; i += 2) {
			const [px, py] = crestPoints[i];
			paintNeedleFan(
				tools,
				px + between(-3, 3),
				py + span * 0.06,
				span * between(0.14, 0.2),
				between(0.52, 0.76),
				between(-0.2, 0.2),
				0.72,
			);
		}
	}
}

/**
 * Paint a monumental, fluidly curved Song-Yuan ancient snow pine (古松) anchored onto the rocky crag.
 */
export function paintAncientPine(
	tools: Brush,
	x: number,
	footY: number,
	height: number,
) {
	const { ctx, between } = tools;
	const toPoint = ([dx, dy]: readonly number[]): [number, number] => [
		x + dx * height,
		footY + dy * height,
	];

	const spine = smoothPoints(trunkKnots.map(toPoint), 6);

	// 1. Gnarled sinuous roots wrapping deeply into the rocky crevices (苍根盘石)
	const rootPaths = [
		smoothPoints(
			[
				[x - height * 0.01, footY - height * 0.01],
				[x - height * 0.055, footY + height * 0.02],
				[x - height * 0.12, footY + height * 0.068],
				[x - height * 0.165, footY + height * 0.085],
			],
			4,
		),
		smoothPoints(
			[
				[x, footY],
				[x - height * 0.018, footY + height * 0.042],
				[x - height * 0.042, footY + height * 0.088],
			],
			4,
		),
		smoothPoints(
			[
				[x + height * 0.012, footY - height * 0.008],
				[x + height * 0.062, footY + height * 0.022],
				[x + height * 0.125, footY + height * 0.054],
			],
			4,
		),
	];
	for (const r of rootPaths) {
		taperStroke(tools, r, height * 0.036, height * 0.006, charcoal(0.84), 0.14);
		dryStroke(tools, r, Math.max(1.2, height * 0.007), 0.5, charcoal, 2);
	}

	// 2. Smooth fluid gnarled trunk contour
	const leftEdge: [number, number][] = [];
	const rightEdge: [number, number][] = [];
	for (let i = 0; i < spine.length; i++) {
		const t = i / (spine.length - 1);
		const prev = spine[Math.max(0, i - 1)];
		const curr = spine[i];
		const next = spine[Math.min(spine.length - 1, i + 1)];
		const dx = next[0] - prev[0];
		const dy = next[1] - prev[1];
		const len = Math.hypot(dx, dy) || 1;
		const nx = -dy / len;
		const ny = dx / len;
		const knotSwell = Math.exp(-(((t - 0.4) * 9) ** 2)) * 0.006;
		const girth =
			height *
			(0.058 * (1 - t) ** 1.2 + 0.01 + knotSwell) *
			between(0.95, 1.05);
		leftEdge.push([curr[0] + nx * girth * 0.56, curr[1] + ny * girth * 0.56]);
		rightEdge.push([curr[0] - nx * girth * 0.44, curr[1] - ny * girth * 0.44]);
	}

	const trunkPath = new Path2D();
	trunkPath.moveTo(leftEdge[0][0], leftEdge[0][1]);
	for (let i = 1; i < leftEdge.length; i++)
		trunkPath.lineTo(leftEdge[i][0], leftEdge[i][1]);
	for (let i = rightEdge.length - 1; i >= 0; i--)
		trunkPath.lineTo(rightEdge[i][0], rightEdge[i][1]);
	trunkPath.closePath();

	ctx.save();
	ctx.clip(trunkPath);

	const trunkGrad = ctx.createLinearGradient(
		x - height * 0.12,
		footY,
		x + height * 0.1,
		footY - height * 0.9,
	);
	trunkGrad.addColorStop(0, charcoal(0.92));
	trunkGrad.addColorStop(0.55, slateInk(0.75));
	trunkGrad.addColorStop(1, slateInk(0.56));
	ctx.fillStyle = trunkGrad;
	ctx.fill(trunkPath);

	// Soft sunlit pale highlight along right trunk flank
	taperStroke(
		tools,
		rightEdge.map(([px, py]) => [px - height * 0.006, py]),
		height * 0.015,
		height * 0.004,
		"rgba(235,231,220,0.34)",
		0.08,
	);

	// Crescent pine-bark scales (松鳞皴) & weathered fissures
	for (let i = 0; i < 72; i++) {
		const t = between(0.03, 0.94);
		const [sx, sy] = sampleCurve(spine, t);
		const girth = height * (0.054 * (1 - t) ** 1.2 + 0.009);
		const bx = sx + between(-girth * 0.44, girth * 0.36);
		const by = sy + between(-height * 0.012, height * 0.012);
		const rx = Math.max(1.2, girth * between(0.18, 0.34));
		const ry = rx * between(0.55, 0.85);
		ctx.strokeStyle = charcoal(between(0.26, 0.6));
		ctx.lineWidth = Math.max(0.65, height * 0.0024);
		ctx.beginPath();
		ctx.arc(bx, by, rx, 0.15 * Math.PI, 0.92 * Math.PI);
		ctx.stroke();
		if (i % 4 === 0) {
			ctx.strokeStyle = "rgba(232,228,216,0.22)";
			ctx.lineWidth = Math.max(0.6, height * 0.0018);
			ctx.beginPath();
			ctx.arc(bx, by - ry * 0.15, rx * 0.82, 1.1 * Math.PI, 1.85 * Math.PI);
			ctx.stroke();
		}
	}
	ctx.restore();

	// Expressive dry-brush ink outlines on trunk edges
	dryStroke(tools, leftEdge, Math.max(1.8, height * 0.007), 0.78, charcoal, 3);
	dryStroke(
		tools,
		rightEdge,
		Math.max(1.0, height * 0.0042),
		0.46,
		slateInk,
		2,
	);

	// 3. Sinuous boughs, delicate snow ribbons on upper stretches, and lush irregular pine pads
	for (const bough of boughs) {
		const start = sampleCurve(spine, bough.rootT);
		const rawKnots: [number, number][] = [start, ...bough.knots.map(toPoint)];
		const pts = smoothPoints(rawKnots, 5);

		taperStroke(
			tools,
			pts,
			height * bough.baseWidth,
			height * bough.baseWidth * 0.2,
			charcoal(0.86),
			0.12,
		);
		dryStroke(
			tools,
			pts.map(([px, py]) => [px, py + height * 0.004]),
			Math.max(1.1, height * bough.baseWidth * 0.32),
			0.44,
			charcoal,
			3,
		);

		// Organic snow line resting along the upper face of the bough
		const snowPts = pts
			.filter((_, idx) => idx >= 2 && idx % 2 === 0)
			.map(
				([px, py], idx, arr) =>
					[
						px,
						py -
							height *
								bough.baseWidth *
								(0.34 - 0.18 * (idx / Math.max(1, arr.length))),
					] as [number, number],
			);
		if (snowPts.length >= 2) {
			paintSnowPillow(
				tools,
				snowPts,
				Math.max(1.5, height * bough.baseWidth * 0.28),
				0.84,
				0.12,
			);
		}

		// Curved sub-twigs lifting into each lush pine needle cluster
		for (const pad of bough.pads) {
			const [px, py] = sampleCurve(pts, pad.t);
			const cx = px + pad.dx * height;
			const cy = py + pad.dy * height;
			const twig = smoothPoints(
				[
					[px, py],
					[(px + cx) * 0.5 + between(-5, 5), (py + cy) * 0.5 + height * 0.012],
					[cx, cy + pad.span * height * 0.08],
				],
				4,
			);
			taperStroke(
				tools,
				twig,
				Math.max(1.2, height * 0.0085),
				Math.max(0.55, height * 0.0028),
				charcoal(0.76),
				0.1,
			);
			paintPineCluster(
				tools,
				cx,
				cy,
				pad.span * height,
				pad.heightRatio,
				pad.snow,
			);
		}
	}

	// Soft ink-wash contact shadow grounding the pine roots into the snowy rock crevice
	inkWashEllipse(
		ctx,
		x,
		footY + height * 0.045,
		height * 0.14,
		height * 0.036,
		charcoal,
		0.22,
	);
}
