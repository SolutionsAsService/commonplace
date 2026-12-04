// Fights played IN the world. The same rules as the arena (src/arena.js), but the arena is a 20 x 13 tile window of the real
// town around you: real buildings are the walls, the people in the fight are the real people (they run, duck and shoot in the
// isometric street), real passers-by are the bystanders, and the camera never leaves the street. When it ends, the result goes
// back as the same single `fight` command, so saves replay identically whichever way you played it.
import { makeArena, stepArena, WEAPONS } from './arena.js';
import { arenaSpec } from './guns.js';
import { walkable, rotPt } from './world.js';
import { sfx } from './sound.js';
import { defaultLook } from './looks.js';
import { layout, IW, IH } from './interiors.js';
import { roomOf } from './state.js';

export const TILE = 32, WIN_W = 20, WIN_H = 13;
const WF_INK = '#2a1a21';

export function buildLayout(sim, spec) {
  const w = sim.world, p = sim.player, W = Math.min(WIN_W, w.W), H = Math.min(WIN_H, w.H);
  const ox = Math.max(0, Math.min(w.W - W, Math.round(p.x) - Math.floor(W / 2))), oy = Math.max(0, Math.min(w.H - H, Math.round(p.y) - Math.floor(H / 2)));
  const walls = [], blocked = new Set(), px = t => t * TILE;
  const addTile = (x, y, k) => { blocked.add(x + ',' + y); };
  for (const b of w.bldgs) {
    const x0 = Math.max(b.x, ox), y0 = Math.max(b.y, oy), x1 = Math.min(b.x + b.w, ox + W), y1 = Math.min(b.y + b.h, oy + H); if (x1 <= x0 || y1 <= y0) continue;
    walls.push({ x: px(x0 - ox), y: px(y0 - oy), w: px(x1 - x0), h: px(y1 - y0), k: 'building', bid: b.id }); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) addTile(x, y);
  }
  for (let y = oy; y < oy + H; y++) { let run = -1; for (let x = ox; x <= ox + W; x++) { const bad = x < ox + W && !blocked.has(x + ',' + y) && !walkable(w, x, y); if (bad && run < 0) run = x; if ((!bad || x === ox + W) && run >= 0) { walls.push({ x: px(run - ox), y: px(y - oy), w: px(x - run), h: TILE, k: 'water' }); for (let q = run; q < x; q++) addTile(q, y); run = -1; } } }
  for (const t of w.trees || []) { if (t.x < ox || t.x >= ox + W || t.y < oy || t.y >= oy + H) continue; walls.push({ x: px(t.x - ox) + 10, y: px(t.y - oy) + 10, w: 12, h: 12, k: 'tree' }); }
  const spots = []; for (let y = oy; y < oy + H; y++) for (let x = ox; x < ox + W; x++) if (walkable(w, x, y) && !blocked.has(x + ',' + y)) spots.push([px(x - ox) + 16, px(y - oy) + 16]);
  const inWin = n => n.x >= ox && n.x < ox + W && n.y >= oy && n.y < oy + H;
  const used = new Set([p.id, ...(spec.enemies || []).map(e => e.npcId), ...(spec.allies || []).map(e => e.npcId), ...(spec.sideA || []).map(e => e.npcId), ...(spec.sideB || []).map(e => e.npcId)]);
  const civs = sim.npcs.filter(n => !used.has(n.id) && !n.isPlayer && n.in == null && !n.arrested && n.alive !== false && inWin(n) && n.age >= 6 && !n.mob && !n.gang && !n.crew).slice(0, spec.civilians ? Math.max(2, spec.civilians + 2) : 4).map(n => ({ npcId: n.id, x: px(n.x - ox), y: px(n.y - oy), name: n.name, look: { skin: n.look.skin, hair: n.look.hairCol, jacket: n.look.jacket } }));
  let pp = [px(p.x - ox), px(p.y - oy)]; if (!(pp[0] > 8 && pp[0] < W * TILE - 8 && pp[1] > 8 && pp[1] < H * TILE - 8) || walls.some(q => pp[0] > q.x && pp[0] < q.x + q.w && pp[1] > q.y && pp[1] < q.y + q.h)) { const near = spots.sort((a, b) => Math.hypot(a[0] - pp[0], a[1] - pp[1]) - Math.hypot(b[0] - pp[0], b[1] - pp[1]))[0]; if (near) pp = near; }
  return { ox, oy, w: W * TILE, h: H * TILE, walls, spots, player: pp, civs };
}

