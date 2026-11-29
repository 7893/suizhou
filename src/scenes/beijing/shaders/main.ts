import { noise } from "../../../rendering/shaders/common.ts";

export const fragment = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_paper, u_artWork;
uniform vec2 u_size;
uniform float u_time;
uniform vec3 u_touch;
uniform vec4 u_wind;
uniform vec3 u_environment;

${noise}

float mistBand(vec2 p, float yCenter, float width, float phase) {
  float drift = u_wind.z * (0.04 + phase * 0.015) + u_time * 0.008;
  float billow = fbm(vec2(p.x * 3.4 - drift + phase * 2.9, p.y * 12.0));
  float center = yCenter + sin(p.x * 3.8 + phase + u_time * 0.11) * 0.018;
  float band = exp(-pow((p.y - center) / (width + billow * 0.025), 2.0));
  return clamp((0.35 + u_environment.z * 0.5) * band * smoothstep(0.28, 0.72, billow), 0.0, 0.42);
}

// Gentle drifting golden wutong / ginkgo leaves catching the autumn sun
vec4 fallingLeaves(vec2 p, float aspect) {
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float speed = 0.024 + mod(fi * 0.011, 0.018);
    float py = mod(0.12 + fi * 0.15 + u_time * speed, 1.05) - 0.03;
    float sway = sin(u_time * (0.85 + fi * 0.17) + fi * 2.1) * 0.022;
    float px = mod(0.18 + fi * 0.137 + sway + u_wind.x * 0.04 * (u_time * 0.08 + fi), 1.0);
    vec2 d = (p - vec2(px, py)) * vec2(aspect, 1.0);
    float ang = u_time * (0.7 + fi * 0.25) + fi * 1.4;
    float c = cos(ang), s = sin(ang);
    vec2 r = vec2(d.x * c + d.y * s, -d.x * s + d.y * c);
    float d2 = (r.x * r.x) / 0.000042 + (r.y * r.y) / 0.000014;
    float leaf = exp(-max(0.0, d2 - 0.4) * 2.4) * smoothstep(2.2, 0.4, d2);
    float warm = smoothstep(0.32, 0.72, sin(fi * 2.3));
    vec3 leafCol = mix(vec3(0.92, 0.63, 0.16), vec3(0.84, 0.42, 0.14), warm);
    float alpha = leaf * 0.78 * smoothstep(0.0, 0.08, py) * smoothstep(1.02, 0.85, py);
    acc.rgb = mix(acc.rgb, leafCol, alpha * (1.0 - acc.a));
    acc.a = clamp(acc.a + alpha * (1.0 - acc.a), 0.0, 1.0);
  }
  return acc;
}

void main() {
  vec2 p = vec2(v_uv.x, 1.0 - v_uv.y);
  float aspect = u_size.x / max(u_size.y, 1.0);

  vec2 rippleShift = vec2(0.0);
  float ringLight = 0.0;
  if (u_touch.z >= 0.0) {
    float age = u_time - u_touch.z;
    if (age >= 0.0 && age < 4.0) {
      vec2 d = p - u_touch.xy;
      float dist = length(d * vec2(aspect, 1.0));
      float radius = 0.016 + age * 0.13;
      float front = dist - radius;
      float env = exp(-pow(front / (0.022 + age * 0.010), 2.0));
      float wave = sin(front * 58.0) * env;
      float fade = exp(-age * 0.95) * smoothstep(0.0, 0.10, age);
      vec2 dir = dist > 1e-4 ? d / dist : vec2(0.0);
      rippleShift = dir * wave * fade * 0.0032;
      ringLight = max(0.0, wave) * fade;
    }
  }

  vec3 paper = texture(u_paper, p).rgb;
  vec2 uv = p + rippleShift;

  vec4 art = texture(u_artWork, uv);
  // Subtle watercolor paper grain modulation across bright washes
  float grain = fbm(uv * vec2(24.0, 16.0));
  art.rgb *= 1.0 + (grain - 0.5) * 0.045;

  vec3 col = over(paper, art);

  // Soft warm afternoon dust haze drifting down the boulevard
  float roadMist = mistBand(p, 0.66, 0.06, 0.7) * (0.5 + 0.5 * abs(u_wind.x));
  col = mix(col, vec3(0.96, 0.88, 0.72), roadMist * 0.18 * art.a);

  // Living autumn leaves drifting past bus shelter & bikes
  vec4 leaves = fallingLeaves(uv, aspect);
  col = mix(col, leaves.rgb, leaves.a * smoothstep(0.15, 0.5, art.a));

  // Subtle warm sun-amber touch pulse
  col = mix(col, vec3(0.96, 0.82, 0.52), ringLight * 0.18);

  outColor = vec4(applyAlbumPaper(col, v_uv * u_size, 0.022), 1.0);
}
`;
