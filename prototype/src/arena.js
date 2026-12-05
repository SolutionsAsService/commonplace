// The shootout arena: a small real-time, top-down fight (in the spirit of the first GTA) that the world drops you into when a
// turf war, an ambush, a hijack or a police stand-off finds you. This file is only the rules: no drawing, no DOM, a seeded random
// source, a step function. The result (who died, who was hurt, how many bystanders were hit) goes back into the sim as a command.
import { RNG } from './rng.js';

export const AW = 640, AH = 420;
export const WEAPONS = {
  pistol:  { name: 'Pistol', price: 250, dmg: 24, rate: 0.34, speed: 430, spread: 0.07, clip: 12, reload: 1.1, pellets: 1, range: 260, need: 0 },
  shotgun: { name: 'Shotgun', price: 450, dmg: 13, rate: 0.85, speed: 380, spread: 0.26, clip: 6, reload: 1.7, pellets: 5, range: 170, need: 10 },
  fists:   { name: 'Fists', price: 0, dmg: 13, rate: 0.42, speed: 200, spread: 0.2, clip: 999, reload: 0.1, pellets: 1, range: 22, need: 99, melee: true },
  shiv:    { name: 'Shiv', price: 0, dmg: 22, rate: 0.5, speed: 220, spread: 0.12, clip: 999, reload: 0.1, pellets: 1, range: 27, need: 99, melee: true },
  smg:     { name: 'SMG', price: 900, dmg: 10, rate: 0.085, speed: 450, spread: 0.15, clip: 30, reload: 1.4, pellets: 1, range: 230, need: 25 },
};
const UR = 7, TEAM_HOSTILE = (a, b) => a !== b && !(a === 'civ' || b === 'civ');
const hyp = Math.hypot;

