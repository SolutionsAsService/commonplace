// Doing time. A long sentence is served inside the station's cell block (cells, a canteen, a weights bench, a yard door): the
// player can work for good behaviour, study, join an inmate crew for protection, buy a shiv, trade, earn a parole hearing, get
// visits from people who care about them, and be tested in the yard. A short hold is still just a wait; this is for real sentences.
import { DAY, dayOf, clamp, log, rel, remember, first, chron } from './state.js';
import { release } from './social.js';
import { hurt, setFit } from './body.js';
import { startEncounter, sideMembers } from './guns.js';
import { fileCase } from './court.js';

export const PRISON_DAYS = 4;                       // below this it is a cell, not a sentence
export const PRISON_CREWS = ['Brotherhood', 'Wolves'];
const pOut = (ok, text) => ({ ok, text });

export const inPrison = (sim, n = sim.player) => !!n.arrested && !!n.sentence && n.sentence.days >= PRISON_DAYS;
export function startSentence(sim, n, days) {
  n.sentence = { start: sim.t, end: n.arrested, days, credit: 0, paroleAt: sim.t + Math.ceil(days / 2) * DAY, noParole: 0 };
  if (n.isPlayer) { n.inmate = n.inmate || { resp: 10, crew: 0, behave: 60, shiv: false, workedOn: -1, studiedOn: -1, tradedOn: -1, lawyer: false }; n.inmate.workedOn = -1; if (days >= PRISON_DAYS) { n.ix = 1; n.iy = 3.5; n.pix = 1; n.piy = 3.5; sim.alerts.push({ kind: 'arrest', title: 'Sentenced', text: `${days} days. Work, study, keep your head down, and a parole hearing may come at the halfway point. You can use the custody panel to get through it.` }); } }
  const pd = sim.world.bldgs.find(b => b.kind === 'police'); if (pd && !n.isPlayer) { const s = [[1, 3.5], [2.5, 4], [6.5, 3.5], [5, 4.5]][n.id % 4]; n.ix = n.pix = s[0]; n.iy = n.piy = s[1]; }
}

// each day: behaviour, visits, yard trouble, early release
export function prisonDaily(sim) {
  const p = sim.player, rng = sim.rng; if (!inPrison(sim, p) || p.dead) return; const I = p.inmate, S = p.sentence;
  I.behave = clamp(I.behave + 1.5, 0, 100); setFit(p, (p.fit ?? 50) + 0.05);
  // visits from people who care
  const kin = Object.keys(p.rel).map(Number).map(i => sim.byId[i]).filter(n => n && n.alive !== false && !n.arrested && (rel(p, n, false) || { fam: 0 }).fam >= 40 || (n && rel(p, n, false) && rel(p, n, false).aff > 55));
  if (kin.length && rng.chance(0.14)) { const v = rng.pick(kin), gift = rng.int(10, 40); p.money += gift; p.needs.social = clamp(p.needs.social + 30); const r = rel(p, v); r.aff = clamp(r.aff + 4, -100, 100); sim.alerts.push({ kind: 'visit', title: 'A visitor', text: `${v.name} comes to see you through the glass and leaves you $${gift}.` }); }
  // the yard
  const protect = I.crew ? 0.45 : 1, risk = 0.09 * protect * (1 - I.resp / 160) * (I.behave < 40 ? 1.4 : 1);
  if (!sim.encounter && rng.chance(risk)) yardFight(sim);
  // early release for good conduct, at 70% served with a clean record inside
  if (S.days >= 6 && I.behave >= 85 && sim.t >= S.start + 0.7 * (S.end - S.start) && rng.chance(0.25)) { sim.alerts.push({ kind: 'visit', title: 'Early release', text: 'For good conduct, the board lets you go early.' }); S.end = sim.t; p.arrested = sim.t; }
}
function yardFight(sim) {
  const p = sim.player, rng = sim.rng; let inm = sim.npcs.filter(n => n.arrested && !n.isPlayer && n.alive !== false && n.age >= 18).slice(0, 3);
  if (inm.length < 2) { const more = [...sideMembers(sim, 'fam'), ...sideMembers(sim, 'rival')].filter(n => !n.arrested && n.alive !== false).slice(0, 2 - inm.length); for (const n of more) { n.arrested = sim.t + 6 * DAY; n.in = sim.world.bldgs.find(b => b.kind === 'police').id; n.act = 'held'; n.st = 'doing'; n.plan = []; n.ix = n.pix = 5; n.iy = n.piy = 4.5; n.sentence = { start: sim.t, end: n.arrested, days: 6, credit: 0 }; inm.push(n); } }
  if (inm.length < 1) return;
  startEncounter(sim, { kind: 'yard', title: 'Trouble in the yard', text: 'Two inmates have decided you are next. There are no guns in here, only what you can find.', enemyIds: inm.slice(0, 2 + (rng.chance(0.3) ? 1 : 0)).map(n => n.id), civilians: 1, zone: null, noCops: true });
}

