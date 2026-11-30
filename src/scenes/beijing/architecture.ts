import type { Brush, Points } from "../../drawing/types.ts";
import {
	charcoal,
	dryStroke,
	indigoShadow,
	inkWashEllipse,
	paintSnowPillow,
	palaceRed,
	slateInk,
	smoothPoints,
	snowWhite,
	taperStroke,
	warmOchre,
} from "./ink-brush.ts";

/**
 * Traditional Beijing upturned hip-and-gable roof (歇山顶飞檐) with shadowed eave underside,
 * subtle tile ribbing, snow blanket along the upper slope, and suggested ridge finials (吻兽).
 */
export function paintSweptRoof(
	tools: Brush,
	x: number,
	eaveY: number,
	width: number,
	rise: number,
	strength: number,
	snowCover = 0.85,
) {
	const { ctx, between } = tools;
	const left = x - width * 0.52;
	const right = x + width * 0.52;
	const ridgeL = x - width * 0.27;
	const ridgeR = x + width * 0.27;
	const ridgeY = eaveY - rise;
	const flare = rise * 0.24;

	const roof = new Path2D();
	roof.moveTo(left, eaveY - flare);
	roof.quadraticCurveTo(x - width * 0.36, eaveY - rise * 0.12, ridgeL, ridgeY);
	roof.quadraticCurveTo(x, ridgeY + rise * 0.055, ridgeR, ridgeY);
	roof.quadraticCurveTo(
		x + width * 0.36,
		eaveY - rise * 0.12,
		right,
		eaveY - flare,
	);
	roof.quadraticCurveTo(
		x + width * 0.24,
		eaveY + rise * 0.14,
		x,
		eaveY + rise * 0.12,
	);
	roof.quadraticCurveTo(
		x - width * 0.24,
		eaveY + rise * 0.14,
		left,
		eaveY - flare,
	);
	roof.closePath();

	// Shadow directly beneath eave overhang
	const shadow = ctx.createLinearGradient(0, eaveY, 0, eaveY + rise * 0.45);
	shadow.addColorStop(0, charcoal(strength * 0.54));
	shadow.addColorStop(0.5, charcoal(strength * 0.16));
	shadow.addColorStop(1, charcoal(0));
	ctx.fillStyle = shadow;
	ctx.fillRect(x - width * 0.42, eaveY + rise * 0.02, width * 0.84, rise * 0.4);

	ctx.save();
	ctx.clip(roof);
	const tileGrad = ctx.createLinearGradient(x, ridgeY, x, eaveY + rise * 0.16);
	tileGrad.addColorStop(0, slateInk(strength * 0.34));
	tileGrad.addColorStop(0.52, charcoal(strength * 0.64));
	tileGrad.addColorStop(1, charcoal(strength * 0.82));
	ctx.fillStyle = tileGrad;
	ctx.fill(roof);

	// Radiating tile ribs (瓦垄)
	const ribCount = Math.max(8, Math.floor(width * 0.18));
	for (let i = 0; i < ribCount; i++) {
		const t = (i + 0.5) / ribCount;
		const topX = ridgeL + (ridgeR - ridgeL) * t;
		const botX = left + width * 0.05 + width * 0.9 * t;
		ctx.strokeStyle = charcoal(strength * between(0.12, 0.28));
		ctx.lineWidth = Math.max(0.42, width * 0.0042);
		ctx.beginPath();
		ctx.moveTo(topX, ridgeY);
		ctx.quadraticCurveTo(
			(topX + botX) * 0.5,
			(ridgeY + eaveY) * 0.52,
			botX,
			eaveY + rise * 0.12,
		);
		ctx.stroke();
	}

	// Snow blanket resting across upper roof slope
	if (snowCover > 0) {
		const snowSlope = new Path2D();
		snowSlope.moveTo(left + width * 0.04, eaveY - flare * 0.72);
		snowSlope.quadraticCurveTo(
			x - width * 0.35,
			eaveY - rise * 0.14,
			ridgeL,
			ridgeY,
		);
		snowSlope.quadraticCurveTo(x, ridgeY + rise * 0.055, ridgeR, ridgeY);
		snowSlope.quadraticCurveTo(
			x + width * 0.35,
			eaveY - rise * 0.14,
			right - width * 0.04,
			eaveY - flare * 0.72,
		);
		const lowerSnowY = ridgeY + rise * (0.58 + snowCover * 0.22);
		snowSlope.quadraticCurveTo(
			x + width * 0.22,
			lowerSnowY + rise * 0.06,
			x,
			lowerSnowY - rise * 0.03,
		);
		snowSlope.quadraticCurveTo(
			x - width * 0.22,
			lowerSnowY + rise * 0.07,
			left + width * 0.04,
			eaveY - flare * 0.72,
		);
		snowSlope.closePath();

		const snowGrad = ctx.createLinearGradient(
			x,
			ridgeY,
			x,
			lowerSnowY + rise * 0.1,
		);
		snowGrad.addColorStop(0, snowWhite(0.95 * snowCover));
		snowGrad.addColorStop(0.75, snowWhite(0.84 * snowCover));
		snowGrad.addColorStop(1, "rgba(222,224,218,0.16)");
		ctx.fillStyle = snowGrad;
		ctx.fill(snowSlope);
	}
	ctx.restore();

	// Calligraphic upturned eave line (飞檐浓墨)
	taperStroke(
		tools,
		smoothPoints(
			[
				[left - width * 0.015, eaveY - flare * 1.08],
				[x - width * 0.32, eaveY + rise * 0.05],
				[x, eaveY + rise * 0.11],
				[x + width * 0.32, eaveY + rise * 0.05],
				[right + width * 0.015, eaveY - flare * 1.08],
			],
			4,
		),
		Math.max(0.85, width * 0.012),
		Math.max(0.85, width * 0.012),
		charcoal(strength * 0.84),
		0.08,
	);

	// Main roof ridge beam (正脊) + finial ticks + soft snow crest
	taperStroke(
		tools,
		[
			[ridgeL - width * 0.01, ridgeY - rise * 0.04],
			[x, ridgeY + rise * 0.03],
			[ridgeR + width * 0.01, ridgeY - rise * 0.04],
		],
		Math.max(0.75, width * 0.01),
		Math.max(0.75, width * 0.01),
		charcoal(strength * 0.72),
		0.05,
	);
	for (const rx of [ridgeL, ridgeR]) {
		ctx.fillStyle = charcoal(strength * 0.72);
		ctx.fillRect(
			rx - width * 0.007,
			ridgeY - rise * 0.13,
			width * 0.014,
			rise * 0.12,
		);
	}
	if (snowCover > 0.3) {
		paintSnowPillow(
			tools,
			[
				[ridgeL + width * 0.01, ridgeY - rise * 0.02],
				[x, ridgeY + rise * 0.02],
				[ridgeR - width * 0.01, ridgeY - rise * 0.02],
			],
			Math.max(1.4, rise * 0.14),
			0.9 * snowCover,
			0.1,
		);
	}
}

