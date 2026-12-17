// Everything you hear is made here in code. No sound files.
let c, master, music, engG, engF, brG, on = true, noiseBuf, chord = 0, mood = 'pad', timer;
const M = { pad: [[57, 64, 69, 73], [54, 61, 66, 69], [62, 66, 69, 76], [52, 59, 64, 68]], ship: [[55, 62, 66, 71], [52, 59, 66, 67], [60, 64, 67, 74], [57, 62, 66, 69]], space: [[50, 57, 64, 69], [46, 57, 62, 65], [48, 55, 62, 67], [45, 57, 60, 64]], moon: [[45, 57, 64, 71], [41, 57, 60, 67], [48, 55, 64, 71], [43, 55, 62, 69]], mars: [[43, 55, 58, 65], [39, 55, 62, 67], [46, 53, 62, 65], [41, 53, 60, 67]] };
export const audio = {
  start() {
    if (c) { c.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; c = new A(); master = c.createGain(); master.gain.value = on ? .8 : 0; master.connect(c.destination);
    noiseBuf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate); const d = noiseBuf.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = (b + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 3.5; }
    music = c.createGain(); music.gain.value = .5; const dl = c.createDelay(1.5), fb = c.createGain(), w = c.createGain(); dl.delayTime.value = .62; fb.gain.value = .45; w.gain.value = .4; music.connect(master); music.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(w); w.connect(master);
    const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(master); s.start(); return [g, fl]; };
    [engG, engF] = loop('lowpass', 160, .7); [brG] = loop('bandpass', 900, .8); this.bar(); timer = setInterval(() => { if (document.visibilityState === 'visible') this.bar(); }, 6400);
    document.addEventListener('visibilitychange', () => document.hidden ? c.suspend() : c.resume());
  },
  set on(v) { on = v; if (master) master.gain.setTargetAtTime(v ? .8 : 0, c.currentTime, .1); }, get on() { return on; },
  mood(m) { mood = m; },
  bar() { const n = M[mood][chord++ % 4], t = c.currentTime + .05; n.forEach((k, i) => this.note(k, t + i * .12, 7.2, .045, 'triangle', 2.2)); if (chord % 2) [0, 1, 2].forEach(i => this.note(n[(i * 2 + 1) % 4] + 24, t + 1.4 + i * 1.1 + (i === 2 ? .4 : 0), 2.4, .022, 'sine', .02)); },
  note(k, t, len, vol, type, att) { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = 440 * 2 ** ((k - 69) / 12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(music); o.start(t); o.stop(t + len + .1); },
  blip(a = 79, b = 84) { if (!c) return; const t = c.currentTime; this.note(a, t, .35, .1, 'sine', .01); this.note(b, t + .08, .5, .1, 'sine', .01); },
  win() { if (!c) return; [72, 76, 79, 84].forEach((n, i) => this.note(n, c.currentTime + i * .09, .9, .09, 'triangle', .01)); },
  thump(v = .25, f = 220) { if (!c) return; const s = c.createBufferSource(), g = c.createGain(), l = c.createBiquadFilter(), t = c.currentTime; s.buffer = noiseBuf; l.type = 'lowpass'; l.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .16); s.connect(l); l.connect(g); g.connect(master); s.start(t, Math.random() * 2, .2); },
  engine(v) { if (!c) return; engG.gain.setTargetAtTime(v * .9, c.currentTime, .25); engF.frequency.setTargetAtTime(90 + v * 420, c.currentTime, .3); },
  breath(v) { if (c) brG.gain.setTargetAtTime(v, c.currentTime, .35); },
};
