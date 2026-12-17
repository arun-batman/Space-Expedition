import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const PI = Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t,
  smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 0x5bd1e995); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967295; };
export function noise(x, y, z = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const L = lerp;
  return L(L(L(h3(i, j, k), h3(i + 1, j, k), u), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v),
    L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w);
}
export const fbm = (x, y, z = 0, o = 4) => { let a = .5, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); n += a; a *= .5; x *= 2.03; y *= 2.03; z *= 2.03; } return s / n; };

// Collects coloured shapes and merges them into one mesh, so a whole room is one draw call.
export class Kit {
  constructor() { this.g = []; this.m = new T.Matrix4(); }
  at(m, fn) { const old = this.m; this.m = old.clone().multiply(m); fn(this); this.m = old; return this; }
  place(x, y, z, ry, fn) { return this.at(new T.Matrix4().makeRotationY(ry).setPosition(x, y, z), fn); }
  // stand something against a round wall, facing the middle of the room
  wall(deg, r, fn) { const a = deg * PI / 180; return this.place(Math.sin(a) * r, 0, -Math.cos(a) * r, -a, fn); }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, flat = false) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1)));
    g.applyMatrix4(this.m); if (flat) g.computeVertexNormals();
    const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new T.Color(color);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new T.BufferAttribute(a, 3)); g.morphAttributes = {}; this.g.push(g); return this;
  }
  box(w, h, d, c, x, y, z, rx, ry, rz, r) { const m = Math.min(w, h, d); r = r ?? Math.min(.06, m * .3);
    return this.add(r > .008 ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz); }
  cyl(r1, r2, h, c, x, y, z, rx, ry, rz, s = 20) { return this.add(new T.CylinderGeometry(r1, r2, h, s), c, x, y, z, rx, ry, rz); }
  sph(r, c, x, y, z, s = 16) { return this.add(new T.SphereGeometry(r, s, s * .75 | 0), c, x, y, z); }
  tor(r, t, c, x, y, z, rx, ry, rz, s = 28) { return this.add(new T.TorusGeometry(r, t, 8, s), c, x, y, z, rx, ry, rz); }
  rock(r, c, x, y, z, seed = 1, sy = .75) {
    const g = new T.IcosahedronGeometry(r, 2), p = g.attributes.position, v = new T.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = .72 + .5 * noise(v.x / r * 1.6 + seed * 9, v.y / r * 1.6, v.z / r * 1.6 + seed); p.setXYZ(i, v.x * k, v.y * k * sy, v.z * k); }
    return this.add(g, c, x, y, z, 0, seed, 0, true);
  }
  build(mat, shadow = true) { const m = new T.Mesh(this.g.length ? mergeGeometries(this.g) : new T.BufferGeometry(), mat); m.castShadow = m.receiveShadow = shadow; return m; }
}
export const solid = () => new T.MeshLambertMaterial({ vertexColors: true });
export const glow = () => new T.MeshBasicMaterial({ vertexColors: true, fog: false });

