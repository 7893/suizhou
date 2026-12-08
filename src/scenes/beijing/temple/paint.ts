// Temple of Heaven (Hall of Prayer), three-tier white marble altar & cinnabar palace wall.
import type { Frame } from "../composition.ts";
import { drawingHeight, drawingWidth } from "../composition.ts";
import { paintPressureStrokes } from "../craft/brush.ts";
import type { CompiledWash } from "../craft/contour.ts";
import { compileWashes, fillWashes } from "../craft/contour.ts";
import { watercolorWash } from "../craft/watercolor.ts";
import { roofStrokes, templeWashes } from "./data.ts";

let compiledTemple: readonly CompiledWash[] | undefined;

/**
 * Pure organic shallow-jiang (浅绛) mineral watercolor washes inside existing Temple of Heaven
 * & palace wall contours (strictly source-atop, zero hard outline lines).
 */
function paintTempleSoftWashes(ctx: CanvasRenderingContext2D) {
	ctx.save();
	ctx.globalCompositeOperation = "source-atop";
	ctx.globalAlpha = 1;

	// Triple glazed blue-slate eaves ("花青" mineral wash pooling beneath snow rims)
	watercolorWash(ctx, 1020, 392, 46, 11, "32,56,82", 0.33, 1011, 0, 5, 0.2);
	watercolorWash(ctx, 1020, 422, 62, 12, "32,56,82", 0.34, 1023, 0, 5, 0.2);
	watercolorWash(ctx, 1020, 446, 74, 13, "30,54,80", 0.35, 1037, 0, 5, 0.2);

	// Crisp warm mineral gold finial ("泥金" crowning the triple eaves)
	watercolorWash(ctx, 1020, 353, 6.5, 12, "198,154,62", 0.48, 1049, 0, 5, 0.14);

	// Weathered cinnabar & subtle aged ochre mottling ("朱磦" + "淡赭") on pavilion columns & wall
	watercolorWash(ctx, 1020, 464, 50, 14, "148,70,56", 0.19, 1061, 0, 4, 0.22);
	watercolorWash(
		ctx,
		1205,
		486,
		86,
		25,
		"146,68,54",
		0.16,
		1073,
		-0.1,
		4,
		0.26,
	);
	watercolorWash(
		ctx,
		1185,
		489,
		54,
		17,
		"134,82,58",
		0.09,
		1087,
		-0.08,
		3,
		0.28,
	);
	watercolorWash(
		ctx,
		1236,
		482,
		48,
		16,
		"152,66,52",
		0.085,
		1099,
		-0.12,
		3,
		0.28,
	);

	// Cool ink-slate coping shadow under the snow-draped red wall ridge
	watercolorWash(ctx, 1200, 461, 85, 7, "48,58,68", 0.24, 1117, -0.11, 4, 0.18);

	// Three-tier white marble circular altar ("汉白玉须弥座" clear cool-stone recessed shadows)
	watercolorWash(ctx, 1004, 480, 82, 4.2, "78,94,110", 0.24, 1129, 0, 4, 0.16);
	watercolorWash(ctx, 996, 492, 88, 4.4, "78,94,110", 0.25, 1141, 0, 4, 0.16);
	watercolorWash(ctx, 986, 505, 86, 4.8, "76,92,108", 0.23, 1153, 0, 4, 0.16);

	ctx.restore();
}

export function paintTempleLayer(ctx: CanvasRenderingContext2D, frame: Frame) {
	compiledTemple ??= compileWashes(templeWashes);
	const [x, y, width, height] = frame;
	ctx.save();
	ctx.translate(x, y);
	ctx.scale(width / drawingWidth, height / drawingHeight);
	fillWashes(ctx, compiledTemple);
	paintTempleSoftWashes(ctx);
	paintPressureStrokes(ctx, roofStrokes, "wet");
	ctx.restore();
}
