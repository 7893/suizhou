import assert from "node:assert/strict";
import test from "node:test";
import {
	createSnowSimulation,
	MAX_SNOW_PARTICLES,
} from "../src/scenes/beijing/render/snow-sim.ts";

test("Beijing 2.5D snow stays fine-grained and physically lands on foreground ledges", () => {
	const sim = createSnowSimulation(3014);
	assert.equal(sim.particles.length, MAX_SNOW_PARTICLES);

	let settledOnLeftRocks = 0;
	let activeShedSeen = 0;
	let maxRadius = 0;

	// Step smoothly across 12 seconds on desktop 1440x900
	sim.resize(1440, 900);
	for (let step = 0; step < 240; step++) {
		sim.advanceTo(step * 0.05);
		for (const p of sim.particles) {
			assert(Number.isFinite(p.x) && Number.isFinite(p.y));
			if (p.state !== 0) {
				maxRadius = Math.max(maxRadius, p.radiusPx);
				assert(
					p.radiusPx <= 3.5,
					`flake radius ${p.radiusPx}px must stay delicate (no giant blobs)`,
				);
			}
			if (
				p.state === 2 &&
				p.layer !== 0 &&
				p.x >= 0 &&
				p.x <= 0.56 &&
				p.y >= 0.65
			) {
				settledOnLeftRocks++;
			}
			if (p.layer === 2 && p.state !== 0) {
				activeShedSeen++;
			}
		}
	}

	assert(maxRadius >= 1.5 && maxRadius <= 3.5);
	assert(
		settledOnLeftRocks > 20,
		`expected snow flakes to settle on left rocks, got ${settledOnLeftRocks}`,
	);
	assert(
		activeShedSeen > 10,
		`expected cypress bough shedding bursts, got ${activeShedSeen}`,
	);

	// Verify mobile portrait resize remains bounded & finite
	sim.resize(390, 844);
	for (let step = 240; step < 300; step++) {
		sim.advanceTo(step * 0.05);
		for (const p of sim.particles) {
			assert(Number.isFinite(p.x) && Number.isFinite(p.y));
			assert(Number.isFinite(p.targetY));
		}
	}
});
