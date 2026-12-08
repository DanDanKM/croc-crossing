'use strict';
/* Croc Crossing v2 — core: helpers, audio, voices, input, progress, settings, screens, journey flow. */
const G = window.G = {};
(() => {
const C = G.C = window.CONTENT, LINES = window.LINES;
const W = G.W = 704, H = G.H = 832, T = G.T = 64;
const cv = G.cv = document.getElementById('game'), g = G.g = cv.getContext('2d');
const FONT = G.FONT = "'Baloo 2', system-ui, sans-serif";
G.rnd = (a, b) => a + Math.random() * (b - a);
G.ri = (a, b) => Math.floor(G.rnd(a, b + 1));
G.pick = a => a[Math.floor(Math.random() * a.length)];
G.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
G.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
G.LET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
G.COLORS = { Felix: '#ff7a1a', Remi: '#2f7fd8', Guest: '#8e44ad' };
G.allAnimals = () => C.stops.flatMap(s => s.animals.map(a => ({ ...a, stop: s.id })));
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };

/* ---------- drawing helpers ---------- */
G.rr = (x, y, w, h, r, fill, stroke, lw = 3) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
G.txt = (s, x, y, size, col, align = 'center', weight = 800) => { g.font = weight + ' ' + size + 'px ' + FONT; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); };
G.fitTxt = (s, x, y, maxW, size, col, weight = 800) => { g.font = weight + ' ' + size + 'px ' + FONT; const w = g.measureText(s).width; if (w > maxW) size = Math.max(10, Math.floor(size * maxW / w)); G.txt(s, x, y, size, col, 'center', weight); };
G.circle = (x, y, r, col) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = col; g.fill(); };
G.drawKid = (x, y, s, who) => {
  who = who || G.player; const col = G.COLORS[who] || '#ff7a1a';
  g.save(); g.translate(x, y); g.scale(s, s);
  g.globalAlpha = .25; G.circle(0, 22, 18, '#000'); g.globalAlpha = 1;
  G.rr(-16, -2, 32, 26, 10, col); G.txt(who === 'Guest' ? '★' : who[0], 0, 11, 18, '#fff');
  if (who === 'Remi') { G.circle(-17, -16, 8, '#6b3d1f'); G.circle(17, -16, 8, '#6b3d1f'); } // Remi's pigtails
  G.circle(0, -14, 16, '#ffd9b3');
  g.beginPath(); g.arc(0, -18, 16, Math.PI, 0); g.fillStyle = who === 'Remi' ? '#6b3d1f' : '#e8b04a'; g.fill();
  G.circle(-6, -12, 3, '#222'); G.circle(6, -12, 3, '#222');
  if (who === 'Remi') G.txt('🎀', 9, -31, 15, '#000'); // and her bow
  g.beginPath(); g.arc(0, -7, 6, .2, Math.PI - .2); g.strokeStyle = '#a33'; g.lineWidth = 2; g.stroke();
  g.restore();
};
G.hudBar = (mid, right) => {
  g.fillStyle = '#123b2c'; g.fillRect(0, 0, W, T); G.txt(G.buddyEmoji() + (G.hostEmoji ? G.hostEmoji() : ''), 14, T / 2, 30, '#000', 'left');
  if (mid) G.fitTxt(mid, W / 2, T / 2 + 1, W - 280, 26, '#ffe14d');
  if (right) G.txt(right, W - 70, T / 2, 20, '#fff', 'right', 700);
  G.txt('🔊', W - 36, T / 2, 30, '#fff');
};
G.hint = s => { G.rr(W / 2 - 260, T + 10, 520, 40, 14, '#00000066'); G.fitTxt(s, W / 2, T + 31, 500, 21, '#fff', 700); };
G.buddyEmoji = () => { const b = C.buddies.find(b => b[0] === (G.prog && G.prog.buddy)); return b ? b[2] : '🐊'; };

/* ---------- audio: one context, one mixer ---------- */
/* Voice, music and sound effects all go through one master gain and a limiter, so sounds that overlap never clip
   (clipping is what crackles on the iPad). The 'playback' latency hint gives iOS a bigger audio buffer, so a busy
   frame can't make the sound stutter. Only the Web Audio path is used: switching to <audio> elements or the
   device voice changes the iPad's audio session mid-game, which is another source of glitches. */
let ac = null, master = null, unlocked = false, badSince = 0;
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} // iOS 17+: sound plays like a video, even with the iPad on silent
function ctx() {
  if (ac) return ac;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  try { try { ac = new AC({ latencyHint: 'playback' }); } catch (e) { ac = new AC(); } } catch (e) { ac = null; return null; }
  const lim = ac.createDynamicsCompressor();
  lim.threshold.value = -6; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .2;
  master = ac.createGain(); master.gain.value = .85; master.connect(lim); lim.connect(ac.destination);
  ac.onstatechange = () => { if (ac.state === 'running') { badSince = 0; if (G.resumeMusic) G.resumeMusic(); } };
  return ac;
}
G.ac = ctx;
G.out = () => (ctx(), master);
G.audioInit = () => {
  if (!ctx()) return;
  const now = performance.now();
  if (G.audioDead || (ac.state !== 'running' && badSince && now - badSince > 1500)) rebuildAudio(); // stuck: start a fresh one
  if (ac.state !== 'running') { if (!badSince) badSince = now; ac.resume().catch(() => {}); } // 'suspended', or iOS 'interrupted' after a call, Siri or an app switch
  if (!unlocked) { unlocked = true; try { const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, 22050); s.connect(ac.destination); s.start(0); } catch (e) {} } // unlocks older iOS
  if (ac.state === 'running' && G.resumeMusic) G.resumeMusic();
};
// iOS only lets audio start inside a touch, click or key press: every one of them wakes the audio
['pointerdown', 'touchend', 'keydown'].forEach(ev => addEventListener(ev, () => G.audioInit(), { capture: true, passive: true }));
// leaving the app pauses the sound; coming back picks it up again
document.addEventListener('visibilitychange', () => {
  if (!ac) return;
  if (document.hidden) { G.stopVoice(); ac.suspend().catch(() => {}); } else ac.resume().catch(() => {});
});
const audioOn = () => ac && ac.state === 'running';

/* ---------- sound effects ---------- */
const SFX = { hop: ['square', 520, 780, .08, .05], ding: ['triangle', 880, 1320, .25, .12], chomp: ['sawtooth', 200, 50, .3, .14],
  splash: ['triangle', 500, 80, .4, .12], bonk: ['square', 300, 120, .25, .1], bump: ['square', 130, 70, .12, .1], star: ['sine', 1200, 1800, .12, .08],
  cast: ['sine', 300, 900, .35, .08], reel: ['square', 900, 700, .04, .03], honk: ['square', 440, 400, .18, .06], whoosh: ['sawtooth', 200, 800, .3, .05],
  drum: ['sine', 170, 55, .28, .4], snap: ['square', 2400, 900, .06, .07], kick: ['triangle', 260, 120, .1, .2], motor: ['sawtooth', 90, 80, .15, .025] };
let sfxLive = 0;
G.sfx = (type, delay = 0) => {
  const s = SFX[type];
  if (!s || (G.settings && G.settings.quiet) || !audioOn() || sfxLive > 6) return; // at most a handful of beeps at once
  const t = ac.currentTime + delay + .005, o = ac.createOscillator(), gn = ac.createGain();
  o.type = s[0]; o.frequency.setValueAtTime(s[1], t); o.frequency.exponentialRampToValueAtTime(s[2], t + s[3]);
  gn.gain.setValueAtTime(.0001, t); gn.gain.exponentialRampToValueAtTime(s[4], t + .008); gn.gain.exponentialRampToValueAtTime(.0001, t + s[3]); // tiny fade-in: no click
  o.connect(gn); gn.connect(master); sfxLive++;
  o.onended = () => { sfxLive--; o.disconnect(); gn.disconnect(); };
  o.start(t); o.stop(t + s[3] + .02);
};
G.jingle = () => {
  if (!audioOn() || G.settings.quiet) return;
  [0, .12, .24, .4].forEach((d, i) => {
    const t = ac.currentTime + d + .005, o = ac.createOscillator(), gn = ac.createGain();
    o.type = 'triangle'; o.frequency.value = [523, 659, 784, 1047][i];
    gn.gain.setValueAtTime(.0001, t); gn.gain.exponentialRampToValueAtTime(.12, t + .01); gn.gain.exponentialRampToValueAtTime(.0001, t + .3);
    o.connect(gn); gn.connect(master); o.onended = () => { o.disconnect(); gn.disconnect(); }; o.start(t); o.stop(t + .32);
  });
};

