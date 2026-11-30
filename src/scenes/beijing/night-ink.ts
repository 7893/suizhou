import { createBrush } from "../../drawing/brush.ts";
import { paintPaper } from "../ink/paper.ts";

export const nightPigments: Readonly<Record<string, string>> = {
	"#2b2825": "#152127",
	"#aa5e42": "#79534d",
	"#2c2822": "#132026",
	"#fcf1db": "#d2d9d6",
	"#faf0dd": "#b3c1bf",
	"#51483e": "#1b292e",
	"#2d2923": "#152329",
	"#6a6354": "#425054",
	"#dbd0bb": "#7b8988",
	"#f9eed8": "#97a6a4",
};

// Short, uneven deposits soften the continuous outline of the three snowy eaves.
export const roofSnow = [
	[1020, 352, 1019, 355, 1020.5, 359, 1.75, 0.24, "#a1ada9"],
	[993, 388.7, 1004, 385.3, 1018, 384.8, 4.8, 0.16, "#9ba9a7"],
	[1027, 384.9, 1037, 385.4, 1046, 387.1, 3.7, 0.19, "#adb8b4"],
	[976, 416.7, 991, 412.7, 1011, 412.8, 4.2, 0.19, "#a5b2af"],
	[1024, 413, 1043, 412.5, 1058, 415.8, 3.8, 0.13, "#aab6b3"],
	[971, 442.2, 992, 438.9, 1007, 438.9, 4.1, 0.15, "#9eabac"],
	[1022, 438.2, 1036, 438, 1052, 439.4, 3.5, 0.18, "#a9b6b3"],
] as const;

export function snowWash(ctx: CanvasRenderingContext2D, height: number) {
	const glaze = ctx.createLinearGradient(0, 0, 0, height);
	glaze.addColorStop(0.28, "#414e54");
	glaze.addColorStop(0.51, "#6f7d7e");
	glaze.addColorStop(0.7, "#a2afac");
	glaze.addColorStop(1, "#c2cbc7");
	return glaze;
}

export function paintNightPaper(
	ctx: CanvasRenderingContext2D,
	width: number,
	height: number,
	court: number,
) {
	paintPaper(createBrush(ctx, 101), width, height, false, [
		"#424e55",
		"#283239",
	]);
	const glaze = ctx.createLinearGradient(0, 0, 0, height);
	const center = Math.min(0.88, Math.max(0.19, court));
	glaze.addColorStop(center - 0.19, "rgba(123,135,136,0)");
	glaze.addColorStop(center - 0.05, "rgba(123,135,136,0.14)");
	glaze.addColorStop(center + 0.06, "rgba(124,137,138,0.55)");
	glaze.addColorStop(1, "rgba(131,143,143,0.58)");
	ctx.fillStyle = glaze;
	ctx.fillRect(0, 0, width, height);
}
