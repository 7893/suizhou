// Stateful 2.5D "雪后初晴" fine powder snow physics with exact scene surface landing,
// settling/melting on left foreground snow rocks & open ground, and cypress bough shedding.
import {
	computeNormalizedFrames,
	type NormalizedFrames,
} from "../composition.ts";

export const MAX_SNOW_PARTICLES = 172;
const MID_COUNT = 56;
const NEAR_COUNT = 74;
const SHED_COUNT = 42; // Pool reserved for delicate cypress-bough snow shedding cascades

// Measured normalized (u, v) snow-cap ledges in foreground drawing space (1280x720).
const UPPER_ROCK_LEDGE: readonly (readonly [number, number])[] = [
	[0.0, 0.725],
	[0.08, 0.735],
	[0.16, 0.715],
	[0.24, 0.732],
	[0.29, 0.792],
	[0.36, 0.812],
	[0.44, 0.832],
	[0.52, 0.855],
	[0.58, 0.905],
];

const LOWER_ROCK_LEDGE: readonly (readonly [number, number])[] = [
	[0.0, 0.825],
	[0.1, 0.802],
	[0.2, 0.812],
	[0.3, 0.882],
	[0.42, 0.915],
	[0.53, 0.955],
];

// Thick snow caps on ancient cypress boughs where gusts occasionally shake loose fine snow dust.
const CYPRESS_BOUGH_ANCHORS: readonly (readonly [number, number])[] = [
	[0.075, 0.145],
	[0.185, 0.135],
	[0.275, 0.215],
	[0.355, 0.245],
	[0.185, 0.405],
	[0.305, 0.385],
	[0.385, 0.515],
	[0.145, 0.525],
	[0.245, 0.555],
];

export interface SnowParticle {
	// Normalized screen coordinates (x: 0..1 left-to-right, y: 0..1 top-to-bottom).
	x: number;
	y: number;
	vx: number;
	vy: number;
	z: number; // 0.18..0.52 = mid (behind cypress), 0.58..1.0 = near (in front of cypress)
	radiusPx: number; // Fine CSS-pixel radius (1.0..2.7px — zero large blobs)
	baseAlpha: number;
	phase: number;
	wobbleFreq: number;
	tilt: number;
	layer: 0 | 1 | 2; // 0 = mid, 1 = near ambient, 2 = cypress-bough shed
	state: 0 | 1 | 2; // 0 = inactive, 1 = falling, 2 = settled & melting on snow surface
	targetY: number;
	settleAge: number;
	settleDur: number;
	tierPick: number;
}

function samplePolyline(
	pts: readonly (readonly [number, number])[],
	u: number,
): number {
	if (u <= pts[0][0]) return pts[0][1];
	for (let i = 1; i < pts.length; i++) {
		if (u <= pts[i][0]) {
			const [x0, y0] = pts[i - 1];
			const [x1, y1] = pts[i];
			const t = (u - x0) / Math.max(1e-5, x1 - x0);
			return y0 + (y1 - y0) * t;
		}
	}
	return pts[pts.length - 1][1];
}

