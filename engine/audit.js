// audit.js: what is physically wrong in a frame. film.js makes it available as window.AUDIT; render.mjs --audit runs it.
// It looks at geometry, not at pixels: arms, hands, held props, bodies against the set, feet, things left in the air.
//   arm      an arm longer than a cartoon arm may be            cut      a hand outside the hero's canvas (drawn without a hand)
//   reach    a hand sent to a thing (handTo) that is not there  sunk     that hand is inside or behind the set
//   light    a face too dark or burnt out (render.mjs measures it in two real frames of every shot)
//   loose    a held prop that does not touch the hand           thick    fingers wrapped round something too thick for them
//   face     a prop or the set lies over an eye                 through  a wall, a roof or a table cuts head or chest
//   wrist    a held thing pointing where no wrist can turn it
//   edge     the side of the frame cuts a face in two
//   feet     soles in the air or in the floor                   jump     a hand or a hero jumps between two frames
//   blow     a blow without a wind-up or without a recoil      weight   a heavy thing goes up like a feather
//   idle     a whole shot in which nobody does anything         (these three only in film({ alive: true }); kit/action.js has the cure)
//   hair     hair of the skin's colour, a hat under a helmet (film({ detail: true }))
//   look     hair or clothes changed between shots
//   ghost, label, wire, fly, rain, smooth, dark, twin: seen.js, what people noticed in finished films
//   air      a thing that stopped moving in mid-air             name     hair, clothes, mouth or hand that does not exist
// A shot may allow a kind on purpose, with the reason: { cue, ok: { feet: 'she floats in space' }, shot(...) }.
import { THREE, W, H } from './cine.js';
import { HANDS, HAIR, OUTFITS, MOUTHS, BUILD, HATS, onBuild } from './hero2d.js';
import { CLOTHS } from './cloth.js';
import { seen } from './seen.js';

const V = (...a) => new THREE.Vector3(...a);
export const LIMIT = { arm: 360, reach: 295, thick: 96, mug: 60, handJump: 240, bodyJump: 0.3 };   // design units (a hero is 1000 tall), share of the height

