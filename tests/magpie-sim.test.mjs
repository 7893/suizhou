import assert from "node:assert/strict";
import test from "node:test";
import {
	MAGPIE_HEAD_STROKES,
	MAGPIE_TAIL_STROKES,
	MAGPIE_TORSO_STROKES,
} from "../src/scenes/beijing/magpie/data.ts";
import { createMagpieSimulation } from "../src/scenes/beijing/magpie/sim.ts";

test("foraging Beijing Azure-winged Magpies peck, hop, leave fading snow prints, and stay on the snow slope", () => {
	assert(
		MAGPIE_HEAD_STROKES.length +
			MAGPIE_TORSO_STROKES.length +
			MAGPIE_TAIL_STROKES.length >=
			100,
	);

	const sim = createMagpieSimulation(8042);
	sim.resize(1440, 900);

	let sawPeck = false;
	let sawWatch = false;
	let sawHop = false;
	let sawPrint = false;
	let sawPuff = false;

	for (let step = 0; step < 600; step++) {
		sim.advanceTo(step * 0.05); // 30 seconds of live winter foraging
		const [b0, b1] = sim.birds;
		assert(Math.abs(b0.u - b1.u) >= 0.02, "magpies maintain natural spacing");
		for (const b of sim.birds) {
			assert(Number.isFinite(b.screenX) && Number.isFinite(b.screenY));
			assert(b.u >= b.uMin - 0.002 && b.u <= b.uMax + 0.002);
			assert(b.v >= 0.82 && b.v <= 0.9);
			if (b.action === "peck") sawPeck = true;
			if (b.action === "watch") sawWatch = true;
			if (b.action === "hop") sawHop = true;
		}
		if (sim.prints.length > 0) sawPrint = true;
		if (sim.puffs.length > 0) sawPuff = true;
	}

	assert(sawPeck, "magpies should peck snow");
	assert(sawWatch, "magpies should watch curiously");
	assert(sawHop, "magpies should occasionally hop on snow");
	assert(sawPrint, "snow hops should leave fading footprints");
	assert(sawPuff, "snow pecks should kick up fine snow dust puffs");

	// Verify mobile portrait resize remains finite
	sim.resize(390, 844);
	sim.advanceTo(30.05);
	for (const b of sim.birds) {
		assert(Number.isFinite(b.screenX) && Number.isFinite(b.screenY));
	}
});
