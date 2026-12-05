// Funerals, anniversaries, summer jobs, the parade. node tools/scenario29.mjs
import { createSim, tick } from '../src/sim.js';
import { die } from '../src/family.js';
import { makeCouple } from '../src/romance.js';
import { funeralToday, funeralOpen, milestoneAction, milestoneDaily, anniversaryOf, scheduleFuneral, FLOWERS_COST, ANNIVERSARY_DINNER, SUMMER_PAY } from '../src/milestones.js';
import { skipTime } from '../src/dynasty.js';
import { rel, DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const dayOfDate = (y, m, d) => Math.round((Date.UTC(y, m, d) - Date.UTC(2026, 9, 13)) / 86400000);
const at = (s, day, h = 10) => { s.t = day * DAY + h * 60; };
const mk = (seed = 1842) => { const s = createSim(seed, { size: 'small' }), p = s.player; p.age = 30; p.money = 500; p.in = null; return { s, p }; };
{ // a death schedules a funeral three days on
  const { s, p } = mk(); at(s, 20, 9); const v = s.npcs.find(n => n !== p && n.age >= 60) || s.npcs.find(n => n !== p && n.age >= 30); const kin = (v.hh || []).filter(x => x !== v).map(x => x.id); die(s, v);
  const f = (s.funerals || [])[0]; ok(f && f.id === v.id && f.day === 23 && f.name === v.name, `${v.name}'s funeral is set for day ${f && f.day}`); ok(!funeralToday(s), 'not today'); at(s, 23, 9); ok(funeralToday(s) && !funeralOpen(s), 'on the day, but the service has not started'); at(s, 23, 11); ok(funeralOpen(s), 'it is open from ten'); at(s, 23, 15); ok(!funeralOpen(s), 'and over by two'); at(s, 24, 11); ok(!funeralToday(s), 'the day after, nothing');
  ok(f.kin.length >= kin.filter(i => i !== p.id).length - 0 || kin.length === 0, 'the household is recorded as kin');
}
{ // attending
  const { s, p } = mk(); const v = s.npcs.find(n => n !== p && n.age >= 40 && n.hh && n.hh.length > 1), fam = v.hh.filter(x => x !== v && x !== p); scheduleFuneral(s, v, fam.map(x => x.id)); const f = s.funerals[0]; at(s, f.day, 11); const k = fam[0];
  p.in = p.home.id; ok(!milestoneAction(s, 'funeral').ok, 'go out to the chapel'); p.in = null; const a0 = rel(k, p).aff, soc = p.needs.social = 30; ok(milestoneAction(s, 'funeral').ok && rel(k, p).aff === a0 + 6 && p.needs.social > soc, 'attending lifts the grieving family'); ok(!milestoneAction(s, 'funeral').ok, 'once');
  const m = p.money, b0 = rel(k, p).aff; ok(milestoneAction(s, 'flowers').ok && p.money === m - FLOWERS_COST && rel(k, p).aff === b0 + 8, 'flowers help more'); ok(!milestoneAction(s, 'flowers').ok, 'once');
  ok(!milestoneAction(s, 'eulogy').ok && /close/.test(milestoneAction(s, 'eulogy').text), 'only a close friend speaks'); rel(p, v).aff = 60; const c0 = rel(k, p).aff; ok(milestoneAction(s, 'eulogy').ok && rel(k, p).aff === c0 + 10, 'a close friend can speak'); ok(!milestoneAction(s, 'eulogy').ok, 'once');
  const t = mk(1850); const vv = t.s.npcs.find(n => n !== t.p && n.hh && n.hh.length > 1), ff = vv.hh.filter(x => x !== vv && x !== t.p); scheduleFuneral(t.s, vv, ff.map(x => x.id)); at(t.s, t.s.funerals[0].day, 9); ok(!milestoneAction(t.s, 'funeral').ok && /ten and two/.test(milestoneAction(t.s, 'funeral').text), 'before ten, not yet'); at(t.s, t.s.funerals[0].day - 1, 11); ok(!milestoneAction(t.s, 'funeral').ok, 'the day before, no funeral');
}
{ // grief on the day
  const { s, p } = mk(); const v = s.npcs.find(n => n !== p && n.hh && n.hh.includes(n) && n.hh.filter(x => x !== n && x !== p).length >= 1 && !n.hh.includes(p)), fam = v.hh.filter(x => x !== v && x !== p); scheduleFuneral(s, v, fam.map(x => x.id)); const f = s.funerals[0]; for (const x of fam) x.mood = 60; at(s, f.day, 0); milestoneDaily(s); ok(fam.every(x => x.mood <= 54), 'the family is low on the day'); const m = fam[0].mood; milestoneDaily(s); ok(fam[0].mood === m, 'once'); ok(s.chronicle && s.chronicle.some(c => /funeral/i.test(c.text || c)) || s.events.some(e => /buried/.test(e.text)), 'the town hears of it');
  const w = mk(1847); skipTime(w.s, 12); let n = 0; for (const x of w.s.npcs.slice(0, 20)) { if (x === w.p) continue; die(w.s, x); n++; if (n === 3) break; } skipTime(w.s, 6); ok((w.s.funerals || []).length === 3 && w.s.funerals.every(f => f.done), 'three deaths, three funerals, all held through a time skip');
}
{ // anniversaries
  const { s, p } = mk(); const sp = s.npcs.find(n => n !== p && n.age >= 25 && n.age <= 40 && n.sex !== p.sex) || s.npcs.find(n => n !== p && n.age >= 25); const c = makeCouple(s, p, sp, 'married', true); c.since = 10 * DAY; at(s, 10 + 365, 12); const a = anniversaryOf(s); ok(a && a.years === 1 && a.spouse === sp, 'a first anniversary'); at(s, 10 + 364, 12); ok(!anniversaryOf(s), 'not the day before'); at(s, 10 + 365 + 365, 12); ok(anniversaryOf(s).years === 2, 'and the second'); at(s, 10 + 200, 12); ok(!anniversaryOf(s), 'a month-day mid-year is nothing');
  at(s, 10 + 365, 12); s.events.length = 0; milestoneDaily(s); ok(s.events.some(x => /anniversary/i.test(x.text)), 'the day brings a reminder'); const m = p.money, r0 = rel(sp, p).aff; ok(milestoneAction(s, 'anniversary').ok && p.money === m - ANNIVERSARY_DINNER && rel(sp, p).aff === r0 + 12, 'dinner out warms them'); ok(!milestoneAction(s, 'anniversary').ok, 'once a year');
  const f = mk(); const fs = f.s.npcs.find(n => n !== f.p && n.age >= 25); const fc = makeCouple(f.s, f.p, fs, 'married', true); fc.since = 5 * DAY; at(f.s, 5 + 365 + 1, 0); const r1 = rel(fs, f.p).aff; f.s.events.length = 0; milestoneDaily(f.s); ok(rel(fs, f.p).aff === r1 - 4 && f.s.events.some(x => /Forgotten/.test(x.text)), 'forgetting it costs affection'); const g = mk(); const gs = g.s.npcs.find(n => n !== g.p && n.age >= 25); const gc = makeCouple(g.s, g.p, gs, 'married', true); gc.since = 5 * DAY; at(g.s, 5 + 365, 12); milestoneAction(g.s, 'anniversary'); at(g.s, 5 + 366, 0); const r2 = rel(gs, g.p).aff; milestoneDaily(g.s); ok(rel(gs, g.p).aff === r2, 'remembering it costs nothing the next day');
  const dating = mk(); const d2 = dating.s.npcs.find(n => n !== dating.p && n.age >= 25); const dc = makeCouple(dating.s, dating.p, d2, 'dating', true); dc.since = 0; at(dating.s, 365, 12); ok(!anniversaryOf(dating.s), 'only a marriage has an anniversary'); ok(!milestoneAction(dating.s, 'anniversary').ok, 'nothing to mark');
}
{ // summer jobs
  const { s, p } = mk(); p.age = 16; const jul = dayOfDate(2027, 6, 14); at(s, jul, 9); const m = p.money; ok(milestoneAction(s, 'summerjob').ok && p.money === m + SUMMER_PAY && p.needs.energy <= 75, 'a day of summer work pays $35'); ok(!milestoneAction(s, 'summerjob').ok, 'once a day'); at(s, jul + 1, 9); p.needs.energy = 90; ok(milestoneAction(s, 'summerjob').ok, 'and again tomorrow');
  at(s, dayOfDate(2026, 10, 3), 9); p.needs.energy = 90; ok(!milestoneAction(s, 'summerjob').ok && /summer/.test(milestoneAction(s, 'summerjob').text), 'not in term time'); at(s, jul + 2, 20); ok(!milestoneAction(s, 'summerjob').ok, 'not at night'); at(s, jul + 2, 9); p.age = 30; ok(!milestoneAction(s, 'summerjob').ok, 'it is for the young'); p.age = 16; p.job = { bid: 0, role: 'Waiter', wage: 10, shift: [9, 17], shifts: 0, strikes: 0, perf: 50, since: 0 }; ok(!milestoneAction(s, 'summerjob').ok, 'or those without a job');
}
{ // the parade
  const { s, p } = mk(); const mem = dayOfDate(2027, 4, 31); at(s, mem, 12); const f = p.needs.fun = 30; ok(milestoneAction(s, 'parade').ok && p.needs.fun >= 55, 'Memorial Day parade'); ok(!milestoneAction(s, 'parade').ok, 'once'); at(s, mem, 15); ok(!milestoneAction(s, 'parade').ok, 'at noon only'); at(s, mem + 1, 12); ok(!milestoneAction(s, 'parade').ok, 'no parade the next day');
  const j = mk(); at(j.s, dayOfDate(2027, 6, 4), 11.5 * 1); ok(milestoneAction(j.s, 'parade').ok, 'and on the Fourth'); const x = mk(); at(x.s, dayOfDate(2026, 11, 24), 12); ok(/carols/.test(milestoneAction(x.s, 'parade').text), 'with carols on Christmas Eve'); const h = mk(); at(h.s, dayOfDate(2026, 9, 31), 12); ok(!milestoneAction(h.s, 'parade').ok, 'none at Halloween'); p.in = p.home.id; at(s, mem, 12); ok(!milestoneAction(s, 'parade').ok, 'out on Main Street, not indoors');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
