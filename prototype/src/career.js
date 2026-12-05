import { closedOnHoliday } from './calendar.js';
import { DAY, hourOf, dowOf, dayOf, clamp, rel, bld, log, first, bname, chron } from './state.js';
import { JOBS } from './data.js';
import { shiftFor } from './people.js';

// Skills, vacancies, applications, shifts, performance, promotion, quitting, and a job market that moves without the player.
export const SKILLS = [['writing', 'Writing'], ['social', 'People'], ['tech', 'Tech'], ['service', 'Service'], ['trades', 'Trades'], ['management', 'Management']];
export const JOB_REQ = { Waiter: ['service', 0], Cook: ['service', 20], Manager: ['management', 40], Clerk: ['service', 10], Cashier: ['service', 10], Barista: ['service', 12], Baker: ['trades', 15], Assistant: ['service', 5], Reporter: ['writing', 40], Teacher: ['management', 30], Nurse: ['service', 35], Officer: ['trades', 30], Worker: ['trades', 8], Foreman: ['management', 45], Bartender: ['social', 25], Analyst: ['tech', 35], Accountant: ['management', 30], Receptionist: ['service', 10], Teller: ['service', 20], 'Loan officer': ['management', 35], Concierge: ['social', 25], Housekeeper: ['service', 0], Keeper: ['service', 5], 'Vet tech': ['service', 30] };
export const KEY = new Set(['Owner', 'Mayor', 'Chief', 'Doctor', 'Principal', 'Editor']);
const PROMOTE = { Waiter: 'Cook', Cook: 'Manager', Clerk: 'Senior Clerk', 'Senior Clerk': 'Manager', Cashier: 'Senior Cashier', 'Senior Cashier': 'Manager', Barista: 'Senior Barista', 'Senior Barista': 'Manager', Baker: 'Head Baker', Assistant: 'Baker', Bartender: 'Head Bartender', Worker: 'Senior Worker', 'Senior Worker': 'Foreman', Reporter: 'Senior Reporter', Teacher: 'Senior Teacher', Nurse: 'Senior Nurse', Officer: 'Sergeant' };
export const skillFor = role => JOB_REQ[role.replace(/^(Senior|Head) /, '')] || ['service', 0];

export function slotsOf(sim) {
  const out = [];
  for (const b of sim.world.bldgs) {
    const list = JOBS[b.kind]; if (!list || (sim.biz[b.id] && sim.biz[b.id].closed)) continue;
    list.forEach(([role, wage], slot) => {
      const holder = sim.npcs.find(n => n.job && n.job.bid === b.id && n.job.slot === slot);
      out.push({ bid: b.id, slot, role, wage, holder: holder ? holder.id : null, shift: shiftFor(b.kind, role, slot) });
    });
  }
  return out;
}
export const vacancies = sim => slotsOf(sim).filter(s => s.holder == null && !KEY.has(s.role));
export function odds(sim, s) {
  const p = sim.player, [sk, min] = JOB_REQ[s.role] || ['service', 0], fit = clamp(((p.skills[sk] || 0) - min + 25) / 50, 0, 1);
  const boss = sim.npcs.find(n => n.job && n.job.bid === s.bid && (KEY.has(n.job.role) || n.job.role === 'Manager')), aff = boss && boss.rel[p.id] ? boss.rel[p.id].aff : 0;
  return clamp(0.15 + 0.55 * fit + (p.cred - 50) / 400 + aff / 300, 0.05, 0.92);
}