export function prisonAction(sim, what, id) {
  const p = sim.player, I = p.inmate, S = p.sentence, day = dayOf(sim.t), rng = sim.rng;
  if (!inPrison(sim, p)) return pOut(false, 'You are not serving a sentence.'); if (sim.encounter) return pOut(false, 'Not now.');
  const left = () => Math.max(0, Math.ceil((p.arrested - sim.t) / DAY));
  if (what === 'work') {
    if (I.workedOn === day) return pOut(false, 'You have done your shift today.'); if (p.needs.energy < 25) return pOut(false, 'Too tired.');
    I.workedOn = day; p.needs.energy = clamp(p.needs.energy - 12); p.money += 12; I.behave = clamp(I.behave + 3, 0, 100);
    const cap = S.days * 0.25, gain = Math.min(0.5, Math.max(0, cap - S.credit)); if (gain > 0) { S.credit += gain; p.arrested -= gain * DAY; S.end = p.arrested; p.until = p.arrested; }
    return pOut(true, `A shift in the laundry: $12 and good marks${gain ? `, half a day off (${left()} left)` : ''}.`);
  }
  if (what === 'study') {
    if (I.studiedOn === day) return pOut(false, 'You have studied today.'); I.studiedOn = day;
    const ks = Object.keys(p.skills || {}); const key = ks[(day + p.id) % ks.length] || 'writing'; p.skills[key] = Math.min(100, (p.skills[key] || 0) + 2); I.behave = clamp(I.behave + 1, 0, 100); return pOut(true, `An hour with a borrowed book: +2 ${key}.`);
  }
  if (what === 'join') {
    if (I.crew) return pOut(false, 'You are already with the ' + PRISON_CREWS[I.crew - 1] + '.'); const c = +id; if (c !== 1 && c !== 2) return pOut(false, 'Which crew?');
    I.crew = c; I.resp += 12; I.behave = clamp(I.behave - 8, 0, 100); return pOut(true, `You sit with the ${PRISON_CREWS[c - 1]}. Nobody bothers you now; they will want a favour one day.`);
  }
  if (what === 'shiv') { if (I.shiv) return pOut(false, 'You already have one.'); if (p.money < 30) return pOut(false, 'A shiv costs $30.'); p.money -= 30; I.shiv = true; I.behave = clamp(I.behave - 5, 0, 100); return pOut(true, 'A toothbrush, a razor blade and a favour. You feel safer, and worse.'); }
  if (what === 'trade') {
    const C = p.crime; if (!C || C.stock < 1) return pOut(false, 'You have nothing to trade.'); if (I.tradedOn === day) return pOut(false, 'Once a day.'); I.tradedOn = day; const u = Math.min(C.stock, 8); C.stock -= u; const cash = u * 110; p.money += cash; I.resp += 4; I.behave = clamp(I.behave - 6, 0, 100);
    return pOut(true, `Eight cells away, ${u} units go for $${cash}. Prices are different in here.`);
  }
  if (what === 'lawyer') { if (I.lawyer) return pOut(false, 'You already have one.'); if (p.money < 150) return pOut(false, 'A lawyer costs $150.'); p.money -= 150; I.lawyer = true; return pOut(true, 'A tired man in a good suit takes your file.'); }
  if (what === 'parole') {
    if (S.days < 6) return pOut(false, 'Not for a sentence this short.'); if (sim.t < S.paroleAt) return pOut(false, `A hearing is possible after the halfway point (in ${Math.max(1, Math.ceil((S.paroleAt - sim.t) / DAY))} days).`); if (S.noParole && sim.t < S.noParole) return pOut(false, 'The board will not see you again yet.');
    const odds = clamp(0.2 + I.behave / 220 + (I.lawyer ? 0.2 : 0) - (p.record > 1 ? 0.1 : 0), 0.05, 0.85);
    if (rng.chance(odds)) { p.arrested = sim.t; S.end = sim.t; return pOut(true, `Paroled (${Math.round(odds * 100)}% chance). The gate opens.`); }
    S.noParole = sim.t + 5 * DAY; I.behave = clamp(I.behave - 5, 0, 100); return pOut(false, `The board says no (${Math.round(odds * 100)}% chance). Try again in five days.`);
  }
  return pOut(false, 'Unknown action.');
}
