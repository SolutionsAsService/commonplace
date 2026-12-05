// Honest country work: day labour, calves, the Saturday auction, the livestock show; the weather overlay. node tools/scenario25.mjs
import { Realm } from '../src/realm.js';
import { COUNTY_KEYS } from '../src/county.js';
import { skyOf, fairOf } from '../src/weather.js';
import { drawWeather, monthOf } from '../src/draw_weather.js';
import { roadAction, roadDaily, ownedOf, auctionOn, harvestTime, calfValue, FARM_PAY, CALF_BUY, SHOW_PRIZE } from '../src/road.js';
import { createSim } from '../src/sim.js';
import { DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const county = (k = 0) => { const R = new Realm(COUNTY_KEYS[k], {}), s = R.open(), p = s.player; p.age = 30; p.money = 2000; p.in = null; p.skills.trades = 40; p.needs.energy = 90; p.needs.hunger = 80; s.skyOverride = 'clear'; return { R, s, p }; };
const day = (s, d, h = 10) => { s.t = d * DAY + h * 60; };
const dow = d => new Date(Date.UTC(2026, 9, 13 + d)).getUTCDay();
const saturday = from => { let d = from; while (dow(d) !== 6) d++; return d; };
const shop = s => s.world.bldgs.find(b => b.kind === 'mill' || b.kind === 'hardware' || b.kind === 'market');
{ // farm work
  const { s, p } = county(); day(s, 20); const m = p.money; const r = roadAction(s, 'farmwork'); const pay = p.money - m;
  ok(r.ok && pay > 40 && p.needs.energy === 60 && p.skills.trades === 41, `a day's labour pays $${pay} and tires you`); ok(!roadAction(s, 'farmwork').ok && /already/.test(roadAction(s, 'farmwork').text), 'one a day'); day(s, 21); p.needs.energy = 20; ok(!roadAction(s, 'farmwork').ok, 'too tired');
  p.needs.energy = 90; s.skyOverride = 'storm'; ok(!roadAction(s, 'farmwork').ok && /storm|thunder/i.test(roadAction(s, 'farmwork').text), 'not in a storm'); s.skyOverride = 'snow'; ok(!roadAction(s, 'farmwork').ok, 'not in snow');
  s.skyOverride = 'rain'; day(s, 22); const m2 = p.money; roadAction(s, 'farmwork'); const wet = p.money - m2; s.skyOverride = 'clear'; day(s, 23); p.needs.energy = 90; const m3 = p.money; roadAction(s, 'farmwork'); const dry = p.money - m3; ok(wet < dry, `rain makes it a short day ($${wet} against $${dry})`);
  // harvest: October and November pay time and a half
  const h1 = county(); const dHarv = 5; day(h1.s, dHarv); ok(harvestTime(h1.s), 'October is harvest'); const mA = h1.p.money; roadAction(h1.s, 'farmwork'); const harv = h1.p.money - mA; const h2 = county(); day(h2.s, 120); ok(!harvestTime(h2.s), 'February is not'); const mB = h2.p.money; roadAction(h2.s, 'farmwork'); ok(harv > (h2.p.money - mB) * 1.3, `harvest pays more ($${harv} against $${h2.p.money - mB})`);
  p.in = p.home.id; day(s, 30); ok(!roadAction(s, 'farmwork').ok, 'out on the farms, not indoors'); const city = createSim(1842, { size: 'small' }); city.player.age = 30; ok(!roadAction(city, 'farmwork').ok, 'country work only');
}
{ // the auction
  const { s, p } = county(); const sat = saturday(30); day(s, sat, 10); ok(auctionOn(s), 'Saturday morning the auction is on'); day(s, sat, 18); ok(!auctionOn(s), 'but not in the evening'); day(s, sat + 1, 10); ok(!auctionOn(s), 'nor on Sunday');
  day(s, sat, 10); p.in = null; ok(!roadAction(s, 'abuy').ok, 'bid from the auction house, not the street'); p.in = shop(s).id; const m = p.money; ok(roadAction(s, 'abuy').ok && p.money === m - CALF_BUY && ownedOf(p).length === 1, 'buy a calf');
  for (let i = 0; i < 6; i++) roadAction(s, 'abuy'); ok(ownedOf(p).length === 4 && /graze 4/.test(roadAction(s, 'abuy').text), 'four is the pasture limit');
  p.in = null; ok(roadAction(s, 'atend').ok && ownedOf(p).every(c => c.care === 2), 'feed them'); ok(!roadAction(s, 'atend').ok, 'once a day');
  day(s, sat, 10); p.in = shop(s).id; ok(!roadAction(s, 'asell').ok && /grown/.test(roadAction(s, 'asell').text), 'calves must be six days old to sell');
  // grow them: tend daily for six days
  for (let d = 1; d <= 7; d++) { day(s, sat + d, 12); p.in = null; roadAction(s, 'atend'); }
  const sat2 = saturday(sat + 7); day(s, sat2, 10); p.in = shop(s).id; const val = ownedOf(p).reduce((a, c) => a + calfValue(s, c), 0), m2 = p.money; const r = roadAction(s, 'asell');
  ok(r.ok && p.money - m2 === val && val > 4 * CALF_BUY * 0.9, `sold for $${val}, a profit on $${4 * CALF_BUY}`); ok(ownedOf(p).length === 0, 'the pasture is empty again');
  const prices = new Set(); for (let w = 0; w < 10; w++) { day(s, saturday(40 + w * 7), 10); prices.add(calfValue(s, { care: 3, ribbon: false })); } ok(prices.size > 5, `auction prices move week to week (${[...prices].slice(0, 4).join(', ')}...)`);
}
{ // neglect, illness
  let alive = {}; for (const [label, care] of [['fed', 4], ['neglected', 0]]) { let n = 0; for (let i = 0; i < 300; i++) { const { s, p } = county(); for (let k = 0; k < i; k++) s.rng.next(); ownedOf(p).push({ day: 0, care, tend: 100, ribbon: false }); day(s, 100); roadDaily(s); n += ownedOf(p).length ? 1 : 0; } alive[label] = n; }
  ok(alive.fed > alive.neglected && alive.neglected > 250, `a neglected calf is likelier to sicken (${alive.fed} fed against ${alive.neglected} neglected of 300 survive a day)`);
  const { s, p } = county(); ownedOf(p).push({ day: 0, care: 3, tend: 0, ribbon: false }); day(s, 50); roadDaily(s); if (ownedOf(p).length) ok(ownedOf(p)[0].care < 3, 'unfed calves lose condition'); else ok(true, 'ok');
}
{ // the livestock show
  const { s, p } = county(); let d = 10; for (; d < 80; d++) { day(s, d); if (fairOf(s).on) break; } ok(fairOf(s).on, 'the fair is on'); ok(!roadAction(s, 'showcalf').ok, 'nothing to show'); ownedOf(p).push({ day: d - 10, care: 5, tend: d, ribbon: false });
  let won = 0; for (let i = 0; i < 100; i++) { const t = county(); day(t.s, d); ownedOf(t.p).push({ day: d - 10, care: 5, tend: d, ribbon: false }); for (let k = 0; k < i; k++) t.s.rng.next(); const m = t.p.money; const r = roadAction(t.s, 'showcalf'); if (r.ok) { won++; if (t.p.money !== m - 25 + SHOW_PRIZE || !ownedOf(t.p)[0].ribbon) fails++; } }
  ok(won > 40 && won < 90, `a well-kept calf wins ${won}/100`); let poor = 0; for (let i = 0; i < 100; i++) { const t = county(); day(t.s, d); ownedOf(t.p).push({ day: d - 10, care: 0, tend: d, ribbon: false }); for (let k = 0; k < i; k++) t.s.rng.next(); if (roadAction(t.s, 'showcalf').ok) poor++; } ok(poor < won, `a neglected one wins less (${poor})`);
  const w = county(); ownedOf(w.p).push({ day: 0, care: 5, tend: 10, ribbon: true }); day(w.s, d); ok(!roadAction(w.s, 'showcalf').ok, 'a ribbon winner has nothing more to prove'); ok(calfValue(w.s, { care: 3, ribbon: true }) - calfValue(w.s, { care: 3, ribbon: false }) === 60, 'but sells for $60 more');
  day(w.s, d + 10); ownedOf(w.p).length = 0; ownedOf(w.p).push({ day: 0, care: 5, tend: 0, ribbon: false }); ok(!roadAction(w.s, 'showcalf').ok, 'only while the fair is on');
}
{ // the weather overlay draws without error for every sky and season
  const calls = []; const ctx = new Proxy({}, { get: (_, k) => (k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : typeof k === 'string' && ['save', 'restore', 'beginPath', 'moveTo', 'lineTo', 'stroke', 'fill', 'fillRect', 'arc'].includes(k) ? (...a) => { calls.push(k); } : undefined), set: () => true });
  let err = null; try { for (const kind of ['clear', 'cloud', 'rain', 'storm', 'fog', 'snow']) for (const m of [0, 5, 9, 11]) drawWeather(ctx, 800, 600, kind, m, 12345, 1); } catch (e) { err = e; }
  ok(!err, 'the overlay draws every sky in every season' + (err ? ': ' + err.message : '')); const a = [], b = []; calls.length = 0; drawWeather(ctx, 800, 600, 'rain', 5, 777, 1); a.push(...calls); calls.length = 0; drawWeather(ctx, 800, 600, 'rain', 5, 777, 1); b.push(...calls); ok(a.join() === b.join() && a.length > 100, 'and a still frame is the same twice');
  ok(monthOf(0) === 9 && monthOf(80) === 0, 'the game starts in October');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
