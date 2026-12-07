// Wind profile selected from scripts/fit-tiantan-snow.py on NVIDIA Tesla T4.
export const snowProfile = {
	near: {
		grid: 33.6419,
		density: 0.0327,
		radius: 0.0645,
		opacity: 0.4071,
		fall: 0.163,
		drift: 0.0391,
		surge: 0.0672,
		stretch: 0.2841,
	},
	middle: {
		grid: 70.8628,
		density: 0.042,
		radius: 0.071,
		opacity: 0.2963,
		fall: 0.0696,
		drift: 0.0208,
		surge: 0.0469,
		stretch: 0.5453,
	},
} as const;

export const snowPigment = [253, 254, 254] as const;
