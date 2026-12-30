// Exact 0.01px / 0.001-opacity lossless delta-varint decoder for packed Beijing brush strokes.
import type { Stroke } from "./brush.ts";

export function unpackStrokes(
	palette: readonly string[],
	b64: string,
): readonly Stroke[] {
	const data = atob(b64);
	let offset = 0;
	const readU = () => {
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
	const readS = () => {
		const u = readU();
		return u & 1 ? -(u + 1) / 2 : u / 2;
	};

	const count = readU();
	const out: Stroke[] = new Array(count);
	let x0i = 0;
	let y0i = 0;
	for (let i = 0; i < count; i++) {
		x0i += readS();
		y0i += readS();
		const cxi = x0i + readS();
		const cyi = y0i + readS();
		const x1i = x0i + readS();
		const y1i = y0i + readS();
		const wi = readU();
		const opi = readU();
		const ci = data.charCodeAt(offset++);
		out[i] = [
			x0i / 100,
			y0i / 100,
			cxi / 100,
			cyi / 100,
			x1i / 100,
			y1i / 100,
			wi / 100,
			opi / 1000,
			palette[ci],
		];
	}
	return out;
}