// the room you are in, as a field: the furniture is the cover, the door is the way out
export function buildIndoorLayout(sim, spec) {
  const p = sim.player, b = sim.world.bldgs[p.in], L0 = layout(b.kind), walls = [], spots = [];
  for (const it of L0.items) if (it.z > 0.1) walls.push({ x: it.x * TILE, y: it.y * TILE, w: it.w * TILE, h: it.h * TILE, k: 'furniture' });
  for (const f of L0.free) spots.push([f.x * TILE, f.y * TILE]);
  const used = new Set([p.id, ...(spec.enemies || []).map(e => e.npcId), ...(spec.allies || []).map(e => e.npcId), ...(spec.sideA || []).map(e => e.npcId), ...(spec.sideB || []).map(e => e.npcId)]), room = roomOf(sim, p);
  const civs = sim.npcs.filter(n => !used.has(n.id) && !n.isPlayer && n.in === b.id && roomOf(sim, n) === room && n.alive !== false && !n.arrested && !n.mob && !n.gang && !n.crew).slice(0, 5).map(n => ({ npcId: n.id, x: n.ix * TILE, y: n.iy * TILE, name: n.name, look: { skin: n.look.skin, hair: n.look.hairCol, jacket: n.look.jacket } }));
  return { ox: 0, oy: 0, w: IW * TILE, h: IH * TILE, walls, spots, player: [p.ix * TILE, p.iy * TILE], civs, exit: { x0: 3 * TILE, x1: 6 * TILE, y: (IH - 0.9) * TILE }, enemyBottom: true, bid: b.id };
}

