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

// Unified physical Xuan paper heightfield (0..1): bamboo laid lines, chain lines,
// long qingtan bark fibers, and microscopic pulp valleys shared by paper and all ink layers.
float xuanPaperHeight(vec2 fragCoord) {
  float laid=sin(fragCoord.y*1.45+noise(fragCoord*.028)*1.7)*.5+.5;
  float chain=exp(-pow(fract(fragCoord.x*.021)-.5,2.0)*210.0);
  float fiberH=noise(fragCoord*vec2(.042,.29));
  float fiberV=noise(fragCoord*vec2(.25,.052)+19.3);
  float tooth=fbm(fragCoord*.20)*.65+noise(fragCoord*.58)*.35;
  float h=tooth*.46+fiberH*.24+fiberV*.16+laid*.14-chain*.08;
  return clamp(h,0.0,1.0);
}

// Fiber-guided capillary seepage offset (stretched slightly along horizontal laid fibers).
vec2 inkBleed(vec2 p, float amount) {
  vec2 tooth=vec2(noise(p*vec2(180.0,320.0)),noise(p*vec2(260.0,210.0)+17.3))-0.5;
  return p+tooth*vec2(amount*1.55,amount);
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

// Dissolve far mountain/sky washes with anisotropic fiber seepage ("破墨渗化")
// while preserving misty Western Hills ridges.
vec4 sampleFarSmooth(vec2 p, vec2 stepUv, float paperH) {
  vec2 q=inkBleed(p,.00095);
  vec4 c=sampleLayer(u_far,q);
  float hazeZone=1.0-smoothstep(.04,.28,c.a);
  if(hazeZone<.02) {
    // Subtle paper granulation inside solid distant hill ink
    float w=clamp(1.0-dot(c.rgb,vec3(.299,.587,.114)),0.0,1.0);
    c.rgb=clamp(c.rgb-vec3((.50-paperH)*.045*w),0.0,1.0);
    return c;
  }
  vec2 r=stepUv*mix(1.8,10.5,hazeZone)*vec2(1.28,0.92);
  vec4 acc=c*.26;
  acc+=sampleLayer(u_far,q+vec2(r.x,0.0))*.12;
  acc+=sampleLayer(u_far,q-vec2(r.x,0.0))*.12;
  acc+=sampleLayer(u_far,q+vec2(0.0,r.y))*.10;
  acc+=sampleLayer(u_far,q-vec2(0.0,r.y))*.10;
  acc+=sampleLayer(u_far,q+vec2(r.x,r.y)*.72)*.075;
  acc+=sampleLayer(u_far,q+vec2(-r.x,r.y)*.72)*.075;
  acc+=sampleLayer(u_far,q+vec2(r.x,-r.y)*.72)*.075;
  acc+=sampleLayer(u_far,q-vec2(r.x,r.y)*.72)*.075;
  vec4 res=mix(c,acc,hazeZone);
  float w=clamp(1.0-dot(res.rgb,vec3(.299,.587,.114)),0.0,1.0);
  res.rgb=clamp(res.rgb-vec3((.50-paperH)*.04*w),0.0,1.0);
  return res;
}

// Physical Xuan-paper ink sampling: native-DPI micro-acutance, smooth capillary edge darkening ("墨边"),
// paper-valley pigment granulation ("宿墨沉纸"), and optional deep pine-soot "焦墨" tonal expansion.
vec4 sampleInkPhysical(
  sampler2D source,
  vec2 p,
  vec2 stepUv,
  float paperH,
  float acutance,
  float granStrength,
  float edgeStrength,
  float jiaoMoBoost
) {
  vec4 c=sampleLayer(source,p);
  if(c.a<0.015) return c;
  vec4 n=sampleLayer(source,p+vec2(0.0,stepUv.y));
  vec4 s=sampleLayer(source,p-vec2(0.0,stepUv.y));
  vec4 e=sampleLayer(source,p+vec2(stepUv.x,0.0));
  vec4 w=sampleLayer(source,p-vec2(stepUv.x,0.0));
  float wSum=n.a+s.a+e.a+w.a;
  vec3 avg=wSum>0.01 ? (n.rgb*n.a+s.rgb*s.a+e.rgb*e.a+w.rgb*w.a)/wSum : c.rgb;
  // Suppress unsharp sharpening right at transparent silhouette edges so no halo ever forms.
  float interior=smoothstep(.25,.75,min(c.a,wSum*.25));
  vec3 crisp=clamp(c.rgb+(c.rgb-avg)*acutance*interior,0.0,1.0);

  float lum=dot(crisp,vec3(.299,.587,.114));
  float isSnow=smoothstep(.74,.90,lum);
  float inkWeight=clamp(1.0-lum,0.0,1.0)*(1.0-isSnow);

  // Smooth multi-tap capillary boundary gradient (no 2x2 dFdx/dFdy artifacts).
  vec2 r=stepUv*1.35;
  float aE=sampleLayer(source,p+vec2(r.x,0.0)).a;
  float aW=sampleLayer(source,p-vec2(r.x,0.0)).a;
  float aN=sampleLayer(source,p+vec2(0.0,r.y)).a;
  float aS=sampleLayer(source,p-vec2(0.0,r.y)).a;
  float gradA=length(vec2(aE-aW,aN-aS));
  float boundaryMask=smoothstep(.04,.22,c.a)*(1.0-smoothstep(.76,.98,c.a));
  float capillaryRim=gradA*boundaryMask*edgeStrength*(1.0-isSnow)*(.65+.70*(1.0-paperH));

  // Pigment pools subtly in paper valleys (paperH < 0.5) and lifts slightly over raised fibers.
  float valleyGran=(.50-paperH)*granStrength*inkWeight;
  crisp=clamp(crisp-vec3(valleyGran+capillaryRim*.14),0.0,1.0);

  // Deep pine-soot "焦墨" richness only in the darkest structural bones (cypress knots & rock crevices),
  // keeping midtones luminous and breathing ("黑里透亮").
  if(jiaoMoBoost>0.0) {
    float deepBone=smoothstep(.60,.90,inkWeight);
    // Warm-cool pine soot carbon tint (never dead digital #000).
    vec3 soot=vec3(.095,.102,.108);
    crisp=mix(crisp,soot,deepBone*jiaoMoBoost*(.80+.40*(1.0-paperH)));
  }

  return vec4(crisp,clamp(c.a+capillaryRim*.18,0.0,1.0));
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

// Hand-made Xuan laid-paper sheen, natural plant-fiber tooth & antique scroll patina.
vec3 applyXuanPatina(vec3 color, vec2 p, float paperH, vec2 fragCoord) {
  float tooth=(paperH-.5);
  // Warm unbleached qingtan fiber modulation stronger in paper & light washes, gentler in deep ink.
  float lum=dot(color,vec3(.299,.587,.114));
  float paperVis=mix(.45,1.0,smoothstep(.25,.92,lum));
  color=clamp(color+vec3(1.03,1.00,.95)*tooth*.028*paperVis,0.0,1.0);
  // Subtle organic paper pulp flecks (tiny warm mineral/bark specks typical of real handmade Xuan).
  float fleck=smoothstep(.972,.996,noise(fragCoord*.42+31.7));
  color=mix(color,color*vec3(.92,.90,.85),fleck*.28*paperVis);
  // Museum scroll edge patina.
  vec2 centered=p-.5;
  float vignette=dot(centered,centered);
  color*=mix(vec3(1.0),vec3(.962,.956,.944),smoothstep(.15,.58,vignette));
  return color;
}

void main() {
  vec2 p = vec2(v_uv.x, 1.0 - v_uv.y);
  vec3 paper = texture(u_paper, p).rgb;
  float aspect = u_size.x / u_size.y;
  vec2 stepUv = 1.0 / max(u_size, vec2(1.0));
  float paperH = xuanPaperHeight(gl_FragCoord.xy);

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

  // Far Western Hills: fiber-guided wet-ink seepage ("破墨渗化") + optical glaze onto Xuan paper.
  float hillHeight=hillTop+hillSpan*${winterMist.distance.height};
  float farWeight=smoothstep(.19,.48,p.x)*(1.0-smoothstep(.88,1.18,p.x));
  vec4 farPaint=sampleFarSmooth(p,stepUv,paperH);
  farPaint.a=clamp(pow(farPaint.a,.90)*1.12,0.0,1.0);
  farPaint.rgb=mix(farPaint.rgb,vec3(.41,.46,.50),.13*farPaint.a);
  vec3 color=glazeOver(paper,farPaint,paperH,.82);
  float distant=winterBand(p,hillHeight,.31,u_time*${winterMist.distance.glide},1.03,farWeight);
  color=mix(color,paper,distant*${winterMist.distance.opacity});
  color=paintWinterBirds(color,p,hillHeight);

  // Middle ground: soft Temple of Heaven & weathered cinnabar wall (zero hard outlines, subtle capillary edge).
  vec4 cityPaint=sampleInkPhysical(u_city,p,stepUv,paperH,.34,.055,.22,0.0);
  color=glazeOver(color,cityPaint,paperH,.78);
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

  // Foreground ancient cypress, rocks & twigs: paper-valley granulation, capillary ink rim & pine-soot "焦墨".
  float crownMask=smoothstep(.66,.16,p.y)*(1.0-smoothstep(.42,.68,p.x));
  float sway=(wind.x*.0013+sin(u_time*.68+p.y*7.5)*.0004)*crownMask;
  vec4 fgPaint=sampleInkPhysical(u_foreground,p+vec2(sway,0.0),stepUv,paperH,.42,.082,.42,.34);
  color=glazeOver(color,fgPaint,paperH,.68);

  // Wind-swept snow spindrift stream during gusts + two foreground flocculent snow depths.
  float spindrift=fbm(vec2(p.x*4.8-u_time*.09-wind.y*.22,p.y*12.0+u_time*.03));
  float driftBand=smoothstep(.54,.84,spindrift)*smoothstep(.16,.52,p.y)*(1.0-smoothstep(.65,.92,p.y));
  color=mix(color,snowInk,driftBand*wind.x*.055*snowVisibility);
  float flakeGlow=.86+.26*sunStrength;
  color=mix(color,snowInk,nearSnow(snowField,wind)*snowVisibility*flakeGlow);
  color=mix(color,snowInk,closeSnow(snowField,wind)*snowVisibility*flakeGlow);

  // Unified physical Xuan paper finish, album weave & museum scroll edge patina.
  color=applyAlbumPaper(color,gl_FragCoord.xy,.014);
  color=applyXuanPatina(color,p,paperH,gl_FragCoord.xy);
  outColor=vec4(color,1.0);
}
`;
