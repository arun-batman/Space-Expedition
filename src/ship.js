import * as T from 'three';
import { Kit, PI, clamp, lerp, smooth, rng, solid, glow, sky, stars, planet, hull, cloud, noise, fbm } from './kit.js';
import { DECKS } from './content.js';
import { horizon } from './worlds.js';

const R = 5, H = 2.9, N = 24, SW = 2 * R * Math.tan(PI / N) + .01;
const WALL = '#ebe6f7', TRIM = '#c9c0e2', INK = '#3a2d63', DARK = '#57478a', FLOOR = '#9c92bd', METAL = '#b5adcb', SOFT = '#f7f3ff', CORAL = '#f26d50', SUN = '#f9c74f', TEAL = '#35a99f', GLASS = '#9fe0ea';
const solidSeg = () => new T.BoxGeometry(SW, H, .16);
function holeSeg(kind) {
  const s = new T.Shape([new T.Vector2(-SW / 2, 0), new T.Vector2(SW / 2, 0), new T.Vector2(SW / 2, H), new T.Vector2(-SW / 2, H)]), p = new T.Path();
  if (kind === 'port') p.absarc(0, 1.6, .46, 0, PI * 2); else { const a = SW / 2 - .035; p.moveTo(-a, 1); p.lineTo(a, 1); p.lineTo(a, 2.62); p.lineTo(-a, 2.62); p.closePath(); }
  s.holes.push(p); return new T.ExtrudeGeometry(s, { depth: .16, bevelEnabled: false, curveSegments: 20 });
}
function shell(k, kg, ceil, accent, windows) {
  for (let i = 0; i < N; i++) {
    const w = windows[i > N / 2 ? i - N : i];
    k.wall(i * 360 / N, R + .08, q => {
      if (w === 'gap') { q.box(SW, .62, .16, WALL, 0, H - .31, 0, 0, 0, 0, 0); return; }
      if (w) q.add(holeSeg(w), WALL, 0, 0, -.08); else q.add(solidSeg(), WALL, 0, H / 2, 0);
      q.box(SW, .34, .04, accent, 0, .17, .09, 0, 0, 0, 0);
      if (w !== 'pane') q.box(SW, .07, .05, TRIM, 0, .9, .09, 0, 0, 0, 0);
      if (w === 'port') q.tor(.48, .07, accent, 0, 1.6, .1);
      if (!w && i % 2) q.box(.03, 1.5, .02, TRIM, 0, 1.75, .09, 0, 0, 0, 0);
    });
    if (i % 2) k.wall(i * 360 / N + 7.5, R - .03, q => q.box(.1, H, .12, SOFT, 0, H / 2, 0));
  }
  k.cyl(R + .1, R + .1, .1, FLOOR, 0, -.05, 0, 0, 0, 0, 48);
  k.cyl(2.5, 2.5, .02, accent, 0, .005, 0, 0, 0, 0, 48); k.cyl(2.3, 2.3, .024, '#b7aed3', 0, .008, 0, 0, 0, 0, 48);
  for (let i = 0; i < 12; i++) k.place(0, 0, 0, i * PI / 6, q => q.box(2.4, .004, .03, '#877cab', 3.75, .003, 0, 0, 0, 0, 0));
  ceil.cyl(R + .1, R + .1, .1, '#efe9fb', 0, H + .05, 0, 0, 0, 0, 48);
  kg.tor(2.1, .07, '#fff6dd', 0, H - .02, 0, PI / 2, 0, 0, 48); kg.tor(3.9, .035, '#fff6dd', 0, H - .01, 0, PI / 2, 0, 0, 48);
  // lift at the back wall
  k.wall(180, R, q => { q.box(1.7, 2.5, .16, INK, 0, 1.25, .12); q.box(.1, 2.5, .5, accent, -.85, 1.25, .25); q.box(.1, 2.5, .5, accent, .85, 1.25, .25); q.box(1.8, .16, .5, accent, 0, 2.5, .25); q.box(.7, 2.2, .06, METAL, -.37, 1.15, .23); q.box(.7, 2.2, .06, METAL, .37, 1.15, .23); });
  kg.wall(180, R, q => { for (let i = 0; i < 4; i++) q.box(.16, .05, .02, '#ffe9a8', (i - 1.5) * .24, 2.5, .51, 0, 0, 0, .02); });
}
const screen = (k, kg, w, h, x, y, z, rx = 0, c = '#26466b', seed = 1) => {
  k.box(w + .1, h + .1, .06, INK, x, y, z, rx); const n = Math.cos(rx), s = Math.sin(rx), f = (u, v, d) => [x + u, y + v * n - d * s * -1 * -1, z + v * s + d * n];
  kg.add(new T.BoxGeometry(w, h, .01), c, ...f(0, 0, .034), rx); const r = rng(seed);
  for (let i = 0; i < 4; i++) { const l = w * (.25 + r() * .5); kg.add(new T.BoxGeometry(l, h * .07, .01), ['#7fe0d4', '#ffd77a', '#ff9a80', '#b9e6ff'][r() * 4 | 0], ...f(-w * .42 + l / 2, h * (.33 - i * .2), .04), rx); }
};
const buttons = (kg, n, x, y, z, rx, seed) => { const r = rng(seed); for (let i = 0; i < n; i++) kg.add(new T.CylinderGeometry(.028, .028, .03, 10), ['#ff8c70', '#ffd77a', '#7fe0d4', '#fff'][r() * 4 | 0], x + (i % 6) * .1, y, z + (i / 6 | 0) * .1, rx); };
const chair = (k, x, z, ry, c) => k.place(x, 0, z, ry, q => { q.cyl(.07, .07, .4, INK, 0, .2, 0); q.cyl(.3, .34, .05, INK, 0, .03, 0); q.box(.62, .16, .62, c, 0, .46, 0, 0, 0, 0, .07); q.box(.62, 1, .16, c, 0, .98, .32, .18, 0, 0, .07); q.box(.36, .24, .13, SOFT, 0, 1.52, .42, .18, 0, 0, .05); q.box(.09, .07, .5, INK, -.36, .7, .02); q.box(.09, .07, .5, INK, .36, .7, .02); q.box(.07, .9, .02, SUN, -.15, 1, .23, .18, 0, 0, 0); q.box(.07, .9, .02, SUN, .15, 1, .23, .18, 0, 0, 0); });
const plantPot = (k, x, y, z, s, seed) => { const r = rng(seed), G = ['#5fb36a', '#83cc73', '#3f9560']; k.cyl(.09 * s, .07 * s, .1 * s, '#fff', x, y, z, 0, 0, 0, 10); for (let i = 0; i < 7; i++) { const a = r() * 6.3, d = .07 * s; k.add(new T.SphereGeometry(.07 * s * (.7 + r() * .6), 7, 5).scale(1, .6, 1), G[i % 3], x + Math.cos(a) * d, y + (.1 + r() * .1) * s, z + Math.sin(a) * d); } };