export function makeArena(seed, spec) {
  const rng = new RNG(seed), A = { w: AW, h: AH, t: 0, rng, walls: [], units: [], bullets: [], fx: [], msgs: [], ev: [], over: null, stats: { shots: 0, hits: 0, kills: { e: 0, cop: 0, civ: 0 }, civHit: 0 }, nextId: 1, copTimer: spec.cops ? spec.cops.at : null, spec, limit: spec.limit || 100 };
  const LY = spec.layout; if (LY) { A.w = LY.w; A.h = LY.h; A.walls = LY.walls.map(w => ({ ...w })); A.inWorld = true; A.exit = LY.exit || null; }
  // a crossroads: four blocks of buildings, a few cars and crates for cover
  const j = () => rng.int(-10, 10);
  if (!LY) {
  for (const b of [[18 + j(), 18, 235, 112 + j()], [392 + j(), 18, 232, 108 + j()], [18, 292 + j(), 205, 108], [418 + j(), 290 + j(), 204, 110]]) A.walls.push({ x: b[0], y: b[1], w: b[2], h: b[3], k: 'building' });
  for (let i = 0; i < 3; i++) { const horiz = rng.chance(0.5), x = rng.int(40, AW - 90), y = rng.int(140, 262); A.walls.push({ x, y, w: horiz ? 44 : 22, h: horiz ? 22 : 44, k: 'car', c: i }); }
  for (let i = 0; i < 2; i++) A.walls.push({ x: rng.int(60, AW - 90), y: rng.int(150, 250), w: 24, h: 24, k: 'crate' });
  A.walls = A.walls.filter((w, i) => i < 4 || !A.walls.some((o, j2) => j2 < i && overlap(w, o)));
  }
  const free = (x, y, rad = UR + 3) => !A.walls.some(w => circleRect(x, y, rad, w)) && !A.units.some(u => hyp(u.x - x, u.y - y) < 22);
  const place = (xr, yr) => { if (LY) { const sx = A.w / AW, sy = A.h / AH, c = LY.spots.filter(([x, y]) => x >= xr[0] * sx && x <= xr[1] * sx && y >= yr[0] * sy && y <= yr[1] * sy && free(x, y)); const pool = c.length ? c : LY.spots.filter(([x, y]) => free(x, y)); if (pool.length) return pool[rng.int(0, pool.length - 1)]; } for (let k = 0; k < 80; k++) { const x = rng.int(xr[0], xr[1]), y = rng.int(yr[0], yr[1]); if (free(x, y)) return [x, y]; } return [rng.int(xr[0], xr[1]), rng.int(yr[0], yr[1])]; };
  const add = (u) => { const o = { id: A.nextId++, r: UR, ang: 0, vx: 0, vy: 0, cd: 0, rl: 0, flash: 0, dead: false, hit: 0, ai: { t: rng.range(0, 1), dir: rng.chance(0.5) ? 1 : -1, seen: 0, retreat: 0 }, ...u }; A.units.push(o); return o; };
  const p = spec.player, [px, py] = LY && LY.player ? LY.player : place([AW / 2 - 60, AW / 2 + 60], [AH - 44, AH - 24]);
  if (spec.spectate) {
    A.player = { id: 0, team: 'obs', x: -200, y: -200, r: 0, hp: 100, maxhp: 100, dead: true, gun: null, ang: 0, ai: {} };
    for (const [side, list, y0, y1] of [['a', spec.sideA || [], AH - 140, AH - 30], ['e', spec.sideB || [], 26, 130]]) for (const e of list) { const [x, y] = place([40, AW - 40], [y0, y1]); add({ team: side, npcId: e.npcId, x, y, hp: e.hp || 70, maxhp: e.hp || 70, gun: gunOf(e.gun || 'pistol', 999), look: e.look, name: e.name, skill: e.skill ?? 0.5, ang: side === 'a' ? -Math.PI / 2 : Math.PI / 2 }); }
  } else
  A.player = add({ team: 'p', x: px, y: py, hp: p.hp, maxhp: 100, gun: gunOf(p.gun, p.ammo), look: p.look, name: p.name, ang: -Math.PI / 2 }); if (A.player.gun && p.draw) A.player.gun.cd = p.draw;
  for (const e of spec.enemies || []) { const [x, y] = place([40, AW - 40], LY && LY.enemyBottom ? [AH * 0.7, AH - 14] : [26, 120]); add({ team: 'e', npcId: e.npcId, x, y, hp: e.hp || 70, maxhp: e.hp || 70, gun: gunOf(e.gun || 'pistol', 999), look: e.look, name: e.name, skill: e.skill ?? 0.5, ang: Math.PI / 2 }); }
  for (const al of spec.allies || []) { const [x, y] = place([AW / 2 - 90, AW / 2 + 90], [AH - 60, AH - 30]); add({ team: 'p', npcId: al.npcId, x, y, hp: 70, maxhp: 70, gun: gunOf('pistol', 999), look: al.look, name: al.name, skill: 0.55, ang: -Math.PI / 2 }); }
  if (LY && LY.civs) for (const c of LY.civs) add({ team: 'civ', npcId: c.npcId, x: c.x, y: c.y, hp: 30, maxhp: 30, look: c.look, name: c.name || 'Bystander', ai: { t: rng.range(0, 2), dir: 1, seen: 0, retreat: 0, goal: null } });
  for (let i = 0; i < (LY ? 0 : (spec.civilians || 0)); i++) { const [x, y] = place([30, AW - 30], [140, 270]); add({ team: 'civ', x, y, hp: 30, maxhp: 30, look: { skin: pickc(rng, ['#f1c9a5', '#c68a62', '#8a5a3c', '#fde0c8']), hair: pickc(rng, ['#2a1a21', '#6b4226', '#a8a8b0']), jacket: pickc(rng, ['#3a78c8', '#e8788a', '#3fa59a', '#f6c91c', '#fb9045']) }, name: 'Bystander', ai: { t: rng.range(0, 2), dir: 1, seen: 0, retreat: 0, goal: null } }); }
  return A;
}
const pickc = (rng, a) => a[Math.floor(rng.next() * a.length)];
function gunOf(kind, ammo) { const w = WEAPONS[kind]; return w ? { kind, reserve: ammo, clip: Math.min(w.clip, ammo), cd: 0, rl: 0 } : null; }
function overlap(a, b) { return a.x < b.x + b.w + 6 && a.x + a.w + 6 > b.x && a.y < b.y + b.h + 6 && a.y + a.h + 6 > b.y; }
function circleRect(x, y, r, w) { const cx = Math.max(w.x, Math.min(x, w.x + w.w)), cy = Math.max(w.y, Math.min(y, w.y + w.h)); return (x - cx) * (x - cx) + (y - cy) * (y - cy) < r * r; }
function pushOut(u, walls, A) {
  for (const w of walls) if (circleRect(u.x, u.y, u.r, w)) {
    const cx = Math.max(w.x, Math.min(u.x, w.x + w.w)), cy = Math.max(w.y, Math.min(u.y, w.y + w.h)); let dx = u.x - cx, dy = u.y - cy, d = hyp(dx, dy);
    if (d < 0.001) { dx = u.x - (w.x + w.w / 2); dy = u.y - (w.y + w.h / 2); d = hyp(dx, dy) || 1; }
    u.x += dx / d * (u.r - d + 0.5); u.y += dy / d * (u.r - d + 0.5);
  }
  const W_ = A ? A.w : AW, H_ = A ? A.h : AH; u.x = Math.max(u.r, Math.min(W_ - u.r, u.x)); u.y = Math.max(u.r, Math.min(H_ - u.r, u.y));
}
function los(A, x0, y0, x1, y1) { const d = hyp(x1 - x0, y1 - y0), n = Math.ceil(d / 8); for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (A.walls.some(w => x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h)) return false; } return true; }
export const hasLos = los;

