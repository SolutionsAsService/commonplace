// Dynasty: time skip, the player's death, heirs, handing over, long-run health of the town. node tools/scenario7.mjs
import { createSim, tick, snapshotHash } from '../src/sim.js';
import { skipTime, succeed, heirCandidates, lifeAction, freeHomes } from '../src/dynasty.js';
import { childrenOf } from '../src/family.js';
import { DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const adult = (s, a = 24, b = 40) => s.npcs.find(n => !n.isPlayer && !n.cast && n.age >= a && n.age <= b && n.home !== s.player.home);

{ // a skip
  const s = createSim(1842), ages = new Map(s.npcs.map(n => [n.id, n.age])), t0 = s.t;
  const r = skipTime(s, 365);
  ok(r.ok && s.t - t0 > 360 * DAY && s.t % DAY === 7 * 60, `a year skips in place and ends at 7 AM (${r.text})`);
  ok(s.npcs.filter(n => ages.has(n.id)).every(n => n.age === ages.get(n.id) + 1), 'everyone is a year older');
  ok(s.npcs.every(n => n.in === n.home.id && n.st === 'idle' && Math.min(...Object.values(n.needs)) >= 60), 'the town wakes at home, rested');
  ok(s.chronicle && s.chronicle.length >= 1 && s.events.some(e => /days? pass/.test(e.text)), `the chronicle has ${s.chronicle.length} entries`);
  for (let i = 0; i < 1440; i++) tick(s); ok(s.npcs.every(n => Number.isFinite(n.x) && Number.isFinite(n.y)), 'a normal day runs after a skip');
}
{ // forty years
  const s = createSim(1842), key = []; for (const n of s.npcs) if (n.job && ['Owner', 'Mayor', 'Chief', 'Doctor', 'Principal', 'Editor'].includes(n.job.role)) key.push(n.job.bid + ':' + n.job.role);
  const p0 = s.npcs.length; skipTime(s, 365 * 5); skipTime(s, 365 * 5); skipTime(s, 365 * 5); skipTime(s, 365 * 5); const pl = s.player;
  ok(!pl.dead || s.succession, 'the player either lives or is waiting for an heir');
  ok(s.npcs.length > p0 * 0.6 && s.npcs.length < p0 * 2.4, `forty years: ${s.stats.births} births, ${s.stats.deaths} deaths, ${p0} -> ${s.npcs.length}`);
  const per = new Map(); for (const n of s.npcs) { const k = n.home.id + ':' + (n.unit || ''); per.set(k, (per.get(k) || 0) + 1); }
  ok(Math.max(...per.values()) <= 9, `no home is overfull (largest household ${Math.max(...per.values())})`);
  ok(s.npcs.every(n => n.home && n.hh && n.hh.includes(n)), 'everyone is in their own household list');
  const held = new Set(s.npcs.filter(n => n.job).map(n => n.job.bid + ':' + n.job.role)); const lost = key.filter(k => !held.has(k)); ok(lost.length <= 1, `key roles are refilled as people retire or die (${lost.length} of ${key.length} unfilled: ${lost.join(',')})`);
  ok(s.chronicle.some(c => /leaves the family home/.test(c.text)), 'grown children leave home');
  ok(Object.values(s.couples).filter(c => c.stage === 'married').every(c => { const a = s.byId[c.a], b = s.byId[c.b]; return a.isPlayer || b.isPlayer || (a.home === b.home && a.unit === b.unit); }), 'married couples share a home');
  ok(s.npcs.every(n => n.age < 112), 'nobody is impossibly old'); ok(freeHomes(s).length >= 0 && s.npcs.filter(n => n.age >= 18 && n.age < 66 && n.role === 'Between jobs').length < s.npcs.length * 0.4, 'work still finds people');
}
{ // the player dies
  const s = createSim(1842), p = s.player, kid = adult(s, 26, 34); kid.parents = [p.id]; p.children = [kid.id]; kid.hh = kid.hh || [kid]; p.age = 95; p.money = 777; p.skills.writing = 80;
  skipTime(s, 3650 * 3); ok(p.dead && s.succession, `at 95 the player dies within a few years (${p.name}, age ${p.age})`);
  const t = s.t; tick(s); tick(s); ok(s.t === t, 'time waits for the choice of an heir');
  ok(!lifeAction(s, 'skip', 0, 30).ok && !succeed(s, 99999).ok, 'no skipping before choosing, and a bad choice is refused');
  p.money = 777; p.skills.writing = 80; const c = heirCandidates(s); ok(c.length >= 1 && c[0].n === kid && /Son|Daughter/.test(c[0].label), `the heir list starts with the child (${c.map(x => x.label).join(', ')})`);
  const r = succeed(s, kid.id); ok(r.ok && s.player === kid && kid.isPlayer && !p.isPlayer, `play passes to ${kid.name}`);
  ok(!s.npcs.includes(p) && p.alive === false && kid.money >= 777 && kid.skills.writing === 50, `the old player is gone; money and half the skill carry over (money $${kid.money}, writing ${kid.skills.writing})`);
  ok(s.line.length === 1 && s.generation === 2 && s.chronicle.some(x => /takes over/.test(x.text)), 'the line records two generations');
  for (let i = 0; i < 1440; i++) tick(s); ok(s.t > t && s.npcs.filter(n => n.isPlayer).length === 1, 'the new player lives a day; exactly one player');
}
{ // a child heir grows up first
  const s = createSim(1842), p = s.player, ch = s.npcs.find(n => !n.isPlayer && n.age >= 7 && n.age <= 10 && n.parents.length); p.age = 70;
  if (!ch) ok(false, 'found a child'); else {
    p.children = [ch.id]; ch.parents = [p.id]; p.dead = true; s.succession = { t: s.t }; const age0 = ch.age, r = succeed(s, ch.id);
    ok(r.ok && ch.age >= 18 && s.player === ch && /grew up/.test(r.text), `a child heir grows up first (${age0} -> ${ch.age})`);
  }
}
{ // no kin at all, and handing over while alive
  const s = createSim(1842), p = s.player; p.dead = true; p.children = []; p.spouse = null; p.hh = [p]; const c = heirCandidates(s); ok(c.length >= 1 && c.every(x => x.n.age >= 18), `with no family, townspeople can be chosen (${c.length})`);
  const t = createSim(1842), q = t.player, kid = adult(t, 26, 34); kid.parents = [q.id]; q.children = [kid.id]; q.age = 60; q.money = 1000;
  ok(!succeed(t, kid.id, true).ok === false, 'a 60-year-old can hand over to an adult child'); ok(t.player === kid && t.npcs.includes(q) && q.alive !== false && q.role === 'Retired' && kid.money >= 600 && q.money <= 400, 'the old player stays in town, retired, with 40% of the money');
  const u = createSim(1842), w = u.player; w.age = 40; ok(!succeed(u, adult(u).id, true).ok, 'you cannot hand over before 50');
}
{ // replay
  const mk = () => { const s = createSim(5); skipTime(s, 400); skipTime(s, 30); return s; };
  ok(snapshotHash(mk()) === snapshotHash(mk()), 'the same skips on the same seed replay the same');
}
process.exit(fails ? 1 : 0);