/* ---------- voices: ElevenLabs clips, played back-to-back with a short natural pause ---------- */
/* voice/index.json is { key: version }: the version is in the clip's URL, so a re-voiced line replaces the old one in the offline cache. */
/* fetch with a time limit: on weak wifi in the car a request can hang for a minute, which would leave the narrator silent */
const fetchT = (url, ms, opt = {}) => { const ctl = window.AbortController ? new AbortController() : null; const to = setTimeout(() => ctl && ctl.abort(), ms);
  return fetch(url, ctl ? { ...opt, signal: ctl.signal } : opt).finally(() => clearTimeout(to)); };
const have = new Set(), ver = {};
const indexFromCache = () => window.caches ? caches.match('voice/index.json', { ignoreSearch: true }).then(r => r ? r.json() : null).catch(() => null) : Promise.resolve(null);
G.voiceIndexOk = false;
const haveReady = fetchT('voice/index.json', 5000, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null)
  .then(a => a && typeof a === 'object' ? a : indexFromCache()) // offline, or a wifi login page instead of the list: use the saved copy
  .then(a => {
    if (Array.isArray(a)) a.forEach(k => have.add(k)); else if (a) for (const k in a) { have.add(k); ver[k] = a[k]; }
    G.voiceIndexOk = have.size > 0;
    if (window.LARRAKIA) { have.add('lk_intro'); for (const id in LARRAKIA) have.add('lk_' + id); } // local-only Larrakia clips (not published)
  }).catch(() => {});
G.voiceUrl = k => 'voice/' + encodeURIComponent(k) + '.mp3' + (ver[k] ? '?v=' + ver[k] : '');
G.voiceKeys = () => haveReady.then(() => Object.keys(ver)); // the published clips (not the local-only Larrakia ones)
const isIOS = /iP(hone|ad|od)/.test(navigator.platform) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
G.noClip = new Set(); // lines asked for that have no clip (checked in testing)
let vq = [], vbusy = false, curSrc = null, curGain = null, ttsVoice = null, vToken = 0, talkStart = 0;
/* tap while the narrator talks: skip ahead to the last line queued (usually the question), or stop */
G.skipTalk = () => { if (!vbusy || performance.now() - talkStart < 700) return; const lastK = vq.length ? vq[vq.length - 1] : null; G.stopVoice(); G.caption = null; if (lastK) G.say(lastK); };
/* decoding: one clip at a time (bursts of decoding are what make the iPad's audio stutter), and only the last 60 clips
   are kept in memory, so an hour on a plane can't fill it up */
const bufs = new Map(), MAXBUFS = 60;
const wait = ms => new Promise(r => setTimeout(r, ms));
/* one decode queue for voice and music. The line about to be spoken jumps the queue; a slow decode gives up waiting
   (the line shows as a caption) but the queue still waits for it to finish, so decodes never pile up on top of each other. */
