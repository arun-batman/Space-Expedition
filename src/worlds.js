import * as T from 'three';
import { Kit, PI, clamp, lerp, smooth, rng, solid, glow, sky, stars, planet, hull, noise, fbm } from './kit.js';

const PAL = { moon: ['#a39db5', '#cdc7da', '#837c98'], mars: ['#d2714a', '#e89a66', '#a14a3a'] };
// far hills, shared by the surface and by the ship's windows after landing
export function horizon(world, y = 0) {
  const g = new T.Group(), n = 72, r = rng(world === 'moon' ? 2 : 6), P = PAL[world];
  const pos = [], col = [], push = (v, c) => { pos.push(...v); col.push(c.r, c.g, c.b); }, A = P.map(x => new T.Color(x));
  for (let ring = 0; ring < 3; ring++) {
    const d = [330, 470, 700][ring], hh = [26, 60, 110][ring], top = []; for (let i = 0; i < n; i++) { const a = i / n * PI * 2; top.push(hh * (.25 + fbm(Math.cos(a) * 3 + ring * 9, Math.sin(a) * 3, 4) * (world === 'mars' ? 1 : .8)) + r() * hh * .12); }
    if (world === 'mars') for (let i = 0; i < n; i++) if (noise(i * .16, ring * 5) > .5) top[i] = hh * .75 + (i % 2); // flat-topped mesas
    const v = (i, k, h, o) => { const a = (i % n + (k === 1 ? .0 : 0)) / n * PI * 2; return [Math.sin(a) * (d + o), h, -Math.cos(a) * (d + o)]; };
    for (let i = 0; i < n; i++) { const a = v(i, 0, -8, -90), b = v(i + 1, 0, -8, -90), c = v(i + 1, 1, top[(i + 1) % n], 0), e = v(i, 1, top[i], 0), q = new T.Color().copy(A[0]).lerp(A[r() > .5 ? 1 : 2], r() * .5), q2 = new T.Color().copy(A[0]).lerp(A[1], r() * .6);
      push(a, q); push(b, q); push(c, q); push(a, q2); push(c, q2); push(e, q2); }
  }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const m = solid(); m.side = T.DoubleSide; g.add(new T.Mesh(geo, m));
  const f = new T.Mesh(new T.CircleGeometry(900, 48).rotateX(-PI / 2), new T.MeshLambertMaterial({ color: P[0] })); f.position.y = -6; g.add(f); g.position.y = y; return g;
}

const SPOTS = {
  moon: { m_dust: [9, 27], m_buggy: [-24, 34], m_mirror: [-52, 12], m_rock: [-47, -34], m_earth: [-8, -56], m_ice: [44, -52], m_sun: [64, -6], m_crater: [44, 38] },
  mars: { r_dust: [9, 27], r_rover: [-24, 32], r_river: [-55, 8], r_heli: [-46, -36], r_sunset: [-4, -62], r_cliff: [58, -40], r_oxygen: [36, 6], r_devil: [40, 48] },
};
const S0 = 520, CN = 190, CS = S0 / CN;

