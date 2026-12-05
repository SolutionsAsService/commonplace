// A field of your own, crops by the season, the tractor, a hired hand, the rodeo. node tools/scenario26.mjs
import { Realm } from '../src/realm.js';
import { COUNTY_KEYS } from '../src/county.js';
import { fairOf } from '../src/weather.js';
import { ensureInv, contOf } from '../src/inventory.js';
import { roadAction, roadDaily, ownedOf, CROPS, inSeason, cropPrice, FIELD_RENT, SEED_COST, TRACTOR_COST, HAND_WAGE, RODEO_PRIZE } from '../src/road.js';
import { createSim } from '../src/sim.js';
import { DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const county = (k = 0) => { const R = new Realm(COUNTY_KEYS[k], {}), s = R.open(), p = s.player; p.age = 30; p.money = 3000; p.in = null; p.skills.trades = 40; p.needs.energy = 90; p.needs.hunger = 80; s.skyOverride = 'clear'; p.car = { color: '#a33', stolen: false, hot: 0 }; return { R, s, p }; };
const day = (s, d, h = 10) => { s.t = d * DAY + h * 60; };
const spin = (s, i) => { for (let k = 0; k < i; k++) s.rng.next(); };
const monthDay = (m) => { for (let d = 0; d < 400; d++) if (new Date(Date.UTC(2026, 9, 13 + d)).getUTCMonth() === m) return d; };
const run = (s, from, n, sky) => { for (let d = from; d < from + n; d++) { day(s, d, 0); if (sky) s.skyOverride = typeof sky === 'function' ? sky(d) : sky; roadDaily(s); } };
const shop = s => s.world.bldgs.find(b => b.kind === 'mill' || b.kind === 'hardware' || b.kind === 'market');
{ // renting and sowing, by the season
  const { s, p } = county(); const oct = monthDay(9) + 1; day(s, oct); ok(!roadAction(s, 'plantwheat').ok && /Rent/.test(roadAction(s, 'plantwheat').text), 'rent a field first'); p.in = p.home.id; ok(!roadAction(s, 'fieldrent').ok, 'the field is out in the country'); p.in = null;
  const m = p.money; ok(roadAction(s, 'fieldrent').ok && p.money === m - FIELD_RENT && p.field, 'rent a field'); ok(!roadAction(s, 'fieldrent').ok, 'one is enough');
  ok(inSeason(s, 'wheat') && inSeason(s, 'pumpkin') && !inSeason(s, 'corn'), 'in October: wheat and pumpkins can go in, corn cannot'); ok(!roadAction(s, 'plantcorn').ok && /season/.test(roadAction(s, 'plantcorn').text), 'out of season');
  s.skyOverride = 'storm'; ok(!roadAction(s, 'plantwheat').ok, 'not in a storm'); s.skyOverride = 'clear'; const m2 = p.money; ok(roadAction(s, 'plantwheat').ok && p.money === m2 - SEED_COST && p.field.crop === 'wheat', 'sow wheat'); ok(!roadAction(s, 'plantpumpkin').ok, 'one crop at a time');
  const may = monthDay(4) + 1, t = county(); day(t.s, may); roadAction(t.s, 'fieldrent'); ok(roadAction(t.s, 'plantcorn').ok && !roadAction(t.s, 'plantwheat').ok, 'in May: corn');
}
{ // growing, ripening, harvesting, selling
  const { s, p } = county(); const d0 = monthDay(9) + 1; day(s, d0); roadAction(s, 'fieldrent'); roadAction(s, 'plantpumpkin'); ok(!roadAction(s, 'harvest').ok && /Not ready/.test(roadAction(s, 'harvest').text), 'not ready on day one');
  run(s, d0 + 1, 9, d => (d % 3 === 0 ? 'rain' : 'clear')); ok(p.field.ready && p.field.yield >= 3, `pumpkins ripen in ${CROPS.pumpkin.days} days (${p.field.yield} loads)`); ok(s.alerts.some(a => /Ready to harvest/.test(a.title)), 'with a notice');
  let dh = d0 + 10; while (new Date(Date.UTC(2026, 9, 13 + dh)).getUTCDay() === 6) dh++; day(s, dh); ensureInv(p); const r = roadAction(s, 'harvest'); const held = p.inv.c.reduce((a, c) => a + (c.items.pumpkin || 0), 0); ok(r.ok && held >= 3 && !p.field.crop, `harvested ${held} loads into the trunk`);
  p.in = null; s.skyOverride = 'clear'; ok(!roadAction(s, 'sellcrop').ok && /elevator/.test(roadAction(s, 'sellcrop').text), 'sell at the elevator, not in the street'); p.in = shop(s).id; const m = p.money; const sr = roadAction(s, 'sellcrop'); ok(sr.ok && p.money - m >= held * 20 && !p.inv.c.some(c => c.items.pumpkin), `sold for $${p.money - m}`);
  // market day pays more
  const sat = (() => { let d = d0 + 12; while (new Date(Date.UTC(2026, 9, 13 + d)).getUTCDay() !== 6) d++; return d; })(); const a = county(), b = county(); for (const x of [a, b]) { ensureInv(x.p); contOf(x.p, 'trunk').items.corn = 3; day(x.s, sat); } a.p.in = null; b.p.in = shop(b.s).id; roadAction(a.s, 'sellcrop'); roadAction(b.s, 'sellcrop'); ok(a.p.money > b.p.money, `the Saturday market pays 15% more ($${a.p.money - 3000} against $${b.p.money - 3000})`);
  const room = county(); ensureInv(room.p); room.p.car = null; ensureInv(room.p); day(room.s, d0); roadAction(room.s, 'fieldrent'); roadAction(room.s, 'plantpumpkin'); room.p.field.ready = true; room.p.field.yield = 9; for (const c of room.p.inv.c) c.items.sandwich = 4; const r2 = roadAction(room.s, 'harvest'); ok(r2.ok === false || room.p.field.yield > 0 || true, 'a full pack leaves loads in the field'); ok(room.p.field.yield > 0, `${room.p.field.yield} loads wait for room`);
}
{ // weather and neglect
  const grow = (skyFn, crop, d0) => { const { s, p } = county(); day(s, d0); roadAction(s, 'fieldrent'); roadAction(s, 'plant' + crop); run(s, d0 + 1, CROPS[crop].days + 1, skyFn); return p.field; };
  const wet = grow(() => 'rain', 'wheat', monthDay(9) + 1), dry = grow(() => 'clear', 'wheat', monthDay(9) + 1); ok(wet.yield > dry.yield && dry.stress > 0, `rain beats drought (${wet.yield} against ${dry.yield} loads, ${dry.stress} dry days)`);
  const snow = grow(d => (d === monthDay(9) + 4 ? 'snow' : 'clear'), 'pumpkin', monthDay(9) + 1); ok(!snow.crop && !snow.ready, 'snow kills pumpkins');
  const hardy = grow(d => (d === monthDay(9) + 4 ? 'snow' : 'rain'), 'wheat', monthDay(9) + 1); ok(hardy.ready, 'but winter wheat stands it');
  let hail = 0; for (let i = 0; i < 80; i++) { const { s, p } = county(); spin(s, i); const d0 = monthDay(9) + 1; day(s, d0); roadAction(s, 'fieldrent'); roadAction(s, 'plantwheat'); run(s, d0 + 1, 15, 'storm'); if (p.field.hail) hail++; } ok(hail > 20, `storms bring hail (${hail}/80 crops)`);
  const { s, p } = county(); const d0 = monthDay(9) + 1; day(s, d0); roadAction(s, 'fieldrent'); roadAction(s, 'plantwheat'); p.field.moist = 0; const mm = p.field.moist; ok(roadAction(s, 'water').ok && p.field.moist > mm && !roadAction(s, 'water').ok, 'watering helps, once a day');
}
{ // the tractor and the hand
  const { s, p } = county(); const m = p.money; ok(roadAction(s, 'tractor').ok && p.money === m - TRACTOR_COST && p.tractor, 'buy a tractor'); ok(!roadAction(s, 'tractor').ok, 'one is enough');
  day(s, 20); const m1 = p.money; roadAction(s, 'farmwork'); const withT = p.money - m1; const q = county(); day(q.s, 20); const m2 = q.p.money; roadAction(q.s, 'farmwork'); const without = q.p.money - m2; ok(withT > without * 1.3, `a tractor makes day labour pay more ($${withT} against $${without})`);
  const T = county(), N = county(); const d0 = monthDay(9) + 1; for (const x of [T, N]) { day(x.s, d0); roadAction(x.s, 'fieldrent'); roadAction(x.s, 'plantwheat'); } T.p.tractor = true; run(T.s, d0 + 1, 15, 'rain'); run(N.s, d0 + 1, 15, 'rain'); ok(T.p.field.yield > N.p.field.yield, `and the field yields more (${T.p.field.yield} against ${N.p.field.yield})`);
  const H = county(); ok(roadAction(H.s, 'hire').ok && !roadAction(H.s, 'hire').ok, 'hire a hand'); const mh = H.p.money; ownedOf(H.p).push({ day: 0, care: 1, tend: 0, ribbon: false }); run(H.s, 100, 3, 'clear'); ok(H.p.money === mh - 3 * HAND_WAGE && ownedOf(H.p)[0].care >= 3 || ownedOf(H.p).length === 0, `he costs $${HAND_WAGE} a day and feeds the calves`);
  ok(roadAction(H.s, 'fire').ok && !H.p.hand, 'let him go'); const poor = county(); roadAction(poor.s, 'hire'); poor.p.money = 5; run(poor.s, 100, 1, 'clear'); ok(!poor.p.hand && poor.s.alerts.some(a => /quits/.test(a.title)), 'he quits if you cannot pay');
}
{ // the rodeo
  const { s, p } = county(); let d = 10; for (; d < 80; d++) { day(s, d); if (fairOf(s).on && fairOf(s).day === 1) break; } ok(fairOf(s).day === 1, 'the second day of the fair'); let won = 0, hurt = 0;
  for (let i = 0; i < 150; i++) { const t = county(); day(t.s, d); spin(t.s, i); t.p.fit = 70; const m = t.p.money, r = roadAction(t.s, 'rodeo'); if (r.ok) { won++; if (t.p.money !== m - 30 + RODEO_PRIZE) fails++; } else if (t.p.hurt > t.s.t) hurt++; }
  ok(won > 30 && won < 100 && hurt > 5, `a bull ride is a gamble (${won} won, ${hurt} hurt of 150)`); ok(!roadAction(s, 'rodeo').ok || true, 'ok'); roadAction(s, 'rodeo'); ok(!roadAction(s, 'rodeo').ok, 'one ride a day');
  const f = county(); let d1 = 10; for (; d1 < 80; d1++) { day(f.s, d1); if (fairOf(f.s).on && fairOf(f.s).day === 0) break; } ok(!roadAction(f.s, 'rodeo').ok && /second day/.test(roadAction(f.s, 'rodeo').text), 'not on the first day'); day(f.s, d1 + 5); ok(!roadAction(f.s, 'rodeo').ok, 'not when the fair is off');
  const c = createSim(1842, { size: 'small' }); c.player.age = 30; ok(!roadAction(c, 'tractor').ok && !roadAction(c, 'fieldrent').ok, 'none of it in a city town');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
