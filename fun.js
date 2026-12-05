'use strict';
/* Fun layer: funny oopsies on wrong answers, and cheeky chaos from Uncle Tom and Mr Spangles about every second game.
   Everything here draws on top of the game and never blocks a tap. */
(() => {
const { W, H, T, g, txt, circle, rnd, pick, C } = G;

/* ---------- cheeky sound effects (synthesised, no files) ---------- */
function tone(type, f0, f1, dur, vol, wobble = 0, wobRate = 0, delay = 0) {
  const ac = G.ac && G.ac(); if (!ac || ac.state !== 'running' || G.settings.quiet) return; const out = G.out();
  const t = ac.currentTime + delay + .01, o = ac.createOscillator(), gn = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  if (wobble) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = wobRate; lg.gain.value = wobble; l.connect(lg); lg.connect(o.frequency); l.onended = () => { l.disconnect(); lg.disconnect(); }; l.start(t); l.stop(t + dur + .05); }
  gn.gain.setValueAtTime(.0001, t); gn.gain.exponentialRampToValueAtTime(vol, t + .03); gn.gain.setValueAtTime(vol, t + dur * .7); gn.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(gn); gn.connect(out); o.onended = () => { o.disconnect(); gn.disconnect(); }; o.start(t); o.stop(t + dur + .05);
}
function noise(dur, vol, delay = 0) {
  const ac = G.ac && G.ac(); if (!ac || ac.state !== 'running' || G.settings.quiet) return; const out = G.out();
  const t = ac.currentTime + delay + .01, b = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = ac.createBufferSource(), gn = ac.createGain(); s.buffer = b; gn.gain.value = vol; s.connect(gn); gn.connect(out); s.onended = () => { s.disconnect(); gn.disconnect(); }; s.start(t);
}
G.fx = name => ({
  toot: () => tone('sawtooth', 110, 70, .55, .16, 18, 28),
  bigtoot: () => { tone('sawtooth', 95, 55, 1.1, .2, 22, 22); tone('square', 60, 45, 1.1, .06, 10, 17); },
  burp: () => tone('sawtooth', 150, 80, .8, .18, 25, 35),
  bang: () => { noise(.45, .5); tone('square', 120, 40, .3, .15); },
  crow: () => { tone('square', 520, 900, .18, .07); tone('square', 900, 980, .25, .07, 40, 12, .18); tone('square', 950, 480, .35, .06, 0, 0, .43); },
  boing: () => tone('sine', 180, 620, .35, .14, 60, 14),
  slip: () => { tone('sine', 900, 200, .5, .12); tone('triangle', 300, 120, .2, .1, 0, 0, .5); }
})[name]?.();

/* ---------- gags: little animated jokes drawn over the game ---------- */
const gags = [];
const GAGS = {
  toot: { fx: 'toot', dur: 1.6, draw(a, k) { for (let i = 0; i < 3; i++) { const p = Math.min(1, k * 2 - i * .25); if (p <= 0) continue; g.globalAlpha = Math.max(0, 1 - k) ; txt('💨', a.x - 30 - i * 26 * p, a.y + 10 - i * 8, 30 + i * 10, '#000'); } g.globalAlpha = 1; } },
  slip: { fx: 'slip', dur: 1.6, draw(a, k) { txt('🍌', a.x, a.y + 30, 34, '#000'); g.save(); g.translate(a.x, a.y - 10 - Math.sin(k * Math.PI) * 50); g.rotate(k * Math.PI * 2.2); txt('😵‍💫', 0, 0, 44, '#000'); g.restore(); } },
  boing: { fx: 'boing', dur: 1.3, draw(a, k) { const b = Math.abs(Math.sin(k * Math.PI * 3)) * (1 - k); txt('🤪', a.x, a.y - b * 60, 46, '#000'); txt('〰️', a.x, a.y + 30, 26, '#000'); } }
};
let lastOops = 0;
G.lastTap = { x: W / 2, y: H / 2 };
G.oops = () => {
  const now = performance.now(); if (now - lastOops < 900) return; lastOops = now;
  const type = pick(Object.keys(GAGS)), p = G.lastTap;
  gags.push({ type, x: Math.min(W - 60, Math.max(60, p.x)), y: Math.min(H - 80, Math.max(T + 70, p.y - 40)), t: 0 });
  G.fx(GAGS[type].fx);
};
/* plain "wrong" lines become a silly one (still says try again); other wrong lines just get the gag */
const WRONG = new Set(['wrong1', 'wrong2', 'remi_wrong']), OTHER = new Set(['ph_wrong', 'cd_bonk', 'cd_oops', 'bc_ok']);
const OOPS = ['oo_1', 'oo_2', 'oo_3', 'oo_4', 'oo_5', 'oo_6'];
G.oopsKey = k => { if (WRONG.has(k)) { G.oops(); return pick(OOPS); } if (OTHER.has(k)) G.oops(); return k; };

/* ---------- chaos: Uncle Tom and Mr Spangles barge in ---------- */
const fam = id => (C.family[id] || ['', '❓'])[1];
const EVENTS = {
  spoo: { who: 'spangles', dur: 6, say: ['ch_spoo'], at: .45 },
  schase: { who: 'spangles', dur: 4.5, say: ['ch_schase'], at: .2 },
  tcar: { who: 'tom', dur: 5, say: ['tom_car'], at: .5 },
  tburp: { who: 'tom', dur: 4, say: ['tom_burp'], at: .35 },
  ttoot: { who: 'tom', dur: 5, say: ['ch_ttoot', 'tom_toot'], at: .45 },
  tfish: { who: 'tom', dur: 4.5, say: ['ch_tfish'], at: .3 }
};
let chaos = null, chaosIn = 0, lastEv = '', since = 1;
G.funStart = m => {
  chaos = null; chaosIn = 0;
  if (!m || m === G.modes.map || m === G.modes.sanct || !(m.tap || m.press)) return;
  // about every second game: more likely the longer it's been
  if (Math.random() < (since >= 2 ? .85 : .4)) { chaosIn = rnd(7, 18); since = 0; } else since++;
};
G.chaosNow = id => { const ks = Object.keys(EVENTS).filter(k => k !== lastEv); const k = id || pick(ks); lastEv = k; chaos = { k, ...EVENTS[k], t: 0, fired: false, y: H - 150 }; };
function tickChaos(dt) {
  if (chaosIn > 0 && !G.overlayOpen()) { chaosIn -= dt; if (chaosIn <= 0) G.chaosNow(); }
  if (!chaos) return; chaos.t += dt; const k = chaos.t / chaos.dur;
  if (!chaos.fired && k >= chaos.at) {
    chaos.fired = true; G.say(chaos.say);
    G.fx({ spoo: 'crow', schase: 'crow', tcar: 'bang', tburp: 'burp', ttoot: 'bigtoot', tfish: 'boing' }[chaos.k]);
    if (chaos.k === 'tcar') setTimeout(() => G.fx('bigtoot'), 350);
  }
  if (k >= 1) chaos = null;
}
// position along the bottom: walk in, stop for the joke, walk off
const walk = (k, at, stop = .25) => k < at ? -60 + (W / 2 + 60) * (k / at) : k < at + stop ? W / 2 : W / 2 + (W / 2 + 80) * ((k - at - stop) / (1 - at - stop));
function drawChaos() {
  if (!chaos) return; const c = chaos, k = c.t / c.dur, y = c.y, bob = Math.sin(c.t * 14) * 4;
  const sp = fam('spangles'), tom = fam('tom');
  g.save();
  if (c.k === 'spoo') {
    const x = walk(k, c.at, .3);
    if (c.fired) { txt('💩', W / 2 - 34, y + 26, 34, '#000'); if (k < .95) { g.globalAlpha = .6; txt('〰️', W / 2 - 34, y - 10 + Math.sin(c.t * 5) * 4, 22, '#000'); g.globalAlpha = 1; } }
    g.translate(x, y + bob); if (k > c.at + .3) g.scale(-1, 1); txt(sp, 0, 0, 64, '#000');
  } else if (c.k === 'schase') {
    const x = -80 + (W + 220) * k; txt('🐊', x + 120, y + 10 + Math.abs(bob) * -2, 60, '#000'); txt('😱', x + 130, y - 40, 26, '#000');
    g.translate(x, y + bob); g.scale(-1, 1); txt(sp, 0, 0, 64, '#000');
  } else if (c.k === 'tcar') {
    const x = walk(k, c.at, .15);
    if (c.fired && k < c.at + .35) { const p = (k - c.at) / .35; g.globalAlpha = 1 - p; txt('💥', x - 70, y + 6, 40 + p * 30, '#000'); txt('💨', x - 110 - p * 60, y + 10, 50 + p * 40, '#000'); g.globalAlpha = 1; }
    g.translate(x, y); g.scale(-1, 1); txt('🚙', 0, 10, 80, '#000'); g.scale(-1, 1); txt(tom, 6, -34 + bob * .5, 36, '#000');
  } else if (c.k === 'tburp') {
    const up = Math.sin(Math.min(1, k) * Math.PI), x = W / 2 + 140;
    g.translate(x, H + 40 - up * 190); txt(tom, 0, 0, 96, '#000');
    if (c.fired && k < .8) { g.globalAlpha = .8; txt('🫧', -60, -60 - (k - c.at) * 120, 34, '#000'); txt('🫧', -30, -90 - (k - c.at) * 150, 24, '#000'); g.globalAlpha = 1; }
  } else if (c.k === 'ttoot') {
    const x = walk(k, c.at, .35);
    if (c.fired && k < c.at + .5) { const p = (k - c.at) / .5; g.globalAlpha = 1 - p; for (let i = 0; i < 4; i++) txt('💨', x - 50 - i * 30 * (p + .3), y + 20 - i * 6, 34 + i * 8, '#000'); g.globalAlpha = 1; }
    g.translate(x, y + bob); txt(tom, 0, 0, 70, '#000'); if (c.fired && k < c.at + .35) txt('😇', 36, -40, 28, '#000');
  } else if (c.k === 'tfish') {
    const x = -80 + (W + 200) * k; g.translate(x, y + bob); txt(tom, 0, 0, 70, '#000'); txt('🐟', 46, -6, 40, '#000'); txt('😁', 30, -44, 24, '#000');
  }
  g.restore();
}
G.funTick = dt => { for (const a of gags) a.t += dt; for (let i = gags.length - 1; i >= 0; i--) if (gags[i].t > GAGS[gags[i].type].dur) gags.splice(i, 1); tickChaos(dt); };
G.funDraw = () => { for (const a of gags) GAGS[a.type].draw(a, a.t / GAGS[a.type].dur); drawChaos(); };
G.funDebug = () => ({ chaos, chaosIn, gags: gags.length });
})();
