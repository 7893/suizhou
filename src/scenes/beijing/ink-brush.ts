import type { Brush, Points } from "../../drawing/types.ts";

// Winter Beijing ink-wash palette (charcoal ink, cold indigo shadow, muted palace vermilion, warm Xuan snow).
export const charcoal = (alpha: number) => `rgba(34,40,41,${alpha})`;
export const slateInk = (alpha: number) => `rgba(52,63,68,${alpha})`;
export const indigoShadow = (alpha: number) => `rgba(74,90,99,${alpha})`;
export const palaceRed = (alpha: number) => `rgba(128,60,48,${alpha})`;
export const warmOchre = (alpha: number) => `rgba(148,108,78,${alpha})`;
export const snowWhite = (alpha: number) => `rgba(249,246,238,${alpha})`;

/**
 * Catmull-Rom spline subdivision turning coarse control knots into fluid calligraphic curves.
 */
export function smoothPoints(
	knots: Points,
	subdivisions = 6,
): [number, number][] {
	if (knots.length < 3) return knots.map(([x, y]) => [x, y]);
	const out: [number, number][] = [];
	const n = knots.length;
	for (let i = 0; i < n - 1; i++) {
		const p0 = knots[Math.max(0, i - 1)];
		const p1 = knots[i];
		const p2 = knots[i + 1];
		const p3 = knots[Math.min(n - 1, i + 2)];
		const steps = i === n - 2 ? subdivisions + 1 : subdivisions;
		for (let s = 0; s < steps; s++) {
			const t = s / subdivisions;
			const t2 = t * t;
			const t3 = t2 * t;
			const x =
				0.5 *
				(2 * p1[0] +
					(-p0[0] + p2[0]) * t +
					(2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
					(-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
			const y =
				0.5 *
				(2 * p1[1] +
					(-p0[1] + p2[1]) * t +
					(2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
					(-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
			out.push([x, y]);
		}
	}
	return out;
}

/**
 * Calligraphic variable-width ink stroke built as a tapered ribbon polygon,
 * giving authentic brush entry/press/lift (顿笔/提笔) instead of uniform vector strokes.
 */
export function taperStroke(
	{ ctx, between }: Brush,
	points: Points,
	startWidth: number,
	endWidth: number,
	color: string,
	jitter = 0.12,
) {
	if (points.length < 2) return;
	const left: [number, number][] = [];
	const right: [number, number][] = [];
	const last = points.length - 1;
	for (let i = 0; i <= last; i++) {
		const t = i / last;
		const prev = points[Math.max(0, i - 1)];
		const curr = points[i];
		const next = points[Math.min(last, i + 1)];
		const dx = next[0] - prev[0];
		const dy = next[1] - prev[1];
		const len = Math.hypot(dx, dy) || 1;
		const nx = -dy / len;
		const ny = dx / len;
		const baseW = startWidth + (endWidth - startWidth) * t;
		const swell = 1 + Math.sin(t * Math.PI) * 0.12;
		const half = Math.max(
			0.22,
			baseW * 0.5 * swell * between(1 - jitter, 1 + jitter),
		);
		left.push([curr[0] + nx * half, curr[1] + ny * half]);
		right.push([curr[0] - nx * half, curr[1] - ny * half]);
	}
	ctx.beginPath();
	ctx.moveTo(left[0][0], left[0][1]);
	for (let i = 1; i < left.length; i++) ctx.lineTo(left[i][0], left[i][1]);
	for (let i = right.length - 1; i >= 0; i--)
		ctx.lineTo(right[i][0], right[i][1]);
	ctx.closePath();
	ctx.fillStyle = color;
	ctx.fill();
}

/**
 * Dry-brush rubbing strokes (飞白 / 擦笔) for weathered rock, bark, and mountain ridges.
 */
export function dryStroke(
	{ ctx, between }: Brush,
	points: Points,
	width: number,
	alpha: number,
	colorFn: (a: number) => string = charcoal,
	bristles = 4,
) {
	if (points.length < 2) return;
	ctx.save();
	ctx.lineCap = "round";
	ctx.lineJoin = "round";
	for (let b = 0; b < bristles; b++) {
		const offset = (b / Math.max(1, bristles - 1) - 0.5) * width;
		ctx.strokeStyle = colorFn(alpha * between(0.42, 1));
		ctx.lineWidth = Math.max(0.4, (width / bristles) * between(0.65, 1.35));
		ctx.beginPath();
		let penDown = false;
		for (let i = 0; i < points.length; i++) {
			const [px, py] = points[i];
			const jx = px + offset * 0.58 + between(-0.4, 0.4);
			const jy = py + offset * 0.78 + between(-0.4, 0.4);
			if (i > 0 && i < points.length - 1 && between(0, 1) < 0.18) {
				penDown = false;
				continue;
			}
			if (!penDown) {
				ctx.moveTo(jx, jy);
				penDown = true;
			} else {
				ctx.lineTo(jx, jy);
			}
		}
		ctx.stroke();
	}
	ctx.restore();
}

/**
 * Soft layered ink-wash blot (水墨晕染) for atmospheric shading and ground hollows.
 */
export function inkWashEllipse(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	rx: number,
	ry: number,
	colorFn: (a: number) => string,
	alpha: number,
	rotation = 0,
) {
	ctx.save();
	ctx.translate(x, y);
	ctx.rotate(rotation);
	ctx.scale(rx, ry);
	const g = ctx.createRadialGradient(0, 0, 0.06, 0, 0, 1);
	g.addColorStop(0, colorFn(alpha));
	g.addColorStop(0.55, colorFn(alpha * 0.42));
	g.addColorStop(1, colorFn(0));
	ctx.fillStyle = g;
	ctx.fillRect(-1, -1, 2, 2);
	ctx.restore();
}

/**
 * Feathered organic snow cushion resting along an upper contour, painted as a soft
 * vertical gradient so the lower edge dissolves naturally without a hard cut-out rim.
 */
export function paintSnowPillow(
	{ ctx, between }: Brush,
	points: Points,
	thickness: number,
	alpha = 0.88,
	shadowAlpha = 0.14,
) {
	if (points.length < 2) return;
	const curve =
		points.length >= 3
			? smoothPoints(points, 4)
			: points.map(([x, y]) => [x, y] as [number, number]);
	const last = curve.length - 1;

	// Soft cool-indigo underside shadow
	if (shadowAlpha > 0) {
		ctx.save();
		ctx.strokeStyle = indigoShadow(shadowAlpha);
		ctx.lineWidth = Math.max(1.2, thickness * 0.65);
		ctx.lineCap = "round";
		ctx.lineJoin = "round";
		ctx.beginPath();
		curve.forEach(([x, y], i) => {
			const sy = y + thickness * 0.42;
			if (i === 0) ctx.moveTo(x, sy);
			else ctx.lineTo(x, sy);
		});
		ctx.stroke();
		ctx.restore();
	}

	const top: [number, number][] = [];
	const bottom: [number, number][] = [];
	let minY = Infinity;
	let maxY = -Infinity;
	for (let i = 0; i <= last; i++) {
		const t = i / last;
		const [x, y] = curve[i];
		const envelope = Math.sin(t * Math.PI) ** 0.55;
		const h = thickness * (0.24 + 0.76 * envelope) * between(0.84, 1.18);
		const ty = y - h * 0.76;
		const by = y + h * 0.46;
		if (ty < minY) minY = ty;
		if (by > maxY) maxY = by;
		top.push([x, ty]);
		bottom.push([x, by]);
	}

	ctx.beginPath();
	ctx.moveTo(top[0][0], top[0][1]);
	for (let i = 1; i < top.length; i++) ctx.lineTo(top[i][0], top[i][1]);
	for (let i = last; i >= 0; i--) ctx.lineTo(bottom[i][0], bottom[i][1]);
	ctx.closePath();

	const grad = ctx.createLinearGradient(0, minY, 0, maxY);
	grad.addColorStop(0, snowWhite(alpha));
	grad.addColorStop(0.68, snowWhite(alpha * 0.82));
	grad.addColorStop(1, snowWhite(0));
	ctx.fillStyle = grad;
	ctx.fill();
}

/**
 * Recursive Song-style crab-claw bare winter tree (蟹爪枝寒林) with soft ink-wash crown haze.
 */
export function paintWinterTree(
	tools: Brush,
	x: number,
	foot: number,
	height: number,
	strength: number,
	depth = 3,
	leanBias = 0,
) {
	const { ctx, between } = tools;

	// Subtle ink-wash twig mist behind the upper canopy (烟林感)
	inkWashEllipse(
		ctx,
		x + leanBias * height * 0.4,
		foot - height * 0.68,
		height * 0.38,
		height * 0.24,
		slateInk,
		strength * 0.14,
	);

	function branch(
		bx: number,
		by: number,
		length: number,
		angle: number,
		width: number,
		level: number,
		alpha: number,
	) {
		const steps = level >= 2 ? 4 : 3;
		const pts: [number, number][] = [[bx, by]];
		let cx = bx;
		let cy = by;
		let a = angle;
		const seg = length / steps;
		for (let i = 0; i < steps; i++) {
			a += between(-0.26, 0.26);
			cx += Math.cos(a) * seg;
			cy += Math.sin(a) * seg;
			pts.push([cx, cy]);
		}
		taperStroke(
			tools,
			smoothPoints(pts, 3),
			width,
			Math.max(0.28, width * 0.42),
			charcoal(alpha),
			0.12,
		);
		if (level <= 0 || length < 3.2) return;

		const forks = level === depth ? 3 : 2;
		for (let f = 0; f < forks; f++) {
			const attach =
				f === 0
					? pts[pts.length - 1]
					: pts[Math.max(1, pts.length - 1 - (f % 2))];
			const side = f === 0 ? between(-0.32, 0.32) : f % 2 ? 1 : -1;
			const spread =
				f === 0 ? side : side * between(0.32, 0.72) + between(-0.1, 0.1);
			const nextAngle = a + spread - (level === 1 ? 0.16 : 0);
			branch(
				attach[0],
				attach[1],
				length * between(0.55, 0.78),
				nextAngle,
				width * between(0.46, 0.62),
				level - 1,
				alpha * between(0.74, 0.92),
			);
		}
	}

	const startAngle = -Math.PI * 0.5 + leanBias + between(-0.12, 0.12);
	branch(
		x,
		foot,
		height * between(0.36, 0.46),
		startAngle,
		Math.max(1.0, height * 0.042),
		depth,
		strength,
	);
}
