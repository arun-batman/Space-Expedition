import * as T from 'three';
import { clamp, lerp, smooth, PI } from './kit.js';
import { C, ORDER, WORLDS, DECKS } from './content.js';
import { makeShip, makePad, ARM } from './ship.js';
import { makeSurface } from './worlds.js';
import { makePico, makeMarker } from './pico.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), show = (id, v = true) => { $(id).hidden = !v; };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches;
// ---- save
const KEY = 'space-expedition-1'; let save = { found: [], been: [], sound: true, read: false, look: 1 };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} }, has = id => save.found.includes(id);
// ---- renderer
let gl; try { gl = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); } catch { document.body.innerHTML = '<p style="color:#fff;padding:40px;font-size:18px">This game needs 3D graphics (WebGL), and this browser has it turned off. Try opening it in Safari or Chrome.</p>'; throw new Error('no webgl'); }
gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; let pr = Math.min(devicePixelRatio || 1, 2);
const cam = new T.PerspectiveCamera(70, 1, .05, 3200); cam.rotation.order = 'YXZ';
function fit() { const w = innerWidth, h = innerHeight; gl.setPixelRatio(pr); gl.setSize(w, h, false); cam.aspect = w / h; cam.fov = w > h ? 66 : 78; cam.updateProjectionMatrix(); }
addEventListener('resize', fit); fit();

// ---- state
const G = { mode: 'title', stage: null, dest: null, suited: false, walked: false, cine: null, card: null, auto: null, busy: false, time: 0 };
const P = { p: new T.Vector3(), v: new T.Vector3(), yaw: 0, pitch: 0, vy: 0, air: false, stepD: 0, left: false };
const pico = makePico(), marks = new Map(); let shake = 0, aim = null, roll = 0;
const key = {}, stick = { x: 0, y: 0 };

function setStage(s) {
  const o = G.stage; if (o) { o.scene.remove(pico.g); o.scene.traverse(m => { m.geometry?.dispose?.(); m.material?.dispose?.(); if (m.isInstancedMesh) m.dispose(); if (m.isLight && m.shadow) m.shadow.dispose?.(); }); }
  pico.g.traverse(m => { m.material && (m.material.needsUpdate = true); }); marks.clear(); G.stage = s; s.scene.add(pico.g); P.v.set(0, 0, 0); P.vy = 0; P.air = false; aim = null; G.auto = null; roll = 0; $('visor').style.opacity = s.kind === 'surface' && G.mode !== 'cine' ? 1 : 0; addMarks();
}
function addMarks() { const s = G.stage; for (const m of marks.values()) s.scene.remove(m); marks.clear(); for (const h of s.hots) if (C[h.id]) { const m = makeMarker(); m.position.copy(h.pos); m.position.y += s.kind === 'ship' ? 1.05 : h.id === 'rocket' ? 0 : 1.9; m.userData.y = m.position.y; if (s.kind === 'ship') m.position.y = m.userData.y = Math.min(2.55, m.position.y); s.scene.add(m); marks.set(h.id, m); } }
function putPlayer(x, z, yaw, pitch = 0) { P.p.set(x, G.stage.ground(x, z), z); P.yaw = yaw; P.pitch = pitch; pico.snap(new T.Vector3(x - Math.sin(yaw) * 1.4, P.p.y + 1.6, z - Math.cos(yaw) * 1.4)); }
async function fade(text, fn) { if (G.busy) return; G.busy = true; $('fadeT').textContent = text || ''; $('fade').classList.add('on'); await wait(540); await new Promise(r => setTimeout(r, 20)); fn(); G.stage.update(0); await wait(text ? 1500 : 120); $('fade').classList.remove('on'); G.busy = false; hud(); }
const wait = ms => new Promise(r => setTimeout(r, ms));

// ---- words on screen
let sayT = 0, sayS = '';
function say(t, sec = 7) { sayS = t; sayT = sec; hud(); }
function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600); }
function goal() {
  const s = G.stage;
  if (s.kind === 'pad') return 'Cross the bridge to the hatch.';
  if (s.kind === 'surface') { const n = s.order.filter(i => !has(i)).length; return n ? `${n === 1 ? 'One thing' : n + ' things'} left to find out here.` : 'You found everything. Head back to the ship when you like.'; }
  const top = s.deck === 3;
  if (s.ctx === 'pad') return G.dest ? (top ? 'Sit in the commander’s seat to launch.' : 'Take the lift to the flight deck to launch.') : top ? 'Pick a destination at the navigation table.' : 'Look around, then ride the lift up.';
  if (s.ctx === 'cruise') return top ? 'Float around. Sit in the commander’s seat to land.' : 'Float around. The flight deck is where you land from.';
  if (G.walked) return top ? 'Sit in the commander’s seat to fly home.' : 'Fly home from the flight deck, or go out again.';
  if (G.suited) return 'Step into the airlock.';
  return s.deck === 0 ? 'Put on a suit.' : 'Take the lift down to the airlock deck.';
}
function place() { const s = G.stage; return s.kind === 'pad' ? 'Launch pad' : s.kind === 'surface' ? (s.world === 'moon' ? 'The Moon, near the south pole' : 'Mars') : DECKS[s.deck].name + (s.ctx === 'cruise' ? `, day ${Math.max(1, Math.ceil(s.progress * WORLDS[G.dest].trip))} of ${WORLDS[G.dest].trip}` : ''); }
function hud() { const on = G.mode === 'play'; show('hud', on); if (!on) { show('act', false); show('jump', false); return; } $('where').textContent = place(); $('say').textContent = sayT > 0 ? sayS : goal(); $('count').textContent = save.found.length; show('jump', G.stage.kind === 'surface' && !G.card); $('goal').style.visibility = G.card && innerHeight < 500 ? 'hidden' : ''; }