/**
 * Painterly receding Old Beijing city wall (古城垣) softly dissolving into winter mist,
 * with weathered brick wash and hand-brushed snow-capped crenellations.
 */
export function paintCityWall(
	tools: Brush,
	spec: {
		x0: number;
		y0: number;
		h0: number;
		x1: number;
		y1: number;
		h1: number;
		strength: number;
		fadeStart?: number;
		fadeEndSide?: "left" | "right";
	},
) {
	const { ctx, between } = tools;
	const {
		x0,
		y0,
		h0,
		x1,
		y1,
		h1,
		strength,
		fadeStart = 0.55,
		fadeEndSide = "left",
	} = spec;

	const wall = new Path2D();
	wall.moveTo(x0, y0);
	wall.lineTo(x1, y1);
	wall.lineTo(x1, y1 + h1);
	wall.lineTo(x0, y0 + h0);
	wall.closePath();

	ctx.save();
	ctx.clip(wall);

	const minY = Math.min(y0, y1);
	const maxY = Math.max(y0 + h0, y1 + h1);
	const wallGrad = ctx.createLinearGradient(0, minY, 0, maxY);
	wallGrad.addColorStop(0, slateInk(strength * 0.58));
	wallGrad.addColorStop(0.26, slateInk(strength * 0.44));
	wallGrad.addColorStop(0.7, indigoShadow(strength * 0.24));
	wallGrad.addColorStop(1, "rgba(110,120,122,0)");
	ctx.fillStyle = wallGrad;
	ctx.fill(wall);

	// Soft weathered masonry dry-brush strokes
	const span = Math.hypot(x1 - x0, y1 - y0);
	const brickStrokes = Math.floor(span * 0.38);
	for (let i = 0; i < brickStrokes; i++) {
		const t = between(0.02, 0.98);
		const q = between(0.08, 0.85);
		const topX = x0 + (x1 - x0) * t;
		const topY = y0 + (y1 - y0) * t;
		const h = h0 + (h1 - h0) * t;
		const bx = topX;
		const by = topY + h * q;
		const len = between(6, 20) * (0.5 + 0.5 * (h / Math.max(h0, h1)));
		const dx = ((x1 - x0) / span) * len;
		const dy = ((y1 - y0) / span) * len;
		dryStroke(
			tools,
			[
				[bx, by],
				[bx + dx, by + dy],
			],
			between(0.6, 1.3),
			strength * between(0.07, 0.2) * (1 - q * 0.5),
			charcoal,
			2,
		);
	}
	ctx.restore();

	// Softly brushed parapet & weathered snow-capped merlons (subtle, not mechanical saw-teeth)
	const parapetPts: Points = [
		[x0, y0 + 0.5],
		[(x0 + x1) * 0.5, (y0 + y1) * 0.5 + 0.5],
		[x1, y1 + 0.5],
	];
	dryStroke(tools, parapetPts, 1.8, strength * 0.48, slateInk, 3);

	const battlementCount = Math.max(7, Math.floor(span / 17));
	for (let i = 0; i < battlementCount; i++) {
		const t0 = i / battlementCount;
		const t1 = (i + 0.56) / battlementCount;
		const h = h0 + (h1 - h0) * t0;
		const merlonH = Math.max(1.8, h * 0.115) * between(0.86, 1.12);
		const mx0 = x0 + (x1 - x0) * t0;
		const my0 = y0 + (y1 - y0) * t0;
		const mx1 = x0 + (x1 - x0) * t1;
		const my1 = y0 + (y1 - y0) * t1;

		const distFromClear = fadeEndSide === "left" ? 1 - t0 : t0;
		const vis =
			distFromClear > fadeStart
				? Math.max(0, 1 - (distFromClear - fadeStart) / (1 - fadeStart))
				: 1;
		if (vis <= 0.05) continue;

		ctx.fillStyle = slateInk(strength * 0.5 * vis * between(0.8, 1.08));
		ctx.beginPath();
		ctx.moveTo(mx0, my0 + 0.5);
		ctx.lineTo(mx0 + 0.4, my0 - merlonH);
		ctx.lineTo(mx1 - 0.4, my1 - merlonH);
		ctx.lineTo(mx1, my1 + 0.5);
		ctx.closePath();
		ctx.fill();

		ctx.fillStyle = snowWhite(0.85 * vis);
		ctx.fillRect(
			Math.min(mx0, mx1),
			Math.min(my0, my1) - merlonH - Math.max(1.0, merlonH * 0.3),
			Math.abs(mx1 - mx0),
			Math.max(1.2, merlonH * 0.36),
		);
	}

	// Dissolve far end of wall smoothly into winter fog
	ctx.save();
	ctx.globalCompositeOperation = "destination-out";
	const gradX0 =
		fadeEndSide === "left"
			? x0 + (x1 - x0) * (1 - fadeStart)
			: x0 + (x1 - x0) * fadeStart;
	const gradX1 = fadeEndSide === "left" ? x0 : x1;
	const fade = ctx.createLinearGradient(gradX0, 0, gradX1, 0);
	fade.addColorStop(0, "rgba(0,0,0,0)");
	fade.addColorStop(1, "rgba(0,0,0,0.96)");
	ctx.fillStyle = fade;
	const minX = Math.min(x0, x1) - 10;
	const maxX = Math.max(x0, x1) + 10;
	ctx.fillRect(minX, minY - 24, maxX - minX, maxY - minY + 40);
	ctx.restore();
}

