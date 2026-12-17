import * as T from 'three';
import { Kit, PI, solid, glow, clamp } from './kit.js';
// Pico, the little flying guide
export function makePico() {
  const g = new T.Group(), k = new Kit(), e = new Kit(), m = solid(); m.emissive = new T.Color('#4a3f6e'); m.emissiveIntensity = .35;
  k.sph(.17, '#f9c74f', 0, 0, 0, 24); k.add(new T.SphereGeometry(.15, 24, 14, 0, PI * 2, 0, PI * .42).rotateX(PI / 2), '#2a2147', 0, 0, .035); k.tor(.145, .016, '#fff6dd', 0, 0, .085); k.cyl(.008, .008, .1, '#3a2d63', 0, .21, 0); k.tor(.12, .025, '#f26d50', 0, -.15, 0, PI / 2);
  for (const s of [-1, 1]) k.place(s * .18, .02, -.02, 0, q => q.box(.04, .13, .12, '#f26d50', 0, 0, 0, 0, 0, s * -.3));
  e.sph(.028, '#ff8c70', 0, .27, 0, 10); const body = k.build(m, false), tip = e.build(glow(), false), eyes = new T.Group(), em = new T.MeshBasicMaterial({ color: '#8ff5e6', fog: false });
  for (const s of [-1, 1]) { const b = new T.Mesh(new T.SphereGeometry(.026, 10, 8).scale(1, 1.5, .4), em); b.position.set(s * .048, .005, .182); eyes.add(b); }
  g.add(body, tip, eyes); const to = new T.Vector3(), want = new T.Vector3(); let t = 0, blink = 2;
  return { g, want, snap(p) { g.position.copy(p); want.copy(p); }, happy: 0, update(dt, cam) { t += dt; g.position.lerp(to.copy(want).setY(want.y + Math.sin(t * 2.2) * .05), 1 - Math.exp(-dt * 3.2)); g.lookAt(cam); this.happy = Math.max(0, this.happy - dt); if (this.happy) g.rotateY(Math.sin(this.happy * 6) * 1.2); blink -= dt; eyes.scale.y = blink < .12 ? .1 : 1; eyes.position.y = 0; if (blink < 0) blink = 2 + Math.random() * 3; } };
}
// small floating marker over things you can visit
export function makeMarker() { const k = new Kit(); k.add(new T.OctahedronGeometry(.11, 0).scale(1, 1.35, 1), '#ffd35c', 0, 0, 0, 0, 0, 0, true); const m = new T.Mesh(k.g[0], new T.MeshLambertMaterial({ vertexColors: true, emissive: '#e0902a', emissiveIntensity: .55, fog: false })); return m; }
