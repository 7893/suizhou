import type { Brush, Points } from "../../drawing/types.ts";

const trunk: Points = [
	[0, 0],
	[-0.025, -0.16],
	[-0.085, -0.29],
	[-0.066, -0.43],
	[-0.111, -0.57],
	[-0.08, -0.7],
	[-0.015, -0.84],
	[0.054, -0.94],
];

const boughs = [
	{ root: 3, elbow: [0.075, -0.5], end: [0.37, -0.58], weight: 0.81 },
	{ root: 4, elbow: [-0.235, -0.615], end: [-0.45, -0.665], weight: 0.73 },
	{ root: 5, elbow: [0.05, -0.71], end: [0.312, -0.762], weight: 0.76 },
	{ root: 6, elbow: [-0.175, -0.875], end: [-0.31, -0.903], weight: 0.67 },
	{ root: 6, elbow: [0.137, -0.882], end: [0.228, -0.937], weight: 0.64 },
	{ root: 7, elbow: [0.098, -0.977], end: [0.146, -0.998], weight: 0.7 },
] as const;

export function paintPine(
	tools: Brush,
	x: number,
	foot: number,
	height: number,
) {
	const { ctx, between, brush, ink, line, noise } = tools;
	const point = ([dx, dy]: readonly number[]) => [
		x + dx * height,
		foot + dy * height,
	];
	const spine = trunk.map(point);
	const edge = (side: number) =>
		spine.map(([px, py], i) => {
			const before = spine[Math.max(0, i - 1)];
			const after = spine[Math.min(i + 1, spine.length - 1)];
			const dx = after[0] - before[0];
			const dy = after[1] - before[1];
			const pressure =
				(0.019 * (1 - i / spine.length) ** 1.6 + 0.0012) * height;
			const width =
				(pressure * side * between(0.78, 1.19)) / Math.hypot(dx, dy);
			return [px - dy * width, py + dx * width];
		});
	const contour = [...edge(1), ...edge(-1).reverse()];
	ctx.beginPath();
	ctx.moveTo(contour[0][0], contour[0][1]);
	for (let i = 1; i < contour.length; i++) {
		const [px, py] = contour[i - 1];
		const [nx, ny] = contour[i];
		ctx.quadraticCurveTo(px, py, (px + nx) * 0.5, (py + ny) * 0.5);
	}
	ctx.closePath();
	const wash = ctx.createLinearGradient(
		x - height * 0.17,
		foot,
		x + height * 0.14,
		foot - height,
	);
	wash.addColorStop(0, ink(0.69));
	wash.addColorStop(0.49, ink(0.57));
	wash.addColorStop(1, ink(0.42));
	ctx.fillStyle = wash;
	ctx.fill();
	for (let i = 0; i < 108; i++) {
		const segment = Math.floor(between(0, spine.length - 1));
		const [ax, ay] = spine[segment];
		const [bx, by] = spine[segment + 1];
		const t = between(0, 0.95);
		const px =
			ax + (bx - ax) * t + height * between(-0.012, 0.012) * (1 - segment / 8);
		const py = ay + (by - ay) * t;
		const length = height * between(0.006, 0.032);
		brush(
			[
				[px, py],
				[px - length * 0.2, py - length * 0.57],
				[px, py - length],
			],
			between(0.1, 0.29),
			0.83,
		);
	}
	for (const { root, elbow, end, weight } of boughs) {
		const start = spine[root];
		const middle = point(elbow);
		const tip = point(end);
		brush([start, middle, tip], weight * 0.62, height * weight * 0.009);
		line(
			[
				[middle[0], middle[1] - height * 0.01],
				[(middle[0] + tip[0]) / 2, (middle[1] + tip[1]) / 2 - height * 0.01],
				[tip[0], tip[1] - height * 0.008],
			],
			"rgba(245,242,229,0.77)",
			height * 0.008,
		);
		for (let tuft = 0; tuft < 15; tuft++) {
			const t = between(0.22, 1.23);
			const px = middle[0] + (tip[0] - middle[0]) * t;
			const py = middle[1] + (tip[1] - middle[1]) * t;
			const dy =
				height * between(0.014, 0.078) + noise(t * 16, root) * height * 0.026;
			const dx = height * between(-0.056, 0.052);
			brush(
				[
					[px, py],
					[px + dx * 0.4, py - dy * 0.68],
					[px + dx, py - dy],
				],
				weight * 0.39,
				height * 0.0032,
			);
			for (let needle = 0; needle < 24; needle++) {
				const a = between(-2.89, -0.16);
				const r = height * between(0.021, 0.073);
				const spread = height * between(-0.031, 0.035);
				const nx = px + dx + spread;
				const ny = py - dy + Math.abs(spread) * 0.37;
				line(
					[
						[nx, ny],
						[nx + Math.cos(a) * r, ny + Math.sin(a) * r * 0.44],
					],
					ink(weight * between(0.16, 0.55)),
					between(0.5, 1.1),
				);
			}
			if (tuft % 4 === 0) {
				ctx.fillStyle = "rgba(244,241,229,0.65)";
				ctx.beginPath();
				ctx.ellipse(
					px + dx,
					py - dy - height * 0.009,
					height * 0.042,
					height * 0.008,
					-0.12,
					0,
					Math.PI * 2,
				);
				ctx.fill();
			}
		}
	}
	for (const reach of [-0.16, -0.073, 0.085, 0.15]) {
		brush(
			[
				[x, foot - height * 0.039],
				[x + height * reach * 0.34, foot - height * 0.008],
				[x + height * reach, foot + height * 0.015],
			],
			0.33,
			height * 0.009,
		);
	}
}