function suit(k, x, z, c) { k.place(x, 0, z, 0, q => { q.sph(.25, SOFT, 0, 1.72, 0); q.add(new T.SphereGeometry(.2, 16, 10, 0, PI * 2, 0, PI * .55).rotateX(PI / 2), '#e0a43a', 0, 1.72, .085); q.box(.56, .68, .34, SOFT, 0, 1.18, 0, 0, 0, 0, .12); q.box(.3, .22, .1, c, 0, 1.2, .18); q.box(.46, .7, .22, TRIM, 0, 1.25, -.25, 0, 0, 0, .06); for (const s of [-1, 1]) { q.cyl(.1, .09, .62, SOFT, s * .36, 1.12, 0, 0, 0, s * .16); q.tor(.1, .025, c, s * .33, 1.32, 0, PI / 2); q.sph(.1, c, s * .42, .78, .02, 10); q.cyl(.13, .12, .72, SOFT, s * .15, .52, 0); q.tor(.13, .025, c, s * .15, .6, 0, PI / 2); q.box(.22, .16, .36, INK, s * .15, .1, .05, 0, 0, 0, .06); } }); }

const BUILD = [
  // 0: airlock deck
  (k, kg, d) => {
    k.wall(0, R, q => { q.cyl(1.25, 1.25, .3, INK, 0, 1.4, .1, PI / 2, 0, 0, 36); q.tor(1.2, .13, SUN, 0, 1.4, .26, 0, 0, 0, 40); q.cyl(1.05, 1.05, .16, METAL, 0, 1.4, .22, PI / 2, 0, 0, 36); for (let i = 0; i < 8; i++) { const a = i * PI / 4; q.box(.16, .16, .16, INK, Math.cos(a) * 1.2, 1.4 + Math.sin(a) * 1.2, .34, 0, 0, a); } q.tor(.3, .045, CORAL, 0, 1.4, .42); q.box(.6, .05, .05, CORAL, 0, 1.4, .42); q.box(.05, .6, .05, CORAL, 0, 1.4, .42); q.box(.3, .5, .12, INK, 1.65, 1.45, .1); });
    kg.wall(0, R, q => { q.cyl(.3, .3, .02, GLASS, 0, 2.03, .31, PI / 2); q.box(.2, .12, .02, '#7fe0a0', 1.65, 1.58, .17, 0, 0, 0, .01); q.box(.2, .12, .02, '#ff8c70', 1.65, 1.38, .17, 0, 0, 0, .01); });
    k.wall(-70, R - .1, q => { q.box(3.1, 2.4, .1, DARK, 0, 1.3, .05); for (const x of [-1.5, -.5, .5, 1.5]) q.box(.07, 2.4, .7, METAL, x, 1.25, .38); q.box(3.1, .1, .75, METAL, 0, 2.5, .38); q.box(3.1, .08, .75, TRIM, 0, .04, .38); suit(q, -1, .45, CORAL); suit(q, 0, .45, TEAL); suit(q, 1, .45, SUN); });
    k.wall(78, R - .1, q => { q.box(3.2, .1, .9, METAL, 0, 1.15, .4); q.box(3.2, .1, .9, METAL, 0, 2.1, .4); for (const x of [-1.55, 1.55]) q.box(.1, 2.6, .9, DARK, x, 1.3, .4); const B = [[-1, .34, '#f9c74f'], [-.2, .42, TEAL], [.75, .36, CORAL]]; for (const [x, h, c] of B) { q.box(.7, h, .6, c, x, 1.2 + h / 2, .42, 0, 0, 0, .05); q.box(.2, .05, .04, INK, x, 1.2 + h / 2, .74); } q.box(.9, .4, .55, TRIM, -.8, 2.36, .42); q.box(.8, .3, .55, SUN, .6, 2.3, .42); q.cyl(.42, .42, .22, INK, -.95, .46, .5, PI / 2); q.cyl(.2, .2, .24, METAL, -.95, .46, .5, PI / 2); q.cyl(.42, .42, .22, INK, .95, .46, .5, PI / 2); q.cyl(.2, .2, .24, METAL, .95, .46, .5, PI / 2); q.box(1.4, .22, .6, CORAL, 0, .62, .45); });
    k.box(.7, .5, .7, SUN, 2.6, .25, 2.5, 0, .4); k.box(.5, .4, .5, TEAL, 3, .2, 1.75, 0, .9);
    d.hot('airlock', 0, 4.1, 1.4, 1.2); d.hot('suits', -70, 3.9, 1.3, 1.2); d.hot('cargo', 78, 3.8, 1.2, 1.2);
    d.col(-70, 4.6, 1.1); d.col(-90, 4.6, .7); d.col(-50, 4.6, .7); d.col(78, 4.6, 1.2); d.col(98, 4.6, .7); d.col(58, 4.6, .7); d.box(2.75, 2.2, .75); d.col(0, 5.1, .9);
  },
  // 1: life support
  (k, kg, d) => {
    k.wall(-58, R - .1, q => { for (const [x, c] of [[-.95, TEAL], [0, '#7cc7e8'], [.95, TEAL]]) { q.cyl(.4, .4, 1.5, c, x, 1.15, .45); q.add(new T.SphereGeometry(.4, 20, 8, 0, PI * 2, 0, PI / 2), c, x, 1.9, .45); q.tor(.41, .035, SOFT, x, .8, .45, PI / 2); q.tor(.41, .035, SOFT, x, 1.5, .45, PI / 2); q.cyl(.07, .07, .5, METAL, x, 2.5, .45); } q.box(2.9, .3, .9, DARK, 0, .2, .42); q.cyl(.07, .07, 2.4, METAL, 0, 2.65, .45, 0, 0, PI / 2); q.cyl(.16, .16, .05, SOFT, 0, 1.15, .86, PI / 2); });
    kg.wall(-58, R - .1, q => { q.box(.02, .1, .02, CORAL, .03, 1.19, .9, 0, 0, -.6, 0); for (const x of [-.95, .95]) q.box(.1, .7, .03, '#c9f4ff', x, 1.15, .85, 0, 0, 0, .01); });
    k.wall(58, R - .1, q => { q.box(3, 2.5, .08, DARK, 0, 1.3, .02); for (const x of [-1.5, 0, 1.5]) q.box(.07, 2.5, .7, SOFT, x, 1.27, .38); for (let s = 0; s < 3; s++) { const y = .42 + s * .78; q.box(3, .09, .7, SOFT, 0, y, .38); for (let i = 0; i < 8; i++) plantPot(q, -1.3 + i * .37, y + .1, .3 + (i % 2) * .22, 1.25, s * 10 + i); } q.box(3.07, .1, .75, SOFT, 0, 2.55, .38); });
    kg.wall(58, R - .1, q => { for (let s = 0; s < 3; s++) q.box(2.85, .03, .12, '#ff9ade', 0, 1.14 + s * .78 - (s === 2 ? .22 : 0), .4, 0, 0, 0, .01); });
    k.wall(0, R, q => { q.box(2.3, 2.6, .8, SUN, 0, 1.3, .35, 0, 0, 0, .18); q.box(1.5, 2, .1, INK, 0, 1.15, .74, 0, 0, 0, .04); q.box(1.3, 1.84, .1, '#ffe2a0', 0, 1.12, .78, 0, 0, 0, .04); q.tor(.16, .035, INK, .42, 1.1, .87); for (let i = -1; i < 2; i += 2) q.cyl(.2, .2, 2.3, '#7cc7e8', i * 1.32, 1.2, .35); });
    kg.wall(0, R, q => q.box(.7, .3, .02, '#fff3c9', 0, 1.65, .835, 0, 0, 0, .01));
    k.wall(118, 3.6, q => { q.cyl(.85, .95, .22, INK, 0, .11, 0, 0, 0, 0, 32); q.tor(.82, .08, CORAL, 0, .23, 0, PI / 2); q.cyl(.7, .7, .06, METAL, 0, .24, 0, 0, 0, 0, 32); q.tor(.22, .04, SUN, 0, .34, 0, PI / 2); q.cyl(.03, .03, .12, SUN, 0, .28, 0); });
    k.wall(118, R, q => screen(q, kg2(kg, 118, R), 1.2, .8, 0, 1.6, .12, 0, '#4a2b52', 7));
    k.wall(-122, R - .1, q => { for (let i = 0; i < 3; i++) { q.box(.8, 2.1, .6, i === 1 ? '#8d74d6' : DARK, (i - 1) * .9, 1.1, .32, 0, 0, 0, .06); q.box(.5, .08, .1, SUN, (i - 1) * .9, 1.95, .62); } });
    kg.wall(-122, R - .1, q => { for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) q.box(.44, .13, .02, j < 4 - i % 2 ? '#8cf0b4' : '#5d5487', (i - 1) * .9, .6 + j * .24, .63, 0, 0, 0, .01); });
    d.hot('shelter', 0, 3.9, 1.3, 1.2); d.hot('air', -58, 3.9, 1.3, 1.2); d.hot('garden', 58, 3.9, 1.4, 1.2); d.hot('engines', 118, 3.5, .5, 1.2); d.hot('power', -122, 4.1, 1.3, 1);
    d.col(0, 4.7, 1.3); for (const a of [-76, -58, -40, 76, 58, 40]) d.col(a, 4.7, .9); d.col(118, 3.6, .95); for (const a of [-138, -122, -106]) d.col(a, 4.7, .7);
  },
  // 2: living deck
  (k, kg, d) => {
    k.wall(-60, R - .1, q => { q.box(3, .95, .7, '#8d74d6', 0, .48, .35); q.box(3.06, .07, .78, SOFT, 0, .98, .37); q.box(3, .75, .45, SUN, 0, 2.2, .22); for (let i = 0; i < 4; i++) { q.box(.68, .65, .04, '#ffe2a0', -1.12 + i * .75, 2.2, .46); q.box(.2, .04, .05, INK, -1.12 + i * .75, 1.95, .5); q.box(.68, .75, .04, '#a792e6', -1.12 + i * .75, .5, .71); } q.box(.5, .55, .4, METAL, -.9, 1.29, .3); q.cyl(.03, .03, .2, INK, -.9, 1.2, .55); q.cyl(.09, .07, .16, CORAL, -.9, 1.09, .58); for (let i = 0; i < 4; i++) q.box(.3, .05, .22, [CORAL, TEAL, SUN, '#7cc7e8'][i], .1 + i * .34, 1.04, .42, 0, i * .5); });
    kg.wall(-60, R - .1, q => q.box(2.8, .03, .06, '#fff3c9', 0, 1.8, .38, 0, 0, 0, .01));
    k.place(-.6, 0, .6, 0, q => { q.cyl(.8, .8, .07, SOFT, 0, .82, 0, 0, 0, 0, 32); q.cyl(.09, .14, .8, INK, 0, .4, 0); q.cyl(.16, .13, .07, TEAL, .3, .89, .1); q.cyl(.08, .06, .16, CORAL, -.25, .93, -.2); for (let i = 0; i < 3; i++) { const a = i * 2.1 + .6; q.cyl(.24, .24, .08, SUN, Math.cos(a) * 1.15, .5, Math.sin(a) * 1.15); q.cyl(.05, .07, .5, INK, Math.cos(a) * 1.15, .25, Math.sin(a) * 1.15); } });
    k.wall(60, R - .1, q => { for (let r = 0; r < 2; r++) for (let i = 0; i < 2; i++) { const x = (i - .5) * 1.55, y = .72 + r * 1.25; q.box(1.45, 1.15, .8, SOFT, x, y, .35, 0, 0, 0, .16); q.box(1.2, .88, .06, '#4b3c7d', x, y, .74, 0, 0, 0, .025); q.box(1.05, .26, .05, [CORAL, TEAL, SUN, '#8d74d6'][r * 2 + i], x, y - .26, .78, 0, 0, 0, .02); q.box(.34, .2, .05, '#fff', x - .32, y - .02, .78, 0, 0, 0, .02); } });
    kg.wall(60, R - .1, q => { for (let r = 0; r < 2; r++) for (let i = 0; i < 2; i++) q.sph(.05, '#ffdf94', (i - .5) * 1.55 + .42, .72 + r * 1.25 + .28, .78, 10); });
    k.wall(0, R - 1.15, q => { q.box(1, .22, 1.9, INK, 0, .13, 0); q.box(.78, .03, 1.75, '#7d72a5', 0, .255, 0, 0, 0, 0, .01); for (const s of [-1, 1]) { q.cyl(.045, .045, 1.15, SOFT, s * .46, .8, -.75); q.cyl(.04, .04, .9, CORAL, s * .46, 1.05, -.35, PI / 2); q.box(.03, .7, .03, SUN, s * .3, .65, .25, 0, 0, s * .3); } q.box(.95, .5, .08, INK, 0, 1.45, -.8, -.3); });
    kg.wall(0, R - 1.15, q => { q.box(.75, .34, .02, '#2f6f7d', 0, 1.46, -.755, -.3, 0, 0, .01); q.box(.5, .05, .02, '#8cf0b4', 0, 1.5, -.735, -.3, 0, 0, .01); });
    k.wall(122, R - .1, q => { q.box(2.1, .2, .85, SOFT, 0, .8, .5, 0, 0, 0, .08); q.box(2, .1, .8, TEAL, 0, .93, .5); q.box(.45, .12, .6, '#fff', -.75, 1.02, .5); q.cyl(.06, .06, .7, METAL, -.8, .4, .5); q.cyl(.06, .06, .7, METAL, .8, .4, .5); q.box(2, .6, .3, SOFT, 0, 2.2, .16); q.box(.36, .12, .02, CORAL, -.6, 2.2, .32, 0, 0, 0, 0); q.box(.12, .36, .02, CORAL, -.6, 2.2, .32, 0, 0, 0, 0); q.cyl(.03, .03, 1, METAL, .85, 1.75, .6, .8); q.cyl(.2, .26, .08, SUN, .85, 1.45, .9, .5); });
    k.wall(122, R - .1, q => screen(q, kg2(kg, 122, R - .1), .7, .4, .45, 2.2, .34, 0, '#26466b', 3));
    k.wall(-122, R - .1, q => { q.box(1.5, 2.5, .1, '#7cc7e8', 0, 1.25, .03); for (const s of [-1, 1]) q.box(.08, 2.5, 1, SOFT, s * .75, 1.25, .48); q.cyl(.34, .26, .45, SOFT, 0, .32, .5); q.tor(.27, .075, CORAL, 0, .57, .5, PI / 2); q.box(.6, .75, .22, SOFT, 0, .95, .15); q.cyl(.06, .06, 1, METAL, .42, 1.35, .2); q.tor(.14, .03, SUN, -.25, .05, .95, 0, 0, 0); q.tor(.14, .03, SUN, .25, .05, .95); });
    d.hot('gym', 0, 3.4, 1.1, 1.5); d.hot('galley', -60, 4, 1.3, 1); d.hot('sleep', 60, 4, 1.4, 1); d.hot('medbay', 122, 4, 1.1, 1); d.hot('toilet', -122, 4, 1, 1);
    d.col(0, 3.9, .95); for (const a of [-78, -60, -42, 78, 60, 42]) d.col(a, 4.7, .85); for (const a of [136, 122, 108]) d.col(a, 4.6, .75); for (const a of [-132, -112]) d.col(a, 4.7, .75); d.box(-.6, .6, .95);
  },
  // 3: flight deck
  (k, kg, d) => {
    for (let i = -2; i <= 2; i++) { k.wall(i * 15, R - .55, q => { q.box(1.16, .8, .5, INK, 0, .4, .1); q.box(1.18, .07, .85, DARK, 0, .84, .18, .22); }); k.wall(i * 15, R - .55, q => screen(q, kg2(kg, i * 15, R - .55), .9, .34, 0, .98, .02, -.5, i % 2 ? '#3b2d66' : '#1f4e68', i + 9)); kg.wall(i * 15, R - .55, q => buttons(q, 6, -.25, .885, .38, .22, i + 20)); }
    chair(k, 0, -2.2, 0, CORAL); chair(k, -1.35, -1.75, .25, '#7cc7e8'); chair(k, 1.35, -1.75, -.25, '#7cc7e8');
    k.place(-2.35, 0, 1.35, 0, q => { q.cyl(.5, .75, .75, INK, 0, .38, 0, 0, 0, 0, 24); q.cyl(.95, .85, .14, DARK, 0, .82, 0, 0, 0, 0, 32); q.tor(.93, .04, SUN, 0, .89, 0, PI / 2); });
    kg.place(-2.35, 0, 1.35, 0, q => { q.cyl(.82, .82, .02, '#2a7d9c', 0, .895, 0, 0, 0, 0, 32); q.tor(.6, .012, '#9fe0ea', 0, .93, 0, PI / 2); q.tor(.35, .012, '#9fe0ea', 0, .93, 0, PI / 2); });
    k.wall(84, R - .1, q => { q.box(2.4, .9, .7, DARK, 0, .45, .35); q.box(2.5, .07, .8, SOFT, 0, .93, .38); for (let i = 0; i < 3; i++) { q.cyl(.07, .07, .04, SUN, -.9 + i * .25, .98, .55); } q.tor(.13, .035, CORAL, .75, 1.05, .5, .4); q.cyl(.02, .02, .35, INK, .35, 1.13, .5, .4); q.sph(.06, INK, .35, 1.3, .57, 10); });
    k.wall(84, R - .1, q => { screen(q, kg2(kg, 84, R - .1), 1.1, .7, -.6, 1.6, .1, 0, '#1f4e68', 31); screen(q, kg2(kg, 84, R - .1), .8, .7, .6, 1.6, .1, 0, '#3b2d66', 33); });
    chair(k, 3.1, -.15, -PI / 2 + .1, SUN);
    d.hot('controls', 0, 2.6, 1.1, 1.3); d.hot('nav', 0, 0, 1.15, 1.3, -2.35, 1.35); d.hot('comms', 84, 4.1, 1.3, 1.2);
    d.box(0, -2.2, .5); d.box(-1.35, -1.75, .45); d.box(1.35, -1.75, .45); for (const a of [-30, -15, 0, 15, 30]) d.col(a, 4.4, .8); d.box(-2.35, 1.35, 1); for (const a of [72, 84, 96]) d.col(a, 4.7, .75); d.box(3.1, -.15, .4);
  },
];
function kg2(kg, deg, r) { return { add: (...a) => kg.wall(deg, r, q => q.add(...a)) }; }
const WIN = [{ 2: 'port', 9: 'port', '-9': 'port' }, { 2: 'port', '-2': 'port', 6: 'port', '-6': 'port' }, { 0: 'port', 2: 'port', '-2': 'port', 6: 'port', '-6': 'port' }, { '-2': 'pane', '-1': 'pane', 0: 'pane', 1: 'pane', 2: 'pane', 4: 'port', '-4': 'port', '-6': 'port', '-7': 'port' }];

