// Autonomous winter foraging simulation for the two Beijing Azure-winged Magpies
// ("灰喜鹊 · 雪坡觅食") positioned on the recessed mid-near snow slope beside foreground twigs.
import {
	computeNormalizedFrames,
	type NormalizedFrames,
} from "../composition.ts";

// Canonical anatomical pivots in normalized [0..1] square fitting box (bird facing LEFT: +1).
export const FOOT_ANCHOR = [88 / 256, 166 / 256] as const;
export const HIP_PIVOT = [106 / 256, 134 / 256] as const;
export const NECK_PIVOT = [66 / 256, 56 / 256] as const;
export const TAIL_PIVOT = [138 / 256, 128 / 256] as const;
export const BEAK_TIP = [18 / 256, 44 / 256] as const;

export type MagpieAction = "watch" | "peck" | "hop";

export interface MagpieState {
	id: number;
	// Position in foreground drawing-space coordinates (uFg, vFg) on the bright snow slope
	u: number;
	v: number;
	uMin: number;
	uMax: number;
	baseV: number;
	// Normalized screen coordinates updated from frames
	screenX: number;
	screenY: number;
	boxHeightNorm: number; // Full [0..1] square box height as fraction of foreground frame height
	mistVeil: number; // Atmospheric haze integration (recessed foreground slope)
	facing: 1 | -1; // +1 = facing left (canonical), -1 = facing right (mirrored)
	action: MagpieAction;
	actionAge: number;
	actionDur: number;
	doublePeck: boolean;
	peckStruck1: boolean;
	peckStruck2: boolean;
	// Articulated angles in canonical left-facing radians (counter-clockwise negative tilts forward/down)
	bodyPitch: number;
	headPitch: number;
	tailPitch: number;
	headTarget: number;
	nextGlanceAge: number;
	hopFromU: number;
	hopToU: number;
	hopFromV: number;
	hopToV: number;
	hopLift: number; // Vertical lift in screen-normalized units during snow hop
	tailBobVel: number;
	tailBobOffset: number;
	breathPhase: number;
}

