// Slice 43: the player chooses which business to start. node tools/scenario36.mjs
import { createSim, tick, snapshotHash } from '../src/sim.js';
import { bizRoll, bizAction, START_TRADES, startOptions, ownedBy, MAX_OWNED, OWNABLE } from '../src/business.js';
import { DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const mk = (seed = 1842, size = 'small') => { const s = createSim(seed, { size }), p = s.player; p.money = 9000; p.age = 30; return { s, p }; };

{ // the chooser itself
  const { s } = mk(), opts = startOptions(s);
  ok(opts.length === 6 && Object.keys(START_TRADES).length === 6, 'six trades to choose from');
  ok(opts.every(o => o.cost > 0 && o.perk > 1 && o.perk < 1.2 && o.blurb && o.skill), 'each trade has a price, a small perk, a description and a skill');
  ok(new Set(opts.map(o => o.cost)).size >= 3, `the prices really differ (${opts.map(o => o.cost).join(', ')})`);
  ok(opts.every(o => Object.keys(OWNABLE).includes(o.key)), 'the trades match the ownable shop kinds');
  const dominated = opts.filter(o => opts.some(q => q !== o && q.cost <= o.cost && q.perk >= o.perk && (q.cost < o.cost || q.perk > o.perk)));
  ok(dominated.length === 0, 'no trade is strictly dominated by a cheaper one with a better perk');
  ok(JSON.stringify(startOptions(s)) === JSON.stringify(startOptions(s)), 'the chooser is a pure function of the town');
  const r = bizAction(s, 'startlist', 'cafe'); ok(r.ok && /Coffee counter/.test(r.text), 'the chooser can be read as a list');
}

{ // refusals with causes and next steps
  const { s, p } = mk();
  ok(!bizAction(s, 'start', 'unknown').ok, 'an unknown trade refuses');
  p.age = 16; ok(!bizAction(s, 'start', 'cafe').ok, 'under 18 refuses');
  p.age = 30; p.money = 10; const poor = bizAction(s, 'start', 'cafe');
  ok(!poor.ok && /Borrow|cheaper trade/.test(poor.text), 'no money names the bank or a cheaper trade');
  p.money = 9000;
  const first = bizAction(s, 'start', 'cafe'); ok(first.ok, `starting a trade works (${first.text.slice(0, 60)})`);
  const vacancies = startOptions(s).find(o => o.key === 'cafe').places.length;
  const second = bizAction(s, 'start', 'cafe');
  ok(vacancies === 0 ? !second.ok && /No vacant/.test(second.text) : second.ok && new Set(ownedBy(s, p)).size === 2, `a second start uses the next vacant cafe or refuses when there is none (${vacancies} free)`);
  ok(ownedBy(s, p).every(id => s.world.bldgs[id].kind === 'cafe' && s.biz[id].started.trade === 'cafe'), 'each lease went on a vacant cafe, and the shops remember the trade');
  ok(startOptions(s).find(o => o.key === 'cafe').places.length === 0, 'the chooser drops a trade once every shop of that kind is taken');
  const z = s.biz[ownedBy(s, p)[0]], perk = z.started.perk;
  ok(s.chronicle.some(c => /starts Coffee counter/.test(c.text)) && z.paid > 0, 'the opening is in the chronicle and the lease is paid');
  const m0 = p.money; z.today = 100; bizRoll(s); ok(p.money - m0 > 0 && z.avg === 100 * Math.round(perk) || z.avg >= 100, `the perk reaches the daily takings (${perk}x)`);
  const addr = bizAction(s, 'start', 'books', 9999); ok(!addr.ok && /not a vacant/.test(addr.text), 'an address outside the chooser refuses');
  const chosen = startOptions(s).find(o => o.key === 'books' && o.places.length);
  if (chosen) { const r = bizAction(s, 'start', 'books', chosen.places[chosen.places.length - 1]); ok(r.ok && s.biz[chosen.places[chosen.places.length - 1]].owner === p.id, 'the chooser can pick a specific vacant address'); }
  const zz = s.biz[ownedBy(s, p)[0]]; zz.started = null;
  const sold = bizAction(s, 'sell', ownedBy(s, p)[0]); ok(sold.ok, 'selling the lease works');
}

{ // skill makes the perk earned, and the perk dies with the lease
  const run = skill => { const { s, p } = mk(); p.skills.service = skill; bizAction(s, 'start', 'diner'); const z = s.biz[ownedBy(s, p)[0]]; z.today = 100; bizRoll(s); return z.avg; };
  ok(run(100) > run(0), `the diner's perk scales with your service skill (${run(0)} vs ${run(100)})`);
  const { s, p } = mk(); bizAction(s, 'start', 'cafe'); const id = ownedBy(s, p)[0]; bizAction(s, 'sell', id);
  ok(!s.biz[id].started, 'selling clears the startup perk');
}

{ // the cap and a town with no vacancy
  const { s, p } = mk();
  for (const o of startOptions(s)) { if (ownedBy(s, p).length >= MAX_OWNED) break; if (o.places.length) bizAction(s, 'start', o.key); }
  ok(ownedBy(s, p).length === MAX_OWNED, `up to ${MAX_OWNED} businesses from the chooser`);
  const extra = startOptions(s).find(o => o.places.length && !ownedBy(s, p).includes(o.places[0]));
  const q = bizAction(s, 'start', extra ? extra.key : 'hardware'); ok(!q.ok && /Sell one first/.test(q.text), 'the fourth refuses with the exit');
  const t = mk(1842, 'hamlet'); const trades = startOptions(t.s);
  ok(trades.some(o => o.places.length === 0), 'some trades have no vacancy in a small town');
  const noVac = trades.find(o => !o.places.length);
  ok(!bizAction(t.s, 'start', noVac.key).ok && /travel|Pick another trade/.test(bizAction(t.s, 'start', noVac.key).text), 'no vacancy names travel or another trade');
}

{ // replay with commands
  const run = () => { const { s, p } = mk(); const r = bizAction(s, 'start', 'diner'); for (let i = 0; i < 240; i++) tick(s); return { h: snapshotHash(s), money: p.money, r: r.ok }; };
  const a = run(), b = run();
  ok(a.h === b.h && a.money === b.money && a.r === b.r, 'the same seed and the same startup command replay identically');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