export function makeSurface(world) {
  const moon = world === 'moon', scene = new T.Scene(), spots = SPOTS[world], mat = solid(), gm = glow(), P = PAL[world].map(x => new T.Color(x));
  const R = rng(moon ? 11 : 23);
  // ---- ground
  const craters = [];
  if (moon) { craters.push([44, 52, 13, 4.2], [44, -70, 17, 8]); for (let i = 0; i < 70; i++) { const a = R() * PI * 2, d = 28 + Math.sqrt(R()) * 220, r = 2.5 + R() * R() * 16; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (Object.values(spots).every(s => Math.hypot(s[0] - x, s[1] - z) > r * 1.6 + 5)) craters.push([x, z, r, r * .26]); } }
  else for (let i = 0; i < 12; i++) { const a = R() * PI * 2, d = 110 + R() * 130, r = 5 + R() * 12; craters.push([Math.cos(a) * d, Math.sin(a) * d, r, r * .16]); }
  const riverX = z => -60 + Math.sin(z * .035) * 12 + Math.sin(z * .09) * 3;
  const cliffX = z => 64 + (fbm(z * .05, 3) - .5) * 14 + Math.max(0, z + 5) * .9;
  const raw = (x, z) => {
    let h = (fbm(x * .02 + 9, z * .02 + 4, 1, 4) - .5) * (moon ? 9 : 6) + (noise(x * .16, z * .16) - .5) * .45;
    if (!moon) { h += Math.sin(x * .22 + fbm(x * .03, z * .03) * 9) * .22; const rd = Math.abs(x - riverX(z)); h -= (1 - smooth(4, 11, rd)) * 2.6; const c = x - cliffX(z); h += (smooth(0, 5, c) * .4 + smooth(6, 10, c) * .3 + smooth(12, 16, c) * .3) * 21; }
    return h;
  };
  const height = (x, z) => {
    let h = raw(x, z);
    for (const [cx, cz, r, d] of craters) { const q = Math.hypot(x - cx, z - cz) / r; if (q < 1.7) h += q < 1 ? lerp(-d, d * .28, q * q * q) : d * .28 * (1 - smooth(1, 1.7, q)); }
    const f = 1 - smooth(10, 26, Math.hypot(x, z)); h = lerp(h, 0, f);
    for (const id in spots) { if (id === 'm_crater' || id === 'm_ice' || id === 'r_river') continue; const [a, b] = spots[id], d = Math.hypot(x - a, z - b); if (d < 11) h = lerp(h, raw(a, b) * (1 - (1 - smooth(10, 26, Math.hypot(a, b)))), 1 - smooth(4, 11, d)); }
    return h;
  };
  const H = new Float32Array((CN + 1) * (CN + 1)), hi = (i, j) => H[j * (CN + 1) + i]; for (let j = 0; j <= CN; j++) for (let i = 0; i <= CN; i++) H[j * (CN + 1) + i] = height(-S0 / 2 + i * CS, -S0 / 2 + j * CS);
  const ground = (x, z) => { const u = clamp((x + S0 / 2) / CS, 0, CN - .001), v = clamp((z + S0 / 2) / CS, 0, CN - .001), i = u | 0, j = v | 0, a = u - i, b = v - j; return a + b < 1 ? hi(i, j) + (hi(i + 1, j) - hi(i, j)) * a + (hi(i, j + 1) - hi(i, j)) * b : hi(i + 1, j + 1) + (hi(i, j + 1) - hi(i + 1, j + 1)) * (1 - a) + (hi(i + 1, j) - hi(i + 1, j + 1)) * (1 - b); };
  {
    const pos = new Float32Array(CN * CN * 18), col = new Float32Array(CN * CN * 18), c = new T.Color(), bands = ['#b55438', '#e9a06d', '#c9663f', '#f0bd8c', '#9c4535', '#dd8556'].map(x => new T.Color(x)); let o = 0;
    const tri = (...v) => { let x = 0, y = 0, z = 0; for (let i = 0; i < 3; i++) { pos.set(v[i], o + i * 3); x += v[i][0] / 3; y += v[i][1] / 3; z += v[i][2] / 3; }
      const n = noise(x * .5, z * .5), f = fbm(x * .03 + 30, z * .03, 2, 3); c.copy(P[0]).lerp(P[1], smooth(.35, .7, f) * .8).lerp(P[2], n * .22);
      const steep = Math.max(v[0][1], v[1][1], v[2][1]) - Math.min(v[0][1], v[1][1], v[2][1]); if (!moon && steep > 1.1 && x > 30) c.copy(bands[2]).lerp(bands[0], n * .5); else if (!moon && Math.abs(x - riverX(z)) < 6) c.lerp(bands[3], .55);
      if (moon) { for (const [cx, cz, r] of craters) { const q = Math.hypot(x - cx, z - cz) / r; if (q > .85 && q < 1.25) c.lerp(P[1], .9); else if (q < .85) c.lerp(P[2], .35); } const [, , ir] = craters[1], q = Math.hypot(x - 44, z + 70) / ir; if (q < .72) c.set('#3b3566').lerp(new T.Color('#a9e2f3'), n > .56 ? .8 : .08); }
      for (let i = 0; i < 3; i++) col.set([c.r, c.g, c.b], o + i * 3); o += 9; };
    for (let j = 0; j < CN; j++) for (let i = 0; i < CN; i++) { const x = -S0 / 2 + i * CS, z = -S0 / 2 + j * CS, X = x + CS, Z = z + CS, a = [x, hi(i, j), z], b = [x, hi(i, j + 1), Z], d = [X, hi(i + 1, j), z], e = [X, hi(i + 1, j + 1), Z]; tri(a, b, d); tri(b, e, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.receiveShadow = true; scene.add(m);
  }
  scene.add(horizon(world, -2));
  // ---- light and sky
  const sunDir = new T.Vector3(...(moon ? [.8, .36, .42] : [-.35, .62, .5])).normalize();
  const dome = moon ? sky('#05040d', '#0b0918', { sun: sunDir.toArray(), halo: '#fff2d6', size: 900, disc: 1 }) : sky('#b9745f', '#f2bf8f', { sun: sunDir.toArray(), halo: '#ffe9cf', size: 26, disc: 1, curve: .7 }); scene.add(dome);
  const st = stars(1800); st.material.opacity = moon ? 1 : 0; scene.add(st);
  const hemi = new T.HemisphereLight(moon ? '#b9b4e6' : '#ffd9b8', moon ? '#5a5280' : '#a3503f', moon ? 1.15 : 1.7), key = new T.DirectionalLight(moon ? '#fff4e0' : '#ffe2bd', moon ? 4.3 : 2.3); scene.add(hemi, key, key.target);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 10, far: 260 }); key.shadow.bias = -.0008; key.shadow.normalBias = .12;
  if (!moon) scene.fog = new T.Fog('#eeb287', 90, 620);
  // ---- scattered stones
  const free = (x, z, r) => Math.hypot(x, z) > 15 + r && Object.values(spots).every(s => Math.hypot(s[0] - x, s[1] - z) > 5 + r), cols = [], M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler();
  const scatter = (n, r0, r1, spread, tint) => { const k = new Kit(); k.rock(1, '#fff', 0, 0, 0, 3); const im = new T.InstancedMesh(k.g[0], solid(), n), c = new T.Color(); im.castShadow = r1 > .4; im.receiveShadow = true;
    for (let i = 0; i < n; i++) { let x, z, r = r0 + R() * R() * (r1 - r0), t = 0; do { const a = R() * PI * 2, d = 8 + Math.sqrt(R()) * spread; x = Math.cos(a) * d; z = Math.sin(a) * d; } while (!free(x, z, r) && t++ < 20); M.compose(new T.Vector3(x, ground(x, z) + r * .12, z), Q.setFromEuler(E.set(R() * .5, R() * 6, R() * .5)), new T.Vector3(r, r * (.7 + R() * .5), r)); im.setMatrixAt(i, M); im.setColorAt(i, c.copy(P[2]).lerp(P[tint], R())); if (r > .7) cols.push([x, z, r * .85]); } im.frustumCulled = false; scene.add(im); };
  scatter(160, .5, moon ? 2.6 : 3.2, 210, 1); scatter(1300, .05, .3, 115, 1);

  // ---- our ship
  const k = new Kit(), kg = new Kit(), ship = new T.Group();
  { const a = new Kit(), b = new Kit(); hull(a, b, { legs: true }); a.place(0, 0, 5.2, 0, q => { q.box(3, 3.4, .5, '#3a2d63', 0, 2.2, 0); q.box(2.2, 2.6, .55, '#cfc7e6', 0, 2, .03); q.box(2.6, .16, 8.2, '#b5adcb', 0, -1.5, 3.7, .48, 0, 0, 0); for (let i = 0; i < 9; i++) q.box(2.5, .08, .12, '#f9c74f', 0, .25 - i * .425, .45 + i * .82, 0, 0, 0, 0); for (const s of [-1, 1]) q.box(.08, .08, 8.2, '#f26d50', s * 1.3, -.6, 3.7, .48, 0, 0, 0); }); b.box(1.7, .12, .08, '#fff3c9', 0, 4.1, 5.5); const m = a.build(mat); ship.add(m, b.build(gm, false)); ship.position.y = 3.95; scene.add(ship); cols.push([0, 0, 9]); }
  // ---- things to find
  const hots = [], anim = [], spot = (id, fn, o = {}) => { const [x, z] = spots[id], y = ground(x, z); if (fn) k.place(x, y, z, o.ry || 0, q => fn(q, y)); if (o.glow) kg.place(x, y, z, o.ry || 0, o.glow); if (o.r) cols.push([x, z, o.r]); hots.push({ id, pos: new T.Vector3(x, y + (o.y || 1.2), z), reach: o.reach || 4.2, look: o.look && new T.Vector3(...o.look) }); return [x, y, z]; };
  const W = '#ece8f6', INK = '#3a2d63', CO = '#f26d50', SUN = '#f9c74f', TEAL = '#35a99f', MET = '#b5adcb', GOLD = '#e0a43a', out = {};
  const wheel = (q, x, y, z, r, c = INK) => { q.cyl(r, r, r * .62, c, x, y, z, 0, 0, PI / 2, 18); q.cyl(r * .5, r * .5, r * .66, MET, x, y, z, 0, 0, PI / 2, 12); };
  if (moon) {
    spot('m_dust', q => { q.cyl(.04, .04, 1.1, MET, 0, .5, 0, .12); q.box(.3, .34, .05, SUN, 0, .05, -.06, .12); q.box(.8, .5, .55, W, 1, .25, .3, 0, .4); q.box(.84, .08, .58, CO, 1, .5, .3, 0, .4); for (let i = 0; i < 3; i++) q.cyl(.08, .08, .2, TEAL, .8 + i * .2, .6, .25 + i * .07); }, { y: .6, r: .5 });
    spot('m_crater', q => { q.cyl(.03, .03, 1.8, MET, 1.5, .9, 0); q.box(.7, .42, .03, SUN, 1.87, 1.6, 0); }, { reach: 5, look: [44, ground(44, 64) + .5, 64] });
    { const e = planet('earth', 40); e.scale.setScalar(46); e.position.set(-60, 190, -880); e.rotation.y = 2; scene.add(e); out.earth = e; anim.push(t => e.rotation.y = 2 + t * .01); spot('m_earth', q => { q.box(2.2, .12, .6, SUN, 0, .5, .6); for (const s of [-.9, .9]) q.box(.1, .5, .5, INK, s, .25, .6); q.cyl(.05, .05, 1.2, INK, 1.9, .6, -.6); q.cyl(.12, .09, .55, W, 1.9, 1.3, -.6, PI / 2 + .3); }, { look: [-60, 190, -880], r: .9, reach: 4.6 }); }
    spot('m_rock', q => { q.rock(3.4, '#e6e1ee', 0, 1.5, 0, 4, .95); q.rock(1.5, '#d3cde0', 3.2, .5, 1.6, 7); q.rock(.9, '#f1edf6', -2.9, .3, 2, 9); }, { r: 3.4, reach: 10, y: 2.6 });
    spot('m_ice', q => { q.box(1.2, .15, 1.2, INK, 2.2, .08, 0); q.cyl(.1, .1, 3, MET, 2.2, 1.5, 0); q.cyl(.22, .05, .7, SUN, 2.2, .35, 0); q.box(.6, .7, .6, TEAL, 2.2, 2, 0); }, { reach: 5.2, look: [44, ground(44, -68), -68], glow: q => q.box(.3, .12, .02, '#c9f4ff', 2.2, 2.1, .31, 0, 0, 0, 0) }); cols.push([46.2, -52, .7]);
    { const [x, y, z] = spot('m_sun', q => { q.cyl(.25, .4, 9, W, 0, 4.5, 0); q.cyl(1.2, 1.5, .3, INK, 0, .15, 0); for (let i = 0; i < 3; i++) q.place(0, 0, 0, i * 2.09, p => p.cyl(.07, .07, 3.6, MET, 0, 1.5, 1, -.6)); }, { r: 1.6, reach: 13, y: 1.8, look: [64, 8, -6] }); const a = new Kit(), g = new Kit(); a.box(4.4, 6, .12, '#ece8f6', 0, 0, 0); for (let i = 0; i < 4; i++) a.box(4.4, .14, .14, '#f26d50', 0, -2.4 + i * 1.6, -.1); a.box(.3, 6, .2, '#8d74d6', 0, 0, -.12); for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) g.box(1, .9, .02, (i + j) % 2 ? '#3f5fc4' : '#4c74dd', (i - 1.5) * 1.07, (j - 2.5) * .97, .07, 0, 0, 0, 0); const gr = new T.Group(), gs = g.build(mat); gr.add(a.build(mat), gs); gr.position.set(x, y + 9, z); gr.rotation.y = Math.atan2(sunDir.x, sunDir.z); scene.add(gr); anim.push(t => gr.rotation.y = Math.atan2(sunDir.x, sunDir.z) + Math.sin(t * .2) * .06); }
    spot('m_mirror', q => { q.box(1.5, .12, 1.5, INK, 0, .1, 0); q.box(1.3, .14, 1.3, MET, 0, .5, 0, .45); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const u = (i - 2.5) * .2, v = (j - 2.5) * .2; q.cyl(.07, .07, .04, '#c9f4ff', u, .58 - v * Math.sin(.45) + .02, v * Math.cos(.45) + .04, .45, 0, 0, 10); } }, { r: 1, y: .6 });
    spot('m_buggy', q => buggy(q), { r: 1.9, ry: .6, reach: 4.6, y: 1 });
  } else {
    spot('r_dust', q => { q.cyl(.04, .04, 1.1, MET, 0, .5, 0, .12); q.box(.3, .34, .05, SUN, 0, .05, -.06, .12); q.box(.8, .5, .55, W, 1, .25, .3, 0, .4); q.box(.84, .08, .58, TEAL, 1, .5, .3, 0, .4); }, { y: .6, r: .5 });
    { const r = rng(6), k2 = []; spot('r_river', q => { for (let i = 0; i < 150; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * 6, s = .1 + r() * .24, x = Math.cos(a) * d, z = Math.sin(a) * d; q.add(new T.SphereGeometry(s, 8, 6).scale(1.2, .6, 1), ['#c98568', '#8d5a5c', '#e9b98f', '#a56f66'][i % 4], x, ground(spots.r_river[0] + x, spots.r_river[1] + z) - ground(...spots.r_river) + s * .25, z, 0, r() * 3); } }, { y: .4 }); }
    { const BC = ['#a84b37', '#e9a06d', '#c9663f', '#f3c596', '#9c4535', '#dd8556', '#efb488'], pos = [], g = new T.BufferGeometry(), y0 = ground(58, -40) - 1.2; // layers of old lake mud
      for (let i = 0; i < 7; i++) { pos.length = 0; const X = z => cliffX(z) - 1.5 + i * 2.1 + (noise(z * .5, i * 7) - .5) * 1.7 + (noise(z * .13, i * 3 + 50) - .5) * 2, a = y0 + i * 3 + (i ? (i % 3) * .5 : -2), b = y0 + (i + 1) * 3 + ((i + 1) % 3) * .5; for (let z = -150; z < 12; z += 2) { const p = X(z), q = X(z + 2); pos.push(p, a, z, p - .25, b, z, q, a, z + 2, q, a, z + 2, p - .25, b, z, q - .25, b, z + 2, p - .25, b, z, p + 6, b + .2, z, q - .25, b, z + 2, q - .25, b, z + 2, p + 6, b + .2, z, q + 6, b + .2, z + 2); } const s = new T.BufferGeometry(); s.setAttribute('position', new T.Float32BufferAttribute(pos.slice(), 3)); s.computeVertexNormals(); const idx = s.attributes.position.array; for (let t = 0; t < idx.length; t += 9) for (let v = 0; v < 3; v++) { const o = t + 3 + v, p = t + 6 + v, h = idx[o]; idx[o] = idx[p]; idx[p] = h; } s.computeVertexNormals(); k.add(s, BC[i]); } }
    spot('r_cliff', null, { reach: 7, y: 2, look: [78, ground(58, -40) + 8, -44] });
    spot('r_rover', q => { for (const x of [-1, 1]) for (const z of [-1.1, 0, 1.1]) wheel(q, x, .34, z, .34); for (const x of [-.85, .85]) q.box(.1, .1, 2.2, MET, x, .72, 0); q.box(1.5, .5, 2.1, W, 0, 1.02, 0); q.box(1.54, .06, 2.14, CO, 0, 1.28, 0); q.cyl(.06, .06, 1.2, MET, .45, 1.85, -.8); q.box(.6, .3, .34, W, .45, 2.5, -.8); q.cyl(.09, .09, .06, INK, .32, 2.5, -.99, PI / 2); q.cyl(.09, .09, .06, INK, .58, 2.5, -.99, PI / 2); q.cyl(.45, .3, .12, SUN, -.3, 1.45, .5, .4); q.box(.1, .1, 1.1, MET, -.5, 1.1, -1.5, .35); q.box(.28, .28, .28, TEAL, -.5, 1.3, -2.05); }, { r: 1.7, ry: -.6, reach: 4.6, y: 1.2 });
    { const [x, y, z] = spot('r_heli', q => { q.box(.5, .42, .4, GOLD, 0, .85, 0); for (const s of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) q.cyl(.02, .03, 1, INK, s[0] * .42, .4, s[1] * .42, s[1] * -.6, 0, s[0] * .6, 8); q.cyl(.03, .03, 1, MET, 0, 1.5, 0); q.box(.5, .03, .34, '#3f5fc4', 0, 2.02, 0); q.cyl(1.6, 1.6, .03, '#f9c74f', 0, .02, 0, 0, 0, 0, 32); }, { r: .9, y: 1 }); for (const [h, s] of [[1.4, 1], [1.62, -1]]) { const b = new Kit(); b.box(3.2, .025, .2, W, 0, 0, 0); b.box(.3, .03, .2, CO, 1.45, 0, 0); b.box(.3, .03, .2, CO, -1.45, 0, 0); const m = b.build(mat); m.position.set(x, y + h, z); scene.add(m); anim.push((t, dt) => m.rotation.y += s * dt * 1.6); } }
    { const r = { r: 1.9, y: 1.4, reach: 5 }; r.glow = q => { q.box(.5, .9, .04, '#8cf0b4', -1.1, 1.5, .93, 0, 0, 0, .01); q.box(.1, 1.1, .04, '#c9f4ff', 1.3, 1.5, 1.02); }; spot('r_oxygen', q => { q.box(3.8, .2, 2.2, INK, 0, .1, 0); q.box(1.6, 2.2, 1.8, W, -.95, 1.3, 0, 0, 0, 0, .12); q.box(1.64, .2, 1.84, CO, -.95, 2.1, 0); q.cyl(.75, .75, 1.6, TEAL, 1, 1.3, 0); q.sph(.75, TEAL, 1, 2.1, 0, 20); q.cyl(.08, .08, 1, MET, .1, 1.8, 0, 0, 0, PI / 2); for (let i = 0; i < 5; i++) q.cyl(.5, .5, .05, INK, -.95, 2.35 + i * .1, 0); }, r); }
    { const ds = new T.Group(), dm = new T.MeshLambertMaterial({ color: '#e89a6a', transparent: true, opacity: .2, depthWrite: false, side: T.DoubleSide }); for (let i = 0; i < 16; i++) { const h = i * 1.5, m = new T.Mesh(new T.CylinderGeometry(.5 + (i + 1) * .24, .4 + i * .24, 2, 14, 1, true), dm); m.position.y = h + 1; m.userData = i; ds.add(m); } const [x, y, z] = spot('r_devil', null, { reach: 8, y: 1.2 }); const c = [x + 12, z + 12]; anim.push(t => { const a = t * .16; ds.position.set(c[0] + Math.cos(a) * 6, ground(c[0] + Math.cos(a) * 6, c[1] + Math.sin(a * 1.3) * 6) - .5, c[1] + Math.sin(a * 1.3) * 6); ds.children.forEach(m => { const i = m.userData; m.position.x = Math.sin(t * 1.4 - i * .3) * i * .09; m.position.z = Math.cos(t * 1.1 - i * .3) * i * .09; m.rotation.y = t * (5 - i * .15); }); hots.find(h => h.id === 'r_devil').look.copy(ds.position).y += 7; }); hots.at(-1).look = new T.Vector3(c[0], y + 5, c[1]); scene.add(ds); }
    spot('r_sunset', q => { q.box(2.2, .12, .6, SUN, 0, .5, .6); for (const s of [-.9, .9]) q.box(.1, .5, .5, INK, s, .25, .6); }, { r: .9, reach: 4.6, look: [-60, 130, -880] });
  }
  scene.add(k.build(mat), kg.build(gm, false));
  hots.push({ id: 'home', name: 'Go back inside', kind: 'act', pos: new T.Vector3(0, 1.6, 12.5), reach: 4 });
  const order = Object.keys(spots); hots.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));

  // ---- your footprints
  const fg = new Kit(); fg.box(.15, .015, .2, '#fff', 0, 0, -.07, 0, 0, 0, 0); fg.box(.13, .015, .1, '#fff', 0, 0, .12, 0, 0, 0, 0); const FN = 260, feet = fg.build(new T.MeshBasicMaterial({ color: moon ? '#4e4868' : '#8a3d30', transparent: true, opacity: .55 }), false), fi = new T.InstancedMesh(feet.geometry, feet.material, FN); fi.count = 0; fi.frustumCulled = false; scene.add(fi); let fn = 0;
  // ---- time of day (Mars sunset)
  let dusk = 0, duskTo = 0, t = 0; const base = { top: dome.u.top.value.clone(), bot: dome.u.bot.value.clone(), halo: dome.u.halo.value.clone(), fog: scene.fog && scene.fog.color.clone() }, D = { top: new T.Color('#3d2b4c'), bot: new T.Color('#b98a86'), halo: new T.Color('#7db8ff'), fog: new T.Color('#8e6670'), key: new T.Color('#9fb9e8') }, low = new T.Vector3(-.07, .165, -1).normalize(), keyC = key.color.clone(), sd = new T.Vector3();
  return {
    kind: 'surface', world, scene, hots, ship, dome, out, order, ground, eye: 1.7, speed: 5.2, g: moon ? 1.62 : 3.71, sunDir, feet: fi,
    clamp(p) { const d = Math.hypot(p.x, p.z); let edge = false; if (!moon && p.z < 12) p.x = Math.min(p.x, cliffX(p.z) - 3.2); if (d > 150) { p.x *= 150 / d; p.z *= 150 / d; edge = true; } for (const [x, z, r] of cols) { const dx = p.x - x, dz = p.z - z, e = Math.hypot(dx, dz) || .01, q = r + .4; if (e < q) { p.x = x + dx / e * q; p.z = z + dz / e * q; } } return edge; },
    step(x, z, yaw, left) { const s = left ? -.14 : .14, px = x + Math.cos(yaw) * s, pz = z - Math.sin(yaw) * s, e = .3, n = new T.Vector3(ground(px - e, pz) - ground(px + e, pz), 2 * e, ground(px, pz - e) - ground(px, pz + e)).normalize(); Q.setFromUnitVectors(new T.Vector3(0, 1, 0), n).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw)); fi.setMatrixAt(fn % FN, M.compose(new T.Vector3(px, ground(px, pz) + .012, pz), Q, new T.Vector3(1, 1, 1))); fn++; fi.count = Math.min(fn, FN); fi.instanceMatrix.needsUpdate = true; },
    sunset(on) { duskTo = on ? 1 : 0; }, get dusk() { return dusk; },
    focus(p) { const s = sd.copy(sunDir).lerp(low, dusk); if (dusk > .02) s.y = Math.max(s.y, .12); key.target.position.copy(p); key.position.copy(p).addScaledVector(s.normalize(), 130); },
    update(dt) { t += dt; for (const f of anim) f(t, dt); if (!moon && dusk !== duskTo) { dusk += clamp(duskTo - dusk, -dt * .22, dt * .22); const q = smooth(0, 1, dusk), u = dome.u; u.top.value.copy(base.top).lerp(D.top, q); u.bot.value.copy(base.bot).lerp(D.bot, q); u.halo.value.copy(base.halo).lerp(D.halo, q); u.sun.value.copy(sunDir).lerp(low, q).normalize(); u.size.value = lerp(26, 34, q); scene.fog.color.copy(base.fog).lerp(D.fog, q); key.color.copy(keyC).lerp(D.key, q); key.intensity = lerp(2.3, .8, q); hemi.intensity = lerp(1.7, .8, q); st.material.opacity = q * .6; } },
  };
  function buggy(q) { for (const x of [-1, 1]) for (const z of [-1.25, 1.25]) { wheel(q, x, .42, z, .42, '#8a82a6'); q.box(.36, .05, .95, CO, x, .92, z); } q.box(1.5, .14, 3, MET, 0, .62, 0); for (const x of [-.4, .4]) { q.box(.6, .1, .6, SUN, x, .85, .25); q.box(.6, .65, .08, SUN, x, 1.2, .58, .15); } q.box(.14, .5, .14, INK, 0, 1, -.45); q.box(.34, .06, .2, INK, 0, 1.26, -.45); q.cyl(.03, .03, 1.7, MET, .55, 1.4, -1.4); q.cyl(.62, .1, .28, GOLD, .55, 2.35, -1.4, .8); q.box(1.1, .4, .6, W, 0, .95, 1.2); }
}
