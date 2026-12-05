// The barn, its loft and the other shiners. node tools/scenario23.mjs
import { Realm } from '../src/realm.js';
import { COUNTY_KEYS } from '../src/county.js';
import { ensureInv, contOf, roomIn, invAction } from '../src/inventory.js';
import { roadAction, roadDaily, rivalsOf, rivalFactor, BARN_RENT, BARN_STILL, TRUCE_COST } from '../src/road.js';
import { createSim } from '../src/sim.js';
import { DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const county = (k = 0) => { const R = new Realm(COUNTY_KEYS[k], {}), s = R.open(), p = s.player; p.age = 30; p.money = 2000; p.in = null; p.skills.trades = 40; p.needs.energy = 90; return { R, s, p }; };
const spin = (s, i) => { for (let k = 0; k < i; k++) s.rng.next(); };
{ // the barn
  const { s, p } = county(); p.in = p.home.id; ok(!roadAction(s, 'barn').ok, 'the barn is out of town: not from indoors'); p.in = null; const m = p.money;
  ok(roadAction(s, 'barn').ok && p.money === m - BARN_RENT && p.barn, 'rent a barn'); ok(!roadAction(s, 'barn').ok, 'one is enough'); ensureInv(p); const loft = contOf(p, 'loft'); ok(loft && loft.at === 'barn' && roomIn(p, 'loft') === 30, 'it has a 30-bulk loft');
  ok(!roadAction(s, 'bbrew').ok, 'no still yet'); ok(roadAction(s, 'bstill').ok && p.bstill && p.money === m - BARN_RENT - BARN_STILL, 'buy the big still');
  ok(roadAction(s, 'bbrew').ok && !roadAction(s, 'bbrew').ok, 'start a batch'); ok(!roadAction(s, 'bbottle').ok, 'not ready'); s.t += 3 * DAY + 5;
  const r = roadAction(s, 'bbottle'); const inLoft = loft.items.moonshine || 0; ok(r.ok && inLoft >= 8, `the big batch goes in the loft first (${inLoft} jars)`);
  p.inv.c.find(c => c.k === 'pockets').items.sandwich = 1; ok(invAction(s, 'move', 'sandwich:pockets:loft').ok && loft.items.sandwich === 1, 'move things into the loft outdoors'); p.in = p.home.id; ok(!invAction(s, 'move', 'sandwich:loft:pockets').ok && /barn is out of town/.test(invAction(s, 'move', 'sandwich:loft:pockets').text), 'but not from indoors'); p.in = null;
}
{ // travelling: the barn and loft stay behind
  const { R, s, p } = county(); roadAction(s, 'barn'); ensureInv(p); contOf(p, 'loft').items.moonshine = 5; const to = R.county.towns.find(t => t.id !== R.current).id, from = R.current;
  let r = R.travel(to, 'bus'); for (let i = 0; i < 5 && !r.ok; i++) { R.sim.player.money = 2000; r = R.travel(to, 'bus'); } ok(r.ok, 'travel'); ok(!contOf(R.sim.player, 'loft') && !R.sim.player.barn, 'the loft is not carried to the next town');
  R.sim.player.money = 2000; let b = R.travel(from, 'bus'); for (let i = 0; i < 5 && !b.ok; i++) { R.sim.player.money = 2000; b = R.travel(from, 'bus'); } ok(b.ok && contOf(R.sim.player, 'loft') && contOf(R.sim.player, 'loft').items.moonshine === 5 && R.sim.player.barn, 'and it is waiting, full, when you come back');
}
{ // rivals
  const { s, p } = county(); const R = rivalsOf(s); ok(R.list.length >= 1 && R.list.every(r => r.name && r.strength >= 0.4 && r.strength <= 0.9), `${R.list.length} rival shiner(s): ${R.list.map(r => r.name).join(', ')}`);
  const f = rivalFactor(s); ok(f < 1 && f >= 0.6, `they undercut you (price x${f.toFixed(2)})`); const plain = createSim(1842, { size: 'small' }); ok(rivalFactor(plain) === 1, 'not in a city town');
  ok(!roadAction(s, 'rsabotage').ok && /Scout/.test(roadAction(s, 'rsabotage').text), 'scout before you strike'); ok(roadAction(s, 'rscout').ok && R.list.every(r => r.known), 'scouting names them');
  const m = p.money, cost = TRUCE_COST * R.list.length; ok(roadAction(s, 'rtruce').ok && p.money === m - cost && rivalFactor(s) === 1, `a truce costs $${cost} and ends the undercutting`); ok(!roadAction(s, 'rtruce').ok, 'nobody left to pay'); s.t += 15 * DAY; ok(rivalFactor(s) < 1, 'it lapses after two weeks');
  const t = county(); rivalsOf(t.s); roadAction(t.s, 'rscout'); const tip = roadAction(t.s, 'rtip'); ok(tip.ok && /raids/.test(tip.text), 'a tip sends a deputy round'); ok(rivalFactor(t.s) > rivalFactor(county().s), 'and the rival is out of the market for a while');
}
{ // sabotage is a gamble with a grudge
  let won = 0, hurt = 0, grudges = 0; for (let i = 0; i < 60; i++) { const t = county(); rivalsOf(t.s); roadAction(t.s, 'rscout'); spin(t.s, i); const r = roadAction(t.s, 'rsabotage'); if (r.ok) won++; else if (t.p.hurt > t.s.t) hurt++; if (t.s.rivals.list.some(x => x.grudge >= 1)) grudges++; }
  ok(won > 10 && won < 55 && hurt === 60 - won, `sabotage: ${won} won, ${hurt} hurt`); ok(grudges === 60, 'either way they hold a grudge');
  const t = county(); rivalsOf(t.s); roadAction(t.s, 'rscout'); let won1 = false; for (let i = 0; i < 40 && !won1; i++) { spin(t.s, 1); t.p.needs.energy = 90; if (roadAction(t.s, 'rsabotage').ok) won1 = true; } ok(won1 && rivalFactor(t.s) > rivalFactor(county().s), 'a smashed still takes the rival out of the market');
}
{ // retaliation: a grudge can burn the barn or bring a deputy
  let burned = 0, reported = 0; for (let i = 0; i < 300; i++) { const t = county(); roadAction(t.s, 'barn'); const R = rivalsOf(t.s); R.list[0].grudge = 3; spin(t.s, i); roadDaily(t.s); if (!t.p.barn) burned++; const u = county(); u.p.in = u.p.home.id; u.p.still = { batch: 0, ready: 0, jars: 0 }; rivalsOf(u.s).list[0].grudge = 3; spin(u.s, i); roadDaily(u.s); if (!u.p.still) reported++; }
  ok(burned > 15 && burned < 120, `a grudge burns the barn now and then (${burned}/300 days)`); ok(reported > 15, `or reports the home still (${reported}/300)`);
  const t = county(); roadAction(t.s, 'barn'); const R = rivalsOf(t.s); R.list.forEach(r => { r.grudge = 3; r.truce = t.s.t + 10 * DAY; }); let lost = 0; for (let i = 0; i < 200; i++) { roadDaily(t.s); if (!t.p.barn) lost++; } ok(lost === 0, 'a truce keeps the rival quiet');
  const g = county(); rivalsOf(g.s).list[0].grudge = 1; for (let i = 0; i < 40; i++) roadDaily(g.s); ok(g.s.rivals.list[0].grudge < 1, 'grudges fade with time');
}
{ // barn raids and blasts
  let raid = 0, blast = 0; for (let i = 0; i < 400; i++) { const t = county(); roadAction(t.s, 'barn'); roadAction(t.s, 'bstill'); t.p.bstill.batch = 1; spin(t.s, i); roadDaily(t.s); if (!t.p.bstill) { if (t.s.alerts.some(a => /blows/.test(a.text))) blast++; else raid++; } }
  ok(raid > 0 && blast > 0 && raid + blast < 40, `a running barn still: ${raid} raids, ${blast} blasts in 400 days`);
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
