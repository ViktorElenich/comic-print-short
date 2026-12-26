// Heroes take the light of the scene: film({ heroLight: true }).
// Every frame each hero looks at the sun of the preset and at all lamps, spots and headlights near him, adds them up into one
// direction, and gets from it: the painted highlight and halftone on the right sides (hero2d.js, lightSide), a soft shade on the
// side away from the light, a coloured edge towards the light, a full edge when the light is behind, the shadow of the set and
// of held things across him, a little colour from the floor, and a soft contact shadow under the soles.
//   hero.rim = 0.4     how strong the bright edge is (rich films start at 0.38: a full edge there looks like a cut-out sticker)
//   hero.lightK = 0.5   half as strong;   hero.lightK = 0   flat, as before (a picture on a wall, a hero on a screen)
import * as THREE from 'three';
const V = (...a) => new THREE.Vector3(...a), lum = (c) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722, sat = (x) => Math.min(1, Math.max(0, x));

export const lightState = () => ({ uL: { value: V(0, 0, 1) }, uLW: { value: V(0, 1, 0) }, uA: { value: V() }, uB: { value: V() }, uAC: { value: new THREE.Color(0, 0, 0) }, uBC: { value: new THREE.Color(0, 0, 0) },
  uShade: { value: new THREE.Color(1, 1, 1) }, uGround: { value: new THREE.Color(1, 1, 1) }, uTint: { value: new THREE.Color(1, 1, 1) }, uAmt: { value: new THREE.Vector4() }, uH: { value: 1 } });

/** teaches one card material to take the light; st is shared by all cards of a hero, so hand and arm never differ from the body */
export function litCard(m, st, w, h) { m.heroLight = st; m.heroSize = [w, h];
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, st, { uM: { value: new THREE.Vector2(1 / w, 1 / h) } });
    s.vertexShader = 'uniform vec3 uLW; varying vec4 vHC; varying float vHY; uniform float uH;\n' + s.vertexShader.replace('#include <shadowmap_vertex>', `#include <shadowmap_vertex>
      vHY = position.y / uH; vHC = vec4(0.0);
      #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
        { vec3 hn = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0)); float sg = dot(hn, uLW) >= 0.0 ? 1.0 : -1.0;   // a step off the card, or it would lie in its own shadow
          vHC = directionalShadowMatrix[0] * vec4(worldPosition.xyz + uLW * 0.03 + hn * sg * 0.05, 1.0); }
      #endif`);
    s.fragmentShader = 'uniform vec3 uL, uLW, uA, uB, uAC, uBC, uShade, uGround, uTint; uniform vec4 uAmt; uniform vec2 uM; uniform float uH; varying vec4 vHC; varying float vHY;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
      { float vis = 1.0;
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
          vis = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, 1.0, directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowRadius, vHC);
          vis = mix(1.0, vis, smoothstep(0.12, 0.4, abs(uA.z)));
        #endif
        vec2 q = uM * uH; vec3 tx = diffuseColor.rgb;
        float px = q.x * float(textureSize(map, 0).x);   // the soft copies of the outline come from the smaller mips, equally soft at any size of the drawing
        #define HB(o, soft) textureLod(map, vMapUv + (o) * q, max(0.0, log2(px * (soft)))).a
        float ln = length(uL.xy); vec2 d = uL.xy / max(ln, 0.001); float sh = 0.0, ra = 0.0, rb = 0.0, ring = 0.0;
        for (int i = 1; i <= 6; i++) sh += 1.0 - HB(-d * 0.021 * float(i), 0.03); sh = smoothstep(0.0, 0.72, sh / 6.0) * clamp(ln * 1.5, 0.0, 1.0);
        float la = length(uA.xy), lb = length(uB.xy); vec2 a = uA.xy / max(la, 0.001), b = uB.xy / max(lb, 0.001);
        for (int i = 1; i <= 3; i++) { ra += 1.0 - HB(a * 0.0105 * float(i), 0.009); rb += 1.0 - HB(b * 0.0105 * float(i), 0.009); }
        for (int i = 0; i < 8; i++) { float w = float(i) * 0.7854; ring += 1.0 - HB(vec2(cos(w), sin(w)) * 0.015, 0.016); }
        ring = smoothstep(0.12, 0.6, ring / 8.0); ra = mix(ra / 3.0 * clamp(la * 1.6, 0.0, 1.0), ring, clamp(-uA.z * 1.3, 0.0, 1.0)); rb = mix(rb / 3.0 * clamp(lb * 1.6, 0.0, 1.0), ring, clamp(-uB.z * 1.3, 0.0, 1.0));
        float bk = clamp(-uL.z * 1.4, 0.0, 1.0); float dim = max(sh * uAmt.x, uAmt.y); dim = 1.0 - (1.0 - dim) * (1.0 - (1.0 - vis) * uAmt.w); dim *= 0.86; outgoingLight *= 1.0 + 0.3 * uAmt.x * (1.0 - dim) * (1.0 - bk);   // what the light does reach is brighter than before, so the face as a whole keeps its brightness
        outgoingLight *= uTint * mix(vec3(1.0), uShade, dim);
        outgoingLight *= mix(uGround, vec3(1.0), smoothstep(0.0, 0.42, vHY));
        outgoingLight += (tx + mix(0.05, 0.62, bk)) * (uAC * ra * vis + uBC * rb) * uAmt.z; }
      #include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'herolight5'; m.needsUpdate = true; }