// ctx: 'pad' | 'cruise' | 'landed'
export function makeShip(ctx, world) {
  const scene = new T.Scene(), mat = solid(), gm = glow(), decks = [];
  scene.add(new T.HemisphereLight('#fffaf2', '#c9b4d8', 2.5));
  const key = new T.DirectionalLight('#fff0d8', 1.9); key.position.set(1.2, 9, 1.8); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5;
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 14 }); key.shadow.bias = -.0012; key.shadow.normalBias = .02; scene.add(key);
  BUILD.forEach((fn, i) => {
    const k = new Kit(), kg = new Kit(), ce = new Kit(), g = new T.Group(), hots = [], cols = [];
    const P = (deg, r) => [Math.sin(deg * PI / 180) * r, -Math.cos(deg * PI / 180) * r];
    const d = { hot: (id, deg, r, y, top, x, z) => { const [a, b] = x === undefined ? P(deg, r) : [x, z]; hots.push({ id, pos: new T.Vector3(a, y, b), reach: 2.3 }); }, col: (deg, r, rad) => { const [x, z] = P(deg, r); cols.push([x, z, rad]); }, box: (x, z, r) => cols.push([x, z, r]) };
    shell(k, kg, ce, DECKS[i].accent, WIN[i]); fn(k, kg, d);
    hots.push({ id: 'lift', name: 'Lift', kind: 'lift', pos: new T.Vector3(0, 1.3, 4.6), reach: 2 });
    const m = k.build(mat); g.add(m, kg.build(gm, false)); const c = ce.build(mat, false); c.receiveShadow = false; g.add(c);
    g.visible = false; scene.add(g); decks.push({ g, hots, cols, float: [] });
  });
  // things that drift when there is no weight
  const fr = rng(5); decks.forEach((d, i) => { for (let j = 0; j < 5; j++) { const k = new Kit(); if (j % 3 === 0) k.sph(.07, ['#7cc7e8', '#8fd3f0'][j % 2], 0, 0, 0); else if (j % 3 === 1) k.box(.2, .06, .14, [CORAL, TEAL, SUN, '#8d74d6'][i], 0, 0, 0); else k.box(.05, .2, .05, SUN, 0, 0, 0); const m = k.build(mat); m.userData = { a: fr() * 6, r: 1 + fr() * 2.4, y: 1.2 + fr() * 1.2, s: .04 + fr() * .06 }; m.visible = ctx === 'cruise'; d.g.add(m); d.float.push(m); } });
  // little worlds above the navigation table
  const holo = new T.Group(); holo.position.set(-2.35, 1.35, 1.35); const hm = planet('moon', 8), hr = planet('mars', 8), he = planet('earth', 8); he.scale.setScalar(.13); hm.scale.setScalar(.07); hr.scale.setScalar(.1); holo.add(he, hm, hr); decks[3].g.add(holo);

  const ext = new T.Group(); scene.add(ext); let out = {};
  const dome = ctx === 'pad' ? sky('#4b3f86', '#ffb08a', { sun: [.35, .12, -1], halo: '#ffcf8a', size: 14, disc: 1 }) : ctx === 'cruise' ? sky('#0d0a1f', '#15102e') : world === 'mars' ? sky('#b9745f', '#f2bf8f', { sun: [-.35, .62, .5], halo: '#ffe9cf', size: 26, curve: .7 }) : null;
  const st = stars(); if (ctx !== 'landed' || world === 'moon') scene.add(st); st.material.opacity = ctx === 'pad' ? 0 : 1;
  if (dome) scene.add(dome);
  if (ctx === 'pad') {
    ext.add(coast(-52));
    const e = planet('earth', 40); e.scale.setScalar(900); e.position.set(0, -1010, -260); e.visible = false; scene.add(e); out.earth = e;
    const cl = new T.Group(); const r = rng(3); for (let i = 0; i < 26; i++) { const c = cloud(6 + r() * 8, i); const a = (r() - .5) * 2.6; c.position.set(Math.sin(a) * (40 + r() * 70), 60 + r() * 300, -Math.cos(a) * (40 + r() * 70)); cl.add(c); } cl.visible = false; scene.add(cl); out.clouds = cl;
  } else if (ctx === 'cruise') {
    const dst = planet(world, 36), e = planet('earth', 36); dst.position.set(0, 12, -300); e.position.set(230, 10, -60); scene.add(dst, e); out.dst = dst; out.home = e;
  } else { ext.add(horizon(world, -16)); if (world === 'mars') scene.fog = new T.Fog('#e9a77c', 60, 420); }
  let deck = -1, t = 0;
  const S = {
    kind: 'ship', ctx, scene, ext, dome, st, out, key,
    get deck() { return deck; },
    setDeck(i) { deck = i; decks.forEach((d, j) => d.g.visible = j === i); S.hots = decks[i].hots; key.shadow.autoUpdate = ctx === 'cruise'; key.shadow.needsUpdate = true; },
    hots: [], allHots: decks.map(d => d.hots),
    ground: () => 0, eye: 1.62, speed: 2.7, g: ctx === 'pad' ? 9.8 : ctx === 'cruise' ? 0 : world === 'moon' ? 1.62 : 3.71,
    clamp(p) { for (let n = 0; n < 2; n++) { for (const [x, z, r] of decks[deck].cols) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || .01, q = r + .22; if (d < q) { p.x = x + dx / d * q; p.z = z + dz / d * q; } } const d = Math.hypot(p.x, p.z), m = R - .5; if (d > m) { p.x *= m / d; p.z *= m / d; } } },
    progress: 0,
    update(dt) {
      t += dt; holo.rotation.y = t * .25; he.position.set(0, .05, 0); hm.position.set(.32, .12, 0); hr.position.set(-.55, .18, .3); he.rotation.y = t * .6; hr.rotation.y = t;
      for (const m of decks[deck].float) if (m.visible) { const u = m.userData; m.position.set(Math.cos(u.a + t * u.s) * u.r, u.y + Math.sin(t * .4 + u.a) * .25, Math.sin(u.a + t * u.s) * u.r); m.rotation.set(t * .3 + u.a, t * .2, u.a); }
      if (out.dst) { const p = S.progress; out.dst.scale.setScalar(lerp(5, 120, p * p * p * .9 + p * .1)); out.dst.rotation.y = t * .02; out.home.scale.setScalar(lerp(120, 3, 1 - Math.pow(1 - p, 4))); out.home.rotation.y = t * .03; }
      if (st.visible) st.rotation.y = t * .002;
    },
  };
  return S;
}

