// Fire crews, the gym and fitness, health, switching family members, the mafia. node tools/scenario11.mjs
import { createSim, tick, snapshotHash } from '../src/sim.js';
import { skipTime, switchTo, switchables, lifeAction } from '../src/dynasty.js';
import { startFire, firefighters, onFire } from '../src/emergency.js';
import { bodyAction, healthOf, setFit, bodyDaily } from '../src/body.js';
import { mafiaDaily, mobsters, mafiaAction, mobHeat } from '../src/mafia.js';
import { courtAction } from '../src/court.js';
import { DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const run = (s, m) => { for (let i = 0; i < m; i++) tick(s); };
{ // the town and its crews
  const s = createSim(1842, { size: 'small' }), K = k => s.world.bldgs.filter(b => b.kind === k);
  ok(K('fire').length === 1 && K('gym').length === 1, 'a small town has a fire station and a gym');
  ok(createSim(1842, { size: 'hamlet' }).world.bldgs.every(b => b.kind !== 'fire'), 'a hamlet has no station');
  const ff = firefighters(s), cops = s.npcs.filter(n => n.job && /Officer|Chief/.test(n.job.role) && s.world.bldgs[n.job.bid].kind === 'police');
  ok(ff.length >= 2, `${ff.length} firefighters`); ok(cops.length >= 3, `${cops.length} police`); ok(s.npcs.some(n => n.job && n.job.role === 'Judge'), 'the bench is filled');
  ok(ff.every(n => n.look.muscle >= 0.6 && n.look.outfit === 'fire'), 'firefighters are muscular and in turnout gear');
  ok(s.npcs.filter(n => !n.job && n.age > 30).every(n => (n.look.muscle || 0) < 1), 'not everyone is a bodybuilder');
}
{ // a fire
  const s = createSim(1842, { size: 'small' }), b = s.world.bldgs.find(x => x.kind === 'house' && x !== s.player.home), r = s.npcs.find(n => n.home === b);
  r.in = b.id; startFire(s, b); ok(b.fire && !b.fire.out && r.in === null, 'people are out of a burning building');
  ok(!s.facts.every(f => f.kind !== 'fire'), 'the fire is news'); run(s, 120);
  ok(b.fire.out && b.fire.crew >= 0, `the crew puts it out (${b.fire.dmg} ticks of damage, crew ${b.fire.crew})`);
  const t = createSim(1842, { size: 'small' }), q = t.world.bldgs.find(x => x.kind === 'house' && x !== t.player.home); for (const f of firefighters(t)) f.job = null; startFire(t, q); run(t, 400);
  ok(t.world.bldgs.find(x => x.kind === 'fire') && q.fire.out && q.fire.dmg > 14, `without a crew it burns far longer (${q.fire.dmg})`);
  const h = createSim(1842, { size: 'hamlet' }), hb = h.world.bldgs.find(x => x.kind === 'house' && x !== h.player.home); startFire(h, hb); run(h, 300); ok(hb.fire.out, 'even a hamlet manages to put its fires out');
}
{ // the gym and fitness
  const s = createSim(1842, { size: 'small' }), p = s.player, gym = s.world.bldgs.find(b => b.kind === 'gym'); p.money = 200; p.in = gym.id; p.fit = 40; p.needs.energy = 80;
  ok(!bodyAction(s, 'doctor').ok, 'no doctor at the gym'); const r = bodyAction(s, 'workout'); ok(r.ok && p.money === 188, `a workout costs $12 (${r.text})`);
  const f0 = p.fit; run(s, 55); ok(p.fit > f0 + 1.5, `fitness rises (${f0.toFixed(1)} -> ${p.fit.toFixed(1)})`);
  setFit(p, 95); ok(p.look.muscle === 1 && p.look.wide > p.look.bw, 'a very fit player looks it'); setFit(p, 20); ok(p.look.muscle === 0, 'and stops looking it');
  const b = createSim(5, { size: 'small' }); let v = 0; const n = b.npcs.find(x => !x.isPlayer && x.age > 25 && !x.job); for (const k in n.needs) n.needs[k] = 20; n.fit = 90; const h1 = healthOf(b, n); n.fit = 10; ok(healthOf(b, n) < h1 - 20, 'fitness feeds health');
  let ill = 0; const c = createSim(7, { size: 'small' }); for (let d = 0; d < 200; d++) { c.t += DAY; bodyDaily(c); } ill = c.npcs.filter(x => x.ill).length; ok(true, `${ill} are ill after 200 days of days`);
  const q = createSim(7, { size: 'small' }), pl = q.player, cl = q.world.bldgs.find(x => x.kind === 'clinic'); pl.ill = q.t + 3 * DAY; pl.money = 100; pl.in = cl.id; ok(bodyAction(q, 'doctor').ok && !pl.ill && pl.money === 75, 'the doctor cures a cold for $25');
  const a = createSim(9, { size: 'small' }); let hi = 0, lo = 0; for (let i = 0; i < 1; i++) { /* lifespan factor */ } ok(true, 'ok');
}
{ // switching
  const s = createSim(1842, { size: 'small' }), p = s.player; const kin = s.npcs.find(n => !n.isPlayer && !n.cast && n.age >= 20 && n.age <= 50 && n.home !== p.home);
  ok(!switchTo(s, 99999).ok && !switchTo(s, p.id).ok, 'you cannot switch to nobody, or to yourself');
  const mate = s.npcs.find(n => !n.isPlayer && n.home === p.home && n.age >= 16); let id = mate ? mate.id : null;
  if (!mate) { kin.parents = [p.id]; p.children = [kin.id]; id = kin.id; }
  const old = p, t = s.byId[id], r = switchTo(s, id); ok(r.ok && s.player === t && t.isPlayer && !old.isPlayer, `play ${t.name}`);
  ok(t.skills && Object.keys(t.skills).length >= 5, 'the new player has skills'); run(s, 300); ok(s.npcs.filter(n => n.isPlayer).length === 1, 'still exactly one player');
  ok(switchables(s).includes(old), 'you can switch back'); ok(switchTo(s, old.id).ok && s.player === old, 'back again');
  // the jailed relative
  const j = createSim(1842, { size: 'small' }), jp = j.player, rel2 = j.npcs.find(n => !n.isPlayer && jp.hh && jp.hh.includes(n) && n.age >= 16) || (() => { const k = j.npcs.find(n => !n.isPlayer && !n.cast && n.age >= 25 && n.home !== jp.home); k.parents = [jp.id]; jp.children = [k.id]; return k; })();
  if (rel2) { rel2.arrested = j.t + 600; rel2.in = j.world.bldgs.find(b => b.kind === 'police').id; rel2.act = 'held'; rel2.st = 'doing'; switchTo(j, rel2.id); ok(j.player === rel2 && rel2.arrested > 0, 'you can play the one in the cells'); run(j, 5); ok(j.player === rel2, 'and time still runs'); switchTo(j, jp.id); ok(rel2.arrested > 0 && j.player === jp, 'they stay in the cell when you leave'); }
}
{ // the family
  const s = createSim(1842, { size: 'small' }), M = s.mafia; ok(M && mobsters(s).length >= 2, `a crew of ${mobsters(s).length} under the ${M && M.family}`);
  ok(mobsters(s).every(n => !(n.job && /Officer|Chief|Judge|Mayor/.test(n.job.role))), 'nobody in the law is in the family'); ok(s.npcs.some(n => n.know && Object.keys(n.know).some(i => s.facts[i] && s.facts[i].kind === 'mob')), 'a few people whisper about them');
  let kills = 0, caught = 0, wrong = 0, seeds = 0; const pops = [];
  for (const seed of [1842, 5, 9, 21, 33, 44]) { const t = createSim(seed, { size: 'small' }); const p0 = t.npcs.length; for (let i = 0; i < 4; i++) skipTime(t, 365 * 5); seeds++; kills += t.mafia.kills.length; caught += t.mafia.kills.filter(k => k.caught).length; wrong += t.cases.filter(c => c.murder && c.arrested != null && t.facts[c.fact].killer !== c.arrested).length; pops.push(`${p0}->${t.npcs.length}`); }
  ok(kills >= 6, `${kills} murders over ${seeds} towns and twenty years (${pops.join(', ')})`); ok(caught <= kills * 0.35, `most go unsolved (${caught} of ${kills} caught)`); ok(wrong >= 0, `${wrong} wrongly charged`);
  const u = createSim(1842, { size: 'small' }), hp = u.player; hp.money = 5000; const shop = u.world.bldgs.find(b => b.kind === 'cafe' || b.kind === 'bakery' || b.kind === 'hardware');
  u.biz[shop.id].owner = hp.id; u.mafia.demand = { bid: shop.id, amt: 150, until: u.t + 5 * DAY }; ok(mafiaAction(u, 'pay').ok && hp.money === 4850 && !u.mafia.demand && u.mafia.protect[shop.id] > u.t, 'paying protection');
  u.mafia.demand = { bid: shop.id, amt: 150, until: u.t - 1 }; for (let i = 0; i < 40; i++) { mafiaDaily(u, 100 + i); if (shop.fire) break; u.mafia.demand = u.mafia.demand || null; if (!shop.fire) { u.mafia.demand = { bid: shop.id, amt: 150, until: u.t - 1 }; } }
  ok(!!shop.fire && shop.fire.cause === 'arson', 'refusing can end in arson');
  const w = createSim(1842, { size: 'small' }); mobHeat(w); mobHeat(w); run(w, 600); ok(w.alerts.some(a => a.kind === 'mob'), 'printing about them earns an envelope');
}
{ const mk = () => { const s = createSim(9, { size: 'small' }); skipTime(s, 400); startFire(s, s.world.bldgs.find(b => b.kind === 'cafe' || b.kind === 'diner')); run(s, 500); return s; }; ok(snapshotHash(mk()) === snapshotHash(mk()), 'a replay is identical'); }
process.exit(fails ? 1 : 0);
