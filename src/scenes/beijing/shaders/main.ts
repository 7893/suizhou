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

vec2 inkBleed(vec2 p, float amount) {
  vec2 tooth=vec2(noise(p*240.0),noise(p*240.0+17.3))-0.5;
  return p+tooth*amount;
}

vec3 paintWinterBirds(vec3 color, vec2 p, float hillHeight) {
  float passage=mod(u_time+7.0,44.0);
  if(passage>26.0 || p.y<hillHeight-.24 || p.y>hillHeight+.05) return color;
  float aspect=u_size.x/max(1.0,u_size.y);
  for(int i=0;i<3;i++){
    float f=float(i);
    float x=.18+passage*.032-f*.026;
    float y=hillHeight-.09+sin(x*5.2+f*.7)*.022+f*.011;
    vec2 q=(p-vec2(x,y))*vec2(aspect,1.0);
    q/=max(.62,min(aspect,1.0))*(.0072-f*.0008);
    float flap=sin(u_time*4.8+f*1.9)*.48;
    float wingY=-abs(q.x)*flap+.20*q.x*q.x;
    float stroke=(1.0-smoothstep(.10,.26,abs(q.y-wingY)))*(1.0-smoothstep(.65,1.05,abs(q.x)));
    color=mix(color,vec3(.24,.26,.27),stroke*(.42-f*.07));
  }
  return color;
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

  // Far misty hills: softly bled into Xuan paper so the mid/foreground stay crisp by contrast.
  float hillHeight=hillTop+hillSpan*${winterMist.distance.height};
  float farWeight=smoothstep(.19,.48,p.x)*(1.0-smoothstep(.88,1.18,p.x));
  vec3 color=over(paper,sampleLayer(u_far,inkBleed(p,.00075)));
  float distant=winterBand(p,hillHeight,.31,u_time*${winterMist.distance.glide},1.03,farWeight);
  color=mix(color,paper,distant*${winterMist.distance.opacity});
  color=paintWinterBirds(color,p,hillHeight);

  // Middle ground: sample u_city crisp (no UV jitter) so Temple of Heaven eaves & twigs stay razor-sharp.
  color=over(color,texture(u_city,p));
  float templeFoot=courtTop+courtSpan*${templeAnchor.foot};
  float courtHeight=courtTop+courtSpan*${winterMist.courtyard.height};
  float belowEaves=smoothstep(templeFoot-.004,templeFoot+.020,p.y);
  float nearWeight=smoothstep(.36,.63,p.x)*(1.0-smoothstep(.85,1.07,p.x));
  float travel=u_time*${winterMist.courtyard.glide}-.035*wind.y;
  float courtyard=winterBand(p,courtHeight,1.71,travel,1.24,nearWeight*belowEaves);
  color=mix(color,paper+vec3(.025,.037,.038),courtyard*(${winterMist.courtyard.opacity}+.19*wind.x));

  // Low-hugging ground mist drifting gently along the foot of the marble terrace & red wall.
  float lowMist=winterBand(p,templeFoot+.028,3.42,-u_time*.004-.025*wind.y,1.45,smoothstep(.42,.72,p.x));
  color=mix(color,paper+vec3(.02,.03,.032),lowMist*.16);
  color=mix(color,snowInk,middleSnow(snowField,wind)*snowVisibility);

  // Diagonal break-of-cloud winter sunlight grazing the Temple of Heaven & red wall ("雪霁破云天光").
  float tx=aspect<0.85?.68:.79;
  float ty=aspect<0.85?.48:.41;
  float beamAxis=dot(p-vec2(tx,ty),normalize(vec2(.64,.77)));
  float beamCross=dot(p-vec2(tx,ty),normalize(vec2(-.77,.64)));
  float sunBeam=exp(-beamCross*beamCross*24.0)*smoothstep(-.38,.08,beamAxis)*(1.0-smoothstep(.14,.42,beamAxis));
  float sunHalo=exp(-length((p-vec2(tx,ty))*vec2(aspect,1.0))*3.4);
  float sunBreath=.68+.32*sin(u_time*.18);
  color*=mix(vec3(1.0),vec3(1.032,1.012,.968),(sunBeam*.72+sunHalo*.55)*sunBreath);

  // Foreground ancient cypress, rocks & twigs: crisp coordinates, upper crown sways gently in gusts.
  float crownMask=smoothstep(.66,.16,p.y)*(1.0-smoothstep(.42,.68,p.x));
  float sway=(wind.x*.0013+sin(u_time*.68+p.y*7.5)*.0004)*crownMask;
  color=over(color,sampleLayer(u_foreground,p+vec2(sway,0.0)));

  // Subtle wind-swept snow spindrift stream during gusts + two foreground snow depths.
  float spindrift=fbm(vec2(p.x*4.8-u_time*.09-wind.y*.22,p.y*12.0+u_time*.03));
  float driftBand=smoothstep(.54,.84,spindrift)*smoothstep(.16,.52,p.y)*(1.0-smoothstep(.65,.92,p.y));
  color=mix(color,snowInk,driftBand*wind.x*.055*snowVisibility);
  color=mix(color,snowInk,nearSnow(snowField,wind)*snowVisibility);
  color=mix(color,snowInk,closeSnow(snowField,wind)*snowVisibility);

  // Subtle Xuan album-paper weave across the finished scroll.
  color=applyAlbumPaper(color,gl_FragCoord.xy,.015);
  outColor=vec4(color,1.0);
}
`;