const dq = [], hot = new Set(); let dqBusy = false; // hot: lines asked to play now, still downloading
function decode(ab, ms = 4000, hi = false, tag = null) {
  hi = hi || hot.has(tag); hot.delete(tag);
  return new Promise(res => { const it = { ab, ms, res, tag }; hi ? dq.unshift(it) : dq.push(it); pump(); });
}
function bump(tag) { const i = dq.findIndex(x => x.tag === tag); if (i > 0) dq.unshift(dq.splice(i, 1)[0]); }
async function pump() {
  if (dqBusy) return; const it = dq.shift(); if (!it) return; dqBusy = true;
  const real = new Promise(res => { try { const p = ac.decodeAudioData(it.ab, b => res(b), () => res(null)); if (p && p.catch) p.catch(() => res(null)); } catch (e) { res(null); } });
  Promise.race([real, wait(it.ms).then(() => null)]).then(it.res);
  await Promise.race([real, wait(20000)]);
  dqBusy = false; pump();
}
/* some clips end with a second or two of silence: play only the spoken part (plus a breath), so lines follow on naturally */
function trimClip(b) {
  try { const d = b.getChannelData(0), sr = b.sampleRate; let s = 0, e = d.length - 1;
    while (s < d.length && Math.abs(d[s]) < .01) s++; while (e > s && Math.abs(d[e]) < .01) e--;    const off = Math.max(0, s / sr - .05), end = Math.min(b.duration, e / sr + .2); if (end - off > .2) b._trim = [off, end - off]; } catch (x) {}
  return b;
}
function loadClip(k, hi = false) {
  if (!have.has(k) || !ctx()) return Promise.resolve(null);
  let p = bufs.get(k);
  if (hi) { hot.add(k); bump(k); }
  if (p) { bufs.delete(k); bufs.set(k, p); return p; } // most recently used moves to the back
  p = fetchT(G.voiceUrl(k), 8000).then(r => r.ok ? r.arrayBuffer() : null).then(ab => ab ? decode(ab, 4000, hi, k) : null).then(b => b && trimClip(b)).catch(() => null)
    .then(b => { if (!b && bufs.get(k) === p) bufs.delete(k); return b; }); // a failed clip is tried again next time, not remembered as missing
  bufs.set(k, p);
  while (bufs.size > MAXBUFS) bufs.delete(bufs.keys().next().value);
  return p;
}
G.preload = (...keys) => haveReady.then(() => keys.flat().filter(Boolean).slice(0, 12).forEach(k => loadClip(k)));
const gapAfter = k => (LINES[k] || '').endsWith('...') ? .08 : k.startsWith('idw_') || k.startsWith('l_') || k.startsWith('n_') ? .3 : .2;
G.speaking = () => vbusy;
/* captions: in quiet mode (plane, no headphones), and as a stand-in if a clip can't play */
G.caption = null;
function drawCaption(dt) {
  const c = G.caption; if (!c) return; c.t -= dt; if (c.t <= 0 || (!G.settings.quiet && !c.force)) { G.caption = null; return; }
  g.font = '800 30px ' + FONT; const words = c.text.split(' '), lines = [''];
  for (const w of words) { const t = (lines[lines.length - 1] + ' ' + w).trim(); if (g.measureText(t).width > W - 120 && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = t; }
  const show = lines.slice(0, 3), h = 26 + show.length * 38, y = H - h - 14;
  g.globalAlpha = Math.min(1, c.t * 3); G.rr(24, y, W - 48, h, 22, '#fff8ecee', '#1d2a24', 3);
  G.txt('💬', 52, y + h / 2, 28, '#000');
  show.forEach((l, i) => G.txt(l, W / 2 + 18, y + 32 + i * 38, 30, c.k && (c.k.startsWith('idw_') || c.k.startsWith('tlw_')) ? '#c0392b' : '#1d2a24'));
  g.globalAlpha = 1;
}
function pickVoice() {
  if (ttsVoice || !window.speechSynthesis) return ttsVoice;
  const vs = speechSynthesis.getVoices();
  ttsVoice = vs.find(v => /en-AU/i.test(v.lang)) || vs.find(v => /en-GB/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null;
  return ttsVoice;
}
if (window.speechSynthesis) speechSynthesis.onvoiceschanged = () => { ttsVoice = null; pickVoice(); };
G.say = (...keys) => { const ks = keys.flat().filter(Boolean).map(k => G.oopsKey ? G.oopsKey(k) : k); G.preload(ks); vq.push(...ks); if (!vbusy) nextVoice(); };
G.pendingSay = null; // e.g. a family host or 'your turn' line, said before the next mode's own intro
G.sayNow = (...keys) => { G.stopVoice(); if (G.pendingSay) { keys = [G.pendingSay, ...keys]; G.pendingSay = null; } G.say(...keys); };
G.stopVoice = () => {
  vq = []; vToken++;
  if (curSrc) { // a 30 ms fade instead of a hard cut, which clicks
    const s = curSrc, gn = curGain; s.onended = null; curSrc = curGain = null;
    try { const t = ac.currentTime; gn.gain.cancelScheduledValues(t); gn.gain.setValueAtTime(gn.gain.value, t); gn.gain.linearRampToValueAtTime(0, t + .03); s.stop(t + .04); } catch (e) { try { s.stop(); } catch (e2) {} }
    setTimeout(() => { try { s.disconnect(); gn.disconnect(); } catch (e) {} }, 150);
  }
  if (window.speechSynthesis && speechSynthesis.speaking) speechSynthesis.cancel();
  vbusy = false;
};
G.lineText = k => LINES[k] || (k.startsWith('w_') ? k.slice(2) : '');
const waitRunning = ms => new Promise(res => { const t0 = performance.now(), chk = () => (audioOn() || performance.now() - t0 > ms) ? res() : setTimeout(chk, 40); chk(); });
function showLine(text, k, tok, force) { // a caption instead of sound, then carry on
  G.caption = { text, t: Math.min(4.5, 1.1 + text.length * .055), k, force };
  setTimeout(() => { if (tok === vToken) nextVoice(); }, G.caption.t * 1000);
}
async function nextVoice() {
  const k = vq.shift(); if (k === undefined) { vbusy = false; return; }
  vbusy = true; const tok = vToken; talkStart = performance.now();
  const text = G.lineText(k);
  if (!text) { nextVoice(); return; }
  if (G.settings.quiet) return showLine(text, k, tok, false); // quiet mode: captions only
  await haveReady;
  if (!have.has(k)) { G.noClip.add(k); if (isIOS) showLine(text, k, tok, true); else tts(text, tok, k); return; } // no clip (rare): the PC's own voice reads it; on the iPad a caption (its speech engine grabs the audio session and makes Web Audio stutter)
  const buf = await loadClip(k, true);
  if (tok !== vToken) return;
  if (buf && ac && !audioOn()) { ac.resume().catch(() => {}); await waitRunning(900); if (tok !== vToken) return; }
  if (!buf || !audioOn()) return showLine(text, k, tok, true); // audio still locked or clip missing: show it, don't switch audio paths
  const src = ac.createBufferSource(), gn = ac.createGain(); src.buffer = buf; src.connect(gn); gn.connect(master); curSrc = src; curGain = gn;
  let fin = false;
  const done = () => { if (fin || tok !== vToken) return; fin = true; try { src.disconnect(); gn.disconnect(); } catch (e) {} curSrc = curGain = null; setTimeout(() => { if (tok === vToken) nextVoice(); }, gapAfter(k) * 1000); };
  src.onended = done;
  const [off, len] = buf._trim || [0, buf.duration];
  setTimeout(done, len * 1000 + 700); // in case 'ended' never comes (the iPad's audio was interrupted)
  src.start(ac.currentTime + .01, off, len);
}
function tts(text, tok, k = '') {
  if (!window.speechSynthesis) return showLine(text, k, tok, true);
  const u = new SpeechSynthesisUtterance(text); u.rate = .88; u.pitch = 1.05;
  const indo = k.startsWith('idw_'), tl = k.startsWith('tlw_');
  u.lang = tl ? 'fil-PH' : indo ? 'id-ID' : 'en-AU';
  const v = indo ? speechSynthesis.getVoices().find(v => /^id/i.test(v.lang)) : pickVoice(); if (v) u.voice = v;
  let done = false; const fin = () => { if (!done && tok === vToken) { done = true; nextVoice(); } };
  u.onend = fin; u.onerror = fin; setTimeout(fin, 1500 + text.length * 110);
  speechSynthesis.speak(u);
}

/* ---------- backing music: one looping track, quietly ducked under the voice ---------- */
/* Only the current and the last track stay decoded (about 20 MB each); the volume is only changed when it needs to
   change (scheduling it every frame piles up automation events, which makes Safari's audio stutter). */
const mus = { name: null, src: null, gain: null, bufs: new Map(), want: null, target: -1 };
/* The tracks start and end with a little MP3 silence, and some fade out at the end, so a plain loop drops out and
   jumps back in every minute. This trims the silence and the fade, then crossfades the end into the start (1.5 s,
   equal power). The loop point is picked where the beat lines up with the start, so the crossfade doesn't stumble. */
function makeLoop(b) {
  try {
    const sr = b.sampleRate, ch = b.numberOfChannels, d0 = b.getChannelData(0), n = b.length, win = Math.floor(sr / 4);
    let start = 0; while (start < sr && Math.abs(d0[start]) < 1e-3) start++;
    const rms = i => { let x = 0; for (let j = i; j < i + win; j++) x += d0[j] * d0[j]; return Math.sqrt(x / win); };
    const env = []; for (let i = start; i + win <= n; i += win) env.push(rms(i));
    const ref = [...env].sort((a, b) => a - b)[Math.floor(env.length / 2)];
    let k = env.length - 1, cut = 0; while (k > 0 && env[k] < ref * .6 && cut < 32) { k--; cut++; } // drop up to 8 s of fade-out
    const end = start + (k + 1) * win, X = Math.floor(sr * 1.5);
    let M = end - start - X;
    if (M < sr * 12) return b;
    // beat match: onset strength every 10 ms, then the loop length (within the last 6 s) whose crossfade region best matches the start
    const hop = Math.floor(sr / 100), on = new Float32Array(Math.floor((end - start) / hop)); let prev = 0;
    for (let f = 0; f < on.length; f++) { let x = 0; const i0 = start + f * hop; for (let j = i0; j < i0 + hop; j += 4) x += Math.abs(d0[j]); on[f] = Math.max(0, x - prev); prev = x; }
    const L = Math.floor(X / hop), maxF = Math.floor(M / hop), minF = Math.max(Math.floor(sr * 12 / hop), maxF - 600);
    let bestF = maxF, best = -Infinity;
    for (let f = maxF; f >= minF; f--) { let c = 0; for (let i = 0; i < L; i++) c += on[i] * on[f + i]; if (c > best) { best = c; bestF = f; } }
    M = bestF * hop;
    const out = ac.createBuffer(ch, M, sr);
    for (let c = 0; c < ch; c++) {
      const s = b.getChannelData(c), o = out.getChannelData(c);
      o.set(s.subarray(start, start + M));
      for (let i = 0; i < X; i++) { const t = i / X; o[i] = s[start + i] * Math.sin(t * Math.PI / 2) + s[start + M + i] * Math.cos(t * Math.PI / 2); }
    }
    return out;
  } catch (e) { return b; }
}
function musBuf(n) {
  let p = mus.bufs.get(n);
  if (p) { mus.bufs.delete(n); mus.bufs.set(n, p); return p; }
  p = fetchT('music/' + n + '.mp3', 20000).then(r => r.ok ? r.arrayBuffer() : null).then(ab => ab ? decode(ab, 15000) : null).then(b => b && makeLoop(b)).catch(() => null)
    .then(b => { if (!b && mus.bufs.get(n) === p) mus.bufs.delete(n); return b; }); // not found or too slow: try again next time
  mus.bufs.set(n, p);
  while (mus.bufs.size > 2) mus.bufs.delete(mus.bufs.keys().next().value);
  return p;
}
function fadeOut(src, gn) {
  if (!src) return;
  try { gn.gain.cancelScheduledValues(ac.currentTime); gn.gain.setValueAtTime(gn.gain.value, ac.currentTime); gn.gain.linearRampToValueAtTime(0, ac.currentTime + .6); } catch (e) {}
  setTimeout(() => { try { src.stop(); } catch (e) {} try { src.disconnect(); gn.disconnect(); } catch (e) {} }, 800);
}
G.playMusic = n => {
  mus.want = n;
  if (!G.settings.music || G.settings.quiet || !ctx() || !audioOn()) return;
  if (mus.name === n && mus.src) return;
  fadeOut(mus.src, mus.gain); mus.name = n; mus.src = null; mus.gain = null;
  musBuf(n).then(buf => {
    if (!buf || mus.name !== n || mus.src || !audioOn()) return;
    const s = ac.createBufferSource(), gn = ac.createGain(); s.buffer = buf; s.loop = true;
    gn.gain.value = .0001; s.connect(gn); gn.connect(master); s.start(ac.currentTime + .02); mus.src = s; mus.gain = gn; mus.target = -1;
  });
};
G.stopMusic = () => { fadeOut(mus.src, mus.gain); mus.src = null; mus.gain = null; mus.name = null; };
let lastTalk = 0, wdT = 0, wdCT = 0;
G.musicTick = () => {
  // watchdog: 'running' but the audio clock has stopped (the iPad sometimes does this after a call, Siri or headphones). Rebuilt on the next tap.
  if (ac && ac.state === 'running' && !document.hidden) {
    const now = performance.now();
    if (now - wdT > 1000) { if (wdT && now - wdT < 3000 && ac.currentTime === wdCT) G.audioDead = true; wdT = now; wdCT = ac.currentTime; }
  } else wdT = 0;
  if (G.settings.quiet && mus.src) G.stopMusic();
  if (!mus.gain || !audioOn()) return;
  const now = performance.now(); if (vbusy) lastTalk = now;
  const tg = now - lastTalk < 800 ? .05 : .16 * (G.settings.musicVol ?? 1); // stays down between lines, so it doesn't pump
  if (tg !== mus.target) {
    mus.target = tg; const p = mus.gain.gain, t = ac.currentTime;
    try { if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); } } catch (e) {}
    p.setTargetAtTime(tg, t, .3);
  }
};
G.resumeMusic = () => { if (mus.want && G.settings.music) G.playMusic(mus.want); };
/* last resort: throw the stuck audio away and start a fresh one (must happen inside a tap on the iPad). Decoded clips are kept. */
G.audioRebuilds = 0;
function rebuildAudio() {
  const old = ac; G.audioDead = false; badSince = 0; G.audioRebuilds++;
  try { G.stopVoice(); } catch (e) {}
  mus.src = null; mus.gain = null; mus.name = null; sfxLive = 0;
  ac = null; master = null; unlocked = false;
  try { old.onstatechange = null; old.close().catch(() => {}); } catch (e) {}
  ctx();
}
G.rebuildAudio = rebuildAudio;
G.musicBuffer = () => mus.src && mus.src.buffer; // for checks
G.audioDebug = () => ({ state: ac && ac.state, dead: !!G.audioDead, rebuilds: G.audioRebuilds, rate: ac && ac.sampleRate, clips: bufs.size, tracks: mus.bufs.size, music: mus.name, playing: !!mus.src, loopSec: mus.src && +mus.src.buffer.duration.toFixed(2), target: mus.target, sfxLive, talking: vbusy });

