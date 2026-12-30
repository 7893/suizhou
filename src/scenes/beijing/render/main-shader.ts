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

uniform sampler2D u_paper,u_far,u_city,u_foreground,u_snowLayer,u_magpieLayer;
uniform vec2 u_size;
uniform float u_time,u_hasMagpie;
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
  vec3 transmittance=clamp(paint.rgb/vec3(.935,.928,.908),vec3(.04),vec3(1.04));
  float valleyDepth=1.0+(.48-paperH)*.22*(1.0-isSnow);
  vec3 glazed=base*pow(transmittance,vec3(a*valleyDepth));
  vec3 linear=mix(base,paint.rgb,a);
  return mix(linear,glazed,glazeStrength*(1.0-isSnow));
}

// Calligraphic tapered brush stroke along a 3-point curve ("按笔顿挫 -> 行笔转折 -> 提锋收尖").
// Returns vec2(strokeMask, tipFade) so ink naturally lightens toward the brush tip ("墨分浓淡/微飞白").
vec2 brushWing(vec2 q, vec2 p0, vec2 p1, vec2 p2, float w0, float w1, float w2, float bleed) {
  vec2 a=p0;
  float wa=w0;
  float bestMask=0.0;
  float bestFade=1.0;
  for(int s=1;s<=3;s++){
    float t=float(s)/3.0;
    float it=1.0-t;
    vec2 b=it*it*p0 + 2.0*it*t*p1 + t*t*p2;
    float wb=mix(mix(w0,w1,min(1.0,t*1.8)), w2, smoothstep(.35,1.0,t));
    vec2 ab=b-a;
    float h=clamp(dot(q-a,ab)/max(1e-5,dot(ab,ab)), 0.0, 1.0);
    float d=length(q-a-ab*h);
    float w=mix(wa,wb,h);
    float segT=(float(s-1)+h)/3.0;
    float mask=1.0-smoothstep(w*.32, w+bleed, d);
    // Natural brush ink tapering: rich wet press near root, lighter wispy dry-brush at tip
    float fade=mix(1.0, .58, pow(segT, 1.35));
    if(mask>bestMask){
      bestMask=mask;
      bestFade=fade;
    }
    a=b;
    wa=wb;
  }
  return vec2(bestMask, bestFade);
}

// Traditional Chinese landscape "远禽点景" ("远鸟无形，豆粒画鸟"):
// Built from genuine calligraphic strokes (center 点厾 + asymmetric 撇/捺), never anatomical silhouettes.
float calligraphicInkBird(vec2 q, float flap, float farness, float seed, float paperH) {
  // Subtle organic rotation into the gentle ascending wind-line
  float rot=-.10 - farness*.05 + flap*.05;
  float cs=cos(rot), sn=sin(rot);
  q=vec2(q.x*cs-q.y*sn, q.x*sn+q.y*cs);

  // Subtle Xuan paper fiber edge modulation so brush strokes sit IN the paper grain
  float fiber=(noise(q*5.2 + vec2(seed*13.7, paperH*4.0)) - .5) * .045;
  float bleed=.055 + farness*.045 + (1.0-paperH)*.025;

  // 1. Center calligraphic "点厾" (oblique ink press where brush meets Xuan paper)
  vec2 dA=vec2(-.22, .035), dB=vec2(.19, -.035);
  vec2 dAB=dB-dA;
  float dh=clamp(dot(q-dA,dAB)/dot(dAB,dAB), 0.0, 1.0);
  float dDist=length(q-dA-dAB*dh) + fiber;
  float dRad=mix(.115, .075, farness) * mix(.75, 1.0, sin(dh*3.14159));
  float dotInk=(1.0-smoothstep(dRad*.28, dRad+bleed, dDist)) * mix(.96, .78, farness);

  // 2. Near/left wing ("撇": crisp press at root, slight shoulder bend, sleek calligraphic point)
  // Smoothly flattens toward a poetic "一字点" brush dash for distant birds (farness -> 1).
  float flatK=1.0 - farness*.52;
  float lift=flap * flatK;
  vec2 l0=vec2(.02, 0.0);
  vec2 l1=vec2(-.44, (-.12 - lift*.36) * flatK);
  vec2 l2=vec2(-1.02 + farness*.10, (.04 - lift*.62) * flatK);
  vec2 leftStroke=brushWing(q + vec2(0.0, fiber), l0, l1, l2, .118, .078, .016, bleed);

  // 3. Far/right wing ("捺": foreshortened oblique perspective, subtly shorter & lighter)
  vec2 r0=vec2(.04, -.01);
  vec2 r1=vec2(.34, (-.15 - lift*.30) * flatK);
  vec2 r2=vec2(.76 - farness*.06, (-.03 - lift*.48) * flatK);
  vec2 rightStroke=brushWing(q + vec2(0.0, fiber), r0, r1, r2, .098, .064, .014, bleed);

  float ink=max(dotInk, max(leftStroke.x*leftStroke.y, rightStroke.x*rightStroke.y*.88));
  return clamp(ink, 0.0, 1.0);
}

