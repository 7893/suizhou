import { noise } from "../../../rendering/shaders/common.ts";
import { mist } from "../../ink/shaders/mist.ts";
import {
	landscapeHeight,
	portraitScroll,
	templeAnchor,
	winterMist,
} from "../composition.ts";
import { snow } from "./snow-shader.ts";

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

// Subtractive Beer-Lambert optical glaze for translucent ink/mineral pigments,
// transitioning smoothly to opaque cover for white snow highlights ("借纸留白 / 蛤粉提雪").
vec3 glazeOver(vec3 base, vec4 paint, float paperH, float glazeStrength) {
  float a=paint.a;
  if(a<=0.001) return base;
  float lum=dot(paint.rgb,vec3(.299,.587,.114));
  float isSnow=smoothstep(.74,.90,lum);
  // Normalize ink/mineral pigment against warm Xuan paper reference so light reflects through ink.
  vec3 transmittance=clamp(paint.rgb/vec3(.935,.928,.908),vec3(.04),vec3(1.04));
  // Subtle paper-valley optical path lengthening: pigment settles richer in paper valleys.
  float valleyDepth=1.0+(.48-paperH)*.22*(1.0-isSnow);
  vec3 glazed=base*pow(transmittance,vec3(a*valleyDepth));
  // Blend subtractive optical glaze with standard cover; opaque snow stays crisp and bright.
  vec3 linear=mix(base,paint.rgb,a);
  return mix(linear,glazed,glazeStrength*(1.0-isSnow));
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

// Hand-made Xuan laid-paper tooth modulation & antique scroll edge patina (zero per-frame noise).
vec3 applyXuanPatina(vec3 color, vec2 p, float paperH) {
  float tooth=(paperH-.5);
  float lum=dot(color,vec3(.299,.587,.114));
  float paperVis=mix(.45,1.0,smoothstep(.25,.92,lum));
  color=clamp(color+vec3(1.03,1.00,.95)*tooth*.028*paperVis,0.0,1.0);
  vec2 centered=p-.5;
  float vignette=dot(centered,centered);
  color*=mix(vec3(1.0),vec3(.962,.956,.944),smoothstep(.15,.58,vignette));
  return color;
}

void main() {
  vec2 p = vec2(v_uv.x, 1.0 - v_uv.y);
  vec4 paperSample = texture(u_paper, v_uv);
  vec3 paper = paperSample.rgb;
  float paperH = paperSample.a;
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
    courtSpan=min(aspect*${portraitScroll.temple.width},1.08)*0.5625;
    courtTop=${portraitScroll.temple.y}-${templeAnchor.y}*courtSpan;
    hillTop=courtTop;
    hillSpan=courtSpan;
  }

  // Far Western Hills: pre-baked anisotropic seepage ("破墨渗化") + optical glaze onto Xuan paper.
  float hillHeight=hillTop+hillSpan*${winterMist.distance.height};
  float farWeight=smoothstep(.19,.48,p.x)*(1.0-smoothstep(.88,1.18,p.x));
  vec4 farPaint=texture(u_far,v_uv);
  vec3 color=glazeOver(paper,farPaint,paperH,.82);
  float distant=winterBand(p,hillHeight,.31,u_time*${winterMist.distance.glide},1.03,farWeight);
  color=mix(color,paper,distant*${winterMist.distance.opacity});
  color=paintWinterBirds(color,p,hillHeight);

  // Middle ground: pre-baked crisp Temple of Heaven & weathered cinnabar wall.
  vec4 cityPaint=texture(u_city,v_uv);
  color=glazeOver(color,cityPaint,paperH,.78);
  float templeFoot=courtTop+courtSpan*${templeAnchor.foot};
  float courtHeight=courtTop+courtSpan*${winterMist.courtyard.height};
  // Keep courtyard mist hugging the base below the three-tier marble altar so balustrade tiers stay clear.
  float belowAltar=smoothstep(templeFoot+.010,templeFoot+.032,p.y);
  float nearWeight=smoothstep(.36,.63,p.x)*(1.0-smoothstep(.85,1.07,p.x));
  float travel=u_time*${winterMist.courtyard.glide}-.035*wind.y;
  float courtyard=winterBand(p,courtHeight,1.71,travel,1.24,nearWeight*belowAltar);
  color=mix(color,paper+vec3(.025,.037,.038),courtyard*(${winterMist.courtyard.opacity}+.16*wind.x));

  // Low-hugging ground mist drifting gently along the foot of the white marble terrace & red wall.
  float lowMist=winterBand(p,templeFoot+.038,3.42,-u_time*.004-.025*wind.y,1.45,smoothstep(.42,.72,p.x)*belowAltar);
  color=mix(color,paper+vec3(.02,.03,.032),lowMist*.14);

  // Slowly drifting high-altitude cloud shadow & sun-break field ("雪后初晴"云影游移).
  float cloudDrift=fbm(vec2(p.x*1.6-u_time*.022,p.y*2.4+u_time*.006));
  float sunLight=smoothstep(.36,.72,cloudDrift);
  color=mix(color,snowInk,middleSnow(snowField,wind)*snowVisibility*(.85+.25*sunLight));

  float tx=aspect<0.85?.70:.79;
  float ty=aspect<0.85?.37:.41;
  float beamAxis=dot(p-vec2(tx,ty),normalize(vec2(.64,.77)));
  float beamCross=dot(p-vec2(tx,ty),normalize(vec2(-.77,.64)));
  float sunBeam=exp(-beamCross*beamCross*22.0)*smoothstep(-.40,.08,beamAxis)*(1.0-smoothstep(.14,.44,beamAxis));
  float sunHalo=exp(-length((p-vec2(tx,ty))*vec2(aspect,1.0))*3.2);
  float sunStrength=(sunBeam*.76+sunHalo*.58)*(.64+.36*sunLight);
  color*=mix(vec3(.984,.989,.997),vec3(1.036,1.015,.968),sunStrength);

  // Foreground ancient cypress, rocks & twigs: pre-baked granulation, capillary rim & pine-soot jiaomo.
  float crownMask=smoothstep(.66,.16,p.y)*(1.0-smoothstep(.42,.68,p.x));
  float sway=(wind.x*.0013+sin(u_time*.68+p.y*7.5)*.0004)*crownMask;
  vec4 fgPaint=sampleLayer(u_foreground,v_uv+vec2(sway,0.0));
  color=glazeOver(color,fgPaint,paperH,.68);

  // Wind-swept snow spindrift stream during gusts + two foreground flocculent snow depths.
  float spindrift=fbm(vec2(p.x*4.8-u_time*.09-wind.y*.22,p.y*12.0+u_time*.03));
  float driftBand=smoothstep(.54,.84,spindrift)*smoothstep(.16,.52,p.y)*(1.0-smoothstep(.65,.92,p.y));
  color=mix(color,snowInk,driftBand*wind.x*.055*snowVisibility);
  float flakeGlow=.86+.26*sunStrength;
  color=mix(color,snowInk,nearSnow(snowField,wind)*snowVisibility*flakeGlow);
  color=mix(color,snowInk,closeSnow(snowField,wind)*snowVisibility*flakeGlow);

  // Unified physical Xuan paper finish & museum scroll edge patina.
  color=applyXuanPatina(color,p,paperH);
  outColor=vec4(color,1.0);
}
`;