/* ---------- progress + settings ---------- */
G.player = 'Felix';
const blank = () => ({ unlocked: 0, stickers: {}, stars: {}, buddy: null, shells: 0, photos: {}, decor: [], skill: {}, lastDay: '', streak: 0, moons: 0, nightTrips: 0, code: 0 });
G.blank = blank;
G.loadProg = n => { try { return Object.assign(blank(), JSON.parse(localStorage.getItem('croc2-' + n)) || {}); } catch (e) { return blank(); } };
G.saveProg = () => { try { localStorage.setItem('croc2-' + G.player, JSON.stringify(G.prog)); } catch (e) {} };
G.settings = (() => { const d = { limit: 20, culture: true, season: 'auto', music: true, musicVol: 1, quiet: false }; try { return Object.assign(d, JSON.parse(localStorage.getItem('croc2-settings')) || {}); } catch (e) { return d; } })();
G.saveSettings = () => { try { localStorage.setItem('croc2-settings', JSON.stringify(G.settings)); } catch (e) {} };
// play-time tracking: resets after a 30-minute gap
G.clock = (() => { try { const c = JSON.parse(localStorage.getItem('croc2-clock')) || {}; if (!c.last || Date.now() - c.last > 30 * 60e3) return { sec: 0, last: Date.now() }; return c; } catch (e) { return { sec: 0, last: Date.now() }; } })();
G.tick = dt => { G.clock.sec += dt; G.clock.last = Date.now(); if (Math.random() < dt) { try { localStorage.setItem('croc2-clock', JSON.stringify(G.clock)); } catch (e) {} } };
G.timeUp = () => G.settings.limit > 0 && G.clock.sec >= G.settings.limit * 60;
G.isRemi = () => G.player === 'Remi' || (G.player === 'Guest' && (G.prog && G.prog.age || 6) <= 4); // the easy level: Remi, or a friend aged 4
G.nameKey = p => p + '_' + G.player.toLowerCase(); // great_remi, great_felix, great_guest ...
/* shells: the sanctuary currency */
G.earn = n => { if (!G.prog || n <= 0) return; G.prog.shells = (G.prog.shells || 0) + n; G.saveProg(); G.shellPop = { n, t: 1.6 }; };
/* smart practice: remember what each child gets right and wrong, and bring the tricky ones back more often */
G.skillMark = (key, ok) => {
  if (!key || !G.prog) return; const s = G.prog.skill[key] || [0, 0, 0];
  if (ok) s[0]++; else s[1]++; s[2] = Date.now(); G.prog.skill[key] = s; G.saveProg();
};
G.skillWeight = key => { const s = G.prog && G.prog.skill[key]; if (!s) return 1.3; return Math.max(.35, 1 + s[1] * 2 - Math.min(s[0], 5) * .6); };
G.wpick = (list, keyFn) => {
  if (!G.prog) return G.pick(list);
  const ws = list.map(x => G.skillWeight(keyFn(x))), tot = ws.reduce((a, b) => a + b, 0); let r = Math.random() * tot;
  for (let i = 0; i < list.length; i++) { r -= ws[i]; if (r <= 0) return list[i]; } return list[list.length - 1];
};
G.skillLabel = k => { const i = k.indexOf(':'), p = k.slice(0, i), v = k.slice(i + 1);
  return ({ L: 'letter ' + v, S: 'word "' + v + '"', R: 'rhymes with ' + v, C: 'claps in ' + v, P: 'plural of ' + v, D: 'describing "' + v + '"', I: 'Indonesian "' + v + '"',
    A: 'animal: ' + v, col: 'colour ' + v, N: 'number ' + v, G: v, V: 'doing word "' + v + '"', H: 'home: ' + v, F: 'flag: ' + v, K: 'snap the ' + v })[p] || k; };
/* Top End seasons: from today's date unless a grown-up picks one */
G.season = () => { const want = G.settings.season; if (want && want !== 'auto') return C.seasons.find(s => s.id === want) || C.seasons[0];
  const m = new Date().getMonth() + 1; return C.seasons.find(s => s.months.includes(m)) || C.seasons[0]; };
G.today = (off = 0) => { const d = new Date(Date.now() - off * 864e5); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
G.drawWeather = t => {
  const s = G.season().id;
  if (s === 'wet' || s === 'runoff') { g.strokeStyle = '#ffffff55'; g.lineWidth = 2; for (let i = 0; i < 60; i++) { const x = (i * 67 + t * 90) % W, y = (i * 131 + t * 520) % H; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 5, y + 16); g.stroke(); } }
  if ((s === 'build' || s === 'knock') && (t % 9) < .12) { g.fillStyle = '#ffffff66'; g.fillRect(0, 0, W, H); }
  if (s === 'knock') for (let i = 0; i < 8; i++) G.txt('🍃', (i * 97 + t * 160) % (W + 40) - 20, 160 + (i * 61) % 420 + Math.sin(t * 6 + i) * 10, 16, '#000');
  if (s === 'build') for (let i = 0; i < 3; i++) { const x = (i * 260 + t * 6) % (W + 160) - 80; g.fillStyle = '#5a6a7a88'; g.beginPath(); g.ellipse(x, 100 + i * 20, 70, 20, 0, 0, Math.PI * 2); g.fill(); }
};
G.drawShellPop = dt => { const p = G.shellPop; if (!p) return; p.t -= dt; if (p.t <= 0) { G.shellPop = null; return; }
  const y = T + 92 - (1.6 - p.t) * 20; g.globalAlpha = Math.min(1, p.t); G.rr(W / 2 - 80, y - 22, 160, 44, 16, '#fff8ec'); G.txt('+' + p.n + ' 🐚', W / 2, y, 26, '#ff7a1a'); g.globalAlpha = 1; };

/* ---------- input ---------- */
G.keys = {};
const KEYMAP = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', ' ': 'act', Enter: 'act' };
/* Space bar = a click where the mouse is pointing (easier for Remi than clicking the mouse button) */
let hover = null;
addEventListener('mousemove', e => { hover = { x: e.clientX, y: e.clientY }; }, { passive: true });
function spaceClick() {
  if (G.overlayOpen()) { // cards and menus: press the button under the mouse, else the card's ▶
    const el = hover && document.elementFromPoint(hover.x, hover.y)?.closest('button');
    if (el && !el.closest('#pad')) { G.audioInit(); el.click(); return true; }
    if (!$('card').classList.contains('hidden')) { G.audioInit(); $('cardBtn').click(); return true; }
    return false;
  }
  const m = G.mode; if (!m) return false;
  const keepAct = m.press && !m.noAct && !G.isRemi(); // Felix keeps space = jump / cast / run in the action games
  if (keepAct || !hover) return false;
  const el = document.elementFromPoint(hover.x, hover.y);
  if (el === cv) {
    G.audioInit(); const p = G.canvasXY({ clientX: hover.x, clientY: hover.y });
    if (p.y < T && p.x > W - 80) { m.repeat?.(); return true; } // 🔊 replay
    G.lastTap = p; G.skipTalk(); m.pdown?.(p); m.pup?.(p, p); m.tap?.(p); return true;
  }
  const b = el?.closest('button'); if (b && !b.closest('#pad')) { G.audioInit(); b.click(); return true; }
  return false;
}
addEventListener('keydown', e => {
  if (e.key === ' ' && !e.repeat && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '')) {
    e.preventDefault(); if (G.keys.act) return;
    if (spaceClick()) { G.keys.act = true; return; }
  }
  const k = KEYMAP[e.key] || KEYMAP[e.key.toLowerCase?.()]; if (!k || G.overlayOpen()) return; e.preventDefault(); if (!G.keys[k]) { G.keys[k] = true; G.mode?.press?.(k); } });
