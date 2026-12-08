import assert from "node:assert/strict";
import test from "node:test";
import {
	getMagpieClips,
	MAGPIE_SLOT_STYLES,
	MAGPIE_SLOTS,
} from "../src/scenes/beijing/magpie/clips.ts";
import { createMagpieSimulation } from "../src/scenes/beijing/magpie/sim.ts";

test("GPU-distilled Xieyi magpies arrive from cypress, forage naturally, and depart into distant mist", () => {
	assert.equal(MAGPIE_SLOT_STYLES.length, MAGPIE_SLOTS);
	const clips = getMagpieClips();
	for (const name of [
		"land",
		"alert",
		"peck",
		"ruffle",
		"hop",
		"takeoff",
		"fly",
	]) {
		assert(clips[name].frameCount >= 10, `clip ${name} decoded`);
		assert(clips[name].data.every(Number.isFinite));
	}

	const sim = createMagpieSimulation(9057);
	sim.resize(1440, 900);

	const phasesSeen = new Set();
	const clipsSeen = new Set();
	let sawPrint = false;
	let sawPuff = false;

	// Advance through 45 seconds covering arrival -> landing -> slope foraging -> takeoff -> departure -> rest
	for (let step = 0; step < 900; step++) {
		sim.advanceTo(step * 0.05);
		for (const b of sim.birds) {
			phasesSeen.add(b.phase);
			if (b.phase !== "away") {
				clipsSeen.add(b.clip);
				assert(Number.isFinite(b.screenX) && Number.isFinite(b.screenY));
				assert(b.outPose.every(Number.isFinite));
			}
		}
		if (sim.prints.length > 0) sawPrint = true;
		if (sim.puffs.length > 0) sawPuff = true;
	}

	for (const p of [
		"away",
		"approach",
		"landing",
		"on_slope",
		"takeoff",
		"departing",
	]) {
		assert(phasesSeen.has(p), `expected visit phase ${p}`);
	}
	assert(
		clipsSeen.has("land") && clipsSeen.has("alert") && clipsSeen.has("takeoff"),
	);
	assert(sawPrint, "hops or takeoffs should leave fading snow claw prints");
	assert(
		sawPuff,
		"bough liftoff, landing, pecking, or ruffling should emit snow puffs",
	);

	sim.resize(390, 844);
	sim.advanceTo(45.05);
	for (const b of sim.birds) {
		assert(Number.isFinite(b.screenX) && Number.isFinite(b.screenY));
	}
});
