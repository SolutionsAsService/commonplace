// The arena on screen: a modal with a canvas, a keyboard-and-pointer (or touch) control scheme, and flat top-down drawing.
// When the fight ends it sends the result back as one command, so a saved game replays the same outcome.
import { makeArena, stepArena, AW, AH, WEAPONS } from './arena.js';
import { arenaSpec } from './guns.js';
import { sfx } from './sound.js';

const INK = '#2a1a21';
export class ArenaView {
  constructor(game) {
    this.g = game; this.A = null; this.open_ = false; this.keys = new Set(); this.aim = null; this.firing = false; this.last = 0; this.endAt = 0;
    const el = this.el = document.createElement('div'); el.id = 'arena'; el.className = 'hidden'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Gunfight');
    el.style.cssText = 'position:fixed;inset:0;z-index:120;background:rgba(20,12,24,.86);display:flex;align-items:center;justify-content:center;padding:8px;box-sizing:border-box';
    el.innerHTML = `<div class="plate" style="max-width:min(98vw,880px);width:100%;padding:10px 12px;background:var(--paper,#fcf3df);border:3px solid ${INK};border-radius:10px;box-sizing:border-box">
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap"><b id="ar-title" style="font-size:18px"></b><span id="ar-hud" style="font-size:13px;font-weight:700"></span></div>
      <div id="ar-text" style="font-size:13px;margin:2px 0 6px"></div>
      <canvas id="ar-cv" width="${AW}" height="${AH}" style="width:100%;height:auto;max-height:62vh;aspect-ratio:${AW}/${AH};background:#6b6f7a;border:3px solid ${INK};border-radius:6px;touch-action:none;display:block;image-rendering:auto"></canvas>
      <div id="ar-pad" style="display:none;gap:6px;margin-top:6px;justify-content:space-between"><div style="display:grid;grid-template-columns:repeat(3,52px);grid-template-rows:repeat(2,44px);gap:4px"><span></span><button class="btn" data-k="w" aria-label="Up">▲</button><span></span><button class="btn" data-k="a" aria-label="Left">◀</button><button class="btn" data-k="s" aria-label="Down">▼</button><button class="btn" data-k="d" aria-label="Right">▶</button></div><div style="display:flex;gap:6px;align-items:stretch"><button class="btn dim" data-k="r" style="min-width:64px">Reload</button><button class="btn" data-k="fire" style="min-width:90px">FIRE</button></div></div>
      <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;align-items:center"><button class="btn" id="ar-auto">Leave it to chance</button><button class="btn dim" id="ar-flee">Run for it</button><button class="btn dim" id="ar-fast" style="display:none">Speed x3</button><small id="ar-help" style="flex:1;min-width:200px">Move: W A S D or arrows. Aim: mouse. Fire: click or Space. Reload: R. Reach the left or right edge to run.</small></div></div>`;
    document.body.appendChild(el);
    this.cv = el.querySelector('#ar-cv'); this.ctx = this.cv.getContext('2d');
    const pt = e => { const r = this.cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * AW, (e.clientY - r.top) / r.height * AH]; };
    this.cv.addEventListener('pointermove', e => { this.aim = pt(e); });
    this.cv.addEventListener('pointerdown', e => { this.aim = pt(e); this.firing = true; this.cv.setPointerCapture && this.cv.setPointerCapture(e.pointerId); e.preventDefault(); });
    const up = () => { this.firing = false; }; this.cv.addEventListener('pointerup', up); this.cv.addEventListener('pointercancel', up);
    el.querySelector('#ar-auto').addEventListener('click', () => this.finish('auto')); el.querySelector('#ar-flee').addEventListener('click', () => this.finish('flee')); el.querySelector('#ar-fast').addEventListener('click', () => { this.fast = !this.fast; el.querySelector('#ar-fast').textContent = this.fast ? 'Speed x1' : 'Speed x3'; });
    for (const b of el.querySelectorAll('[data-k]')) { const k = b.dataset.k, on = e => { this.keys.add(k); e.preventDefault(); }, off = () => this.keys.delete(k); b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off); }
    window.addEventListener('keydown', e => { if (!this.open_) return; const k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'w', 'a', 's', 'd', 'r'].includes(k)) { this.keys.add(k === ' ' ? 'fire' : k.replace('arrow', '')); e.preventDefault(); } });
    window.addEventListener('keyup', e => { const k = e.key.toLowerCase(); this.keys.delete(k === ' ' ? 'fire' : k.replace('arrow', '')); });
    if (window.matchMedia && matchMedia('(pointer: coarse)').matches) { el.querySelector('#ar-pad').style.display = 'flex'; el.querySelector('#ar-help').textContent = 'Use the pad to move. Tap the field to aim and shoot. Reach a side edge to run.'; }
  }
  get isOpen() { return this.open_; }
  open(enc) {
    const sim = this.g.sim, spec = arenaSpec(sim, enc); this.enc = enc; this.spec = spec;
    this.A = makeArena(spec.seed, spec); this.open_ = true; this.over = false; this.keys.clear(); this.firing = false; this.aim = null; this.last = performance.now();
    this.el.classList.remove('hidden'); this.el.querySelector('#ar-title').textContent = enc.title; this.el.querySelector('#ar-text').textContent = enc.text;
    this.fast = false; const sp = !!spec.spectate; this.el.querySelector('#ar-fast').style.display = sp ? '' : 'none'; this.el.querySelector('#ar-flee').style.display = sp ? 'none' : ''; this.el.querySelector('#ar-auto').textContent = sp ? 'Skip ahead' : 'Leave it to chance'; this.el.querySelector('#ar-pad').style.display = sp || !(window.matchMedia && matchMedia('(pointer: coarse)').matches) ? 'none' : 'flex';
    if (sp) this.el.querySelector('#ar-help').textContent = 'You are watching from a doorway. Nothing you do changes it. Skip ahead if you would rather not.';
    const armed = !!spec.player.gun; this.el.querySelector('#ar-help').style.opacity = armed || sp ? 1 : .6;
    if (!armed && !sp) { this.el.querySelector('#ar-text').textContent = enc.text + ' You have no gun: you can only run or take your chances.'; }
    this.g.setSpeed && this.g.setSpeed(0); requestAnimationFrame(t => this.loop(t));
  }
  close() { this.open_ = false; this.A = null; this.el.classList.add('hidden'); }
  finish(mode) {
    if (!this.open_) return; const A = this.A, res = A && A.over ? A.over.result : null; this.close();
    const r = this.g.exec({ k: 'fight', mode: mode === 'play' ? 'play' : mode, result: mode === 'play' ? res : undefined });
    if (r && r.text) this.g.ui.toast(r.text, 7000); this.g.ui.renderNeeds && this.g.ui.renderNeeds(true); this.g.ui.update(true);
  }
  loop(now) {
    if (!this.open_) return; const A = this.A, dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    const K = this.keys, input = { mx: (K.has('d') || K.has('right') ? 1 : 0) - (K.has('a') || K.has('left') ? 1 : 0), my: (K.has('s') || K.has('down') ? 1 : 0) - (K.has('w') || K.has('up') ? 1 : 0), fire: this.firing || K.has('fire'), reload: K.has('r') };
    if (this.aim) { input.ax = this.aim[0]; input.ay = this.aim[1]; }
    if (this.spec.player.gun === null) input.fire = false;
    const reps = this.fast ? 3 : 1; for (let i = 0; i < reps; i++) stepArena(A, input, dt);
    for (const e of A.ev.splice(0)) { if (e.k === 'shot') sfx(e.mine ? 'shot' : 'enemyshot', e.gun); else if (e.k === 'hit') sfx('hit'); else if (e.k === 'siren') sfx('siren'); else if (e.k === 'reload') sfx('reload'); }
    this.draw(); this.hud();
    if (A.over && !this.over) { this.over = true; this.endAt = now + 1600; const o = A.over.outcome; this.banner = o === 'won' ? 'Clear.' : o === 'down' ? 'You are down.' : o === 'watched' ? 'It is over.' : 'You got out.'; }
    if (this.over && now >= this.endAt) { this.finish('play'); return; }
    requestAnimationFrame(t => this.loop(t));
  }
  hud() {
    const A = this.A, P = A.player, g = P.gun, foes = A.units.filter(u => !u.dead && (u.team === 'e' || u.team === 'cop')).length;
    if (A.spec.spectate) { this.el.querySelector('#ar-hud').textContent = `Blue ${A.units.filter(u => u.team === 'a' && !u.dead).length}  ·  Red ${foes}${A.stats.civHit ? '  ·  bystanders hit ' + A.stats.civHit : ''}`; return; }
    this.el.querySelector('#ar-hud').textContent = `HP ${Math.max(0, Math.round(P.hp))}  ·  ${g ? WEAPONS[g.kind].name + ' ' + g.clip + '/' + Math.max(0, g.reserve - g.clip) + (g.rl > 0 ? ' reloading' : '') : 'unarmed'}  ·  ${foes} left${A.stats.civHit ? '  ·  bystanders hit ' + A.stats.civHit : ''}`;
  }
  draw() {
    const A = this.A, c = this.ctx; c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
    c.fillStyle = '#6b6f7a'; c.fillRect(0, 0, AW, AH);
    c.fillStyle = '#7d818d'; c.fillRect(0, 138, AW, 150); c.strokeStyle = '#f6c91c'; c.setLineDash([14, 12]); c.lineWidth = 2; c.beginPath(); c.moveTo(0, 213); c.lineTo(AW, 213); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#9a8e84'; c.fillRect(0, 130, AW, 8); c.fillRect(0, 288, AW, 8);
    for (const w of A.walls) {
      if (w.k === 'building') { c.fillStyle = 'rgba(30,20,40,.28)'; c.fillRect(w.x + 5, w.y + 6, w.w, w.h); c.fillStyle = ['#c8905a', '#b86a5a', '#8a9ab8', '#c8b070'][(w.x + w.y) % 4 | 0]; c.fillRect(w.x, w.y, w.w, w.h); c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(w.x, w.y, w.w, w.h); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(w.x + 8, w.y + 8, w.w - 16, w.h - 16); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1; for (let x = w.x + 20; x < w.x + w.w - 10; x += 26) { c.beginPath(); c.moveTo(x, w.y + 8); c.lineTo(x, w.y + w.h - 8); c.stroke(); } }
      else if (w.k === 'car') { c.fillStyle = 'rgba(30,20,40,.3)'; c.fillRect(w.x + 3, w.y + 4, w.w, w.h); c.fillStyle = ['#d9402a', '#3a78c8', '#f6c91c', '#3fa59a'][w.c % 4]; c.fillRect(w.x, w.y, w.w, w.h); c.strokeStyle = INK; c.lineWidth = 2.5; c.strokeRect(w.x, w.y, w.w, w.h); c.fillStyle = '#a8d8f0'; if (w.w > w.h) c.fillRect(w.x + w.w * 0.3, w.y + 3, w.w * 0.4, w.h - 6); else c.fillRect(w.x + 3, w.y + w.h * 0.3, w.w - 6, w.h * 0.4); }
      else { c.fillStyle = '#a8763a'; c.fillRect(w.x, w.y, w.w, w.h); c.strokeStyle = INK; c.lineWidth = 2.5; c.strokeRect(w.x, w.y, w.w, w.h); c.beginPath(); c.moveTo(w.x, w.y); c.lineTo(w.x + w.w, w.y + w.h); c.moveTo(w.x + w.w, w.y); c.lineTo(w.x, w.y + w.h); c.stroke(); }
    }
    for (const f of A.fx) if (f.k === 'blood') { c.fillStyle = `rgba(140,20,30,${Math.min(0.7, f.t / 4)})`; c.beginPath(); c.arc(f.x, f.y, 4.5, 0, 7); c.fill(); } else { c.fillStyle = '#ffe8a0'; c.fillRect(f.x - 1.5, f.y - 1.5, 3, 3); }
    const order = A.units.slice().sort((a, b) => (a.dead ? 0 : 1) - (b.dead ? 0 : 1) || a.y - b.y);
    for (const u of order) this.unit(c, u, A);
    c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 1.5; for (const b of A.bullets) { c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02); c.strokeStyle = b.team === 'p' ? '#fff3a0' : '#ffb0a0'; c.lineWidth = 2; c.stroke(); }
    if (this.aim && !A.over && A.player.gun) { c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.5; c.beginPath(); c.arc(this.aim[0], this.aim[1], 7, 0, 7); c.moveTo(this.aim[0] - 11, this.aim[1]); c.lineTo(this.aim[0] + 11, this.aim[1]); c.moveTo(this.aim[0], this.aim[1] - 11); c.lineTo(this.aim[0], this.aim[1] + 11); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(0, 0, 6, AH); c.fillRect(AW - 6, 0, 6, AH);                           // the way out
    if (A.msgs.length) { c.font = '700 14px Trebuchet MS, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 4; const m = A.msgs[A.msgs.length - 1]; c.strokeText(m, AW / 2, 22); c.fillText(m, AW / 2, 22); }
    if (this.over) { c.font = '800 34px Trebuchet MS, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#f6c91c'; c.strokeStyle = INK; c.lineWidth = 6; c.strokeText(this.banner, AW / 2, AH / 2); c.fillText(this.banner, AW / 2, AH / 2); }
    c.restore();
  }
  unit(c, u, A) {
    const L = u.look || { skin: '#e8b88f', hair: '#2a1a21', jacket: '#888' };
    if (u.dead) { c.fillStyle = 'rgba(30,20,40,.4)'; c.beginPath(); c.ellipse(u.x, u.y + 2, 10, 5, 0, 0, 7); c.fill(); c.fillStyle = L.jacket; c.globalAlpha = 0.55; c.beginPath(); c.arc(u.x, u.y, 6.5, 0, 7); c.fill(); c.globalAlpha = 1; c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke(); return; }
    c.fillStyle = 'rgba(30,20,40,.35)'; c.beginPath(); c.ellipse(u.x + 2, u.y + 3, 8, 4.5, 0, 0, 7); c.fill();
    const ring = u.team === 'p' ? (u === A.player ? '#f6c91c' : '#3fa59a') : u.team === 'e' ? '#d9402a' : u.team === 'a' ? '#3fa59a' : u.team === 'cop' ? '#3a78c8' : null;
    if (ring) { c.strokeStyle = ring; c.lineWidth = 2; c.beginPath(); c.arc(u.x, u.y, 10, 0, 7); c.stroke(); }
    if (u.gun) { c.save(); c.translate(u.x, u.y); c.rotate(u.ang); c.fillStyle = '#3a3f52'; c.strokeStyle = INK; c.lineWidth = 1.5; const len = u.gun.kind === 'pistol' ? 9 : 13; c.fillRect(4, -1.8, len, 3.6); c.strokeRect(4, -1.8, len, 3.6); if (u.flash > 0) { c.fillStyle = '#fff3a0'; c.beginPath(); c.arc(4 + len + 3, 0, 4.5, 0, 7); c.fill(); } c.restore(); }
    c.fillStyle = u.hit > 0 ? '#fff' : L.jacket; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.arc(u.x, u.y, 6.6, 0, 7); c.fill(); c.stroke();
    c.fillStyle = L.skin; c.beginPath(); c.arc(u.x + Math.cos(u.ang) * 1.5, u.y + Math.sin(u.ang) * 1.5 - 1.5, 3.8, 0, 7); c.fill(); c.stroke(); c.fillStyle = L.hair; c.beginPath(); c.arc(u.x - Math.cos(u.ang) * 0.5, u.y - Math.sin(u.ang) * 0.5 - 2.4, 3.2, Math.PI, 0); c.fill();
    if (u.team !== 'civ' && u.hp < u.maxhp) { c.fillStyle = '#2b3042'; c.fillRect(u.x - 8, u.y - 15, 16, 3); c.fillStyle = u.team === 'p' ? '#3fa59a' : '#d9402a'; c.fillRect(u.x - 8, u.y - 15, 16 * Math.max(0, u.hp / u.maxhp), 3); }
  }
}
