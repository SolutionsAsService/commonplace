// The milestones of a life that are not holidays: funerals and the people who come to them, wedding anniversaries, a student's
// summer job, and the town parade. Each is once per occasion and leaves a mark on how people feel about you.
import { DAY, dayOf, hourOf, clamp, log, chron, rel, first } from './state.js';
import { termBreak, holidayOnDay, noteQuiet } from './calendar.js';
import { couplesOf } from './romance.js';
import { isRural } from './flavor.js';

const mReply = (ok, text) => ({ ok, text });
const today = sim => dayOf(sim.t);
const milMarks = p => (p.mil || (p.mil = {}));
export const FLOWERS_COST = 15, ANNIVERSARY_DINNER = 30, SUMMER_PAY = 35;
export const PARADE_DAYS = new Set(['memorial', 'july4', 'xmaseve']);
export const PARADE_FLOATS = {
  memorial: ['the veterans\' float', 'the brass band', 'the flag wagon', 'the fire engine'],
  july4: ['the liberty float', 'the fife and drum', 'the ball-game wagon', 'the fire engine'],
  xmaseve: ['the lantern float', 'the carol band', 'the tree wagon', 'Santa on the fire engine'],
};
// Parade floats are ambient, drawn exactly like traffic: a pure function of the day, the hour and the sim clock,
// so a still frame repeats, a replay sees the same parade, and no simulation state or RNG is involved.
export function paradeAt(sim, t = 0) {
  const h = hourOf(sim.t), ho = holidayOnDay(today(sim));
  if (!ho || !PARADE_DAYS.has(ho.id) || h < 11 || h >= 13) return [];
  const w = sim.world, y = (w.hr[Math.floor(w.hr.length / 2)] || 0) + 0.6, L = w.W, names = PARADE_FLOATS[ho.id];
  const out = [], m = sim.t + t, start = today(sim) * DAY + 11 * 60;
  for (let i = 0; i < names.length; i++) out.push({ x: (((m - start) * 0.22 + (names.length - 1 - i) * 4) % L + L) % L, y, i, id: ho.id, kind: names[i] });
  return out;
}

// ---- funerals ----
export function scheduleFuneral(sim, n, nearIds) {
  (sim.funerals || (sim.funerals = [])).push({ id: n.id, name: n.name, age: n.age, day: today(sim) + 3, kin: [...nearIds], done: false });
  if (sim.player && !sim.player.dummy && (nearIds.includes(sim.player.id) || sim.player.rel[n.id])) noteQuiet(sim, { kind: 'funeral', title: 'A funeral is planned', text: `The funeral for ${n.name} is in three days, between ten and two. Open the City tab to attend.` }, log);
}
export const funeralToday = sim => (sim.funerals || []).find(f => f.day === today(sim)) || null;
export const funeralOpen = sim => { const f = funeralToday(sim); const h = hourOf(sim.t); return f && h >= 10 && h < 14 ? f : null; };
const kinOf = (sim, f) => f.kin.map(i => sim.byId[i]).filter(k => k && k.alive !== false);

// ---- anniversaries ----
export function anniversaryOf(sim, p = sim.player) {
  const c = couplesOf(sim, p).find(x => x.stage === 'married'); if (!c) return null; const d = today(sim), since = dayOf(c.since), years = Math.floor((d - since) / 365);
  if (years < 1 || (d - since) % 365 !== 0) return null; const sp = sim.byId[c.a === p.id ? c.b : c.a]; return sp && sp.alive !== false ? { couple: c, spouse: sp, years } : null;
}

export function milestoneDaily(sim) {
  const d = today(sim), p = sim.player;
  for (const f of sim.funerals || []) {
    if (f.day !== d || f.done) continue; f.done = true;
    const kin = kinOf(sim, f); for (const k of kin) { k.mood = clamp((k.mood ?? 50) - 6); k.needs.social = clamp(k.needs.social + 8); }
    chron(sim, `The funeral for ${f.name} is held.`); log(sim, 'funeral', `${f.name} is buried today. The town turns out.`, [f.id], true);
  }
  if (!p || p.dummy) return;
  // an anniversary you forgot costs you
  const y = d - 1, c = couplesOf(sim, p).find(x => x.stage === 'married');
  if (c) { const since = dayOf(c.since); if (y > since && (y - since) % 365 === 0 && !milMarks(p)['ann' + y]) { const sp = sim.byId[c.a === p.id ? c.b : c.a]; if (sp && sp.alive !== false) { const r = rel(sp, p); r.aff = clamp(r.aff - 4, -100, 100); noteQuiet(sim, { kind: 'anniv', title: 'Forgotten', text: `You let your anniversary go by. ${first(sp.name)} said nothing, which was worse.` }, log); } } }
  const a = anniversaryOf(sim, p); if (a) noteQuiet(sim, { kind: 'anniv', title: 'Your anniversary', text: `It is your ${a.years === 1 ? 'first' : a.years + 'th'} anniversary with ${first(a.spouse.name)}. Do something about it today (City tab).` }, log);
}

