// Cloth on the heroes: the relief of real fabrics (scans, CC0, scripts/make_cloth.py) laid over the flat colours of a drawing.
// The threads are navy where the cloth goes in and white where it comes out, so it works on any colour. Loaded once by film({ detail: true }).
export const CLOTHS = ['denim', 'jersey', 'wool', 'linen', 'knit', 'boucle', 'velvet', 'fleece', 'leather', 'straw'], T = {};
/** how wide one tile is on the drawing (design units) and how strongly it shows */
const SPAN = { denim: 120, jersey: 150, wool: 120, linen: 130, knit: 105, boucle: 120, velvet: 170, fleece: 130, leather: 170, straw: 120 }, FORCE = { denim: 0.62, jersey: 0.42, wool: 0.55, linen: 0.5, knit: 0.75, boucle: 0.7, velvet: 0.42, fleece: 0.5, leather: 0.55, straw: 0.7 };
export const clothReady = () => !!T.denim;
export async function loadCloth(base = '/engine/assets/cloth/') {
  await Promise.all(CLOTHS.map(async (k) => { if (T[k]) return; const im = new Image(); im.src = `${base}${k}.jpg`; await im.decode(); const mips = [];
    for (let n = 384; n >= 48; n /= 2) { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, n, n); const d = g.getImageData(0, 0, n, n), p = d.data;
      for (let i = 0; i < p.length; i += 4) { const v = p[i] - 128, a = Math.min(255, Math.abs(v) * 1.5); if (v < 0) { p[i] = 22; p[i + 1] = 22; p[i + 2] = 58; p[i + 3] = a; } else { p[i] = p[i + 1] = p[i + 2] = 255; p[i + 3] = a * 0.72; } } g.putImageData(d, 0, 0); const w = document.createElement('canvas'), R = n > 200 ? 3 : 4; w.width = w.height = n * R; const q = w.getContext('2d'); for (let a = 0; a < R; a++) for (let b = 0; b < R; b++) q.drawImage(c, a * n, b * n); mips.push(w); }
    T[k] = mips; }));
}
/** lay the cloth over what is clipped now. The threads follow the axes of the drawing, or o.ang from o.at (a sleeve) */
export function weave(g, kind, { at = [0, 0], ang = 0, force = 1, box = [-900, -900, 2400, 2400] } = {}) {
  const m = T[kind]; if (!m) return; const M = g.getTransform(), px = SPAN[kind] * Math.hypot(M.a, M.b); let i = 0; while (i < m.length - 1 && 384 / 2 ** (i + 1) >= px * 0.9) i++;
  // whole sheets of cloth, not a pattern fill: Chrome paints a repeated pattern on the processor and it takes five times longer
  const w = m[i], W = SPAN[kind] * w.width / (384 / 2 ** i), x0 = Math.floor(box[0] / W) * W, y0 = Math.floor(box[1] / W) * W; g.save(); g.translate(...at); g.rotate(ang); g.globalAlpha *= FORCE[kind] * force;
  for (let x = x0; x < box[0] + box[2]; x += W) for (let y = y0; y < box[1] + box[3]; y += W) g.drawImage(w, x, y, W, W); g.restore();
}