// launch coast: sea, sand, scrub and pad, seen from the title, the access arm and the ship's windows
export function coast(y) {
  const g = new T.Group(), k = new Kit(), geo = new T.PlaneGeometry(1600, 1600, 90, 90).rotateX(-PI / 2).toNonIndexed(), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z + 10), h = fbm(x * .012 + 3, z * .012 + 7) * 12 - 5.5; p.setY(i, lerp(0, h, smooth(50, 110, d)) - smooth(120, 330, d + (fbm(x * .006, z * .006) - .5) * 260) * 9); }
  geo.computeVertexNormals(); const a = new Float32Array(p.count * 3), c = new T.Color(), A = ['#e8b98c', '#7d9a6c', '#c98f74'].map(x => new T.Color(x));
  for (let i = 0; i < p.count; i += 3) { const h = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, n = noise(p.getX(i) * .04, p.getZ(i) * .04); c.copy(A[0]).lerp(A[1], smooth(.2, 2, h) * (n > .4 ? 1 : .25)).lerp(A[2], smooth(1, 5, h) * .5); for (let j = 0; j < 3; j++) a.set([c.r, c.g, c.b], (i + j) * 3); }
  geo.setAttribute('color', new T.BufferAttribute(a, 3)); geo.deleteAttribute('uv'); const land = new T.Mesh(geo, solid()); land.receiveShadow = true; g.add(land);
  const sea = new T.Mesh(new T.CircleGeometry(1390, 64).rotateX(-PI / 2), new T.MeshLambertMaterial({ color: '#6f7fc0', emissive: '#5d3f6e', emissiveIntensity: .35 })); sea.position.y = -3.2; g.add(sea);
  k.cyl(22, 25, 1.6, '#8a80a6', 0, .8, 0, 0, 0, 0, 8); k.cyl(14, 14, .3, '#5c5080', 0, 1.7, 0, 0, 0, 0, 32); k.box(9, .5, 130, '#a79dbd', 0, .4, 75, 0, 0, 0, 0);
  for (const [x, z, s] of [[-52, -30, 1], [-64, -12, .8], [58, -40, 1.1]]) { k.sph(7 * s, '#f0ecf8', x, 8 * s, z); k.cyl(1 * s, 1.4 * s, 5 * s, '#8a80a6', x, 2 * s, z); k.tor(7.02 * s, .25, '#f26d50', x, 8 * s, z, PI / 2); }
  k.box(20, 9, 13, '#f0ecf8', 62, 4.5, 60); k.box(20.2, 1.4, 13.2, '#35a99f', 62, 7, 60); g.add(k.build(solid())); g.position.y = y; return g;
}

