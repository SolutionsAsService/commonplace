// Slice 40, local festivals: a three-day occasion once a year, chosen by each county town's land.
// node tools/scenario33.mjs
import { Realm } from '../src/realm.js';
import { COUNTY_KEYS } from '../src/county.js';
import { createSim, snapshotHash } from '../src/sim.js';
import { skipTime } from '../src/dynasty.js';
import { festivalOf, festivalDaily, festivalAction, festivalOdds, FESTIVALS, FEST_DAYS, FEST_ENTRY, FEST_FEAST } from '../src/festivals.js';
import { dateOfDay } from '../src/calendar.js';
import { DAY, dayOf, rel } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const county = (k = 0) => { const R = new Realm(COUNTY_KEYS[k], {}), s = R.open(), p = s.player; p.money = 500; p.needs.energy = 90; p.in = null; return { R, s, p }; };
const day = (s, d, h = 12) => { s.t = d * DAY + h * 60; };
const stub = (R, t) => ({ theme: t.theme, townId: t.id, townName: t.name, setting: t.setting, t: 0 });
const firstDay = (q, limit = 900) => { for (let d = 0; d < limit; d++) if (festivalOf(q, d).on) return d; return -1; };
const startDay = q => { const a = festivalOf(q, 0); return a.on ? festivalOf(q, a.start + FEST_DAYS).start : a.start; };

{ // the calendar: one three-day occasion a year, in the right month, from the land around the town
  const { R, s } = county(), f = festivalOf(s, 0);
  ok(f.id && FESTIVALS[f.id] && f.name.includes(s.townName), `${f.name} belongs to ${s.townName} (${s.setting.kind})`);
  ok(!festivalOf(createSim(1842, { size: 'small' }), 100).id, 'a city-theme town has no local festival');
  const d = startDay(s), f0 = festivalOf(s, d);
  ok(d >= 0 && f0.on && festivalOf(s, d).day === 0 && festivalOf(s, d + 1).day === 1 && festivalOf(s, d + 2).daysLeft === 1 && !festivalOf(s, d + FEST_DAYS).on, `it lasts exactly ${FEST_DAYS} days`);
  ok(dateOfDay(d).m === FESTIVALS[f.id].month, `${f.id} falls in its own month`);
  ok(festivalOf(s, d - 1).startsIn === 1 && festivalOf(s, d).start === festivalOf(s, d + 2).start, 'the countdown and the start date agree');
  let seen = 0; for (let k = d + FEST_DAYS; k < d + 400; k++) if (festivalOf(s, k).on) seen++;
  ok(seen === FEST_DAYS, `one occasion in the following year (${seen} festival days)`);
  ok(JSON.stringify(festivalOf(s, d)) === JSON.stringify(festivalOf(s, d)) && s.rng.a === s.rng.a, 'a pure function of town, year and day');
}

{ // each town in the county has its own kind and its own date
  for (const key of COUNTY_KEYS.slice(0, 3)) {
    const R = new Realm(key, {}), towns = R.county.towns, info = towns.map(t => { const q = stub(R, t), d = firstDay(q); return { name: t.name, kind: festivalOf(q, d).id, start: d, setting: t.setting.kind }; });
    ok(info.every(x => x.start >= 0 && x.kind), `${key}: all ${info.length} towns have a festival`);
    ok(new Set(info.map(x => x.start)).size > 1, `${key}: the towns do not all hold it on the same day (${new Set(info.map(x => x.start)).size} dates)`);
    const water = info.filter(x => /lake|river/.test(x.setting)), farm = info.filter(x => /prairie|crossroads/.test(x.setting));
    ok(water.every(x => x.kind === 'regatta') && farm.every(x => x.kind === 'harvest'), `${key}: water towns get a regatta, farm towns a harvest fair`);
  }
}

{ // the morning hook: news, a town in a better mood, no modal alerts during a time skip
  const { s } = county(), d = startDay(s);
  day(s, d); s.events.length = 0; s.alerts.length = 0;
  const mood = s.npcs.reduce((a, n) => a + n.mood, 0) / s.npcs.length;
  festivalDaily(s); festivalDaily(s);
  ok(s.events.filter(e => /opens for three days/.test(e.text)).length === 1 && s.festSeen === festivalOf(s).start, 'the festival opens once, as news');
  ok(s.npcs.reduce((a, n) => a + n.mood, 0) / s.npcs.length > mood && s.alerts.length === 0, 'the town is in a better mood and no pop-up is queued');
  skipTime(s, 30); ok(!s.alerts.some(a => /festival/i.test(a.title || '')), 'a time skip queues no festival modals');
}

