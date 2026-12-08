// Whisper-light warm-neutral snowdrift contours & sunlit snow-crest across the open snowfield.
import { watercolorWash } from "../craft/watercolor.ts";

export function paintRightSnowfieldContour(
	ctx: CanvasRenderingContext2D,
	W: number,
	H: number,
	portrait: boolean,
) {
	const drifts = portrait
		? [
				{
					x: 0.78,
					y: 0.545,
					rx: 0.26,
					ry: 0.018,
					a: 0.048,
					rot: -0.04,
					s: 2101,
				},
				{
					x: 0.64,
					y: 0.645,
					rx: 0.3,
					ry: 0.022,
					a: 0.036,
					rot: 0.03,
					s: 2113,
				},
				{
					x: 0.74,
					y: 0.875,
					rx: 0.28,
					ry: 0.024,
					a: 0.034,
					rot: -0.03,
					s: 2141,
				},
			]
		: [
				{
					x: 0.86,
					y: 0.742,
					rx: 0.22,
					ry: 0.021,
					a: 0.058,
					rot: -0.04,
					s: 2203,
				},
				{
					x: 0.52,
					y: 0.865,
					rx: 0.22,
					ry: 0.028,
					a: 0.042,
					rot: 0.05,
					s: 2219,
				},
				{
					x: 0.86,
					y: 0.89,
					rx: 0.22,
					ry: 0.026,
					a: 0.04,
					rot: -0.05,
					s: 2251,
				},
				{
					x: 0.64,
					y: 0.94,
					rx: 0.25,
					ry: 0.024,
					a: 0.034,
					rot: 0.02,
					s: 2269,
				},
			];

	for (const d of drifts) {
		watercolorWash(
			ctx,
			W * d.x,
			H * d.y,
			W * d.rx,
			H * d.ry,
			"170,173,174",
			d.a,
			d.s,
			d.rot,
			9,
			0.24,
		);
	}

	watercolorWash(
		ctx,
		W * (portrait ? 0.65 : 0.68),
		H * (portrait ? 0.6 : 0.78),
		W * (portrait ? 0.34 : 0.28),
		H * 0.04,
		"253,250,244",
		0.2,
		2293,
		-0.02,
		8,
		0.22,
	);
}
