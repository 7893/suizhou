import { snowProfile } from "../snow-profile.ts";

function args(layer: (typeof snowProfile)[keyof typeof snowProfile]) {
	const { grid, density, radius, opacity, fall, drift, surge, stretch } = layer;
	return [grid, density, radius, opacity, fall, drift, surge, stretch]
		.map((value) => value.toFixed(4))
		.join(",");
}

export const snow = `
const vec3 snowInk = vec3(.75,.80,.80);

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
  vec2 flow=vec2(u_time*drift+wind.y*surge,u_time*fall);
  vec2 field=(p-flow)*grid;
  vec2 cell=floor(field)+vec2(seed,seed*.73);
  if(hash(cell)>density) return 0.0;

  float grain=hash(cell+vec2(53.0,17.0));
  vec2 jitter=vec2(hash(cell+vec2(19.0,3.0)),hash(cell+vec2(7.0,37.0)));
  vec2 q=fract(field)-(.31+.38*jitter);
  vec2 direction=normalize(vec2(drift+wind.x*surge,fall));
  float across=dot(q,vec2(direction.y,-direction.x));
  float along=dot(q,direction)/(1.0+stretch*wind.x);
  float edge=length(vec2(across,along));
  float size=radius*mix(.64,1.32,grain);
  float feather=.8*grid/u_size.y;
  float ink=1.0-smoothstep(max(0.0,size-feather*.35),size+feather,edge);
  return ink*opacity*mix(.48,1.0,grain);
}

float middleSnow(vec2 p,vec2 wind) {
  return snowLayer(p,wind,13.0,${args(snowProfile.middle)});
}

float nearSnow(vec2 p,vec2 wind) {
  return snowLayer(p,wind,83.0,${args(snowProfile.near)});
}
`;
