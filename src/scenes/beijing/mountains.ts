import { contourAt, silhouette } from "../../drawing/contour.ts";
import type { Brush, Points } from "../../drawing/types.ts";
import {
	charcoal,
	dryStroke,
	indigoShadow,
	inkWashEllipse,
	slateInk,
	snowWhite,
	warmOchre,
} from "./ink-brush.ts";

// Northern Western Hills (西山) profiles: broad monumental Song-style silhouettes.
const westernHillsProfiles: Points[] = [
	// Broad far range sweeping across the horizon
	[
		[0, 0],
		[0.09, 0.25],
		[0.2, 0.54],
		[0.3, 0.45],
		[0.42, 0.84],
		[0.5, 0.72],
		[0.59, 0.98],
		[0.68, 0.66],
		[0.78, 0.74],
		[0.88, 0.36],
		[0.95, 0.16],
		[1, 0],
	],
	// Monumental main peak on left-center with sweeping ridge shoulders
	[
		[0, 0],
		[0.1, 0.28],
		[0.22, 0.58],
		[0.31, 0.54],
		[0.41, 0.94],
		[0.48, 0.98],
		[0.56, 0.68],
		[0.66, 0.74],
		[0.77, 0.42],
		[0.89, 0.2],
		[1, 0],
	],
	// Gentle eastern ridge cradling the Beijing city wall
	[
		[0, 0],
		[0.12, 0.26],
		[0.26, 0.64],
		[0.38, 0.52],
		[0.52, 0.78],
		[0.66, 0.56],
		[0.8, 0.34],
		[0.92, 0.14],
		[1, 0],
	],
	// Broad hanging-scroll (立轴) silhouette tailored for portrait viewports
	[
		[0, 0],
		[0.14, 0.36],
		[0.28, 0.68],
		[0.39, 0.6],
		[0.53, 0.95],
		[0.64, 0.76],
		[0.77, 0.54],
		[0.9, 0.26],
		[1, 0],
	],
];

/**
 * Song-Yuan winter sky wash (墨青染天): subtly tints the upper sky with cold ash-ink
 * so the reserved Xuan-paper snow ridges glow ("借纸为雪").
 */
export function paintWinterSky(
	{ ctx, between }: Brush,
	W: number,
	H: number,
	sunX: number,
	sunY: number,
) {
	const sky = ctx.createLinearGradient(0, 0, 0, H * 0.66);
	sky.addColorStop(0, "rgba(112,121,124,0.30)");
	sky.addColorStop(0.28, "rgba(130,137,136,0.20)");
	sky.addColorStop(0.56, "rgba(154,157,150,0.085)");
	sky.addColorStop(0.84, "rgba(176,174,162,0.02)");
	sky.addColorStop(1, "rgba(176,174,162,0)");
	ctx.fillStyle = sky;
	ctx.fillRect(0, 0, W, H * 0.68);

	// Soft ink-cloud bands drifting silently high in the cold sky
	for (let i = 0; i < 7; i++) {
		const cx = W * between(0.06, 0.92);
		const cy = H * between(0.05, 0.32);
		inkWashEllipse(
			ctx,
			cx,
			cy,
			W * between(0.16, 0.34),
			H * between(0.025, 0.06),
			indigoShadow,
			between(0.024, 0.052),
			between(-0.04, 0.04),
		);
	}

	// Warm clear halo around the pale winter sun clearing the cold sky wash
	const clear = ctx.createRadialGradient(
		sunX,
		sunY,
		0,
		sunX,
		sunY,
		Math.min(W, H) * 0.3,
	);
	clear.addColorStop(0, "rgba(247,241,228,0.56)");
	clear.addColorStop(0.48, "rgba(244,236,220,0.22)");
	clear.addColorStop(1, "rgba(244,236,220,0)");
	ctx.fillStyle = clear;
	ctx.fillRect(0, 0, W, H * 0.6);
}

export function paintWinterSun(
	{ ctx, noise }: Brush,
	x: number,
	y: number,
	radius: number,
) {
	const glow = ctx.createRadialGradient(
		x,
		y,
		radius * 0.32,
		x,
		y,
		radius * 3.8,
	);
	glow.addColorStop(0, "rgba(196,142,102,0.16)");
	glow.addColorStop(0.45, "rgba(196,154,118,0.055)");
	glow.addColorStop(1, "rgba(196,154,118,0)");
	ctx.fillStyle = glow;
	ctx.fillRect(x - radius * 3.8, y - radius * 3.8, radius * 7.6, radius * 7.6);

	const disc = ctx.createLinearGradient(x, y - radius, x, y + radius);
	disc.addColorStop(0, "rgba(176,94,68,0.44)");
	disc.addColorStop(0.55, "rgba(186,116,84,0.30)");
	disc.addColorStop(1, "rgba(194,136,100,0.09)");
	ctx.fillStyle = disc;
	ctx.beginPath();
	for (let i = 0; i < 96; i++) {
		const angle = (i / 96) * Math.PI * 2;
		const r =
			radius * (1 + noise(Math.cos(angle) * 18, Math.sin(angle) * 16) * 0.015);
		const px = x + Math.cos(angle) * r;
		const py = y + Math.sin(angle) * r;
		if (i === 0) ctx.moveTo(px, py);
		else ctx.lineTo(px, py);
	}
	ctx.closePath();
	ctx.fill();
}