const PC = [['#57478a', '#f9c74f'], ['#f26d50', '#fff6e4'], ['#35a99f', '#fff6e4'], ['#f9c74f', '#3a2d63'], ['#8d74d6', '#fff6e4']];
const patch = id => { const i = [...ORDER.ship, ...ORDER.moon, ...ORDER.mars].indexOf(id), [bg, fg] = PC[i % 5]; return `<svg class="patch" viewBox="0 0 72 72" style="--bg:${bg};--fg:${fg}" aria-hidden="true"><circle cx="36" cy="36" r="35" fill="${fg}"/><circle cx="36" cy="36" r="31" fill="${bg}"/><circle cx="36" cy="36" r="27.5" fill="none" stroke="${fg}" stroke-width="1.6" stroke-dasharray="4 3"/><g transform="translate(13.2 13.2) scale(.95)">${C[id].g}</g></svg>`; };

// ---- cards
function speak(id) { try { speechSynthesis.cancel(); const c = C[id], u = new SpeechSynthesisUtterance(`${c.name}. ${c.text} ${c.fact}`); u.rate = .97; speechSynthesis.speak(u); } catch {} }
const hush = () => { try { speechSynthesis.cancel(); } catch {} };
function actionFor(h) {
  const s = G.stage; if (s.kind !== 'ship') return null;
  if (h.id === 'nav' && s.ctx === 'pad') return [G.dest ? 'Change destination' : 'Choose a destination', openDest];
  if (h.id === 'controls') { if (s.ctx === 'pad') return G.dest ? ['Launch', launch] : null; if (s.ctx === 'cruise') return ['Start landing', land]; return ['Fly home', flyHome]; }
  if (h.id === 'suits' && s.ctx === 'landed' && !G.suited) return ['Put on a suit', () => { G.suited = true; audio.blip(60, 67); $('visor').style.opacity = 1; say('Suit sealed. The airlock is ready for you.'); }];
  if (h.id === 'airlock' && s.ctx === 'landed') return G.suited ? ['Step outside', outside] : null;
  return null;
}
function openCard(h) {
  const c = C[h.id], fresh = !has(h.id), a = actionFor(h); G.card = h; G.auto = null;
  $('cName').textContent = c.name; $('cText').textContent = c.text; $('cFact').textContent = c.fact; $('cPatch').innerHTML = patch(h.id); $('cPatch').className = fresh ? 'new' : '';
  show('cMain', !!a); if (a) $('cMain').textContent = a[0]; $('cMain').onclick = () => { closeCard(); a[1](); }; $('cOk').textContent = a ? 'Keep looking' : 'Got it'; $('cOk').className = a ? 'btn ghost' : 'btn'; show('card'); $('card').scrollTop = 0; show('act', false); show('jump', false);
  aim = h.look || h.pos; audio.blip(); if (fresh) { save.found.push(h.id); store(); setTimeout(() => audio.win(), 160); pico.happy = 1.6; } if (save.read) speak(h.id); if (h.id === 'r_sunset') G.stage.sunset(true); $('cOk').focus({ preventScroll: true }); hud();
}
function closeCard() {
  const h = G.card; if (!h) return; hush(); show('card', false); G.card = null; aim = null; if (h.id === 'r_sunset') setTimeout(() => G.stage.sunset?.(false), 6000);
  const s = G.stage; if (s.kind === 'ship') { const left = s.hots.filter(x => C[x.id] && !has(x.id)).length; if (h.id === 'controls' && s.ctx === 'pad' && !G.dest) say('First pick a destination at the navigation table.'); else if (h.id === 'airlock' && s.ctx === 'landed' && !G.suited) say('You need a suit before the outer door will open.'); else if (!left) toast(`${DECKS[s.deck].name} complete`); }
  if (s.kind === 'surface' && s.order.every(has) && C[h.id]) toast(`You’ve explored all of ${WORLDS[s.world].name}`); hud(); $('c').focus?.();
}
$('cOk').onclick = closeCard; $('cRead').onclick = () => { try { speechSynthesis.speaking ? hush() : speak(G.card.id); } catch {} };

