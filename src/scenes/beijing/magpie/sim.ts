// Poetic "来去有时" winter foraging director for Beijing Azure-winged Magpies (北京灰喜鹊).
// Orchestrates natural arrival swoops from the ancient cypress boughs -> landing flare onto
// the recessed snow slope -> snappy wild-bird alertness, knee-bending snow probing, winter
// feather-ruffle snow shedding, true 3D mid-air turn hops -> explosive 3D takeoff receding
// into the distant winter forest mist, returning the snow slope to serene emptiness.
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
	| "approach"
	| "landing"
	| "on_slope"
	| "takeoff"
	| "departing";

export interface MagpieAgent {
	id: number;
	phase: VisitPhase;
	phaseAge: number;
	phaseDur: number;
	// World anchor in foreground drawing-space (u, v) where ground contact y=0 sits
	u: number;
	v: number;
	uMin: number;
	uMax: number;
	baseV: number;
	// Approach / departure flight path endpoints in foreground drawing-space
	pathStartU: number;
	pathStartV: number;
	pathEndU: number;
	pathEndV: number;
	// Base scale (1 bird-unit as fraction of foreground frame height) & live perspective multiplier
	unitNorm: number;
	scaleMul: number;
	baseMist: number;
	mistVeil: number;
	visAlpha: number;
	// Horizontal facing (+1 = canonical clip facing right, -1 = mirrored facing left)
	dir: 1 | -1;
	// Active clip & smooth cross-blend state across all 46 coherent stroke slots
	clip: ClipName;
	clipTime: number;
	clipSpeed: number;
	blendTime: number;
	blendDur: number;
	prevPose: Float32Array;
	currPose: Float32Array;
	outPose: Float32Array;
	// Visit remaining dwell budget on snow slope before flying away into distant forest
	slopeStayLeft: number;
	// One-shot cue flags for snow puffs & footprints synchronized to exact clip contact frames
	cueMask: number;
	// Screen coordinates updated every frame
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

// Smooth cubic ease for flight curve paths
function smoothstep01(t: number) {
	const c = Math.max(0, Math.min(1, t));
	return c * c * (3 - 2 * c);
}

export function createMagpieSimulation(seed = 9057) {
	const rng = makeRng(seed);
	const clips = getMagpieClips();
	let frames: NormalizedFrames = computeNormalizedFrames(1440, 900);
	let lastInputTime = -1;

	const prints: SnowPrint[] = [];
	const puffs: SnowPuff[] = [];

	function makeAgent(
		id: number,
		uMin: number,
		uMax: number,
		baseV: number,
		unitNorm: number,
		baseMist: number,
		initialAwayDur: number,
	): MagpieAgent {
		const n = MAGPIE_SLOTS * STRIDE;
		return {
			id,
			phase: "away",
			phaseAge: 0,
			phaseDur: initialAwayDur,
			u: (uMin + uMax) * 0.5,
			v: slopeVForU((uMin + uMax) * 0.5, baseV),
			uMin,
			uMax,
			baseV,
			pathStartU: 0.3,
			pathStartV: 0.54,
			pathEndU: 0.46,
			pathEndV: 0.86,
			unitNorm,
			scaleMul: 1,
			baseMist,
			mistVeil: baseMist,
			visAlpha: 0,
			dir: 1,
			clip: "alert",
			clipTime: 0,
			clipSpeed: 1,
			blendTime: 1,
			blendDur: 0.1,
			prevPose: new Float32Array(n),
			currPose: new Float32Array(n),
			outPose: new Float32Array(n),
			slopeStayLeft: 12,
			cueMask: 0,
			screenX: 0.46,
			screenY: 0.86,
		};
	}

	// Bird 0 arrives ~1.2s after load (immediate poetic delight);
	// Bird 1 swoops down ~3.4s later to join briefly, then both depart into distant winter forest!
	const birds: MagpieAgent[] = [
		makeAgent(0, 0.436, 0.474, 0.005, 0.056, 0.2, 1.2),
		makeAgent(1, 0.482, 0.514, -0.006, 0.05, 0.26, 4.6),
	];

	function unitToFgU(unitNorm: number) {
		const aspect = Math.max(0.45, frames.fw / Math.max(0.01, frames.fh));
		return (unitNorm / aspect) * (frames.portrait ? 1.0 : 1.0);
	}

	function fgToScreen(u: number, v: number): [number, number] {
		return [frames.fx + frames.fw * u, frames.fy + frames.fh * v];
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
				vx: dirX * (0.005 + rng() * 0.012) + (rng() - 0.5) * 0.014,
				vy: -(0.011 + rng() * 0.018),
				age: 0,
				maxAge: 0.44 + rng() * 0.34,
				radiusPx: 0.85 + rng() * 1.1,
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
			maxAge: 6.8 + rng() * 2.0,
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

	function launchArrival(b: MagpieAgent, other: MagpieAgent) {
		// Pick clean bright snow-slope touchdown spot well clear of companion
		let targetU = b.uMin + rng() * (b.uMax - b.uMin);
		if (other.phase !== "away" && Math.abs(targetU - other.u) < 0.03) {
			targetU = b.id === 0 ? b.uMin + 0.008 : b.uMax - 0.008;
		}
		const targetV = slopeVForU(targetU, b.baseV + (rng() - 0.5) * 0.005);

		// Start from snow-laden ancient cypress bough on the upper-left!
		const boughU = 0.25 + rng() * 0.08;
		const boughV = 0.49 + rng() * 0.08;
		// Hand-off point matches land clip entry (-1.95, +2.05 bird units)
		const uUnit = unitToFgU(b.unitNorm);
		const landEntryU = targetU - 1.95 * uUnit;
		const landEntryV = targetV - 2.05 * b.unitNorm;

		b.phase = "approach";
		b.phaseAge = 0;
		b.phaseDur = 0.56 + rng() * 0.12;
		b.pathStartU = boughU;
		b.pathStartV = boughV;
		b.pathEndU = landEntryU;
		b.pathEndV = landEntryV;
		b.u = boughU;
		b.v = boughV;
		b.dir = 1;
		b.scaleMul = 0.88;
		b.mistVeil = b.baseMist + 0.1;
		b.visAlpha = 0;
		b.slopeStayLeft = 7.5 + rng() * 5.0;
		startClip(b, "fly", 0, 0.92);
		// Shake a small puff of fine snow dust off the cypress bough on liftoff!
		emitSnowBurst(boughU, boughV, 0.4, 5, 0.014);
		// Store intended touchdown anchor in pathStart? No, keep clean target right on pathEnd + offset:
		// Recompute exact landing target cleanly when entering "landing":
		b.pathStartU = boughU;
		b.pathStartV = boughV;
		b.pathEndU = targetU;
		b.pathEndV = targetV;
	}

	function chooseSlopeClip(b: MagpieAgent, other: MagpieAgent) {
		// Ready to leave into the distant winter forest mist?
		if (b.slopeStayLeft <= 0) {
			// If facing left, do one snappy 3D turn-hop first so takeoff flows naturally rightward toward distant grove!
			if (b.dir < 0) {
				startClip(b, "hop", 0.08, 1.05);
				return;
			}
			b.phase = "takeoff";
			b.phaseAge = 0;
			b.phaseDur = clips.takeoff.dur;
			startClip(b, "takeoff", 0.08, 1.0);
			return;
		}

		// After any energetic burst (peck / ruffle / hop), return briefly to crisp attentive stillness
		if (b.clip !== "alert" && rng() < 0.72) {
			startClip(b, "alert", 0.1, 0.9 + rng() * 0.28);
			return;
		}

		const roll = rng();
		if (roll < 0.46) {
			startClip(b, "peck", 0.09, 0.94 + rng() * 0.18);
		} else if (roll < 0.78) {
			// Check hop direction stays safely inside the bright snow corridor!
			const uStep = 0.34 * unitToFgU(b.unitNorm) * b.dir;
			const nextU = b.u + uStep;
			const safeBounds = nextU >= b.uMin - 0.004 && nextU <= b.uMax + 0.004;
			const safeSpace =
				other.phase !== "on_slope" || Math.abs(nextU - other.u) > 0.026;
			if (safeBounds && safeSpace) {
				startClip(b, "hop", 0.08, 0.96 + rng() * 0.12);
			} else {
				startClip(b, "peck", 0.09, 1.0);
			}
		} else {
			startClip(b, "ruffle", 0.09, 0.95 + rng() * 0.14);
		}
	}

	function step(dt: number) {
		// Age snow claw prints
		for (let i = prints.length - 1; i >= 0; i--) {
			prints[i].age += dt;
			if (prints[i].age >= prints[i].maxAge) prints.splice(i, 1);
		}

		// Step snow puffs kicked up from bough / landing / pecking / ruffling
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
					// Bird 1 joins ~62% of the time when Bird 0 is active, or arrives solo occasionally
					if (b.id === 1 && other.phase === "away" && rng() < 0.55) {
						b.phaseAge = 0;
						b.phaseDur = 6.0 + rng() * 10.0;
					} else {
						launchArrival(b, other);
					}
				}
				continue;
			}

			// Advance active clip time
			const clipDef = clips[b.clip];
			b.clipTime += dt * b.clipSpeed;
			const clipU = clipDef.cyclic
				? (b.clipTime / clipDef.dur) % 1
				: Math.min(1, b.clipTime / clipDef.dur);

			if (b.phase === "approach") {
				const p = Math.min(1, b.phaseAge / Math.max(0.01, b.phaseDur));
				const e = smoothstep01(p);
				const uUnit = unitToFgU(b.unitNorm);
				const entryU = b.pathEndU - 1.95 * uUnit;
				const entryV = b.pathEndV - 2.05 * b.unitNorm;
				b.u = b.pathStartU + (entryU - b.pathStartU) * e;
				b.v =
					b.pathStartV +
					(entryV - b.pathStartV) * e -
					Math.sin(p * Math.PI) * 0.025;
				b.scaleMul = 0.86 + 0.14 * e;
				b.visAlpha = Math.min(1, p / 0.24);
				b.mistVeil = b.baseMist + 0.08 * (1 - e);

				if (p >= 1) {
					b.phase = "landing";
					b.phaseAge = 0;
					b.phaseDur = clips.land.dur;
					b.u = b.pathEndU;
					b.v = b.pathEndV;
					b.scaleMul = 1;
					b.visAlpha = 1;
					b.mistVeil = b.baseMist;
					startClip(b, "land", 0.06, 1.0);
				}
			} else if (b.phase === "landing") {
				b.visAlpha = 1;
				// Touchdown snow puff right at t=0.69 of landing flare!
				if (clipU >= 0.69 && (b.cueMask & 1) === 0) {
					b.cueMask |= 1;
					emitSnowBurst(b.u, b.v, 0.35, 4, 0.008);
				}
				if (b.clipTime >= clipDef.dur) {
					b.phase = "on_slope";
					b.phaseAge = 0;
					startClip(b, "alert", 0.08, 0.95);
				}
			} else if (b.phase === "on_slope") {
				b.visAlpha = 1;
				b.scaleMul = 1;
				b.mistVeil = b.baseMist;
				b.slopeStayLeft -= dt;

				// Social cue: if companion just took off, cut stay short so pair departs naturally together!
				if (other.phase === "takeoff" && b.slopeStayLeft > 1.2) {
					b.slopeStayLeft = 0.6 + rng() * 0.9;
				}

				// Exact clip-synchronized snow effects
				if (b.clip === "peck") {
					const uUnit = unitToFgU(b.unitNorm);
					const beakU = b.u + b.dir * 0.48 * uUnit;
					if (clipU >= 0.24 && (b.cueMask & 1) === 0) {
						b.cueMask |= 1;
						emitSnowBurst(beakU, b.v, b.dir, 3, 0.005);
					}
					if (clipU >= 0.46 && (b.cueMask & 2) === 0) {
						b.cueMask |= 2;
						emitSnowBurst(beakU, b.v, b.dir, 3, 0.006);
					}
					if (clipU >= 0.68 && (b.cueMask & 4) === 0) {
						b.cueMask |= 4;
						emitSnowBurst(beakU, b.v, b.dir, 3, 0.005);
					}
				} else if (b.clip === "ruffle") {
					if (clipU >= 0.38 && (b.cueMask & 1) === 0) {
						b.cueMask |= 1;
						emitSnowBurst(b.u, b.v - b.unitNorm * 0.35, 0, 7, 0.012);
					}
				} else if (b.clip === "hop") {
					if (clipU >= 0.24 && (b.cueMask & 1) === 0) {
						b.cueMask |= 1;
						dropFootprint(b);
					}
				}

				if (b.clipTime >= clipDef.dur) {
					if (b.clip === "hop") {
						// Seamlessly commit the 3D mid-air turn & horizontal advance (ZERO 2D flip jump!)
						const uStep = 0.34 * unitToFgU(b.unitNorm) * b.dir;
						b.u = Math.max(
							b.uMin - 0.005,
							Math.min(b.uMax + 0.005, b.u + uStep),
						);
						b.v = slopeVForU(b.u, b.baseV);
						b.dir = b.dir === 1 ? -1 : 1;
						// Mirror prevPose so cross-blend after committed 180-deg turn starts seamlessly aligned!
						for (let s = 0; s < MAGPIE_SLOTS; s++) {
							const k = s * STRIDE;
							b.outPose[k] = -(b.outPose[k] - 0.34);
							b.outPose[k + 4] = -b.outPose[k + 4];
						}
					}
					chooseSlopeClip(b, other);
				}
			} else if (b.phase === "takeoff") {
				b.visAlpha = 1;
				if (clipU >= 0.22 && (b.cueMask & 1) === 0) {
					b.cueMask |= 1;
					dropFootprint(b);
					emitSnowBurst(b.u, b.v, -0.4, 5, 0.009);
				}
				if (b.clipTime >= clipDef.dur) {
					// Hand off cleanly from takeoff endpoint (+2.05, +1.65 bird units) to distant forest flight!
					const uUnit = unitToFgU(b.unitNorm);
					b.pathStartU = b.u + 2.05 * uUnit * b.dir;
					b.pathStartV = b.v - 1.65 * b.unitNorm;
					// Fly gracefully diagonally across open snowfield into distant winter grove mist!
					b.pathEndU = 0.65 + rng() * 0.09;
					b.pathEndV = 0.67 + rng() * 0.04;
					b.u = b.pathStartU;
					b.v = b.pathStartV;
					b.phase = "departing";
					b.phaseAge = 0;
					b.phaseDur = 3.2 + rng() * 0.9;
					startClip(b, "fly", 0.1, 1.05);
				}
			} else if (b.phase === "departing") {
				const p = Math.min(1, b.phaseAge / Math.max(0.01, b.phaseDur));
				// Undulating corvid flight path receding into misty distant grove
				const travel = p ** 0.92;
				const bob = Math.sin(p * Math.PI * 3.0) * 0.007 * (1 - p);
				b.u = b.pathStartU + (b.pathEndU - b.pathStartU) * travel;
				b.v =
					b.pathStartV +
					(b.pathEndV - b.pathStartV) * travel -
					Math.sin(p * Math.PI) * 0.032 +
					bob;
				// Perspective shrink & atmospheric dissolution into the distant winter tree mist!
				b.scaleMul = 1.0 - 0.66 * travel;
				b.mistVeil = b.baseMist + 0.58 * travel;
				b.visAlpha = p < 0.58 ? 1 : 1 - smoothstep01((p - 0.58) / 0.42);

				if (p >= 1) {
					b.phase = "away";
					b.phaseAge = 0;
					b.visAlpha = 0;
					// Serene rest interval ("来去有时"): 22..38s quiet snow slope before next organic visit!
					b.phaseDur = b.id === 0 ? 22.0 + rng() * 14.0 : 25.0 + rng() * 16.0;
				}
			}

			// Sample current clip pose & smoothly cross-blend from previous clip pose!
			sampleClipPose(clips[b.clip], clipU, b.currPose);
			if (b.blendDur > 0 && b.blendTime < b.blendDur) {
				b.blendTime += dt;
				const alphaB = smoothstep01(b.blendTime / b.blendDur);
				const n = MAGPIE_SLOTS * STRIDE;
				for (let k = 0; k < n; k++) {
					b.outPose[k] =
						b.prevPose[k] + (b.currPose[k] - b.prevPose[k]) * alphaB;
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
