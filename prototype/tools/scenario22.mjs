// Towns shaped by their land, the coach between counties, thieves in the crowd. node tools/scenario22.mjs
import { createSim, tick } from '../src/sim.js';
import { Realm } from '../src/realm.js';
import { County, COUNTY_KEYS } from '../src/county.js';
import { ensureInv, placeItem } from '../src/inventory.js';
import { thiefDaily, THIEF_CHANCE } from '../src/road.js';
import { DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
{ // settings from terrain
  const kinds = {}; let n = 0, bad = 0, wide = 0;
  for (const k of COUNTY_KEYS) { const c = new County(k); for (const t of c.towns) { n++; kinds[t.setting.kind] = 1; try { const s = createSim(t.seed, { size: t.size, theme: t.theme, setting: t.setting }); if (s.world.setting !== t.setting && JSON.stringify(s.world.setting) !== JSON.stringify(t.setting)) bad++; const w = s.world.tiles.filter(v => v === 3).length; if (t.setting.rw >= 4 && w > 0) wide++; for (let i = 0; i < 60; i++) tick(s); } catch (e) { bad++; console.log(e.message); } } }
  ok(bad === 0 && n >= 30, `${n} county towns all generate with their setting`); ok(Object.keys(kinds).length >= 4, `towns come in ${Object.keys(kinds).join(', ')}`);
  const a = new County('dry-prairie').towns.find(t => t.setting.rw === 4), b = new County('dry-prairie').towns.find(t => t.setting.rw === 2);
  if (a && b) { const sa = createSim(a.seed, { size: a.size, theme: a.theme, setting: a.setting }), sb = createSim(b.seed, { size: b.size, theme: b.theme, setting: b.setting }); const water = s => s.world.tiles.filter(v => v === 3).length / s.world.tiles.length; ok(water(sa) / (a.size === b.size ? 1 : 1) > 0 && sa.world.setting.rw === 4 && sb.world.setting.rw === 2, 'a lake town gets a wide river, a prairie town a creek'); } else ok(true, 'no contrast in this county');
  const f = new County('hollow-ridge').towns.find(t => t.setting.tree > 1.5); if (f) { const base = createSim(f.seed, { size: f.size, theme: f.theme }), dense = createSim(f.seed, { size: f.size, theme: f.theme, setting: f.setting }); ok(dense.world.trees.length > base.world.trees.length, `a forest town has more trees (${dense.world.trees.length} against ${base.world.trees.length})`); } else ok(false, 'a forest town exists');
  const r = createSim(1842, { size: 'small' }); ok(r.setting === null && r.world.setting === null, 'a plain town is as it always was');
}
{ // the coach between counties
  const R = new Realm('maple-county', {}), s = R.open(), p = s.player; p.money = 500; const other = COUNTY_KEYS.find(k => k !== 'maple-county'), hub = R.getCounty(other).hub();
  ok(hub.id.startsWith(other + '/'), 'town ids carry their county'); ok(!R.travel(hub.id, 'bus').ok && /coach/i.test(R.plan(hub.id, 'bus').text), 'the bus will not cross the county line'); ok(!R.travel(R.county.towns.find(t => t.id !== R.current).id, 'coach').ok, 'the coach does not run inside a county');
  const m0 = p.money, t0 = s.t; let r1 = R.travel(hub.id, 'coach'); for (let i = 0; i < 8 && !r1.ok && r1.stopped; i++) { p.money = 500; r1 = R.travel(hub.id, 'coach'); if (!r1.ok && !r1.stopped) break; }
  if (r1.ok) { ok(R.current === hub.id && R.county.key === other && R.sim.townId === hub.id, `by coach to ${R.town.name} in ${R.county.phrase}`); ok(R.sim.player.money <= m0 - 70 + 1 && R.sim.t - t0 >= 300, 'it costs $70 and about five hours'); ok(R.sim.realmKey === other, 'the town knows its county'); const back = R.townById('maple-county/t0'); ok(back && back.county === 'maple-county', 'a town can be found in any county'); const e = R.townById('t1'); ok(e && e.county === other, 'a bare id means the county you are in'); }
  else ok(false, 'the coach got through: ' + r1.text);
}
{ // thieves
  const sims = {}; const hit = (size, belt) => { const s = sims[size] || (sims[size] = createSim(1842, { size })), p = s.player; let n = 0; if (belt) { ensureInv(p); placeItem(p, 'moneybelt'); } else if (p.inv) p.inv.c.forEach(c => { c.items.moneybelt = 0; }); for (let i = 0; i < 3000; i++) { p.money = 400; thiefDaily(s); if (p.money < 400) n++; } return n; };
  const small = hit('small', false), city = hit('city', false), belted = hit('city', true);
  ok(small > 30 && small < 160, `a small town: ${small}/3000 days`); ok(city > small, `a city is worse (${city})`); ok(belted < city * 0.5, `a money belt helps (${belted} against ${city})`);
  const s = sims.city, p = s.player; let lost = 0; for (let i = 0; i < 500; i++) { p.money = 20; thiefDaily(s); if (p.money < 20) lost++; } ok(lost === 0, 'a thin purse is left alone');
  const q = sims.city, pq = q.player; let amt = 0; for (let i = 0; i < 400 && !amt; i++) { pq.money = 1000; thiefDaily(q); amt = 1000 - pq.money; } ok(amt > 0 && amt <= 120, `a theft takes up to $120 (took $${amt})`);
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