// ---- panels
let panel = null; const openP = id => { closeP(); panel = id; show(id); G.auto = null; audio.blip(72, 76); $(id).querySelector('button:not([disabled]),input')?.focus({ preventScroll: true }); }, closeP = () => { if (panel) show(panel, false); panel = null; };
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => { closeP(); audio.blip(76, 72); });
function openLift() {
  const s = G.stage; $('decks').innerHTML = ''; [3, 2, 1, 0].forEach(i => { const b = document.createElement('button'), ids = s.allHots[i].filter(h => C[h.id]), n = ids.filter(h => has(h.id)).length; b.innerHTML = `<i style="background:${DECKS[i].accent}"></i><b>${DECKS[i].name}</b><span>${DECKS[i].sub}</span><em>${i === s.deck ? 'You are here' : `${n} of ${ids.length}`}</em>`; b.disabled = i === s.deck; b.onclick = () => { closeP(); ride(i); }; $('decks').append(b); }); openP('lift');
}
function ride(i) { audio.thump(.3, 120); fade('', () => { goDeck(i); putPlayer(0, 3.5, 0); if (!save.found.length || i === 3) sayT = 0; }); }
function goDeck(i) { G.stage.setDeck(i); addMarks(); }
function openDest() {
  $('worlds').innerHTML = ''; for (const w of ['moon', 'mars']) { const d = WORLDS[w], b = document.createElement('button'); b.innerHTML = `<i style="background:radial-gradient(circle at 34% 70%,${w === 'moon' ? '#f4f0fa,#b3abc6 58%,#7c7494' : '#f7b184,#d9653f 58%,#8e3a33'})"></i><b>${d.short}</b><span>${d.blurb}</span><span>${ORDER[w].filter(has).length} of 8 patches found</span>`; b.onclick = () => { G.dest = w; closeP(); audio.win(); say(`${d.short} it is. Sit in the commander’s seat when you’re ready.`, 9); }; $('worlds').append(b); } openP('dest');
}
function openPatches() {
  const T3 = { ship: 'The ship', moon: 'The Moon', mars: 'Mars' }, L = $('plist'); L.innerHTML = '';
  for (const s in ORDER) { const h = document.createElement('h3'), g = document.createElement('div'); h.textContent = `${T3[s]}, ${ORDER[s].filter(has).length} of ${ORDER[s].length}`; g.className = 'grid'; for (const id of ORDER[s]) { if (has(id)) { const b = document.createElement('button'); b.innerHTML = patch(id) + C[id].name; b.onclick = () => reread(id); g.append(b); } else { const d = document.createElement('div'); d.innerHTML = '<u></u>Not found yet'; g.append(d); } } L.append(h, g); }
  openP('patches');
}
function reread(id) { const was = G.mode; closeP(); const c = C[id]; $('cName').textContent = c.name; $('cText').textContent = c.text; $('cFact').textContent = c.fact; $('cPatch').innerHTML = patch(id); $('cPatch').className = ''; show('cMain', false); $('cOk').textContent = 'Back to patches'; $('cOk').className = 'btn'; show('card'); $('card').style.zIndex = 20; G.card = { id, again: true }; const back = () => { $('card').style.zIndex = ''; hush(); show('card', false); G.card = null; $('cOk').onclick = closeCard; openPatches(); }; $('cOk').onclick = back; if (save.read) speak(id); }
$('bPatch').onclick = openPatches; $('ePatch').onclick = openPatches;
$('bMenu').onclick = () => { $('sSound').checked = save.sound; $('sRead').checked = save.read; $('sLook').value = save.look; openP('menu'); };
$('help').textContent = touch ? 'Drag on the left to walk and on the right to look. Tap a label and you’ll walk there by yourself.' : 'WASD or arrow keys to walk, drag to look, E to interact, Space to jump. Click a label and you’ll walk there by yourself.';
$('sSound').onchange = e => { save.sound = audio.on = e.target.checked; store(); }; $('sRead').onchange = e => { save.read = e.target.checked; if (!save.read) hush(); store(); }; $('sLook').oninput = e => { save.look = +e.target.value; store(); };
$('bQuit').onclick = () => { closeP(); fade('', title); };

// ---- chapters
function title() { G.mode = 'title'; G.cine = null; show('cine', false); show('end', false); $('frame').style.opacity = 0; $('visor').style.opacity = 0; setStage(makePad()); pico.g.visible = false; show('title'); show('bCont', save.found.includes('nav')); audio.mood('pad'); hud(); }
function board() { show('title', false); G.mode = 'play'; G.dest = null; G.suited = G.walked = false; pico.g.visible = true; putPlayer(0, 30, 0, .06); say(touch ? 'Hi, I’m Pico! Drag on the left to walk, on the right to look.' : 'Hi, I’m Pico! Walk with WASD and drag to look around.', 10); }
$('bGo').onclick = () => { audio.on = save.sound; audio.start(); fade('', board); };
$('bCont').onclick = () => { audio.on = save.sound; audio.start(); fade('', () => enterShip(3, null)); };
function enterShip(deck, dest) { show('title', false); show('end', false); G.mode = 'play'; G.dest = dest; G.suited = G.walked = false; setStage(makeShip('pad')); goDeck(deck); pico.g.visible = true; deck ? putPlayer(0, 3.5, 0) : putPlayer(0, -2.6, PI); audio.mood('ship'); $('visor').style.opacity = 0; }
function hatch() { audio.thump(.5, 160); fade('', () => { enterShip(0, null); say('Welcome aboard! I’ll show you around. Yellow markers are things to learn about.', 9); }); }

