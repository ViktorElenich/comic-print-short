// Voice timing for a scene: loads scene/timing.json written by audio/voice.py.
//   const T = await loadTiming();          // { words, phrases, cuts, duration, ... } or null without a voice
//   T.cuts[i]                              // start of shot i; T.cuts.at(-1) = end of film
//   at(T, 'dropped the spoon')             // start time of that phrase (script or on-screen spelling)
//   at(T, 'dropped the spoon', 'end')      // end of its last word
//   const wt = warper(oldCuts, T.cuts);    // map times written for an older cut onto the voice cut
//   wordSubs(g2, t, T.words)               // one spoken word at a time, low in the frame
const norm = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, '');
const NUM = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, thousand: 1000 };

export async function loadTiming(url = '/scene/timing.json') {
  try { const r = await fetch(url); return r.ok ? await r.json() : null; } catch { return null; }
}

/** a run of number words as the digits a transcript may hold: "two thousand" -> 2000, "eighteen sixty" -> 1860 */
function digits(ws) {
  let sum = 0, cur = 0; for (const w of ws) { const n = NUM[w]; if (n === 1000) { sum += (cur || 1) * 1000; cur = 0; } else if (n === 100) cur = (cur || 1) * 100; else cur += n; }
  return [String(sum + cur), ws.map((w, i) => (i && NUM[w] < 10 && NUM[ws[i - 1]] >= 20 && NUM[ws[i - 1]] < 100 ? null : String(NUM[w] + (NUM[w] >= 20 && NUM[w] < 100 && NUM[ws[i + 1]] < 10 ? NUM[ws[i + 1]] : 0)))).filter(Boolean).join('')];
}
export function at(T, phrase, edge = 'start', after = 0) {
  const q = phrase.split(/\s+/).map(norm).filter(Boolean), W = T.words.map(w => norm(w[0]));
  // first the exact number, so "two hundred" never lands on a "17"
  for (let i = 0; i < W.length; i++) {
    if (T.words[i][1] < after) continue;
    let k = 0, j = i;
    while (k < q.length && j < W.length) {
      if (W[j] === q[k]) { k++; j++; continue; }
      let m = k; while (m < q.length && NUM[q[m]] !== undefined) m++;
      if (m > k && digits(q.slice(k, m)).includes(W[j].match(/^\d+/)?.[0])) { k = m; j++; continue; }
      break;
    }
    if (k === q.length) return edge === 'end' ? T.words[j - 1][2] : T.words[i][1];
  }
  const eq = (a, b) => a === b || (NUM[b] !== undefined && /^\d/.test(a));   // "60" matches "sixty"
  for (let i = 0; i < W.length; i++) {
    if (T.words[i][1] < after) continue;
    let k = 0, j = i;
    while (k < q.length && j < W.length) {
      if (eq(W[j], q[k])) { k++; j++; continue; }
      if (NUM[q[k]] !== undefined && k > 0 && NUM[q[k - 1]] !== undefined) { k++; continue; }   // "two thousand" -> one word "2,000"
      break;
    }
    while (k < q.length && NUM[q[k]] !== undefined && k > 0) k++;
    if (k === q.length) { console.warn(`timing: no exact match for "${phrase}", took "${T.words[i][0]}"`); return edge === 'end' ? T.words[j - 1][2] : T.words[i][1]; }
  }
  throw new Error(`timing: phrase not found: "${phrase}"`);
}

export function warper(oldC, newC) {
  return (t) => {
    for (let i = 0; i < oldC.length - 1; i++)
      if (t <= oldC[i + 1] || i === oldC.length - 2) return newC[i] + (t - oldC[i]) / (oldC[i + 1] - oldC[i]) * (newC[i + 1] - newC[i]);
  };
}

// one word at a time, scale pop, white with a dark outline; y 1490 keeps faces clear
export function wordSubs(g, t, words, { y = 1490, size = 104, maxW = 860, ink = '#111118' } = {}) {
  let cur = null;
  for (let i = 0; i < words.length; i++) {
    const [w, a, e] = words[i], nx = i + 1 < words.length ? words[i + 1][1] : e + 0.4;
    if (t >= a - 0.04 && t < Math.min(nx, e + 0.45) - 0.01) { cur = [w, a]; break; }
  }
  if (!cur) return;
  const k = Math.min(1, (t - cur[1] + 0.04) / 0.08), sc = 0.82 + 0.18 * k + 0.05 * Math.sin(Math.min(1, k) * Math.PI);
  g.save(); g.translate(540, y); g.scale(sc, sc); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  let fs = size; g.font = `900 ${fs}px SF`; while (g.measureText(cur[0]).width > maxW && fs > 60) { fs -= 6; g.font = `900 ${fs}px SF`; }
  const bw = g.measureText(cur[0]).width / 2; (globalThis.__boxes ||= []).push({ kind: 'subtitle', text: cur[0], size: fs, x0: 540 - bw, y0: y - fs * 0.42, x1: 540 + bw, y1: y + fs * 0.42 });
  g.lineWidth = 22; g.strokeStyle = ink; g.strokeText(cur[0], 0, 0); g.fillStyle = '#ffffff'; g.fillText(cur[0], 0, 0); g.restore();
}
