import { noise } from "../../../rendering/shaders/common.ts";

export const fragment = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_paper, u_inkWork;
uniform vec2 u_size;
uniform float u_time;
uniform vec3 u_touch;
uniform vec4 u_wind;
uniform vec3 u_environment;

${noise}

float mistBand(vec2 p, float yCenter, float width, float phase) {
  float drift = u_wind.z * (0.06 + phase * 0.02) + u_time * 0.012;
  float billow = fbm(vec2(p.x * 3.8 - drift + phase * 3.7, p.y * 14.0));
  float center = yCenter + sin(p.x * 4.2 + phase + u_time * 0.14) * 0.022;
  float band = exp(-pow((p.y - center) / (width + billow * 0.03), 2.0));
  return clamp((0.45 + u_environment.z * 0.65) * band * smoothstep(0.26, 0.74, billow), 0.0, 0.55);
}

void main() {
  vec2 p = vec2(v_uv.x, 1.0 - v_uv.y);

  // Subtle living water-ink ripple refraction on click / touch
  vec2 rippleShift = vec2(0.0);
  float ringInk = 0.0;
  if (u_touch.z >= 0.0) {
    float age = u_time - u_touch.z;
    if (age >= 0.0 && age < 4.5) {
      float aspect = u_size.x / max(u_size.y, 1.0);
      vec2 d = p - u_touch.xy;
      float dist = length(d * vec2(aspect, 1.0));
      float radius = 0.018 + age * 0.14;
      float front = dist - radius;
      float env = exp(-pow(front / (0.024 + age * 0.010), 2.0));
      float wave = sin(front * 60.0) * env;
      float fade = exp(-age * 0.92) * smoothstep(0.0, 0.12, age);
      vec2 dir = dist > 1e-4 ? d / dist : vec2(0.0);
      rippleShift = dir * wave * fade * 0.0038;
      ringInk = max(0.0, wave) * fade;
    }
  }

  vec3 paper = texture(u_paper, p).rgb;
  vec2 uv = p + rippleShift;

  // Soft passing cloud shadow behind far horses
  float farMist = mistBand(p, 0.36, 0.04, 0.0);
  vec3 col = mix(paper, vec3(0.955, 0.938, 0.895), farMist * 0.35);

  // Pure mathematically distilled curved-brush ink horses with subtle Xuan fiber capillary grain
  vec4 inkLayer = texture(u_inkWork, uv);
  float grain = fbm(uv * vec2(26.0, 18.0));
  float washBand = inkLayer.a * (1.0 - inkLayer.a);
  inkLayer.a = clamp(inkLayer.a + (grain - 0.5) * washBand * 0.22, 0.0, 1.0);
  col = over(col, inkLayer);

  // Living steppe dust mist blowing softly past foreground hooves
  float hoofMist = mistBand(p, 0.84, 0.055, 1.8) * (0.55 + 0.45 * abs(u_wind.x));
  col = mix(col, paper, hoofMist * 0.42);

  // Soft ink-water ring pulse
  col = mix(col, vec3(0.24, 0.22, 0.20), ringInk * 0.14);

  outColor = vec4(applyAlbumPaper(col, v_uv * u_size, 0.022), 1.0);
}
`;
