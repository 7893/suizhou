import type { Geometry, TextureSource, WebGLRenderer } from "pixi.js";
import { RenderTexture, Texture } from "pixi.js";
import { createPass } from "../../../rendering/pass.ts";
import { noise } from "../../../rendering/shaders/common.ts";

// Shared Xuan paper heightfield evaluated once per resize during offscreen GPU bake.
const xuanHeight = `
float xuanPaperHeight(vec2 fragCoord) {
  float laid=sin(fragCoord.y*1.45+noise(fragCoord*.028)*1.7)*.5+.5;
  float chain=exp(-pow(fract(fragCoord.x*.021)-.5,2.0)*210.0);
  float fiberH=noise(fragCoord*vec2(.042,.29));
  float fiberV=noise(fragCoord*vec2(.25,.052)+19.3);
  float tooth=fbm(fragCoord*.20)*.65+noise(fragCoord*.58)*.35;
  float h=tooth*.46+fiberH*.24+fiberV*.16+laid*.14-chain*.08;
  return clamp(h,0.0,1.0);
}
`;

// Pass 1: bake Xuan paper RGB (with subtle album weave & organic bark flecks) + heightfield in alpha.
const paperBakeFragment = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;
uniform sampler2D u_src;
${noise}
${xuanHeight}
void main() {
  vec2 p = vec2(v_uv.x, 1.0 - v_uv.y);
  vec3 paper = texture(u_src, p).rgb;
  float paperH = xuanPaperHeight(gl_FragCoord.xy);
  paper = applyAlbumPaper(paper, gl_FragCoord.xy, .014);
  float fleck = smoothstep(.972, .996, noise(gl_FragCoord.xy * .42 + 31.7));
  paper = mix(paper, paper * vec3(.92, .90, .85), fleck * .28);
  outColor = vec4(paper, paperH);
}
`;

// Pass 2: bake far Western Hills anisotropic fiber seepage ("破墨渗化") & mist tint.
const farBakeFragment = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;
uniform sampler2D u_src, u_paper;
uniform vec2 u_size;
${noise}
vec2 inkBleed(vec2 p, float amount) {
  vec2 tooth=vec2(noise(p*vec2(180.0,320.0)),noise(p*vec2(260.0,210.0)+17.3))-0.5;
  return p+tooth*vec2(amount*1.55,amount);
}
void main() {
  vec2 p = vec2(v_uv.x, 1.0 - v_uv.y);
  vec2 stepUv = 1.0 / max(u_size, vec2(1.0));
  float paperH = texture(u_paper, v_uv).a;
  vec2 q = inkBleed(p, .00095);
  vec4 c = sampleLayer(u_src, q);
  float hazeZone = 1.0 - smoothstep(.04, .28, c.a);
  vec4 res = c;
  if (hazeZone >= .02) {
    vec2 r = stepUv * mix(1.8, 10.5, hazeZone) * vec2(1.28, 0.92);
    vec4 acc = c * .26;
    acc += sampleLayer(u_src, q + vec2(r.x, 0.0)) * .12;
    acc += sampleLayer(u_src, q - vec2(r.x, 0.0)) * .12;
    acc += sampleLayer(u_src, q + vec2(0.0, r.y)) * .10;
    acc += sampleLayer(u_src, q - vec2(0.0, r.y)) * .10;
    acc += sampleLayer(u_src, q + vec2(r.x, r.y) * .72) * .075;
    acc += sampleLayer(u_src, q + vec2(-r.x, r.y) * .72) * .075;
    acc += sampleLayer(u_src, q + vec2(r.x, -r.y) * .72) * .075;
    acc += sampleLayer(u_src, q - vec2(r.x, r.y) * .72) * .075;
    res = mix(c, acc, hazeZone);
  }
  float w = clamp(1.0 - dot(res.rgb, vec3(.299, .587, .114)), 0.0, 1.0);
  res.rgb = clamp(res.rgb - vec3((.50 - paperH) * (hazeZone < .02 ? .045 : .04) * w), 0.0, 1.0);
  res.a = clamp(pow(res.a, 1.04) * 1.06 * smoothstep(.008, .042, res.a), 0.0, 1.0);
  res.rgb = mix(res.rgb, vec3(.41, .46, .50), .13 * res.a);
  outColor = res;
}
`;

