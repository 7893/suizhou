// Poetic "双喜" (Traditional Chinese Ink Black-and-White Double Magpies, Pica pica) winter director.
// Unified zero-jump world-space trajectories driving strictly in-place GPU VGG-16 distilled clips:
//   Dark cypress foliage emerge -> calm perch on real visible snow-capped bough -> smooth ballistic drop
//   with compact braking flare -> calm, bold Beijing magpie foraging (14-20s, same-dir hops & calm pecks)
//   -> brisk 6.45 Hz compact wingbeats alternating with tucked-wing bounding bullet-glide straight into
//   the distant bare winter forest branches (~1.85s), leaving serene snow and fading claw prints.
import {
	computeNormalizedFrames,
	type NormalizedFrames,
} from "../composition.ts";
import {
	type ClipName,
	getMagpieClips,
	MAGPIE_SLOTS,
	STRIDE,
	sampleClipPose,
} from "./clips.ts";

export type VisitPhase =
	| "away"
	| "emerge"
	| "perched"
	| "dropping"
	| "on_slope"
	| "departing";

export interface MagpieAgent {
	id: number;
	phase: VisitPhase;
	phaseAge: number;
	phaseDur: number;
	// Unified world anchor in foreground drawing-space (u, v) — zero clip-embedded world jumps!
	u: number;
	v: number;
	uMin: number;
	uMax: number;
	baseV: number;
	// Pixel-measured real painting landmarks
	foliageU: number;
	foliageV: number;
	perchU: number;
	perchV: number;
	exitU: number;
	exitV: number;
	// Active continuous path endpoints (for emerge, drop, hop_step, departing)
	startU: number;
	startV: number;
	endU: number;
	endV: number;
	// Scale & atmospheric haze
	unitNorm: number;
	scaleMul: number;
	baseMist: number;
	mistVeil: number;
	visAlpha: number;
	// Horizontal facing (+1 = canonical facing right, -1 = mirrored facing left)
	dir: 1 | -1;
	// Active clip & smooth cross-blend across all 56 coherent stroke slots
	clip: ClipName;
	clipTime: number;
	clipSpeed: number;
	blendTime: number;
	blendDur: number;
	prevPose: Float32Array;
	currPose: Float32Array;
	outPose: Float32Array;
	slopeStayLeft: number;
	// Bounding-flight cycle timer during departing (alternates brisk 6.45 Hz flaps <-> bullet glide!)
	flightMode: "flap" | "glide";
	flightSwitchLeft: number;
	cueMask: number;
	screenX: number;
	screenY: number;
}

export interface SnowPrint {
	u: number;
	v: number;
	dir: 1 | -1;
	age: number;
	maxAge: number;
	unitNorm: number;
}

export interface SnowPuff {
	x: number;
	y: number;
	vx: number;
	vy: number;
	age: number;
	maxAge: number;
	radiusPx: number;
}

const MAX_PRINTS = 14;
const MAX_PUFFS = 32;

