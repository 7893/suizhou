import { snowPigment, snowProfile } from "../snow-profile.ts";

function args(layer: (typeof snowProfile)[keyof typeof snowProfile]) {
	const { grid, density, radius, opacity, fall, drift, surge, stretch } = layer;
	return [grid, density, radius, opacity, fall, drift, surge, stretch]
		.map((value) => value.toFixed(4))
		.join(",");
}

export const snow = `
const vec3 snowInk = vec3(${snowPigment.join(",")}) / 255.0;

// Integral of squared half-sine gusts, so the flakes keep moving continuously
// as they change direction between quiet snowfall and the next gust.
vec2 windPulse(float time,float rate,float phase) {
  float angle=time*rate+phase;
  float wave=.5+.5*sin(angle);
  float travel=.375*time-(.5*cos(angle)+.0625*sin(2.0*angle))/rate;
  return vec2(wave*wave,travel);
}

float snowLayer(vec2 p,vec2 wind,float seed,float grid,float density,float radius,
                float opacity,float fall,float drift,float surge,float stretch) {
  vec2 settling=vec2(u_time*drift*.20+wind.y*surge*.52,u_time*fall*.50);
  vec2 air=p-settling;
  float side=dot(air,vec2(6.0,8.7))+u_time*1.28+seed*.16;
  float lift=dot(air,vec2(-8.0,4.0))+u_time*1.45+seed*.09;
  vec2 field=(air-.022*sin(vec2(side,lift)))*grid;
  vec2 cell=floor(field)+vec2(seed,seed*.73);
  if(hash(cell)>density) return 0.0;

  float grain=hash(cell+vec2(53.0,17.0));
  vec2 jitter=vec2(hash(cell+vec2(19.0,3.0)),hash(cell+vec2(7.0,37.0)));
  float turn=u_time*mix(1.35,3.25,grain)+6.28318*jitter.x;
  vec2 flutter=vec2(.13*sin(turn),.09*cos(turn*.76+6.28318*jitter.y));
  vec2 q=fract(field)-(.40+.20*jitter+flutter);
  float tilt=.7*sin(turn+.7)+wind.x*.35;
  vec2 direction=vec2(sin(tilt),cos(tilt));
  float across=dot(q,vec2(direction.y,-direction.x));
  float along=dot(q,direction)/(1.0+stretch*(.3+.45*wind.x));
  float edge=length(vec2(across,along));
  // Subtle organic flocculent edge irregularity so flakes read as soft snow wisps, not hard ovals.
  float ang=atan(along,across);
  float tuft=1.0+.16*sin(ang*3.0+grain*19.0)+.09*cos(ang*5.0+jitter.x*13.0);
  float size=radius*mix(.64,1.32,grain)*tuft;
  float feather=min(.14,.95*grid/u_size.y);
  float ink=1.0-smoothstep(max(0.0,size-feather*.42),size+feather,edge);
  return ink*opacity*mix(.48,1.0,grain);
}

float middleSnow(vec2 p,vec2 wind) {
  return snowLayer(p,wind,13.0,${args(snowProfile.middle)});
}

float nearSnow(vec2 p,vec2 wind) {
  return snowLayer(p,wind,83.0,${args(snowProfile.near)});
}

// Sparse out-of-focus foreground flakes drifting gently closer to the viewer.
float closeSnow(vec2 p,vec2 wind) {
  return snowLayer(p,wind,149.0,14.5000,0.0140,0.0920,0.2500,0.2300,0.0520,0.0920,0.3400);
}
`;