export class WorldFight {
  constructor(game) {
    this.g = game; this.active = false; this.keys = new Set(); this.aim = null; this.firing = false; this.fast = false; this.over = false; this.shots = 0;
    const el = this.bar = document.createElement('div'); el.id = 'wfbar'; el.className = 'hidden'; el.setAttribute('role', 'status');
    el.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:96px;z-index:60;background:rgba(252,243,223,.94);border:3px solid ' + WF_INK + ';border-radius:10px;padding:8px 12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;max-width:96vw;box-shadow:0 4px 0 rgba(0,0,0,.3)';
    el.innerHTML = '<b id="wf-title"></b><span id="wf-hud" style="font-weight:700;font-size:13px"></span><button class="btn" id="wf-auto">Leave it to chance</button><button class="btn dim" id="wf-flee">Run for it</button><button class="btn dim" id="wf-fast" style="display:none">Speed x3</button><small id="wf-help" style="flex-basis:100%"></small>';
    document.body.appendChild(el);
    el.querySelector('#wf-auto').addEventListener('click', () => this.finish('auto')); el.querySelector('#wf-flee').addEventListener('click', () => this.finish('flee'));
    el.querySelector('#wf-fast').addEventListener('click', () => { this.fast = !this.fast; el.querySelector('#wf-fast').textContent = this.fast ? 'Speed x1' : 'Speed x3'; });
    window.addEventListener('keydown', e => { if (!this.active || this.spectate) return; const k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'w', 'a', 's', 'd', 'r'].includes(k)) { this.keys.add(k === ' ' ? 'fire' : k.replace('arrow', '')); e.preventDefault(); } });
    window.addEventListener('keyup', e => { const k = e.key.toLowerCase(); this.keys.delete(k === ' ' ? 'fire' : k.replace('arrow', '')); });
    const cv = game.cv, pt = e => { const b = cv.getBoundingClientRect(), s = game.renderer.dpr; return [(e.clientX - b.left) * s, (e.clientY - b.top) * s]; };
    cv.addEventListener('pointermove', e => { if (this.active) this.aim = pt(e); });
    cv.addEventListener('pointerdown', e => { if (!this.active || this.spectate || e.button > 0) return; this.aim = pt(e); this.firing = true; });
    const up = () => { this.firing = false; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  }
  start(enc) {
    const g = this.g, sim = g.sim, r = g.renderer; this.enc = enc; this.spectate = enc.kind === 'watch';
    this.indoor = sim.player.in != null;
    const spec = arenaSpec(sim, enc), L = this.indoor ? buildIndoorLayout(sim, spec) : buildLayout(sim, spec); spec.layout = L; this.spec = spec; this.L = L;
    this.A = makeArena(spec.seed, spec); this.active = true; this.over = false; this.keys.clear(); this.firing = false; this.aim = null; this.fast = false; this.prev = new Map();
    this.saved = { tz: r.cam.tz, follow: r.follow }; if (!this.indoor) { r.cam.tz = this.spectate ? 1.1 : 1.3; r.follow = !this.spectate; } r.fight = this; r.icam = null;
    for (const u of this.A.units) { const n = u.team === 'obs' ? null : sim.byId[u.npcId]; if (n && !n.isPlayer) { if (!this.indoor) n.in = null; else { n.in = L.bid; n.unit = n.unit; } n.path = []; n.plan = []; n.pi = 0; n.bubble = null; } }
    const p = sim.player, pu = this.A.player; if (!this.spectate) { p.path = []; p.plan = []; p.pending = null; p.driving = false; }
    this.sync(true);
    const bar = this.bar; bar.classList.remove('hidden'); bar.querySelector('#wf-title').textContent = enc.title; bar.querySelector('#wf-help').textContent = this.spectate ? 'You are watching from the corner. Skip ahead if you would rather not.' : 'Move: W A S D. Aim with the mouse, click or Space to fire, R to reload.' + (this.indoor ? ' Reach the door to run.' : ' Q and E turn the camera. Reach the edge of the block to run.');
    bar.querySelector('#wf-fast').style.display = this.spectate ? '' : 'none'; bar.querySelector('#wf-flee').style.display = this.spectate ? 'none' : ''; bar.querySelector('#wf-auto').textContent = this.spectate ? 'Skip ahead' : 'Leave it to chance';
    g.setSpeed && g.setSpeed(0);
  }
  has(id) { return !!this.A && this.A.units.some(u => u.npcId === id); }
  toWorld(ax, ay) { if (this.indoor) { const [x, y] = this.g.renderer.iview.inv(ax, ay); return [x * TILE, y * TILE]; } const r = this.g.renderer, [rx, ry] = r.view.inv(ax, ay), [x, y] = rotPt((4 - r.rot) % 4, rx, ry, r.rw.W, r.rw.H); return [(x - this.L.ox) * TILE, (y - this.L.oy) * TILE]; }
  input() {
    const K = this.keys, sx = (K.has('d') || K.has('right') ? 1 : 0) - (K.has('a') || K.has('left') ? 1 : 0), sy = (K.has('s') || K.has('down') ? 1 : 0) - (K.has('w') || K.has('up') ? 1 : 0);
    let mx = (sx / 32 + sy / 16) / 2, my = (sy / 16 - sx / 32) / 2; const m = Math.hypot(mx, my) || 1; mx /= m; my /= m; if (!sx && !sy) { mx = 0; my = 0; }
    if (!this.indoor) for (let i = 0; i < (4 - this.g.renderer.rot) % 4; i++) { const t = mx; mx = -my; my = t; }          // the camera may be turned: screen directions map back to the world
    const inp = { mx, my, fire: this.firing || K.has('fire'), reload: K.has('r') };
    if (this.aim) { const [ax, ay] = this.toWorld(this.aim[0], this.aim[1]); inp.ax = ax; inp.ay = ay; }
    if (!this.spec.player.gun) inp.fire = false; return inp;
  }
  step(dt) {
    if (!this.active) return; const A = this.A, reps = this.fast ? 3 : 1;
    for (let i = 0; i < reps; i++) stepArena(A, this.spectate ? {} : this.input(), Math.min(0.05, dt));
    for (const e of A.ev.splice(0)) { if (e.k === 'shot') sfx(e.mine ? 'shot' : 'enemyshot', e.gun); else if (e.k === 'hit') sfx('hit'); else if (e.k === 'siren') sfx('siren'); else if (e.k === 'reload') sfx('reload'); }
    this.sync(false); this.hud();
    if (A.over && !this.over) { this.over = true; this.endAt = performance.now() + 1500; }
    if (this.over && performance.now() >= this.endAt) this.finish('play');
  }
  // the real people take the arena's positions
  sync(first) {
    const sim = this.g.sim, A = this.A, L = this.L;
    if (this.indoor) {
      for (const u of A.units) {
        if (u.team === 'obs') continue; const n = u.npcId != null ? sim.byId[u.npcId] : (u === A.player ? sim.player : null); if (!n) continue;
        const ix = u.x / TILE, iy = u.y / TILE; n.pix = first ? ix : n.ix; n.piy = first ? iy : n.iy; n.face = ix - n.pix >= 0 ? 1 : -1; n.ix = ix; n.iy = iy; n.in = L.bid; n.st = Math.hypot(n.ix - n.pix, n.iy - n.piy) > 0.004 ? 'moving' : 'idle';
        if (n.isPlayer) n.ipath = n.st === 'moving' ? [1] : [];
      }
      return;
    }
    for (const u of A.units) {
      if (u.team === 'obs') continue; const n = u.npcId != null ? sim.byId[u.npcId] : (u === A.player ? sim.player : null); if (!n) continue;
      const wx = L.ox + u.x / TILE, wy = L.oy + u.y / TILE; n.px = first ? wx : n.x; n.py = first ? wy : n.y; n.x = wx; n.y = wy; n.in = null;
      const moving = Math.hypot(n.x - n.px, n.y - n.py) > 0.004; n.st = moving ? 'moving' : 'idle'; n.hidden = !!u.dead && !u.left && false;
    }
    if (!this.spectate) { const pu = A.player; const p = sim.player; p.x = L.ox + pu.x / TILE; p.y = L.oy + pu.y / TILE; }
    else { const live = A.units.filter(u => !u.dead && u.team !== 'obs'); if (live.length) { const cx = live.reduce((a, u) => a + u.x, 0) / live.length, cy = live.reduce((a, u) => a + u.y, 0) / live.length, r = this.g.renderer, [qx, qy] = rotPt(r.rot, L.ox + cx / TILE, L.oy + cy / TILE, sim.world.W, sim.world.H), [sx, sy] = [(qx - qy) * 32, (qx + qy) * 16]; r.cam.x += (sx - r.cam.x) * 0.1; r.cam.y += (sy - 20 - r.cam.y) * 0.1; } }
  }
  hud() {
    const A = this.A, P = A.player, g = P.gun, foes = A.units.filter(u => !u.dead && (u.team === 'e' || u.team === 'cop')).length;
    this.bar.querySelector('#wf-hud').textContent = this.spectate ? `Blue ${A.units.filter(u => u.team === 'a' && !u.dead).length}  ·  Red ${foes}` : `HP ${Math.max(0, Math.round(P.hp))}  ·  ${g ? WEAPONS[g.kind].name + ' ' + g.clip + '/' + Math.max(0, g.reserve - g.clip) + (g.rl > 0 ? ' reloading' : '') : 'unarmed'}  ·  ${foes} left${A.stats.civHit ? '  ·  bystanders hit ' + A.stats.civHit : ''}`;
  }
  finish(mode) {
    if (!this.active) return; const A = this.A, res = A.over ? A.over.result : null, sim = this.g.sim, r = this.g.renderer;
    this.active = false; r.fight = null; if (!this.indoor) { r.cam.tz = this.saved.tz; r.follow = this.saved.follow || true; } r.icam = null; this.bar.classList.add('hidden');
    for (const u of A.units) { const n = u.npcId != null ? sim.byId[u.npcId] : null; if (n && !n.isPlayer) { n.st = 'idle'; n.path = []; n.plan = []; n.pi = 0; n.px = n.x; n.py = n.y; n.nextDecide = sim.t + 3; } }
    const p = sim.player; p.st = 'idle'; p.px = p.x; p.py = p.y;
    const pos = {}, rr = v => Math.round(v * 100) / 100; if (this.indoor) { const bid = this.L.bid; for (const u of A.units) { const n = u.npcId != null ? sim.byId[u.npcId] : null; if (n && !n.isPlayer) pos[n.id] = [rr(n.ix), rr(n.iy), bid]; } pos[p.id] = [rr(p.ix), rr(p.iy), bid]; } else { for (const u of A.units) { const n = u.npcId != null ? sim.byId[u.npcId] : null; if (n && !n.isPlayer) pos[n.id] = [rr(n.x), rr(n.y)]; } pos[p.id] = [rr(p.x), rr(p.y)]; }
    const out = this.g.exec({ k: 'fight', mode: mode === 'play' ? 'play' : mode, result: mode === 'play' ? { ...res, positions: pos } : undefined, pos: mode === 'play' ? undefined : pos });
    if (out && out.text) this.g.ui.toast(out.text, 7000); this.g.ui.renderNeeds && this.g.ui.renderNeeds(true); this.g.ui.update(true);
  }
  // buildings in front of a fighter fade, so the street is always readable
  prepare(mp) { const L = this.L; this.pts = this.A.units.filter(u => u.team !== 'obs' && !u.dead).map(u => { const [x, y] = mp(L.ox + u.x / TILE, L.oy + u.y / TILE); return { x, y, k: x + y }; }); }
  hides(b, v, Ht) {
    if (!this.pts || !this.pts.length) return false; const bk = b.x + b.w / 2 + b.y + b.h / 2; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [px, py, pz] of [[b.x, b.y, 0], [b.x + b.w, b.y, 0], [b.x + b.w, b.y + b.h, 0], [b.x, b.y + b.h, 0], [b.x, b.y, Ht], [b.x + b.w, b.y, Ht], [b.x + b.w, b.y + b.h, Ht], [b.x, b.y + b.h, Ht]]) { const [sx, sy] = v.p(px, py, pz); x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
    for (const q of this.pts) { if (q.k >= bk) continue; const [sx, sy] = v.p(q.x, q.y, 16); if (sx > x0 && sx < x1 && sy > y0 && sy < y1) return true; }
    return false;
  }
  // drawn on top of the street, in the renderer's depth order
  overlay(items, v, mp, ctx, now) {
    const A = this.A, L = this.L, W = (px, py) => mp(L.ox + px / TILE, L.oy + py / TILE), z = v.zoom, ink = Math.max(1.5, v.ink || 2);
    for (const f of A.fx) if (f.k === 'blood') { const [x, y] = W(f.x, f.y); items.push({ k: x + y - 0.2, f: () => { const [sx, sy] = v.p(x, y); ctx.fillStyle = `rgba(140,20,30,${Math.min(0.75, f.t / 4)})`; ctx.beginPath(); ctx.ellipse(sx, sy, 5 * z, 2.6 * z, 0, 0, 7); ctx.fill(); } }); }
    for (const u of A.units) {
      if (u.team === 'obs') continue; const [x, y] = W(u.x, u.y);
      if (u.dead && !u.left) items.push({ k: x + y + 0.6, f: () => { const [sx, sy] = v.p(x, y); ctx.fillStyle = 'rgba(30,20,40,.35)'; ctx.beginPath(); ctx.ellipse(sx, sy, 9 * z, 4 * z, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#7a1c22'; ctx.fillRect(sx - 4 * z, sy - 1.5 * z, 8 * z, 3 * z); } });
      if (u.dead) continue;
      items.push({ k: x + y + 0.45, f: () => {
        if (u.gun && u.gun.kind !== 'fists') { const reach = u.gun.kind === 'shiv' ? 0.32 : 0.6, dx = Math.cos(u.ang), dy = Math.sin(u.ang), [ax, ay] = v.p(x, y, 15), [bx, by] = v.p(x + dx * reach, y + dy * reach, 15); ctx.strokeStyle = WF_INK; ctx.lineWidth = 4 * z * 0.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.strokeStyle = '#3a3f52'; ctx.lineWidth = 2.4 * z * 0.6; ctx.stroke(); if (u.flash > 0) { ctx.fillStyle = '#fff3a0'; ctx.strokeStyle = WF_INK; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(bx, by, 5 * z * 0.7, 0, 7); ctx.fill(); ctx.stroke(); } }
        if (u.team !== 'civ' && u.hp < u.maxhp) { const [hx, hy] = v.p(x, y, 40); ctx.fillStyle = '#2b3042'; ctx.fillRect(hx - 8 * z, hy - 2 * z, 16 * z, 3 * z); ctx.fillStyle = u.team === 'p' ? '#3fa59a' : '#d9402a'; ctx.fillRect(hx - 8 * z, hy - 2 * z, 16 * z * Math.max(0, u.hp / u.maxhp), 3 * z); }
        const ring = u.team === 'p' ? (u === A.player ? '#f6c91c' : '#3fa59a') : u.team === 'e' ? '#d9402a' : u.team === 'a' ? '#3fa59a' : u.team === 'cop' ? '#3a78c8' : null; if (ring) { const [sx, sy] = v.p(x, y); ctx.strokeStyle = ring; ctx.lineWidth = 2 * z * 0.7; ctx.beginPath(); ctx.ellipse(sx, sy + 1 * z, 11 * z, 5.5 * z, 0, 0, 7); ctx.stroke(); }
      } });
    }
    for (const b of A.bullets) { const [x, y] = W(b.x, b.y), [x2, y2] = W(b.x - b.vx * 0.025, b.y - b.vy * 0.025); items.push({ k: x + y + 0.5, f: () => { const [ax, ay] = v.p(x, y, 15), [bx, by] = v.p(x2, y2, 15); ctx.strokeStyle = b.team === 'p' ? '#fff3a0' : '#ffb0a0'; ctx.lineWidth = 2.2 * z * 0.7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); } }); }
    if (!this.spectate && this.aim && !A.over && A.player.gun) { const [ax, ay] = this.toWorld(this.aim[0], this.aim[1]), [x, y] = W(ax, ay); items.push({ k: x + y + 3, f: () => { const [sx, sy] = v.p(x, y); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(sx, sy, 10 * z, 5 * z, 0, 0, 7); ctx.moveTo(sx - 14 * z, sy); ctx.lineTo(sx + 14 * z, sy); ctx.moveTo(sx, sy - 7 * z); ctx.lineTo(sx, sy + 7 * z); ctx.stroke(); } }); }
  }
  banner(ctx, cw, ch, v, mp) {
    const A = this.A; if (!A) return;
    // markers over everything, so nobody is lost behind a building
    if (v && mp) for (const u of A.units) {
      if (u.team === 'obs' || u.dead) continue; const L = this.L, [x, y] = mp(L.ox + u.x / TILE, L.oy + u.y / TILE), [sx, sy] = v.p(x, y, 44), z = v.zoom;
      const col = u === A.player ? '#f6c91c' : u.team === 'p' ? '#3fa59a' : u.team === 'e' ? '#d9402a' : u.team === 'a' ? '#3fa59a' : u.team === 'cop' ? '#3a78c8' : null; if (!col) continue;
      ctx.fillStyle = col; ctx.strokeStyle = WF_INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx - 5 * z, sy - 8 * z); ctx.lineTo(sx + 5 * z, sy - 8 * z); ctx.lineTo(sx, sy); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    const A0 = A;
    if (A.msgs.length && !this.over) { ctx.font = '700 15px Trebuchet MS, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.strokeStyle = WF_INK; ctx.lineWidth = 4; const m = A.msgs[A.msgs.length - 1]; ctx.strokeText(m, cw / 2, 130); ctx.fillText(m, cw / 2, 130); }
    if (A.player && A.player.hp < 40 && !this.spectate) { const g = ctx.createRadialGradient(cw / 2, ch / 2, ch * 0.3, cw / 2, ch / 2, ch * 0.8); g.addColorStop(0, 'rgba(180,0,20,0)'); g.addColorStop(1, `rgba(180,0,20,${0.5 * (1 - A.player.hp / 40)})`); ctx.fillStyle = g; ctx.fillRect(0, 0, cw, ch); }
    if (this.over) { ctx.font = '800 38px Trebuchet MS, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#f6c91c'; ctx.strokeStyle = WF_INK; ctx.lineWidth = 7; const o = A.over.outcome, t = o === 'won' ? 'Clear.' : o === 'down' ? 'You are down.' : o === 'watched' ? 'It is over.' : 'You got out.'; ctx.strokeText(t, cw / 2, ch / 2 - 60); ctx.fillText(t, cw / 2, ch / 2 - 60); }
  }
}