// Launch pad at dusk. Used for the title and for walking aboard.
export const ARM = { y: 51.2, len: 24 };
export function makePad() {
  const scene = new T.Scene(), mat = solid(), gm = glow(); scene.fog = new T.Fog('#f0a08c', 260, 1250);
  const dome = sky('#4b3f86', '#ffb08a', { sun: [-.75, .16, -.7], halo: '#ffcf8a', size: 12, disc: 1 }); scene.add(dome);
  const st = stars(500); st.material.opacity = .35; scene.add(st);
  scene.add(new T.HemisphereLight('#ffd9d0', '#6b5aa6', 1.9)); const key = new T.DirectionalLight('#ffc79a', 2.6); key.position.set(-110, 60, 40); key.target.position.set(0, 45, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 10, far: 260 }); key.shadow.bias = -.0006; key.shadow.normalBias = .15; scene.add(key, key.target);
  scene.add(coast(0));
  const k = new Kit(), kg = new Kit(), W = '#ece8f6', INK = '#3a2d63', CO = '#f26d50';
  // booster
  k.cyl(5.3, 5.3, 41, W, 0, 24.5, 0, 0, 0, 0, 40); k.cyl(5.34, 5.34, 3, INK, 0, 43.4, 0, 0, 0, 0, 40); for (let i = 0; i < 4; i++) k.cyl(5.35, 5.35, 6, i % 2 ? CO : INK, 0, 9 + i * .001, 0, 0, 0, 0, 40);
  for (const y of [16, 22, 28, 34]) k.tor(5.32, .05, '#b9b2d0', 0, y, 0, PI / 2, 0, 0, 40); for (let i = 0; i < 8; i++) { const a = i * PI / 4; k.cyl(.8, 1.2, 2, '#2a2147', Math.sin(a) * 3.6, 3, Math.cos(a) * 3.6); }
  for (let i = 0; i < 4; i++) k.place(0, 41, 0, PI / 4 + i * PI / 2, q => q.box(3, 2.6, .25, CO, 6.4, 0, 0));
  k.place(0, 45, 0, 0, q => hull(q, new Kit(), { engines: false })); kg.place(0, 45, 0, 0, q => hull(new Kit(), q));
  // tower stands behind the walkway start
  const tz = 5.3 + ARM.len + 4.5, tw = 8; k.place(0, 0, tz, 0, q => { for (const x of [-1, 1]) for (const z of [-1, 1]) q.box(.9, 92, .9, CO, x * tw / 2, 46, z * tw / 2, 0, 0, 0, 0); for (let i = 0; i < 12; i++) { const y = 4 + i * 8; if (Math.abs(y - ARM.y - .8) > 5) { for (const s of [-1, 1]) { q.box(tw, .4, .4, CO, 0, y, s * tw / 2, 0, 0, 0, 0); q.box(.4, .4, tw, CO, s * tw / 2, y, 0, 0, 0, 0, 0); q.box(.3, .3, 11, '#d95b45', s * tw / 2, y + 4, 0, .78 * s, 0, 0, 0); } } } q.box(tw + 1, .5, tw + 1, INK, 0, 92, 0); q.box(1, 1, 32, CO, 0, 93, -12); q.box(tw - 1, .4, tw - 1, '#8a80a6', 0, ARM.y - .25, 0); q.box(4.6, 3.2, .3, INK, 0, ARM.y + 1.6, 2.2); });
  kg.place(0, 0, tz, 0, q => { q.sph(.7, '#ff8c70', 0, 93.4, 0); q.box(3.2, .12, .1, '#fff3c9', 0, ARM.y + 2.6, 2, 0, 0, 0, 0); });
  // the arm itself, running from the tower to the hatch at z = 5.3
  const A = ARM, mid = 5.3 + A.len / 2; k.box(2.6, .25, A.len, '#8a80a6', 0, A.y - .13, mid, 0, 0, 0, 0); k.box(.5, .02, A.len, '#f9c74f', 0, A.y + .005, mid, 0, 0, 0, 0);
  for (const s of [-1, 1]) { k.box(.1, .1, A.len, W, s * 1.25, A.y + 1.1, mid); k.box(.06, .06, A.len, W, s * 1.25, A.y + .55, mid); k.box(.1, .3, A.len, CO, s * 1.25, A.y + .1, mid); k.box(.16, .16, A.len, CO, s * 1.25, A.y - 1.9, mid); for (let z = 0; z <= A.len; z += 2) { k.box(.07, 1.1, .07, W, s * 1.25, A.y + .55, 5.3 + z); k.box(.1, 2.5, .1, CO, s * 1.25, A.y - 1, 5.3 + z, z % 4 ? .75 : -.75); kg.box(.05, .05, .3, '#ffe9a8', s * 1.19, A.y + .3, 5.3 + z, 0, 0, 0, 0); } }
  // hatch, held a little proud of the hull
  k.place(0, A.y, 5.2, 0, q => { q.cyl(1.35, 1.35, .5, INK, 0, 1.35, .1, PI / 2, 0, 0, 36); q.tor(1.25, .14, '#f9c74f', 0, 1.35, .36, 0, 0, 0, 40); q.cyl(1.1, 1.1, .2, '#cfc7e6', 0, 1.35, .3, PI / 2, 0, 0, 36); q.tor(.32, .05, CO, 0, 1.35, .46); q.box(.6, .06, .05, CO, 0, 1.35, .46); q.box(.06, .6, .05, CO, 0, 1.35, .46); });
  kg.place(0, A.y, 5.2, 0, q => { q.cyl(.3, .3, .03, '#ffdf94', 0, 2.02, .4, PI / 2); });
  scene.add(k.build(mat), kg.build(gm, false));
  const steam = []; const sg = new T.IcosahedronGeometry(1, 1), sm = new T.MeshLambertMaterial({ color: '#fff', transparent: true, opacity: .5, emissive: '#c08a9a', emissiveIntensity: .4, depthWrite: false }); for (let i = 0; i < 14; i++) { const m = new T.Mesh(sg, sm); m.userData = i / 14; scene.add(m); steam.push(m); }
  const r = rng(8); for (let i = 0; i < 14; i++) { const c = cloud(12 + r() * 16, i + 50), a = r() * PI * 2, d = 300 + r() * 420; c.position.set(Math.cos(a) * d, 50 + r() * 120, Math.sin(a) * d); scene.add(c); }
  let t = 0;
  return {
    kind: 'pad', scene, hots: [{ id: 'arm', pos: new T.Vector3(0, A.y + .9, 21), reach: 4.5 }, { id: 'rocket', pos: new T.Vector3(-1.6, A.y + 5, 6.2), reach: 11, look: new T.Vector3(0, A.y + 12, 3) }, { id: 'hatch', name: 'Open the hatch', kind: 'act', pos: new T.Vector3(0, A.y + 1.4, 5.8), reach: 2.6 }],
    ground: () => A.y, eye: 1.62, speed: 3.6, g: 9.8, clamp(p) { p.x = clamp(p.x, -.85, .85); p.z = clamp(p.z, 6.9, 31); },
    update(dt) { t += dt; steam.forEach(m => { const u = (t * .12 + m.userData) % 1; m.position.set(6 + u * 9, 43 - u * 7, 3 + Math.sin(m.userData * 40) * 2 * u); m.scale.setScalar(.4 + u * 2.6 * (1 - u * .5)); m.rotation.y = m.userData * 9; }); },
  };
}
