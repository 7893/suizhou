import { noise } from "../../../rendering/shaders/common.ts";
import { mist } from "../../ink/shaders/mist.ts";

export const fragment = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;
uniform sampler2D u_paper,u_far,u_city,u_snow,u_foreground;
uniform float u_time;
uniform vec3 u_environment;
uniform vec4 u_wind;
${noise}
${mist}
void main(){
  vec2 p=vec2(v_uv.x,1.0-v_uv.y);
  vec3 paper=texture(u_paper,p).rgb;
  vec3 color=mountainLayer(paper,texture(u_far,p),paper,0.08);
  color=mix(color,paper,mistLayer(p,0.56,0.0)*0.58);
  color=over(color,texture(u_city,p));
  color=mix(color,paper,mistLayer(p,0.655,1.0)*0.66);
  color=over(color,texture(u_snow,p));
  color=over(color,texture(u_foreground,p));
  outColor=vec4(color,1.0);
}
`;
