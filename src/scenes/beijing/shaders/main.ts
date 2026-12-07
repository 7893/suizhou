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

// Dissolve faint sky/haze contour bands in u_far into seamless wet-ink mist while preserving mountain ridges.
vec4 sampleFarSmooth(vec2 p, vec2 stepUv) {
  vec2 q=inkBleed(p,.00075);
  vec4 c=sampleLayer(u_far,q);
  float hazeZone=1.0-smoothstep(.04,.24,c.a);
  if(hazeZone<.02) return c;
  vec2 r=stepUv*mix(1.5,9.5,hazeZone);
  vec4 acc=c*.28;
  acc+=sampleLayer(u_far,q+vec2(r.x,0.0))*.11;
  acc+=sampleLayer(u_far,q-vec2(r.x,0.0))*.11;
  acc+=sampleLayer(u_far,q+vec2(0.0,r.y))*.11;
  acc+=sampleLayer(u_far,q-vec2(0.0,r.y))*.11;
  acc+=sampleLayer(u_far,q+vec2(r.x,r.y)*.72)*.07;
  acc+=sampleLayer(u_far,q+vec2(-r.x,r.y)*.72)*.07;
  acc+=sampleLayer(u_far,q+vec2(r.x,-r.y)*.72)*.07;
  acc+=sampleLayer(u_far,q-vec2(r.x,r.y)*.72)*.07;
  return mix(c,acc,hazeZone);
}