function makeRng(seed: number) {
	let s = seed | 0;
	return () => {
		s = (s + 0x6d2b79f5) | 0;
		let t = Math.imul(s ^ (s >>> 15), 1 | s);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function slopeVForU(u: number, offset: number) {
	return 0.858 + (u - 0.475) * -0.18 + offset;
}

function smooth01(t: number) {
	const c = Math.max(0, Math.min(1, t));
	return c * c * (3 - 2 * c);
}

export function createMagpieSimulation(seed = 9182) {
	const rng = makeRng(seed);
	const clips = getMagpieClips();
	let frames: NormalizedFrames = computeNormalizedFrames(1440, 900);
	let lastInputTime = -1;

	const prints: SnowPrint[] = [];
	const puffs: SnowPuff[] = [];

	function makeAgent(spec: {
		id: number;
		foliageU: number;
		foliageV: number;
		perchU: number;
		perchV: number;
		uMin: number;
		uMax: number;
		baseV: number;
		exitU: number;
		exitV: number;
		unitNorm: number;
		baseMist: number;
		initialAway: number;
	}): MagpieAgent {
		const n = MAGPIE_SLOTS * STRIDE;
		return {
			id: spec.id,
			phase: "away",
			phaseAge: 0,
			phaseDur: spec.initialAway,
			u: spec.foliageU,
			v: spec.foliageV,
			uMin: spec.uMin,
			uMax: spec.uMax,
			baseV: spec.baseV,
			foliageU: spec.foliageU,
			foliageV: spec.foliageV,
			perchU: spec.perchU,
			perchV: spec.perchV,
			exitU: spec.exitU,
			exitV: spec.exitV,
			startU: spec.foliageU,
			startV: spec.foliageV,
			endU: spec.perchU,
			endV: spec.perchV,
			unitNorm: spec.unitNorm,
			scaleMul: 0.9,
			baseMist: spec.baseMist,
			mistVeil: spec.baseMist,
			visAlpha: 0,
			dir: 1,
			clip: "perch_idle",
			clipTime: 0,
			clipSpeed: 1,
			blendTime: 1,
			blendDur: 0.1,
			prevPose: new Float32Array(n),
			currPose: new Float32Array(n),
			outPose: new Float32Array(n),
			slopeStayLeft: 14,
			flightMode: "flap",
			flightSwitchLeft: 0.5,
			cueMask: 0,
			screenX: spec.perchU,
			screenY: spec.perchV,
		};
	}

	// Pixel-measured real ancient cypress boughs & distant winter forest canopy anchors (anchors_grid.png):
	// Bird 0: emerges from dark pine canopy (0.318, 0.486) onto visible snow-capped bough (0.378, 0.496)
	// Bird 1: emerges from lower dark canopy (0.362, 0.546) onto lower outstretched snow bough (0.416, 0.562)
	const birds: MagpieAgent[] = [
		makeAgent({
			id: 0,
			foliageU: 0.318,
			foliageV: 0.486,
			perchU: 0.378,
			perchV: 0.496,
			uMin: 0.436,
			uMax: 0.474,
			baseV: 0.005,
			exitU: 0.618,
			exitV: 0.625,
			unitNorm: 0.056,
			baseMist: 0.18,
			initialAway: 0.4,
		}),
		makeAgent({
			id: 1,
			foliageU: 0.376,
			foliageV: 0.558,
			perchU: 0.436,
			perchV: 0.576,
			uMin: 0.484,
			uMax: 0.514,
			baseV: -0.006,
			exitU: 0.648,
			exitV: 0.61,
			unitNorm: 0.051,
			baseMist: 0.23,
			initialAway: 2.8,
		}),
	];

	function fgToScreen(u: number, v: number): [number, number] {
		return [frames.fx + frames.fw * u, frames.fy + frames.fh * v];
	}

	function cityToFg(cu: number, cv: number): [number, number] {
		const sx = frames.cx + frames.cw * cu;
		const sy = frames.cy + frames.ch * cv;
		return [
			(sx - frames.fx) / Math.max(1e-4, frames.fw),
			(sy - frames.fy) / Math.max(1e-4, frames.fh),
		];
	}

	function emitSnowBurst(
		fgU: number,
		fgV: number,
		dirX: number,
		count: number,
		spread = 0.006,
	) {
		const [sx, sy] = fgToScreen(fgU, fgV);
		for (let i = 0; i < count; i++) {
			if (puffs.length >= MAX_PUFFS) puffs.shift();
			puffs.push({
				x: sx + (rng() - 0.5) * spread,
				y: sy + (rng() - 0.5) * spread * 0.5,
				vx: dirX * (0.005 + rng() * 0.011) + (rng() - 0.5) * 0.013,
				vy: -(0.01 + rng() * 0.016),
				age: 0,
				maxAge: 0.45 + rng() * 0.32,
				radiusPx: 0.85 + rng() * 1.05,
			});
		}
	}

	function dropFootprint(b: MagpieAgent) {
		if (prints.length >= MAX_PRINTS) prints.shift();
		prints.push({
			u: b.u,
			v: b.v,
			dir: b.dir,
			age: 0,
			maxAge: 7.2 + rng() * 2.0,
			unitNorm: b.unitNorm,
		});
	}

	function startClip(
		b: MagpieAgent,
		nextClip: ClipName,
		blendDur = 0.1,
		speed = 1,
	) {
		b.prevPose.set(b.outPose);
		b.clip = nextClip;
		b.clipTime = 0;
		b.clipSpeed = speed;
		b.blendTime = 0;
		b.blendDur = blendDur;
		b.cueMask = 0;
	}

	function beginEmerge(b: MagpieAgent) {
		b.phase = "emerge";
		b.phaseAge = 0;
		b.phaseDur = clips.hop_step.dur;
		b.startU = b.foliageU;
		b.startV = b.foliageV;
		b.endU = b.perchU;
		b.endV = b.perchV;
		b.u = b.foliageU;
		b.v = b.foliageV;
		b.dir = 1;
		b.scaleMul = 0.88;
		b.mistVeil = b.baseMist + 0.04;
		b.visAlpha = 1; // Physically emerges from behind dark pine foliage mask — ZERO mid-air fade-in!
		b.slopeStayLeft = 11.5 + rng() * 6.5;
		startClip(b, "hop_step", 0, 0.92);
		emitSnowBurst(b.perchU - 0.01, b.perchV, 0.3, 4, 0.01);
	}

	function launchDrop(b: MagpieAgent, other: MagpieAgent) {
		let landU = b.uMin + rng() * (b.uMax - b.uMin);
		if (other.phase === "on_slope" && Math.abs(landU - other.u) < 0.03) {
			landU = b.id === 0 ? b.uMin + 0.008 : b.uMax - 0.008;
		}
		const landV = slopeVForU(landU, b.baseV + (rng() - 0.5) * 0.005);

		b.phase = "dropping";
		b.phaseAge = 0;
		b.phaseDur = clips.drop_land.dur;
		b.startU = b.perchU;
		b.startV = b.perchV;
		b.endU = landU;
		b.endV = landV;
		b.dir = 1;
		startClip(b, "drop_land", 0.06, 1.0);
		// Shake crisp snow powder right off the real cypress bough tip on jump-off!
		emitSnowBurst(b.perchU, b.perchV, 0.35, 5, 0.01);
	}

	function launchDepart(b: MagpieAgent) {
		dropFootprint(b);
		emitSnowBurst(b.u, b.v, -0.4, 5, 0.009);
		b.phase = "departing";
		b.phaseAge = 0;
		const [targetU, targetV] = cityToFg(
			b.exitU + (rng() - 0.5) * 0.025,
			b.exitV + (rng() - 0.5) * 0.015,
		);
		b.startU = b.u;
		b.startV = b.v;
		b.endU = targetU;
		b.endV = targetV;
		const [sx0, sy0] = fgToScreen(b.startU, b.startV);
		const [sx1, sy1] = fgToScreen(b.endU, b.endV);
		// Keep birds facing their real flight direction (e.g. diagonal up-left on portrait).
		if (Math.abs(sx1 - sx0) > 0.02) {
			const nextDir: 1 | -1 = sx1 >= sx0 ? 1 : -1;
			if (nextDir !== b.dir) {
				b.dir = nextDir;
				for (let s = 0; s < MAGPIE_SLOTS; s++) {
					const k = s * STRIDE;
					b.outPose[k] = -b.outPose[k];
					b.outPose[k + 4] = -b.outPose[k + 4];
				}
			}
		}
		const dist = Math.hypot(sx1 - sx0, sy1 - sy0);
		// Brisk ~1.8–2.1s flight on landscape; gently extended on tall portrait so wingbeat pace stays natural.
		b.phaseDur = Math.max(
			1.78 + rng() * 0.28,
			Math.min(3.1, dist * 4.8 + rng() * 0.24),
		);
		b.flightMode = "flap";
		// 3-4 rapid 6.45 Hz beats (~0.50s) -> 0.26s tucked bullet-glide -> 3-4 rapid beats!
		b.flightSwitchLeft = 0.48 + rng() * 0.08;
		startClip(b, "flap_burst", 0.06, 1.0);
	}

	function chooseSlopeClip(b: MagpieAgent, other: MagpieAgent) {
		if (b.slopeStayLeft <= 0) {
			// Face right smoothly via 3D hop_turn first if facing left, then dart straight into forest!
			if (b.dir < 0) {
				b.startU = b.u;
				b.startV = b.v;
				b.endU = Math.max(b.uMin, Math.min(b.uMax, b.u - 0.01));
				b.endV = slopeVForU(b.endU, b.baseV);
				startClip(b, "hop_turn", 0.08, 1.02);
				return;
			}
			launchDepart(b);
			return;
		}

		// Bold, calm Beijing magpie rhythm: after any peck or hop, settle calmly in calm_stand (~78%)!
		if (b.clip !== "calm_stand" && rng() < 0.78) {
			startClip(b, "calm_stand", 0.1, 0.92 + rng() * 0.22);
			return;
		}

		const roll = rng();
		if (roll < 0.44) {
			startClip(b, "peck_calm", 0.1, 0.94 + rng() * 0.14);
		} else if (roll < 0.78) {
			// Sturdy same-direction magpie snow hop!
			const stepU = (0.011 + rng() * 0.008) * b.dir;
			const nextU = b.u + stepU;
			const inBounds = nextU >= b.uMin && nextU <= b.uMax;
			const clearOfOther =
				other.phase !== "on_slope" || Math.abs(nextU - other.u) > 0.028;
			if (inBounds && clearOfOther) {
				b.startU = b.u;
				b.startV = b.v;
				b.endU = nextU;
				b.endV = slopeVForU(nextU, b.baseV + (rng() - 0.5) * 0.004);
				startClip(b, "hop_step", 0.08, 0.95 + rng() * 0.1);
			} else {
				// Reached edge of snow pocket -> smooth true-3D mid-air turn hop back toward center!
				b.startU = b.u;
				b.startV = b.v;
				b.endU = b.u;
				b.endV = b.v;
				startClip(b, "hop_turn", 0.08, 0.98);
			}
		} else if (roll < 0.92) {
			startClip(b, "calm_stand", 0.1, 0.88 + rng() * 0.2);
		} else {
			// Occasional smooth 3D mid-air turn to glance across at companion
			b.startU = b.u;
			b.startV = b.v;
			b.endU = b.u;
			b.endV = b.v;
			startClip(b, "hop_turn", 0.08, 0.98);
		}
	}

	function step(dt: number) {
		for (let i = prints.length - 1; i >= 0; i--) {
			prints[i].age += dt;
			if (prints[i].age >= prints[i].maxAge) prints.splice(i, 1);
		}

		for (let i = puffs.length - 1; i >= 0; i--) {
			const pf = puffs[i];
			pf.age += dt;
			if (pf.age >= pf.maxAge) {
				puffs.splice(i, 1);
				continue;
			}
			pf.vy += 0.056 * dt;
			pf.vx *= Math.max(0, 1 - 2.2 * dt);
			pf.x += pf.vx * dt;
			pf.y += pf.vy * dt;
		}

		for (let i = 0; i < birds.length; i++) {
			const b = birds[i];
			const other = birds[1 - i];
			b.phaseAge += dt;

			if (b.phase === "away") {
				b.visAlpha = 0;
				if (b.phaseAge >= b.phaseDur) {
					// Always come as a staggered pair ("双喜"): Bird 0 initiates visit, Bird 1 follows ~2.4s later!
					if (
						b.id === 1 &&
						other.phase === "away" &&
						other.phaseDur - other.phaseAge > 4.0
					) {
						// Sync cleanly behind Bird 0's next visit
						b.phaseAge = 0;
						b.phaseDur = other.phaseDur - other.phaseAge + 2.2 + rng() * 1.4;
					} else {
						beginEmerge(b);
					}
				}
				continue;
			}

			const clipDef = clips[b.clip];
			b.clipTime += dt * b.clipSpeed;
			const clipU = clipDef.cyclic
				? (b.clipTime / clipDef.dur) % 1
				: Math.min(1, b.clipTime / clipDef.dur);

			if (b.phase === "emerge") {
				const p = Math.min(1, b.phaseAge / Math.max(0.01, b.phaseDur));
				// Advance smoothly from dark cypress foliage onto real snow-capped bough during airborne hop phase
				const hopT = smooth01((p - 0.16) / 0.62);
				b.u = b.startU + (b.endU - b.startU) * hopT;
				b.v = b.startV + (b.endV - b.startV) * hopT;
				b.scaleMul = 0.88 + 0.04 * hopT;
				b.visAlpha = 1;
				if (b.clipTime >= clipDef.dur) {
					b.u = b.perchU;
					b.v = b.perchV;
					b.phase = "perched";
					b.phaseAge = 0;
					b.phaseDur = clips.perch_idle.dur * (0.85 + rng() * 0.25);
					startClip(b, "perch_idle", 0.08, clips.perch_idle.dur / b.phaseDur);
				}
			} else if (b.phase === "perched") {
				b.u = b.perchU;
				b.v = b.perchV;
				b.scaleMul = 0.92;
				b.visAlpha = 1;
				if (b.clipTime >= clipDef.dur) {
					launchDrop(b, other);
				}
			} else if (b.phase === "dropping") {
				// Continuous single ballistic curve from real cypress bough -> exact snow landing spot!
				// Reaches exact ground contact right at clipU = 0.66 (synchronized with drop_land touchdown!)
				const airT = Math.min(1, clipU / 0.66);
				const xEase = 1 - (1 - airT) * (1 - airT);
				const yDrop = airT * airT * (1.85 - 0.85 * airT); // gentle convex dive then soft brake curve
				b.u = b.startU + (b.endU - b.startU) * xEase;
				b.v = b.startV + (b.endV - b.startV) * yDrop;
				b.scaleMul = 0.92 + 0.08 * airT;
				b.visAlpha = 1;

				if (clipU >= 0.66 && (b.cueMask & 1) === 0) {
					b.cueMask |= 1;
					emitSnowBurst(b.endU, b.endV, 0.35, 4, 0.008);
				}
				if (b.clipTime >= clipDef.dur) {
					b.u = b.endU;
					b.v = b.endV;
					b.scaleMul = 1;
					b.phase = "on_slope";
					b.phaseAge = 0;
					// Always open with calm, confident stillness ("稳重大喜鹊")!
					startClip(b, "calm_stand", 0.08, 0.95);
				}
			} else if (b.phase === "on_slope") {
				b.visAlpha = 1;
				b.scaleMul = 1;
				b.mistVeil = b.baseMist;
				b.slopeStayLeft -= dt;

				// Pair harmony: when companion launches into distant trees, follow within 0.8-1.6s!
				if (other.phase === "departing" && b.slopeStayLeft > 1.4) {
					b.slopeStayLeft = 0.6 + rng() * 0.9;
				}

				if (b.clip === "peck_calm") {
					const beakU = b.u + b.dir * 0.025;
					if (clipU >= 0.38 && (b.cueMask & 1) === 0) {
						b.cueMask |= 1;
						emitSnowBurst(beakU, b.v, b.dir, 3, 0.005);
					}
					if (clipU >= 0.64 && (b.cueMask & 2) === 0) {
						b.cueMask |= 2;
						emitSnowBurst(beakU, b.v, b.dir, 3, 0.005);
					}
				} else if (b.clip === "hop_step" || b.clip === "hop_turn") {
					if (clipU >= 0.24 && (b.cueMask & 1) === 0) {
						b.cueMask |= 1;
						dropFootprint(b);
					}
					// Smooth airborne translation (in-place clip drives vertical arc & leg tuck!)
					const moveT = smooth01((clipU - 0.22) / 0.54);
					b.u = b.startU + (b.endU - b.startU) * moveT;
					b.v = b.startV + (b.endV - b.startV) * moveT;
				}

				if (b.clipTime >= clipDef.dur) {
					if (b.clip === "hop_step") {
						b.u = b.endU;
						b.v = b.endV;
					} else if (b.clip === "hop_turn") {
						b.u = b.endU;
						b.v = b.endV;
						b.dir = b.dir === 1 ? -1 : 1;
						// Mirror final 180-deg pose seamlessly into new facing frame so next cross-blend has ZERO jump!
						for (let s = 0; s < MAGPIE_SLOTS; s++) {
							const k = s * STRIDE;
							b.outPose[k] = -b.outPose[k];
							b.outPose[k + 4] = -b.outPose[k + 4];
						}
					}
					chooseSlopeClip(b, other);
				}
			} else if (b.phase === "departing") {
				const p = Math.min(1, b.phaseAge / Math.max(0.01, b.phaseDur));
				// Alternating brisk 6.45 Hz flap bursts (~0.50s) <-> sleek tucked-wing bounding bullet-glide (~0.25s)!
				b.flightSwitchLeft -= dt;
				if (b.flightSwitchLeft <= 0) {
					if (b.flightMode === "flap") {
						b.flightMode = "glide";
						b.flightSwitchLeft = 0.24 + rng() * 0.06;
						startClip(b, "bound_glide", 0.04, 1.0);
					} else {
						b.flightMode = "flap";
						b.flightSwitchLeft = 0.46 + rng() * 0.1;
						startClip(b, "flap_burst", 0.04, 1.0);
					}
				}

				// Low, swift, dipping bounding trajectory straight into the real distant winter forest branches!
				const travel = p ** 0.94;
				const boundWave =
					b.flightMode === "glide"
						? 0.008 * Math.sin(p * Math.PI * 5.0)
						: -0.004;
				b.u = b.startU + (b.endU - b.startU) * travel;
				// Gentle low arc rising steadily straight into distant winter tree canopy (v ~ 0.62)
				b.v =
					b.startV +
					(b.endV - b.startV) * travel ** 0.82 -
					Math.sin(p * Math.PI) * 0.022 +
					boundWave * (1 - p);

				// Natural 3D perspective shrink & mist dissolution directly into the distant bare trees!
				const fadeStart = frames.portrait ? 0.78 : 0.66;
				b.scaleMul = 1.0 - 0.66 * travel;
				b.mistVeil = b.baseMist + 0.64 * travel;
				b.visAlpha =
					p < fadeStart ? 1 : 1 - smooth01((p - fadeStart) / (1 - fadeStart));

				if (p >= 1) {
					b.phase = "away";
					b.phaseAge = 0;
					b.visAlpha = 0;
					// Serene rest interval (22..34s) before the next "双喜" pair emerges onto the cypress boughs
					b.phaseDur = b.id === 0 ? 22.0 + rng() * 12.0 : 25.0 + rng() * 12.0;
				}
			}

			// Sample current clip pose & smooth cross-blend across all 56 coherent strokes
			sampleClipPose(clips[b.clip], clipU, b.currPose);
			if (b.blendDur > 0 && b.blendTime < b.blendDur) {
				b.blendTime += dt;
				const aB = smooth01(b.blendTime / b.blendDur);
				const n = MAGPIE_SLOTS * STRIDE;
				for (let k = 0; k < n; k++) {
					b.outPose[k] = b.prevPose[k] + (b.currPose[k] - b.prevPose[k]) * aB;
				}
			} else {
				b.outPose.set(b.currPose);
			}

			const [sx, sy] = fgToScreen(b.u, b.v);
			b.screenX = sx;
			b.screenY = sy;
		}
	}

	return {
		birds,
		prints,
		puffs,
		get frames() {
			return frames;
		},
		resize(width: number, height: number) {
			frames = computeNormalizedFrames(width, height);
			for (const b of birds) {
				const [sx, sy] = fgToScreen(b.u, b.v);
				b.screenX = sx;
				b.screenY = sy;
			}
		},
		advanceTo(time: number) {
			if (lastInputTime < 0) {
				lastInputTime = time;
				return;
			}
			let dt = time - lastInputTime;
			lastInputTime = time;
			if (dt <= 0) return;
			if (dt > 0.12) dt = 0.016;
			step(dt);
		},
	};
}
