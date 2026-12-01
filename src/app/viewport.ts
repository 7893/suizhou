// Scale cleanly up to 2K/Retina displays while bounding GPU targets on 4K+ screens.
export function viewportSize(maxSize = 4096) {
	const w = innerWidth,
		h = innerHeight;
	const dpr = Math.min(
		devicePixelRatio || 1,
		2,
		Math.sqrt(3800000 / (w * h)),
		maxSize / w,
		maxSize / h,
	);
	const width = Math.max(1, Math.round(w * dpr));
	const height = Math.max(1, Math.round(h * dpr));
	return { width, height, key: `${width}:${height}` };
}