function startCine(c) { G.mode = 'cine'; G.cine = c; c.t = 0; c.i = 0; pico.g.visible = false; for (const m of marks.values()) m.visible = false; show('cine'); show('burn', false); show('skip', true); $('gauges').style.display = ''; $('cap').textContent = ''; $('toast').classList.remove('on'); hud(); }
function endCine() { G.cine = null; show('cine', false); shake = 0; audio.engine(0); G.mode = 'play'; pico.g.visible = true; $('heat').style.opacity = $('white').style.opacity = $('frame').style.opacity = 0; }
$('skip').onclick = () => { if (!G.busy) G.cine?.skip(); };
const cap = t => { $('cap').textContent = t; }, gauge = (a, la, b, lb) => { $('gA').textContent = a; $('lA').textContent = la; $('gB').textContent = b; $('lB').textContent = lb; }, num = n => Math.round(n).toLocaleString('en-US');
const seat = () => { P.p.set(0, 0, -2.42); P.yaw = 0; P.pitch = .1; P.seat = 1.36; };
const clock = s => `T+${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function launch() {
  const w = G.dest, s = G.stage, d = s.dome.u, o = s.out, top0 = d.top.value.clone(), bot0 = d.bot.value.clone(), halo0 = d.halo.value.clone(), nightT = new T.Color('#0d0a1f'), blue = new T.Color('#7db6ee'), space = new T.Color('#16112f');
  const ev = [[0, 'Strapped in. The bridge has swung away and the hatch is sealed.'], [4, '5'], [5, '4'], [6, '3. Engines starting.'], [7, '2'], [8, '1'], [9, 'Liftoff!'], [13, 'The push presses you into your seat. You feel about three times your normal weight.'], [19, 'Through the clouds. The air is pushing back hardest right now, so the engines ease off a little.'], [25, 'Look up: the sky is turning black. You’re leaving the air behind.'], [30, 'Booster empty. It drops away and flies itself back down.'], [34, 'The ship’s own engines take over. To stay in orbit you need about 17,500 miles an hour.'], [41, 'Engines off. Feel that? You’re floating.']];
  const done = () => fade(`${WORLDS[w].trip} days to ${WORLDS[w].name}`, () => { endCine(); P.seat = 0; setStage(makeShip('cruise', w)); goDeck(3); putPlayer(0, 1.3, 0); audio.mood('space'); say('No weight! Push off and drift. Earth is in the side windows.', 9); });
  startCine({
    skip: done, update(t, dt) {
      while (this.i < ev.length && t >= ev[this.i][0]) cap(ev[this.i++][1]); const f = t - 9, up = Math.max(0, f);
      const th = t < 6 ? 0 : t < 9 ? smooth(6, 9, t) : t < 18 ? 1 : t < 23 ? .72 : t < 30 ? .9 : t < 31.5 ? .08 : t < 41 ? .5 : 0; audio.engine(th); shake = th * (t < 30 ? .016 : .006) + (t > 30 && t < 30.5 ? .03 : 0);
      const alt = 1.5 * Math.pow(up, 2.25); s.ext.position.y = -alt; const q = smooth(0, 14, up), n = smooth(11, 24, up);
      d.top.value.copy(top0).lerp(nightT, smooth(6, 22, up)); d.bot.value.copy(bot0).lerp(blue, q).lerp(space, smooth(18, 33, up)); d.halo.value.copy(halo0).multiplyScalar((1 - q * .8) * (1 - n * .85)); s.st.material.opacity = n;
      o.clouds.visible = up > 3 && up < 16; if (o.clouds.visible) o.clouds.position.y = -alt * .9 + 30; const wh = 1 - Math.abs(clamp((up - 11) / 2.2, -1, 1)); $('white').style.opacity = wh * .95;
      if (up > 11) { s.ext.visible = false; o.earth.visible = true; o.earth.position.y = -904 - Math.pow(up - 11, 1.5) * .1; o.earth.rotation.x = up * .004; o.earth.children[1].visible = false; }
      const real = up < 21 ? up / 21 * 162 : 162 + (up - 21) / 11 * 350, mi = up < 21 ? Math.pow(up / 21, 2) * 43 : lerp(43, 118, smooth(21, 32, up)), v = up < 21 ? Math.pow(up / 21, 1.6) * 3700 : lerp(3700, 17500, smooth(21, 32, up)); gauge(num(mi) + ' mi', 'Altitude', num(v) + ' mph', f < 0 ? 'Speed' : clock(real)); if (f < 0) gauge('0 mi', 'Altitude', '0 mph', 'Speed');
      P.pitch = .1 + Math.sin(t * .5) * .01 - smooth(12, 20, up) * .12; if (t > 46) done();
    }
  }); seat();
}

function land() {
  const w = G.dest, D = WORLDS[w]; hush();
  fade(`Arriving at ${D.name}`, () => {
    G.mode = 'cine'; const s = makeSurface(w); setStage(s); s.ship.visible = false; s.feet.visible = false; $('frame').style.opacity = 1; audio.mood(w); P.seat = 0;
    let h = 420, v = -34, phase = w === 'mars' ? 'heat' : 'down', tt = 0, burn = false, help = false, told = 0; const g = w === 'moon' ? 4.2 : 5.4, pow = g + 11;
    const set = b => { burn = b; $('burn').classList.toggle('down', b); }; const B = $('burn'); B.onpointerdown = e => { e.preventDefault(); set(true); try { B.setPointerCapture(e.pointerId); } catch {} }; B.onpointerup = B.onpointercancel = () => set(false); B.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') set(true); }; B.onkeyup = () => set(false);
    const inside = () => fade('', () => { endCine(); s.sunset?.(false); G.suited = G.walked = false; setStage(makeShip('landed', w)); goDeck(3); putPlayer(0, 1.3, 0); audio.mood(w); say(`You made it to ${D.name}! Let’s get a suit on and go outside.`, 9); });
    startCine({
      skip: inside, update(t, dt) {
        tt += dt; P.p.set(0, 0, 8); P.yaw = PI + .5 + Math.sin(t * .13) * .12;
        if (phase === 'heat') { gauge(num(lerp(80, 6, t / 9)) + ' mi', 'Altitude', num(lerp(12500, 900, smooth(0, 9, t))) + ' mph', 'Speed'); cap(t < 4.5 ? 'You’re hitting the thin Martian air at thousands of miles an hour. The ship turns its belly forward to slow down.' : 'The heat shield glows so the cabin doesn’t. This is the bumpiest bit.'); const q = smooth(0, 1.5, t) * (1 - smooth(7, 9, t)); $('heat').style.opacity = q * (.82 + Math.random() * .1); shake = q * .022; audio.engine(q * .8); P.p.y = 620; P.pitch = -.2; if (t > 9) { phase = 'down'; tt = 0; shake = 0; } return; }
        if (phase === 'down') {
          show('burn', true); B.textContent = help ? 'Pico is braking' : 'Hold to fire engine'; const need = (v * v - 9) / (2 * Math.max(h, .1)) + g; help = v < -4 && need > pow * .86 ? true : help && v < -5; const on = burn || help; if (h > 330 && !help && tt < 1) v = -34; else v += (on && v < -1.5 ? pow : on ? g : 0) * dt - g * dt; v = Math.max(v, -62); h += v * dt;
          audio.engine(on ? .75 : .05); shake = on ? .006 : .001; if (tt < 6) cap(w === 'moon' ? 'No air here, so a parachute is useless. Hold the button to slow down with the engine.' : 'The air is too thin to stop you. Hold the button to slow down with the engine.'); else if (help) { cap('That’s fast. I’ll help with the brakes!'); told = tt; } else if (tt - told > 2) cap(v < -24 ? 'A bit quick. Give it some engine.' : h < 60 ? 'Nearly there. Gently.' : 'Nice and steady.');
          $('white').style.background = w === 'moon' ? '#b9b2c8' : '#dd8a5e'; $('white').style.opacity = on ? smooth(45, 2, h) * .6 : smooth(20, 0, h) * .3;
          gauge(num(Math.max(0, h) * 3.28) + ' ft', 'Altitude', num(Math.abs(v) * 2.24) + ' mph', 'Falling at'); P.p.y = 20 + Math.max(0, h); P.pitch = lerp(-.22, -.85, smooth(10, 380, h));
          if (h <= 0) { phase = 'done'; tt = 0; h = 0; show('burn', false); cap(`Touchdown at ${num(Math.abs(v) * 2.24)} miles an hour. ${Math.abs(v) < 2.6 ? 'Soft as a pillow!' : 'A good, solid landing.'}`); gauge('0 ft', 'Altitude', '0 mph', 'Speed'); audio.thump(.8, 110); audio.engine(0); shake = .02; }
          return;
        }
        P.p.y = 20; P.pitch = -.2; shake *= .92; $('white').style.opacity = Math.max(0, .6 - tt * .25); if (tt > 3.6) { inside(); }
      }
    }); $('frame').style.opacity = 1;
  });
}
function outside() { audio.thump(.5, 150); audio.breath(.05); fade('Pumping out the air', () => { const w = G.dest; G.mode = 'play'; G.walked = true; setStage(makeSurface(w)); pico.g.visible = true; putPlayer(0, 15, PI); $('visor').style.opacity = 1; if (!save.been.includes(w)) { save.been.push(w); store(); } say(`You’re standing on ${WORLDS[w].name}! ${WORLDS[w].weigh}`, 11); }); }
function inside() { audio.breath(0); audio.thump(.5, 150); fade('', () => { setStage(makeShip('landed', G.dest)); G.suited = true; goDeck(0); putPlayer(0, -2.4, PI); pico.g.visible = true; $('visor').style.opacity = 0; }); }
function flyHome() {
  const s = G.stage, w = G.dest, end = () => fade(`${WORLDS[w].trip} days later`, () => { endCine(); P.seat = 0; G.mode = 'end'; setStage(makePad()); pico.g.visible = false; audio.mood('pad'); const n = ORDER[w].filter(has).length, other = w === 'moon' ? 'mars' : 'moon'; $('eText').textContent = `You walked on ${WORLDS[w].name} and found ${n} of 8 things there. ${n < 8 ? 'The rest will still be waiting if you go back.' : 'That’s every single one.'}`; $('eList').innerHTML = ORDER[w].filter(has).map(patch).join(''); $('eNext').textContent = `Fly to ${WORLDS[other].name} next`; $('eNext').onclick = () => fade('', () => { enterShip(3, other); say(`Course set for ${WORLDS[other].name}. Sit in the commander’s seat to launch.`, 9); }); show('end'); hud(); });
  startCine({ skip: end, update(t) { const th = t < 2 ? 0 : 1; audio.engine(th * .6); shake = th * .008; const up = Math.max(0, t - 2); s.ext.position.y = -1.6 * up * up; if (s.dome) s.dome.position.y = 0; cap(t < 2 ? 'Strapped in for the trip home.' : w === 'moon' ? 'Liftoff! With so little gravity, you only need a small push to leave.' : 'Liftoff! Goodbye, Mars.'); gauge(num(5.2 * up * up) + ' ft', 'Altitude', num(7.2 * up) + ' mph', 'Speed'); if (t > 10) end(); } }); seat();
}

// ---- interacting
function act(h) { if (G.card || panel || G.busy) return; G.auto = null; if (C[h.id]) openCard(h); else if (h.id === 'hatch') hatch(); else if (h.id === 'lift') openLift(); else if (h.id === 'home') inside(); }
const dist = h => Math.hypot(h.pos.x - P.p.x, h.pos.z - P.p.z);
let near = null;
function findNear() { let b = null, bs = 1e9; for (const h of G.stage.hots) { const d = dist(h); if (d > h.reach) continue; const a = Math.atan2(-(h.pos.x - P.p.x), -(h.pos.z - P.p.z)); let da = Math.abs(((a - P.yaw + PI * 3) % (PI * 2)) - PI); if (da > 1.15 && d > 1) continue; const s = d + da * 1.6 + (has(h.id) ? .9 : 0); if (s < bs) { bs = s; b = h; } } return b; }
function guide() {
  const s = G.stage, by = id => s.hots.find(h => h.id === id), open = s.hots.filter(h => C[h.id] && !has(h.id)).sort((a, b) => dist(a) - dist(b));
  if (s.kind === 'pad') return open[0] && P.p.z > 12 ? open[0] : by('hatch'); if (s.kind === 'surface') return open[0] || by('home'); if (open[0]) return open[0];
  if (s.ctx === 'pad') return s.deck === 3 ? by(G.dest ? 'controls' : 'nav') : by('lift'); if (s.ctx === 'cruise') return s.deck === 3 ? by('controls') : by('lift');
  if (G.walked) return s.deck === 3 ? by('controls') : by('lift'); return s.deck === 0 ? by(G.suited ? 'airlock' : 'suits') : by('lift');
}
$('act').onclick = () => near && act(near);
const chip = document.createElement('button'); chip.className = 'chip'; chip.hidden = true; chip.innerHTML = '<span></span><i></i>'; $('chips').append(chip); chip.onclick = () => { const h = chip.h; if (!h || G.card || panel) return; dist(h) < h.reach * .95 ? act(h) : walkTo(h); };
function walkTo(h) { G.auto = { h, stuck: 0, side: 0, dir: 1, t: 0 }; audio.blip(76, 79); }
// touch and mouse
const cv = $('c'); cv.tabIndex = -1; let L = null, Rr = null;
cv.addEventListener('pointerdown', e => { if (G.mode !== 'play' || G.card) return; audio.start(); const t = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, at: performance.now(), far: 0 }; try { cv.setPointerCapture(e.pointerId); } catch {} if (e.pointerType !== 'mouse' && e.clientX < innerWidth * .45 && !L) { L = t; $('stick').style.left = e.clientX + 'px'; $('stick').style.top = e.clientY + 'px'; } else if (!Rr) Rr = t; });
cv.addEventListener('pointermove', e => {
  if (L && e.pointerId === L.id) { let x = (e.clientX - L.sx) / 46, y = (e.clientY - L.sy) / 46; const m = Math.hypot(x, y); L.far = Math.max(L.far, m * 46); if (m > 1) { x /= m; y /= m; } stick.x = x; stick.y = y; $('stick').classList.toggle('on', L.far > 6); $('stick').firstElementChild.style.transform = `translate(${x * 34}px,${y * 34}px)`; if (m > .3) G.auto = null; }
  if (Rr && e.pointerId === Rr.id) { const dx = e.clientX - Rr.x, dy = e.clientY - Rr.y; Rr.x = e.clientX; Rr.y = e.clientY; Rr.far = Math.max(Rr.far, Math.hypot(e.clientX - Rr.sx, e.clientY - Rr.sy)); const k = .0052 * save.look * (innerWidth < 600 ? 1.1 : .9); P.yaw -= dx * k; P.pitch = clamp(P.pitch - dy * k, -1.35, 1.4); if (Rr.far > 14 && G.auto) G.auto.free = true; }
});
const up = e => { const t = L && e.pointerId === L.id ? L : Rr && e.pointerId === Rr.id ? Rr : null; if (!t) return; if (t.far < 9 && performance.now() - t.at < 320) tap(e.clientX, e.clientY); if (t === L) { L = null; stick.x = stick.y = 0; $('stick').classList.remove('on'); } else Rr = null; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());
const V = new T.Vector3();
function tap(x, y) { let b = null, bd = 74; for (const h of G.stage.hots) for (const q of [h.pos, marks.get(h.id)?.position]) { if (!q) continue; V.copy(q).project(cam); if (V.z > 1) continue; const d = Math.hypot((V.x * .5 + .5) * innerWidth - x, (.5 - V.y * .5) * innerHeight - y); if (d < bd) { bd = d; b = h; } } if (b) dist(b) < b.reach * .95 ? act(b) : walkTo(b); }
addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (k === 'escape') { if (G.card) $('cOk').click(); else if (panel) closeP(); else if (G.mode === 'play') $('bMenu').click(); return; } if (G.mode !== 'play' || panel || G.card) return; key[k] = true; if (/^arrow| /.test(k)) e.preventDefault(); if ((k === 'e' || k === 'enter') && near && document.activeElement?.tagName !== 'BUTTON' || k === 'e' && near) act(near); if (k === ' ') jump(); });
addEventListener('keyup', e => { key[e.key.toLowerCase()] = false; }); addEventListener('blur', () => { for (const k in key) key[k] = false; });
function jump() { if (G.stage.kind === 'surface' && !P.air && !G.card && G.mode === 'play') { P.vy = G.stage.world === 'moon' ? 2.7 : 2.9; P.air = true; audio.thump(.2, 120); } }
$('jump').onpointerdown = e => { e.preventDefault(); jump(); };

// ---- every frame
const turn = (a, b, k) => a + (((b - a + PI * 3) % (PI * 2) + PI * 2) % (PI * 2) - PI) * k, tmp = new T.Vector3(), eye = new T.Vector3();
function move(dt) {
  const s = G.stage, f = s.g === 0, locked = G.card || panel || G.busy; let x = stick.x, y = stick.y; if (key.w || key.arrowup) y -= 1; if (key.s || key.arrowdown) y += 1; if (key.a || key.arrowleft) x -= 1; if (key.d || key.arrowright) x += 1; if (x || y) G.auto = G.auto && Math.hypot(x, y) > .3 ? null : G.auto; let m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } if (locked) x = y = 0;
  let wx = Math.cos(P.yaw) * x + Math.sin(P.yaw) * y, wz = -Math.sin(P.yaw) * x + Math.cos(P.yaw) * y;
  const a = G.auto; if (a && !locked) { const h = a.h, dx = h.pos.x - P.p.x, dz = h.pos.z - P.p.z, d = Math.hypot(dx, dz); a.t += dt; if (d < h.reach * .86) { act(h); } else if (a.t > 60) G.auto = null; else { wx = dx / d; wz = dz / d; if (a.side > 0) { a.side -= dt; const o = wx; wx = wx * .25 - wz * a.dir; wz = wz * .25 + o * a.dir; } if (!a.free) { P.yaw = turn(P.yaw, Math.atan2(-dx, -dz), 1 - Math.exp(-dt * 3)); P.pitch = lerp(P.pitch, -.02, 1 - Math.exp(-dt * 2)); } } }
  const sp = s.speed * (s.kind === 'surface' && a ? 1.45 : 1) * (key.shift ? 1.5 : 1), k = 1 - Math.exp(-dt * (f ? 1.8 : P.air ? 1.2 : 11)); P.v.x = lerp(P.v.x, wx * sp, k); P.v.z = lerp(P.v.z, wz * sp, k);
  const ox = P.p.x, oz = P.p.z; P.p.x += P.v.x * dt; P.p.z += P.v.z * dt; const edge = s.clamp(P.p); if (edge && sayT <= 0) say('That’s far enough from the ship. Let’s turn back.', 4); const went = Math.hypot(P.p.x - ox, P.p.z - oz);
  if (a && G.auto && went < sp * dt * .35 && a.t > .4) { a.stuck += dt; if (a.stuck > .22) { a.stuck = 0; a.side = .8 + Math.random() * .5; a.n = (a.n || 0) + 1; if (a.n % 3 === 0) a.dir *= -1; } }
  const g = s.ground(P.p.x, P.p.z); if (P.air) { P.vy -= s.g * dt; P.p.y += P.vy * dt; if (P.p.y <= g) { P.p.y = g; P.air = false; audio.thump(.3, 110); } } else P.p.y = s.kind === 'surface' ? lerp(P.p.y, g, 1 - Math.exp(-dt * 18)) : g;
  if (!f && !P.air) { P.stepD += went; if (P.stepD > (s.kind === 'surface' ? 1.05 : .8)) { P.stepD = 0; P.left = !P.left; audio.thump(s.kind === 'surface' ? .16 : .12, s.kind === 'surface' ? 150 : 380); s.step?.(P.p.x, P.p.z, P.yaw, P.left); } }
}
function look(dt) {
  if (aim) { tmp.copy(aim).sub(eye); const port = innerHeight > innerWidth, d = Math.hypot(tmp.x, tmp.z), yaw = Math.atan2(-tmp.x, -tmp.z) + (port ? 0 : .3), pit = Math.atan2(tmp.y, d) - (port ? .3 : 0), k = 1 - Math.exp(-dt * 4.5); P.yaw = turn(P.yaw, yaw, k); P.pitch = lerp(P.pitch, clamp(pit, -1.2, 1.3), k); }
}
let last = 0, slow = 0, frames = 0, acc = 0;
function tick(dt) {
  const s = G.stage; G.time += dt; s.update(dt); if (sayT > 0) { sayT -= dt; if (sayT <= 0) hud(); }
  if (G.mode === 'title' || G.mode === 'end') { const a = .55 + Math.sin(G.time * .05) * .35, port = cam.aspect < 1, d = port ? 168 : 128; cam.position.set(Math.sin(a) * -d, 24 + Math.sin(G.time * .07) * 6, Math.cos(a) * d * -1); cam.up.set(0, 1, 0); cam.lookAt(0, port ? 58 : 48, 0); const w = innerWidth, h = innerHeight; if (!port) cam.setViewOffset(w, h, -w * .2, 0, w, h); else if (cam.view) cam.clearViewOffset(); return; }
  if (cam.view?.enabled) cam.clearViewOffset();
  if (G.cine && !G.busy) { G.cine.t += dt; G.cine.update(G.cine.t, dt); } else if (G.mode === 'play') { move(dt); if (s.ctx === 'cruise') { const o = Math.ceil(s.progress * 999); s.progress = Math.min(1, s.progress + dt / 110); if (o !== Math.ceil(s.progress * 999)) $('where').textContent = place(); } }
  const f = s.g === 0 && G.mode === 'play', t = G.time, sp = Math.hypot(P.v.x, P.v.z), bob = calm || f || P.air || G.cine ? 0 : Math.sin(P.stepD * 3.6 + (P.left ? PI : 0)) * .022 * Math.min(1, sp / 2);
  eye.set(P.p.x, P.p.y + (G.cine ? (P.seat || 2) : s.eye) + bob + (f ? Math.sin(t * .6) * .09 + .12 : 0), P.p.z); look(dt); cam.position.copy(eye); roll = lerp(roll, f && !calm ? Math.sin(t * .35) * .07 : 0, .05); const j = calm ? 0 : shake; cam.rotation.set(P.pitch + (Math.random() - .5) * j, P.yaw + (Math.random() - .5) * j, roll + (Math.random() - .5) * j * .6); cam.updateMatrixWorld(); s.focus?.(P.p);
  if (G.mode !== 'play') { chip.hidden = true; return; }
  for (const [id, m] of marks) { const fd = has(id); m.visible = !fd && !(G.card?.id === id); m.rotation.y = t * 1.6; m.position.y = m.userData.y + Math.sin(t * 2 + m.position.x) * .05; const d = s.kind === 'surface' ? 2.6 + dist({ pos: m.position }) * .03 : s.kind === 'pad' ? 1.6 : 1; m.scale.setScalar(d); }
  near = G.card || panel || G.busy ? null : findNear(); const ab = $('act'); if (near) { const lb = C[near.id] ? (has(near.id) ? '' : 'Look at: ') + C[near.id].name : near.name; if (ab.textContent !== lb) ab.textContent = lb; } ab.hidden = !near;
  const h = guide(), hide = G.card || panel || G.busy || !h || near === h; chip.hidden = !!hide; if (!hide) {
    chip.h = h; V.copy(marks.get(h.id)?.visible ? marks.get(h.id).position : h.pos); V.y += s.kind === 'surface' ? .9 : .25; V.project(cam); let x = V.x, y = V.y; const behind = V.z > 1; if (behind) { x = -x; y = -.2; x = x < 0 ? -2 : 2; } const ex = Math.abs(x) > .8 || behind; const W2 = innerWidth, H2 = innerHeight, nm = C[h.id]?.name || h.name, [sn, di] = chip.children, ft = s.kind === 'surface' ? `${Math.round(dist(h) * 3.28 / 10) * 10} ft` : ''; const tx = ex ? (x < 0 ? '‹ ' : '') + nm + (x > 0 ? ' ›' : '') : nm; if (sn.textContent !== tx) sn.textContent = tx; if (di.textContent !== ft) di.textContent = ft; di.hidden = !ft; chip.classList.toggle('edge', ex); const cw = chip.offsetWidth, px = clamp((x * .5 + .5) * W2 - cw / 2, 12, W2 - cw - 12), py = clamp((.5 - y * .5) * H2 - 42, 92, H2 - 170); chip.style.transform = `translate(${px | 0}px,${py | 0}px)`;
  }
  // Pico flies a little ahead, toward whatever is next
  const tg = G.card && !G.card.again ? (G.card.pos) : h?.pos, w = pico.want, inS = s.kind === 'ship'; if (tg) { tmp.copy(tg).sub(P.p); tmp.y = 0; const d = tmp.length() || 1; tmp.multiplyScalar(1 / d); pico.g.scale.setScalar(inS ? .62 : 1); const rd = inS ? Math.min(1.7, d * .75) : Math.min(2.6, d * .7); let sx = -tmp.z, sz = tmp.x; const side = G.card ? (inS ? .75 : 1.3) : inS ? .72 : .6; w.set(P.p.x + tmp.x * rd + sx * side, eye.y + (G.card ? .12 : inS ? .12 : -.02), P.p.z + tmp.z * rd + sz * side); if (inS) { const q = Math.hypot(w.x, w.z); if (q > 4.1) { w.x *= 4.1 / q; w.z *= 4.1 / q; } } } pico.update(dt, eye);
}
function frame(now) { requestAnimationFrame(frame); if (window.__hold) return; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; tick(dt); gl.render(G.stage.scene, cam); acc += dt; if (++frames === 50) { if (acc / 50 > 1 / 40 && pr > 1) { if (++slow > 1) { pr = Math.max(1, pr - .35); fit(); slow = 0; } } else slow = 0; frames = acc = 0; } }
audio.on = save.sound; title(); document.fonts?.ready.then(() => $('fade').classList.remove('on')); requestAnimationFrame(frame);
if (/[?&]test/.test(location.search)) window.__x = { G, P, cam, gl, tick, act, goDeck, setStage, makeShip, makeSurface, putPlayer, openCard, closeCard, save, hud, render: () => gl.render(G.stage.scene, cam), pico };
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