vec3 paintWinterBirds(vec3 color, vec2 p, float hillHeight, float paperH) {
  float cycle=46.0;
  float cycleId=floor((u_time+13.0)/cycle);
  float passage=mod(u_time+13.0,cycle);
  if(passage>32.0 || p.y<hillHeight-.38 || p.y>hillHeight-.02) return color;
  float aspect=u_size.x/max(1.0,u_size.y);
  float seed=hash(vec2(cycleId*1.37, 7.13));

  // Song-dynasty "2 + 1 + 1" loose poetic scattering ("聚散疏密，远小近大", never uniform spacing):
  // 0 & 1: loose front pair conversing in flight; 2: lagging lone companion; 3: faint far ink-dot in haze.
  for(int i=0;i<4;i++){
    float f=float(i);
    float delay=(i==0 ? 0.0 : (i==1 ? 1.15 : (i==2 ? 4.2 : 6.4)));
    float t=(passage-delay)/24.5;
    if(t<=0.0 || t>=1.0) continue;

    // Gentle diagonal drift from misty Western Hills across serene open sky, dissolving before calligraphy
    float x=mix(.27,.73,t) + (i==1 ? -.012 : (i==2 ? .018 : (i==3 ? -.024 : 0.0))) + sin(t*3.2+f*1.9)*.007;
    float rise=mix(-.085,-.245,pow(t,.88)) + (seed-.5)*.022;
    float yOff=(i==0 ? 0.0 : (i==1 ? .022 : (i==2 ? -.026 : -.054)));
    float y=hillHeight + rise + yOff + sin(t*5.4+f*2.1)*.005;

    // True Song-painting scale ("豆粒画鸟"): delicate 6-14px specks that preserve vast imperial emptiness
    float arcDepth=sin(t*3.14159);
    float farness=(i==0 ? 0.08 : (i==1 ? 0.24 : (i==2 ? 0.56 : 0.88)));
    float tierScale=mix(1.05, 0.54, farness);
    float persp=mix(.62, 1.0, pow(arcDepth,.60)) * tierScale;

    // Unhurried poetic cadence: mostly serene poised glide, with a rare soft single beat (never frantic!)
    float cadence=mod(u_time*.68 + f*2.17 + seed*6.0, 6.2);
    float beatWindow=smoothstep(0.0, 0.35, cadence) * (1.0 - smoothstep(1.45, 2.05, cadence));
    float strokeWave=sin(cadence * 3.4) - .18 * sin(cadence * 6.8);
    float glideTilt=.16 + .06 * sin(u_time*.55 + f*1.4);
    float flap=mix(glideTilt, strokeWave * .56, beatWindow);
    y -= flap * .0010 * persp;

    vec2 q=(p-vec2(x,y))*vec2(aspect,1.0);
    float baseScale=max(.68,min(aspect,1.0))*.0096*persp;
    q/=baseScale;
    if(abs(q.x)>1.28 || abs(q.y)>1.05) continue;

    float ink=calligraphicInkBird(q, flap, farness, seed + f*.31, paperH);
    if(ink<=0.002) continue;

    // "墨分五色": closer lead pair in warm-cool pine-soot ink, far birds softly dissolved into winter haze
    float mistFade=smoothstep(0.0,.20,t)*(1.0-smoothstep(.70,1.0,t));
    float density=mix(.54, .22, farness) * mistFade * (.80 + .38*(1.0-paperH));
    vec3 crowInk=mix(vec3(.20,.22,.25), vec3(.40,.43,.45), farness*.75 + (1.0-arcDepth)*.25);
    color=mix(color, crowInk, ink*density);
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
  float scrollHeight = max(${landscapeHeight.min}*aspect,min(1.0,${landscapeHeight.max}*aspect));
  float hillTop = 1.0-scrollHeight;
  float hillSpan = scrollHeight;
  float courtTop = hillTop;
  float courtSpan = scrollHeight;
  vec2 fgOrigin = vec2(0.0, hillTop);
  vec2 fgSpan = vec2(1.0, scrollHeight);
  if(aspect<0.85){
    float coverCw = (1.005-${portraitScroll.temple.x})/(1.0-${templeAnchor.x});
    float cw = min(${portraitScroll.temple.width},max(1.08/aspect,coverCw));
    courtSpan=cw*aspect*0.5625;
    courtTop=${portraitScroll.temple.y}-${templeAnchor.y}*courtSpan;
    hillTop=courtTop;
    hillSpan=courtSpan;
    float fw=min(${portraitScroll.cypress.width},0.92/aspect);
    float fh=fw*aspect*0.5625*1.05;
    fgOrigin=vec2(-${portraitScroll.cypress.crop},1.0-fh*0.925);
    fgSpan=vec2(fw,fh);
  }

  // Far Western Hills: pre-baked anisotropic seepage ("破墨渗化") + optical glaze onto Xuan paper.
  float hillHeight=hillTop+hillSpan*${winterMist.distance.height};
  float farWeight=smoothstep(.19,.48,p.x)*(1.0-smoothstep(.88,1.18,p.x));
  vec4 farPaint=texture(u_far,v_uv);
  vec3 color=glazeOver(paper,farPaint,paperH,.82);
  float distant=winterBand(p,hillHeight,.31,u_time*${winterMist.distance.glide},1.03,farWeight);
  color=mix(color,paper,distant*${winterMist.distance.opacity});
  color=paintWinterBirds(color,p,hillHeight,paperH);

  // Middle ground: pre-baked crisp Temple of Heaven & weathered cinnabar wall.
  vec4 cityPaint=texture(u_city,v_uv);
  color=glazeOver(color,cityPaint,paperH,.78);
  float templeFoot=courtTop+courtSpan*${templeAnchor.foot};
  float courtHeight=courtTop+courtSpan*${winterMist.courtyard.height};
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

  // 2.5D stateful particle snow sampled in exact depth layers (R=mid, G=near/shed, B=settled melt).
  vec4 snowSample=texture(u_snowLayer,v_uv);
  color=mix(color,snowInk,clamp(snowSample.r*(.86+.26*sunLight),0.0,.64));

  float tx=aspect<0.85?.70:.79;
  float ty=aspect<0.85?.37:.41;
  float beamAxis=dot(p-vec2(tx,ty),normalize(vec2(.64,.77)));
  float beamCross=dot(p-vec2(tx,ty),normalize(vec2(-.77,.64)));
  float sunBeam=exp(-beamCross*beamCross*22.0)*smoothstep(-.40,.08,beamAxis)*(1.0-smoothstep(.14,.44,beamAxis));
  float sunHalo=exp(-length((p-vec2(tx,ty))*vec2(aspect,1.0))*3.2);
  float sunStrength=(sunBeam*.76+sunHalo*.58)*(.64+.36*sunLight);
  color*=mix(vec3(.984,.989,.997),vec3(1.036,1.015,.968),sunStrength);

  // Foreground ancient cypress, rocks & twigs: rooted steady like ancient Song cypress ("古柏凝重如磐").
  vec4 fgPaint=sampleLayer(u_foreground,v_uv);
  color=glazeOver(color,fgPaint,paperH,.68);

  // GPU VGG-16 distilled traditional Chinese ink Black-and-White Double Magpies ("黑白双喜"):
  // Organic Xuan paper fiber-bleed UV warp + valley ink granulation + scene sun-break lighting
  // + dark cypress pine-needle emergence occlusion (birds physically step OUT of the cypress crown!)
  // + foreground dry-twig depth interlock on the recessed snow slope!
  if(u_hasMagpie>0.5){
    vec2 magBleed=vec2(paperH-.5, noise(p*165.0+7.3)-.5)*.00080;
    vec4 magSample=texture(u_magpieLayer,v_uv+magBleed);
    if(magSample.a>0.002){
      vec3 magRgb=clamp(magSample.rgb/magSample.a,0.0,1.0);
      magRgb*=mix(vec3(.985,.990,.998),vec3(1.032,1.014,.972),sunStrength);
      float magGran=.88+.24*(1.0-paperH);
      color=glazeOver(color,vec4(magRgb,clamp(magSample.a*magGran,0.0,.95)),paperH,.82);
      float fgLum=dot(fgPaint.rgb,vec3(.299,.587,.114));
      vec2 fgP=(p-fgOrigin)/max(fgSpan,vec2(1e-4));
      // 1. Dense dark cypress crown needles occlude birds as they step out onto the real snow-capped boughs
      float boughCover=smoothstep(.41,.34,fgP.x)*smoothstep(.59,.45,fgP.y)*smoothstep(.42,.24,fgLum)*smoothstep(.65,.90,fgPaint.a);
      // 2. Crisp dark foreground dry-twig tips cross subtly in front of bird tails on the lower snow slope
      float twigOcclude=smoothstep(.83,.88,fgP.y)*smoothstep(.47,.52,fgP.x)*smoothstep(.52,.28,fgLum)*fgPaint.a;
      float cover=max(boughCover*.92, twigOcclude*.65);
      if(cover>0.02) color=mix(color,fgPaint.rgb,cover);
    }
  }

  // Near fine snow, cypress-bough snow cascades, and surface-settled melting snow grains.
  float flakeGlow=.90+.26*sunStrength;
  color=mix(color,snowInk,clamp(snowSample.g*flakeGlow,0.0,.84));
  color=mix(color,vec3(.992,.992,.986),clamp(snowSample.b*(.92+.24*sunStrength),0.0,.82));

  // Whisper-light low spindrift skimming across left snow ledges & snowfield during gusts.
  float spindrift=fbm(vec2(p.x*5.5-u_time*.11-wind.y*.20,p.y*16.0+u_time*.02));
  float groundSkim=smoothstep(.68,.84,p.y)*(1.0-smoothstep(.90,1.0,p.y))*smoothstep(.58,.88,spindrift);
  color=mix(color,snowInk,groundSkim*wind.x*.038);

  // Unified physical Xuan paper finish & museum scroll edge patina.
  color=applyXuanPatina(color,p,paperH);
  outColor=vec4(color,1.0);
}
`;