/**
 * Dignified Beijing double-eaved Gate Tower (重檐歇山城楼) on a battered stone platform,
 * with ink-tempered palace vermilion walls (淡朱墙) and snow-laden sweeping eaves.
 */
export function paintGateTower(
	tools: Brush,
	x: number,
	footY: number,
	width: number,
	strength = 0.84,
) {
	const { ctx, between } = tools;
	const platformH = width * 0.25;
	const platformTopY = footY - platformH;

	const baseW = width * 1.18;
	const topW = width * 1.04;
	const terrace = new Path2D();
	terrace.moveTo(x - topW * 0.5, platformTopY);
	terrace.lineTo(x + topW * 0.5, platformTopY);
	terrace.lineTo(x + baseW * 0.5, footY + width * 0.04);
	terrace.lineTo(x - baseW * 0.5, footY + width * 0.04);
	terrace.closePath();

	ctx.save();
	ctx.clip(terrace);
	const stoneGrad = ctx.createLinearGradient(
		x - baseW * 0.5,
		platformTopY,
		x + baseW * 0.5,
		footY,
	);
	stoneGrad.addColorStop(0, charcoal(strength * 0.66));
	stoneGrad.addColorStop(0.55, slateInk(strength * 0.52));
	stoneGrad.addColorStop(1, warmOchre(strength * 0.28));
	ctx.fillStyle = stoneGrad;
	ctx.fill(terrace);

	for (let i = 0; i < 34; i++) {
		const ty = platformTopY + platformH * between(0.08, 0.92);
		const tx = x + width * between(-0.52, 0.44);
		const len = width * between(0.05, 0.16);
		dryStroke(
			tools,
			[
				[tx, ty],
				[tx + len, ty + between(-0.4, 0.4)],
			],
			between(0.7, 1.4),
			strength * between(0.08, 0.2),
			charcoal,
			2,
		);
	}

	const baseFade = ctx.createLinearGradient(
		0,
		footY - platformH * 0.34,
		0,
		footY + width * 0.05,
	);
	baseFade.addColorStop(0, "rgba(242,238,228,0)");
	baseFade.addColorStop(1, "rgba(242,238,228,0.92)");
	ctx.fillStyle = baseFade;
	ctx.fillRect(
		x - baseW * 0.55,
		footY - platformH * 0.34,
		baseW * 1.1,
		platformH * 0.54,
	);
	ctx.restore();

	// Arched gateway portals (城门券洞)
	for (const [offset, archScale, alpha] of [
		[-0.27, 0.08, 0.3],
		[0, 0.122, 0.5],
		[0.27, 0.08, 0.3],
	] as const) {
		const ax = x + offset * width;
		const aw = width * archScale;
		const ah = aw * 0.92;
		const ab = footY - width * 0.015;
		ctx.fillStyle = charcoal(strength * alpha);
		ctx.beginPath();
		ctx.moveTo(ax - aw * 0.5, ab);
		ctx.lineTo(ax - aw * 0.5, ab - ah * 0.52);
		ctx.quadraticCurveTo(ax, ab - ah * 1.24, ax + aw * 0.5, ab - ah * 0.52);
		ctx.lineTo(ax + aw * 0.5, ab);
		ctx.closePath();
		ctx.fill();
	}

	// Parapet coping along terrace top
	const parapetCount = 10;
	for (let i = 0; i < parapetCount; i++) {
		const px = x - topW * 0.47 + (topW * 0.94 * i) / parapetCount;
		const pw = ((topW * 0.94) / parapetCount) * 0.6;
		const ph = Math.max(2.0, width * 0.022);
		ctx.fillStyle = slateInk(strength * 0.56);
		ctx.fillRect(px, platformTopY - ph, pw, ph + 1);
		ctx.fillStyle = snowWhite(0.88);
		ctx.fillRect(px - 0.2, platformTopY - ph - 1.3, pw + 0.4, 1.5);
	}

	// Lower timber hall & lower sweeping roof
	const lowerHallH = width * 0.172;
	const lowerHallW = width * 0.72;
	const lowerEaveY = platformTopY - lowerHallH;
	paintHallStory(tools, x, lowerEaveY, platformTopY, lowerHallW, strength);
	paintSweptRoof(
		tools,
		x,
		lowerEaveY + width * 0.012,
		width * 1.02,
		width * 0.165,
		strength * 0.94,
		0.88,
	);

	// Upper timber hall & upper sweeping roof
	const upperHallH = width * 0.122;
	const upperHallW = width * 0.52;
	const upperEaveY = lowerEaveY - width * 0.13 - upperHallH;
	paintHallStory(
		tools,
		x,
		upperEaveY,
		lowerEaveY - width * 0.11,
		upperHallW,
		strength * 0.95,
	);
	paintSweptRoof(
		tools,
		x,
		upperEaveY + width * 0.01,
		width * 0.78,
		width * 0.155,
		strength,
		0.94,
	);
}

