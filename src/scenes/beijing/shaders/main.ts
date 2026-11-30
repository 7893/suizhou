import { noise } from "../../../rendering/shaders/common.ts";
import { mist } from "../../ink/shaders/mist.ts";

export const fragment = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;
uniform sampler2D u_paper,u_far,u_city,u_snow,u_foreground;
uniform vec2 u_size;
uniform float u_time;
uniform vec3 u_environment;
uniform vec4 u_wind;
${noise}
${mist}

vec3 paintWinterBirds(vec3 color, vec2 p) {
  float passage = mod(u_time + 6.0, 44.0);
  if (passage > 26.0 || p.y < 0.24 || p.y > 0.54) return color;
  float aspect = u_size.x / max(1.0, u_size.y);
  for (int i = 0; i < 4; i++) {
    float f = float(i);
    float x = -0.14 + passage * 0.048 - f * 0.028;
    float y = 0.36 + sin(x * 4.5 + f * 0.6) * 0.026 + f * 0.012;
    vec2 q = (p - vec2(x, y)) * vec2(aspect, 1.0);
    q /= min(aspect, 1.0) * (0.0068 - f * 0.0008);
    float flap = sin(u_time * 5.1 + f * 1.9) * 0.5;
    float wingY = -abs(q.x) * flap + 0.17 * q.x * q.x;
    float stroke = (1.0 - smoothstep(0.08, 0.22, abs(q.y - wingY))) *
      (1.0 - smoothstep(0.68, 1.08, abs(q.x)));
    color = mix(color, vec3(0.22, 0.25, 0.26), stroke * (0.58 - f * 0.08));
  }
  return color;
}

float snowPlane(vec2 p, float scale, float speed, float driftX, float seed) {
  float aspect = u_size.x / max(1.0, u_size.y);
  vec2 uv = vec2(p.x * aspect, p.y) * scale;
  uv.y -= u_time * speed;
  uv.x -= u_time * driftX + sin(u_time * 0.42 + uv.y * 0.5 + seed) * 0.32;
  vec2 cell = floor(uv);
  vec2 f = fract(uv);
  float rnd = hash(cell + seed);
  if (rnd < 0.89) return 0.0;
  vec2 center = vec2(
    0.22 + 0.56 * hash(cell + seed + 13.7),
    0.22 + 0.56 * hash(cell + seed + 41.2)
  );
  vec2 delta = (f - center) * vec2(0.85, 1.15);
  float d = length(delta);
  float radius = mix(0.032, 0.075, hash(cell + seed + 71.3));
  return (1.0 - smoothstep(radius * 0.18, radius, d)) * (0.35 + 0.65 * rnd);
}

void main() {
  vec2 p = vec2(v_uv.x, 1.0 - v_uv.y);
  vec3 paper = texture(u_paper, p).rgb;
  vec3 mistTone = mix(paper, vec3(0.955, 0.946, 0.918), 0.55);

  // Far snowy Western Hills softened by cold morning air
  vec3 color = mountainLayer(paper, texture(u_far, p), mistTone, 0.11);
  color = mix(color, mistTone, mistLayer(p, 0.585, 0.0) * 0.54);
  color = paintWinterBirds(color, p);

  // Old Beijing city wall, gate tower, courtyard roofs & winter woods
  color = over(color, texture(u_city, p));
  color = mix(color, mistTone, mistLayer(p, 0.675, 1.3) * 0.48);

  // Sculpted snowfield, frozen shore & grounded foreground crag/wall
  color = over(color, texture(u_snow, p));

  // Distant fine snow dust behind the foreground pine
  float windDrift = 0.22 + u_wind.x * 0.35;
  float farSnow = snowPlane(p, 28.0, 0.38, windDrift * 0.6, 17.0) * 0.22;
  color = mix(color, vec3(0.985, 0.978, 0.955), farSnow * smoothstep(0.95, 0.22, p.y));

  // Ancient snow pine with subtle wind breath anchored cleanly at its roots
  float swayMask = pow(clamp((0.83 - p.y) / 0.52, 0.0, 1.0), 1.9);
  float pineWind = (u_wind.x * 0.6 + sin(u_time * 0.72 + p.y * 9.0) * 0.25) * 0.0032 * swayMask;
  color = over(color, sampleLayer(u_foreground, p + vec2(pineWind, 0.0)));

  // Delicate foreground snow motes catching the winter sun
  float nearSnow = snowPlane(p, 17.0, 0.62, windDrift, 83.0) * 0.30;
  color = mix(color, vec3(0.99, 0.984, 0.962), nearSnow * smoothstep(0.98, 0.16, p.y));

  // Integrate lightly with subtle Xuan album-paper grain
  color = applyAlbumPaper(color, gl_FragCoord.xy, 0.018);
  outColor = vec4(color, 1.0);
}
`;
