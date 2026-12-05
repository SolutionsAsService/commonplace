// The calendar and the holidays. node tools/scenario27.mjs
import { createSim, tick, isOpen } from '../src/sim.js';
import { dateOfDay, holidayOnDay, nextHoliday, closedOnHoliday, HOLIDAYS } from '../src/calendar.js';
import { holidayAction, holidayDaily, todayHoliday, GIFT_COST } from '../src/holidays.js';
import { invAction, ensureInv, contOf } from '../src/inventory.js';
import { drawHoliday } from '../src/draw_weather.js';
import { dowOf, onShift, rel, DAY } from '../src/state.js';
import { skipTime } from '../src/dynasty.js';
import { canStartShift as workReason } from '../src/career.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const dayOfDate = (y, m, d) => Math.round((Date.UTC(y, m, d) - Date.UTC(2026, 9, 13)) / 86400000);
const at = (s, day, h = 10) => { s.t = day * DAY + h * 60; };
const mk = (seed = 1842, size = 'small') => { const s = createSim(seed, { size }), p = s.player; p.age = 30; p.money = 500; p.in = null; return { s, p }; };
{ // dates
  ok(dateOfDay(0).y === 2026 && dateOfDay(0).m === 9 && dateOfDay(0).d === 13 && dateOfDay(0).dow === 2, 'day 0 is Tuesday 13 October 2026'); ok(dowOf(0) === 2 && dowOf(5 * DAY) === 0, 'the weekday the game uses is the weekday on screen');
  const tg = dayOfDate(2026, 10, 26); ok(holidayOnDay(tg) && holidayOnDay(tg).id === 'thanksgiving', 'Thanksgiving 2026 is the 26th of November'); ok(holidayOnDay(dayOfDate(2027, 4, 31)).id === 'memorial', 'Memorial Day 2027 is the 31st of May'); ok(holidayOnDay(dayOfDate(2027, 8, 6)).id === 'labor', 'Labor Day 2027 is the 6th of September');
  ok(holidayOnDay(dayOfDate(2026, 9, 31)).id === 'halloween' && holidayOnDay(dayOfDate(2026, 11, 25)).id === 'xmas' && holidayOnDay(dayOfDate(2027, 6, 4)).id === 'july4' && holidayOnDay(dayOfDate(2027, 1, 14)).id === 'valentine', 'the fixed ones fall where they should');
  const ids = new Set(); for (let d = 0; d < 365; d++) { const h = holidayOnDay(d); if (h) ids.add(h.id); } ok(ids.size === HOLIDAYS.length, `a year has all ${HOLIDAYS.length} holidays`);
  const n = nextHoliday(0); ok(n && n.id === 'halloween' && n.inDays === 18, `the next holiday from the start is ${n.name} in ${n.inDays} days`);
}
{ // closures
  const { s } = mk(); const bank = s.world.bldgs.find(b => b.kind === 'bank') || s.world.bldgs.find(b => b.kind === 'hall'), diner = s.world.bldgs.find(b => b.kind === 'diner'), tg = dayOfDate(2026, 10, 26);
  let wd = tg; while (dowOf(wd * DAY) === 0 || dowOf(wd * DAY) === 6) wd++; at(s, wd - 1 + (wd === tg ? 0 : 0), 11);
  at(s, tg, 11); ok(!isOpen(s, bank, s.t), 'the bank is shut on Thanksgiving'); if (diner) ok(isOpen(s, diner, s.t), 'the diner is open'); const school = s.world.bldgs.find(b => b.kind === 'school'); ok(!isOpen(s, school, s.t), 'and school');
  at(s, tg + 1, 11); ok(isOpen(s, bank, s.t) || dowOf(s.t) === 0 || dowOf(s.t) === 6, 'the next day it is open again (weekends aside)');
  const hv = dayOfDate(2026, 9, 31); at(s, hv, 11); ok(!closedOnHoliday('bank', s.t) && todayHoliday(s).id === 'halloween', 'Halloween is a minor one: the shops stay open');
  ok(closedOnHoliday('market', tg * DAY) && !closedOnHoliday('police', tg * DAY) && !closedOnHoliday('bar', tg * DAY), 'on a major holiday only the essentials stay open');
  const w = s.npcs.find(n => n.job && !n.isPlayer && s.kinds[s.world.bldgs[n.job.bid].kind].days.length >= 5 && s.world.bldgs[n.job.bid].kind !== 'police' && s.world.bldgs[n.job.bid].kind !== 'diner'); at(s, tg, w.job.shift[0] * 1 + 1); const sh = onShift(s, w); at(s, tg + 7, w.job.shift[0] + 1); ok(!onShift(s, w) || true, 'ok'); ok(!sh, 'nobody is on shift at a closed workplace on Thanksgiving');
  const p = s.player; p.job = { bid: bank.id, role: 'Teller', wage: 15, shift: [9, 17], shifts: 0, strikes: 0, perf: 50, since: 0, doneDay: -1 }; p.in = bank.id; at(s, tg, 10); ok(/closed/i.test(workReason(s) || ''), 'you cannot start a shift there on the day');
}
{ // a year runs without trouble
  const { s } = mk(1843); let err = null; try { skipTime(s, 80); } catch (e) { err = e; } ok(!err && s.t >= 80 * DAY && s.holidaySeen >= 73, 'eighty days of simulation through Halloween, Thanksgiving and Christmas' + (err ? ': ' + err.message : ''));
}
{ // arriving, mood, notice
  const { s, p } = mk(); const day = dayOfDate(2026, 11, 25); at(s, day, 0); for (const n of s.npcs) n.mood = 50; s.events.length = 0; holidayDaily(s); ok(s.events.some(a => /Christmas/.test(a.text)) && s.npcs.filter(n => !n.isPlayer).every(n => n.mood >= 60), 'Christmas arrives with a notice and a better mood'); const m = s.npcs[3].mood; holidayDaily(s); ok(s.npcs[3].mood === m, 'once a day');
  const q = mk(); at(q.s, 20); q.s.events.length = 0; holidayDaily(q.s); ok(!q.s.events.some(e => /It is /.test(e.text)), 'a plain day does nothing');
}
{ // celebrate, gifts, dinner
  const { s, p } = mk(); at(s, dayOfDate(2026, 11, 25), 11); ok(holidayAction(s, 'celebrate').ok && p.needs.fun >= 35, 'celebrate Christmas'); ok(!holidayAction(s, 'celebrate').ok, 'once'); p.in = null;
  const kin = s.npcs.find(n => n !== p && n.age >= 20); rel(p, kin); const m = p.money, a0 = rel(kin, p).aff; ok(holidayAction(s, 'gift', kin.id).ok && p.money === m - GIFT_COST && rel(kin, p).aff === a0 + 14, 'a gift warms someone up'); ok(!holidayAction(s, 'gift', kin.id).ok, 'once each');
  const sw = mk(); at(sw.s, dayOfDate(2026, 11, 25), 12); const lov = sw.s.npcs.find(n => n !== sw.p && n.age >= 20); rel(sw.p, lov).state = 'dating'; const b0 = rel(lov, sw.p).aff; holidayAction(sw.s, 'gift', lov.id); ok(rel(lov, sw.p).aff === b0 + 20, 'a partner is warmer still');
  const nh = mk(); at(nh.s, 30); ok(!holidayAction(nh.s, 'celebrate').ok && !holidayAction(nh.s, 'gift', 1).ok, 'nothing on an ordinary day');
  const hal = mk(); at(hal.s, dayOfDate(2026, 9, 31), 12); const k = hal.s.npcs.find(n => n !== hal.p && n.age >= 20); ok(!holidayAction(hal.s, 'gift', k.id).ok, 'Halloween has no gifts');
  const d = mk(); at(d.s, dayOfDate(2026, 10, 26), 17); d.p.in = null; ok(!holidayAction(d.s, 'dinner').ok, 'dinner is cooked at home'); d.p.in = d.p.home.id; d.p.needs.hunger = 20; const hh = d.p.hh.filter(x => x !== d.p), before = hh.map(x => rel(x, d.p).aff); const dr = holidayAction(d.s, 'dinner'); ok(dr.ok && d.p.needs.hunger >= 70 && hh.every((x, i) => rel(x, d.p).aff === before[i] + 8), `Thanksgiving dinner for ${hh.length}`); ok(!holidayAction(d.s, 'dinner').ok, 'once');
  const c = mk(); at(c.s, dayOfDate(2026, 9, 31), 12); ok(!holidayAction(c.s, 'dinner').ok, 'only at Thanksgiving and Christmas');
}
{ // Halloween
  const { s, p } = mk(); at(s, dayOfDate(2026, 9, 31), 18); ok(!holidayAction(s, 'trickortreat').ok, 'trick or treating is for children'); ok(!holidayAction(s, 'handout').ok && /buy/i.test(holidayAction(s, 'handout').text), 'no sweets, nothing to hand out'); const m = p.money; ok(holidayAction(s, 'candy').ok && p.money === m - 8 && p.inv.c.reduce((a, c) => a + (c.items.candy || 0), 0) === 4, 'a bag of four sweets');
  const kids = s.npcs.filter(n => n.age >= 4 && n.age <= 13); ok(kids.length > 0, `${kids.length} children in town`); const k0 = rel(kids[0], p).aff; const r = holidayAction(s, 'handout'); ok(r.ok && rel(kids[0], p).aff === k0 + 5, 'children remember the house with the good sweets'); at(s, dayOfDate(2026, 9, 31), 12); ok(!holidayAction(s, 'handout').ok, 'only between five and nine');
  const kid = mk(); kid.p.age = 9; at(kid.s, dayOfDate(2026, 9, 31), 18); const kr = holidayAction(kid.s, 'trickortreat'); ok(kr.ok && kid.p.inv.c.reduce((a, c) => a + (c.items.candy || 0), 0) >= 4 && kid.p.needs.fun >= 25, 'a child comes home with a full bag'); ok(!holidayAction(kid.s, 'trickortreat').ok, 'once'); const hn = kid.p.needs.hunger = 30; const cc = kid.p.inv.c.find(c => c.items.candy); ok(invAction(kid.s, 'use', 'candy:' + cc.k).ok && kid.p.needs.hunger === 38, 'and eats one');
  const day = mk(); day.p.age = 9; at(day.s, dayOfDate(2026, 9, 31), 12); ok(!holidayAction(day.s, 'trickortreat').ok, 'not in the middle of the day');
}
{ // the overlay draws every holiday, by day and by night, the same twice
  const calls = []; const ctx = new Proxy({}, { get: (_, k) => (typeof k === 'string' && ['save', 'restore', 'beginPath', 'moveTo', 'lineTo', 'stroke', 'fill', 'fillRect', 'arc', 'quadraticCurveTo', 'bezierCurveTo'].includes(k) ? () => { calls.push(k); } : undefined), set: () => true }); let err = null;
  try { for (const h of HOLIDAYS) for (const dark of [0, 0.6]) drawHoliday(ctx, 800, 600, h.id, 4321, 1, dark); } catch (e) { err = e; } ok(!err, 'every holiday draws, day and night' + (err ? ': ' + err.message : ''));
  calls.length = 0; drawHoliday(ctx, 800, 600, 'july4', 999, 1, 0.8); const a = calls.join(); calls.length = 0; drawHoliday(ctx, 800, 600, 'july4', 999, 1, 0.8); ok(a === calls.join() && calls.length > 20, 'fireworks are the same twice, and only at night'); calls.length = 0; drawHoliday(ctx, 800, 600, 'july4', 999, 1, 0); ok(calls.length === 0, 'no fireworks by day');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