function paintHallStory(
	tools: Brush,
	x: number,
	topY: number,
	bottomY: number,
	width: number,
	strength: number,
) {
	const { ctx } = tools;
	const h = bottomY - topY;
	const wallGrad = ctx.createLinearGradient(
		x - width * 0.5,
		topY,
		x + width * 0.5,
		bottomY,
	);
	wallGrad.addColorStop(0, palaceRed(strength * 0.52));
	wallGrad.addColorStop(0.55, palaceRed(strength * 0.4));
	wallGrad.addColorStop(1, warmOchre(strength * 0.28));
	ctx.fillStyle = wallGrad;
	ctx.fillRect(x - width * 0.5, topY, width, h);

	const eaveShadow = ctx.createLinearGradient(0, topY, 0, topY + h * 0.48);
	eaveShadow.addColorStop(0, charcoal(strength * 0.58));
	eaveShadow.addColorStop(1, charcoal(0));
	ctx.fillStyle = eaveShadow;
	ctx.fillRect(x - width * 0.5, topY, width, h * 0.48);

	for (const t of [-0.46, -0.28, -0.1, 0.1, 0.28, 0.46]) {
		const px = x + t * width;
		taperStroke(
			tools,
			[
				[px, topY + h * 0.05],
				[px, bottomY],
			],
			Math.max(1.0, width * 0.019),
			Math.max(0.95, width * 0.017),
			charcoal(strength * 0.62),
			0.05,
		);
	}
	for (const t of [-0.19, 0, 0.19]) {
		const wx = x + t * width;
		ctx.fillStyle = charcoal(strength * 0.34);
		ctx.fillRect(wx - width * 0.045, topY + h * 0.34, width * 0.09, h * 0.48);
	}
}