addEventListener('keyup', e => { const k = KEYMAP[e.key] || KEYMAP[e.key.toLowerCase?.()]; if (k) { G.keys[k] = false; G.mode?.release?.(k); } });
document.querySelectorAll('#pad button').forEach(b => {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => { e.preventDefault(); G.audioInit(); G.keys[k] = true; G.mode?.press?.(k); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => { if (G.keys[k]) { G.keys[k] = false; G.mode?.release?.(k); } }));
});
G.canvasXY = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
let ptr = null;
cv.addEventListener('pointerdown', e => { G.audioInit(); ptr = { ...G.canvasXY(e), t: performance.now() }; G.lastTap = ptr; G.skipTalk(); cv.setPointerCapture?.(e.pointerId); G.mode?.pdown?.(ptr); });
cv.addEventListener('pointermove', e => { if (ptr) G.mode?.pmove?.(G.canvasXY(e), ptr); });
cv.addEventListener('pointerup', e => {
  if (!ptr) return; const p = G.canvasXY(e), s0 = ptr; ptr = null;
  const dx = p.x - s0.x, dy = p.y - s0.y, tap = Math.hypot(dx, dy) < 25;
  if (tap && s0.y < T && s0.x > W - 80) { G.mode?.repeat?.(); return; } // 🔊 replay
  G.mode?.pup?.(p, s0);
  if (tap) G.mode?.tap?.(p); else G.mode?.swipe?.(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
});
G.setPad = (kind, actLabel) => { // 'arrows' | 'act' | 'both' | 'none'
  const pad = document.getElementById('pad');
  pad.dataset.kind = kind;
  pad.querySelector('.act').textContent = actLabel || '🎣';
  fit();
};

/* ---------- overlays (HTML) ---------- */
const $ = G.$ = id => document.getElementById(id);
let cardCb = null, card2Cb = null;
G.overlayOpen = () => !$('card').classList.contains('hidden') || !$('menu').classList.contains('hidden') || !$('guide').classList.contains('hidden') || !$('settings').classList.contains('hidden') || !$('games').classList.contains('hidden') || !$('buddyPick').classList.contains('hidden') || !$('agePick').classList.contains('hidden') || !$('share').classList.contains('hidden');
G.showCard = (title, big, text, btn, cb, btn2, cb2) => {
  // kid-first: long sentences are dropped (the narrator says them), buttons are big icons
  if (btn === 'Next ▶' || btn === 'Go!') btn = '▶';
  $('cardTitle').textContent = title; $('cardBig').textContent = big; $('cardText').textContent = text && text.length <= 34 ? text : '';
  $('cardBtn').textContent = btn; cardCb = cb;
  $('cardBtn2').classList.toggle('hidden', !btn2); $('cardBtn2').textContent = btn2 || ''; card2Cb = cb2;
  $('card').classList.remove('hidden');
};
$('cardBtn').addEventListener('click', () => { G.audioInit(); $('card').classList.add('hidden'); const cb = cardCb; cardCb = null; cb && cb(); });
$('cardBtn2').addEventListener('click', () => { G.audioInit(); $('card').classList.add('hidden'); const cb = card2Cb; card2Cb = null; cb && cb(); });
$('cardBig').addEventListener('click', () => G.cardReplay && G.cardReplay());

/* ---------- mode switching + main loop ---------- */
G.mode = null;
G.setMode = (m, ...args) => { document.body.classList.toggle('remi', G.isRemi()); G.mode = m; G.funStart?.(m); m.start && m.start(...args); G.playMusic(typeof m.music === 'function' ? m.music() : m.music || 'game'); };
function fit() {
  const pad = $('pad'), padH = pad.dataset.kind === 'none' ? 8 : pad.offsetHeight + 20;
  const s = Math.min((innerWidth - 16) / W, (innerHeight - padH - $('topbtns').offsetHeight - 24) / H);
  cv.style.width = (W * s) + 'px'; cv.style.height = (H * s) + 'px';
}
G.fit = fit;
addEventListener('resize', fit);
let last = 0;
function loop(ts) {
  const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts;
  if (G.mode) { if (!G.overlayOpen() || G.mode.animateUnderCards) G.mode.update && G.mode.update(dt, G.overlayOpen()); G.mode.draw && G.mode.draw(); if (!G.overlayOpen()) G.funTick?.(dt); G.funDraw?.(); G.drawShellPop(dt); drawCaption(dt); } G.musicTick();
  requestAnimationFrame(loop);
}
G.step = sec => { for (let i = 0; i < sec * 60; i++) G.mode.update && G.mode.update(1 / 60, false); G.mode.draw && G.mode.draw(); };

/* ---------- menu, buddy, settings, guide ---------- */
function refreshMenu() {
  const gp = G.loadProg('Guest'); $('lvGuest').textContent = gp.age ? 'Age ' + gp.age + ' · ' + Object.keys(gp.stickers).length + ' 🏷️' : 'Ages 4 to 9';
  for (const n of ['Felix', 'Remi']) { const p = G.loadProg(n); const st = C.stops[Math.min(p.unlocked, C.stops.length - 1)]; $('lv' + n).textContent = st.name + ' · ' + Object.keys(p.stickers).length + ' 🏷️'; } }
G.toMenu = () => { G.stopVoice(); $('card').classList.add('hidden'); $('guide').classList.add('hidden'); $('topbtns').classList.add('hidden'); refreshMenu(); $('menu').classList.remove('hidden'); G.setMode(G.modes.map, true); };
G.coop = null; // team play: { Felix: prog, Remi: prog }
G.usePlayer = who => { if (G.coop) { G.player = who; G.prog = G.coop[who]; } };
document.querySelectorAll('.pbtn').forEach(b => b.addEventListener('click', () => {
  G.audioInit();
  if (b.dataset.player === 'Team') {
    G.coop = { Felix: G.loadProg('Felix'), Remi: G.loadProg('Remi') };
    for (const n of ['Felix', 'Remi']) if (!G.coop[n].buddy) G.coop[n].buddy = n === 'Remi' ? 'shelly' : 'snappy';
    G.player = 'Felix'; G.prog = G.coop.Felix;
    $('menu').classList.add('hidden'); $('topbtns').classList.remove('hidden');
    G.sayNow('team'); return G.setMode(G.modes.map);
  }
  G.coop = null; G.player = b.dataset.player; G.prog = G.loadProg(G.player);
  $('menu').classList.add('hidden');
  if (G.player === 'Guest') return pickAge();
  enterGame();
}));
/* friends (ages 4-9): pick your age. 4 plays the easy (Remi) level, 5-6 the Felix level, 7-9 the Felix level with every place open */
function pickAge() {
  G.sayNow('age_pick');
  $('ages').innerHTML = '';
  for (let n = 4; n <= 9; n++) {
    const b = document.createElement('button'); b.className = 'age'; b.textContent = n; b.style.background = ['#ff7a1a', '#2f7fd8', '#3fa34d', '#8e44ad', '#e84393', '#00a3a3'][n - 4];
    b.onclick = () => {
      const P = G.prog; if (P.age !== n) { P.age = n; if (n >= 7) P.unlocked = Math.max(P.unlocked, C.stops.length - 1); G.saveProg(); }
      $('agePick').classList.add('hidden'); enterGame();
    };
    $('ages').appendChild(b);
  }
  $('agePick').classList.remove('hidden');
}
function enterGame() {
  $('topbtns').classList.remove('hidden');
  if (G.player === 'Remi' && !G.prog.buddy) { G.prog.buddy = 'shelly'; G.saveProg(); }
  if (!G.prog.buddy) return pickBuddy();
  G.sayNow('hi_' + G.player.toLowerCase());
  dailySurprise(() => G.setMode(G.modes.map));
}
/* once a day: the season, a surprise, and a streak bonus */
function dailySurprise(then) {
  const P = G.prog, today = G.today();
  if (P.lastDay === today) return then();
  P.streak = P.lastDay === G.today(1) ? (P.streak || 0) + 1 : 1; P.lastDay = today;
  const se = G.season(), seed = today.split('-').reduce((a, b) => a * 31 + +b, 7), i = seed % se.surprise.length, sp = se.surprise[i];
  const bonus = 2 + Math.min(P.streak, 5);
  G.saveProg(); G.setMode(G.modes.map, true);
  G.say('daily', 'ss_' + se.id, 'sp_' + se.id + '_' + i, P.streak > 1 ? 'streak' : 'shells');
  G.cardReplay = () => G.sayNow('ss_' + se.id, 'sp_' + se.id + '_' + i);
  G.showCard(se.emoji + ' ' + se.name, sp[0], sp[1] + '  🔥' + P.streak + '  +' + bonus + '🐚',
    '▶', () => { G.cardReplay = null; G.earn(bonus); then(); });
}
G.dailySurprise = dailySurprise;
function pickBuddy() {
  G.sayNow('hi_' + G.player.toLowerCase(), 'bd_pick');
  $('buddies').innerHTML = '';
  for (const [id, name, emo, what] of C.buddies) {
    const b = document.createElement('button'); b.className = 'buddy'; b.innerHTML = '<span>' + emo + '</span><b>' + name + '</b><i>' + what + '</i>';
    b.onclick = () => { G.prog.buddy = id; G.saveProg(); $('buddyPick').classList.add('hidden'); G.sayNow('bd_' + id); dailySurprise(() => G.setMode(G.modes.map)); };
    $('buddies').appendChild(b);
  }
  $('buddyPick').classList.remove('hidden');
}
$('menuBtn').onclick = () => G.toMenu();
$('mapBtn').onclick = () => { G.stopVoice(); $('card').classList.add('hidden'); G.setMode(G.modes.map); };
$('guideBtn').onclick = () => openGuide();
$('sanctBtn').onclick = () => { G.stopVoice(); $('card').classList.add('hidden'); G.setMode(G.modes.sanct); };
$('gamesBtn').onclick = () => openGames();
$('quietBtn').onclick = () => { G.audioInit(); G.settings.quiet = !G.settings.quiet; G.saveSettings(); quietUi(); if (G.settings.quiet) { G.stopVoice(); G.stopMusic(); } else G.resumeMusic(); };
function quietUi() { $('quietBtn').textContent = G.settings.quiet ? '🔇' : '🔊'; $('musicBtn').style.opacity = G.settings.music && !G.settings.quiet ? 1 : .45; }
setTimeout(quietUi, 0);
$('musicBtn').onclick = () => { G.audioInit(); G.settings.music = !G.settings.music; G.saveSettings(); $('musicBtn').style.opacity = G.settings.music ? 1 : .45; G.settings.music ? G.resumeMusic() : G.stopMusic(); };
$('gamesClose').onclick = () => $('games').classList.add('hidden');
/* games arcade: replay any bonus game from places you've reached */
G.gamesOpen = () => {
  const reached = C.stops.slice(0, Math.min(G.prog.unlocked, C.stops.length - 1) + 1);
  const list = [...new Set(['fishing', 'clap', 'code', 'eggs', 'check', ...reached.map(s => s.bonus)])];
  if ((G.prog.moons || 0) >= G.MOONS) list.push('night');
  if (G.isRemi()) return list.filter(k => REMI_GAMES.includes(k) || k === 'night');
  return list;
};
function openGames() {
  G.stopVoice(); G.say('games');
  const box = $('gamesList'); box.innerHTML = '';
  const all = Object.keys(C.games), open = G.gamesOpen();
  for (const k of all) {
    if (G.isRemi() && !REMI_GAMES.includes(k) && k !== 'night') continue;
    const [e, name] = C.games[k], ok = open.includes(k), b = document.createElement('button');
    b.className = 'sticker game' + (ok ? '' : ' locked'); b.innerHTML = '<span>' + (ok ? e : '🔒') + '</span><b>' + name + '</b>';
    b.onclick = () => { if (!ok) return G.sayNow(k === 'night' ? 'nf_need' : 'map'); $('games').classList.add('hidden'); k === 'night' ? G.tryNight() : G.playGame(k); };
    box.appendChild(b);
  }
  $('games').classList.remove('hidden');
}
G.playGame = k => {
  const idx = Math.min(G.prog.unlocked, C.stops.length - 1);
  G.run = { idx, stop: C.stops[idx], steps: [{ kind: 'bonus', type: k }], i: -1, oops: 0, arcade: true };
  G.nextStep();
};
$('guideClose').onclick = () => $('guide').classList.add('hidden');
function openGuide() {
  const box = $('guideList'); box.innerHTML = '';
  if ((C.books || []).length) { // local books on the shelf at home: tap to hear who wrote it
    const h = document.createElement('h3'); h.textContent = '📚 Our books'; box.appendChild(h);
    const row = document.createElement('div'); row.className = 'stickers';
    for (const bk of C.books) {
      const b = document.createElement('button'); b.className = 'sticker';
      b.innerHTML = '<span>' + bk.emoji + '</span><b>📖 ' + bk.title + '</b><i>' + bk.by + '</i>';
      b.onclick = () => { $('guideFact').textContent = bk.title + ': ' + bk.sub + '. By ' + bk.by + ' (' + bk.pub + ').'; G.sayNow('bk_' + bk.id); };
      row.appendChild(b);
    }
    box.appendChild(row);
  }
  for (const s of C.stops) {
    const h = document.createElement('h3'); h.textContent = s.flag + ' ' + s.name; box.appendChild(h);
    const row = document.createElement('div'); row.className = 'stickers';
    for (const a of s.animals) {
      const got = G.prog.stickers[a.id], b = document.createElement('button');
      b.className = 'sticker' + (got ? '' : ' locked');
      const iw = C.indo.animals[a.id], lk = G.lk(a.id);
      const ph = G.prog.photos && G.prog.photos[a.id];
      b.innerHTML = (ph ? '<em>' + (ph > 1 ? '🌟📷' : '📷') + '</em>' : '') + '<span>' + (got ? a.emoji : '❔') + '</span><b>' + (got ? a.name : '???') + '</b>' + (got && lk ? '<i>🪃 ' + lk.w + '</i>' : '') + (got && iw ? '<i>🇮🇩 ' + iw + '</i>' : '');
      b.onclick = () => { if (!got) return; $('guideFact').textContent = a.name + ': ' + a.fact + (iw ? '  🇮🇩 ' + iw : ''); G.sayNow('fact_' + a.id, lk ? ['lk_intro', 'lk_' + a.id] : [], iw ? ['idc_' + a.id, 'idw_' + G.slug(iw)] : []); };
      row.appendChild(b);
    }
    box.appendChild(row);
  }
  const nPh = Object.keys(G.prog.photos || {}).length;
  $('guideFact').textContent = 'Tap a sticker to hear about it.' + (nPh ? '  📷 ' + nPh + ' safari photos.' : '');
  $('guide').classList.remove('hidden');
}
// grown-up settings behind a sum
let lockAns = 0;
$('setBtn').onclick = () => {
  const a = G.ri(12, 29), b = G.ri(13, 28); lockAns = a + b;
  $('lockQ').textContent = 'Grown-ups: what is ' + a + ' + ' + b + '?'; $('lockA').value = '';
  $('lockBox').classList.remove('hidden'); $('setBox').classList.add('hidden'); $('settings').classList.remove('hidden');
};
$('lockGo').onclick = () => {
  if (parseInt($('lockA').value, 10) !== lockAns) { $('lockQ').textContent = 'Not quite — ask a grown-up!'; return; }
  $('lockBox').classList.add('hidden'); $('setBox').classList.remove('hidden');
  $('setLimit').value = String(G.settings.limit); $('setCulture').checked = !!G.settings.culture;
  $('setSeason').value = G.settings.season || 'auto';
  $('setMusic').checked = !!G.settings.music;
  $('setFriend').checked = document.documentElement.classList.contains('friend');
  $('playedFor').textContent = Math.round(G.clock.sec / 60) + ' min played this session';
  progressReport(); showOffline();
};
/* grown-up progress page: what each child has done, and what the smart practice is bringing back */
function progressReport() {
  const box = $('report'); box.innerHTML = '';
  for (const n of ['Felix', 'Remi', 'Guest']) {
    if (n === 'Guest' && !G.loadProg('Guest').age && G.player !== 'Guest') continue; // friends only show once one has played
    const p = G.coop && G.coop[n] ? G.coop[n] : !G.coop && n === G.player && G.prog ? G.prog : G.loadProg(n);
    const sk = Object.entries(p.skill || {}), tricky = sk.filter(([, s]) => s[1] > 0).sort((a, b) => (b[1][1] * 2 - b[1][0]) - (a[1][1] * 2 - a[1][0])).slice(0, 6);
    const solid = sk.filter(([, s]) => s[0] >= 3 && s[1] <= s[0] / 4).length, tries = sk.reduce((a, [, s]) => a + s[0] + s[1], 0), right = sk.reduce((a, [, s]) => a + s[0], 0);
    const d = document.createElement('div'); d.className = 'rep';
    d.innerHTML = '<b>' + (n === 'Guest' ? '🙂 Friend' + (p.age ? ' (' + p.age + ')' : '') : n) + '</b> · ' + Math.min(p.unlocked + 1, C.stops.length) + '/' + C.stops.length + ' places · ' + Object.keys(p.stickers).length + ' stickers · ' +
      Object.keys(p.photos || {}).length + ' photos · ' + (p.shells || 0) + ' 🐚 · 🔥 ' + (p.streak || 0) + ' day streak<br>' +
      (tries ? tries + ' answers, ' + Math.round(right * 100 / tries) + '% first try · ' + solid + ' skills solid' : 'No answers yet') +
      (tricky.length ? '<br><span class="small">Practising more: ' + tricky.map(([k, s]) => G.skillLabel(k) + ' (' + s[0] + '✓ ' + s[1] + '✗)').join(', ') + '</span>' : '');
    box.appendChild(d);
  }
}
$('setMusic').onchange = () => { G.settings.music = $('setMusic').checked; G.saveSettings(); G.settings.music ? G.resumeMusic() : G.stopMusic(); };
/* share with friends: a QR code for the friend link (the menu then only shows the Friend button) */
G.FRIEND_URL = 'https://dandankm.github.io/croc-crossing/?friend=1';
G.openShare = () => {
  if (!$('qrBox').innerHTML && window.QR) $('qrBox').innerHTML = QR.svg(G.FRIEND_URL);
  $('shareLink').textContent = G.FRIEND_URL.replace('https://', '');
  $('settings').classList.add('hidden'); $('share').classList.remove('hidden');
};
$('setShare').onclick = () => G.openShare();
$('shareClose').onclick = () => $('share').classList.add('hidden');
$('shareCopy').onclick = () => { try { navigator.clipboard.writeText(G.FRIEND_URL).then(() => { $('shareCopy').textContent = 'Copied ✓'; }); } catch (e) {} };
$('setFriend').onchange = () => { const on = $('setFriend').checked; try { localStorage.setItem('croc2-friend', on ? '1' : '0'); } catch (e) {} document.documentElement.classList.toggle('friend', on); };
$('ageBack').onclick = () => { $('agePick').classList.add('hidden'); G.toMenu(); };
/* plane mode: check and fill the offline cache (every voice clip + music) so it all works with no internet */
const MUSIC = ['map', 'game', 'slide', 'island', 'gamelan', 'night'];
/* offline: which sound files are saved in the app's cache (by versioned URL, so re-voiced lines count as missing) */
const relUrl = u => { const x = new URL(u); return x.pathname.split('/').slice(-2).join('/') + x.search; };
G.offlineStatus = async () => {
  if (!window.caches) return null;
  const keys = await G.voiceKeys(), c = await caches.open('croc-media-v1');
  const need = [...keys.map(G.voiceUrl), ...MUSIC.map(m => 'music/' + m + '.mp3')], want = new Set(need);
  const cached = await c.keys(), have = new Set();
  const tidy = keys.length > 100; // never tidy up from an empty or broken list (offline, or a wifi login page)
  for (const r of cached) { const u = relUrl(r.url); if (want.has(u)) have.add(u); else if (tidy && /^voice\//.test(u) && !/^voice\/lk_(?!intro)/.test(u)) c.delete(r); } // drop old versions of re-voiced lines
  for (const u of need) if (!have.has(u) && u.startsWith('music/') && await caches.match(u)) have.add(u); // map + game music are pre-cached in the shell cache by sw.js
  return { got: have.size, all: need.length, missing: need.filter(u => !have.has(u)) };
};
/* fetch what's missing, three at a time, pausing while the narrator talks so the game never stutters.
   G.offline = { got, all, busy } is shown on the menu, so grown-ups know when it's safe to go offline. */
G.offline = null; let dlRun = null, dlFast = false;
G.downloadAll = onProg => {
  if (onProg) dlFast = true; // the grown-ups' button: stop waiting for quiet moments
  if (dlRun) return dlRun.then(() => onProg && G.offline && onProg(G.offline.got, G.offline.all));
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {} // ask the iPad to keep the saved sounds
  dlRun = (async () => {
    for (let round = 0; round < 2; round++) { // a second pass picks up anything that failed
      const st = await G.offlineStatus(); if (!st) return;
      const todo = st.missing, all = st.all; let done = st.got;
      G.offline = { got: done, all, busy: todo.length > 0 }; offlineUi();
      if (!todo.length) break;
      const pause = () => new Promise(res => { const chk = () => (dlFast || (!G.speaking() && !document.hidden)) ? res() : setTimeout(chk, 400); chk(); });
      for (let i = 0; i < todo.length; i += 3) {
        await pause();
        const ok = await Promise.all(todo.slice(i, i + 3).map(u => fetchT(u, 20000).then(r => r.ok, () => false)));
        done = Math.min(all, done + ok.filter(Boolean).length); G.offline = { got: done, all, busy: true };
        onProg && onProg(done, all); if (i % 30 === 0) offlineUi();
      }
    }
    const st = await G.offlineStatus(); if (st) G.offline = { got: st.got, all: st.all, busy: false }; offlineUi();
  })().finally(() => { dlRun = null; dlFast = false; });
  return dlRun;
};
function offlineUi() {
  const el = $('offlineMenu'), o = G.offline; if (!el || !o) return;
  el.textContent = o.got >= o.all ? '✈️ Ready to play offline ✓' : '✈️ Saving sounds for offline… ' + Math.floor(o.got * 100 / o.all) + '%' + (o.busy ? '' : ' (needs wifi)');
}
G.offlineUi = offlineUi;
async function showOffline() {
  const st = await G.offlineStatus(); if (!st) { $('offlineState').textContent = 'needs the home-screen app'; return; }
  $('offlineState').textContent = st.got >= st.all ? '✅ all ' + st.all + ' sounds saved' : st.got + ' / ' + st.all + ' saved';
}
$('setOffline').onclick = () => { $('offlineState').textContent = 'downloading…'; G.downloadAll((n, all) => { $('offlineState').textContent = n + ' / ' + all; }).then(showOffline); };
$('setSeason').onchange = () => { G.settings.season = $('setSeason').value; G.saveSettings(); };
$('setLimit').onchange = () => { G.settings.limit = parseInt($('setLimit').value, 10); G.saveSettings(); };
$('setCulture').onchange = () => { G.settings.culture = $('setCulture').checked; G.saveSettings(); };
$('setReset').onclick = () => { G.clock.sec = 0; $('playedFor').textContent = 'Timer reset'; };
$('setUnlock').onclick = () => { if (G.coop) { for (const n in G.coop) { G.coop[n].unlocked = C.stops.length - 1; G.player = n; G.prog = G.coop[n]; G.saveProg(); } G.usePlayer('Felix'); $('playedFor').textContent = 'All places unlocked for both'; return; } if (G.prog) { G.prog.unlocked = C.stops.length - 1; G.saveProg(); $('playedFor').textContent = 'All places unlocked for ' + G.player; } };
$('setWipe').onclick = () => { if (G.prog && confirm('Clear all of ' + G.player + "'s progress and stickers?")) { G.prog = blank(); G.saveProg(); $('playedFor').textContent = G.player + ' reset'; } };
$('setClose').onclick = () => { $('settings').classList.add('hidden'); if (G.mode === G.modes.map) G.modes.map.start(); };

/* ---------- journey: a stop is a list of steps (about 70% play, 30% learning) ---------- */
G.run = null;
const REMI_GAMES = ['fishing', 'safari', 'clap', 'hacky', 'boat', 'eggs', 'code', 'check', 'design'];
const EXTRA = ['code', 'eggs', 'safari', 'boat', 'check', 'design', 'hacky', 'clap', 'surfing', 'code', 'fishing'];
G.startStop = idx => {
  const stop = C.stops[idx], steps = [{ kind: 'meet' }];
  if (idx % 3 !== 2) steps.push({ kind: 'wotd' });
  if (G.coop) { // team play: Remi and Felix take turns, then a team bonus game
    G.usePlayer('Remi'); const rq = G.Q.remiSet(stop, idx); G.usePlayer('Felix'); const fq = G.Q.felixSet(stop, idx);
    for (let i = 0; i < Math.max(rq.length, fq.length); i++) { if (rq[i]) steps.push({ kind: 'hop', q: rq[i], who: 'Remi' }); if (fq[i]) steps.push({ kind: 'hop', q: fq[i], who: 'Felix' }); }
    steps.push({ kind: 'bonus', type: ['safari', 'clap', 'eggs', 'code'][idx % 4], who: 'Remi' });
    G.run = { idx, stop, steps, i: -1, oops: 0 };
    return G.nextStep();
  }
  const remi = G.isRemi(), qs = remi ? G.Q.remiSet(stop, idx) : G.Q.felixSet(stop, idx);
  steps.push({ kind: 'hop', q: qs[0] }, { kind: 'bonus', type: remi ? REMI_GAMES[idx % REMI_GAMES.length] : stop.bonus });
  qs.slice(1).forEach(q => steps.push({ kind: 'hop', q }));
  steps.push({ kind: 'bonus', type: remi ? REMI_GAMES[(idx + 4) % REMI_GAMES.length] : EXTRA[idx % EXTRA.length] });
  if (!remi) G.Q.quizSet(stop, idx).forEach(q => steps.push({ kind: 'hop', q, quiz: true }));
  G.run = { idx, stop, steps, i: -1, oops: 0 };
  G.nextStep();
};
G.bonusModes = () => ({ fishing: G.modes.fish, night: G.modes.fish, surfing: G.modes.surf, car: G.modes.car, safari: G.modes.safari, boat: G.modes.boat, hacky: G.modes.hacky,
  judo: G.modes.judo, skate: G.modes.skate, bmx: G.modes.skate, clap: G.modes.clap, code: G.modes.code, check: G.modes.check, design: G.modes.design, eggs: G.modes.eggs });
/* family hosts: their faces sit in the top bar and the narrator introduces them before the game's own intro */
G.host = null;
G.hostEmoji = () => G.host ? (C.hosts[G.host] || []).map(h => C.family[h][1]).join('') : '';
G.nextStep = () => {
  const R = G.run; R.i++; G.host = null;
  if (R.i > 0 && R.i < R.steps.length && G.timeUp()) return breakTime();
  if (R.i >= R.steps.length) return stopDone();
  const st = R.steps[R.i];
  if (G.coop && st.who && st.who !== G.player) { G.usePlayer(st.who); G.pendingSay = 'turn_' + st.who.toLowerCase(); }
  if (st.kind === 'meet') return meet(0);
  if (st.kind === 'wotd') return wordOfDay(R);
  if (st.kind === 'hop') return G.setMode(G.modes.hop, st.q, R);
  if (st.kind === 'bonus') {
    const m = G.bonusModes()[st.type]; if (!m) return G.nextStep();
    if (C.hosts[st.type]) { G.host = st.type; G.pendingSay = 'host_' + st.type; }
    return G.setMode(m, R, st.type);
  }
};
function wordOfDay(R) {
  const lola = R.idx % 2 === 1, list = lola ? C.tagalog.greet : C.indo.greet, gr = list[Math.floor(R.idx / 2) % list.length], s = G.slug(gr[0]);
  const w = lola ? 'tlw_' + s : 'idw_' + s, m = lola ? 'tm_' + s : 'wm_' + s;
  G.sayNow(lola ? 'lola_word' : 'wotd', w, m, lola ? 'tl_say' : 'id_say'); G.cardReplay = () => G.sayNow(w, m);
  G.showCard(lola ? '👵 Lola Lou 🇵🇭' : '🇮🇩', gr[2] + '\n' + gr[0], gr[1], '▶', () => { G.cardReplay = null; G.nextStep(); });
}
G.stepDone = (oops = 0) => {
  const R = G.run; if (R) R.oops += oops; G.host = null;
  const st = R && R.steps[R.i];
  if (st && st.kind === 'bonus') { G.earn(3); if (st.type !== 'night') addMoon(.5); }
  if (st && st.type === 'night') { G.prog.moons = 0; G.prog.nightTrips = (G.prog.nightTrips || 0) + 1; G.saveProg(); }
  if (R && R.arcade) { G.run = null; G.setMode(G.modes.map); return st && st.type === 'night' ? null : openGames(); }
  G.nextStep();
};
/* moons: fill the meter (5) by playing to unlock night fishing on the banana boat */
G.MOONS = 5;
function addMoon(n) { if (!G.prog) return; const was = G.prog.moons || 0; G.prog.moons = Math.min(G.MOONS, was + n); G.saveProg(); if (Math.floor(G.prog.moons) > Math.floor(was)) G.pendingSay = G.prog.moons >= G.MOONS ? 'nf_open' : 'moon'; }
G.addMoon = addMoon;
G.tryNight = () => { if ((G.prog.moons || 0) >= G.MOONS) { G.host = 'night'; G.pendingSay = 'host_night'; G.playGame('night'); } else G.sayNow('nf_need'); };
G.lk = id => G.settings.culture && window.LARRAKIA && window.LARRAKIA[id];
function meet(i) {
  const R = G.run, a = R.stop.animals[i], n = Math.min(R.stop.meet || 3, R.stop.animals.length), bk = (C.books || []).find(b => b.animal === a.id);
  G.setMode(G.modes.hop, null, R); // scenery behind the cards
  const iw = C.indo.animals[a.id], lk = G.lk(a.id);
  const keys = ['nm_' + a.id, 'fact_' + a.id, ...(lk ? ['lk_intro', 'lk_' + a.id] : []), ...(iw ? ['idc_' + a.id, 'idw_' + G.slug(iw)] : []), ...(bk ? ['bko_' + bk.id] : [])];
  if (i === 0) G.sayNow('st_' + R.stop.id, keys); else G.sayNow(keys);
  G.cardReplay = () => G.sayNow(keys);
  G.preload(R.stop.animals.slice(0, n).flatMap(x => ['nm_' + x.id, 'fact_' + x.id]));
  const last = i >= n - 1;
  G.showCard((i === 0 ? R.stop.flag + ' ' : '') + a.name, a.emoji, (lk ? '🪃 ' + lk.w + '   ' : '') + (iw ? '🇮🇩 ' + iw : '') + (bk ? '  📚' : ''), last ? '▶ Play!' : '▶',
    () => { G.cardReplay = null; G.stopVoice(); last ? G.nextStep() : meet(i + 1); });
}
function breakTime() {
  G.run.i--; // resume this step later
  G.sayNow('break', (C.books || []).length ? 'story_time' : []);
  G.showCard('🌴', '🧃🤸📚', '', '🗺️', () => G.setMode(G.modes.map));
}
function stopDone() {
  const R = G.run, oops = R.oops, stars = oops <= 2 ? 3 : oops <= 6 ? 2 : 1;
  let newPlace = false;
  for (const who of G.coop ? ['Remi', 'Felix'] : [G.player]) {
    G.usePlayer(who);
    R.stop.animals.forEach(a => G.prog.stickers[a.id] = true);
    G.prog.stars[R.stop.id] = Math.max(G.prog.stars[R.stop.id] || 0, stars);
    if (R.idx === G.prog.unlocked && R.idx < C.stops.length - 1) { G.prog.unlocked++; newPlace = true; }
    G.saveProg(); G.earn(stars * 2); addMoon(1);
  }
  G.jingle();
  G.sayNow('stop_done', 'sticker', newPlace ? 'map_next' : null, G.pendingSay); G.pendingSay = null;
  G.showCard('🎉', '⭐'.repeat(stars) + '\n' + R.stop.animals.map(a => a.emoji).join(' '), newPlace ? '➡️ ' + C.stops[R.idx + 1].flag + ' ' + C.stops[R.idx + 1].name : '', '🗺️', () => { G.run = null; G.setMode(G.modes.map); });
}

G.modes = {};
G.boot = () => {
  G.prog = G.loadProg('Felix');
  refreshMenu(); fit();
  G.setMode(G.modes.map, true);
  requestAnimationFrame(loop);
};
})();
