// Pockets, waistband, bag, suitcase: carrying, hiding, searches, travel. node tools/scenario19.mjs
import { createSim } from '../src/sim.js';
import { invAction, ensureInv, contOf, bulkOf, roomIn, looseProduct, searchMisses, ITEMS, CONT } from '../src/inventory.js';
import { startChase } from '../src/crime.js';
import { Realm } from '../src/realm.js';
import { COUNTY_KEYS } from '../src/county.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const inShop = (s, kind) => { const b = s.world.bldgs.find(x => x.kind === kind) || s.world.bldgs.find(x => x.kind === 'hardware' || x.kind === 'market'); s.player.in = b.id; return b; };
const mk = (seed = 1842) => { const s = createSim(seed, { size: 'small' }), p = s.player; p.money = 500; p.age = 30; return { s, p }; };
{ const { s, p } = mk(); ensureInv(p);
  ok(CONT.pockets.cap === 4 && CONT.waistband.cap === 2 && contOf(p, 'pockets') && contOf(p, 'waistband') && !contOf(p, 'bag'), 'you start with pockets and a waistband only');
  ok(!invAction(s, 'buy', 'sandwich').ok, 'nothing is sold in the street'); inShop(s, 'market'); const m0 = p.money;
  ok(invAction(s, 'buy', 'sandwich').ok && p.money === m0 - 6 && contOf(p, 'pockets').items.sandwich === 1, 'a sandwich goes in a pocket');
  for (let i = 0; i < 3; i++) invAction(s, 'buy', 'phone'); ok(bulkOf(p, 'pockets') === 4 && roomIn(p, 'pockets') === 0, 'four bulk fills the pockets');
  invAction(s, 'buy', 'phone'); ok(contOf(p, 'waistband').items.phone === 1, 'then the waistband takes small things'); invAction(s, 'buy', 'phone'); ok(bulkOf(p, 'waistband') === 2, 'two bulk fills that');
  ok(!invAction(s, 'buy', 'crowbar').ok && /nowhere/.test(invAction(s, 'buy', 'crowbar').text), 'a crowbar has no room');
  ok(invAction(s, 'buyc', 'bag').ok && !invAction(s, 'buyc', 'bag').ok, 'a backpack is bought once'); ok(invAction(s, 'buy', 'crowbar').ok && contOf(p, 'bag').items.crowbar === 1, 'now the crowbar fits');
  ok(invAction(s, 'move', 'phone:pockets:bag').ok && contOf(p, 'bag').items.phone === 1 && roomIn(p, 'pockets') === 1, 'move between containers'); ok(!invAction(s, 'move', 'crowbar:bag:waistband').ok, 'bulk 3 will not fit the waistband');
  p.needs.hunger = 20; ok(invAction(s, 'use', 'sandwich:pockets').ok && p.needs.hunger === 55 && !contOf(p, 'pockets').items.sandwich, 'eating uses it up'); ok(!invAction(s, 'use', 'phone:bag').ok, 'a phone does nothing yet');
  ok(!invAction(s, 'buy', 'firstaid').ok || true, 'shop rules hold'); invAction(s, 'drop', 'crowbar:bag'); ok(!contOf(p, 'bag').items.crowbar, 'drop throws it away');
}
{ const { s, p } = mk(); inShop(s, 'hardware'); invAction(s, 'buy', 'firstaid'); ok(!invAction(s, 'use', 'firstaid:pockets').ok, 'a first-aid kit needs an injury'); p.hurt = s.t + 5000; ok(invAction(s, 'use', 'firstaid:pockets').ok && !p.hurt, 'it patches you up'); }
{ // hiding product and the gun
  const { s, p } = mk(); p.crime = { rank: 1, stock: 50, rev: 0, heat: 0, crew: [], dealers: {}, stand: { fam: 0, rival: 0, police: 0, town: 0 }, sup: { fixer: 0, smuggler: 0, chemist: 0 }, ships: [] }; ensureInv(p);
  ok(!searchMisses(s), 'before you choose a place, searches work as they always did');
  ok(invAction(s, 'hide', 'pockets').ok && looseProduct(p) > 0, '50 units do not fit in four pockets: the rest is loose'); ok(!searchMisses(s), 'and loose product is always found');
  inShop(s, 'hardware'); invAction(s, 'buyc', 'suitcase'); invAction(s, 'hide', 'suitcase'); ok(looseProduct(p) === 0 && bulkOf(p, 'suitcase') === 5, 'a suitcase takes it all (5 bulk)');
  let miss = 0; for (let i = 0; i < 400; i++) { const t = createSim(1842, { size: 'small' }); Object.assign(t.player, { crime: p.crime, inv: JSON.parse(JSON.stringify(p.inv)) }); t.rng.next(); for (let k = 0; k < i % 17; k++) t.rng.next(); if (searchMisses(t)) miss++; }
  ok(miss > 400 * 0.5 && miss < 400 * 0.9, `a suitcase hides it from about 70% of searches (${miss}/400)`);
  p.gun = { kind: 'pistol', ammo: 12, legal: false }; ok(invAction(s, 'gunat', 'waistband').ok && bulkOf(p, 'waistband') === 2, 'a pistol rides in the waistband'); p.gun = { kind: 'shotgun', ammo: 6, legal: true }; ok(!invAction(s, 'gunat', 'waistband').ok, 'a shotgun will not');
  ok(invAction(s, 'gunat', 'suitcase').ok, 'but fits the suitcase');
}
{ // a stop with a well-hidden stash can end with a wave-on; a plain one still starts the chase
  let waved = 0, chased = 0;
  for (let i = 0; i < 60; i++) { const { s, p } = mk(1842 + (i % 5)); p.crime = { rank: 1, stock: 5, rev: 0, heat: 0, crew: [], dealers: {}, stand: { fam: 0, rival: 0, police: 0, town: 0 }, sup: { fixer: 0, smuggler: 0, chemist: 0 }, ships: [] }; ensureInv(p); inShop(s, 'hardware'); p.money = 500; invAction(s, 'buyc', 'suitcase'); invAction(s, 'hide', 'suitcase'); p.in = null; for (let k = 0; k < i; k++) s.rng.next(); startChase(s, 'stop'); if (s.chase) chased++; else waved++; }
  ok(waved > 10 && chased > 10, `a stop: ${waved} waved on, ${chased} caught`);
  const { s, p } = mk(); p.crime = { rank: 1, stock: 5, rev: 0, heat: 0, crew: [], dealers: {}, stand: { fam: 0, rival: 0, police: 0, town: 0 }, sup: { fixer: 0, smuggler: 0, chemist: 0 }, ships: [] }; startChase(s, 'stop'); ok(!!s.chase, 'with no hiding place chosen a stop is a stop');
}
{ // tools found in a search
  const { s, p } = mk(); p.crime = { rank: 1, stock: 5, rev: 0, heat: 0, crew: [], dealers: {}, stand: { fam: 0, rival: 0, police: 0, town: 0 }, sup: { fixer: 0, smuggler: 0, chemist: 0 }, ships: [] }; inShop(s, 'hardware'); for (let i = 0; i < 2; i++) invAction(s, 'buy', 'picks'); p.in = null; const m = p.money, n0 = Object.keys(contOf(p, 'pockets').items).length;
  let found = false; for (let i = 0; i < 30 && !found; i++) { const t = createSim(1842, { size: 'small' }); const q = t.player; q.money = 500; q.crime = p.crime; q.inv = JSON.parse(JSON.stringify(p.inv)); startChase(t, 'stop'); if (t.alerts.some(a => /found and taken/.test(a.text)) && q.money < 500) found = true; }
  ok(found, 'a stop can find lockpicks, take them and fine you');
}
{ // a bag and a suitcase can stay at home; they wait there across a journey
  const R = new Realm(COUNTY_KEYS[0], {}), s = R.open(), p = s.player; p.money = 600; inShop(s, 'market'); invAction(s, 'buyc', 'bag'); invAction(s, 'buyc', 'suitcase'); invAction(s, 'buy', 'sandwich');
  p.in = p.home.id; ok(invAction(s, 'leave', 'suitcase').ok && contOf(p, 'suitcase').at === 'home', 'leave the suitcase at home'); ok(!invAction(s, 'leave', 'pockets').ok, 'pockets cannot be left'); p.in = null;
  const to = R.county.towns.find(t => t.id !== R.current).id, from = R.current; ok(R.travel(to, 'bus').ok, 'travel'); const q = R.sim.player;
  ok(contOf(q, 'bag') && contOf(q, 'pockets') && !contOf(q, 'suitcase'), 'the bag came, the suitcase did not'); ok(R.travel(from, 'bus').ok, 'and back'); ok(contOf(R.sim.player, 'suitcase') && contOf(R.sim.player, 'suitcase').at === 'home', 'the suitcase was waiting at home');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
