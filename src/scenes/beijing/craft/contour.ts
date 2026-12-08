// Packed delta-varint Path2D contour decoder & wash compilation cache helper.
import { daylightPigments } from "../pigments.ts";

export type PackedWash = readonly [
	color: string,
	opacity: number,
	contours: string,
];

export interface CompiledWash {
	path: Path2D;
	color: string;
	opacity: number;
}

export function traceContours(contours: string) {
	const data = atob(contours);
	const path = new Path2D();
	let offset = 0;
	const read = () => {
		let value = 0;
		let shift = 0;
		let byte: number;
		do {
			byte = data.charCodeAt(offset++);
			value |= (byte & 127) << shift;
			shift += 7;
		} while (byte >= 128);
		return value;
	};
	const signed = (value: number) => (value & 1 ? -(value + 1) / 2 : value / 2);
	while (offset < data.length) {
		const count = read();
		let x = read();
		let y = read();
		path.moveTo(x, y);
		for (let i = 1; i < count; i++) {
			const step = data.charCodeAt(offset++);
			if (step === 255) {
				x += signed(read());
				y += signed(read());
			} else {
				x += Math.floor(step / 11) - 5;
				y += (step % 11) - 5;
			}
			path.lineTo(x, y);
		}
		path.closePath();
	}
	return path;
}

export function compileWashes(
	entries: readonly PackedWash[],
): readonly CompiledWash[] {
	return entries.map(([color, opacity, contours]) => ({
		path: traceContours(contours),
		color: daylightPigments[color] ?? color,
		opacity,
	}));
}

export function fillWashes(
	ctx: CanvasRenderingContext2D,
	washes: readonly CompiledWash[],
	alphaScale = 1,
) {
	for (const { color, opacity, path } of washes) {
		ctx.fillStyle = color;
		ctx.globalAlpha = opacity * alphaScale;
		ctx.fill(path, "evenodd");
	}
	ctx.globalAlpha = 1;
}
