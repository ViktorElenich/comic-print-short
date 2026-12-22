// print.js: a frame as one short word, made of everything it is built from: camera, light, every visible object with its
// geometry, material and textures, every stroke of the heroes and of the text. Same word = same picture.
// Needs trace.js in the page (render.mjs loads it for full renders).
import { THREE } from './cine.js';
const SKIP = new Set(['uuid', 'id', 'version', 'name', 'type', 'userData', '_listeners', 'needsUpdate', 'source', 'mipmaps', 'onUpdate', 'image', 'isTexture', 'matrixAutoUpdate', 'alphaMapSize']);
export function printer({ scene, cam, g2, extra }) {
  const X = globalThis.__trace; if (!X) return null; const { str, num, bytes, val } = X;
  const geos = new WeakMap(), datas = new WeakMap(); let seen = new Map(), parts = null;
  const attr = (h, a) => { a = a.isInterleavedBufferAttribute ? a.data : a; const c = datas.get(a); if (c && c.v === a.version) return num(h, c.h); const q = val(7, a.array) | 0; datas.set(a, { v: a.version, h: q }); return num(h, q); };
  const geo = (g) => { const v = Object.values(g.attributes).map(a => a.version ?? a.data?.version).join() + g.index?.version, c = geos.get(g); if (c && c.v === v) return c.h; let h = 7; for (const k of Object.keys(g.attributes)) h = attr(str(h, k), g.attributes[k]); if (g.index) h = attr(h, g.index); geos.set(g, { v, h }); return h; };
  const tex = (t) => { let h = seen.get(t); if (h !== undefined) return h; h = 7; for (const k of ['wrapS', 'wrapT', 'magFilter', 'minFilter', 'flipY', 'colorSpace', 'rotation', 'mapping']) h = val(h, t[k]); for (const v of [t.offset, t.repeat, t.center]) h = num(num(h, v.x), v.y);
    const im = t.image; if (!t.isRenderTargetTexture && im) { if (im.getContext) h = num(h, X.of(im)); else if (im.data) { const c = datas.get(im); if (c && c.v === t.version) h = num(h, c.h); else { const q = val(7, im.data) | 0; datas.set(im, { v: t.version, h: q }); h = num(h, q); } } else if (Array.isArray(im)) h = num(h, im.length); else { h = val(h, im); h = num(num(h, im.width ?? 0), im.height ?? 0); } }
    seen.set(t, h); return h; };
  const any = (h, v, deep) => { if (v === null || v === undefined || typeof v !== 'object') return typeof v === 'function' ? h : val(h, v); if (v.isTexture) return num(h, tex(v)); if (v.isObject3D || v.isMaterial || v.isBufferGeometry || v.isWebGLRenderTarget) return h; if (v.isColor) return num(num(num(h, v.r), v.g), v.b);
    if (v.toArray && !Array.isArray(v)) { for (const n of v.toArray()) h = typeof n === 'number' ? num(h, n) : h; return h; } if (ArrayBuffer.isView(v)) return val(h, v); if (deep > 3) return h; if (Array.isArray(v)) { for (const n of v) h = any(h, n, deep + 1); return h; } for (const k of Object.keys(v)) h = any(str(h, k), v[k], deep + 1); return h; };
  const mat = (m) => { let h = seen.get(m); if (h !== undefined) return h; h = str(7, m.type); for (const k of Object.keys(m)) if (!SKIP.has(k)) h = any(str(h, k), m[k], 0); if (Object.hasOwn(m, 'onBeforeCompile')) h = str(h, m.onBeforeCompile.toString()); seen.set(m, h); return h; };
  const obj = (o) => { let h = str(7, o.type); for (const v of o.matrixWorld.elements) h = num(h, v); if (o.geometry) { h = num(h, geo(o.geometry)); h = num(num(h, o.geometry.drawRange.start), Math.min(1e9, o.geometry.drawRange.count)); } if (o.material) for (const m of [].concat(o.material)) h = num(h, mat(m));
    if (o.instanceMatrix) { h = num(h, o.count); h = attr(h, o.instanceMatrix); if (o.instanceColor) h = attr(h, o.instanceColor); } if (o.morphTargetInfluences) for (const v of o.morphTargetInfluences) h = num(h, v);
    if (o.isLight) { h = num(h, o.intensity); h = any(h, o.color, 0); if (o.groundColor) h = any(h, o.groundColor, 0); for (const k of ['distance', 'angle', 'penumbra', 'decay', 'width', 'height']) if (o[k] !== undefined) h = num(h, o[k]); if (o.target) for (const v of o.target.matrixWorld.elements) h = num(h, v); }
    return num(num(num(h, o.renderOrder), o.castShadow ? 1 : 0), o.receiveShadow ? 1 : 0); };
  return (why) => { seen = new Map(); scene.updateMatrixWorld(true); let k = 0, q = 0; const eat = (h, w) => { if (why) why.push([w, h | 0]); k = (k + num(7, h)) | 0; q = (q + num(99, h)) | 0; };   // a sum: models load in a different order every time
    const go = (o, w) => { if (!o.visible) return; eat(obj(o), w); o.children.forEach((c, i) => go(c, why ? `${w}/${c.name || c.type}${i}` : '')); }; go(scene, 'scene');
    let h = 7; for (const v of cam.matrixWorld.elements) h = num(h, v); for (const v of cam.projectionMatrix.elements) h = num(h, v); if (scene.fog) h = any(h, { c: scene.fog.color, n: scene.fog.near, f: scene.fog.far, d: scene.fog.density }, 0);
    for (const v of [scene.background, scene.environment, scene.environmentIntensity]) h = any(h, v, 0); eat(h, 'camera, fog, sky'); eat(X.of(g2.canvas), 'text'); eat(any(7, extra(), 0), 'post effects'); return (k >>> 0).toString(36) + (q >>> 0).toString(36); };
}
