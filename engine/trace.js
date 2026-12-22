// Runs before the scene (render.mjs puts it there): remembers what was drawn on every 2D canvas as one number.
// The number depends only on the drawing commands, not on the pixels: GPUs give slightly different pixels each time.
(() => {
  const H = new WeakMap(), ids = { n: 0 };
  const str = (h, s) => { for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h; };
  const fb = new Float64Array(1), ib = new Uint32Array(fb.buffer);
  const num = (h, v) => { fb[0] = Math.round(v * 1e4) / 1e4 + 0; h = Math.imul(h ^ ib[0], 16777619); return Math.imul((h ^ ib[1]) ^ (h >>> 15), 16777619); };
  const bytes = (h, u) => { for (let i = 0; i < u.length; i++) { h = Math.imul(h ^ u[i], 16777619); h ^= h >>> 13; } return h; };
  const val = (h, v) => { const t = typeof v; if (t === 'number') return num(h, v); if (t === 'string') return str(h, v); if (v === null || v === undefined || t === 'boolean') return str(h, String(v)); if (t === 'function') return str(h, v.toString());
    if (H.has(v)) return num(h, H.get(v)); if (Array.isArray(v)) { for (const x of v) h = val(h, x); return h; }
    if (ArrayBuffer.isView(v)) return bytes(h, v.byteLength % 4 || v.byteOffset % 4 ? new Uint8Array(v.buffer, v.byteOffset, v.byteLength) : new Uint32Array(v.buffer, v.byteOffset, v.byteLength / 4));
    if (typeof ImageData !== 'undefined' && v instanceof ImageData) return bytes(h, new Uint32Array(v.data.buffer)); if (v instanceof DOMMatrix) return [v.a, v.b, v.c, v.d, v.e, v.f].reduce(num, h);
    if (v.src !== undefined && v.tagName) return str(h, String(v.src).replace(/^https?:\/\/[^/]+/, '').replace(/^blob:.*/, 'blob')); if (v.width !== undefined) return num(num(h, v.width), v.height); if (Object.getPrototypeOf(v) === Object.prototype) for (const k of Object.keys(v)) h = val(str(h, k), v[k]); return h; };
  const add = (o, name, a) => { let h = str(H.get(o) ?? 7, name); for (let i = 0; i < a.length; i++) h = val(h, a[i]); H.set(o, h | 0); };
  const READ = new Set(['getImageData', 'measureText', 'getTransform', 'getLineDash', 'isPointInPath', 'isPointInStroke', 'getContextAttributes', 'isContextLost', 'createImageData']);
  const wrap = (proto, target) => { for (const k of Object.getOwnPropertyNames(proto)) { if (k === 'constructor' || READ.has(k)) continue; const d = Object.getOwnPropertyDescriptor(proto, k);
    if (typeof d.value === 'function') { const f = d.value; proto[k] = function (...a) { const o = target(this);
        if (k === 'clearRect') { const m = this.getTransform(), x0 = m.a * a[0] + m.c * a[1] + m.e, y0 = m.b * a[0] + m.d * a[1] + m.f, x1 = m.a * (a[0] + a[2]) + m.c * (a[1] + a[3]) + m.e, y1 = m.b * (a[0] + a[2]) + m.d * (a[1] + a[3]) + m.f;
          if (!m.b && !m.c && Math.min(x0, x1) <= 0 && Math.min(y0, y1) <= 0 && Math.max(x0, x1) >= o.width && Math.max(y0, y1) >= o.height) { H.set(o, val(7, m) | 0); return f.apply(this, a); } }
        add(o, k, a); const r = f.apply(this, a); if (r && typeof r === 'object' && k.startsWith('create')) H.set(r, H.get(o)); return r; }; }
    else if (d.set) { const { get, set } = d; Object.defineProperty(proto, k, { ...d, get, set(v) { add(target(this), k, [v]); set.call(this, v); } }); } } };
  wrap(CanvasRenderingContext2D.prototype, c => c.canvas); wrap(Path2D.prototype, p => p); wrap(CanvasGradient.prototype, g => g); wrap(CanvasPattern.prototype, g => g);
  const P0 = Path2D; window.Path2D = class extends P0 { constructor(...a) { super(...a); add(this, 'new', a); } };
  for (const k of ['width', 'height']) { const d = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, k); Object.defineProperty(HTMLCanvasElement.prototype, k, { ...d, set(v) { d.set.call(this, v); H.set(this, num(str(7, k), v) | 0); } }); }
  globalThis.__trace = { of: (c) => H.get(c) ?? 7, str, num, bytes, val };
})();