// Native-DPI tonal micro-contrast & Xuan pigment granulation without adding outline strokes.
vec4 sampleInkCrisp(sampler2D source, vec2 p, vec2 stepUv, float acutance, float grain) {
  vec4 c=sampleLayer(source,p);
  if(c.a<0.02) return c;
  vec3 n=sampleLayer(source,p+vec2(0.0,stepUv.y)).rgb;
  vec3 s=sampleLayer(source,p-vec2(0.0,stepUv.y)).rgb;
  vec3 e=sampleLayer(source,p+vec2(stepUv.x,0.0)).rgb;
  vec3 w=sampleLayer(source,p-vec2(stepUv.x,0.0)).rgb;
  vec3 avg=(n+s+e+w)*.25;
  vec3 crisp=clamp(c.rgb+(c.rgb-avg)*acutance,0.0,1.0);
  float inkWeight=clamp(1.0-dot(crisp,vec3(.28,.59,.13)),0.0,1.0);
  crisp=clamp(crisp-vec3(grain*.038*inkWeight),0.0,1.0);
  return vec4(crisp,c.a);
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

// Hand-made Xuan laid-paper screen lines & gentle museum scroll edge patina.
vec3 applyLaidXuan(vec3 color, vec2 p, vec2 fragCoord) {
  float laid=sin(fragCoord.y*1.45+noise(fragCoord*.03)*1.6)*.5+.5;
  float chain=exp(-pow(fract(fragCoord.x*.022)-.5,2.0)*220.0);
  float fibre=(laid*.0036-chain*.0018);
  vec2 centered=p-.5;
  float vignette=dot(centered,centered);
  color=clamp(color+vec3(1.02,1.0,.96)*fibre,0.0,1.0);
  color*=mix(1.0,.965,smoothstep(.14,.56,vignette));
  return color;
}

void main() {
  vec2 p = vec2(v_uv.x, 1.0 - v_uv.y);
  vec3 paper = texture(u_paper, p).rgb;
  float aspect = u_size.x / u_size.y;
  vec2 stepUv = 1.0 / max(u_size, vec2(1.0));
  float paperGrain = fbm(gl_FragCoord.xy * .18) * .62 + noise(gl_FragCoord.xy * .56) * .38 - .5;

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

  // Far Western Hills: silky blurred sky haze + rich mountain body.
  float hillHeight=hillTop+hillSpan*${winterMist.distance.height};
  float farWeight=smoothstep(.19,.48,p.x)*(1.0-smoothstep(.88,1.18,p.x));
  vec4 farPaint=sampleFarSmooth(p,stepUv);
  farPaint.a=clamp(pow(farPaint.a,.90)*1.12,0.0,1.0);
  farPaint.rgb=mix(farPaint.rgb,vec3(.42,.47,.50),.12*farPaint.a);
  vec3 color=over(paper,farPaint);
  float distant=winterBand(p,hillHeight,.31,u_time*${winterMist.distance.glide},1.03,farWeight);
  color=mix(color,paper,distant*${winterMist.distance.opacity});
  color=paintWinterBirds(color,p,hillHeight);

  // Middle ground: crisp Temple of Heaven & soft tonal washes (zero outline lines).
  color=over(color,sampleInkCrisp(u_city,p,stepUv,.38,paperGrain));
  float templeFoot=courtTop+courtSpan*${templeAnchor.foot};
  float courtHeight=courtTop+courtSpan*${winterMist.courtyard.height};
  float belowEaves=smoothstep(templeFoot-.004,templeFoot+.020,p.y);
  float nearWeight=smoothstep(.36,.63,p.x)*(1.0-smoothstep(.85,1.07,p.x));
  float travel=u_time*${winterMist.courtyard.glide}-.035*wind.y;
  float courtyard=winterBand(p,courtHeight,1.71,travel,1.24,nearWeight*belowEaves);
  color=mix(color,paper+vec3(.025,.037,.038),courtyard*(${winterMist.courtyard.opacity}+.19*wind.x));

  // Low-hugging ground mist drifting along the foot of the white marble terrace & red wall.
  float lowMist=winterBand(p,templeFoot+.028,3.42,-u_time*.004-.025*wind.y,1.45,smoothstep(.42,.72,p.x));
  color=mix(color,paper+vec3(.02,.03,.032),lowMist*.18);

  // Slowly drifting high-altitude cloud shadow & sun-break field ("雪后初晴"云影游移).
  float cloudDrift=fbm(vec2(p.x*1.6-u_time*.022,p.y*2.4+u_time*.006));
  float sunLight=smoothstep(.34,.74,cloudDrift);
  color=mix(color,snowInk,middleSnow(snowField,wind)*snowVisibility*(.85+.25*sunLight));

  float tx=aspect<0.85?.68:.79;
  float ty=aspect<0.85?.48:.41;
  float beamAxis=dot(p-vec2(tx,ty),normalize(vec2(.64,.77)));
  float beamCross=dot(p-vec2(tx,ty),normalize(vec2(-.77,.64)));
  float sunBeam=exp(-beamCross*beamCross*20.0)*smoothstep(-.42,.08,beamAxis)*(1.0-smoothstep(.16,.48,beamAxis));
  float sunHalo=exp(-length((p-vec2(tx,ty))*vec2(aspect,1.0))*3.0);
  float sunStrength=(sunBeam*.82+sunHalo*.64)*(.58+.42*sunLight);
  color*=mix(vec3(.976,.986,1.003),vec3(1.058,1.026,.962),sunStrength);

  // Foreground ancient cypress, rocks & twigs: native-DPI crispness & subtle crown wind sway.
  float crownMask=smoothstep(.66,.16,p.y)*(1.0-smoothstep(.42,.68,p.x));
  float sway=(wind.x*.0013+sin(u_time*.68+p.y*7.5)*.0004)*crownMask;
  color=over(color,sampleInkCrisp(u_foreground,p+vec2(sway,0.0),stepUv,.42,paperGrain));

  // Wind-swept snow spindrift stream during gusts + two foreground flocculent snow depths.
  float spindrift=fbm(vec2(p.x*4.8-u_time*.09-wind.y*.22,p.y*12.0+u_time*.03));
  float driftBand=smoothstep(.54,.84,spindrift)*smoothstep(.16,.52,p.y)*(1.0-smoothstep(.65,.92,p.y));
  color=mix(color,snowInk,driftBand*wind.x*.055*snowVisibility);
  float flakeGlow=.86+.26*sunStrength;
  color=mix(color,snowInk,nearSnow(snowField,wind)*snowVisibility*flakeGlow);
  color=mix(color,snowInk,closeSnow(snowField,wind)*snowVisibility*flakeGlow);

  // Native-DPI Xuan album-paper weave, bamboo laid lines & gentle scroll patina.
  color=applyAlbumPaper(color,gl_FragCoord.xy,.015);
  color=applyLaidXuan(color,p,gl_FragCoord.xy);
  outColor=vec4(color,1.0);
}
`;