function fireGun(A, u, tx, ty, accuracy = 1) {
  const g = u.gun; if (!g || g.rl > 0 || g.cd > 0) return false; const W = WEAPONS[g.kind];
  if (g.clip <= 0) { reload(u); return false; }
  g.clip--; g.cd = W.rate; u.flash = 0.06; A.ev.push({ k: 'shot', gun: g.kind, mine: u === A.player }); A.stats.shots += u === A.player ? 1 : 0;
  const base = Math.atan2(ty - u.y, tx - u.x);
  for (let k = 0; k < W.pellets; k++) { const a = base + (A.rng.next() - 0.5) * 2 * W.spread / accuracy; A.bullets.push({ x: u.x + Math.cos(a) * 10, y: u.y + Math.sin(a) * 10, vx: Math.cos(a) * W.speed, vy: Math.sin(a) * W.speed, from: u.id, team: u.team, dmg: W.dmg * (u === A.player ? 1 : 0.4), life: W.range / W.speed }); }
  return true;
}
function reload(u) { const g = u.gun; if (!g || g.rl > 0) return; const W = WEAPONS[g.kind]; if (g.clip >= W.clip) return; if (g.reserve <= g.clip && g.reserve > 0 && g.clip > 0) return; if (g.reserve <= 0) return; g.rl = W.reload; }
function finishReload(u) { const g = u.gun, W = WEAPONS[g.kind], need = W.clip - g.clip, take = Math.min(need, g.reserve - g.clip); g.clip += Math.max(0, take); }

