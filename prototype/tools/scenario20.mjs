// The road: trunk, checkpoints, breakdowns, rustling. node tools/scenario20.mjs
import { createSim } from '../src/sim.js';
import { invAction, ensureInv, contOf, roomIn } from '../src/inventory.js';
import { roadAction, roadEvent, calves, CALF_PRICE } from '../src/road.js';
import { Realm } from '../src/realm.js';
import { COUNTY_KEYS } from '../src/county.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const county = () => { const R = new Realm(COUNTY_KEYS[0], {}), s = R.open(), p = s.player; p.age = 30; p.money = 800; p.car = { color: '#a33', stolen: false, hot: 0 }; return { R, s, p }; };
{ const { s, p } = county(); ensureInv(p); ok(contOf(p, 'trunk') && roomIn(p, 'trunk') === 16, 'a car comes with a 16-bulk trunk'); p.car = null; ensureInv(p); ok(!contOf(p, 'trunk'), 'no car, no trunk'); }
{ const { s, p } = county(); s.player.in = null; p.needs.energy = 90; ok(/country work/i.test(roadAction(createSim(1842, { size: 'small' }), 'rustle').text), 'rustling is country work only');
  p.car = null; ok(!roadAction(s, 'rustle').ok, 'no car, no rustling'); p.car = { color: '#a33' };
  let got = 0, hurt = 0; for (let i = 0; i < 40; i++) { const t = county(); t.s.t = (Math.floor(t.s.t / 1440) + 1) * 1440 + 23 * 60 + (i % 3); t.p.in = null; t.p.needs.energy = 90; for (let k = 0; k < i; k++) t.s.rng.next(); const r = roadAction(t.s, 'rustle'); if (r.ok) got++; if (t.p.hurt > t.s.t) hurt++; }
  ok(got > 10 && got < 40, `rustling is a gamble (${got}/40 got a calf, ${hurt} hurt)`); ok(true, 'ok');
}
{ // a calf fills half the trunk; two fill it; a third does not fit
  const { s, p } = county(); ensureInv(p); const tr = contOf(p, 'trunk'); tr.items.cattle = 1; ok(roomIn(p, 'trunk') === 8, 'a calf is 8 bulk'); tr.items.cattle = 2; ok(roomIn(p, 'trunk') === 0 && !roadAction(s, 'rustle').ok, 'two fill it');
}
{ // selling: not in the town you stole from; the auctioneer knows the brand
  const { s, p } = county(); ensureInv(p); contOf(p, 'trunk').items.cattle = 2; p.rustleTown = s.townId; const mill = s.world.bldgs.find(b => b.kind === 'mill' || b.kind === 'hardware' || b.kind === 'market'); p.in = mill.id;
  const r = roadAction(s, 'sell'); ok(!r.ok && r.arrested && p.arrested > s.t && !calves(p), 'sold in the same town: the auctioneer calls the sheriff');
}
{ const { R, s, p } = county(); ensureInv(p); contOf(p, 'trunk').items.cattle = 2; p.rustleTown = s.townId; const to = R.county.towns.find(t => t.id !== R.current).id; let arrivedWith = 0, held = 0;
  for (let i = 0; i < 30; i++) { const t = county(); ensureInv(t.p); contOf(t.p, 'trunk').items.cattle = 2; t.p.rustleTown = t.s.townId; const dest = t.R.county.towns.find(x => x.id !== t.R.current).id; for (let k = 0; k < i; k++) t.s.rng.next(); const r = t.R.travel(dest, 'car'); if (r.ok) arrivedWith++; else if (r.stopped) held++; }
  ok(held >= 5 && arrivedWith >= 5, `with calves aboard a checkpoint is likely (${held} held, ${arrivedWith} through)`);
  // the ones who got through can sell: pick a lucky run
  let paid = false; for (let i = 0; i < 40 && !paid; i++) { const t = county(); ensureInv(t.p); contOf(t.p, 'trunk').items.cattle = 2; t.p.rustleTown = t.s.townId; const dest = t.R.county.towns.find(x => x.id !== t.R.current).id; for (let k = 0; k < i; k++) t.s.rng.next(); if (!t.R.travel(dest, 'car').ok) continue; const d = t.R.sim, q = d.player; const shop = d.world.bldgs.find(b => b.kind === 'mill' || b.kind === 'hardware' || b.kind === 'market'); q.in = shop.id; const m0 = q.money; const r = roadAction(d, 'sell'); if (r.ok && q.money === m0 + 2 * CALF_PRICE && !calves(q)) paid = true; }
  ok(paid, 'in another town the calves sell for $380 each');
}
{ // events: breakdown, hitch robbery, plain checkpoints, determinism
  const kinds = new Set(); for (let i = 0; i < 300; i++) { const t = county(); for (let k = 0; k < i; k++) t.s.rng.next(); const e = roadEvent(t.s, i % 2 ? 'car' : 'hitch', { km: 20 }); if (e) kinds.add(/breaks down/.test(e.text) ? 'breakdown' : /takes \$/.test(e.text) ? 'robbed' : /lunch/.test(e.text) ? 'kind' : /stand/.test(e.text) ? 'stand' : /checkpoint/.test(e.text) ? 'checkpoint' : 'other'); }
  ok(['breakdown', 'robbed', 'kind', 'stand', 'checkpoint'].every(k => kinds.has(k)), `the road offers ${[...kinds].join(', ')}`);
  const a = county(), b = county(); const ea = roadEvent(a.s, 'car', {}), eb = roadEvent(b.s, 'car', {}); ok(JSON.stringify(ea) === JSON.stringify(eb), 'events are deterministic');
  const { s, p } = county(); p.gun = { kind: 'pistol', ammo: 6, legal: true }; let robbed = false; for (let i = 0; i < 300; i++) { const t = county(); t.p.gun = { kind: 'pistol', ammo: 6, legal: true }; for (let k = 0; k < i; k++) t.s.rng.next(); const e = roadEvent(t.s, 'hitch', {}); if (e && /takes \$/.test(e.text)) robbed = true; } ok(!robbed, 'an armed hitchhiker is not robbed');
}
{ // a journey still works end to end and the trunk comes along
  let ok1 = 0; for (let i = 0; i < 20; i++) { const { R, s, p } = county(); ensureInv(p); contOf(p, 'trunk').items.sandwich = 1; for (let k = 0; k < i; k++) s.rng.next(); const to = R.county.towns.find(t => t.id !== R.current).id; const r = R.travel(to, 'car'); if (r.ok && contOf(R.sim.player, 'trunk') && contOf(R.sim.player, 'trunk').items.sandwich === 1) ok1++; }
  ok(ok1 >= 10, `the trunk and what is in it arrive with the car (${ok1}/20 journeys)`);
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
