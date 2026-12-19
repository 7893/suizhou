// Drawing space dimensions & spatial anchors shared across all Beijing painting modules.
export const drawingWidth = 1280;
export const drawingHeight = 720;

export type Frame = readonly [
	x: number,
	y: number,
	width: number,
	height: number,
];

export const templeAnchor = { x: 0.8, y: 0.64, foot: 0.683 };
export const landscapeHeight = { min: 0.49, max: 0.755 };

export const portraitScroll = {
	temple: { x: 0.695, y: 0.454, width: 1.94 },
	cypress: { crop: 0.14, width: 1.65 },
	distance: { top: 0.14, height: 0.51 },
};

export const winterMist = {
	distance: { height: 0.642, opacity: 0.18, glide: -0.004 },
	courtyard: { height: 0.716, opacity: 0.15, glide: 0.002 },
};

export function portraitFrames(W: number, H: number) {
	const { temple, cypress } = portraitScroll;
	const ratio = drawingHeight / drawingWidth;
	// Preserve true 16:9 proportions across layers, align far & city onto one continuous horizon,
	// and ensure the right palace wall & trees always reach past the viewport edge.
	const coverWidth = (W * (1.005 - temple.x)) / (1 - templeAnchor.x);
	const cityWidth = Math.min(W * temple.width, Math.max(H * 1.08, coverWidth));
	const cityHeight = cityWidth * ratio;
	const cityFrame: Frame = [
		W * temple.x - cityWidth * templeAnchor.x,
		H * temple.y - cityHeight * templeAnchor.y,
		cityWidth,
		cityHeight,
	];
	const fgWidth = Math.min(W * cypress.width, H * 0.92);
	const fgHeight = fgWidth * ratio * 1.05;
	const fgFrame: Frame = [
		-W * cypress.crop,
		H - fgHeight * 0.925,
		fgWidth,
		fgHeight,
	];
	return {
		far: cityFrame,
		city: cityFrame,
		foreground: fgFrame,
	};
}

export interface NormalizedFrames {
	fx: number;
	fy: number;
	fw: number;
	fh: number;
	cx: number;
	cy: number;
	cw: number;
	ch: number;
	horizonY: number;
	portrait: boolean;
}

export function computeNormalizedFrames(
	width: number,
	height: number,
): NormalizedFrames {
	const aspect = width / Math.max(1, height);
	const portrait = aspect < 0.85;
	if (!portrait) {
		const artH = Math.max(
			landscapeHeight.min * aspect,
			Math.min(1, landscapeHeight.max * aspect),
		);
		const top = 1 - artH;
		return {
			fx: 0,
			fy: top,
			fw: 1,
			fh: artH,
			cx: 0,
			cy: top,
			cw: 1,
			ch: artH,
			horizonY: top + artH * 0.705,
			portrait: false,
		};
	}
	const ratio = drawingHeight / drawingWidth;
	const coverCw = (1.005 - portraitScroll.temple.x) / (1 - templeAnchor.x);
	const cw = Math.min(
		portraitScroll.temple.width,
		Math.max(1.08 / aspect, coverCw),
	);
	const ch = cw * aspect * ratio;
	const cx = portraitScroll.temple.x - cw * templeAnchor.x;
	const cy = portraitScroll.temple.y - ch * templeAnchor.y;

	const fw = Math.min(portraitScroll.cypress.width, 0.92 / aspect);
	const fh = fw * aspect * ratio * 1.05;
	const fx = -portraitScroll.cypress.crop;
	const fy = 1 - fh * 0.925;
	return {
		fx,
		fy,
		fw,
		fh,
		cx,
		cy,
		cw,
		ch,
		horizonY: cy + ch * 0.705,
		portrait: true,
	};
}