export function sky(top, bottom, o = {}) {
  const m = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new T.Color(top) }, bot: { value: new T.Color(bottom) }, sun: { value: new T.Vector3(...(o.sun || [0, 1, 0])).normalize() }, halo: { value: new T.Color(o.halo || '#000') }, size: { value: o.size || 30 }, disc: { value: o.disc || 0 }, curve: { value: o.curve || .55 } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 top,bot,sun,halo;uniform float size,disc,curve;void main(){vec3 n=normalize(d);float h=pow(clamp(n.y*.5+.52,0.,1.),1.)*2.-1.;
      vec3 c=mix(bot,top,pow(clamp(h,0.,1.),curve));float s=max(dot(n,sun),0.);c+=halo*pow(s,size)*.9;c=mix(c,vec3(1.,.97,.9),smoothstep(disc*.9996+(1.-disc)*2.,disc*.9996+(1.-disc)*2.+.0002,s)*step(.01,disc));gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }`,
  });
  const s = new T.Mesh(new T.SphereGeometry(1400, 32, 24), m); s.renderOrder = -10; s.frustumCulled = false; s.u = m.uniforms; return s;
}
export function stars(n = 1400, seed = 4) {
  const r = rng(seed), p = new Float32Array(n * 3), c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const z = r() * 2 - 1, a = r() * 2 * PI, q = Math.sqrt(1 - z * z), b = .35 + r() * r() * .9, w = r(); p.set([q * Math.cos(a) * 1300, z * 1300, q * Math.sin(a) * 1300], i * 3); c.set([b, b * (.88 + w * .1), b * (.8 + w * .35)], i * 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3));
  const m = new T.Points(g, new T.PointsMaterial({ size: 2.4, sizeAttenuation: false, vertexColors: true, transparent: true, fog: false, depthWrite: false })); m.frustumCulled = false; m.renderOrder = -9; return m;
}
const cols = (...a) => a.map(x => new T.Color(x));
export function planet(kind, detail = 24) {
  const g = new T.IcosahedronGeometry(1, detail), p = g.attributes.position, n = p.count, a = new Float32Array(n * 3), c = new T.Color();
  const E = cols('#2c62b5', '#4f9ad8', '#6fae62', '#d8bd7a', '#ffffff'), M = cols('#d9d5e2', '#9792a8', '#bcb7c9'), R = cols('#dd7a4d', '#a84f3a', '#eda36e', '#fff1e6');
  for (let i = 0; i < n; i += 3) {
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    const f = fbm(x * 2 + 5, y * 2 + 3, z * 2 + 8, 5), q = fbm(x * 4 + 20, y * 7, z * 4, 4);
    if (kind === 'earth') { if (f > .53) c.copy(E[2]).lerp(E[3], smooth(.45, .62, q)); else c.copy(E[0]).lerp(E[1], smooth(.44, .53, f)); if (Math.abs(y) > .86 + q * .08) c.copy(E[4]); else c.lerp(E[4], smooth(.56, .66, fbm(x * 3 + 40, y * 6, z * 3, 4)) * .9); }
    else if (kind === 'moon') c.copy(M[0]).lerp(M[1], smooth(.5, .6, f)).lerp(M[2], q * .5);
    else { c.copy(R[0]).lerp(R[1], smooth(.5, .62, f)).lerp(R[2], smooth(.5, .7, q)); if (Math.abs(y) > .93 + q * .04) c.copy(R[3]); }
    for (let k = 0; k < 3; k++) a.set([c.r, c.g, c.b], (i + k) * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(a, 3)); g.deleteAttribute('uv');
  const grp = new T.Group(); grp.add(new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, fog: false })));
  if (kind !== 'moon') { const at = new T.Mesh(new T.SphereGeometry(1.045, 48, 32), new T.ShaderMaterial({ transparent: true, side: T.BackSide, depthWrite: false, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(kind === 'earth' ? '#6db7ff' : '#ffb07a') } }, vertexShader: 'varying vec3 n,v;void main(){n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 c;varying vec3 n,v;void main(){float f=pow(clamp(dot(n,v),0.,1.)*2.6,1.6);gl_FragColor=vec4(c*f,1.);}' })); grp.add(at); }
  return grp;
}

// the ship, from outside. y=0 is the bottom of the hull
export function hull(k, kg, o = {}) {
  const W = '#ece8f6', CO = '#f26d50', INK = '#3a2d63', pts = [[4.6, 0], [5.3, .6], [5.3, 18], [5.15, 21], [4.6, 25], [3.6, 29], [2.2, 32.4], [1, 34], [.01, 34.6]];
  const seg = (a, b, c) => { const p = pts.filter(q => q[1] >= a && q[1] <= b).map(q => new T.Vector2(...q)); const rAt = y => { for (let i = 1; i < pts.length; i++) if (y <= pts[i][1]) return lerp(pts[i - 1][0], pts[i][0], (y - pts[i - 1][1]) / (pts[i][1] - pts[i - 1][1])); return 0; }; if (!p.length || p[0].y > a) p.unshift(new T.Vector2(rAt(a), a)); if (p.at(-1).y < b) p.push(new T.Vector2(rAt(b), b)); k.add(new T.LatheGeometry(p, 40), c); };
  seg(0, 3.4, INK); seg(3.4, 14.6, W); seg(14.6, 16, CO); seg(16, 26, W); seg(26, 34.6, CO);
  for (const y of [5, 8, 11, 18]) k.tor(5.3, .04, '#b9b2d0', 0, y, 0, PI / 2, 0, 0, 40);
  for (const y of [6.6, 9.6, 12.8]) for (let i = 0; i < 6; i++) if (!(y < 7 && i === 3)) { const a = i * PI / 3 + PI; k.tor(.5, .12, INK, Math.sin(a) * 5.28, y, Math.cos(a) * 5.28, 0, a, 0, 18); kg.cyl(.45, .45, .1, '#ffdf94', Math.sin(a) * 5.28, y, Math.cos(a) * 5.28, PI / 2, 0, -a, 18); }
  k.place(0, 20.5, 0, PI, () => {}); // flight deck window band
  for (let i = -2; i <= 2; i++) { const a = PI + i * .24; kg.add(new T.BoxGeometry(1.15, 1.7, .12), '#9fe0ea', Math.sin(a) * 5.2, 20, Math.cos(a) * 5.2, 0, a, 0); }
  for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; k.place(0, 0, 0, a, q => { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(2.6, -.6); s.lineTo(2.6, 2.2); s.lineTo(0, 7.5); q.add(new T.ExtrudeGeometry(s, { depth: .4, bevelEnabled: false }), CO, 5.1, .6, -.2); }); }
  if (o.engines !== false) for (let i = 0; i < 5; i++) { const a = i * PI * 2 / 5; k.cyl(.6, 1.15, 1.8, '#2a2147', Math.sin(a) * 2.8, -.8, Math.cos(a) * 2.8); }
  if (o.legs) for (let i = 0; i < 4; i++) k.place(0, 0, 0, PI / 4 + i * PI / 2, q => { q.cyl(.28, .22, 6.2, W, 6.3, -1.2, 0, 0, 0, .55); q.cyl(1.1, 1.3, .35, INK, 7.9, -3.8, 0); });
}
export const CLOUD = new T.MeshLambertMaterial({ color: '#ffe9e2', emissive: '#8a6a86', emissiveIntensity: .5 });
export function cloud(r, seed) { const q = rng(seed), k = new Kit(); for (let i = 0; i < 6; i++) k.sph(r * (.4 + q() * .5), '#fff', (q() - .5) * r * 2.4, (q() - .3) * r * .5, (q() - .5) * r, 10); const m = k.build(CLOUD, false); return m; }