/**
 * Overlapping receding courtyard roofs nestled behind the city wall.
 */
export function paintCourtyardCluster(
	tools: Brush,
	roofs: readonly {
		x: number;
		y: number;
		w: number;
		strength: number;
		redWall?: boolean;
	}[],
) {
	const { ctx } = tools;
	for (const item of roofs) {
		const { x, y, w, strength, redWall = false } = item;
		const wallH = w * 0.26;
		const wallW = w * 0.78;
		const wallGrad = ctx.createLinearGradient(0, y, 0, y + wallH);
		if (redWall) {
			wallGrad.addColorStop(0, palaceRed(strength * 0.4));
			wallGrad.addColorStop(0.7, warmOchre(strength * 0.16));
			wallGrad.addColorStop(1, warmOchre(0));
		} else {
			wallGrad.addColorStop(0, slateInk(strength * 0.36));
			wallGrad.addColorStop(0.75, indigoShadow(strength * 0.14));
			wallGrad.addColorStop(1, indigoShadow(0));
		}
		ctx.fillStyle = wallGrad;
		ctx.fillRect(x - wallW * 0.5, y, wallW, wallH);
		paintSweptRoof(tools, x, y, w, w * 0.22, strength, 0.84);
	}
}

/**
 * Painterly Song-Yuan foreground craggy rocks + timeworn weathered courtyard wall (古垣叠石):
 * Hand-brushed uneven contours and softly feathered snowdrifts melting into Xuan paper.
 */