export function milestoneAction(sim, what, id) {
  const p = sim.player, d = today(sim), h = hourOf(sim.t), M = milMarks(p); if (p.arrested) return mReply(false, 'Not from a cell.');
  if (what === 'funeral' || what === 'flowers' || what === 'eulogy') {
    const f = funeralToday(sim); if (!f) return mReply(false, 'There is no funeral today.'); if (!funeralOpen(sim)) return mReply(false, 'The service is between ten and two.'); if (p.in != null) return mReply(false, 'Go to the chapel on the green: be out in the town.');
    const k = 'f' + f.id, kin = kinOf(sim, f), mine = f.kin.includes(p.id), closeness = mine ? 100 : (p.rel[f.id] ? p.rel[f.id].aff : 0);
    if (what === 'funeral') { if (M[k]) return mReply(false, 'You have paid your respects.'); M[k] = 1; p.mood = clamp((p.mood ?? 50) - 5); p.needs.social = clamp(p.needs.social + 10); p.needs.fun = clamp(p.needs.fun - 8); for (const x of kin) { const r = rel(x, p); r.aff = clamp(r.aff + (closeness >= 30 ? 10 : 6), -100, 100); r.trust = clamp(r.trust + 2); } return mReply(true, mine ? `You say goodbye to ${first(f.name)} with the people who loved them.` : `You stand at the back for ${f.name}'s service. The family notices.`); }
    if (what === 'flowers') { if (M[k + 'f']) return mReply(false, 'You sent flowers.'); if (p.money < FLOWERS_COST) return mReply(false, `Flowers are $${FLOWERS_COST}.`); p.money -= FLOWERS_COST; M[k + 'f'] = 1; for (const x of kin.slice(0, 4)) { const r = rel(x, p); r.aff = clamp(r.aff + 8, -100, 100); } return mReply(true, `A wreath from you for ${f.name} ($${FLOWERS_COST}).`); }
    if (closeness < 40) return mReply(false, 'Only someone close should speak.'); if (M[k + 'e']) return mReply(false, 'You have spoken.'); M[k + 'e'] = 1; for (const x of kin) { const r = rel(x, p); r.aff = clamp(r.aff + 10, -100, 100); r.trust = clamp(r.trust + 4); } p.skills.social = Math.min(100, (p.skills.social || 0) + 1);
    return mReply(true, `You speak about ${first(f.name)}. Your voice holds, mostly. People line up afterwards to take your hand.`);
  }
  if (what === 'anniversary') {
    const a = anniversaryOf(sim, p); if (!a) return mReply(false, 'It is not your anniversary.'); if (M['ann' + d]) return mReply(false, 'You have marked it already.'); if (p.money < ANNIVERSARY_DINNER) return mReply(false, `A dinner out is $${ANNIVERSARY_DINNER}.`);
    p.money -= ANNIVERSARY_DINNER; M['ann' + d] = 1; const r = rel(a.spouse, p), r2 = rel(p, a.spouse); r.aff = clamp(r.aff + 12, -100, 100); r.trust = clamp(r.trust + 3); r2.aff = clamp(r2.aff + 5, -100, 100); a.couple.lastGift = sim.t; p.needs.fun = clamp(p.needs.fun + 20); p.needs.social = clamp(p.needs.social + 15);
    return mReply(true, `Dinner out with ${first(a.spouse.name)} for year ${a.years}. They squeeze your hand under the table ($${ANNIVERSARY_DINNER}).`);
  }
  if (what === 'summerjob') {
    const b = termBreak(d); if (!b || b.id !== 'summer') return mReply(false, 'Summer jobs are for the summer break.'); if (p.age < 14 || p.age > 21) return mReply(false, 'Summer work is for fourteen to twenty-one.'); if (p.job) return mReply(false, 'You have a job already.'); if (M['sj' + d]) return mReply(false, 'You have worked today.'); if (p.needs.energy < 25) return mReply(false, 'Too tired.'); if (h < 7 || h >= 18) return mReply(false, 'Between seven and six.');
    M['sj' + d] = 1; p.money += SUMMER_PAY; p.needs.energy = clamp(p.needs.energy - 25); p.needs.hunger = clamp(p.needs.hunger - 12); p.skills.service = Math.min(100, (p.skills.service || 0) + 1);
    return mReply(true, isRural(sim) ? `A day hauling hay bales and stacking feed for $${SUMMER_PAY}.` : `A day on the counter at the market for $${SUMMER_PAY}.`);
  }
  if (what === 'parade') {
    const ho = holidayOnDay(d); if (!ho || !PARADE_DAYS.has(ho.id)) return mReply(false, 'There is no parade today.'); if (h < 11 || h >= 13) return mReply(false, 'The parade is at noon, eleven to one.'); if (p.in != null) return mReply(false, 'Go out to Main Street.'); if (M['par' + d]) return mReply(false, 'You have seen it.');
    M['par' + d] = 1; p.needs.fun = clamp(p.needs.fun + 25); p.needs.social = clamp(p.needs.social + 15); p.mood = clamp((p.mood ?? 50) + 6);
    return mReply(true, `On Main Street: ${PARADE_FLOATS[ho.id].join(', ')}. ${ho.id === 'xmaseve' ? 'Lights, carols and children with paper cups of cider on the kerb.' : ho.id === 'july4' ? 'Flags, a fife and drum, and children running alongside for the sweets they throw.' : 'The veterans salute, the band plays, and the town stands quietly for a while.'}`);
  }
  return mReply(false, 'What?');
}
