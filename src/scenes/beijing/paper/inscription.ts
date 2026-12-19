// Museum scroll inscription ("题款") and carved cinnabar seal ("白文朱印") painted directly
// onto Beijing's Xuan paper layer so calligraphy, seal paste, and landscape unify as one scroll.
import { copy } from "../../../config/copy.ts";
import { seededRandom } from "../../../drawing/canvas.ts";

const TITLE_FONT = '"Scene Title", "Kaiti SC", "STKaiti", "KaiTi", serif';
const POEM_FONT =
	'"Scene Poem", "Kaiti SC", "STKaiti", "KaiTi", "FangSong", serif';
const SEAL_FONT =
	'"Kaiti SC", "STKaiti", "KaiTi", "FangSong", "Noto Serif CJK SC", "Scene Title", serif';

// Subtle vertical optical advance ratios for Chinese scroll calligraphy ("疏可走马，密不透风"):
// pulls compact/thin glyphs (especially "一" in the date signature) together while giving
// dense rain-radical glyphs ("雪", "霁") a touch more vertical breathing room.
const OPTICAL_HEIGHT: Readonly<Record<string, number>> = {
	一: 0.44,
	天: 0.96,
	坛: 0.98,
	雪: 1.07,
	霁: 1.08,
	霜: 1.04,
};

function drawVerticalColumn(
	ctx: CanvasRenderingContext2D,
	text: string,
	cx: number,
	topY: number,
	fontSize: number,
	step: number,
	font: string,
	color: string,
	alpha: number,
	bleedAlpha = 0,
	optical = false,
): number {
	ctx.font = `400 ${fontSize}px ${font}`;
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	const chars = [...text];
	const baseGap = step - fontSize;
	let cursor = topY;
	for (let i = 0; i < chars.length; i++) {
		const ch = chars[i];
		const hFactor = optical ? (OPTICAL_HEIGHT[ch] ?? 1) : 1;
		const cy = optical
			? cursor + fontSize * hFactor * 0.52
			: topY + fontSize * 0.52 + i * step;
		if (bleedAlpha > 0) {
			ctx.fillStyle = color;
			ctx.globalAlpha = bleedAlpha;
			ctx.fillText(ch, cx + fontSize * 0.018, cy + fontSize * 0.012);
			ctx.fillText(ch, cx - fontSize * 0.015, cy - fontSize * 0.01);
		}
		ctx.fillStyle = color;
		ctx.globalAlpha = alpha;
		ctx.fillText(ch, cx, cy);
		cursor += fontSize * hFactor + (i < chars.length - 1 ? baseGap : 0);
	}
	return cursor;
}

function drawCarvedSeal(
	ctx: CanvasRenderingContext2D,
	chars: readonly string[],
	cx: number,
	topY: number,
	sealW: number,
	sealH: number,
	paperTone: string,
) {
	const rand = seededRandom(3014);
	const cy = topY + sealH * 0.5;
	ctx.save();
	ctx.translate(cx, cy);
	ctx.rotate((-2.8 * Math.PI) / 180);

	// 1. Delicate outer hairline border ("双边朱印框") impressed into Xuan paper.
	const ox = -sealW * 0.5;
	const oy = -sealH * 0.5;
	ctx.globalCompositeOperation = "multiply";
	ctx.strokeStyle = "#964234";
	ctx.globalAlpha = 0.54;
	ctx.lineWidth = Math.max(0.85, sealW * 0.042);
	ctx.strokeRect(
		ox - sealW * 0.11,
		oy - sealW * 0.11,
		sealW * 1.22,
		sealH + sealW * 0.22,
	);

	// 2. Main cinnabar vermilion stamp body ("印泥实体") with subtle organic edge jitter.
	ctx.fillStyle = "#964234";
	ctx.globalAlpha = 0.87;
	ctx.beginPath();
	ctx.roundRect(ox, oy, sealW, sealH, Math.max(0.8, sealW * 0.04));
	ctx.fill();

	// Slightly deeper outer rim where seal paste pools along the carved stone lip.
	ctx.strokeStyle = "#8a382b";
	ctx.globalAlpha = 0.72;
	ctx.lineWidth = Math.max(1.1, sealW * 0.065);
	ctx.strokeRect(ox + 0.5, oy + 0.5, sealW - 1, sealH - 1);

	// 3. Carved stone micro-chips ("残边破角") & dry-paste paper specks ("飞白露纸").
	ctx.globalCompositeOperation = "source-over";
	ctx.fillStyle = paperTone;
	for (let i = 0; i < 16; i++) {
		const edge = i % 4;
		let ex = ox;
		let ey = oy;
		if (edge === 0) {
			ex = ox + rand() * sealW;
			ey = oy + (rand() - 0.35) * sealW * 0.09;
		} else if (edge === 1) {
			ex = ox + rand() * sealW;
			ey = oy + sealH + (rand() - 0.65) * sealW * 0.09;
		} else if (edge === 2) {
			ex = ox + (rand() - 0.35) * sealW * 0.09;
			ey = oy + rand() * sealH;
		} else {
			ex = ox + sealW + (rand() - 0.65) * sealW * 0.09;
			ey = oy + rand() * sealH;
		}
		ctx.globalAlpha = 0.28 + rand() * 0.38;
		ctx.fillRect(ex, ey, 0.7 + rand() * 1.5, 0.7 + rand() * 1.4);
	}
	for (let i = 0; i < 24; i++) {
		const sx = ox + (0.08 + rand() * 0.84) * sealW;
		const sy = oy + (0.06 + rand() * 0.88) * sealH;
		ctx.globalAlpha = 0.12 + rand() * 0.22;
		ctx.fillRect(sx, sy, 0.6 + rand() * 1.2, 0.5 + rand() * 1.0);
	}

	// 4. Intaglio white characters ("雪 / 霁") recessed into the cinnabar stone.
	const glyphSize = sealW * 0.64;
	ctx.font = `400 ${glyphSize}px ${SEAL_FONT}`;
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.fillStyle = "#eee7d7";
	ctx.globalAlpha = 0.93;
	for (let i = 0; i < chars.length; i++) {
		const gy =
			oy +
			sealH *
				(chars.length === 2
					? i === 0
						? 0.3
						: 0.72
					: (i + 0.5) / chars.length);
		ctx.fillText(chars[i], 0, gy);
	}
	ctx.restore();
}