export function auditor({ scene, cam, PEOPLE }) {
  const RC = new THREE.Raycaster(); let solids = [], prev = null; const looks = new Map(); const still = new Map(), track = new Map(), EDGE = Object.assign(document.createElement('canvas'), { width: 200, height: 200 }).getContext('2d', { willReadFrequently: true });
  const shown = (o) => { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; };
  const under = (o, g) => { for (let n = o; n; n = n.parent) if (n === g) return true; return false; };
  const cards = () => new Set(PEOPLE.flatMap(h => [h.mesh, ...Object.values(h.fronts ?? {}).map(f => f.m), ...Object.values(h.overs ?? {}).map(f => f.m)]));
  const collect = () => { solids = []; const skip = cards(); const walk = (o) => { if (!o.visible || o.userData.noAudit || o.userData.glassy) return;
    if (o.isMesh && !o.isInstancedMesh && !skip.has(o)) { const m = [].concat(o.material)[0]; if (m && !(m.transparent && ((m.opacity ?? 1) < 0.95 || m.depthWrite === false || /glass|window/i.test(m.name))) && !m.alphaTest && m.depthWrite !== false && m.side !== THREE.BackSide && !m.isShaderMaterial) solids.push(o); }
    for (const c of o.children) walk(c); }; walk(scene); };
  /** both faces of every surface count: a ray that starts inside a thing has to find its way out */
  const cast = (from, dir, near, far, list = solids) => { RC.set(from, dir); RC.near = near; RC.far = far; RC.camera = cam; const old = []; for (const o of list) for (const m of [].concat(o.material)) if (m.side !== THREE.DoubleSide) { old.push([m, m.side]); m.side = THREE.DoubleSide; }
    const r = RC.intersectObjects(list, false); for (const [m, s] of old) m.side = s; return r; };
  const fromCam = (p, far = 0, list) => { const d = p.clone().sub(cam.position), L = d.length(); return { L, hits: cast(cam.position, d.normalize(), 0.05, L + far, list) }; };
  const screen = (p) => { const v = p.clone().project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, v.z]; };
  const inFrame = (p, m = 0) => { const s = screen(p); return s[2] < 1 && s[0] > -m && s[0] < W + m && s[1] > -m && s[1] < H + m; };
  const cross = (a, b, list) => { const d = b.clone().sub(a), L = d.length(); return cast(a, d.normalize(), 0, L, list)[0]; };
  const label = (o) => { for (let n = o; n; n = n.parent) if (n.name && !/^(Object|mesh|Scene|Sketchfab|Root|node|defaultMaterial)/i.test(n.name)) return n.name.slice(0, 40); return o.geometry?.type?.replace('Geometry', '') ?? 'a thing'; };

  /** names that do not exist fall back silently to another look: "the hair is not the one I asked for" */
  const names = (h) => { const o = { ...h.design, ...(h.pose ?? {}) }, bad = []; const t = (k, v, set) => { if (v !== undefined && v !== null && !(v in set)) bad.push([k, v]); };
    const S = (a) => Object.fromEntries(a.map(x => [x, 1])); t('hair', o.hair, S(HAIR)); t('outfit', o.outfit, S(OUTFITS)); t('build', o.build, BUILD); for (const k of ['cloth', 'pantsCloth']) t(k, o[k], S([...CLOTHS, 'none'])); t('mouth', o.mouth, S(MOUTHS)); for (const i of ['handL', 'handR']) for (const v of typeof o[i] === 'object' && o[i] ? [o[i].a, o[i].b] : [o[i]]) t(i, v, HANDS); return bad; };

  const SN = seen({ scene, cam, PEOPLE, cast, fromCam: (p, far, list) => fromCam(p, far, list), screen, inFrame, label, under, pxOf: (h, p) => pxOf(h, p) });

  /** cheap part, run on every frame after setTime: lengths, cut hands, jumps. Returns [{ kind, who, msg, at:[x,y] }] */
  function quick(shot, light) { SN.flow(shot, light);
    const out = [], now = new Map(); const add = (kind, who, msg, p, r) => out.push({ kind, who, msg, at: screen(p).slice(0, 2), r });
    PEOPLE.forEach((h, i) => { if (!h.group.visible || !h.hands?.L) return; const who = `hero ${i + 1}${h.name ? ' ' + h.name : ''}`; const base = h.group.getWorldPosition(V()), pos = { base, L: null, R: null };
      for (const s of ['L', 'R']) { const q = h.hands[s]; if (!q) continue; const p = V(...h.d2w(...q.p, 0, true)); pos[s] = q.p; if (!inFrame(p, 60)) continue; const px = pxOf(h, p);
        const len = Math.hypot(q.p[0] - q.sh[0], q.p[1] - q.sh[1]); const short = h.aims?.[s]?.short; if (short > 25 && ((h.aims[s].k ?? 1) > 0.5 || h.aims[s].load)) add('arm', who, `the ${s} hand does not get there, ${Math.round(short / 10) * 10} units short: stand closer (hero.stepTo)`, p, px * 200); else if (h.aims?.[s] && !h.aims[s].load && (h.aims[s].k ?? 1) > 0.5 && len > LIMIT.reach) add('arm', who, `${s} arm is pulled out to ${(len / 200).toFixed(1)} of its hanging length, a rubber arm: stand ${((len - 240) / 1000 * h.height).toFixed(2)} closer, or let the near hand work and rest the far one`, p, px * 150); else if (len > LIMIT.arm + 25) add('arm', who, `${s} arm is ${(len / LIMIT.arm).toFixed(1)} times too long: move the hero ${((len - LIMIT.arm * 0.85) / 1000 * h.height).toFixed(2)} closer to what they reach for`, p, px * 130);
        const [x, y] = onBuild(h.design.build, ...q.p, h.body, true), R = 62, B = h.bounds; if (x - R < B[0] || x + R > B[2] || y - R < B[1] || y + R > B[3]) add('cut', who, `${s} hand is outside the canvas of the hero and is cut off`, p, px * 130); }
      const w = prev?.get(h), same = w && w.shot === shot; now.set(h, { ...pos, shot, v: same ? base.clone().sub(w.base) : null, walk: h.pose?.step !== undefined });   // v: a hero in a fast car moves far in every frame, that is a ride and no jump
      if (w && w.shot === shot) { if (inFrame(base, 200) && w.v && Math.max(base.distanceTo(w.base), w.v.length()) > LIMIT.bodyJump * h.height && base.clone().sub(w.base).distanceTo(w.v) > LIMIT.bodyJump * h.height && !w.jumped && (now.get(h).jumped = true)) add('jump', who, `the hero jumps ${(Math.max(base.distanceTo(w.base), w.v.length()) / h.height).toFixed(1)} of their height in one frame`, V(...h.d2w(300, 500, 0)), pxOf(h, base) * 400);
        else for (const s of ['L', 'R']) if (pos[s] && w[s]) { const d = Math.hypot(pos[s][0] - w[s][0], pos[s][1] - w[s][1]), p = V(...h.d2w(...pos[s], 0, true)); if (d > LIMIT.handJump && inFrame(p)) add('jump', who, `${s} hand jumps in one frame: blend the pose (act(), or handTo with k going 0..1)`, p, pxOf(h, p) * 200); } } });
    // what everybody does in this shot, for acts()
    let T = track.get(shot); if (!T) track.set(shot, T = { heroes: new Map(), n: 0, moving: 0, at: new Map() }); T.n++; let any = false;
    for (const o of scene.children) { if (!o.visible || o.isLight || o.isCamera || o.userData.heroCard || o.scale.x > 100 || !(o.isMesh || o.isGroup)) continue; const p = o.position, q = T.at.get(o); if (q && Math.hypot(p.x - q[0], p.y - q[1], p.z - q[2]) + Math.abs(o.rotation.z - q[3]) + Math.abs(o.rotation.x - q[4]) > 0.012 && inFrame(p)) any = true; T.at.set(o, [p.x, p.y, p.z, o.rotation.z, o.rotation.x]); } if (any) T.moving++;
    for (const h of PEOPLE) { if (!h.alive || !h.group.visible || !h.hands?.L) continue; const base = h.group.getWorldPosition(V()), px = pxOf(h, base) * 1000, i = PEOPLE.indexOf(h) + 1; if (!T.heroes.has(h)) T.heroes.set(h, { who: `hero ${i}${h.name ? ' ' + h.name : ''}`, H: h.height * h.group.getWorldScale(V()).y, list: [] }); const held = {}, b = h.body ?? { x: 0, y: 0, rot: 0 }, o = h.pose ?? {};
      for (const s of ['L', 'R']) { const x = h.held?.[s]; if (!x || x.free || !x.obj.visible || (x.load && s === 'R')) continue; const tip = x.obj.localToWorld(V(0, x.obj.userData.tip ?? 0, 0)).sub(base), at = x.obj.getWorldPosition(V()).sub(base); held[s] = { kg: x.obj.userData.kg ?? 0, tip, at }; }
      T.heroes.get(h).list.push({ n: T.n, base, px, seen: inFrame(V(...h.d2w(300, 400))), L: h.hands.L.p, R: h.hands.R.p, b: [b.x, b.y, b.rot * 400, (o.tilt ?? 0) * 200], held, busy: o.step !== undefined || h.mesh.position.y > 0.01 || ['talk', 'laugh', 'chew'].includes(o.mouth), face: `${o.mouth}|${o.eyeShape}|${o.handL?.b ?? o.handL}|${o.handR?.b ?? o.handR}`, p: V(...h.d2w(300, 500)) }); }
    prev = now; return out;
  }
  /** how things are done, looked at over the whole shot: after quick() has seen every frame of it */
  function acts(shot) { const T = track.get(shot), out = SN.flown(shot); if (!T) return out; const FPS = 30; let act = T.moving > T.n * 0.25, big = null;
    for (const [, h] of T.heroes) { const L = h.list, add = (kind, msg, q) => out.push({ kind, who: h.who, msg, n: q.n - 1, at: screen(q.p).slice(0, 2), r: Math.max(160, q.px * 0.5) }); if (!L.length) continue;
      for (const s of ['L', 'R']) { const tip = L.map(q => q.held[s]?.tip), H = h.H, v = tip.map((p, i) => p && tip[i - 1] ? p.distanceTo(tip[i - 1]) / H : 0); let from = 0;
        for (let i = 1; i < v.length; i++) { if (v[i] < 0.1 || i < from) continue; let k = i; while (k + 1 < v.length && v[k + 1] >= v[k] * 0.55) k++; let a = i; while (a > 0 && v[a - 1] > 0.02) a--; from = k + 10; const top = Math.max(...v.slice(a, k + 1)), after = v.slice(k + 1, k + 4); if (after.length < 3 || !tip[k + 3] || Math.min(...after) > top * 0.35 || Math.max(0, ...v.slice(k + 1, k + 16)) > top * 1.1) continue;   // it does not end in a blow, the thing is let go, or it is itself the wind-up of a faster one
          const st = i - 1, S = tip[k].clone().sub(tip[st]), l = S.length(); if (l < 0.2 * H) continue; S.divideScalar(l); if (st > 8) { let back = 0; for (let j = Math.max(0, st - 36); j < st; j++) if (tip[j]) back = Math.max(back, tip[j].clone().sub(tip[st]).dot(S)); if (back < 0.1 * H) add('blow', 'the blow comes without a wind-up: use strike() from kit/action.js, or move the tool away from the target first', L[k]); }
          const e = L.slice(k + 1, k + 13); if (e.length > 9) { const rng = (f) => Math.max(...e.map(f)) - Math.min(...e.map(f)); if (rng(q => q.held[s]?.tip.y ?? 0) / H < 0.012 && rng(q => q.b[1]) < 5 && rng(q => q.b[2]) < 5) add('blow', 'the blow stops dead: the tool should bounce and the body give (strike())', L[k]); } }
        // a heavy thing: how far it goes up in the shortest time a body can do it in
        const kg = Math.max(0, ...L.map(q => q.held[s]?.kg ?? 0)); if (kg >= 8) { const w = Math.min(1, Math.log(kg / 0.5) / Math.log(60)), D = Math.max(3, Math.round(0.28 * w * FPS)); for (let i = D; i < L.length; i++) { const p = L[i].held[s]?.at, q = L[i - D].held[s]?.at; if (p && q && (p.y - q.y) / H > 0.2) { add('weight', `${Math.round(kg)} kg fly up like a feather: heave() lifts slowly, or give grip() the true weight (kg)`, L[i]); break; } } } }
      const vis = L.filter(q => q.seen && q.px > 330); if (vis.length > L.length * 0.6) { const rng = (f) => Math.max(...vis.map(f)) - Math.min(...vis.map(f)), face = new Set(vis.map(q => q.face)).size; if (vis.some(q => q.busy) || Math.max(rng(q => q.L[0]), rng(q => q.L[1]), rng(q => q.R[0]), rng(q => q.R[1])) > 48 || Math.max(rng(q => q.b[0]), rng(q => q.b[1])) > 26 || rng(q => q.b[2]) > 40 || face > 2 || rng(q => q.base.x) + rng(q => q.base.y) + rng(q => q.base.z) > 0.12 * h.H) act = true; big ??= [h, vis[vis.length >> 1]]; } }
    if (!act && big && T.n >= 1.6 * FPS) out.push({ kind: 'idle', who: big[0].who, msg: `${(T.n / FPS).toFixed(1)} s and nobody does anything: give the shot an action (MOVES, act(), kit/action.js)`, n: big[1].n - 1, at: screen(big[1].p).slice(0, 2), r: Math.max(160, big[1].px * 0.5) });
    track.delete(shot); return out; }
  const pxOf = (h, p) => h.height * h.group.getWorldScale(V()).y / 1000 / (2 * Math.tan(cam.fov * Math.PI / 360) * Math.max(0.05, p.clone().sub(cam.position).dot(cam.getWorldDirection(V())))) * H;   // pixels per design unit

  /** ray part, every few frames */
  function deep(light) {
    collect(); const out = [], contacts = []; SN.deep(solids, light, (kind, who, msg, p, r) => out.push({ kind, who, msg, at: screen(p).slice(0, 2), r })); const heldAll = PEOPLE.flatMap(h => h.group.visible ? Object.values(h.held ?? {}).map(x => x.obj) : []);
    const add = (kind, who, msg, p, r) => out.push({ kind, who, msg, at: screen(p).slice(0, 2), r });
    PEOPLE.forEach((h, i) => { if (!h.group.visible || !h.hands?.L) return; h.group.updateMatrixWorld(true); const who = `hero ${i + 1}${h.name ? ' ' + h.name : ''}`, D = (x, y, z = 0) => V(...h.d2w(x, y, z)), DH = (x, y) => V(...h.d2w(x, y, 0, true)), HT = h.height, notMine = solids.filter(o => !under(o, h.group));
      const px = pxOf(h, D(300, 500)); if (px * 1000 < 150) return;   // too small to see any of this
      { const o = { ...h.design, ...(h.pose ?? {}) }, sig = JSON.stringify([o.hair, o.outfit, o.build, o.glasses, o.pattern, h.design.colors]); if (!looks.has(h)) looks.set(h, sig); else if (looks.get(h) !== sig) add('look', who, 'the hair, clothes or colours are not the ones this hero had before', D(300, 300), px * 300); }
      // hair that cannot be seen or does not fit, only for heroes with detail
      if (h.detail) { const o = { ...h.design, ...(h.pose ?? {}) }, c = o.colors ?? {}, rgb = (s) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), far = (a, b) => { if (!/^#\w{6}$/.test(a ?? '') || !/^#\w{6}$/.test(b ?? '')) return 999; const p = rgb(a), q = rgb(b); return Math.hypot((p[0] - q[0]) * 0.8, (p[1] - q[1]) * 1.2, (p[2] - q[2]) * 0.7); };
        if (o.helmet && HATS.has(o.hair)) add('hair', who, `a ${o.hair} does not fit under the helmet: take hair or bald`, D(300, 120), px * 300);
        if (!HATS.has(o.hair) && o.hair !== 'bald' && far(c.hair, c.skin) < 38) add('hair', who, 'the hair has the colour of the skin, the head looks bald', D(300, 120), px * 300);
        const cv = h.mesh.material.map.image, full = (x, y, w, H2) => { const q = w > 1 ? [200, 1] : [1, 200]; EDGE.clearRect(0, 0, 200, 200); EDGE.drawImage(cv, x, y, w, H2, 0, 0, ...q); const d = EDGE.getImageData(0, 0, ...q).data;   /* through a small canvas: reading the hero's own one would make Chrome paint it on the processor from then on */ let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) n++; return n > 1; };
        if (full(0, 0, cv.width, 1) || full(0, 0, 1, cv.height) || full(cv.width - 1, 0, 1, cv.height)) add('cut', who, 'hair, hat or arm is outside the canvas of the hero and is cut off: lean or raise it less', D(300, 100), px * 400); }
      for (const [k, v] of names(h)) add('name', who, `${k} "${v}" does not exist, another one is drawn instead`, D(300, 300), px * 300);
      // the frame cuts through the face: between a third of the head in and a sixth of it out nobody can read it, and it is no entrance either
      { const e = [150, 450].map(x => screen(D(x, 250))), xs = e.map(q => q[0]).sort((a, b) => a - b), wide = xs[1] - xs[0], out = Math.max(-xs[0], xs[1] - W) / wide, y = e[0][1];
        if (h.pose?.step === undefined && e.every(q => q[2] < 1) && wide > 70 && y > 0 && y < H && out > 0.16 && out < 0.85) { const inner = D(-xs[0] > xs[1] - W ? 362 : 238, 250, 0.02), { L, hits } = fromCam(inner, -HT * 0.02); if (inFrame(inner) && !hits.some(x => x.distance < L - HT * 0.02)) add('edge', who, `the ${-xs[0] > xs[1] - W ? 'left' : 'right'} side of the frame cuts through the face: turn the camera or move the hero`, D(300, 250), px * 320); } }
      for (const s of ['L', 'R']) { const q = h.hands[s], held = h.held?.[s], aim = h.aims?.[s]; if (!q || !(held || aim) || held?.free) continue; const c = DH(...q.p); if (!inFrame(c, 30)) continue;
        const ring = [[0, 0]]; for (const r of [24, 46, 62]) for (let a = 0; a < 8; a++) ring.push([Math.cos(a * 0.785) * r, Math.sin(a * 0.785) * r]); const f = [Math.cos(q.a) * 14, Math.sin(q.a) * 14], pts = ring.map(([x, y]) => DH(q.p[0] + x + f[0], q.p[1] + y + f[1])); contacts.push({ who, s, at: screen(c).slice(0, 2), r: px * 150 });
        if (held && held.obj.visible) { const own = solids.filter(o => under(o, held.obj)); if (!own.length) add('loose', who, `the ${s} hand holds a thing that is not visible (hidden, or never added to the scene)`, c, px * 200); else {
          const wire = () => { for (let g = -64; g <= 64; g += 4) for (const p of [DH(q.p[0] + g, q.p[1]), DH(q.p[0], q.p[1] + g)]) if (fromCam(p, HT, own).hits.length) return true; return false; };   // the handle of a bucket is thinner than the gaps between the samples
          if (!pts.some(p => fromCam(p, HT, own).hits.length) && !wire()) add('loose', who, `the prop in the ${s} hand does not touch the hand: check at / r in hold()`, c, px * 220);
          else if (['fist', 'grip', 'pinch'].includes(q.kind) && !held.load && !held.thumb) { const width = (dx, dy) => { let n = 0; for (const g of [-1, 1]) for (let r = 0; r <= 160; r += 12) { const p = DH(q.p[0] + dx * r * g, q.p[1] + dy * r * g); if (!fromCam(p, HT, own).hits.length) break; n += 12; } return n; };
            const w = Math.min(...[0, 0.785, 1.571, 2.356].map(a => width(Math.cos(q.a + a), Math.sin(q.a + a)))); if (w > (held.obj.userData.handle ? LIMIT.mug : LIMIT.thick) && q.kind !== 'pinch') add('thick', who, `the ${s} fingers close round something ${w} units thick: hold it by a handle (HANDLE), or lay it on the palm (hand: 'cup')`, c, px * 200); } } }
        if (aim?.over) { const p = V(...aim.p); if ((aim.k ?? 1) > 0.9 && !cross(V(p.x, p.y + HT * 0.03, p.z), V(p.x, p.y - HT * 0.07, p.z), notMine)) add('reach', who, `the ${s} hand is put on a table that is not there`, c, px * 200); }
        if (held?.bent > 0.6) add('wrist', who, `the ${s} wrist would have to break to hold it that way: move the hand (arm pose) or change dir`, c, px * 200);
        if (aim?.p && !aim.over && (aim.k ?? 1) > 0.9 && !held) { const near = pts.some(p => { const { L, hits } = fromCam(p, HT * 0.3, notMine); return hits.some(x => Math.abs(x.distance - L) < HT * 0.3); });
          if (!near) add('reach', who, `the ${s} hand reaches for a thing that is not there (handTo misses it by more than a hand)`, c, px * 200);
          const hid = pts.slice(0, 9).filter(p => { const { L, hits } = fromCam(p, -HT * 0.015, notMine); return hits.some(x => x.distance > L - HT * 0.45); }).length; if (hid >= 8 && !aim.hidden) add('sunk', who, `the ${s} hand is inside or behind what it should hold: bring the hero or the target towards the camera`, c, px * 200); } }
      // eyes
      const eyes = [[238, 250], [362, 250]].map(e => D(...e, 0.02)); if (eyes.every(p => inFrame(p)) && px * 1000 > 260) { let hidE = 0, pr = null; for (const [ex, ey] of [[238, 250], [362, 250]]) { const g = [[0, 0], [-34, 0], [34, 0], [0, -34], [0, 34]].filter(([x, y]) => { const { L, hits } = fromCam(D(ex + x, ey + y, 0.02), -HT * 0.02), q = hits.find(z => z.distance < L - HT * 0.02 && heldAll.some(o => under(z.object, o))); if (q) pr = q; return q; }); hidE = Math.max(hidE, g.length); } if (hidE >= 2) add('face', who, 'a held prop covers an eye: hold it lower or further from the head', D(300, 250), px * 300); else for (const p of eyes) { const { L, hits } = fromCam(p, -HT * 0.02); const x = hits[0]; if (x && x.distance < L - HT * 0.02) { const prop = heldAll.some(o => under(x.object, o)); if (!prop && L - x.distance < HT * 0.8) { add('face', who, `${prop ? 'a held prop' : label(x.object)} covers an eye`, p, px * 260); break; } } } }
      // the set through the head or the chest
      const see = (p) => inFrame(p) && !(() => { const { L, hits } = fromCam(p, -HT * 0.012); return hits.length; })(); const lines = [[[300, 120], [300, 300]], [[300, 300], [300, 440]], [[300, 440], [300, 600]], [[165, 260], [435, 260]], [[225, 560], [375, 560]]];
      for (const [a, b] of lines) { const A = D(...a), B = D(...b), x = cross(A, B, notMine); if (x && (see(A) || see(B))) { add('through', who, `${label(x.object)} cuts through the ${a[1] < 440 ? 'head' : 'chest'}`, x.point, px * 320); break; } }
      // soles: on something, not over it and not in it
      if (light !== 'space' && !(h.mesh.position.y > 0.005) && h.pose?.gait !== 'run') { const lift = (s) => Math.abs(h.pose?.feet?.[s]?.[1] ?? 0) > 8, ft = [[245, 'L'], [355, 'R']].filter(([, s]) => !lift(s) && h.pose?.step === undefined).map(([x]) => { const g = (x - 300) * BW(h) / 1000 * HT, y = HT * (1 - 0.968) - HT * 0.025; return h.group.localToWorld(V(g, y, 0)); });
        for (const p of ft) { if (h.outside || h.pose?.sit) break;   // in a car or on a seat
          { const hit = cast(p.clone().add(V(0, HT * 0.42, 0)), V(0, -1, 0), 0, HT * 0.4, notMine)[0], up = hit?.point; if (up && cast(p, V(0, 1, 0), 0, HT * 0.42, notMine).length % 2 /* inside a solid thing or under the ground; in a boat it is an even number */ && hit.distance < HT * 0.35 && inFrame(up) && !see(p.clone().add(V(0, HT * 0.03, 0)).lerp(cam.position, 0.012)) && see(up.clone().add(V(0, HT * 0.02, 0)).lerp(cam.position, 0.012))) { add('feet', who, `the legs are ${(HT * 0.42 - hit.distance).toFixed(2)} deep in ${label(hit.object)}, the feet cannot be seen`, up, px * 260); break; } }
          if (!inFrame(p) || !see(p.clone().add(V(0, HT * 0.03, 0)).lerp(cam.position, 0.012))) continue; const top = p.clone().add(V(0, HT * 0.22, 0)), hit = cast(top, V(0, -1, 0), 0, HT * 3, notMine)[0], gap = hit ? hit.distance - HT * 0.22 : 9;
          if (gap > HT * 0.045) { add('feet', who, hit ? `the feet hang ${gap.toFixed(2)} above ${label(hit.object)}` : 'there is no floor under the feet', p, px * 260); break; } if (gap < -HT * 0.07) { add('feet', who, `the feet are ${(-gap).toFixed(2)} deep in ${label(hit.object)}`, p, px * 260); break; } } } });
    return { issues: out, contacts };
  }
  const BW = (h) => (BUILD[h.design.build ?? 'normal'] ?? BUILD.normal)[0];

  /** things of the scene that moved in this film and now hang still in the air; t in seconds, every deep sample */
  function hanging(t, shot, last) { const out = [], hands = PEOPLE.filter(h => h.group.visible && h.hands?.L).flatMap(h => ['L', 'R'].map(s => [V(...h.d2w(...h.hands[s].p, 0, true)), h.height * 0.16])), skip = new Set(PEOPLE.map(h => h.group));
    for (const o of scene.children) { if (!o.visible || skip.has(o) || o.isLight || o.isCamera || o.userData.noAudit) continue; const m = o.matrixWorld.elements, key = [...m].map(v => v.toFixed(3)).join(), s = still.get(o); if (!s) { still.set(o, { key, t, shot, moved: 0 }); continue; }
      if (s.key !== key) { s.moved++; s.key = key; s.t = t; s.shot = shot; continue; } if (!s.moved || s.shot !== shot || t - s.t < 0.45) continue;
      const own = solids.filter(x => under(x, o)); if (!own.length) continue; const bx = new THREE.Box3(); own.forEach(x => bx.expandByObject(x)); const c = bx.getCenter(V()), z = bx.getSize(V()), big = Math.max(z.x, z.y, z.z); if (!inFrame(c) || big > 12) continue;
      if (hands.some(([p, r]) => bx.distanceToPoint(p) < r)) continue; const rest = solids.filter(x => !under(x, o)); let gap = 9; for (const [x, y] of [[0, 0], [-0.35, 0], [0.35, 0], [0, -0.35], [0, 0.35]]) { const hit = cast(V(c.x + x * z.x, bx.min.y + z.y * 0.3, c.z + y * z.z), V(0, -1, 0), 0, 20, rest)[0]; if (hit) gap = Math.min(gap, hit.distance - z.y * 0.3); }
      if (gap === 9) { const hit = cast(V(c.x, bx.max.y, c.z), V(0, -1, 0), 0, 20, rest)[0]; if (hit) gap = hit.distance - z.y; }   // driven deep into the ground
      if (gap > Math.max(0.05, big * 0.08)) { const s2 = screen(c), e = screen(c.clone().add(V(0, big / 2, 0))); out.push({ kind: 'air', who: label(o), msg: `hangs still in the air${gap < 9 ? `, ${gap.toFixed(2)} above the thing below` : ''}, nobody holds it`, at: s2.slice(0, 2), r: Math.max(90, Math.abs(s2[1] - e[1]) * 2) }); } }
    return out; }
  return { quick, deep, hanging, acts, solids() { collect(); return solids; }, smooth: SN.smooth, cast: SN.cast, reset() { prev = null; track.clear(); still.clear(); looks.clear(); } };
}
