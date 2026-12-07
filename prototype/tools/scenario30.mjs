// The bank and the farm: leases, buying land, crop insurance, borrowing against assets, shop sales. node tools/scenario30.mjs
import { Realm } from '../src/realm.js';
import { COUNTY_KEYS } from '../src/county.js';
import { createSim } from '../src/sim.js';
import { saleOnDay, saleFactor } from '../src/calendar.js';
import { priceOf, creditLimit, farmAssets, bizAction } from '../src/business.js';
import { roadAction, roadDaily, FIELD_BUY, LEASE_DAYS, LEASE_RENEW, INSURE_COST, HAIL_PAY, FROST_PAY, TRACTOR_COST } from '../src/road.js';
import { DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const dayOfDate = (y, m, d) => Math.round((Date.UTC(y, m, d) - Date.UTC(2026, 9, 13)) / 86400000);
const county = (k = 0) => { const R = new Realm(COUNTY_KEYS[k], {}), s = R.open(), p = s.player; p.age = 30; p.money = 6000; p.in = null; p.skills.trades = 40; p.needs.energy = 90; s.skyOverride = 'clear'; return { R, s, p }; };
const day = (s, d, h = 10) => { s.t = d * DAY + h * 60; };
const spin = (s, i) => { for (let k = 0; k < i; k++) s.rng.next(); };
const oct = dayOfDate(2026, 9, 14);
const run = (s, from, n, sky) => { for (let d = from; d < from + n; d++) { day(s, d, 0); if (sky) s.skyOverride = typeof sky === 'function' ? sky(d) : sky; roadDaily(s); } };
{ // the lease
  const { s, p } = county(); day(s, oct); roadAction(s, 'fieldrent'); ok(p.field.leaseEnd === oct + LEASE_DAYS && !p.field.owned, `the field is leased for ${LEASE_DAYS} days`);
  const m = p.money; ok(roadAction(s, 'renewlease').ok && p.money === m - LEASE_RENEW && p.field.leaseEnd === oct + 2 * LEASE_DAYS, 'renewing adds sixty more');
  const q = county(); day(q.s, oct); roadAction(q.s, 'fieldrent'); q.s.events.length = 0; run(q.s, oct + 53, 1); ok(q.s.events.some(e => /runs out in a week/.test(e.text)), 'a week before the end you are told'); run(q.s, oct + 54, 10); ok(!q.p.field && q.s.events.some(e => /has run out/.test(e.text)), 'it runs out and the field goes');
  const r = county(); day(r.s, oct); roadAction(r.s, 'fieldrent'); roadAction(r.s, 'plantwheat'); run(r.s, oct + 1, 70, 'rain'); ok(!r.p.field, 'a crop in the ground goes with the lease'); ok(!roadAction(r.s, 'renewlease').ok, 'nothing to renew once it is gone');
}
{ // buying and selling the land
  const { s, p } = county(); day(s, oct); ok(!roadAction(s, 'buyfield').ok, 'lease first'); roadAction(s, 'fieldrent'); const poor = county(); day(poor.s, oct); roadAction(poor.s, 'fieldrent'); poor.p.money = 500; ok(!roadAction(poor.s, 'buyfield').ok && /borrow/.test(roadAction(poor.s, 'buyfield').text), 'too little cash points you at the bank');
  const m = p.money; ok(roadAction(s, 'buyfield').ok && p.money === m - FIELD_BUY && p.field.owned && p.field.leaseEnd == null, 'buy the land'); ok(!roadAction(s, 'renewlease').ok && !roadAction(s, 'buyfield').ok, 'no lease, no second purchase'); run(s, oct + 200, 3, 'clear'); ok(!!p.field, 'an owned field never expires');
  day(s, oct + 1); p.field.crop = null; roadAction(s, 'plantwheat'); ok(!roadAction(s, 'sellfield').ok && /crop/.test(roadAction(s, 'sellfield').text), 'bring the crop in before you sell'); p.field.crop = null; const m2 = p.money; ok(roadAction(s, 'sellfield').ok && p.money === m2 + Math.round(FIELD_BUY * 0.8) && !p.field, 'sold at 80%');
  const l = county(), o = county(); for (const x of [l, o]) { day(x.s, oct); roadAction(x.s, 'fieldrent'); } roadAction(o.s, 'buyfield'); for (const x of [l, o]) roadAction(x.s, 'plantwheat'); l.p.tractor = o.p.tractor = false; run(l.s, oct + 1, 15, 'rain'); run(o.s, oct + 1, 15, 'rain'); ok(o.p.field.yield >= l.p.field.yield, `owned land yields at least as much (${o.p.field.yield} against ${l.p.field.yield})`);
  const w = county(); ok(!roadAction(w.s, 'selltractor').ok, 'no tractor to sell'); roadAction(w.s, 'tractor'); const m3 = w.p.money; ok(roadAction(w.s, 'selltractor').ok && w.p.money === m3 + Math.round(TRACTOR_COST * 0.6) && !w.p.tractor, 'a tractor sells at 60%');
}
{ // insurance
  const { s, p } = county(); day(s, oct); roadAction(s, 'fieldrent'); ok(!roadAction(s, 'insure').ok, 'insure a crop that is growing'); roadAction(s, 'plantwheat'); const m = p.money; ok(roadAction(s, 'insure').ok && p.money === m - INSURE_COST && p.field.insured, 'insured'); ok(!roadAction(s, 'insure').ok, 'once');
  let paid = 0, none = 0; for (let i = 0; i < 80; i++) { const t = county(); spin(t.s, i); day(t.s, oct); roadAction(t.s, 'fieldrent'); roadAction(t.s, 'plantwheat'); roadAction(t.s, 'insure'); const m1 = t.p.money; run(t.s, oct + 1, 15, 'storm'); if (t.p.field.hail) { if (t.p.money === m1 + HAIL_PAY) paid++; } else none++; } ok(paid > 15 && none >= 0, `insurance pays $${HAIL_PAY} for hail (${paid} claims in 80 storm seasons)`);
  let unpaid = 0; for (let i = 0; i < 80; i++) { const t = county(); spin(t.s, i); day(t.s, oct); roadAction(t.s, 'fieldrent'); roadAction(t.s, 'plantwheat'); const m1 = t.p.money; run(t.s, oct + 1, 15, 'storm'); if (t.p.field.hail && t.p.money > m1) unpaid++; } ok(unpaid === 0, 'no cover, no payout (costs can still happen)');
  const f = county(); const june = dayOfDate(2027, 6, 5); day(f.s, june); roadAction(f.s, 'fieldrent'); roadAction(f.s, 'plantpumpkin'); roadAction(f.s, 'insure'); const m2 = f.p.money; run(f.s, june + 1, 3, d => (d === june + 2 ? 'snow' : 'clear')); ok(!f.p.field.crop && f.p.money === m2 + FROST_PAY, `a killing frost pays $${FROST_PAY}`);
}
{ // borrowing against the farm
  const { s, p } = county(); const base = creditLimit(s, p); day(s, oct); roadAction(s, 'fieldrent'); ok(creditLimit(s, p) === base, 'a lease is not collateral'); roadAction(s, 'buyfield'); const withLand = creditLimit(s, p); ok(withLand > base && farmAssets(p) === 2200, `owned land raises your credit ($${base} to $${withLand})`); roadAction(s, 'tractor'); ok(creditLimit(s, p) > withLand, 'a tractor too');
  const poor = county(); day(poor.s, oct); poor.p.money = 100; ok(creditLimit(poor.s, poor.p) >= 1500, 'a basic line of credit'); const before = creditLimit(poor.s, poor.p); poor.p.owned = [{ day: 0, care: 3, tend: 0 }, { day: 0, care: 3, tend: 0 }]; ok(creditLimit(poor.s, poor.p) > before, 'and calves count');
  const b = county(); roadAction(b.s, 'tractor'); b.p.money = 0; const r = bizAction(b.s, 'borrow', 0, 1500); ok(r.ok && b.p.money === 1500 && b.p.debt === 1500, 'borrow against it, any size within the limit');
}
{ // sales
  const bf = dayOfDate(2026, 10, 27), bfd = saleOnDay(bf); ok(bfd && bfd.off === 0.25 && /Black Friday/.test(bfd.name), 'the day after Thanksgiving is Black Friday'); ok(!saleOnDay(bf - 1) && !saleOnDay(bf + 5), 'but not Thanksgiving itself, or the week after');
  ok(saleOnDay(dayOfDate(2027, 4, 31)).off === 0.15 && saleOnDay(dayOfDate(2027, 8, 6)).off === 0.15, 'Memorial Day and Labor Day sales'); ok(saleOnDay(dayOfDate(2026, 11, 28)).off === 0.2 && saleOnDay(dayOfDate(2027, 0, 4)).off === 0.1 && !saleOnDay(dayOfDate(2027, 0, 12)), 'Christmas clearance, then the January sale');
  const { s } = ({ s: createSim(1842, { size: 'small' }) }); const shop = s.world.bldgs.find(b => b.kind === 'market') || s.world.bldgs.find(b => b.kind === 'hardware'), bank = s.world.bldgs.find(b => b.kind === 'bank' || b.kind === 'hall'); day(s, 20); const full = priceOf(s, shop); day(s, bf, 11); const sale = priceOf(s, shop); ok(sale < full && Math.abs(sale - Math.round(full * 0.75 * 10) / 10) < 0.11, `a market item is $${sale} on Black Friday against $${full}`);
  ok(saleFactor('bank', bf * DAY) === 1 && saleFactor('police', bf * DAY) === 1 && saleFactor('diner', bf * DAY) === 1, 'banks, the police and diners do not hold sales'); ok(saleFactor('hardware', 20 * DAY) === 1, 'no sale on an ordinary day');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