export function paintForegroundCragAndWall(
	tools: Brush,
	x: number,
	y: number,
	width: number,
	height: number,
) {
	const { ctx, between, noise } = tools;

	// --- Part A: Timeworn Weathered Old Garden Wall softly receding into mist ---
	const wallRightX = x + width * 0.68;
	const wallTop = (t: number) =>
		y - height * 0.34 - height * 0.22 * t + noise(t * 14, 3) * height * 0.025;
	const wallBot = (t: number) => y + height * 0.44 - height * 0.2 * t;

	const topPts: [number, number][] = [];
	const wallBody = new Path2D();
	for (let i = 0; i <= 24; i++) {
		const t = i / 24;
		const px = x - width * 0.06 + (wallRightX - (x - width * 0.06)) * t;
		const py = wallTop(t);
		topPts.push([px, py]);
		if (i === 0) wallBody.moveTo(px, py);
		else wallBody.lineTo(px, py);
	}
	// Softly irregular weathered end turning into snow mist
	wallBody.lineTo(wallRightX + width * 0.06, wallTop(1) + height * 0.08);
	wallBody.lineTo(wallRightX + width * 0.06, wallBot(1));
	wallBody.lineTo(x - width * 0.06, wallBot(0));
	wallBody.closePath();

	ctx.save();
	ctx.clip(wallBody);

	// Soft ink-wash weathered plaster & timeworn cinnabar patina dissolving organically rightward
	const wGrad = ctx.createLinearGradient(x, y, wallRightX + width * 0.04, y);
	wGrad.addColorStop(0, slateInk(0.46));
	wGrad.addColorStop(0.36, "rgba(116,84,72,0.28)");
	wGrad.addColorStop(0.68, indigoShadow(0.16));
	wGrad.addColorStop(0.92, indigoShadow(0.03));
	wGrad.addColorStop(1, indigoShadow(0));
	ctx.fillStyle = wGrad;
	ctx.fill(wallBody);

	// Soft shadow band under uneven tile coping (fading smoothly toward the misty right end)
	for (let i = 0; i < 12; i++) {
		const t = i / 11;
		const sx = x + (wallRightX - x) * t * 0.85;
		const sy = wallTop(t * 0.85) + height * 0.04;
		inkWashEllipse(
			ctx,
			sx,
			sy,
			width * 0.14,
			height * 0.12,
			charcoal,
			0.18 * (1 - t * 0.9),
		);
	}

	// Weathered masonry dry-brush rubbing fading naturally toward the right end
	for (let i = 0; i < 70; i++) {
		const t = between(0.02, 0.88);
		const q = between(0.12, 0.88);
		const wx = x + (wallRightX - x) * t;
		const wy = wallTop(t) + (wallBot(t) - wallTop(t)) * q;
		const len = width * between(0.02, 0.085);
		const fadeRight = Math.max(0, 1 - t * 1.08);
		dryStroke(
			tools,
			[
				[wx, wy],
				[wx + len, wy - len * 0.07 + between(-0.8, 0.8)],
			],
			between(0.9, 2.4),
			between(0.07, 0.24) * (1 - q * 0.48) * fadeRight,
			charcoal,
			3,
		);
	}
	ctx.restore();

	// Hand-brushed uneven dark tile coping + irregular feathered snow cap
	dryStroke(
		tools,
		topPts.slice(0, 19).map(([px, py]) => [px, py - height * 0.02]),
		Math.max(3.2, height * 0.065),
		0.62,
		charcoal,
		4,
	);
	paintSnowPillow(
		tools,
		topPts.slice(0, 19).map(([px, py]) => [px, py - height * 0.045]),
		Math.max(4, height * 0.11),
		0.9,
		0.13,
	);

	// --- Part B: Sculptural Song-Yuan Craggy Foreground Rocks (北宗叠石) ---
	const rocks = [
		{
			cx: x + width * 0.04,
			cy: y + height * 0.56,
			rx: width * 0.24,
			ry: height * 0.34,
			a: 0.72,
			seed: 1,
		},
		{
			cx: x + width * 0.24,
			cy: y + height * 0.46,
			rx: width * 0.32,
			ry: height * 0.48,
			a: 0.86,
			seed: 2,
		},
		{
			cx: x + width * 0.54,
			cy: y + height * 0.52,
			rx: width * 0.26,
			ry: height * 0.36,
			a: 0.78,
			seed: 3,
		},
		{
			cx: x + width * 0.82,
			cy: y + height * 0.62,
			rx: width * 0.22,
			ry: height * 0.22,
			a: 0.58,
			seed: 4,
		},
	];
	for (const r of rocks) {
		paintCraggyRock(tools, r.cx, r.cy, r.rx, r.ry, r.a, r.seed);
	}

	// Soft ink-wash snow shadow + feathered radial snow puffs merging seamlessly into the snowfield
	// (NO hard-edged white cut-out plate!)
	inkWashEllipse(
		ctx,
		x + width * 0.46,
		y + height * 0.72,
		width * 0.62,
		height * 0.2,
		indigoShadow,
		0.11,
		-0.05,
	);
	for (let i = 0; i < 6; i++) {
		const t = i / 5;
		inkWashEllipse(
			ctx,
			x + width * (0.04 + t * 0.94),
			y + height * (0.66 + Math.sin(t * Math.PI) * 0.06),
			width * between(0.14, 0.24),
			height * between(0.08, 0.14),
			snowWhite,
			between(0.65, 0.88),
			between(-0.08, 0.08),
		);
	}
}