export function stepArena(A, input, dt) {
  if (A.over) return A; dt = Math.min(dt, 0.05); A.t += dt; const P = A.player, rng = A.rng;
  // the player
  if (!P.dead && !A.spec.spectate) {
    let mx = input.mx || 0, my = input.my || 0; const m = hyp(mx, my); if (m > 1) { mx /= m; my /= m; }
    const sp = 78 * (P.slow ? 0.6 : 1); P.vx = mx * sp; P.vy = my * sp; P.x += P.vx * dt; P.y += P.vy * dt; pushOut(P, A.walls, A);
    if (input.ax != null) P.ang = Math.atan2(input.ay - P.y, input.ax - P.x);
    if (input.reload || (P.gun && P.gun.clip <= 0)) { const was = P.gun && P.gun.rl; reload(P); if (P.gun && P.gun.rl > 0 && !(was > 0)) A.ev.push({ k: 'reload' }); }
    if (input.fire && P.gun) { if (!fireGun(A, P, P.x + Math.cos(P.ang) * 100, P.y + Math.sin(P.ang) * 100, 1)) { if (P.gun.clip <= 0) reload(P); } }
    if (A.exit ? (P.y >= A.exit.y && P.x >= A.exit.x0 && P.x <= A.exit.x1) : (P.x <= P.r + 1 || P.x >= A.w - P.r - 1)) { A.over = { outcome: 'fled' }; }
  }
  // the others
  for (const u of A.units) {
    if (u.dead) continue; const g = u.gun; if (g) { if (g.cd > 0) g.cd -= dt; if (g.rl > 0) { g.rl -= dt; if (g.rl <= 0) finishReload(u); } } if (u.flash > 0) u.flash -= dt; if (u.hit > 0) u.hit -= dt;
    if (u === P) continue; const ai = u.ai; ai.t -= dt;
    if (u.team === 'civ') { civAI(A, u, dt); continue; }
    // soldiers and police: the nearest hostile
    let tgt = null, td = 1e9; for (const o of A.units) if (!o.dead && o !== u && TEAM_HOSTILE(u.team, o.team) && (u.team !== 'cop' || o.gun) && (o.team !== 'cop' || u.team !== 'e' || true)) { const d = hyp(o.x - u.x, o.y - u.y); if (d < td) { td = d; tgt = o; } }
    if (!tgt) continue; const seen = los(A, u.x, u.y, tgt.x, tgt.y), W = u.gun ? WEAPONS[u.gun.kind] : WEAPONS.pistol, pref = W.range * 0.55;
    ai.seen = seen ? ai.seen + dt : 0; if (u.hp < u.maxhp * 0.3 && ai.retreat <= 0 && rng.chance(0.4 * dt * 4)) ai.retreat = 2.5; if (ai.retreat > 0) ai.retreat -= dt;
    let dx = tgt.x - u.x, dy = tgt.y - u.y; const d = hyp(dx, dy) || 1; dx /= d; dy /= d; let mx = 0, my = 0;
    if (ai.retreat > 0) { mx = -dx; my = -dy; } else if (!seen || d > pref * 1.2) { mx = dx; my = dy; } else if (d < pref * 0.6) { mx = -dx * 0.7; my = -dy * 0.7; } else { mx = -dy * ai.dir; my = dx * ai.dir; }
    if (ai.t <= 0) { ai.dir = rng.chance(0.5) ? 1 : -1; ai.t = rng.range(0.8, 2.2); }
    const sp = u.team === 'cop' ? 66 : 56; const ox = u.x, oy = u.y; u.x += mx * sp * dt; u.y += my * sp * dt; pushOut(u, A.walls, A); if (hyp(u.x - ox, u.y - oy) < sp * dt * 0.2 && rng.chance(0.1)) ai.dir *= -1;
    u.ang = Math.atan2(tgt.y - u.y, tgt.x - u.x);
    if (seen && ai.seen > 0.7 && d < W.range && ai.retreat <= 0) fireGun(A, u, tgt.x, tgt.y, 0.5 + (u.skill ?? 0.5) * 0.8);
  }
  // reinforcements: the police arrive
  if (A.copTimer != null && A.t >= A.copTimer) { A.copTimer = null; for (let i = 0; i < ((A.spec.cops && A.spec.cops.n) || 2); i++) { const x = rng.chance(0.5) ? 24 : A.w - 24, y = rng.int(A.h * 0.35, A.h * 0.62); const u = { id: A.nextId++, team: 'cop', x, y, r: UR, hp: 80, maxhp: 80, ang: 0, vx: 0, vy: 0, cd: 0, rl: 0, flash: 0, dead: false, hit: 0, skill: 0.55, gun: gunOf('pistol', 999), look: { skin: '#e8b88f', hair: '#2a1a21', jacket: '#2f4a7a' }, name: 'Officer', ai: { t: 1, dir: 1, seen: 0, retreat: 0 } }; A.units.push(u); } A.msgs.push('Sirens. The police are here.'); A.ev.push({ k: 'siren' }); }
  if (A.stats.civHit >= 2 && A.copTimer == null && !A.units.some(u => u.team === 'cop') && !A.spec.noCops) A.copTimer = A.t + 6;
  // bullets
  for (const b of A.bullets) {
    const steps = 3; for (let s = 0; s < steps && b.life > 0; s++) {
      b.x += b.vx * dt / steps; b.y += b.vy * dt / steps;
      if (A.walls.some(w => b.x > w.x && b.x < w.x + w.w && b.y > w.y && b.y < w.y + w.h) || b.x < 0 || b.x > A.w || b.y < 0 || b.y > A.h) { b.life = 0; A.fx.push({ k: 'spark', x: b.x, y: b.y, t: 0.15 }); break; }
      for (const u of A.units) if (!u.dead && u.id !== b.from && hyp(u.x - b.x, u.y - b.y) < u.r + 1.5 && (b.team !== u.team || false)) {
        if (u.team === 'civ' && b.team === 'civ') continue; u.hp -= b.dmg; u.hit = 0.15; A.ev.push({ k: 'hit' }); b.life = 0; A.fx.push({ k: 'blood', x: u.x, y: u.y, t: 4 }); if (b.team === 'p') A.stats.hits++;
        if (u.team === 'civ') { A.stats.civHit++; if (b.team === 'p') A.msgs.push('Bystander hit!'); }
        if (u.hp <= 0) { u.dead = true; u.diedBy = b.team; if (u.team === 'e') A.stats.kills.e++; else if (u.team === 'cop') A.stats.kills.cop++; else if (u.team === 'civ') A.stats.kills.civ++; }
        break;
      }
    }
    b.life -= dt;
  }
  A.bullets = A.bullets.filter(b => b.life > 0); for (const f of A.fx) f.t -= dt; A.fx = A.fx.filter(f => f.t > 0);
  // the end
  if (!A.over && A.spec.spectate) {
    const la = A.units.filter(u => u.team === 'a' && !u.dead).length, lb = A.units.filter(u => u.team === 'e' && !u.dead).length;
    if (!la || !lb || A.t >= (A.spec.limit || 40)) A.over = { outcome: 'watched' };
  } else if (!A.over) {
    if (P.hp <= 0) { P.dead = true; A.over = { outcome: 'down' }; }
    else if (!A.units.some(u => (u.team === 'e' || u.team === 'cop') && !u.dead) && A.copTimer == null) A.over = { outcome: 'won' };
    else if (A.t >= A.limit) A.over = { outcome: 'fled' };
  }
  if (A.over && !A.over.result) A.over.result = resultOf(A);
  return A;
}
function civAI(A, u, dt) {
  const ai = u.ai, danger = A.units.find(o => !o.dead && o.gun && o.team !== 'civ' && o.flash > 0 && hyp(o.x - u.x, o.y - u.y) < 220) || A.bullets.find(b => hyp(b.x - u.x, b.y - u.y) < 90);
  if (danger) { ai.panic = 3; ai.fy = danger.y; } if (ai.panic > 0) ai.panic -= dt;
  let mx = 0, my = 0;
  if (ai.panic > 0 && A.exit) { const ex = (A.exit.x0 + A.exit.x1) / 2, dx = ex - u.x, dy = A.h - u.y; const d = Math.hypot(dx, dy) || 1; mx = dx / d; my = dy / d; u.run = true; }
  else if (ai.panic > 0) { const ex = u.x < A.w / 2 ? 0 : A.w, dx = ex - u.x; mx = Math.sign(dx); my = (ai.fy !== undefined ? Math.sign(u.y - ai.fy) * 0.4 : 0); u.run = true; }
  else { if (ai.t <= 0) { ai.dir = A.rng.range(0, 6.28); ai.t = A.rng.range(1, 3); ai.idle = A.rng.chance(0.4); } if (!ai.idle) { mx = Math.cos(ai.dir) * 0.4; my = Math.sin(ai.dir) * 0.4; } }
  u.x += mx * (ai.panic > 0 ? 70 : 24) * dt; u.y += my * (ai.panic > 0 ? 70 : 24) * dt; pushOut(u, A.walls, A);
  if (ai.panic > 0 && (A.exit ? (u.y >= A.exit.y && u.x >= A.exit.x0 && u.x <= A.exit.x1) : (u.x <= u.r + 1 || u.x >= A.w - u.r - 1))) { u.dead = true; u.left = true; }       // out of the picture, unhurt
}
function resultOf(A) {
  const P = A.player, dead = [], hurt = [], civDead = A.units.filter(u => u.team === 'civ' && u.dead && !u.left).length, civHurt = A.units.filter(u => u.team === 'civ' && !u.dead && u.hp < u.maxhp).length;
  const civDeadIds = [], civHurtIds = [];
  for (const u of A.units) if (u.npcId != null) { if (u.team === 'civ') { if (u.dead && !u.left) civDeadIds.push(u.npcId); else if (!u.dead && u.hp < u.maxhp) civHurtIds.push(u.npcId); } else if (u.dead && !u.left) dead.push(u.npcId); else if (u.hp < u.maxhp * 0.7) hurt.push(u.npcId); }
  return { civDeadIds, civHurtIds, outcome: A.over.outcome, hp: Math.max(0, Math.round(P.hp)), shots: A.stats.shots, hits: A.stats.hits, kills: { ...A.stats.kills }, civDead, civHurt, dead, hurt, ammoLeft: P.gun ? P.gun.reserve : 0, copsKilled: A.stats.kills.cop, secs: Math.round(A.t) };
}

