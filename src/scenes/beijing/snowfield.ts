import type { Brush, Points } from "../../drawing/types.ts";
import {
	charcoal,
	dryStroke,
	indigoShadow,
	inkWashEllipse,
	slateInk,
	smoothPoints,
	snowWhite,
	taperStroke,
} from "./ink-brush.ts";

/**
 * Graceful curved dry winter reeds (雪中寒芦) with soft ink-wash shadow at root.
 */
function paintReedCluster(
	tools: Brush,
	x: number,
	y: number,
	span: number,
	height: number,
	count: number,
	strength: number,
) {
	const { ctx, between } = tools;
	inkWashEllipse(
		ctx,
		x,
		y + 2,
		span * 0.6,
		height * 0.11,
		indigoShadow,
		strength * 0.14,
	);
	for (let i = 0; i < count; i++) {
		const rx = x + between(-span * 0.48, span * 0.48);
		const ry = y + between(-height * 0.05, height * 0.08);
		const h = height * between(0.42, 1.05);
		const lean = h * between(-0.34, 0.48);
		const midX = rx + lean * 0.36;
		const midY = ry - h * 0.58;
		const tipX = rx + lean;
		const tipY = ry - h;
		taperStroke(
			tools,
			smoothPoints(
				[
					[rx, ry],
					[midX, midY],
					[tipX, tipY],
				],
				4,
			),
			Math.max(0.85, h * 0.028),
			0.28,
			charcoal(strength * between(0.38, 0.8)),
			0.1,
		);
		if (i % 3 === 0) {
			const side = i % 2 ? 1 : -1;
			taperStroke(
				tools,
				smoothPoints(
					[
						[midX, midY],
						[midX + side * h * 0.18, midY - h * 0.08],
						[midX + side * h * 0.32, midY + h * 0.14],
					],
					4,
				),
				0.68,
				0.24,
				slateInk(strength * between(0.26, 0.54)),
				0.08,
			);
		}
	}
}

/**
 * Authentic Chinese ink snowy shore / bank slope (雪坡寒汀):
 * Instead of a narrow pencil-like white bar, paints a broad softly shaded snow mound
 * whose upper crest melts invisibly into Xuan paper and whose shadowed undercut bank face
 * is sketched with broken dry-brush ink strokes and tiny shoreline stones.
 */
function paintSnowShoreBank(
	tools: Brush,
	knots: Points,
	bankDepth: number,
	strength: number,
	fadeEnd: "left" | "right",
) {
	const { ctx, between } = tools;
	const curve = smoothPoints(knots, 6);
	const n = curve.length;

	// 1. Broad soft snowy slope above the bank edge (luminous snow swelling organically)
	for (let i = 1; i < n - 1; i += 2) {
		const t = i / (n - 1);
		const vis = fadeEnd === "right" ? (1 - t) ** 0.75 : t ** 0.75;
		const [px, py] = curve[i];
		inkWashEllipse(
			ctx,
			px,
			py - bankDepth * 0.32,
			bankDepth * 2.4,
			bankDepth * 0.72,
			snowWhite,
			0.7 * vis,
			0,
		);
		// Cool pale-indigo snow-shadow & frozen channel hollow directly below the bank lip
		inkWashEllipse(
			ctx,
			px,
			py + bankDepth * 0.42,
			bankDepth * 2.6,
			bankDepth * 0.68,
			indigoShadow,
			strength * 0.24 * vis,
			0,
		);
	}

	// 2. Broken dry-brush ink shoreline strokes along the shadowed undercut bank lip (断续枯笔岸线)
	for (let i = 1; i < n - 4; i += 4) {
		const t = i / (n - 1);
		const vis = fadeEnd === "right" ? (1 - t) ** 1.05 : t ** 1.05;
		if (vis < 0.12) continue;
		const seg = curve
			.slice(i, Math.min(n, i + 4))
			.map(([px, py]) => [px, py + between(-0.6, 1.4)] as [number, number]);
		dryStroke(
			tools,
			seg,
			between(1.4, 2.8),
			strength * between(0.24, 0.46) * vis,
			slateInk,
			3,
		);
	}

	// 3. Occasional subtle ink-washed bank pebbles / moss dots emerging along the snowy edge
	for (let i = 2; i < n - 3; i += 7) {
		const t = i / (n - 1);
		const vis = fadeEnd === "right" ? (1 - t) ** 1.1 : t ** 1.1;
		if (vis < 0.22) continue;
		const [px, py] = curve[i];
		const rx = between(4, 11) * (0.6 + 0.4 * vis);
		const ry = rx * between(0.32, 0.48);
		ctx.fillStyle = slateInk(strength * between(0.18, 0.36) * vis);
		ctx.beginPath();
		ctx.ellipse(px, py + 1.5, rx, ry, between(-0.15, 0.15), 0, Math.PI * 2);
		ctx.fill();
		// Soft snow cap resting on the small bank stone
		ctx.fillStyle = snowWhite(0.76 * vis);
		ctx.beginPath();
		ctx.ellipse(
			px,
			py - ry * 0.2,
			rx * 0.78,
			ry * 0.52,
			0,
			Math.PI,
			Math.PI * 2,
		);
		ctx.fill();
	}
}

/**
 * Song-Yuan winter snowfield (雪坡寒汀):
 * Broad staggered snowy shore banks, soft pale-indigo snow hollows, and quiet winter reeds
 * preserving generous breathing space (留白) across the lower scroll.
 */
