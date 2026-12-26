// What the rich look shares between the engine and the kits: the switches, the lamps, the light from things.
// Everything is a uniform, so a switch costs nothing and a frame depends only on its time. Off (RICH.on = false) = the old look.
import * as THREE from 'three';
const f = (v = 1) => ({ value: v });
/** every switch goes 0..1; all 0 = a clean grey plastic scene, all 1 = the finished picture */
export const KNOBS = {
  ripple: 'small waves on the water', clear: 'water you can see into', foam: 'foam, wake, spray', bounce: 'light and reflections from the things around',
  texture: 'colour, grain and relief of surfaces', scatter: 'moss, shells, leaves, drops', gloss: 'shine: oily here, dull there', wet: 'wet surfaces',
  lamps: 'lamps, windows, everything that glows', smoke: 'smoke, mist, haze round the lamps', rain: 'rain', glass: 'thick glass', focus: 'depth of field',
  cloud: 'the sun behind the clouds (kit/rainy.js, sunBreak)', puddle: 'water in the low spots of a street', ring: 'rings from every drop', crown: 'splash crowns', streak: 'lights drawn out towards you on wet stone', mist: 'fogged window, trails of drops on it', drip: 'drops that fall from an edge', cloth: 'wet, heavy cloth',
  glow: 'bloom', colour: 'the grade',
};
export const LAMPS = 8;
const K = Object.fromEntries(Object.keys(KNOBS).map(k => [k, f()]));
export const RICH = { on: false, K, mirrors: [], bakes: [], /* flat mirrors drawn once a frame; work to do once, when the set stands */ layers: { solid: 0, water: 1, glass: 2, air: 3 },
  U: { rTime: f(0), rVol: f(null), rVMin: f(new THREE.Vector3()), rVSize: f(new THREE.Vector3(1, 1, 1)), rVN: f(new THREE.Vector3(1, 1, 1)), rSun: f(1), rVOn: f(0),
    rFill: f(0.5), rLP: f(Array.from({ length: LAMPS }, () => new THREE.Vector4(0, -999, 0, 1))), rLC: f(Array.from({ length: LAMPS }, () => new THREE.Vector3())), rAmb: f(new THREE.Vector3()), rKey: f(new THREE.Vector3()), rKeyDir: f(new THREE.Vector3(0, 1, 0)),
    rWL: f(-1e4), rWB: f(0.3), tScene: f(null), tDist: f(null), rRes: f(new THREE.Vector2(1080, 1920)) },
  /** knob uniforms under their shader names: kRipple, kClear ... */
  k: Object.fromEntries(Object.keys(KNOBS).map(k => ['k' + k[0].toUpperCase() + k.slice(1), K[k]])) };
export const setKnobs = (o = {}) => { for (const k of Object.keys(o)) if (k !== "all" && !K[k]) throw new Error(`no switch "${k}": ${Object.keys(K).join(', ')}`); for (const k of Object.keys(K)) K[k].value = Math.min(1, Math.max(0, o[k] ?? o.all ?? 1)); };
export const GLSL_K = Object.keys(KNOBS).map(k => `uniform float k${k[0].toUpperCase() + k.slice(1)};`).join(' ');
/** light of the nearest lamps and of the sky at a point in the air (smoke, spray, rain): needs GLSL_LAMPS */
export const GLSL_LAMPS = `uniform vec4 rLP[${LAMPS}]; uniform vec3 rLC[${LAMPS}]; uniform vec3 rAmb, rKey, rKeyDir;
  vec3 rAir(vec3 p, vec3 v){ vec3 s = rAmb; float m = max(dot(v, rKeyDir), 0.0); s += rKey * (0.10 + 0.30 * pow(m, 6.0)); for (int i = 0; i < ${LAMPS}; i++) { vec3 d = rLP[i].xyz - p; float q = dot(d, d); float w = clamp(1.0 - q * q * rLP[i].w, 0.0, 1.0); s += rLC[i] * w * w / (q + 0.12) * 0.11; } return s; }`;
/** the same for rain: a drop is seen when the lamp is behind it */
export const GLSL_BACK = `vec3 rBack(vec3 p, vec3 v){ vec3 s = rAmb * 0.55 + rKey * (0.03 + 0.5 * pow(max(dot(v, rKeyDir), 0.0), 8.0)); for (int i = 0; i < ${LAMPS}; i++) { vec3 d = rLP[i].xyz - p; float q = dot(d, d); float w = clamp(1.0 - q * q * rLP[i].w, 0.0, 1.0), c = max(dot(v, d / sqrt(q + 1e-4)), 0.0); s += rLC[i] * w * w / (q + 0.12) * 0.11 * (0.35 + 1.1 * pow(c, 3.0) + 2.6 * pow(c, 24.0)); } return s; }`;
export const GLSL_NOISE = `float rh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float rn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(rh(i), rh(i + vec3(1,0,0)), f.x), mix(rh(i + vec3(0,1,0)), rh(i + vec3(1,1,0)), f.x), f.y), mix(mix(rh(i + vec3(0,0,1)), rh(i + vec3(1,0,1)), f.x), mix(rh(i + vec3(0,1,1)), rh(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
/** light that came off the things around: a grid of small probes, two layers (sun and sky, lamps and windows) */
export const GLSL_PROBE = `uniform sampler3D rVol; uniform vec3 rVMin, rVSize, rVN; uniform float rSun, rVOn;
  vec4 rSH(vec3 g, float b){ return texture(rVol, vec3((clamp(g.x * rVN.x, 0.5, rVN.x - 0.5) + b * rVN.x) / (rVN.x * 6.0), g.yz)); }
  // light on a surface from four numbers: never negative, so a shadow keeps the hue of its light
  float rE(vec4 a, vec3 n){ float l = length(a.yzw), r = min(l / max(2.0 * a.x, 1e-6), 0.95), q = 0.5 + 0.5 * dot(n, a.yzw) / max(l, 1e-6), p = 1.0 + 2.0 * r, k = (1.0 - r) / (1.0 + r); return a.x * (k + (1.0 - k) * (p + 1.0) * pow(max(q, 0.0), p)); }
  float rInside(vec3 p){ vec3 g = (p - rVMin) / rVSize, e = min(g, 1.0 - g); return rVOn * smoothstep(-0.04, 0.10, min(e.x, min(e.y + 0.06, e.z))); }
  vec3 rProbe(vec3 p, vec3 n, float lampK){ vec3 g = clamp((p + n * 0.35 * rVSize / rVN - rVMin) / rVSize, 0.0, 1.0); vec3 o; vec4 q = vec4(1.0, n);
    for (int i = 0; i < 3; i++) { vec4 a = rSH(g, float(i)), b = rSH(g, float(i) + 3.0); o[i] = rE(a, n) * rSun + rE(b, n) * lampK; } return o; }`;
