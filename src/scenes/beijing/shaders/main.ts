import { noise } from "../../../rendering/shaders/common.ts";
import { mist } from "../../ink/shaders/mist.ts";

export const fragment = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_paper,u_far,u_city,u_foreground;
uniform vec2 u_size;
uniform float u_time;
uniform vec3 u_environment;
uniform vec4 u_wind;

${noise}
${mist}

void main() {
  vec2 p = vec2(v_uv.x, 1.0 - v_uv.y);
  vec3 paper = texture(u_paper, p).rgb;
  vec3 color = over(paper, texture(u_far, p));
  color = over(color, texture(u_city, p));

  float aspect = u_size.x / u_size.y;
  float artHeight = clamp(aspect, 1.0 / 0.755, 1.0 / 0.49);
  float landscapeMist = 1.0 - aspect * (1.0 - 0.665) / artHeight;
  float mistY = aspect < 0.85 ? 0.613 : landscapeMist;
  float visible = smoothstep(0.39, 0.69, p.x) * (1.0 - smoothstep(0.80, 1.05, p.x));
  color = mix(color, paper, mistLayer(p, mistY, 1.17) * visible * 0.21);

  color = over(color, texture(u_foreground, p));
  outColor = vec4(color, 1.0);
}
`;