function paintCraggyRock(
	tools: Brush,
	cx: number,
	cy: number,
	rx: number,
	ry: number,
	strength: number,
	seed: number,
) {
	const { ctx, between, noise } = tools;
	// Subdivided organic angular rock ridge (natural craggy facets, not a stiff low-poly shape)
	const upperCount = 18;
	const upperPts: [number, number][] = [];
	for (let i = 0; i <= upperCount; i++) {
		const u = i / upperCount;
		const a = Math.PI + u * Math.PI;
		const crag =
			1 +
			noise(u * 13, seed * 7) * 0.16 +
			noise(u * 31, seed * 11) * 0.06 -
			(u > 0.3 && u < 0.7 ? 0.05 : 0);
		const px = cx + Math.cos(a) * rx * crag;
		const py = cy + Math.sin(a) * ry * crag;
		upperPts.push([px, py]);
	}

	const rockPath = new Path2D();
	rockPath.moveTo(upperPts[0][0], upperPts[0][1] + ry * 0.25);
	for (const [px, py] of upperPts) rockPath.lineTo(px, py);
	rockPath.lineTo(upperPts[upperCount][0], upperPts[upperCount][1] + ry * 0.28);
	rockPath.quadraticCurveTo(
		cx,
		cy + ry * 0.45,
		upperPts[0][0],
		upperPts[0][1] + ry * 0.25,
	);
	rockPath.closePath();

	ctx.save();
	ctx.clip(rockPath);

	// Light snow-lit upper ledge grading into rich charcoal ink shadow, dissolving softly at bottom
	const g = ctx.createLinearGradient(
		cx - rx * 0.2,
		cy - ry,
		cx + rx * 0.35,
		cy + ry * 0.42,
	);
	g.addColorStop(0, snowWhite(0.84));
	g.addColorStop(0.24, slateInk(strength * 0.36));
	g.addColorStop(0.58, charcoal(strength * 0.72));
	g.addColorStop(0.86, indigoShadow(strength * 0.26));
	g.addColorStop(1, indigoShadow(0));
	ctx.fillStyle = g;
	ctx.fill(rockPath);

	// Layered ink-wash crevices & dry-brush axe-cut strokes (斧劈皴)
	for (let i = 0; i < 4; i++) {
		inkWashEllipse(
			ctx,
			cx + rx * between(-0.55, 0.45),
			cy + ry * between(-0.35, 0.2),
			rx * between(0.22, 0.45),
			ry * between(0.22, 0.42),
			charcoal,
			strength * between(0.16, 0.32),
			between(-0.5, 0.3),
		);
	}
	for (let i = 0; i < 22; i++) {
		const sx = cx + rx * between(-0.78, 0.68);
		const sy = cy + ry * between(-0.72, 0.14);
		const len = ry * between(0.22, 0.62);
		const dx = rx * between(-0.18, 0.12);
		dryStroke(
			tools,
			[
				[sx, sy],
				[sx + dx * 0.5, sy + len * 0.52],
				[sx + dx, sy + len],
			],
			between(1.6, 4.4),
			strength * between(0.14, 0.38),
			charcoal,
			4,
		);
	}

	// Soft snow-fade at rock foot so it merges naturally with snowfield
	const footFade = ctx.createLinearGradient(
		0,
		cy + ry * 0.05,
		0,
		cy + ry * 0.42,
	);
	footFade.addColorStop(0, "rgba(246,242,233,0)");
	footFade.addColorStop(1, "rgba(246,242,233,0.92)");
	ctx.fillStyle = footFade;
	ctx.fillRect(cx - rx * 1.2, cy + ry * 0.05, rx * 2.4, ry * 0.45);
	ctx.restore();

	// Broken calligraphic dry-ink contour outlining the rocky crest
	dryStroke(
		tools,
		upperPts.slice(1, upperCount),
		2.4,
		strength * 0.78,
		charcoal,
		3,
	);

	// Feathered snow cushion resting organically on the upper rock ledges
	paintSnowPillow(
		tools,
		upperPts.slice(3, upperCount - 3),
		Math.max(4, ry * 0.22),
		0.94,
		0.14,
	);
}
