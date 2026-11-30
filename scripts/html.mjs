import { copy } from "../src/config/copy.ts";
import { publicScenes } from "../src/config/scenes.ts";

const escape = (value) =>
	String(value).replace(
		/[&<>"']/g,
		(char) =>
			({
				"&": "&amp;",
				"<": "&lt;",
				">": "&gt;",
				'"': "&quot;",
				"'": "&#39;",
			})[char],
	);

export function renderCopy(template, configuration = copy) {
	const html = template.replace(/\{\{ ([\w.]+) \}\}/g, (_, path) => {
		const value = path
			.split(".")
			.reduce((part, key) => part?.[key], configuration);
		if (typeof value !== "string" && !Array.isArray(value))
			throw new Error(`Missing copy: ${path}`);
		return Array.isArray(value)
			? value.map(escape).join("<br />")
			: escape(value);
	});
	if (html.includes("{{")) throw new Error("Unresolved HTML placeholder");
	return html;
}

export function renderPage(template) {
	const html = renderCopy(template);
	const marker = "<!-- scene navigation -->";
	if (publicScenes.length < 2) return html.replace(marker, "");
	const buttons = publicScenes
		.map(
			(scene, index) =>
				`<button type="button" data-scene="${scene}" aria-pressed="${index === 0}">${escape(copy.scenes[scene].label)}</button>`,
		)
		.join('<span aria-hidden="true">·</span>');
	return html.replace(
		marker,
		() =>
			`<nav class="scene-nav" aria-label="${escape(copy.site.navigation)}">${buttons}</nav>`,
	);
}
