// Fights in the world: the arena rules played on a window of the real town. node tools/scenario16.mjs
import { createSim, tick } from '../src/sim.js';
import { makeArena, stepArena } from '../src/arena.js';
import { crimeAction } from '../src/crime.js';
import { startEncounter, fightAction, sideMembers, arenaSpec } from '../src/guns.js';
import { buildLayout, TILE } from '../src/world_fight.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const mk = (seed = 1842) => { let s = createSim(seed, { size: 'small' }); while (!s.under) s = createSim(++seed, { size: 'small' }); const p = s.player; p.money = 9000; crimeAction(s, 'start'); p.in = null; const f = p.home.front; p.x = p.px = f.x + 0.5; p.y = p.py = f.y + 0.5; p.gun = { kind: 'pistol', ammo: 100 }; return { s, p }; };
{
  const { s, p } = mk(); const foes = sideMembers(s, 'rival').slice(0, 2).map(n => n.id); const enc = { kind: 'ambush', title: 'x', text: 'y', enemyIds: foes, civilians: 3, zone: null, id: 1 };
  const spec = arenaSpec(s, enc), L = buildLayout(s, spec);
  ok(L.w === 20 * TILE && L.h === 13 * TILE && L.walls.some(w => w.k === 'building') && L.spots.length > 60, `a window of the real town: ${L.walls.length} walls, ${L.spots.length} places to stand`);
  ok(L.ox >= 0 && L.oy >= 0 && L.ox + 20 <= s.world.W && L.oy + 13 <= s.world.H, 'inside the map'); ok(L.player[0] > 0 && L.player[0] < L.w && !L.walls.some(w => L.player[0] > w.x && L.player[0] < w.x + w.w && L.player[1] > w.y && L.player[1] < w.y + w.h), 'you start on open ground');
  ok(L.walls.filter(w => w.k === 'building').every(w => s.world.bldgs.some(b => b.id === w.bid)), 'walls are real buildings');
  spec.layout = L; const A = makeArena(5, spec); ok(A.inWorld && A.w === L.w && A.h === L.h, 'the arena takes the window as its field'); ok(A.units.filter(u => u.team === 'e').length === foes.length && A.units.every(u => u.x >= 0 && u.x <= A.w && u.y >= 0 && u.y <= A.h), 'enemies are placed inside it');
  ok(A.units.filter(u => u.team === 'e').every(u => !L.walls.some(w => u.x > w.x && u.x < w.x + w.w && u.y > w.y && u.y < w.y + w.h)), 'and never inside a building');
  let t = 0; while (!A.over && t < 80) { stepArena(A, {}, 1 / 30); t += 1 / 30; } ok(A.over && ['won', 'down', 'fled'].includes(A.over.outcome), `the fight runs to an end on the real streets (${A.over && A.over.outcome} after ${Math.round(t)}s)`);
  const res = A.over.result; ok(Array.isArray(res.civDeadIds) && Array.isArray(res.civHurtIds), 'the result names bystanders by person');
}
{ // real bystanders
  let named = 0, runs = 0; for (let i = 0; i < 12; i++) {
    const { s, p } = mk(1842 + i); const foes = sideMembers(s, 'rival').slice(0, 2).map(n => n.id); const crowd = s.npcs.filter(n => !n.isPlayer && !n.mob && !n.gang && !n.crew && n.age > 8).slice(0, 6); crowd.forEach((n, k) => { n.in = null; n.x = n.px = p.x + (k % 3) - 1; n.y = n.py = p.y + 1 + Math.floor(k / 3); });
    const enc = { kind: 'ambush', title: 'x', text: 'y', enemyIds: foes, civilians: 4, zone: null, id: 2 }, spec = arenaSpec(s, enc); spec.layout = buildLayout(s, spec); if (spec.layout.civs.length) named++;
    const A = makeArena(i + 1, spec); for (let k = 0; k < 600 && !A.over; k++) stepArena(A, { ax: A.player.x, ay: A.player.y - 100, fire: k % 3 === 0 }, 1 / 30); runs++;
  } ok(named >= 6, `real people nearby become the bystanders (${named} of ${runs} fights)`);
  const { s, p } = mk(); s.manualFights = true; const foes = sideMembers(s, 'rival').slice(0, 2).map(n => n.id), crowd = s.npcs.filter(n => !n.isPlayer && !n.mob && !n.gang && !n.crew && n.age > 8).slice(0, 2);
  startEncounter(s, { kind: 'ambush', title: 'x', text: 'y', enemyIds: foes, civilians: 2, zone: null }); const n0 = s.npcs.length; const r = fightAction(s, 'play', { outcome: 'won', hp: 60, kills: { e: 0, cop: 0, civ: 1 }, dead: [], hurt: [], civDead: 1, civHurt: 1, civDeadIds: [crowd[0].id, 987654], civHurtIds: [crowd[1].id], ammoLeft: 70 });
  ok(r.ok && crowd[0].alive === false && crowd[1].hurt > s.t && s.npcs.length === n0 - 1, 'a bystander hit in the street is that very person'); ok(s.cases.some(c => c.murder && s.facts[c.fact].killer === p.id), 'and the shooter is the culprit of that case');
  ok(fightAction(s, 'play', {}).ok === false, 'no fight, no result');
}
{ // where everyone ends up is part of the result
  const { s, p } = mk(); s.manualFights = true; const foes = sideMembers(s, 'rival').slice(0, 2); startEncounter(s, { kind: 'ambush', title: 'x', text: 'y', enemyIds: foes.map(n => n.id), civilians: 0, zone: null });
  const pos = { [foes[0].id]: [10.5, 12.25], [p.id]: [11, 13], [foes[1].id]: [9999, -5] }; fightAction(s, 'play', { outcome: 'fled', hp: 80, dead: [], hurt: [], positions: pos });
  ok(foes[0].alive === false || (foes[0].x === 10.5 && foes[0].y === 12.25), 'people end up where the fight left them'); ok(p.x === 11 && p.y === 13, 'including you'); ok(foes[1].alive === false || foes[1].x < 1000, 'a forged position outside the map is ignored');
  const mkr = () => { const { s, p } = mk(9); s.manualFights = true; const f = sideMembers(s, 'rival').slice(0, 2); startEncounter(s, { kind: 'ambush', title: 'x', text: 'y', enemyIds: f.map(n => n.id), civilians: 0, zone: null }); fightAction(s, 'play', { outcome: 'fled', hp: 70, dead: [], hurt: [], positions: { [f[0].id]: [12.5, 14.5], [p.id]: [13, 15] } }); for (let i = 0; i < 400; i++) tick(s); return s; };
  const a = mkr(), b = mkr(); ok(a.byId[sideMembers(a, 'rival')[0].id] && JSON.stringify([a.t, a.player.x, a.player.y]) === JSON.stringify([b.t, b.player.x, b.player.y]), 'a replay puts everyone in the same places');
}
process.exit(fails ? 1 : 0);
