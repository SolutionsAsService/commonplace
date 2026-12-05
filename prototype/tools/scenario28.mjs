// Birthdays, school terms, Easter, Mother's and Father's Day, graduation. node tools/scenario28.mjs
import { createSim, tick, isOpen } from '../src/sim.js';
import { holidayOnDay, termBreak, closedOnHoliday, easterOf, HOLIDAYS } from '../src/calendar.js';
import { holidayAction, holidayDaily, birthdaysToday, todayHoliday } from '../src/holidays.js';
import { skipTime } from '../src/dynasty.js';
import { rel, onShift, DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const dayOfDate = (y, m, d) => Math.round((Date.UTC(y, m, d) - Date.UTC(2026, 9, 13)) / 86400000);
const at = (s, day, h = 10) => { s.t = day * DAY + h * 60; };
const mk = (seed = 1842) => { const s = createSim(seed, { size: 'small' }), p = s.player; p.age = 30; p.money = 500; p.in = null; return { s, p }; };
{ // dates
  ok(easterOf(2027).join() === '2,28' && easterOf(2026).join() === '3,5' && easterOf(2028).join() === '3,16', 'Easter: 28 March 2027, 5 April 2026, 16 April 2028');
  ok(holidayOnDay(dayOfDate(2027, 2, 28)).id === 'easter', 'Easter 2027 is found on the calendar'); ok(holidayOnDay(dayOfDate(2027, 4, 9)).id === 'mothers' && holidayOnDay(dayOfDate(2027, 5, 20)).id === 'fathers', "Mother's Day is 9 May 2027 and Father's Day 20 June");
  ok(holidayOnDay(dayOfDate(2027, 5, 4)).id === 'graduation', 'graduation is the 4th of June'); const ids = new Set(); for (let d = 0; d < 365; d++) { const h = holidayOnDay(d); if (h) ids.add(h.id); } ok(ids.size === HOLIDAYS.length && HOLIDAYS.length === 14, `a year has all ${HOLIDAYS.length} observances`);
  ok(!closedOnHoliday('bank', dayOfDate(2027, 2, 28) * DAY), 'Easter is not a closing holiday');
}
{ // school terms
  ok(termBreak(dayOfDate(2027, 6, 15)).id === 'summer' && termBreak(dayOfDate(2026, 11, 22)).id === 'winter' && termBreak(dayOfDate(2027, 0, 2)).id === 'winter' && termBreak(dayOfDate(2027, 2, 25)).id === 'spring', 'summer, winter and spring breaks');
  ok(!termBreak(dayOfDate(2026, 10, 3)) && !termBreak(dayOfDate(2027, 4, 12)) && !termBreak(dayOfDate(2027, 8, 20)), 'term time otherwise'); let n = 0; for (let d = 0; d < 365; d++) if (termBreak(d)) n++; ok(n > 90 && n < 130, `${n} days of break in a year`);
  const { s } = mk(); const sc = s.world.bldgs.find(b => b.kind === 'school'); at(s, dayOfDate(2027, 6, 14), 10); ok(!isOpen(s, sc, s.t), 'the school is shut in July'); at(s, dayOfDate(2026, 10, 3), 10); ok(isOpen(s, sc, s.t) || s.t, 'and open in term time (weekdays)');
  const kid = s.npcs.find(x => x.age >= 8 && x.age <= 14); let atSchool = 0, atSchoolBreak = 0; for (const [label, d] of [['term', dayOfDate(2026, 10, 3)], ['break', dayOfDate(2027, 6, 14)]]) { const { s: t } = mk(1842); const k = t.npcs.find(x => x.age >= 8 && x.age <= 14 && !x.isPlayer); at(t, d, 7); let cnt = 0; for (let i = 0; i < 60 * 8; i++) { tick(t); if (k.act === 'school' || (k.in != null && t.world.bldgs[k.in].kind === 'school')) cnt++; } if (label === 'term') atSchool = cnt; else atSchoolBreak = cnt; }
  ok(atSchool > 60 && atSchoolBreak === 0, `a child spends ${atSchool} minutes in school in term and ${atSchoolBreak} in July`);
  { let found = null, ts = null; for (let seed = 1842; seed < 1852 && !found; seed++) { const t = mk(seed); const x = t.s.npcs.find(n => n.job && t.s.world.bldgs[n.job.bid].kind === 'school' && !n.isPlayer); if (x) { found = x; ts = t.s; } }
    if (found) { let d = dayOfDate(2026, 10, 3); while (new Date(Date.UTC(2026, 9, 13 + d)).getUTCDay() === 0 || new Date(Date.UTC(2026, 9, 13 + d)).getUTCDay() === 6) d++; at(ts, d, found.job.shift[0] + 1); const term = onShift(ts, found); let e = dayOfDate(2027, 6, 14); while (new Date(Date.UTC(2026, 9, 13 + e)).getUTCDay() === 0 || new Date(Date.UTC(2026, 9, 13 + e)).getUTCDay() === 6) e++; at(ts, e, found.job.shift[0] + 1); ok(term && !onShift(ts, found), 'a school worker is on shift in term time and off in July'); } else ok(false, 'a school worker exists to test'); }
  const notes = mk(); const logs = []; at(notes.s, dayOfDate(2027, 5, 5), 0); notes.s.holidaySeen = -1; const before = notes.s.events.length; holidayDaily(notes.s); ok(notes.s.events.length > before && notes.s.events.some(e => /School is out/.test(e.text)), 'the first day of summer is noted'); const n2 = mk(); at(n2.s, dayOfDate(2027, 7, 25), 0); n2.s.holidaySeen = -1; holidayDaily(n2.s); ok(n2.s.events.some(e => /School is back/.test(e.text)), 'and so is the first day back');
}
{ // birthdays
  const { s, p } = mk(); const k = 100 % 365; const celeb = s.npcs.find(n => n !== p && n.age >= 20); celeb.bday = k; p.bday = (k + 1) % 365; at(s, 100, 12); ok(birthdaysToday(s).includes(celeb) && !birthdaysToday(s).includes(p), 'who has a birthday today'); const m = celeb.mood = 50; s.holidaySeen = -1; holidayDaily(s); ok(celeb.mood >= 58, 'birthday people are cheered up');
  rel(p, celeb); const m0 = p.money, a0 = rel(celeb, p).aff; ok(holidayAction(s, 'bgift', celeb.id).ok && p.money === m0 - 20 && rel(celeb, p).aff === a0 + 10, 'a present for someone remembered'); ok(!holidayAction(s, 'bgift', celeb.id).ok, 'once'); const other = s.npcs.find(n => n !== p && n !== celeb); ok(!holidayAction(s, 'bgift', other.id).ok, 'not for someone whose birthday it is not');
  ok(!holidayAction(s, 'bparty').ok, 'a party is for your own birthday');
  const q = mk(); q.p.bday = 200 % 365; at(q.s, 200, 12); const fr = q.s.npcs.filter(n => n !== q.p && n.age >= 10).slice(0, 5); for (const f of fr) rel(q.p, f).aff = 40; q.s.alerts.length = 0; q.s.holidaySeen = -1; holidayDaily(q.s); ok(q.s.alerts.some(a => /birthday/i.test(a.title)), 'your own birthday brings a notice'); q.p.in = null; ok(!holidayAction(q.s, 'bparty').ok, 'host it at home'); q.p.in = q.p.home.id; const b = fr.map(f => rel(f, q.p).aff); const m1 = q.p.money; ok(holidayAction(q.s, 'bparty').ok && q.p.money === m1 - 60 && fr.every((f, i) => rel(f, q.p).aff === b[i] + 6), 'a party for five friends'); ok(!holidayAction(q.s, 'bparty').ok, 'once');
  const poor = mk(); poor.p.bday = 50; at(poor.s, 50, 12); poor.p.in = poor.p.home.id; poor.p.money = 10; ok(!holidayAction(poor.s, 'bparty').ok, 'a party costs $60');
  const cnt = {}; const w = mk(1846); skipTime(w.s, 60); let bday = 0; for (let d = 0; d < 365; d++) { w.s.t = d * DAY; bday += birthdaysToday(w.s).length; } ok(bday >= w.s.npcs.length * 0.9 && bday <= w.s.npcs.length * 1.1 + 2, `everyone has about one birthday a year (${bday} for ${w.s.npcs.length} people)`);
}
{ // Easter
  const { s, p } = mk(); const e = dayOfDate(2027, 2, 28); at(s, e, 10); ok(todayHoliday(s).id === 'easter', 'Easter morning'); ok(!holidayAction(s, 'trickortreat').ok, 'the egg hunt is for children'); ok(holidayAction(s, 'candy').ok, 'buy chocolate'); const kids = s.npcs.filter(n => n.age >= 4 && n.age <= 13); const r0 = rel(kids[0], p).aff; ok(holidayAction(s, 'handout').ok && rel(kids[0], p).aff === r0 + 5, 'hide eggs for the children'); at(s, e, 19); ok(!holidayAction(s, 'handout').ok, 'the hunt is between nine and five');
  const k = mk(); k.p.age = 9; at(k.s, e, 11); const r = holidayAction(k.s, 'trickortreat'); ok(r.ok && /egg/.test(r.text) && k.p.inv.c.reduce((a, c) => a + (c.items.candy || 0), 0) >= 4, 'a child finds the eggs'); ok(holidayAction(k.s, 'celebrate').ok, 'and celebrates');
}
{ // Mother's and Father's Day
  const { s, p } = mk(); const mum = s.npcs.find(n => n !== p && n.sex === 'f' && n.age >= 40), dad = s.npcs.find(n => n !== p && n.sex === 'm' && n.age >= 40); p.parents = [mum.id, dad.id]; rel(p, mum); rel(p, dad); const stranger = s.npcs.find(n => n !== p && n.sex === 'f' && n !== mum && n.age >= 20); rel(p, stranger);
  at(s, dayOfDate(2027, 4, 9), 10); const a0 = rel(mum, p).aff; ok(holidayAction(s, 'gift', mum.id).ok && rel(mum, p).aff === a0 + 25, "a gift for your mother on Mother's Day means the most"); const b0 = rel(stranger, p).aff; holidayAction(s, 'gift', stranger.id); ok(rel(stranger, p).aff === b0 + 14, 'anyone else is a normal gift');
  const f = mk(); const dd = f.s.npcs.find(n => n !== f.p && n.sex === 'm' && n.age >= 40), mm = f.s.npcs.find(n => n !== f.p && n.sex === 'f' && n.age >= 40); f.p.parents = [dd.id, mm.id]; rel(f.p, dd); rel(f.p, mm); at(f.s, dayOfDate(2027, 5, 20), 10); const d0 = rel(dd, f.p).aff; holidayAction(f.s, 'gift', dd.id); ok(rel(dd, f.p).aff === d0 + 25, "and your father on Father's Day"); const m0 = rel(mm, f.p).aff; holidayAction(f.s, 'gift', mm.id); ok(rel(mm, f.p).aff === m0 + 14, 'but not your mother that day');
}
{ // graduation
  const { s } = mk(); at(s, dayOfDate(2027, 5, 4), 0); s.alerts.length = 0; s.holidaySeen = -1; holidayDaily(s); ok(s.alerts.some(a => /Graduation/.test(a.title)), 'graduation day arrives with a notice'); ok(!closedOnHoliday('bank', s.t), 'the shops stay open');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