{ // the verbs: refusals, prices, limits and effects
  const { s, p } = county(), d = startDay(s); day(s, d);
  ok(festivalAction(s, 'what').ok === false, 'an unknown verb refuses');
  p.in = p.home.id; ok(!festivalAction(s, 'join').ok && /Leave the building/.test(festivalAction(s, 'join').text), 'indoors refuses with cause and step');
  p.in = null; day(s, d, 8); ok(!festivalAction(s, 'join').ok, 'before nine refuses');
  day(s, d, 21); ok(!festivalAction(s, 'join').ok, 'after nine at night refuses');
  day(s, d); const fun = p.needs.fun, social = p.needs.social;
  ok(festivalAction(s, 'join').ok && p.needs.fun > fun && p.needs.social > social, 'joining in lifts fun and social');
  ok(!festivalAction(s, 'join').ok, 'once a day');
  const m = p.money; ok(festivalAction(s, 'feast').ok && p.money === m - FEST_FEAST && p.needs.hunger > 0 && !festivalAction(s, 'feast').ok, `a feast costs $${FEST_FEAST}, once a day`);
  p.money = 0; const cr = festivalAction(s, 'contest'); ok(!cr.ok && /\$15/.test(cr.text) && /help set up/.test(cr.text), 'the contest names its price and the free alternative');
  p.money = 500; const c0 = p.money, rr = festivalAction(s, 'contest'); ok(['You win', 'You lose'].some(x => rr.text.startsWith(x)) && p.money !== c0, `the $${FEST_ENTRY} contest has a result`);
  ok(!festivalAction(s, 'contest').ok, 'one contest entry a day');
  const folk = s.npcs.filter(n => !n.isPlayer).slice(0, 5), a0 = rel(folk[0], p).aff, e0 = p.needs.energy;
  ok(festivalAction(s, 'help').ok && rel(folk[0], p).aff > a0 && p.needs.energy < e0, 'helping costs energy and earns affection');
  p.needs.energy = 5; day(s, d + 1); ok(festivalOf(s).on && !festivalAction(s, 'help').ok && /Too tired/.test(festivalAction(s, 'help').text), 'too tired to help');
  day(s, d + FEST_DAYS); ok(!festivalAction(s, 'join').ok && /county fair/.test(festivalAction(s, 'join').text), 'when it is over, the refusal says what is next');
}

{ // replay with commands, and no drift in the simulation RNG stream
  const run = () => {
    const { s, p } = county(), d = startDay(s); day(s, d);
    const f = festivalOf(s); ok(f.on, 'the festival is on for the replay');
    festivalAction(s, 'join'); festivalAction(s, 'feast'); festivalAction(s, 'contest'); festivalAction(s, 'help');
    return { s, p };
  };
  const a = run(), b = run();
  ok(snapshotHash(a.s) === snapshotHash(b.s) && a.p.money === b.p.money && a.p.needs.fun === b.p.needs.fun, 'the same seed, day and festival commands replay identically');
}

{ // the odds are public, and helping earlier in the week changes them
  const { s, p } = county(), d = startDay(s); day(s, d);
  const f = festivalOf(s), o0 = festivalOdds(s, f);
  p.skills[f.skill] = 0; const low = festivalOdds(s, f); p.skills[f.skill] = 100; const high = festivalOdds(s, f);
  ok(low < high && low >= 0.1 && high <= 0.9, `the odds rise with the festival's skill (${Math.round(low * 100)}% to ${Math.round(high * 100)}%)`);
  p.skills[f.skill] = 20; p.needs.energy = 90; festivalAction(s, 'help');
  ok(p.festHelp === f.start, 'helping set up is remembered for the rest of the festival');
  const withHelp = festivalOdds(s, f); p.festHelp = null;
  ok(Math.abs(withHelp - festivalOdds(s, f) - 0.1) < 1e-9, 'and gives the stated +10% draw in the contest');
  ok(o0 > 0 && o0 < 1, 'the odds are a real number the panel can print');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
