// Real glass: film({ rich: true }). It is drawn after everything solid and after the water, so what is inside stays visible,
// sharp and shaded: bent at the edges, tinted where the wall is thick, with the lamps and the room on its surface.
//   glass(geometry, { wall: 0.06, tint: '#bfe3d0', rough: 0.03, wob: 0.4 })    any closed shape as glass with walls this thick (metres)
//   const B = bottle(scene, { R: 10, L: 40, at: [0, 8, 0] });                  a bottle on its side along x (neck at +x), with cork
//        B.g group, B.inner = { c, r(u), x0, x1 } for water.fill() and to keep things inside, B.y0 = the table under it
//   aquarium(scene, [w, h, d], { at, wall })                                   an open tank; .inner = { box, c } for water.fill()
// The three things that used to break: DOF looks at the depth of what is inside (only the rim writes its own depth, so the edge
// stays sharp); ambient occlusion does not see glass at all; motion blur draws the glass anew in every sub-frame.
import { THREE, MAT, M, surface } from '../cine.js';
import { RICH, GLSL_K, GLSL_NOISE } from '../richstate.js';
import { coil } from './detail.js';

export function glassMat(o = {}) { const side = o.side ?? THREE.FrontSide, back = side === THREE.BackSide, u = { gWall: { value: o.wall ?? 0.05 }, gTint: { value: new THREE.Color(o.tint ?? '#bfe3d0') }, gWob: { value: o.wob ?? 0.35 }, gSize: { value: o.size ?? 1 }, gDust: { value: o.dust ?? 0.35 } };
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: o.rough ?? 0.04, metalness: 0, side, transparent: back, depthWrite: false, blending: back ? THREE.AdditiveBlending : THREE.NormalBlending, envMapIntensity: o.env ?? 1.15 }); m.userData.plain = true; m.userData.glass = u;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, RICH.U, RICH.k, u); s.vertexShader = 'varying vec3 vRW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vRW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = `uniform sampler2D tScene; uniform vec2 rRes; uniform float gWall, gWob, gSize, gDust; uniform vec3 gTint; varying vec3 vRW; ${GLSL_K}\n${GLSL_NOISE}\n` + s.fragmentShader
      .replace('#include <normal_fragment_maps>', `vec3 gFlat = normal; { vec3 q = vRW / gSize * 5.0; vec3 w = vec3(rn(q), rn(q + 7.7), rn(q + 15.1)) - 0.5; normal = normalize(normal + (viewMatrix * vec4(w, 0.0)).xyz * 0.10 * gWob); }`)
      .replace('#include <opaque_fragment>', `
        vec3 gV = normalize(vViewPosition); float nv = clamp(dot(normal, gV), 0.0, 1.0), nf = clamp(dot(gFlat, gV), 0.0, 1.0); float F = 0.04 + 0.62 * pow(1.0 - nf, 5.0);
        vec3 spec = min(reflectedLight.directSpecular, vec3(9.0)) + reflectedLight.indirectSpecular * (1.0 + 1.4 * pow(1.0 - nf, 2.0));
        ${back ? `outgoingLight = spec * 0.55 * kGlass * mix(vec3(1.0), gTint, 0.7);` : `
        // the wall: a ray crosses it twice, a longer way the flatter it comes in
        float sinT = sqrt(max(0.0, 1.0 - nf * nf)) / 1.5, way = 1.0 / sqrt(max(0.02, 1.0 - sinT * sinT * 1.96)); float edge = pow(1.0 - nf, 3.0);
        vec2 suv = gl_FragCoord.xy / vec2(textureSize(tScene, 0)); float px = gWall / max(vViewPosition.z, 0.1) * 1.9; vec2 off = -normal.xy * vec2(rRes.y / rRes.x, 1.0) * px * (0.35 + 0.9 * edge * way) * kGlass + (normal.xy - gFlat.xy) * 0.035 * kGlass;
        vec2 uv = clamp(suv + off, 0.002, 0.998); vec3 seen = texture2D(tScene, uv).rgb; if (edge > 0.02) { seen = vec3(texture2D(tScene, clamp(uv + off * 0.02, 0.002, 0.998)).r, seen.g, texture2D(tScene, clamp(uv - off * 0.02, 0.002, 0.998)).b); }
        vec3 T = pow(gTint, vec3(0.30 + 1.1 * pow(1.0 - nf, 1.8))); vec3 lit = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
        float rim = smoothstep(0.36, 0.08, nf) * 0.5; vec3 body = seen * T * (1.0 - F) * (1.0 - rim * 0.55) + gTint * lit * (0.016 + 0.22 * rim);
        float dust = gDust * smoothstep(0.5, 0.8, rn(vRW / gSize * vec3(2.3, 3.1, 2.7))) * smoothstep(0.2, 0.9, rn(vRW / gSize * 41.0)); body += lit * dust * 0.02;
        vec3 plastic = mix(texture2D(tScene, suv).rgb, lit * vec3(0.62, 0.68, 0.72), 0.16 + 0.55 * pow(1.0 - nf, 2.0)); outgoingLight = mix(plastic, body + spec, kGlass);`}
        diffuseColor.a = 1.0;
        #include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'richglass' + (back ? 'b' : ''); return m; }
const mark = (m) => { m.userData.stage = 'glass'; m.userData.noAO = m.userData.noAudit = m.userData.glassy = m.userData.noFoam = m.userData.noBake = true; m.castShadow = false; m.receiveShadow = false; m.raycast = () => {}; return m; };
export function glass(geo, o = {}) { const g = new THREE.Group(); if (!RICH.on) { const m = new THREE.Mesh(geo, MAT.glass(o.tint ?? '#cfe6ee')); m.userData.glassy = true; g.add(m); return g; }
  const front = mark(new THREE.Mesh(geo, glassMat(o))), back = mark(new THREE.Mesh(geo, glassMat({ ...o, side: THREE.BackSide }))); front.renderOrder = 1; back.renderOrder = 2;
  // the rim alone writes depth: focus on it is focus on the glass, through the middle the lens sees what is inside
  const rim = mark(new THREE.Mesh(geo, new THREE.ShaderMaterial({ colorWrite: false, depthWrite: true, transparent: true, vertexShader: 'varying vec3 vN, vP; void main(){ vN = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec3 vN, vP; uniform float k; void main(){ if (dot(normalize(vN), normalize(-vP)) > 0.30) discard; gl_FragColor = vec4(0.0); }' }))); rim.renderOrder = 3; g.add(front, back, rim); g.userData.noBake = true; return g; }

const S = (x) => x * x * (3 - 2 * x);
/** outline of a bottle: radius by the way along it, u = 0 bottom .. 1 mouth */
const outline = (R, L) => { const neck = R * 0.27, lip = R * 0.34, a = 0.62, b = 0.80; return (u) => { const x = u * L; if (x < R * 0.16) { const k = 1 - x / (R * 0.16); return R * (0.86 + 0.14 * Math.sqrt(1 - k * k)); } if (u < a) return R; if (u < b) return R + (neck - R) * S(Math.pow((u - a) / (b - a), 0.92)); if (u > 0.965) return lip; return neck; }; };
export async function bottle(scene, o = {}) { const R = o.R ?? 10, L = o.L ?? R * 3.3, at = o.at ?? [0, R, 0], w = o.wall ?? R * 0.035, f = outline(R, L), g = new THREE.Group(); g.position.set(...at); scene.add(g); const x0 = -L * 0.36;
  const N = 220, pts = []; for (let i = 0; i <= 14; i++) { const k = i / 14; pts.push(new THREE.Vector2(Math.max(1e-3, R * 0.86 * k), R * 0.10 * (1 - k * k) * 1.0)); } for (let i = 1; i <= N; i++) pts.push(new THREE.Vector2(f(i / N), i / N * L)); const lip = f(1); pts.push(new THREE.Vector2(lip * 0.96, L + lip * 0.06), new THREE.Vector2(lip * 0.72, L + lip * 0.06));
  const geo = new THREE.LatheGeometry(pts, 160); geo.rotateZ(-Math.PI / 2); geo.translate(x0, 0, 0); const G = glass(geo, { wall: w * 1.6, size: R, tint: o.tint ?? '#cbe8da', ...o.glass }); g.add(G);
  // cork, a cord round the neck, a seal
  const nr = f(0.9) - w, cx = x0 + L * 0.93, cork = M(new THREE.CylinderGeometry(nr * 1.0, nr * 0.94, L * 0.17, 40, 6), surface('stucco', { color: '#c49a68', rep: [3, 2], bump: 2.2, r: 0.95 }), [cx + L * 0.045, 0, 0], [0, 0, -Math.PI / 2], g); cork.name = 'cork';
  const cord = new THREE.Group(); cord.rotation.z = -Math.PI / 2; cord.position.x = x0 + L * 0.845; g.add(cord); const rr = R * 0.016; for (let i = 0; i < 9; i++) coil(cord, [0, i * rr * 1.95 - rr, 0], f(0.9) + rr * 0.8, { turns: 1.02 + 0.07 * (i % 3), r: rr, color: '#c9a063' });
  const inn = (u) => Math.max(0.01, f(u) - w), y = at[1]; return { g, glass: G, cork, R, L, inner: { axis: 'x', c: [at[0], y, at[2]], r: (u) => inn(u * 0.86 + 0.012), x0: at[0] + x0 + L * 0.012 + w, x1: at[0] + x0 + L * 0.872 }, y0: y - R }; }
export function aquarium(scene, [w, h, d], o = {}) { const t = o.wall ?? 0.02 * Math.max(w, d), at = o.at ?? [0, h / 2, 0], g = new THREE.Group(); g.position.set(...at); scene.add(g); const G = glass(new THREE.BoxGeometry(w, h, d), { wall: t * 2, size: h, ...o.glass }); g.add(G); return { g, glass: G, inner: { box: [w - 2 * t, h - 2 * t, d - 2 * t], c: at } }; }
