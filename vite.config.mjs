import { createHash } from "node:crypto";
import { defineConfig } from "vite";
import { assetBase } from "./scripts/asset-base.mjs";
import { renderPage } from "./scripts/html.mjs";

function preloadPublicScene(base) {
	const prefix = base.endsWith("/") ? base : `${base}/`;
	return {
		name: "preload-public-scene",
		enforce: "post",
		generateBundle: {
			order: "post",
			handler(_options, bundle) {
				const html = bundle["index.html"];
				if (html?.type !== "asset" || typeof html.source !== "string") return;
				const tags = [];
				const seen = new Set();
				const addModulePreload = (fileName) => {
					if (!fileName || seen.has(fileName) || html.source.includes(fileName))
						return;
					seen.add(fileName);
					tags.push(
						`    <link rel="modulepreload" crossorigin href="${prefix}${fileName}">`,
					);
				};
				for (const [fileName, item] of Object.entries(bundle)) {
					if (
						item.type === "chunk" &&
						item.facadeModuleId?.endsWith("/src/scenes/beijing/definition.ts")
					) {
						addModulePreload(fileName);
						for (const dep of item.imports) addModulePreload(dep);
					}
				}
				for (const [fileName, item] of Object.entries(bundle)) {
					if (item.type === "asset" && fileName.endsWith(".woff2")) {
						tags.push(
							`    <link rel="preload" as="font" type="font/woff2" crossorigin href="${prefix}${fileName}">`,
						);
					}
				}
				if (tags.length) {
					html.source = html.source.replace(
						"</head>",
						`${tags.join("\n")}\n  </head>`,
					);
				}
			},
		},
	};
}

function subresourceIntegrity() {
	return {
		name: "subresource-integrity",
		enforce: "post",
		generateBundle: {
			order: "post",
			handler(_options, bundle) {
				const html = bundle["index.html"];
				if (html?.type !== "asset" || typeof html.source !== "string") return;
				const hashes = new Map();
				for (const [fileName, item] of Object.entries(bundle)) {
					const bytes =
						item.type === "chunk"
							? Buffer.from(item.code, "utf8")
							: Buffer.from(item.source);
					const digest = createHash("sha384").update(bytes).digest("base64");
					hashes.set(fileName, `sha384-${digest}`);
				}
				html.source = html.source.replace(
					/<(script|link)\b([^>]*?\b(?:src|href)="[^"]*?(assets\/[^"]+)"[^>]*)>/g,
					(full, tag, attrs, assetPath) => {
						const integrity = hashes.get(assetPath);
						if (!integrity || /\bintegrity=/.test(attrs)) return full;
						return `<${tag}${attrs} integrity="${integrity}">`;
					},
				);
			},
		},
	};
}

const resolvedBase = assetBase(process.env.ASSET_BASE_URL);

export default defineConfig({
	base: resolvedBase,
	plugins: [
		{
			name: "artwork-copy",
			transformIndexHtml: { order: "pre", handler: renderPage },
		},
		preloadPublicScene(resolvedBase),
		subresourceIntegrity(),
	],
	build: {
		target: "es2022",
		sourcemap: false,
		assetsInlineLimit: 0,
		license: { fileName: "assets/third-party.txt" },
	},
});