export interface SnowPrint {
	u: number;
	v: number;
	facing: 1 | -1;
	age: number;
	maxAge: number;
	scale: number;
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

const MAX_PRINTS = 12;
const MAX_PUFFS = 20;

function makeRng(seed: number) {
	let s = seed | 0;
	return () => {
		s = (s + 0x6d2b79f5) | 0;
		let t = Math.imul(s ^ (s >>> 15), 1 | s);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function easeInOut(t: number) {
	const c = Math.max(0, Math.min(1, t));
	return c * c * (3 - 2 * c);
}

// Gentle recessed snow slope surface profile right beside foreground dry twigs
function slopeVForU(u: number, baseOffset: number) {
	return 0.858 + (u - 0.475) * -0.18 + baseOffset;
}

export function createMagpieSimulation(seed = 8042) {
	const rng = makeRng(seed);
	let frames: NormalizedFrames = computeNormalizedFrames(1440, 900);
	let lastInputTime = -1;
	let simTime = 0;

	const prints: SnowPrint[] = [];
	const puffs: SnowPuff[] = [];

	// Two A1-甲 Beijing Azure-winged Magpies:
	// Bird 0 (left, slightly nearer): opens mid-peck facing right toward companion
	// Bird 1 (right, step farther back & slightly softer mist): alertly watching left
	const birds: MagpieState[] = [
		{
			id: 0,
			u: 0.456,
			v: 0.865,
			uMin: 0.44,
			uMax: 0.474,
			baseV: 0.004,
			screenX: 0.456,
			screenY: 0.865,
			boxHeightNorm: 0.0535,
			mistVeil: 0.16,
			facing: -1,
			action: "peck",
			actionAge: 0.36,
			actionDur: 1.15,
			doublePeck: true,
			peckStruck1: true,
			peckStruck2: false,
			bodyPitch: -0.8,
			headPitch: -0.34,
			tailPitch: -0.38,
			headTarget: 0.02,
			nextGlanceAge: 1.1,
			hopFromU: 0.456,
			hopToU: 0.456,
			hopFromV: 0.865,
			hopToV: 0.865,
			hopLift: 0,
			tailBobVel: 0,
			tailBobOffset: 0,
			breathPhase: 0.4,
		},
		{
			id: 1,
			u: 0.494,
			v: 0.852,
			uMin: 0.482,
			uMax: 0.512,
			baseV: -0.005,
			screenX: 0.494,
			screenY: 0.852,
			boxHeightNorm: 0.0485,
			mistVeil: 0.22,
			facing: 1,
			action: "watch",
			actionAge: 0.6,
			actionDur: 3.1,
			doublePeck: false,
			peckStruck1: false,
			peckStruck2: false,
			bodyPitch: 0,
			headPitch: 0.03,
			tailPitch: -0.5,
			headTarget: -0.05,
			nextGlanceAge: 1.4,
			hopFromU: 0.494,
			hopToU: 0.494,
			hopFromV: 0.852,
			hopToV: 0.852,
			hopLift: 0,
			tailBobVel: 0,
			tailBobOffset: 0,
			breathPhase: 2.1,
		},
	];

	function updateScreenCoords() {
		for (const b of birds) {
			b.screenX = frames.fx + frames.fw * b.u;
			b.screenY = frames.fy + frames.fh * b.v - b.hopLift;
		}
	}

	function addFootprint(b: MagpieState) {
		if (prints.length >= MAX_PRINTS) prints.shift();
		prints.push({
			u: b.u,
			v: b.v,
			facing: b.facing,
			age: 0,
			maxAge: 5.8 + rng() * 1.6,
			scale: b.boxHeightNorm,
		});
	}

	function emitBeakPuff(b: MagpieState) {
		// Snow dust pops right where beak meets snow slightly ahead of foot anchor
		const aspect = Math.max(0.4, frames.fw / Math.max(0.01, frames.fh));
		const offsetNorm = b.boxHeightNorm * frames.fh * 0.42;
		const px = b.screenX + (-b.facing * offsetNorm) / Math.max(0.55, aspect);
		const py = b.screenY - 0.002;
		const count = 3 + Math.floor(rng() * 3);
		for (let i = 0; i < count; i++) {
			if (puffs.length >= MAX_PUFFS) puffs.shift();
			puffs.push({
				x: px + (rng() - 0.5) * 0.004,
				y: py + (rng() - 0.5) * 0.002,
				vx: -b.facing * (0.004 + rng() * 0.012) + (rng() - 0.5) * 0.012,
				vy: -(0.014 + rng() * 0.018),
				age: 0,
				maxAge: 0.45 + rng() * 0.3,
				radiusPx: 0.95 + rng() * 1.15,
			});
		}
	}

	function chooseNextAction(b: MagpieState, other: MagpieState) {
		b.actionAge = 0;
		b.hopLift = 0;
		const roll = rng();

		// Prefer calm poise & foraging; occasional gentle hop to fresh snow
		if (b.action === "peck" || b.action === "hop") {
			b.action = "watch";
			b.actionDur = 2.4 + rng() * 3.0;
			b.nextGlanceAge = 0.7 + rng() * 1.1;
			b.headTarget = (rng() - 0.45) * 0.22;
			// Subtly glance toward companion if it is currently pecking
			if (other.action === "peck" && rng() < 0.72) {
				b.facing = other.u < b.u ? 1 : -1;
				b.headTarget = -0.08;
			}
			return;
		}

		// Coming out of "watch": either peck snow (64%) or short snow-hop (36%)
		if (roll < 0.64) {
			b.action = "peck";
			b.doublePeck = rng() < 0.48;
			b.actionDur = b.doublePeck ? 1.25 + rng() * 0.25 : 0.78 + rng() * 0.18;
			b.peckStruck1 = false;
			b.peckStruck2 = false;
			// Occasionally turn gently before pecking while keeping birds sociable
			if (rng() < 0.25) {
				b.facing = other.u < b.u ? 1 : -1;
			}
		} else {
			addFootprint(b);
			b.action = "hop";
			b.actionDur = 0.36 + rng() * 0.08;
			b.hopFromU = b.u;
			b.hopFromV = b.v;
			// Pick a nearby bright-snow landing spot strictly within safe snow pocket
			const deltaU = (rng() < 0.5 ? -1 : 1) * (0.008 + rng() * 0.013);
			let nextU = b.u + deltaU;
			if (nextU < b.uMin) nextU = b.uMin + rng() * 0.012;
			if (nextU > b.uMax) nextU = b.uMax - rng() * 0.012;
			// Keep courteous spacing between the pair
			if (Math.abs(nextU - other.u) < 0.026) {
				nextU = b.id === 0 ? b.uMin + 0.006 : b.uMax - 0.006;
			}
			b.hopToU = nextU;
			b.hopToV = slopeVForU(nextU, b.baseV + (rng() - 0.5) * 0.006);
			b.facing = b.hopToU < b.hopFromU ? 1 : -1;
		}
	}

	function step(dt: number) {
		simTime += dt;

		// Age and remove expired snow footprints
		for (let i = prints.length - 1; i >= 0; i--) {
			prints[i].age += dt;
			if (prints[i].age >= prints[i].maxAge) prints.splice(i, 1);
		}

		// Step snow-dust beak puffs (light ballistic drift)
		for (let i = puffs.length - 1; i >= 0; i--) {
			const pf = puffs[i];
			pf.age += dt;
			if (pf.age >= pf.maxAge) {
				puffs.splice(i, 1);
				continue;
			}
			pf.vy += 0.055 * dt; // soft snow gravity
			pf.vx *= Math.max(0, 1 - 1.8 * dt);
			pf.x += pf.vx * dt;
			pf.y += pf.vy * dt;
		}

		for (let i = 0; i < birds.length; i++) {
			const b = birds[i];
			const other = birds[1 - i];
			b.actionAge += dt;

			// Damped tail-bob spring physics (authentic magpie balance oscillation after hop/peck)
			const springK = 38;
			const damp = 7.5;
			b.tailBobVel += (-springK * b.tailBobOffset - damp * b.tailBobVel) * dt;
			b.tailBobOffset += b.tailBobVel * dt;

			const breath = Math.sin(simTime * 2.1 + b.breathPhase) * 0.014;
			const p = Math.min(1, b.actionAge / Math.max(0.01, b.actionDur));

			let targetBody = breath;
			let targetHead = b.headTarget;
			let targetTail = -0.5 + breath * 1.4;

			if (b.action === "watch") {
				b.hopLift = 0;
				if (b.actionAge >= b.nextGlanceAge) {
					b.nextGlanceAge = b.actionAge + 0.85 + rng() * 1.35;
					b.headTarget = (rng() - 0.45) * 0.26;
					if (rng() < 0.24) b.tailBobVel += (rng() - 0.5) * 1.2;
				}
			} else if (b.action === "peck") {
				b.hopLift = 0;
				let dip = 0;
				if (!b.doublePeck) {
					if (p < 0.28) dip = easeInOut(p / 0.28);
					else if (p < 0.46) {
						dip = 1;
						if (!b.peckStruck1 && p >= 0.34) {
							b.peckStruck1 = true;
							emitBeakPuff(b);
						}
					} else {
						dip = 1 - easeInOut((p - 0.46) / 0.54);
					}
				} else {
					// Realistic quick double-peck ("点-微抬-再点-回望")
					if (p < 0.18) dip = easeInOut(p / 0.18);
					else if (p < 0.28) {
						dip = 1;
						if (!b.peckStruck1 && p >= 0.22) {
							b.peckStruck1 = true;
							emitBeakPuff(b);
						}
					} else if (p < 0.42) dip = 1 - 0.36 * easeInOut((p - 0.28) / 0.14);
					else if (p < 0.54) dip = 0.64 + 0.36 * easeInOut((p - 0.42) / 0.12);
					else if (p < 0.64) {
						dip = 1;
						if (!b.peckStruck2 && p >= 0.58) {
							b.peckStruck2 = true;
							emitBeakPuff(b);
						}
					} else {
						dip = 1 - easeInOut((p - 0.64) / 0.36);
					}
				}
				targetBody = -0.8 * dip + breath * (1 - dip);
				targetHead = -0.34 * dip + b.headTarget * (1 - dip);
				// Counter-balance long pale-azure tail gracefully high during forward pitch
				targetTail = -0.5 * (1 - dip) - 0.38 * dip;
			} else if (b.action === "hop") {
				const h = easeInOut(p);
				b.u = b.hopFromU + (b.hopToU - b.hopFromU) * h;
				b.v = b.hopFromV + (b.hopToV - b.hopFromV) * h;
				const arc = Math.sin(p * Math.PI);
				b.hopLift = arc * 0.011 * frames.fh;
				targetBody = -0.22 * arc;
				targetHead = 0.1 * arc;
				targetTail = -0.56 - 0.16 * arc;
			}

			// Brisk responsive avian joint easing (birds snap their heads crisply!)
			const bodyRate = Math.min(1, dt * 13);
			const headRate = Math.min(1, dt * 18);
			const tailRate = Math.min(1, dt * 11);
			b.bodyPitch += (targetBody - b.bodyPitch) * bodyRate;
			b.headPitch += (targetHead - b.headPitch) * headRate;
			b.tailPitch += (targetTail + b.tailBobOffset - b.tailPitch) * tailRate;

			if (b.actionAge >= b.actionDur) {
				if (b.action === "hop") {
					b.u = b.hopToU;
					b.v = b.hopToV;
					b.hopLift = 0;
					b.tailBobVel -= 2.2; // crisp upward-then-settle magpie landing tail-bob!
				}
				chooseNextAction(b, other);
			}
		}

		updateScreenCoords();
	}

	updateScreenCoords();

	return {
		birds,
		prints,
		puffs,
		get frames() {
			return frames;
		},
		resize(width: number, height: number) {
			frames = computeNormalizedFrames(width, height);
			updateScreenCoords();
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