// A fight resolved without playing it: odds from the player's weapon, health, fitness and numbers against the enemy's.
export function autoFight(rng, spec) {
  const p = spec.player, W = WEAPONS[p.gun], es = spec.enemies || [], cops = spec.cops ? spec.cops.n : 0;
  const mine = (W ? W.dmg * W.pellets * 0.6 / W.rate * 0.04 : 0.5) * (0.5 + (p.fit ?? 50) / 100) * (p.hp / 100) + (p.crewBonus || 0), theirs = es.reduce((a, e) => a + (e.hp || 70) / 100 * (0.7 + (e.skill ?? 0.5)), 0) + cops * 1.1;
  const odds = Math.max(0.05, Math.min(0.93, 0.5 + (mine - theirs) * 0.18)), won = rng.chance(odds), kills = { e: 0, cop: 0, civ: 0 }, dead = [], hurt = [];
  if (won) { for (const e of es) { dead.push(e.npcId); kills.e++; } kills.cop = 0; } else { for (const e of es) if (rng.chance(0.25)) { dead.push(e.npcId); kills.e++; } else if (rng.chance(0.5)) hurt.push(e.npcId); }
  const civ = Math.min(spec.civilians || 0, Math.round(es.length * (W && W.pellets > 1 ? 0.5 : 0.25) * rng.next() * 2));
  return { outcome: won ? 'won' : rng.chance(0.25) ? 'fled' : 'down', hp: won ? Math.round(p.hp * (0.3 + rng.next() * 0.6)) : 0, shots: 12, hits: 5, kills, civDead: Math.floor(civ / 2), civHurt: civ - Math.floor(civ / 2), dead: dead.filter(x => x != null), hurt: hurt.filter(x => x != null), ammoLeft: Math.max(0, (p.ammo || 0) - 12), copsKilled: 0, secs: 0, auto: true, odds };
}
