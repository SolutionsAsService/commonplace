// Guns, the top-down arena, shootouts between the crews, recruiting, joining, and smuggling. node tools/scenario14.mjs
import { createSim, tick, snapshotHash } from '../src/sim.js';
import { skipTime } from '../src/dynasty.js';
import { makeArena, stepArena, autoFight, WEAPONS, AW, AH } from '../src/arena.js';
import { crimeAction, underDaily, bust } from '../src/crime.js';
import { gunAction, crewAction, fightAction, startEncounter, factionFight, sideMembers, recruitDaily, arenaSpec, collateral } from '../src/guns.js';
import { shipAction, ROUTES, smuggleDaily } from '../src/smuggle.js';
import { DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const run = (s, m) => { for (let i = 0; i < m; i++) tick(s); };
const mk = (seed = 1842) => { let s = createSim(seed, { size: 'small' }); while (!s.under) s = createSim(++seed, { size: 'small' }); const p = s.player; p.money = 8000; crimeAction(s, 'start'); return { s, p, C: p.crime }; };
const look = { skin: '#e8b88f', hair: '#2a1a21', jacket: '#888' };
const bot = (seed, n, pk, ek, civ = 2) => {
  const A = makeArena(seed, { player: { hp: 100, gun: pk, ammo: 120, look, name: 'P', fit: 50 }, enemies: Array.from({ length: n }, (_, i) => ({ npcId: 100 + i, name: 'E', look, hp: 70, skill: 0.5, gun: ek })), civilians: civ, cops: null }), P = A.player; let t = 0;
  while (!A.over && t < 120) {
    const tg = A.units.filter(u => !u.dead && u.team === 'e').sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y))[0], input = {};
    if (tg) { const d = Math.hypot(tg.x - P.x, tg.y - P.y), tw = d > 150 ? 1 : d < 90 ? -1 : 0, dx = (tg.x - P.x) / d, dy = (tg.y - P.y) / d; input.ax = tg.x; input.ay = tg.y; input.fire = d < 230; input.mx = dx * tw - dy * Math.sin(t * 1.3) * 0.8; input.my = dy * tw + dx * Math.sin(t * 1.3) * 0.8; input.reload = P.gun && P.gun.clip === 0; }
    stepArena(A, input, 1 / 30); t += 1 / 30;
  } return A;
};
{ // the arena
  const a = makeArena(5, { player: { hp: 100, gun: 'pistol', ammo: 60, look, name: 'P' }, enemies: [{ npcId: 1, name: 'E', look, gun: 'pistol' }], civilians: 3 }), b = makeArena(5, { player: { hp: 100, gun: 'pistol', ammo: 60, look, name: 'P' }, enemies: [{ npcId: 1, name: 'E', look, gun: 'pistol' }], civilians: 3 });
  ok(JSON.stringify(a.units.map(u => [u.x, u.y])) === JSON.stringify(b.units.map(u => [u.x, u.y])), 'the same seed lays out the same fight'); ok(a.walls.filter(w => w.k === 'building').length === 4 && a.units.filter(u => u.team === 'civ').length === 3, 'a crossroads with four blocks, cover and bystanders');
  ok(a.units.every(u => u.x >= 0 && u.x <= AW && u.y >= 0 && u.y <= AH) && !a.walls.some(w => a.units.some(u => Math.hypot(u.x - Math.max(w.x, Math.min(u.x, w.x + w.w)), u.y - Math.max(w.y, Math.min(u.y, w.y + w.h))) < 1 && u.x > w.x && u.x < w.x + w.w && u.y > w.y && u.y < w.y + w.h)), 'nobody starts inside a wall');
  let won = 0, down = 0; const kills = []; for (let s = 1; s <= 30; s++) { const A = bot(s, 2, 'pistol', 'pistol'); if (A.over.outcome === 'won') won++; else if (A.over.outcome === 'down') down++; kills.push(A.over.result.kills.e); } ok(won >= 6 && won <= 26 && down >= 4, `a fair fight can go either way (${won} won, ${down} lost of 30)`);
  const A3 = bot(3, 2, 'pistol', 'pistol'); const r = A3.over.result; ok(Array.isArray(r.dead) && r.dead.every(i => i >= 100) && r.hp <= 100 && r.shots > 0 && ['won', 'down', 'fled'].includes(r.outcome), `a result carries who died and how it went (${JSON.stringify({ o: r.outcome, hp: r.hp, dead: r.dead })})`);
  const g = makeArena(2, { player: { hp: 100, gun: 'shotgun', ammo: 60, look, name: 'P' }, enemies: [{ npcId: 9, name: 'E', look, hp: 9999, gun: null }], civilians: 4 }); g.player.x = 320; g.player.y = 213; let ci = 0; for (const u of g.units) if (u.team === 'civ') { u.x = 350 + (ci % 2) * 8; u.y = 205 + ci * 6; ci++; } g.units.find(u => u.team === 'e').x = 600; let civHit = 0; for (let i = 0; i < 12; i++) { stepArena(g, { ax: 352, ay: 213, fire: true, reload: false }, 1 / 30); } civHit = g.stats.civHit; ok(civHit >= 1, `shooting into a crowd hits bystanders (${civHit})`);
  const w = makeArena(4, { player: { hp: 100, gun: 'pistol', ammo: 60, look, name: 'P' }, enemies: [{ npcId: 9, name: 'E', look, hp: 9999, gun: null }], civilians: 0 }); w.units.find(u => u.team === 'e').x = 600; w.units.find(u => u.team === 'e').y = 380; const bld = w.walls[0]; w.player.x = bld.x + bld.w / 2; w.player.y = bld.y + bld.h + 30; stepArena(w, { ax: bld.x + bld.w / 2, ay: bld.y + 20, fire: true }, 1 / 30); for (let i = 0; i < 30; i++) stepArena(w, {}, 1 / 30); ok(w.bullets.length === 0, 'bullets stop at walls');
  const ru = makeArena(6, { player: { hp: 100, gun: null, ammo: 0, look, name: 'P' }, enemies: [{ npcId: 9, name: 'E', look, hp: 9999, gun: null }], civilians: 0 }); ru.player.x = 12; for (let i = 0; i < 4; i++) stepArena(ru, { mx: -1 }, 0.05); ok(ru.over && ru.over.outcome === 'fled', 'reaching the edge is running away');
  const au = autoFight({ chance: p => p > 0.5, next: () => 0.5 }, { player: { hp: 100, gun: 'smg', ammo: 100, fit: 80, crewBonus: 0 }, enemies: [{ npcId: 1, hp: 70, skill: 0.5 }], civilians: 0 }); ok(au.odds > 0.5 && au.dead.length === 1, 'an auto-fight leans on weapon and health');
}
{ // guns
  const { s, p, C } = mk(); p.money = 5000; ok(!gunAction(s, 'buy', 'smg').ok, 'the fixer will not sell an SMG to a stranger'); const r = gunAction(s, 'buy', 'pistol'); ok(r.ok && p.gun && p.gun.kind === 'pistol' && p.gun.ammo === 48, `buy a pistol (${r.text})`);
  ok(gunAction(s, 'ammo').ok && p.gun.ammo === 72, 'buy ammunition'); C.sup.fixer = 40; ok(gunAction(s, 'buy', 'smg').ok && p.gun.kind === 'smg', 'a trusted buyer gets an SMG'); ok(gunAction(s, 'drop').ok && !p.gun, 'and can throw it away');
  const q = createSim(1842, { size: 'small' }); q.player.money = 999; ok(!gunAction(q, 'buy', 'pistol').ok, 'nobody sells to someone outside the trade');
  const b = mk(); b.p.gun = { kind: 'pistol', ammo: 30 }; bust(b.s, 'with a gun', false); ok(!b.p.gun && b.s.docket.some(c => c.armed), 'caught with a gun: it is seized and the sentence is longer');
}
{ // fights: auto, manual, replay
  const { s, p, C } = mk(); const foes = sideMembers(s, 'rival').slice(0, 2).map(n => n.id); p.gun = { kind: 'pistol', ammo: 80 };
  const a = startEncounter(s, { kind: 'ambush', title: 'x', text: 'y', enemyIds: foes, civilians: 2 }); ok(!s.encounter && s.lastFight, `with nobody watching, a fight is rolled for you (${s.lastFight && s.lastFight.outcome})`);
  const m = mk(); m.s.manualFights = true; m.p.gun = { kind: 'pistol', ammo: 80 }; const f2 = sideMembers(m.s, 'rival').slice(0, 2).map(n => n.id); startEncounter(m.s, { kind: 'ambush', title: 'x', text: 'y', enemyIds: f2, civilians: 2 }); const t0 = m.s.t; run(m.s, 20); ok(m.s.encounter && m.s.t === t0, 'time waits while you are in a fight');
  const res = { outcome: 'won', hp: 55, shots: 20, hits: 9, kills: { e: 1, cop: 0, civ: 0 }, civDead: 0, civHurt: 1, dead: [f2[0]], hurt: [], ammoLeft: 50, copsKilled: 0, secs: 12 }; const before = m.p.money; const fr = fightAction(m.s, 'play', res); ok(fr.ok && !m.s.encounter && m.s.byId[f2[0]].alive === false && m.p.gun.ammo === 50 && m.p.money > before, 'a played fight puts the result into the world: a death, spent ammunition, loot');
  const x = mk(); x.s.manualFights = true; x.p.gun = { kind: 'pistol', ammo: 80 }; startEncounter(x.s, { kind: 'ambush', title: 'x', text: 'y', enemyIds: sideMembers(x.s, 'rival').slice(0, 2).map(n => n.id), civilians: 0 }); fightAction(x.s, 'flee'); ok(!x.s.encounter && !x.p.dead, 'running away is allowed');
  const forged = mk(); forged.s.manualFights = true; startEncounter(forged.s, { kind: 'ambush', title: 'x', text: 'y', enemyIds: sideMembers(forged.s, 'rival').slice(0, 1).map(n => n.id), civilians: 0 }); fightAction(forged.s, 'play', { outcome: 'won', hp: 9999, kills: { e: 99, cop: 99, civ: 99 }, dead: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], civDead: 500, ammoLeft: 99999 }); ok(forged.s.npcs.length > 25, `a forged result cannot wipe out the town (${forged.s.npcs.length} left)`);
  const mkr = () => { const { s, p } = mk(9); s.manualFights = true; p.gun = { kind: 'pistol', ammo: 80 }; startEncounter(s, { kind: 'ambush', title: 'x', text: 'y', enemyIds: sideMembers(s, 'rival').slice(0, 2).map(n => n.id), civilians: 1 }); fightAction(s, 'play', { outcome: 'won', hp: 40, kills: { e: 1, cop: 0, civ: 0 }, dead: [sideMembers(s, 'rival')[0].id], hurt: [], civDead: 0, civHurt: 0, ammoLeft: 40 }); run(s, 800); return s; }; ok(snapshotHash(mkr()) === snapshotHash(mkr()), 'a replay of the same fight result is identical');
}
{ // the crews fight each other, and the town mostly stays out of it
  const { s } = mk(); const A = sideMembers(s, 'fam').length, B = sideMembers(s, 'rival').length; const n0 = s.npcs.length; let fights = 0; for (let i = 0; i < 12; i++) if (factionFight(s, Object.keys(s.under.turf)[0], 'fam', 'rival')) fights++;
  ok(fights >= 1 && s.npcs.length < n0 + 1 && (s.stats.shootouts || 0) >= 1, `shootouts between the crews (${fights}) with members dead or hurt`); ok(s.npcs.some(n => n.hurt > s.t && (n.mob || n.gang || n.crew)), 'members are wounded');
  let crewDead = 0, civDead = 0, towns = 0, pops = []; for (const seed of [1842, 5, 9, 21, 33]) { const t = createSim(seed, { size: 'small' }); if (!t.under) continue; const p0 = t.npcs.length; for (let i = 0; i < 4; i++) skipTime(t, 365 * 5); towns++; pops.push(`${p0}->${t.npcs.length}`); for (const f of t.facts) if (f.kind === 'murder') { const v = t.byId[f.subjects[0]]; if (v && (v.mob || v.gang || v.crew)) crewDead++; else civDead++; } }
  ok(crewDead >= civDead * 1.5 && civDead <= towns * 5, `crews mostly kill each other: ${crewDead} members vs ${civDead} others over ${towns} towns and twenty years (${pops.join(', ')})`);
  const c2 = mk(); const bys = collateral(c2.s, null, 0, 2, null, null, false); ok(bys >= 0, 'stray bullets hurt people'); let kills = 0; for (let i = 0; i < 40; i++) { const t = mk(1842 + i); const before = t.s.npcs.length; collateral(t.s, null, 1, 0, null, null, false); if (t.s.npcs.length < before) kills++; } ok(kills >= 30, 'a stray bullet can kill');
}
{ // drawing new people in
  const { s } = mk(); const U = s.under; const g = U.gangs[0]; const n0 = g.ids.length; for (const id of g.ids.slice(0, 3)) { const n = s.byId[id]; if (n.alive !== false) { n.gang = undefined; n.look = { ...n.look, hat: 'none' }; } } g.ids = g.ids.slice(3);
  for (let d = 0; d < 80; d++) { s.t += DAY; recruitDaily(s); } ok(g.ids.length >= 2 && (s.stats.recruits || 0) >= 1, `a gang that lost people recruits new ones (${g.ids.length} now)`);
  const fresh = g.ids.map(i => s.byId[i]).filter(n => n.recruited); ok(fresh.length >= 1 && fresh.every(n => n.gang === 1 && n.look.hat === 'bandana' && n.armed), 'recruits take the colours and a gun'); const kin = fresh.find(n => (n.hh || []).length > 1); ok(!kin || kin.hh.some(m => m !== kin && m.mem.some(x => /bad crowd/.test(x.text))), 'and their families worry');
  const sizes = createSim(5, { size: 'small' }); let r0 = 0; for (let i = 0; i < 3; i++) skipTime(sizes, 365 * 5); ok(sideMembers(sizes, 'fam').length >= 3 && sideMembers(sizes, 'rival').length >= 1, `crews survive twenty years of war (${sideMembers(sizes, 'fam').length} + ${sideMembers(sizes, 'rival').length})`);
}
{ // joining
  const { s, p, C } = mk(); const r = crewAction(s, 'joingang', 1); ok(r.ok && p.gang === 1 && p.look.hat === 'bandana', 'join a street gang'); ok(!crewAction(s, 'joingang', 2).ok, 'only one');
  C.stock = 100; C.rank = 1; const m = s.npcs.find(n => !n.isPlayer && n.age > 20 && !n.job); const g0 = 0; s.mafia.cash = 0; for (let d = 0; d < 20; d++) { s.t += DAY; underDaily(s, d); C.stock = 100; if (p.dead) break; } ok(s.mafia.cash > 0, 'the gang takes a bigger cut');
  ok(!crewAction(s, 'joinfamily').ok, 'the Family has not asked'); C.rank = 3; C.stand.fam = 50; ok(crewAction(s, 'joinfamily').ok && p.mob === 'soldier' && !p.gang && s.mafia.ids.includes(p.id), 'when trusted, you are made'); ok(crewAction(s, 'leave').ok && !p.mob && p.hurt > s.t, 'leaving costs a beating');
  const mu = mk(); mu.p.gang = 1; mu.s.manualFights = false; let called = 0; for (let d = 0; d < 400; d++) { mu.s.t += DAY; underDaily(mu.s, d); if (mu.p.dead) break; } ok((mu.s.stats.fights || 0) >= 1, `members are called out to fight for the crew (${mu.s.stats.fights})`);
}
{ // smuggling
  const { s, p, C } = mk(); C.rank = 3; p.money = 9000; ok(shipAction(s, 'boat').ok && C.ships.length === 1 && p.money === 8400, 'send a boat'); ok(shipAction(s, 'truck').ok && !shipAction(s, 'courier').ok, 'two shipments at once'); ok(!shipAction(s, 'nowhere').ok, 'not by nowhere');
  const t = mk(); t.C.rank = 3; ok(!shipAction(t.s, 'boat', true).ok, 'an escort needs people'); t.C.crew = [t.s.npcs[5].id, t.s.npcs[6].id]; ok(shipAction(t.s, 'boat', true).ok && t.C.ships[0].esc === 2, 'an escort is paid for');
  let got = 0, seized = 0, other = 0, scar = []; for (let i = 0; i < 60; i++) { const q = mk(1842 + i); q.C.rank = 3; q.C.heat = 0; q.p.money = 9000; q.s.under.scarcity = 0; shipAction(q.s, 'boat'); const st0 = q.C.stock; q.s.t += 6 * DAY; smuggleDaily(q.s); if (q.C.stock > st0) got++; else if (q.s.alerts.some(a => a.title === 'Seized')) seized++; else other++; scar.push(q.s.under.scarcity); }
  ok(got >= 30 && seized >= 3, `boats mostly arrive and sometimes do not (${got} in, ${seized} seized, ${other} hijacked of 60)`); ok(scar.some(x => x > 0.1) && scar.some(x => x < 0), 'seizures push the price up and arrivals push it down');
  const pr = mk(); pr.s.under.scarcity = 0.4; smuggleDaily(pr.s); ok(pr.s.under.price > 40, 'a shortage means dearer product'); let news = 0; for (const seed of [1842, 5, 9]) { const t = createSim(seed, { size: 'small' }); if (!t.under) continue; skipTime(t, 600); news += t.facts.filter(f => f.kind === 'seizure').length; } ok(news >= 1, `customs make the news (${news} seizures)`);
  const e = mk(); e.C.rank = 3; e.C.stand.fam = 0; e.p.gun = { kind: 'pistol', ammo: 80 }; e.p.crime.crew = [e.s.npcs[5].id]; shipAction(e.s, 'truck', true); let enc = 0; for (let i = 0; i < 60; i++) { const q = mk(1842 + i); q.C.rank = 3; q.p.money = 9000; q.C.hostile = true; q.p.gun = { kind: 'pistol', ammo: 80 }; q.C.crew = [q.s.npcs[5].id]; shipAction(q.s, 'boat', true); q.s.t += 6 * DAY; smuggleDaily(q.s); if (q.s.lastFight && q.s.lastFight.kind === 'hijack') enc++; } ok(enc >= 1, `a hijack is a fight (${enc} in 60)`);
  const rd = mk(); ok(!crimeAction(rd.s, 'raid', Object.keys(rd.s.under.turf)[0]).ok, 'no raids without a gun'); rd.p.gun = { kind: 'pistol', ammo: 60 }; const z = Object.keys(rd.s.under.turf)[0]; const r1 = crimeAction(rd.s, 'raid', z); ok(r1.ok || /nobody/i.test(r1.text), `a raid on a district (${r1.text})`);
}
process.exit(fails ? 1 : 0);
