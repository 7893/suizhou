// Upper-sky winter cloud washes ("染天留雪") and luminous "雪后初晴" sun-break clearing.
import { watercolorWash } from "../craft/watercolor.ts";

export function paintSkyAtmosphere(
	ctx: CanvasRenderingContext2D,
	W: number,
	H: number,
	portrait: boolean,
) {
	const sky = ctx.createLinearGradient(0, 0, 0, H * (portrait ? 0.56 : 0.62));
	sky.addColorStop(0, "rgba(154,162,164,0.24)");
	sky.addColorStop(0.4, "rgba(182,188,189,0.11)");
	sky.addColorStop(1, "rgba(216,220,219,0)");
	ctx.fillStyle = sky;
	ctx.fillRect(0, 0, W, H * 0.64);

	watercolorWash(
		ctx,
		W * (portrait ? 0.34 : 0.28),
		H * (portrait ? 0.14 : 0.16),
		W * (portrait ? 0.56 : 0.44),
		H * (portrait ? 0.22 : 0.25),
		"152,160,160",
		0.14,
		3014,
		-0.08,
		12,
		0.28,
	);
	watercolorWash(
		ctx,
		W * (portrait ? 0.68 : 0.56),
		H * (portrait ? 0.1 : 0.12),
		W * (portrait ? 0.46 : 0.38),
		H * (portrait ? 0.17 : 0.2),
		"162,168,167",
		0.1,
		3037,
		0.05,
		11,
		0.26,
	);
	watercolorWash(
		ctx,
		W * (portrait ? 0.24 : 0.44),
		H * (portrait ? 0.3 : 0.32),
		W * (portrait ? 0.42 : 0.32),
		H * 0.16,
		"168,173,172",
		0.075,
		3061,
		-0.04,
		10,
		0.25,
	);

	// Organic luminous winter sun-break clearing ("雪后初晴") around Temple of Heaven & inscription.
	watercolorWash(
		ctx,
		W * (portrait ? 0.72 : 0.78),
		H * (portrait ? 0.34 : 0.35),
		W * (portrait ? 0.48 : 0.34),
		H * (portrait ? 0.24 : 0.32),
		"252,248,239",
		0.4,
		3089,
		-0.12,
		12,
		0.24,
	);
	watercolorWash(
		ctx,
		W * (portrait ? 0.72 : 0.77),
		H * (portrait ? 0.38 : 0.42),
		W * (portrait ? 0.32 : 0.22),
		H * (portrait ? 0.16 : 0.2),
		"254,251,244",
		0.18,
		3109,
		0.06,
		9,
		0.22,
	);
}