/** all lamps that are on in this frame */
export function lampsOf(scene) { const q = []; scene.traverseVisible(o => { if ((o.isPointLight || o.isSpotLight) && o.intensity > 0) q.push(o); }); return q; }

const DOWN = V(0, -1, 0), RC = new THREE.Raycaster();
/** p: the light preset in use (film.js), lamps: lampsOf(scene) */
export function relight(hero, p, lamps, scene) { const st = hero.lit, G = hero.group, K = (hero.lightK ?? 1) * (hero.inScale ? 0.55 : 1);   /* in a car: half as strong, the roof would take the whole face */ G.updateWorldMatrix(true, false);
  const H = hero.height, c = G.localToWorld(V(0, H * 0.6, 0.05)), Q = G.getWorldQuaternion(new THREE.Quaternion()).invert(), sc = G.getWorldScale(V()).y;
  const sd = V(...p.cfg.dir).normalize(), eS = p.sun.visible === false ? 0 : p.sun.intensity * lum(p.sun.color), eF = p.sun.hemi.intensity, sum = sd.clone().multiplyScalar(eS), lampV = V(), lampC = new THREE.Color(0, 0, 0); let eL = 0;
  for (const l of lamps) { const at = l.getWorldPosition(V()), d = at.clone().sub(c), r = Math.max(0.35, d.length()); let e = l.intensity * lum(l.color) * Math.pow(r, -(l.decay ?? 2)); if (l.distance > 0) e *= Math.pow(sat(1 - Math.pow(r / l.distance, 4)), 2); d.divideScalar(d.length() || 1);
    if (l.isSpotLight) { const ax = l.target.getWorldPosition(V()).sub(at).normalize(), co = -ax.dot(d), c1 = Math.cos(l.angle), c0 = Math.cos(l.angle * (1 - (l.penumbra ?? 0))); e *= c0 > c1 ? sat((co - c1) / (c0 - c1)) : co > c1 ? 1 : 0; }
    if (e < 0.01) continue; eL += e; lampV.addScaledVector(d, e); lampC.r += l.color.r * e; lampC.g += l.color.g * e; lampC.b += l.color.b * e; }
  sum.add(lampV); const E = eS + eL, con = E ? sum.length() / (E + eF * 0.9 + 0.3) : 0, D = E ? sum.normalize().applyQuaternion(Q) : V(0, 0, 1);
  st.uL.value.copy(D); st.uLW.value.copy(sd); st.uA.value.copy(sd).applyQuaternion(Q); const lv = lampV.length(); st.uB.value.copy(lv ? lampV.divideScalar(lv) : V(0, 0, 1)).applyQuaternion(Q); st.uH.value = H;
  const hue = (o, col, k) => { const m = Math.max(col.r, col.g, col.b, 1e-4); return o.setRGB(col.r / m * k, col.g / m * k, col.b / m * k); };
  hue(st.uAC.value, p.sun.color, eS / (eS + 1.6)); hue(st.uBC.value, lampC, eL ? lv / (lv + 1.6) : 0);
  // the shade has the colour of the sky fill, never grey; the harder the light the deeper it is
  const f = p.sun.hemi.color, fm = Math.max(f.r, f.g, f.b, 1e-4), deep = 0.62 - 0.2 * con; st.uShade.value.setRGB(...[f.r, f.g, f.b].map(v => deep * (0.55 + 0.45 * v / fm)));
  // everything the light touches takes some of its colour: warm at a lamp, blue under the moon
  const fk = hero.rich ? 0.35 : 0.8, mix = [0, 1, 2].map(i => { const k = ['r', 'g', 'b'][i]; return (p.sun.color[k] * eS + lampC[k] * 1.0 + f[k] * eF * fk) / (E + eF * fk + 1e-4); }), mm = Math.max(...mix, 1e-4), tk = (hero.rich ? 0.35 + 0.35 * eL / (E + eF * fk + 1e-4) : 0.25 + 0.3 * eL / (E + eF + 1e-4)) * K; st.uTint.value.setRGB(...mix.map(v => 1 - (1 - v / mm) * tk));
  if (hero.rich) { const u = st.uShade.value; u.setRGB(...['r', 'g', 'b'].map((k, i) => u[k] * 0.4 + deep * (0.55 + 0.45 * mix[i] / mm) * 0.6)); }   // among many lamps the shade is lit by them too
  const g = p.sun.hemi.groundColor, gm = Math.max(g.r, g.g, g.b, 1e-4); st.uGround.value.setRGB(...[g.r, g.g, g.b].map(v => 1 - (1 - (0.72 + 0.28 * v / gm)) * 0.7 * K));
  const back = sat(-D.z * 1.4); st.uAmt.value.set(sat(con * 1.25) * K, back * con * 0.6 * K, (1.5 + 1.1 * back) * (hero.rim ?? (hero.rich ? 0.38 : 1)) * K, sat(con * 1.25) * (eS / (E || 1)) * K * (hero.mesh.receiveShadow ? 0.25 : 1));   // a scene that switched shadows on for its heroes by hand must not get them twice
  hero.lightNow = { con, back, dir: [D.x, D.y, D.z] };
  // the painted light: side -1..1, it crosses the middle quickly but without a jump
  const again = hero.setSide?.(Math.round((K ? Math.max(-1, Math.min(1, -D.x / 0.22)) : 1) * 20) / 20);
  // contact shadow
  const s = hero.contact ??= (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'), q = x.createRadialGradient(64, 64, 4, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.45, 'rgba(255,255,255,.62)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#0a0a1c', alphaMap: null, map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.geometry.rotateX(-Math.PI / 2); m.userData.noAO = true; m.raycast = () => {}; scene.add(m); return m; })();
  s.visible = false; if (!K || hero.inScale || hero.noContact) return again; const foot = G.localToWorld(V(0, 0, 0)); RC.set(foot.clone().add(V(0, 0.12 * H, 0)), DOWN); RC.near = 0; RC.far = 1.2 * H;
  const list = []; scene.traverseVisible(o => { if (o.isMesh && !o.isInstancedMesh && !own(o)) { const m = [].concat(o.material)[0]; if (m && m.depthWrite !== false && !(m.transparent && (m.opacity ?? 1) < 0.95) && m.side !== THREE.BackSide) list.push(o); } });
  const hit = RC.intersectObjects(list, false)[0]; if (!hit) return again; const up = Math.max(0, foot.y - hit.point.y) / H, o = sat(1 - up / 0.35); if (o < 0.02) return again;
  const w = H * sc * (0.36 + up * 0.5) * (hero.widthK ?? 1); s.visible = true; s.position.set(foot.x, hit.point.y + 0.006, foot.z); s.rotation.set(0, G.rotation.y, 0); s.scale.set(w, 1, w * 0.42); s.material.opacity = 0.62 * o * o * K; return again; }
const own = (o) => { for (let n = o; n; n = n.parent) if (n.userData.heroCard || n.userData.noRay) return true; return false; };