// Pass 3 & 4: bake physical Xuan-paper micro-acutance, capillary rim, valley granulation & jiaomo.
const inkBakeFragment = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;
uniform sampler2D u_src, u_paper;
uniform vec2 u_size;
uniform vec4 u_params;
${noise}
void main() {
  vec2 p = vec2(v_uv.x, 1.0 - v_uv.y);
  vec4 c = sampleLayer(u_src, p);
  if (c.a < 0.015) {
    outColor = c;
    return;
  }
  vec2 stepUv = 1.0 / max(u_size, vec2(1.0));
  float paperH = texture(u_paper, v_uv).a;
  vec4 n = sampleLayer(u_src, p + vec2(0.0, stepUv.y));
  vec4 s = sampleLayer(u_src, p - vec2(0.0, stepUv.y));
  vec4 e = sampleLayer(u_src, p + vec2(stepUv.x, 0.0));
  vec4 w = sampleLayer(u_src, p - vec2(stepUv.x, 0.0));
  float wSum = n.a + s.a + e.a + w.a;
  vec3 avg = wSum > 0.01 ? (n.rgb * n.a + s.rgb * s.a + e.rgb * e.a + w.rgb * w.a) / wSum : c.rgb;
  float interior = smoothstep(.25, .75, min(c.a, wSum * .25));
  vec3 crisp = clamp(c.rgb + (c.rgb - avg) * u_params.x * interior, 0.0, 1.0);

  float lum = dot(crisp, vec3(.299, .587, .114));
  float isSnow = smoothstep(.74, .90, lum);
  float inkWeight = clamp(1.0 - lum, 0.0, 1.0) * (1.0 - isSnow);

  vec2 r = stepUv * 1.35;
  float aE = sampleLayer(u_src, p + vec2(r.x, 0.0)).a;
  float aW = sampleLayer(u_src, p - vec2(r.x, 0.0)).a;
  float aN = sampleLayer(u_src, p + vec2(0.0, r.y)).a;
  float aS = sampleLayer(u_src, p - vec2(0.0, r.y)).a;
  float gradA = length(vec2(aE - aW, aN - aS));
  float boundaryMask = smoothstep(.04, .22, c.a) * (1.0 - smoothstep(.76, .98, c.a));
  float capillaryRim = gradA * boundaryMask * u_params.z * (1.0 - isSnow) * (.65 + .70 * (1.0 - paperH));

  float valleyGran = (.50 - paperH) * u_params.y * inkWeight;
  crisp = clamp(crisp - vec3(valleyGran + capillaryRim * .14), 0.0, 1.0);

  if (u_params.w > 0.0) {
    float deepBone = smoothstep(.60, .90, inkWeight);
    vec3 soot = vec3(.095, .102, .108);
    crisp = mix(crisp, soot, deepBone * u_params.w * (.80 + .40 * (1.0 - paperH)));
  }

  outColor = vec4(crisp, clamp(c.a + capillaryRim * .18, 0.0, 1.0));
}
`;

function createTarget(width: number, height: number) {
	return RenderTexture.create({
		width,
		height,
		resolution: 1,
		antialias: false,
		scaleMode: "linear",
		autoGenerateMipmaps: false,
	});
}

function runBake(
	renderer: WebGLRenderer,
	fragment: string,
	uniforms: Record<
		string,
		{ value: number[]; type: "vec2<f32>" | "vec4<f32>" }
	>,
	textures: Record<string, TextureSource>,
	geometry: Geometry,
	target: RenderTexture,
) {
	const pass = createPass(fragment, uniforms, textures, geometry);
	try {
		renderer.render({ container: pass.mesh, target, clear: true });
	} finally {
		for (const key of Object.keys(textures))
			pass.shader.resources[key] = Texture.EMPTY.source;
		pass.dispose();
	}
}

/**
 * Pre-bake Beijing's static Xuan paper heightfield, far-hill fiber seepage, and physical ink
 * micro-acutance / granulation / jiaomo passes once on upload/resize so the 60fps runtime
 * shader only performs 4 single-tap layer samples plus live snow, mist, birds, and gentle sway.
 */
export function bakeBeijingLayers(
	renderer: WebGLRenderer,
	sources: Record<string, TextureSource>,
	geometry: Geometry,
	width: number,
	height: number,
) {
	const farW = Math.max(1, sources.u_far?.pixelWidth || width);
	const farH = Math.max(1, sources.u_far?.pixelHeight || height);
	const cityW = Math.max(1, sources.u_city?.pixelWidth || width);
	const cityH = Math.max(1, sources.u_city?.pixelHeight || height);
	const fgW = Math.max(1, sources.u_foreground?.pixelWidth || width);
	const fgH = Math.max(1, sources.u_foreground?.pixelHeight || height);

	const paperTex = createTarget(width, height);
	const farTex = createTarget(farW, farH);
	const cityTex = createTarget(cityW, cityH);
	const foregroundTex = createTarget(fgW, fgH);
	const all = [paperTex, farTex, cityTex, foregroundTex];
	try {
		runBake(
			renderer,
			paperBakeFragment,
			{},
			{ u_src: sources.u_paper },
			geometry,
			paperTex,
		);
		runBake(
			renderer,
			farBakeFragment,
			{ u_size: { value: [width, height], type: "vec2<f32>" } },
			{ u_src: sources.u_far, u_paper: paperTex.source },
			geometry,
			farTex,
		);
		// Middle ground: crisp architectural clarity without muddy halos around right-side trees.
		runBake(
			renderer,
			inkBakeFragment,
			{
				u_size: { value: [cityW, cityH], type: "vec2<f32>" },
				u_params: { value: [0.46, 0.055, 0.08, 0.0], type: "vec4<f32>" },
			},
			{ u_src: sources.u_city, u_paper: paperTex.source },
			geometry,
			cityTex,
		);
		// Foreground ancient cypress, rocks & twigs: granulation, capillary ink rim & pine-soot jiaomo.
		runBake(
			renderer,
			inkBakeFragment,
			{
				u_size: { value: [fgW, fgH], type: "vec2<f32>" },
				u_params: { value: [0.42, 0.082, 0.42, 0.34], type: "vec4<f32>" },
			},
			{ u_src: sources.u_foreground, u_paper: paperTex.source },
			geometry,
			foregroundTex,
		);
	} catch (error) {
		for (const tex of all) tex.destroy(true);
		throw error;
	}

	return {
		resources: {
			u_paper: paperTex.source,
			u_far: farTex.source,
			u_city: cityTex.source,
			u_foreground: foregroundTex.source,
		},
		refreshPaper(paperSource: TextureSource) {
			runBake(
				renderer,
				paperBakeFragment,
				{},
				{ u_src: paperSource },
				geometry,
				paperTex,
			);
		},
		dispose() {
			for (const tex of all) tex.destroy(true);
		},
	};
}