export function applyJob(sim, bid, slot) {
  const p = sim.player;
  if (p.job) return { ok: false, text: `You already work as ${p.job.role} at ${bname(sim, p.job.bid)}. Quit first.` };
  if (p.apps.some(a => a.bid === bid && a.slot === slot)) return { ok: false, text: 'You already applied for that one.' };
  const s = slotsOf(sim).find(x => x.bid === bid && x.slot === slot); if (!s || s.holder != null) return { ok: false, text: 'That position is no longer open.' };
  const o = odds(sim, s), next = (Math.floor(sim.t / DAY) + 1) * DAY + 11 * 60;
  p.apps.push({ bid, slot, role: s.role, odds: o, t: next }); sim.pending.push({ t: next, kind: 'hire', bid, slot });
  log(sim, 'job', `You applied for ${s.role} at ${bname(sim, bid)} (about ${Math.round(o * 100)}% odds). They will call tomorrow.`, [], true);
  return { ok: true, text: `Applied for ${s.role} at ${bname(sim, bid)}.` };
}
export function resolveHire(sim, pend) {
  const p = sim.player, app = p.apps.find(a => a.bid === pend.bid && a.slot === pend.slot); if (!app) return;
  p.apps.splice(p.apps.indexOf(app), 1);
  const s = slotsOf(sim).find(x => x.bid === pend.bid && x.slot === pend.slot);
  if (p.job || !s || s.holder != null) { log(sim, 'job', `${bname(sim, pend.bid)} filled the ${app.role} position.`, [], true); return; }
  if (sim.rng.chance(app.odds)) {
    p.job = { bid: s.bid, slot: s.slot, role: s.role, wage: s.wage, shift: s.shift, perf: 55, shifts: 0, strikes: 0, doneDay: -1, since: sim.t };
    log(sim, 'job', `You got the job: ${s.role} at ${bname(sim, s.bid)}, $${s.wage}/h, shift ${fmtH(s.shift[0])} to ${fmtH(s.shift[1])}.`, [], true);
    sim.alerts.push({ kind: 'hired', text: `${bname(sim, s.bid)} offers you the ${s.role} position: $${s.wage} an hour, ${fmtH(s.shift[0])} to ${fmtH(s.shift[1])}. Go to work, open the Career tab and press Start shift.` });
  } else {
    const [sk, min] = JOB_REQ[app.role] || ['service', 0];
    log(sim, 'job', `${bname(sim, pend.bid)} went with someone else for ${app.role}.${(p.skills[sk] || 0) < min ? ` They wanted ${sk} ${min}+; you have ${Math.round(p.skills[sk] || 0)}.` : ''}`, [], true);
  }
}
const fmtH = h => `${Math.floor(h) % 24}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

export function canStartShift(sim) {
  const p = sim.player, j = p.job; if (!j) return 'You have no job.';
  if (p.in !== j.bid) return `Go to ${bname(sim, j.bid)} first.`;
  const k = sim.kinds[sim.world.bldgs[j.bid].kind], h = hourOf(sim.t);
  if (!k.days.includes(dowOf(sim.t)) || closedOnHoliday(sim.world.bldgs[j.bid].kind, sim.t)) return 'They are closed today.';
  if (h < j.shift[0] - 0.5 || h >= j.shift[1] - 0.5) return `Your shift is ${fmtH(j.shift[0])} to ${fmtH(j.shift[1])}.`;
  if (j.doneDay === dayOf(sim.t)) return 'You already did today\'s shift.';
  if (p.needs.energy < 15) return 'You are too tired to work.';
  return null;
}
export function startShift(sim) {
  const p = sim.player, why = canStartShift(sim); if (why) return { ok: false, text: why };
  const j = p.job, end = Math.floor(sim.t / DAY) * DAY + Math.round(j.shift[1] * 60);
  p.act = 'work'; p.st = 'doing'; p.actStart = sim.t; p.until = Math.max(sim.t + 30, Math.min(end, sim.t + 600)); p.shiftOn = true; p.path = []; p.ipath = [];
  log(sim, 'job', `You clock in as ${j.role}.`, [], true);
  return { ok: true, text: `Shift started. It runs until ${fmtH(j.shift[1])}.` };
}
export function finishShift(sim, n) {
  const j = n.job; n.shiftOn = false; if (!j) return;
  const hours = (sim.t - n.actStart) / 60, [sk, min] = skillFor(j.role), fit = clamp(((n.skills[sk] || 0) - min + 25) / 50, 0, 1);
  j.perf = clamp(j.perf + (fit - 0.45) * 9 + sim.rng.range(-3, 5)); j.doneDay = dayOf(sim.t - 1); j.shifts++;
  const pay = Math.round(j.wage * hours * (0.7 + 0.3 * j.perf / 100)); n.money += pay;
  n.skills[sk] = Math.min(100, (n.skills[sk] || 0) + 1.4); n.xp += 2;
  for (const c of sim.npcs) if (c.in === n.in && c !== n && c.job && c.job.bid === j.bid) { const r = rel(n, c); r.fam = Math.min(100, r.fam + 2); r.aff = clamp(r.aff + 1, -100, 100); }
  let text = `Shift done: +$${pay} (${hours.toFixed(1)} h, performance ${Math.round(j.perf)}).`;
  if (j.shifts % 5 === 0 && j.perf >= 62) {
    const nr = PROMOTE[j.role];
    if (nr) { j.role = nr; j.wage = Math.round(j.wage * 1.18 * 10) / 10; text += ` Promoted to ${nr}: $${j.wage}/h.`; sim.alerts.push({ kind: 'promo', text: `Your manager at ${bname(sim, j.bid)} promotes you to ${nr}. New wage: $${j.wage} an hour.` }); }
    else { j.wage = Math.round(j.wage * 1.08 * 10) / 10; text += ` Raise: $${j.wage}/h.`; }
  }
  log(sim, 'job', text, [], true);
}
export function abandonShift(sim, n) {
  if (!n.shiftOn) return; n.shiftOn = false; const j = n.job; if (!j) return;
  j.strikes++; j.perf = clamp(j.perf - 10); log(sim, 'job', `You walked out mid-shift. Strike ${j.strikes} of 3.`, [], true);
  if (j.strikes >= 3) fire(sim, n);
}
function fire(sim, n) { const j = n.job; log(sim, 'job', `${bname(sim, j.bid)} lets you go.`, [], true); sim.alerts.push({ kind: 'fired', text: `${bname(sim, j.bid)} has let you go after three strikes. Your credibility took a hit.` }); n.cred = clamp(n.cred - 6); n.job = null; }
export function quitJob(sim) { const p = sim.player; if (!p.job) return { ok: false, text: 'You have no job.' }; log(sim, 'job', `You quit your job as ${p.job.role} at ${bname(sim, p.job.bid)}.`, [], true); p.job = null; return { ok: true, text: 'You quit.' }; }

export function study(sim, skill) {
  const p = sim.player, school = sim.world.bldgs[p.in] && sim.world.bldgs[p.in].kind === 'school', home = p.in != null && sim.world.bldgs[p.in] === p.home;
  if (!school && !home) return { ok: false, text: 'Study at home (free, slow) or at the school (a $30 class, fast).' };
  if (p.needs.energy < 20) return { ok: false, text: 'Too tired to study.' };
  const gain = school ? 7 : 2; if (school) { if (p.money < 30) return { ok: false, text: 'The class costs $30.' }; p.money -= 30; }
  p.skills[skill] = Math.min(100, (p.skills[skill] || 0) + gain); p.act = 'study'; p.st = 'doing'; p.actStart = sim.t; p.until = sim.t + 120; p.needs.energy -= 8; p.xp += 1;
  log(sim, 'job', `You study ${skill} for two hours: +${gain}.`, [], true);
  return { ok: true, text: `+${gain} ${skill}` };
}

// The job market moves without the player: people quit, the unemployed get hired.
export function dailyJobs(sim) {
  const rng = sim.rng, p = sim.player;
  for (const n of sim.npcs) if (!n.isPlayer && !n.cast && n.job && !KEY.has(n.job.role) && rng.chance(0.012 / Math.pow((sim.biz[n.job.bid] || {}).wageMul || 1, 3))) { n.job = null; n.role = 'Between jobs'; sim.stats.quits = (sim.stats.quits || 0) + 1; }
  for (const s of vacancies(sim)) {
    if (!rng.chance(0.3)) continue;
    if (p.apps.some(a => a.bid === s.bid && a.slot === s.slot)) continue;       // the player's application is pending: leave it
    const pool = sim.npcs.filter(n => !n.isPlayer && !n.job && n.age >= 19 && n.age < 66 && n.role === 'Between jobs'); if (!pool.length) continue;
    const n = rng.pick(pool); n.job = { bid: s.bid, slot: s.slot, role: s.role, wage: Math.round(s.wage * ((sim.biz[s.bid] || {}).wageMul || 1) * 10) / 10, shift: s.shift }; n.role = s.role; sim.stats.hires = (sim.stats.hires || 0) + 1;
  }
  // key posts left empty (nobody was free when the holder died or retired) are filled as soon as someone is
  for (const s of slotsOf(sim).filter(x => x.holder == null && KEY.has(x.role))) {
    if (!rng.chance(0.2)) continue;
    const pool = sim.npcs.filter(n => !n.isPlayer && !n.job && n.age >= 25 && n.age < 62 && n.alive !== false), dep = sim.npcs.find(n => !n.isPlayer && n.job && n.job.bid === s.bid && !KEY.has(n.job.role));
    const c = pool.length ? rng.pick(pool) : dep; if (!c) continue;
    c.job = { bid: s.bid, slot: s.slot, role: s.role, wage: s.wage, shift: s.shift }; c.role = s.role; chron(sim, `${c.name} becomes ${s.role} at ${sim.world.bldgs[s.bid].name || sim.world.bldgs[s.bid].title}.`);
  }
  // missed shifts
  const j = p.job;
  if (j && sim.t > j.since + DAY) {
    const y = dayOf(sim.t) - 1, b = sim.world.bldgs[j.bid], k = sim.kinds[b.kind], dowY = dowOf(y * 1440);
    if (k.days.includes(dowY) && !closedOnHoliday(b.kind, y * 1440 + 720) && j.doneDay !== y) { j.strikes++; j.perf = clamp(j.perf - 8); log(sim, 'job', `You missed your shift at ${bname(sim, j.bid)}. Strike ${j.strikes} of 3.`, [], true); if (j.strikes >= 3) fire(sim, p); }
  }
}