export function paintSnowLandscape(
	tools: Brush,
	W: number,
	H: number,
	portrait: boolean,
) {
	const { ctx, between } = tools;
	const unit = Math.min(W, H);

	// 1. Soft luminous snow expanse beneath the misty city wall
	const snowPlainGrad = ctx.createLinearGradient(0, H * 0.65, 0, H);
	snowPlainGrad.addColorStop(0, snowWhite(0));
	snowPlainGrad.addColorStop(0.2, snowWhite(0.56));
	snowPlainGrad.addColorStop(0.58, snowWhite(0.42));
	snowPlainGrad.addColorStop(1, "rgba(235,231,221,0.16)");
	ctx.fillStyle = snowPlainGrad;
	ctx.fillRect(0, H * 0.65, W, H * 0.35);

	// 2. Broad, painterly undulating snowy banks (平远雪汀 - soft slopes, zero pencil bars!)
	if (portrait) {
		paintSnowShoreBank(
			tools,
			[
				[-W * 0.04, H * 0.722],
				[W * 0.2, H * 0.712],
				[W * 0.42, H * 0.734],
				[W * 0.58, H * 0.728],
			],
			H * 0.022,
			0.46,
			"right",
		);
		paintSnowShoreBank(
			tools,
			[
				[W * 0.48, H * 0.79],
				[W * 0.68, H * 0.774],
				[W * 0.86, H * 0.762],
				[W * 1.05, H * 0.758],
			],
			H * 0.026,
			0.54,
			"left",
		);
		paintSnowShoreBank(
			tools,
			[
				[W * 0.6, H * 0.922],
				[W * 0.77, H * 0.896],
				[W * 0.92, H * 0.884],
				[W * 1.05, H * 0.88],
			],
			H * 0.032,
			0.52,
			"left",
		);
	} else {
		paintSnowShoreBank(
			tools,
			[
				[W * 0.14, H * 0.74],
				[W * 0.3, H * 0.732],
				[W * 0.46, H * 0.748],
				[W * 0.6, H * 0.742],
			],
			H * 0.026,
			0.44,
			"right",
		);
		paintSnowShoreBank(
			tools,
			[
				[W * 0.52, H * 0.788],
				[W * 0.69, H * 0.772],
				[W * 0.86, H * 0.758],
				[W * 1.04, H * 0.75],
			],
			H * 0.032,
			0.54,
			"left",
		);
		paintSnowShoreBank(
			tools,
			[
				[W * 0.68, H * 0.928],
				[W * 0.81, H * 0.902],
				[W * 0.93, H * 0.888],
				[W * 1.04, H * 0.882],
			],
			H * 0.038,
			0.52,
			"left",
		);
	}

	// 3. Soft leeward snow-hollow washes sculpting gentle rolling terrain
	const hollows = portrait
		? [
				{ x: 0.72, y: 0.835, rx: 0.38, ry: 0.038, rot: -0.05, a: 0.085 },
				{ x: 0.42, y: 0.908, rx: 0.42, ry: 0.038, rot: 0.03, a: 0.07 },
				{ x: 0.85, y: 0.948, rx: 0.3, ry: 0.04, rot: -0.07, a: 0.095 },
			]
		: [
				{ x: 0.56, y: 0.83, rx: 0.28, ry: 0.038, rot: -0.04, a: 0.075 },
				{ x: 0.85, y: 0.87, rx: 0.26, ry: 0.044, rot: -0.06, a: 0.09 },
				{ x: 0.44, y: 0.925, rx: 0.26, ry: 0.036, rot: 0.03, a: 0.065 },
			];
	for (const d of hollows) {
		inkWashEllipse(
			ctx,
			W * d.x,
			H * d.y,
			W * d.rx,
			H * d.ry,
			indigoShadow,
			d.a,
			d.rot,
		);
	}

	// 4. Delicate winter reed clusters nestled naturally along the snowy shore banks
	if (portrait) {
		paintReedCluster(
			tools,
			W * 0.76,
			H * 0.768,
			W * 0.09,
			unit * 0.052,
			9,
			0.52,
		);
		paintReedCluster(
			tools,
			W * 0.86,
			H * 0.892,
			W * 0.11,
			unit * 0.07,
			13,
			0.6,
		);
	} else {
		paintReedCluster(
			tools,
			W * 0.42,
			H * 0.744,
			W * 0.042,
			unit * 0.042,
			8,
			0.44,
		);
		paintReedCluster(
			tools,
			W * 0.78,
			H * 0.764,
			W * 0.055,
			unit * 0.05,
			10,
			0.5,
		);
		paintReedCluster(
			tools,
			W * 0.87,
			H * 0.896,
			W * 0.075,
			unit * 0.078,
			14,
			0.62,
		);
	}

	// 5. Sparse windswept dry-grass wisps poking softly through the snow
	for (let i = 0; i < 24; i++) {
		const t = between(0.28, 0.96);
		const gx = W * t;
		const gy = H * between(0.76, 0.95);
		const len = unit * between(0.005, 0.013);
		dryStroke(
			tools,
			[
				[gx, gy],
				[gx + len * 0.55, gy - len * 0.22],
				[gx + len, gy - len * 0.12],
			],
			between(0.45, 0.9),
			between(0.04, 0.13),
			slateInk,
			2,
		);
	}
}
