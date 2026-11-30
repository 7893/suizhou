import { noise } from "../../../rendering/shaders/common.ts";
import { mist } from "../../ink/shaders/mist.ts";
import {
	landscapeHeight,
	portraitScroll,
	templeAnchor,
	winterMist,
} from "../composition.ts";
import { snow } from "./snow.ts";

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
${snow}

float winterBand(vec2 p, float height, float phase, float travel, float squeeze, float visibility) {
  float offset=(p.y-height)*squeeze;
  if(visibility<=0.0 || abs(offset)>.18) return 0.0;
  vec2 field=vec2(p.x+travel,height+offset);
  return mistLayer(field,height,phase)*visibility;
}

void main() {
  vec2 p = vec2(v_uv.x, 1.0 - v_uv.y);
  vec3 paper = texture(u_paper, p).rgb;
  float aspect = u_size.x / u_size.y;
  vec2 wind=.78*windPulse(u_time,.91,-.85)+.22*windPulse(u_time,.37,1.20);
  vec2 snowField=vec2(p.x*aspect,p.y);
  float inscription=smoothstep(.46,.77,p.x)*(1.0-smoothstep(.22,.48,p.y));
  float snowVisibility=(1.0-.72*inscription)*(1.0-.65*smoothstep(.73,1.0,p.y));
  float scrollHeight = max(${landscapeHeight.min}*aspect,min(1.0,${landscapeHeight.max}*aspect));
  float hillTop = 1.0-scrollHeight;
  float hillSpan = scrollHeight;
  float courtTop = hillTop;
  float courtSpan = scrollHeight;
  if(aspect<0.85){
    hillTop=${portraitScroll.distance.top};
    hillSpan=${portraitScroll.distance.height};
    courtSpan=aspect*${portraitScroll.temple.width}*0.5625;
    courtTop=${portraitScroll.temple.y}-${templeAnchor.y}*courtSpan;
  }

  float hillHeight=hillTop+hillSpan*${winterMist.distance.height};
  float farWeight=smoothstep(.19,.48,p.x)*(1.0-smoothstep(.88,1.18,p.x));
  vec3 color=over(paper,texture(u_far,p));
  float distant=winterBand(p,hillHeight,.31,u_time*${winterMist.distance.glide},1.03,farWeight);
  color=mix(color,paper,distant*${winterMist.distance.opacity});

  color=over(color,texture(u_city,p));
  float templeFoot=courtTop+courtSpan*${templeAnchor.foot};
  float courtHeight=courtTop+courtSpan*${winterMist.courtyard.height};
  float belowEaves=smoothstep(templeFoot-.006,templeFoot+.018,p.y);
  float nearWeight=smoothstep(.36,.63,p.x)*(1.0-smoothstep(.85,1.07,p.x));
  float travel=u_time*${winterMist.courtyard.glide}-.035*wind.y;
  float courtyard=winterBand(p,courtHeight,1.71,travel,1.24,nearWeight*belowEaves);
  color=mix(color,paper+vec3(.025,.037,.038),courtyard*(${winterMist.courtyard.opacity}+.19*wind.x));
  color=mix(color,snowInk,middleSnow(snowField,wind)*snowVisibility);

  color=over(color,texture(u_foreground,p));
  color=mix(color,snowInk,nearSnow(snowField,wind)*snowVisibility);
  outColor=vec4(color,1.0);
}
`;
