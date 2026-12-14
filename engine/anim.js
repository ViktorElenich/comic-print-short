// Timing, easing, camera and flying-card helpers shared by every scene.
import { THREE, canvasTex, INK, W, H } from './comic.js';

export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const io = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;      // ease in-out cubic
export const oBack = (x) => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }; // pop overshoot
export const lerp = (a, b, k) => a + (b - a) * k;
export const L3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
export const seg = (t, a, b) => cl((t - a) / (b - a));
/** keyframes [[time, [values...]], ...] eased in-out between keys */
export function keys(t, ks) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 0; i < ks.length - 1; i++) { const [t0, v0] = ks[i], [t1, v1] = ks[i + 1]; if (t <= t1) return L3(v0, v1, io((t - t0) / (t1 - t0))); }
  return ks[ks.length - 1][1];
}
export function bez(p0, p1, p2, p3, k) { const u = 1 - k; return p0.map((_, i) => u * u * u * p0[i] + 3 * u * u * k * p1[i] + 3 * u * k * k * p2[i] + k * k * k * p3[i]); }

/** Camera rig: CAM = [[t, [px,py,pz, lx,ly,lz, (fov)]], ...]. Sets camera + DOF focus on the look point. */
export function camRig(cam, bokeh) {
  const look = new THREE.Vector3();
  return (t, CAM, aperture) => {
    const c = keys(t, CAM); cam.position.set(c[0], c[1], c[2]); look.set(c[3], c[4], c[5]); cam.lookAt(look);
    if (c[6]) { cam.fov = c[6]; cam.updateProjectionMatrix(); }
    if (bokeh) { bokeh.uniforms.focus.value = cam.position.distanceTo(look); if (aperture != null) bokeh.uniforms.aperture.value = aperture; }
    return look;
  };
}
/** world point -> screen px (after camera is set) */
const _v = new THREE.Vector3();
export function scr(cam, p) { _v.set(...p).project(cam); return [(_v.x + 1) / 2 * W, (1 - _v.y) / 2 * H]; }

/** pop-in with overshoot for 2D overlay text */
export function pop(g, t, t0, cx, cy, draw, dur = 0.28) { const k = seg(t, t0, t0 + dur); if (k <= 0) return; const s = oBack(k); g.save(); g.translate(cx, cy); g.scale(s, s); g.translate(-cx, -cy); draw(); g.restore(); }

/** flat cut-out card in the world (prop, effect, sticker). Returns a Group. */
export function card(scene, w, h, draw, scale = 1, lit = false) {
  const t = canvasTex(w, h, draw);
  const mat = lit ? new THREE.MeshLambertMaterial({ map: t, emissiveMap: t, emissive: new THREE.Color(0.6, 0.6, 0.6), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide })
    : new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w / 600 * scale, h / 600 * scale), mat);
  m.castShadow = true; m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: 0.4 });
  const g = new THREE.Group(); g.add(m); scene.add(g); return g;
}
/** a card with two flapping wings (bills, letters, moths, birds). body/wing draw on a 300x170 canvas, centre x=150 */
export function winged(scene, bodyDraw, wingDraw, scale = 1) {
  const g = card(scene, 300, 170, bodyDraw, scale); const wl = card(scene, 300, 170, wingDraw(-1), scale), wr = card(scene, 300, 170, wingDraw(1), scale);
  scene.remove(wl, wr); g.add(wl, wr); wl.position.z = wr.position.z = -0.002; return { g, wl, wr };
}
export function flap(w, t, speed, amp = 0.75) { const s = Math.sin(t * speed); w.wl.rotation.y = -amp * Math.max(0, s) - 0.1; w.wr.rotation.y = amp * Math.max(0, s) + 0.1; }
export const featherWing = (s) => (x) => { x.fillStyle = '#fff'; x.strokeStyle = INK; x.lineWidth = 8; x.beginPath(); x.moveTo(150, 70); x.quadraticCurveTo(150 + s * 150, -10, 150 + s * 140, 90); x.quadraticCurveTo(150 + s * 80, 70, 150, 90); x.fill(); x.stroke(); };

/** bouncing drop: returns height for a thing dropped from y0 at t=0 (s), radius r, 2 bounces, then rest */
export function bounceY(tt, y0, r, rest = 0.45, gy = 9.8) {
  const tf = Math.sqrt(2 * Math.max(0.001, y0 - r) / gy); if (tt < tf) return y0 - 0.5 * gy * tt * tt;
  let v = gy * tf * rest, t2 = tt - tf;
  for (let i = 0; i < 3; i++) { const tb = 2 * v / gy; if (t2 < tb) return r + v * t2 - 0.5 * gy * t2 * t2; t2 -= tb; v *= rest; }
  return r;
}

/** blink: true for 4 frames every 2.2-3.6 s (deterministic) */
export function blinking(t, seed = 1) { const period = 2.2 + (seed * 0.37 % 1.4); const ph = (t + seed * 0.9) % period; return ph < 4 / 30; }