export function paintBeijingInscription(
	ctx: CanvasRenderingContext2D,
	W: number,
	H: number,
	portrait: boolean,
) {
	const info = copy.scenes.beijing;
	const aspect = W / Math.max(1, H);
	const ultrawide = !portrait && aspect >= 1.9;
	const shortLandscape = !portrait && H < 540;
	// Smoothly preserve scroll legibility on near-square windows where logical W=1600 shrinks on screen.
	const tallT = !portrait ? Math.max(0, Math.min(1, (1.35 - aspect) / 0.5)) : 0;
	const tallScale = 1 + tallT * 0.72;

	const rightEdge = W * (ultrawide ? 0.935 : 0.91);
	const topY = H * (portrait || ultrawide || shortLandscape ? 0.08 : 0.11);

	const titleSize = portrait
		? W * 0.072
		: (ultrawide ? 38 : shortLandscape ? 36 : 46) * tallScale;
	const poemSize = portrait
		? W * 0.028
		: (shortLandscape ? 14 : 16.5) * tallScale;
	const sigSize = portrait ? W * 0.022 : 11.5 * tallScale;
	const gap = portrait ? W * 0.026 : (ultrawide ? 17 : 20) * tallScale;

	const titleStep = titleSize * 1.18;
	const poemStep = poemSize * 1.26;
	const poemColGap = poemSize * 1.95;
	const sigStep = sigSize * 1.22;

	// Column centers arranged right-to-left in traditional Chinese scroll order:
	// [Title] -> [Poem Line 1] -> [Poem Line 2] -> [Signature + Carved Seal]
	const titleX = rightEdge - titleSize * 0.52;
	const poemRightX = titleX - titleSize * 0.52 - gap - poemSize * 0.5;
	const poemLeftX = poemRightX - poemColGap;
	const sigX = poemLeftX - poemSize * 0.5 - gap - sigSize * 0.5;

	ctx.save();
	ctx.globalCompositeOperation = "multiply";

	// 1. Main calligraphic title ("天坛雪霁") in rich pine-soot ink with delicate Xuan fiber bleed.
	drawVerticalColumn(
		ctx,
		info.title,
		titleX,
		topY,
		titleSize,
		titleStep,
		TITLE_FONT,
		"#252829",
		0.9,
		0.1,
		true,
	);

	// 2. Vertical couplet ("古柏含霜静 / 祈年带雪明") in softer winter-ash ink.
	const poemTop = topY + (portrait ? 8 : 6);
	if (info.poem[0]) {
		drawVerticalColumn(
			ctx,
			info.poem[0],
			poemRightX,
			poemTop,
			poemSize,
			poemStep,
			POEM_FONT,
			"#484d46",
			0.86,
			0,
			true,
		);
	}
	if (info.poem[1]) {
		drawVerticalColumn(
			ctx,
			info.poem[1],
			poemLeftX,
			poemTop,
			poemSize,
			poemStep,
			POEM_FONT,
			"#484d46",
			0.86,
			0,
			true,
		);
	}

	// 3. Signature ("三零一四") in light dry ink, leading down into the vermilion seal.
	const sigTop = topY + (portrait ? 14 : 10);
	const sigBottom = drawVerticalColumn(
		ctx,
		copy.site.signature,
		sigX,
		sigTop,
		sigSize,
		sigStep,
		POEM_FONT,
		"#64675c",
		0.82,
		0,
		true,
	);

	// 4. Carved stone cinnabar seal ("雪霁") anchored below signature.
	const sealW = portrait ? W * 0.044 : 25 * tallScale;
	const sealH = sealW * 1.62;
	const sealTop = sigBottom + (portrait ? 14 : 10) * tallScale;
	drawCarvedSeal(ctx, info.seal, sigX, sealTop, sealW, sealH, "#e6e6e4");

	ctx.restore();
}