function makeRng(seed: number) {
	let s = seed | 0;
	return () => {
		s = (s + 0x6d2b79f5) | 0;
		let t = Math.imul(s ^ (s >>> 15), 1 | s);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function sampleWind(time: number) {
	const a1 = time * 0.91 - 0.85;
	const a2 = time * 0.37 + 1.2;
	const w1 = 0.5 + 0.5 * Math.sin(a1);
	const w2 = 0.5 + 0.5 * Math.sin(a2);
	const gust = 0.78 * w1 * w1 + 0.22 * w2 * w2;
	return {
		gust,
		breezeX: 0.008 + gust * 0.026 + Math.sin(time * 0.43) * 0.004,
	};
}

/**
 * Compute the physical landing Y coordinate (normalized screen 0..1) for a flake at screen x,
 * matching left foreground snow rocks, Temple/red wall eaves, or perspective open snowfield.
 */
function landingYForFlake(
	p: SnowParticle,
	x: number,
	frames: NormalizedFrames,
): number {
	const uFg = (x - frames.fx) / Math.max(0.01, frames.fw);
	const uCity = (x - frames.cx) / Math.max(0.01, frames.cw);

	if (p.layer === 0) {
		// Mid-depth snow behind cypress: lands on Temple triple eaves, red wall ridge, or far snowfield.
		if (uCity > 0.74 && uCity < 0.86 && p.tierPick < 0.45) {
			const eave = 0.545 + (p.tierPick / 0.45) * 0.085;
			return Math.min(0.98, frames.cy + frames.ch * eave);
		}
		if (uCity >= 0.86 && uCity <= 1.0 && p.tierPick < 0.38) {
			const ridge = 0.648 - (uCity - 0.86) * 0.06;
			return Math.min(0.98, frames.cy + frames.ch * ridge);
		}
		// Distant snowfield perspective ground depth
		const depthT = (p.z - 0.18) / 0.36;
		return Math.min(
			0.96,
			frames.horizonY + 0.015 + depthT * (frames.portrait ? 0.24 : 0.17),
		);
	}

	// Near & bough-shed snow: lands directly on left foreground snow rocks, ledges, and near ground.
	if (uFg >= -0.02 && uFg <= 0.57) {
		const upperV = samplePolyline(UPPER_ROCK_LEDGE, Math.max(0, uFg));
		const lowerV = samplePolyline(LOWER_ROCK_LEDGE, Math.max(0, uFg));
		if (p.layer === 2 || p.tierPick < 0.44) {
			// Land cleanly across the snow terrace right beneath the cypress trunk & twigs
			const jitterV = (p.tierPick - 0.16) * 0.05;
			return Math.min(0.985, frames.fy + frames.fh * (upperV + jitterV));
		}
		if (p.tierPick < 0.78) {
			// Rest along lower rock crevices & snow-cap edges where bright snow visibly settles
			const jitterV = (p.tierPick - 0.56) * 0.065;
			return Math.min(0.985, frames.fy + frames.fh * (lowerV + jitterV));
		}
		return Math.min(
			0.992,
			frames.fy + frames.fh * (0.915 + (p.tierPick - 0.78) * 0.28),
		);
	}

	// Open right/mid snowfield ground mapped smoothly by flake depth z
	const depthT = Math.max(0, Math.min(1, (p.z - 0.54) / 0.46));
	const minGround = frames.horizonY + (frames.portrait ? 0.08 : 0.055);
	return Math.min(
		0.985,
		minGround + depthT * (0.975 - minGround) + (p.tierPick - 0.5) * 0.04,
	);
}

export function createSnowSimulation(seed = 3014) {
	const rng = makeRng(seed);
	const particles: SnowParticle[] = [];
	let frames = computeNormalizedFrames(1440, 900);
	let simTime = 0;
	let lastInputTime = -1;
	let nextShedTime = 1.6;
	let shedCursor = MID_COUNT + NEAR_COUNT;

	function spawnAmbient(p: SnowParticle, randomY: boolean) {
		const isNear = p.layer === 1;
		p.z = isNear ? 0.58 + rng() * 0.42 : 0.18 + rng() * 0.34;
		// Bias near snow gently toward left foreground cypress & rock ledges where landing reads clearly
		if (isNear && rng() < 0.56) {
			p.x = -0.04 + rng() * 0.64;
		} else {
			p.x = -0.06 + rng() * 1.1;
		}
		p.tierPick = rng();
		p.targetY = landingYForFlake(p, p.x, frames);
		p.y = randomY ? -0.04 + rng() * (p.targetY + 0.02) : -0.02 - rng() * 0.14;
		p.vx = 0.004 + rng() * 0.008;
		p.vy = isNear
			? 0.036 + p.z * 0.032 + rng() * 0.012
			: 0.018 + p.z * 0.018 + rng() * 0.008;
		// Strictly fine "琼屑" powder radii (1.1..3.15 CSS px) — zero large white blobs!
		p.radiusPx = isNear ? 1.65 + rng() * 1.5 : 1.1 + rng() * 0.95;
		p.baseAlpha = isNear ? 0.56 + rng() * 0.32 : 0.34 + rng() * 0.22;
		p.phase = rng() * Math.PI * 2;
		p.wobbleFreq = 1.1 + rng() * 1.6;
		p.tilt = (rng() - 0.5) * 0.7;
		p.state = 1;
		p.settleAge = 0;
		p.settleDur = 1.85 + rng() * 1.05;
	}

	function triggerBoughShed() {
		const anchor =
			CYPRESS_BOUGH_ANCHORS[Math.floor(rng() * CYPRESS_BOUGH_ANCHORS.length)];
		const sx = frames.fx + frames.fw * anchor[0];
		const sy = frames.fy + frames.fh * anchor[1];
		if (sx < -0.04 || sx > 0.95 || sy < 0.02 || sy > 0.82) return;
		const burst = 6 + Math.floor(rng() * 5);
		for (let i = 0; i < burst; i++) {
			const idx =
				MID_COUNT +
				NEAR_COUNT +
				((shedCursor - (MID_COUNT + NEAR_COUNT)) % SHED_COUNT);
			shedCursor++;
			const p = particles[idx];
			p.layer = 2;
			p.z = 0.72 + rng() * 0.28;
			p.x = sx + (rng() - 0.5) * 0.026;
			p.y = sy + (rng() - 0.3) * 0.016;
			p.vx = 0.006 + (rng() - 0.35) * 0.018;
			p.vy = 0.05 + rng() * 0.032;
			p.radiusPx = 1.25 + rng() * 1.15;
			p.baseAlpha = 0.62 + rng() * 0.3;
			p.phase = rng() * Math.PI * 2;
			p.wobbleFreq = 1.6 + rng() * 1.8;
			p.tilt = (rng() - 0.5) * 0.9;
			p.tierPick = rng() * 0.75;
			p.targetY = Math.max(p.y + 0.06, landingYForFlake(p, p.x, frames));
			p.state = 1;
			p.settleAge = 0;
			p.settleDur = 1.95 + rng() * 1.05;
		}
	}

	for (let i = 0; i < MAX_SNOW_PARTICLES; i++) {
		const layer: 0 | 1 | 2 =
			i < MID_COUNT ? 0 : i < MID_COUNT + NEAR_COUNT ? 1 : 2;
		const p: SnowParticle = {
			x: 0,
			y: 0,
			vx: 0,
			vy: 0,
			z: 0.5,
			radiusPx: 1.5,
			baseAlpha: 0.3,
			phase: 0,
			wobbleFreq: 1.5,
			tilt: 0,
			layer,
			state: 0,
			targetY: 0.9,
			settleAge: 0,
			settleDur: 1.5,
			tierPick: 0.5,
		};
		particles.push(p);
		if (layer !== 2) spawnAmbient(p, true);
	}

	function step(dt: number) {
		simTime += dt;
		const { gust, breezeX } = sampleWind(simTime);

		if (simTime >= nextShedTime) {
			triggerBoughShed();
			// Shed slightly more often when gusts swell, quiet otherwise ("雪后初晴")
			nextShedTime =
				simTime + (gust > 0.45 ? 1.7 + rng() * 1.6 : 2.9 + rng() * 2.4);
		}

		for (let i = 0; i < particles.length; i++) {
			const p = particles[i];
			if (p.state === 0) continue;

			if (p.state === 2) {
				// Settled right on the snow rock or snowfield surface: gently melt into snow.
				p.settleAge += dt;
				if (p.settleAge >= p.settleDur) {
					if (p.layer === 2) p.state = 0;
					else spawnAmbient(p, false);
				}
				continue;
			}

			// Independent local curl-like eddy + gentle breeze (no rigid scrolling curtain!)
			const depthScale = 0.45 + p.z * 0.75;
			const eddyX =
				Math.sin(p.y * 9.5 + simTime * p.wobbleFreq + p.phase) * 0.011 +
				Math.cos(p.x * 7.2 - simTime * 0.7 + p.phase * 1.3) * 0.006;
			const eddyY =
				Math.sin(p.x * 8.4 + simTime * (p.wobbleFreq * 0.72) + p.phase) *
				0.0055;

			// Cushion downward speed softly right above the landing snow ledge / ground
			const distToSurface = p.targetY - p.y;
			const cushion =
				distToSurface < 0.045
					? 0.36 + 0.64 * Math.max(0, distToSurface / 0.045)
					: 1;

			const dx = (p.vx + breezeX * depthScale + eddyX) * dt * cushion;
			const dy = Math.max(0.006, p.vy + eddyY) * dt * cushion;
			p.x += dx;
			p.y += dy;
			p.tilt = Math.sin(simTime * p.wobbleFreq + p.phase) * 0.55 + gust * 0.3;

			// Gently update target surface Y as flake drifts horizontally onto rock ledges
			if (p.layer !== 0 && distToSurface > 0.02) {
				const nextTarget = landingYForFlake(p, p.x, frames);
				p.targetY += (nextTarget - p.targetY) * Math.min(1, dt * 3.5);
			}

			if (p.y >= p.targetY) {
				p.y = p.targetY;
				p.state = 2;
				p.settleAge = 0;
				continue;
			}
			if (p.x > 1.08 || p.x < -0.12 || p.y > 1.04) {
				if (p.layer === 2) p.state = 0;
				else spawnAmbient(p, false);
			}
		}
	}

	function warmUp(width: number, height: number) {
		frames = computeNormalizedFrames(width, height);
		// Re-seed ambient positions cleanly for new viewport and step a few seconds so
		// some flakes are already gently landing & melting on the left snow rocks.
		for (let i = 0; i < particles.length; i++) {
			const p = particles[i];
			if (p.layer === 2) p.state = 0;
			else spawnAmbient(p, true);
		}
		nextShedTime = simTime + 0.4;
		for (let s = 0; s < 48; s++) step(0.06);
	}

	warmUp(1440, 900);

	return {
		particles,
		resize(width: number, height: number) {
			warmUp(width, height);
		},
		advanceTo(time: number) {
			if (lastInputTime < 0) {
				lastInputTime = time;
				return;
			}
			let dt = time - lastInputTime;
			lastInputTime = time;
			if (dt <= 0) return;
			// Clamp huge jumps (e.g. tab resume) so flakes never teleport
			if (dt > 0.12) dt = 0.016;
			step(dt);
		},
	};
}
