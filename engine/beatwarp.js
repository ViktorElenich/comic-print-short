// beatwarp.js: put the events of a film on the beats of a track. anchors.json (next to the scene; the same file is read by audio/beats.py for the sounds):
//   { "first": 0.441, "bar": 1.0613, "points": [[0, 0], [2.95, { "bar": 2 }, "second storey"], [18.8, { "bar": 16, "plus": 0.708 }, "cross"], [32.2, 32]] }
// a point = [second on the clock the scene is written in, second of the film or a bar of the track, what lands there].
// const warp = beatWarp(await (await fetch('/scene/anchors.json')).json());  t = warp(T): film second -> scene second. Smooth, never backwards.
export function beatWarp({ first = 0, bar = 1, points }) {
  const y = points.map(p => p[0]), x = points.map(p => typeof p[1] === 'number' ? p[1] : first + bar * p[1].bar + (p[1].plus ?? 0)), n = x.length, h = [], d = [], k = [];
  for (let i = 1; i < n; i++) { h.push(x[i] - x[i - 1]); d.push((y[i] - y[i - 1]) / h[i - 1]); if (!(h[i - 1] > 0 && d[i - 1] > 0)) throw new Error(`anchors.json: point ${i + 1} (${points[i][2] ?? y[i]}) goes back in time`); }
  const end = (h0, h1, d0, d1) => { const q = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1); return q * d0 <= 0 ? 0 : d0 * d1 <= 0 && Math.abs(q) > 3 * Math.abs(d0) ? 3 * d0 : q; };   // Fritsch-Carlson, the same as scipy's PCHIP
  for (let i = 0; i < n; i++) k.push(n === 2 ? d[0] : i === 0 ? end(h[0], h[1], d[0], d[1]) : i === n - 1 ? end(h[n - 2], h[n - 3], d[n - 2], d[n - 3]) : (() => { const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; return (a + b) / (a / d[i - 1] + b / d[i]); })());
  return (T) => { if (T <= x[0]) return y[0]; if (T >= x[n - 1]) return y[n - 1]; let i = 0; while (T > x[i + 1]) i++; const s = (T - x[i]) / h[i], r = 1 - s; return y[i] * (1 + 2 * s) * r * r + k[i] * h[i] * s * r * r + y[i + 1] * s * s * (3 - 2 * s) + k[i + 1] * h[i] * s * s * (s - 1); };
}
