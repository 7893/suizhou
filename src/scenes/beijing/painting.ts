import { createBrush } from "../../drawing/brush.ts";
import { paintingLayers } from "../../drawing/layers.ts";
import { paintPaper } from "../ink/paper.ts";
import {
	paintCityWall,
	paintCourtyardCluster,
	paintForegroundCragAndWall,
	paintGateTower,
} from "./architecture.ts";
import { paintWinterTree } from "./ink-brush.ts";
import {
	paintSnowMountain,
	paintWinterSky,
	paintWinterSun,
} from "./mountains.ts";
import { paintAncientPine } from "./pine.ts";
import { paintSnowLandscape } from "./snowfield.ts";

export function createBeijing(width: number, height: number) {
	const { layers, contexts, W, H, portrait } = paintingLayers(width, height, [
		"paper",
		"far",
		"city",
		"snow",
		"foreground",
	]);
	const unit = Math.min(W, H);

	// 1. Xuan paper ground + Song-Yuan cold winter sky wash + veiled pale winter sun
	const sunX = (portrait ? 0.27 : 0.685) * W;
	const sunY = (portrait ? 0.215 : 0.225) * H;
	const paper = createBrush(contexts.paper, 101);
	paintPaper(paper, W, H, false);
	paintWinterSky(paper, W, H, sunX, sunY);
	paintWinterSun(paper, sunX, sunY, unit * (portrait ? 0.045 : 0.036));

	// 2. Far snowy Western Hills (西山晴雪) with reserved paper-white ridges & ink-wash cliffs
	const far = createBrush(contexts.far, 241);
	if (portrait) {
		paintSnowMountain(far, {
			left: -W * 0.22,
			base: H * 0.568,
			width: W * 1.44,
			height: H * 0.205,
			strength: 0.34,
			variant: 3,
			snowDepth: 0.28,
		});
		paintSnowMountain(far, {
			left: -W * 0.28,
			base: H * 0.602,
			width: W * 1.18,
			height: H * 0.19,
			strength: 0.54,
			variant: 1,
			snowDepth: 0.26,
			withConifers: true,
		});
		paintSnowMountain(far, {
			left: W * 0.22,
			base: H * 0.618,
			width: W * 1.05,
			height: H * 0.135,
			strength: 0.42,
			variant: 2,
			snowDepth: 0.25,
			withConifers: true,
		});
	} else {
		paintSnowMountain(far, {
			left: -W * 0.06,
			base: H * 0.628,
			width: W * 1.12,
			height: H * 0.245,
			strength: 0.34,
			variant: 0,
			snowDepth: 0.29,
		});
		paintSnowMountain(far, {
			left: -W * 0.14,
			base: H * 0.652,
			width: W * 0.78,
			height: H * 0.305,
			strength: 0.58,
			variant: 1,
			snowDepth: 0.27,
			withConifers: true,
		});
		paintSnowMountain(far, {
			left: W * 0.42,
			base: H * 0.665,
			width: W * 0.72,
			height: H * 0.17,
			strength: 0.44,
			variant: 2,
			snowDepth: 0.25,
			withConifers: true,
		});
	}

	// 3. Old Beijing City Precinct: receding city wall, 3/4 gate tower, courtyard roofs & crab-claw winter woods
	const city = createBrush(contexts.city, 439);
	const gateX = (portrait ? 0.64 : 0.695) * W;
	const gateFootY = (portrait ? 0.635 : 0.688) * H;
	const gateW = (portrait ? 0.27 : 0.175) * unit;

	// Distant bare winter woods rising softly behind the courtyard roofs
	const backTreeCount = portrait ? 7 : 12;
	for (let i = 0; i < backTreeCount; i++) {
		const tx =
			W * (portrait ? 0.12 + i * 0.125 : 0.3 + i * 0.058) +
			city.between(-12, 12);
		const ty = gateFootY - H * city.between(0.02, 0.048);
		paintWinterTree(
			city,
			tx,
			ty,
			unit * city.between(0.045, 0.075),
			city.between(0.24, 0.42),
			2,
			city.between(-0.08, 0.08),
		);
	}

	// Overlapping courtyard roofs nestled behind the city wall (連綿灰瓦雪檐)
	if (portrait) {
		paintCourtyardCluster(city, [
			{ x: W * 0.22, y: H * 0.606, w: unit * 0.12, strength: 0.38 },
			{
				x: W * 0.36,
				y: H * 0.614,
				w: unit * 0.135,
				strength: 0.48,
				redWall: true,
			},
			{ x: W * 0.48, y: H * 0.62, w: unit * 0.125, strength: 0.54 },
			{
				x: W * 0.87,
				y: H * 0.612,
				w: unit * 0.15,
				strength: 0.56,
				redWall: true,
			},
		]);
		// Receding city wall wings anchoring the gate tower
		paintCityWall(city, {
			x0: W * 0.06,
			y0: H * 0.618,
			h0: H * 0.028,
			x1: gateX - gateW * 0.48,
			y1: gateFootY - gateW * 0.24,
			h1: gateW * 0.25,
			strength: 0.72,
			fadeStart: 0.45,
			fadeEndSide: "left",
		});
		paintCityWall(city, {
			x0: gateX + gateW * 0.48,
			y0: gateFootY - gateW * 0.24,
			h0: gateW * 0.25,
			x1: W * 1.05,
			y1: gateFootY - gateW * 0.27,
			h1: gateW * 0.29,
			strength: 0.76,
			fadeStart: 0.85,
			fadeEndSide: "right",
		});
	} else {
		paintCourtyardCluster(city, [
			{ x: W * 0.37, y: H * 0.648, w: unit * 0.085, strength: 0.36 },
			{
				x: W * 0.445,
				y: H * 0.654,
				w: unit * 0.105,
				strength: 0.48,
				redWall: true,
			},
			{ x: W * 0.53, y: H * 0.658, w: unit * 0.115, strength: 0.56 },
			{
				x: W * 0.59,
				y: H * 0.664,
				w: unit * 0.092,
				strength: 0.6,
				redWall: true,
			},
			{
				x: W * 0.835,
				y: H * 0.656,
				w: unit * 0.115,
				strength: 0.62,
				redWall: true,
			},
			{ x: W * 0.915, y: H * 0.662, w: unit * 0.1, strength: 0.54 },
		]);
		// Sweeping diagonal city wall receding into mist on the left, continuing cleanly off the right
		paintCityWall(city, {
			x0: W * 0.27,
			y0: H * 0.666,
			h0: H * 0.026,
			x1: gateX - gateW * 0.48,
			y1: gateFootY - gateW * 0.24,
			h1: gateW * 0.26,
			strength: 0.74,
			fadeStart: 0.42,
			fadeEndSide: "left",
		});
		paintCityWall(city, {
			x0: gateX + gateW * 0.48,
			y0: gateFootY - gateW * 0.24,
			h0: gateW * 0.26,
			x1: W * 1.03,
			y1: gateFootY - gateW * 0.28,
			h1: gateW * 0.31,
			strength: 0.8,
			fadeStart: 0.88,
			fadeEndSide: "right",
		});
	}

	// Main Beijing Gate Tower anchored solidly into the city wall
	paintGateTower(city, gateX, gateFootY, gateW, 0.86);

	// Crisp winter crab-claw trees nestled in front of the wall wings for painterly silhouette contrast
	const frontTrees = portrait
		? [
				[0.39, 0.648, 0.068, 0.52],
				[0.46, 0.652, 0.054, 0.46],
				[0.86, 0.654, 0.072, 0.56],
			]
		: [
				[0.44, 0.684, 0.065, 0.52],
				[0.495, 0.688, 0.056, 0.48],
				[0.57, 0.692, 0.068, 0.56],
				[0.825, 0.694, 0.074, 0.6],
				[0.875, 0.698, 0.058, 0.52],
			];
	for (const [tx, ty, th, alpha] of frontTrees) {
		paintWinterTree(
			city,
			W * tx,
			H * ty,
			unit * th,
			alpha,
			3,
			city.between(-0.07, 0.07),
		);
	}

	// 4. Midground sculpted snowfield, frozen moat S-curve, winter reeds + grounded foreground wall & rocks
	const snow = createBrush(contexts.snow, 683);
	paintSnowLandscape(snow, W, H, portrait);
	if (portrait) {
		paintForegroundCragAndWall(snow, -W * 0.03, H * 0.855, W * 0.58, H * 0.115);
	} else {
		paintForegroundCragAndWall(snow, -W * 0.02, H * 0.848, W * 0.31, H * 0.155);
	}

	// 5. Monumental gnarled ancient snow pine (古松) anchored onto the rocky crag
	const foreground = createBrush(contexts.foreground, 819);
	if (portrait) {
		paintAncientPine(foreground, W * 0.21, H * 0.855, unit * 0.58);
	} else {
		paintAncientPine(foreground, W * 0.135, H * 0.858, unit * 0.52);
	}

	return { layers, width, height, portrait };
}
