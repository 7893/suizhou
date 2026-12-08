import assert from "node:assert/strict";
import test from "node:test";
import {
	getMagpieClips,
	MAGPIE_SLOT_STYLES,
	MAGPIE_SLOTS,
} from "../src/scenes/beijing/magpie/clips.ts";
import { createMagpieSimulation } from "../src/scenes/beijing/magpie/sim.ts";

test("Black-and-White Double Magpies emerge onto cypress boughs, calmly forage, and bound-fly into distant trees", () => {
	assert.equal(MAGPIE_SLOT_STYLES.length, MAGPIE_SLOTS);
	const clips = getMagpieClips();
	for (const name of [
		"perch_idle",
		"drop_land",
		"calm_stand",
		"hop_step",
		"hop_turn",
		"peck_calm",
		"flap_burst",
		"bound_glide",
	]) {
		assert(clips[name].frameCount >= 10, `clip ${name} decoded`);
		assert(clips[name].data.every(Number.isFinite));
	}

	const sim = createMagpieSimulation(9182);
	sim.resize(1440, 900);

	const phasesSeen = new Set();
	const clipsSeen = new Set();
	let sawPrint = false;
	let sawPuff = false;

	for (let step = 0; step < 960; step++) {
		sim.advanceTo(step * 0.05); // 48 seconds full cycle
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
		"emerge",
		"perched",
		"dropping",
		"on_slope",
		"departing",
	]) {
		assert(phasesSeen.has(p), `expected visit phase ${p}`);
	}
	assert(
		clipsSeen.has("perch_idle") &&
			clipsSeen.has("drop_land") &&
			clipsSeen.has("calm_stand") &&
			clipsSeen.has("flap_burst") &&
			clipsSeen.has("bound_glide"),
	);
	assert(sawPrint, "hops or departures should leave fading snow claw prints");
	assert(sawPuff, "bough jumps, landings, or pecks should kick up snow puffs");

	sim.resize(390, 844);
	sim.advanceTo(48.05);
	for (const b of sim.birds) {
		assert(Number.isFinite(b.screenX) && Number.isFinite(b.screenY));
	}
});
