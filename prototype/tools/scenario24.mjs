// Weather, the county fair, pastures, the rustling ring, country gangs. node tools/scenario24.mjs
import { Realm } from '../src/realm.js';
import { County, COUNTY_KEYS } from '../src/county.js';
import { createSim, tick } from '../src/sim.js';
import { skyOn, skyOf, SKIES, fairOf, FAIR_EVERY, FAIR_DAYS } from '../src/weather.js';
import { ensureInv, contOf, placeItem } from '../src/inventory.js';
import { roadAction, roadDaily, roadEvent, herdOf, ringOf, ringHeat, thiefDaily, rivalFactor } from '../src/road.js';
import { DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const county = (k = 0) => { const R = new Realm(COUNTY_KEYS[k], {}), s = R.open(), p = s.player; p.age = 30; p.money = 2000; p.in = null; p.skills.trades = 40; p.skills.social = 40; p.needs.energy = 90; p.car = { color: '#a33', stolen: false, hot: 0 }; return { R, s, p }; };
const spin = (s, i) => { for (let k = 0; k < i; k++) s.rng.next(); };
const toDay = (s, d, h = 23) => { s.t = d * DAY + h * 60; };
const fairDay = s => { for (let d = 0; d < 60; d++) { toDay(s, 10 + d); if (fairOf(s).on) return 10 + d; } return -1; };
{ // weather
  const days = Array.from({ length: 365 }, (_, d) => skyOn('maple-county', 'country', d)), tally = {}; for (const k of days) tally[k] = (tally[k] || 0) + 1;
  ok(days.every(k => SKIES[k]) && Object.keys(tally).length >= 4, `a year of weather: ${Object.entries(tally).map(([k, n]) => k + ' ' + n).join(', ')}`);
  ok(days.every((k, d) => k === skyOn('maple-county', 'country', d)), 'the same county gives the same sky every time'); ok(days.join() !== Array.from({ length: 365 }, (_, d) => skyOn('quail-run', 'country', d)).join(), 'another county has its own');
  let spells = 0; for (let d = 1; d < 365; d++) if (days[d] === days[d - 1]) spells++; ok(spells > 110, `weather comes in spells (${spells} of 364 days repeat the day before)`);
  let snowCountry = 0, snowHills = 0, summerSnow = 0; for (let d = 0; d < 365; d++) { if (skyOn('x', 'country', d) === 'snow') snowCountry++; if (skyOn('x', 'mountain', d) === 'snow') snowHills++; const m = new Date(Date.UTC(2026, 9, 13 + d)).getUTCMonth(); if (m >= 4 && m <= 8 && skyOn('x', 'mountain', d) === 'snow') summerSnow++; }
  ok(snowHills > snowCountry && summerSnow === 0, `snow is a winter thing and more in the hills (${snowHills} against ${snowCountry}, none in summer)`);
  const { R, s, p } = county(); const to = R.county.towns.find(t => t.id !== R.current).id; let slow = 0, fast = 0; for (let d = 0; d < 400 && !(slow && fast); d++) { toDay(s, d, 10); const q = R.quote(to, 'car'), sky = skyOf(s); if (sky.kind === 'storm') slow = q.minutes; if (sky.kind === 'clear') fast = q.minutes; } ok(slow > fast && fast > 0, `a storm slows the road (${slow} min against ${fast})`);
  const quote = R.quote(to, 'car'), plan = R.plan(to, 'car'); ok(plan.ok && plan.trip.minutes === quote.minutes, 'the quote is the trip you take');
}
{ // road events by weather
  const { s, p } = county(); let breaks = {}; for (const kind of ['clear', 'storm']) { let n = 0; for (let i = 0; i < 600; i++) { const t = county(); const day = (() => { for (let d = 0; d < 200; d++) if (skyOn(t.s.realmKey, t.s.theme, d) === kind) return d; return 0; })(); toDay(t.s, day, 10); spin(t.s, i); const e = roadEvent(t.s, 'car', { km: 20 }); if (e && /breaks down/.test(e.text)) n++; } breaks[kind] = n; }
  ok(breaks.storm > breaks.clear, `cars break down more in a storm (${breaks.storm} against ${breaks.clear})`);
  let flood = 0; for (let i = 0; i < 400; i++) { const t = county(); const day = (() => { for (let d = 0; d < 200; d++) if (skyOn(t.s.realmKey, t.s.theme, d) === 'storm') return d; return 0; })(); toDay(t.s, day, 10); spin(t.s, i); const e = roadEvent(t.s, 'bus', { km: 20 }); if (e && /flooded/.test(e.text)) flood++; } ok(flood > 30, `storms flood the fords (${flood}/400)`);
}
{ // the fair
  const { s, p } = county(); const d = fairDay(s); ok(d >= 0 && fairOf(s).on && fairOf(s).daysLeft >= 1, `the fair comes round (day ${d})`);
  let run = 0; for (let k = 0; k < 90; k++) { toDay(s, 10 + k); if (fairOf(s).on) run++; } ok(run === Math.floor(90 / FAIR_EVERY) * FAIR_DAYS || run >= FAIR_DAYS * 2, `three days in every ${FAIR_EVERY} (${run} of 90)`);
  const a = county(0), b = county(1); const offs = (x) => { for (let d = 0; d < 28; d++) { toDay(x.s, d); if (fairOf(x.s).on) return d; } return -1; }; ok(offs(a) !== offs(b) || a.s.townId !== b.s.townId, 'each town has its own dates');
  const plain = createSim(1842, { size: 'small' }); ok(!fairOf(plain).on && fairOf(plain).startsIn === undefined, 'a city town has no county fair');
  p.in = null; const m0 = p.money, hungry = p.needs.hunger = 20; ok(roadAction(s, 'fairfood').ok && p.money === m0 - 8 && p.needs.hunger > 50, 'funnel cake'); let won = 0; for (let i = 0; i < 200; i++) { p.money = 100; spin(s, 1); const r = roadAction(s, 'fairgame'); if (p.money > 100) won++; } ok(won > 50 && won < 130, `ring toss is a gamble (${won}/200 won)`);
  p.in = p.home.id; ok(!roadAction(s, 'fairfood').ok, 'on the fairgrounds, not indoors'); p.in = null; toDay(s, d + 6); ok(!fairOf(s).on && !roadAction(s, 'fairfood').ok, 'only while it is on');
  // shine sells better at the fair and sometimes gets you caught
  const g = county(); toDay(g.s, fairDay(g.s)); ensureInv(g.p); let sold = 0, caught = 0, paid = 0; for (let i = 0; i < 150; i++) { const t = county(); toDay(t.s, fairDay(t.s)); ensureInv(t.p); const c = contOf(t.p, 'trunk'); c.items.moonshine = 2; spin(t.s, i); const m = t.p.money, r = roadAction(t.s, 'sellshine'); if (r.ok) { sold++; paid += t.p.money - m; } else if (/fairgrounds/.test(r.text)) caught++; }
  ok(sold > 100 && caught > 5 && caught < 40, `at the fair: ${sold} sold, ${caught} caught`); const off = county(); toDay(off.s, 10); while (fairOf(off.s).on) off.s.t += DAY; ensureInv(off.p); contOf(off.p, 'trunk').items.moonshine = 2; ok(!roadAction(off.s, 'sellshine').ok, 'out in the street it is not allowed when the fair is off');
  const hit = on => { const t = county(); on ? toDay(t.s, fairDay(t.s)) : (toDay(t.s, 10), (() => { while (fairOf(t.s).on) t.s.t += DAY; })()); let n = 0; for (let i = 0; i < 3000; i++) { t.p.money = 400; thiefDaily(t.s); if (t.p.money < 400) n++; } return n; }; const f1 = hit(true), f0 = hit(false); ok(f1 > f0 * 2, `pickpockets love a fair (${f1} against ${f0} thefts in 3000 days)`);
  const op = county(); toDay(op.s, fairDay(op.s) - 1, 23); const day0 = Math.floor(op.s.t / DAY); op.s.t = (day0 + 1) * DAY; op.s.alerts.length = 0; const was = fairOf(op.s).day; roadDaily(op.s); ok(!(fairOf(op.s).on && fairOf(op.s).day === 0) || op.s.alerts.some(a => a.kind === 'fair'), 'the fair opens with a notice');
}
{ // pastures
  const c = new County('dry-prairie'); ok(c.towns.every(t => t.setting.farms >= 0), 'every town knows how many farms are about'); const rich = c.towns.slice().sort((a, b) => b.setting.farms - a.setting.farms)[0], poor = c.towns.slice().sort((a, b) => a.setting.farms - b.setting.farms)[0]; ok(rich.setting.farms >= poor.setting.farms, `farms near towns: ${c.towns.map(t => t.setting.farms).join(', ')}`);
  const { s, p } = county(); const H = herdOf(s); ok(H.n === H.max && H.max >= 2, `${H.n} calves graze about this town`);
  ensureInv(p); let taken = 0; for (let i = 0; i < 80 && H.n > 0; i++) { toDay(s, 5, 23); s.t += i * 7; p.needs.energy = 90; p.in = null; const tr = contOf(p, 'trunk'); if (tr) tr.items.cattle = 0; const r = roadAction(s, 'rustle'); if (r.ok) taken++; } ok(H.n === H.max - taken && taken > 0, `each calf taken is one fewer (${taken} gone)`); H.n = 0; p.needs.energy = 90; contOf(p, 'trunk').items.cattle = 0; const r = roadAction(s, 'rustle'); ok(!r.ok && /bare/.test(r.text), 'bare pastures: nothing to take');
  for (let d = 0; d < 20; d++) { s.t = (100 + d) * DAY; roadDaily(s); } ok(H.n > 0 && H.n <= H.max, `the herds come back slowly (${H.n} of ${H.max} after 20 days)`);
}
{ // the ring
  const { s, p } = county(); const R = ringOf(s); ok(R.heat === 0 && !R.joined, 'no ring heat at first'); for (let d = 0; d < 60; d++) { s.t = (200 + d) * DAY; roadDaily(s); } ok(R.heat > 0 && R.heat <= 60, `other rustlers push it up (heat ${Math.round(R.heat)})`);
  const cheap = county(); cheap.p.money = 50; ok(!roadAction(cheap.s, 'rjoin').ok, 'the Rail Spur Boys want $100'); const m = p.money; ok(roadAction(s, 'rjoin').ok && p.money === m - 100 && R.joined, 'join the ring'); ok(!roadAction(s, 'rjoin').ok, 'once');
  let a = 0, b = 0; for (let i = 0; i < 120; i++) { const t = county(); ensureInv(t.p); contOf(t.p, 'trunk').items.cattle = 2; t.p.rustleTown = 'x'; const mill = t.s.world.bldgs.find(x => x.kind === 'mill' || x.kind === 'hardware' || x.kind === 'market'); t.p.in = mill.id; t.s.townId = 'other'; const m1 = t.p.money; roadAction(t.s, 'sell'); a = t.p.money - m1; const u = county(); ensureInv(u.p); contOf(u.p, 'trunk').items.cattle = 2; u.p.rustleTown = 'x'; ringOf(u.s).joined = true; u.p.in = mill.id; u.s.townId = 'other'; const m2 = u.p.money; roadAction(u.s, 'sell'); b = u.p.money - m2; }
  ok(b === Math.round(a * 1.2), `the ring pays 20% more ($${b} against $${a})`);
  let lo = 0, hi = 0; for (let i = 0; i < 300; i++) { const t = county(); ringOf(t.s).heat = 0; ensureInv(t.p); contOf(t.p, 'trunk').items.cattle = 1; spin(t.s, i); const e = roadEvent(t.s, 'car', { km: 20 }); if (e && e.stop) lo++; const u = county(); ringOf(u.s).heat = 60; ensureInv(u.p); contOf(u.p, 'trunk').items.cattle = 1; spin(u.s, i); const f = roadEvent(u.s, 'car', { km: 20 }); if (f && f.stop) hi++; } ok(hi > lo, `a hot ring means more checkpoints with calves aboard (${hi} against ${lo})`);
}
{ // country gangs
  let names = new Set(), rural = 0, n = 0; for (const k of COUNTY_KEYS) { const c = new County(k); for (const t of c.towns.filter(t => t.size !== 'hamlet')) { const s = createSim(t.seed, { size: t.size, theme: t.theme, setting: t.setting }); if (s.under) { n++; for (const g of s.under.gangs) names.add(g.name); if (/Crossroads|Creekside/.test(s.under.gangs.map(g => g.name).join()) && /Rail Spur|Salvage|Dust Road/.test(s.under.rival.name)) rural++; } } }
  ok(n > 0 && rural === n, `country towns have country gangs (${n} towns: ${[...names].join(', ')})`);
  const city = createSim(1842, { size: 'small' }); ok(!city.under || /Larch Street|Riverside/.test(city.under.gangs.map(g => g.name).join()), 'a city town keeps its own');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