export interface SnowMountainSpec {
	left: number;
	base: number;
	width: number;
	height: number;
	strength: number;
	variant: number;
	snowDepth: number;
	withConifers?: boolean;
}

/**
 * Song-style snow-capped mountain (雪山):
 * luminous reserved snow ridges against tinted winter sky, soft layered ink-wash shadows (积墨),
 * flowing hemp-fiber slope striations (披麻皴), and mist-dissolved foothills.
 */
export function paintSnowMountain(tools: Brush, spec: SnowMountainSpec) {
	const { ctx, random, between, noise } = tools;
	const {
		left,
		base,
		width,
		height,
		strength,
		variant,
		snowDepth,
		withConifers = false,
	} = spec;
	const profile = westernHillsProfiles[variant % westernHillsProfiles.length];

	const ridge = (t: number) =>
		base -
		height *
			Math.max(
				0,
				contourAt(profile, t) +
					Math.sin(t * Math.PI) *
						(noise(t * 25, variant * 7 + 1) * 0.036 +
							noise(t * 68, variant * 13 + 3) * 0.011),
			);

	const snowLine = (t: number) => {
		const top = ridge(t);
		const depth = base - top;
		// Snow clings deeper in gentle saddles and right-facing sunlit shoulders, thinner on steep shadow flanks
		const slope =
			(ridge(Math.min(1, t + 0.015)) - ridge(Math.max(0, t - 0.015))) / 0.03;
		const aspectBias = slope > 0 ? 1.15 : 0.78;
		const mantle =
			snowDepth *
			aspectBias *
			(0.68 + 0.48 * Math.max(0, noise(t * 14, variant * 5 + 9)));
		return top + depth * Math.min(0.46, mantle);
	};

	const mountainPath = silhouette(
		left,
		width,
		base + height * 0.14,
		ridge,
		180,
	);

	ctx.save();
	ctx.clip(mountainPath);

	// 1. Base snow-to-slate mountain wash (借纸为雪，山腹积墨，山脚隐雾)
	const bodyWash = ctx.createLinearGradient(0, base - height, 0, base);
	bodyWash.addColorStop(0, snowWhite(0.95));
	bodyWash.addColorStop(0.18, `rgba(232,231,222,${0.66 + strength * 0.15})`);
	bodyWash.addColorStop(0.38, slateInk(strength * 0.64));
	bodyWash.addColorStop(0.74, indigoShadow(strength * 0.36));
	bodyWash.addColorStop(1, "rgba(110,122,126,0)");
	ctx.fillStyle = bodyWash;
	ctx.fill(mountainPath);

	// 2. Soft layered ink-wash volume in ravines & shadowed left slopes (积墨渲染 - no boxy polygons)
	const massCount = Math.floor(18 + strength * 26);
	for (let i = 0; i < massCount; i++) {
		const t = between(0.07, 0.93);
		const top = snowLine(t);
		const depth = base - top;
		if (depth < height * 0.08) continue;
		const slope =
			(ridge(Math.min(1, t + 0.018)) - ridge(Math.max(0, t - 0.018))) / 0.036;
		const shadowWeight = slope < 0 ? 1.25 : 0.65;
		const mx = left + width * t;
		const my = top + depth * between(0.08, 0.62);
		inkWashEllipse(
			ctx,
			mx,
			my,
			width * between(0.035, 0.11),
			depth * between(0.16, 0.42),
			slope < 0 ? charcoal : slateInk,
			strength * shadowWeight * between(0.09, 0.22),
			slope < 0 ? -0.35 : 0.28,
		);
	}

	// 3. Flowing curved hemp-fiber & weathered rock striations following slope gravity (披麻皴)
	const strokeCount = Math.floor(55 + strength * 130);
	for (let i = 0; i < strokeCount; i++) {
		const t = between(0.06, 0.94);
		const top = snowLine(t);
		const depth = base - top;
		if (depth < height * 0.07) continue;
		const slope =
			(ridge(Math.min(1, t + 0.015)) - ridge(Math.max(0, t - 0.015))) / 0.03;
		const q0 = random() * 0.42;
		const segLen = between(0.16, 0.48);
		// Strokes sweep naturally downhill away from peak crests
		const driftX = (slope < 0 ? -1 : 1) * width * between(0.012, 0.045);
		const pts: [number, number][] = [];
		for (let j = 0; j <= 7; j++) {
			const u = j / 7;
			const q = q0 + u * segLen;
			pts.push([
				left +
					width * t +
					driftX * u * u +
					noise(q * 9, t * 27) * width * 0.007,
				top + depth * q,
			]);
		}
		dryStroke(
			tools,
			pts,
			between(0.9, 2.5),
			strength * (slope < 0 ? 1.2 : 0.72) * between(0.08, 0.24),
			charcoal,
			3,
		);
	}

	// 4. Organic luminous snow mantle along the upper crest (feathered naturally into rock below)
	ctx.beginPath();
	ctx.moveTo(left, ridge(0));
	for (let i = 0; i <= 140; i++) {
		const t = i / 140;
		ctx.lineTo(left + width * t, ridge(t));
	}
	for (let i = 140; i >= 0; i--) {
		const t = i / 140;
		ctx.lineTo(left + width * t, snowLine(t));
	}
	ctx.closePath();
	const snowGrad = ctx.createLinearGradient(
		0,
		base - height,
		0,
		base - height * 0.32,
	);
	snowGrad.addColorStop(0, snowWhite(0.96));
	snowGrad.addColorStop(0.58, snowWhite(0.8));
	snowGrad.addColorStop(1, snowWhite(0.18));
	ctx.fillStyle = snowGrad;
	ctx.fill();

	// Subtle pale ochre warmth on right-facing sunlit snow crests (雪后初晴淡日)
	const sunKiss = ctx.createLinearGradient(
		left + width * 0.38,
		base - height,
		left + width * 0.94,
		base - height * 0.2,
	);
	sunKiss.addColorStop(0, warmOchre(0));
	sunKiss.addColorStop(0.62, warmOchre(0.045));
	sunKiss.addColorStop(1, warmOchre(0.085));
	ctx.fillStyle = sunKiss;
	ctx.fill();

	// 5. Soft mist fade dissolving the mountain foot into winter fog
	const footMist = ctx.createLinearGradient(
		0,
		base - height * 0.34,
		0,
		base + height * 0.08,
	);
	footMist.addColorStop(0, "rgba(241,237,226,0)");
	footMist.addColorStop(0.68, "rgba(241,237,226,0.48)");
	footMist.addColorStop(1, "rgba(241,237,226,0.95)");
	ctx.fillStyle = footMist;
	ctx.fillRect(left, base - height * 0.34, width, height * 0.44);

	ctx.restore();

	// 7. Delicate broken charcoal-slate contour along the snow crest (枯笔淡勾雪脊)
	for (let i = 5; i < 135; i += 3) {
		const t0 = i / 140;
		const t1 = (i + 2.4) / 140;
		const y0 = ridge(t0);
		const y1 = ridge(t1);
		if (base - y0 < height * 0.07) continue;
		const slope = y1 - y0;
		const edgeAlpha = strength * (slope > 0 ? 0.18 : 0.3) * between(0.5, 1.15);
		dryStroke(
			tools,
			[
				[left + width * t0, y0],
				[
					left + width * ((t0 + t1) * 0.5),
					(y0 + y1) * 0.5 + between(-0.4, 0.4),
				],
				[left + width * t1, y1],
			],
			between(0.6, 1.4),
			edgeAlpha,
			slateInk,
			2,
		);
	}

	// 8. Distant mountain winter conifers (点苔寒林) tucked naturally into lower ravines
	if (withConifers) {
		for (let c = 0; c < 10; c++) {
			const ct = between(0.15, 0.85);
			const top = snowLine(ct);
			const cy = top + (base - top) * between(0.24, 0.62);
			const count = Math.floor(between(4, 9));
			for (let k = 0; k < count; k++) {
				const tx = left + width * ct + width * between(-0.025, 0.025);
				const ty = cy + height * between(-0.018, 0.025);
				const th = height * between(0.018, 0.044);
				const a = strength * between(0.2, 0.44);
				ctx.strokeStyle = charcoal(a);
				ctx.lineWidth = Math.max(0.5, th * 0.07);
				ctx.beginPath();
				ctx.moveTo(tx, ty);
				ctx.lineTo(tx, ty - th);
				ctx.stroke();
				for (let tier = 0; tier < 3; tier++) {
					const w = th * (0.22 - tier * 0.045);
					const py = ty - th * (0.36 + tier * 0.24);
					ctx.fillStyle = charcoal(a * 0.82);
					ctx.beginPath();
					ctx.ellipse(tx, py, w, Math.max(0.5, th * 0.055), 0, 0, Math.PI * 2);
					ctx.fill();
				}
			}
		}
	}
}
