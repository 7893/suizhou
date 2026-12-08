import { snowPigment } from "./snow-profile.ts";

export const snow = `
const vec3 snowInk = vec3(${snowPigment.join(",")}) / 255.0;

// Integral of squared half-sine gusts, driving smooth cypress crown sway & winter mist drift.
vec2 windPulse(float time,float rate,float phase) {
  float angle=time*rate+phase;
  float wave=.5+.5*sin(angle);
  float travel=.375*time-(.5*cos(angle)+.0625*sin(2.0*angle))/rate;
  return vec2(wave*wave,travel);
}
`;
