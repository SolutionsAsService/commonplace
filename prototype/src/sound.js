// Sound, all synthesised in the browser (no audio files): gunshots by weapon, hits, reloads, sirens, a fire bell, coins,
// an engine that follows your speed. Safe to import anywhere: without a browser audio context every call does nothing.
let ctx = null, master = null, vol = 0.45, muted = false, engine = null, noiseBuf = null;
const store = { get(k, d) { try { const v = typeof localStorage !== 'undefined' ? localStorage.getItem(k) : null; return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } } };
muted = store.get('cp_mute', '0') === '1'; vol = +store.get('cp_vol', '0.45') || 0.45;

export const soundState = () => ({ muted, vol, ready: !!ctx });
export function soundInit() {
  if (ctx || typeof window === 'undefined') return;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try { ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : vol; master.connect(ctx.destination); const n = ctx.sampleRate * 1, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; noiseBuf = b; } catch (e) { ctx = null; }
}
if (typeof window !== 'undefined') for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => { soundInit(); if (ctx && ctx.state === 'suspended') ctx.resume(); }, { once: false, passive: true });
export function setMuted(m) { muted = !!m; store.set('cp_mute', muted ? '1' : '0'); if (master) master.gain.value = muted ? 0 : vol; if (muted) engineStop(); }
export function setVolume(v) { vol = Math.max(0, Math.min(1, v)); store.set('cp_vol', String(vol)); if (master && !muted) master.gain.value = vol; }

const ok = () => ctx && master && !muted && ctx.state !== 'closed';
function noise(dur, gain, lp, hp = 0, when = 0) {
  const t = ctx.currentTime + when, s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(); s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.setValueAtTime(lp, t); f.frequency.exponentialRampToValueAtTime(Math.max(80, lp * 0.18), t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f); let last = f; if (hp) { const h = ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = hp; f.connect(h); last = h; } last.connect(g); g.connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
function synthTone(type, f0, f1, dur, gain, when = 0) {
  const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.02, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
const last = {}; const throttle = (k, ms) => { const n = typeof performance !== 'undefined' ? performance.now() : Date.now(); if (last[k] && n - last[k] < ms) return false; last[k] = n; return true; };

export function sfx(name, arg) {
  if (!ok()) return; if (ctx.state === 'suspended') return;
  switch (name) {
    case 'shot': { if (!throttle('shot' + arg, 40)) return; if (arg === 'shotgun') { noise(0.32, 0.9, 5200, 120); synthTone('sine', 110, 40, 0.25, 0.7); } else if (arg === 'smg') { noise(0.11, 0.55, 6500, 300); synthTone('square', 180, 70, 0.07, 0.18); } else { noise(0.2, 0.7, 6000, 200); synthTone('sine', 140, 50, 0.16, 0.5); } break; }
    case 'enemyshot': { if (!throttle('es', 60)) return; noise(0.15, 0.35, 4200, 250); break; }
    case 'hit': { if (!throttle('hit', 50)) return; noise(0.08, 0.5, 1800, 0); synthTone('sine', 120, 60, 0.09, 0.35); break; }
    case 'reload': synthTone('square', 900, 700, 0.03, 0.12); synthTone('square', 600, 900, 0.03, 0.12, 0.18); synthTone('square', 1100, 800, 0.025, 0.14, 0.34); break;
    case 'empty': synthTone('square', 500, 450, 0.03, 0.1); break;
    case 'siren': for (let i = 0; i < 4; i++) { synthTone('sawtooth', 640, 930, 0.32, 0.12, i * 0.64); synthTone('sawtooth', 930, 640, 0.32, 0.12, i * 0.64 + 0.32); } break;
    case 'bell': for (let i = 0; i < 5; i++) { synthTone('triangle', 1250, 1180, 0.16, 0.2, i * 0.22); synthTone('sine', 2500, 2300, 0.1, 0.06, i * 0.22); } break;
    case 'coin': synthTone('sine', 1320, 1320, 0.07, 0.16); synthTone('sine', 1760, 1760, 0.16, 0.14, 0.07); break;
    case 'blip': synthTone('triangle', 660, 880, 0.07, 0.1); break;
    case 'bad': synthTone('sawtooth', 220, 110, 0.28, 0.16); break;
    case 'crash': noise(0.45, 0.8, 2400, 0); synthTone('sawtooth', 90, 35, 0.35, 0.4); break;
    case 'gunshot-far': { noise(0.35, 0.28, 1500, 0); break; }
    case 'cheer': synthTone('triangle', 520, 780, 0.2, 0.12); synthTone('triangle', 780, 1040, 0.25, 0.12, 0.12); break;
    default: break;
  }
}
// a few world events by their log kind: the sound a player would expect
export function sfxForEvent(kind) { const m = { fire: 'bell', chase: 'siren', arrest: 'siren', turf: 'gunshot-far', murder: 'bad', fight: 'gunshot-far', biz: 'coin', rent: 'coin', court: 'blip', crime: 'blip', assault: 'bad', story: 'cheer', cleared: 'cheer', festival: 'cheer' }; if (m[kind]) sfx(m[kind]); }

// the engine hum: a sawtooth through a low-pass whose pitch follows speed
export function engineStart() { if (!ok() || engine) return; const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = 55; o2.frequency.value = 27; f.type = 'lowpass'; f.frequency.value = 380; g.gain.value = 0.0001; o.connect(f); o2.connect(f); f.connect(g); g.connect(master); o.start(); o2.start(); g.gain.exponentialRampToValueAtTime(0.07, ctx.currentTime + 0.3); engine = { o, o2, g, f }; }
export function engineSpeed(v) { if (!engine || !ctx) return; const t = ctx.currentTime; engine.o.frequency.setTargetAtTime(48 + v * 90, t, 0.15); engine.o2.frequency.setTargetAtTime(24 + v * 45, t, 0.15); engine.f.frequency.setTargetAtTime(300 + v * 700, t, 0.15); }
export function engineStop() { if (!engine) return; const e = engine; engine = null; try { e.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.1); e.o.stop(ctx.currentTime + 0.4); e.o2.stop(ctx.currentTime + 0.4); } catch (x) { /* already stopped */ } }
