// Generative watercolor primitives (Tyler Hobbs recursive midpoint polygon deformation).
type Pt = readonly [number, number];

export function seededRng(seed: number) {
	let s = seed | 0;
	return () => {
		s = (s + 0x6d2b79f5) | 0;
		let t = Math.imul(s ^ (s >>> 15), 1 | s);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function gauss(rng: () => number) {
	return ((rng() + rng() + rng()) / 3 - 0.5) * 2.4;
}

function deformPoly(
	pts: readonly Pt[],
	rng: () => number,
	variance: number,
	rounds: number,
): Pt[] {
	let cur: Pt[] = [...pts];
	let scale = variance;
	for (let r = 0; r < rounds; r++) {
		const next: Pt[] = [];
		const n = cur.length;
		for (let i = 0; i < n; i++) {
			const a = cur[i];
			const b = cur[(i + 1) % n];
			const dx = b[0] - a[0];
			const dy = b[1] - a[1];
			const len = Math.hypot(dx, dy) || 1;
			const nx = -dy / len;
			const ny = dx / len;
			const offset = gauss(rng) * len * scale;
			next.push(a);
			next.push([
				(a[0] + b[0]) * 0.5 + nx * offset,
				(a[1] + b[1]) * 0.5 + ny * offset,
			]);
		}
		cur = next;
		scale *= 0.62;
	}
	return cur;
}

/**
 * Multi-layer organic watercolor wash: builds a gently deformed base ellipse and stacks
 * translucent independently perturbed glazes for hand-brushed pigment pooling.
 */
export function watercolorWash(
	ctx: CanvasRenderingContext2D,
	cx: number,
	cy: number,
	rx: number,
	ry: number,
	rgb: string,
	alpha: number,
	seed: number,
	angle = 0,
	layers = 10,
	variance = 0.24,
) {
	const rng = seededRng(seed);
	const sides = 12;
	const oval: Pt[] = [];
	for (let i = 0; i < sides; i++) {
		const th = (i / sides) * Math.PI * 2;
		oval.push([Math.cos(th), Math.sin(th)]);
	}
	const base = deformPoly(oval, rng, variance * 0.72, 2);

	ctx.save();
	ctx.translate(cx, cy);
	if (angle) ctx.rotate(angle);
	ctx.scale(rx, ry);
	const perLayer = (alpha / layers) * 1.18;
	for (let l = 0; l < layers; l++) {
		const spread = 0.76 + (l / Math.max(1, layers - 1)) * 0.36;
		const poly = deformPoly(base, rng, variance * 0.85, 1);
		ctx.beginPath();
		for (let i = 0; i < poly.length; i++) {
			const px = poly[i][0] * spread;
			const py = poly[i][1] * spread;
			if (i === 0) ctx.moveTo(px, py);
			else ctx.lineTo(px, py);
		}
		ctx.closePath();
		ctx.fillStyle = `rgba(${rgb},${perLayer.toFixed(4)})`;
		ctx.fill();
	}
	ctx.restore();
}
