import { DAY, dayOf, dowOf, clamp, log, rel, first, chron } from './state.js';
import { dailyJobs } from './career.js';
import { dailyRomance } from './romance.js';
import { familyDaily, childrenOf, siblingsOf, grandchildrenOf, die } from './family.js';
import { runMods } from './mods.js';
import { bizRoll, handOnBusinesses, settleDebt, landlordDaily } from './business.js';

// Generations: the player ages, can die, and play passes to an heir; time can be skipped forward in days while the town lives on
// (jobs, romance, births, deaths, moves). Like a dynasty game, the protagonist is a person, and the story is the line.
export const SKIP_CHOICES = [[7, 'A week'], [30, 'A month'], [365, 'A year'], [1825, 'Five years']];

// ---- homes: who lives where, and which homes stand empty ----
export function freeHomes(sim) {
  const used = new Set(sim.npcs.map(n => n.home.id + ':' + (n.unit || '')));
  const out = [];
  for (const b of sim.world.bldgs) {
    if (b.kind === 'house' && !used.has(b.id + ':')) out.push({ b, unit: null });
    if (b.kind === 'apts') for (const u of b.units || []) if (!used.has(b.id + ':' + u.label)) out.push({ b, unit: u.label });
  }
  return out;
}
export const moveTo = (sim, n, home, unit) => {
  if (n.hh) { const k = n.hh.indexOf(n); if (k >= 0) n.hh.splice(k, 1); }
  n.home = home; n.unit = unit; n.hh = [n]; if (home.vacant) home.vacant = false;
};
export function moveHousehold(sim, members, home, unit) {
  const [head, ...rest] = members; moveTo(sim, head, home, unit);
  for (const m of rest) { if (m.hh) { const k = m.hh.indexOf(m); if (k >= 0) m.hh.splice(k, 1); } m.home = home; m.unit = unit; m.hh = head.hh; head.hh.push(m); }
}
// Households form and split: grown children leave crowded homes, married couples end up under one roof.
export function householdsDaily(sim) {
  const rng = sim.rng, free = freeHomes(sim);
  for (const k in sim.couples) {
    const c = sim.couples[k]; if (c.stage !== 'married') continue;
    const a = sim.byId[c.a], b = sim.byId[c.b]; if (!a || !b || a.alive === false || b.alive === false || a.isPlayer || b.isPlayer) continue;
    if (a.home === b.home && a.unit === b.unit) continue;
    const mover = (a.hh ? a.hh.length : 1) <= (b.hh ? b.hh.length : 1) ? a : b, stay = mover === a ? b : a;
    if (mover.hh) { const i = mover.hh.indexOf(mover); if (i >= 0) mover.hh.splice(i, 1); }
    mover.home = stay.home; mover.unit = stay.unit; mover.hh = stay.hh || (stay.hh = [stay]); mover.hh.push(mover);
  }
  for (const n of sim.npcs) {
    if (n.isPlayer || n.age < 18 || !n.parents || !n.parents.length || !free.length) continue;
    const parent = sim.byId[n.parents[0]]; if (!parent || !n.hh || !n.hh.includes(parent)) continue;     // still in the family home
    const crowded = n.hh.length >= 5 || (n.age >= 22 && n.hh.length >= 3) || n.age >= 27;
    if (!crowded || !rng.chance(0.012)) continue;
    const pick = rng.int(0, free.length - 1), cand = free[pick]; if (cand.b.rent && n.money < cand.b.rent * 1.5) continue;
    const h = free.splice(pick, 1)[0];
    const spouse = n.spouse != null ? sim.byId[n.spouse] : null; moveTo(sim, n, h.b, h.unit);
    if (spouse && spouse.alive !== false && !spouse.isPlayer) { const i = spouse.hh ? spouse.hh.indexOf(spouse) : -1; if (i >= 0) spouse.hh.splice(i, 1); spouse.home = n.home; spouse.unit = n.unit; spouse.hh = n.hh; n.hh.push(spouse); }
    chron(sim, `${first(n.name)} ${lastName(n)} leaves the family home for ${h.b.name || h.b.title}.`);
  }
  for (const h of free.slice()) {                                                   // a listed home draws a tenant
    if (!h.b.rent || h.b.landlord == null || !rng.chance(0.06)) continue;
    const t = sim.npcs.find(n => !n.isPlayer && n.age >= 20 && n.age < 60 && n.hh && n.hh.length >= 2 && n.money >= h.b.rent * 1.5 && (n.hh.length >= 4 || (n.parents && n.parents.length && n.hh.some(x => x.id === n.parents[0]))));
    if (t) { const kin = t.spouse != null ? [t, sim.byId[t.spouse]].filter(x => x && !x.isPlayer && x.alive !== false) : [t]; moveHousehold(sim, kin, h.b, h.unit); free.splice(free.indexOf(h), 1); chron(sim, `${first(t.name)} ${lastName(t)} rents ${h.b.name || 'a house'}.`); }
  }
  sim.housingFree = free.length;
}
const lastName = n => n.name.split(' ').slice(1).join(' ');

// ---- the player's own life ends, or is handed on ----
export function dynastyDaily(sim) {
  const p = sim.player; if (p.dead) return;
  if (p.age >= 55 && sim.rng.chance(8e-5 * Math.exp((p.age - 70) / 8))) {
    p.dead = true; sim.succession = { t: sim.t };
    chron(sim, `${p.name} dies, aged ${p.age}.`);
    sim.alerts.push({ kind: 'succession', title: 'A life ends', text: `${p.name} has died, aged ${p.age}.` });
  }
}

const LABEL = (sim, p, n) => (p.children && p.children.includes(n.id) ? (n.sex === 'f' ? 'Daughter' : 'Son') : p.spouse === n.id ? 'Spouse' : grandchildrenOf(sim, p).includes(n) ? 'Grandchild' : siblingsOf(sim, p).includes(n) ? 'Sibling' : p.hh && p.hh.includes(n) ? 'Household' : 'Townsperson');
export function heirCandidates(sim, p = sim.player) {
  const live = n => n && n.alive !== false && n !== p && !n.isPlayer, seen = new Set(), out = [];
  const add = n => { if (live(n) && !seen.has(n.id)) { seen.add(n.id); out.push({ n, label: LABEL(sim, p, n), minor: n.age < 18 }); } };
  childrenOf(sim, p).sort((a, b) => b.age - a.age).forEach(add);
  add(p.spouse != null ? sim.byId[p.spouse] : null);
  grandchildrenOf(sim, p).sort((a, b) => b.age - a.age).forEach(add);
  siblingsOf(sim, p).forEach(add);
  (p.hh || []).filter(m => m.age >= 18).forEach(add);
  if (!out.length) sim.npcs.filter(n => live(n) && n.age >= 18 && n.age <= 60).map(n => ({ n, a: (rel(p, n, false) || { aff: 0 }).aff })).sort((x, y) => y.a - x.a).slice(0, 5).forEach(x => add(x.n));
  return out.slice(0, 8);
}

// What an heir carries over: money, houses, the paper, a share of skill and standing. Everything else is theirs already.
export function succeed(sim, id, retire = false) {
  const old = sim.player, heir = sim.byId[id];
  if (!heir || heir.alive === false || heir === old) return { ok: false, text: 'Choose someone from the list.' };
  if (!old.dead && !retire) return { ok: false, text: 'You are still alive.' };
  if (retire && !(old.age >= 50 && (old.children || []).includes(heir.id) && heir.age >= 18)) return { ok: false, text: 'You can hand over from age 50, to an adult child.' };
  const share = retire ? 0.6 : 1, skills = {}; for (const k of Object.keys(old.skills || {})) skills[k] = clamp(Math.round((old.skills[k] || 0) * 0.5 + 10));
  heir.skills = skills; heir.apps = []; heir.pending = null; heir.level = Math.max(1, (old.level || 1) - 2); heir.cred = Math.round((old.cred || 40) * 0.6); heir.xp = 0;
  heir.subs = Math.round((old.subs || 0) * 0.8); heir.dispatch = !!old.dispatch; heir.arrested = 0;
  heir.role = heir.job ? heir.role : 'Freelance Journalist';
  if (heir.job) heir.job = { ...heir.job, perf: 55, shifts: 0, strikes: 0, doneDay: -1, since: sim.t };
  if (!retire) settleDebt(old);
  const gift = Math.round(old.money * share); heir.money += gift; old.money -= gift; heir.inherited = (old.inherited || []).slice(); if (!retire) old.inherited = [];
  for (const pet of sim.pets || []) if (pet.owner === old.id) pet.owner = heir.id;
  if (!retire && !(old.hh || []).includes(heir)) { moveTo(sim, heir, old.home, old.unit); heir.hh = old.hh || [heir]; if (!heir.hh.includes(heir)) heir.hh.push(heir); }
  handOnBusinesses(sim, old, heir);
  old.isPlayer = false; heir.isPlayer = true; sim.player = heir; old.dead = false;
  sim.line = sim.line || []; sim.line.push({ name: old.name, age: old.age, until: sim.t, how: retire ? 'handed over' : 'died' });
  sim.generation = (sim.generation || 1) + 1; sim.succession = null;
  old.job = null; old.pending = null; old.path = []; old.plan = []; old.pi = 0;
  if (retire) { old.role = 'Retired'; old.st = 'idle'; } else die(sim, old);
  chron(sim, `${heir.name} takes over${retire ? ' from ' + old.name : ''}, aged ${heir.age}.`);
  sim.alerts.push({ kind: 'heir', title: 'A new chapter', text: `You are ${heir.name} now, aged ${heir.age}.${gift ? ` You carry $${gift}.` : ''}` });
  let grown = '';
  if (heir.age < 18) { const yrs = 18 - heir.age; skipTime(sim, yrs * 365 + 2); grown = ` ${first(heir.name)} grew up first (${yrs} year${yrs > 1 ? 's' : ''}).`; }
  return { ok: true, text: `You are ${heir.name}.${grown}` };
}

// ---- skipping time: the days run without the walking ----
export function skipTime(sim, days) {
  days = Math.max(1, Math.min(3650 * 3, Math.round(days)));
  const p = sim.player, c0 = (sim.chronicle || []).length, s0 = { ...sim.stats }, pop0 = sim.npcs.length, p0 = { money: p.money, age: p.age };
  let day = dayOf(sim.t), done = 0;
  for (let i = 0; i < days && !sim.player.dead; i++, done++) {
    day++; sim.t = day * DAY; const pl = sim.player, d = new Date(Date.UTC(2026, 9, 13 + day));
    bizRoll(sim, true);
    if (pl.job) { const k = sim.kinds[sim.world.bldgs[pl.job.bid].kind]; if (k.days.includes(dowOf(sim.t))) { pl.job.doneDay = day - 1; pl.job.shifts++; pl.job.perf = clamp(pl.job.perf + 0.4, 0, 85); pl.money += pl.job.wage * Math.max(1, pl.job.shift[1] - pl.job.shift[0]); } }
    pl.money += (pl.dispatch ? pl.subs * 0.4 : 0) + (pl.job ? 0 : 22) - 22;                  // the paper, a little freelance work, and the cost of living
    if (d.getUTCDate() === 1 && pl.home.kind === 'apts') pl.money -= 850;
    pl.money = Math.max(-1000, pl.money);
    landlordDaily(sim, day); dailyJobs(sim); dailyRomance(sim); householdsDaily(sim); familyDaily(sim); runMods(sim, 'daily'); dynastyDaily(sim);
  }
  // wake the town at 7 AM: everyone home, rested, nothing half-done
  sim.t = day * DAY + 7 * 60;
  for (const n of sim.npcs) {
    n.in = n.home.id; n.x = n.px = n.home.front.x; n.y = n.py = n.home.front.y; n.ix = n.pix = 4; n.iy = n.piy = 3;
    n.path = []; n.plan = []; n.pi = 0; n.st = 'idle'; n.act = 'idle'; n.until = 0; n.arrested = 0; n.bubble = null; n.label = '';
    for (const k in n.needs) n.needs[k] = Math.max(n.needs[k], 62); n.nextDecide = sim.t + sim.rng.int(0, 40); n.startNow = false;
  }
  for (const pet of sim.pets || []) if (!pet.away && pet.owner != null) { const o = sim.byId[pet.owner]; if (o && o.alive !== false) { pet.in = o.home.id; pet.x = pet.px = o.home.front.x + 0.5; pet.y = pet.py = o.home.front.y + 0.5; pet.path = []; pet.st = 'idle'; for (const k in pet.needs) pet.needs[k] = Math.max(pet.needs[k], 70); } }
  sim.alerts = sim.alerts.filter(a => a.kind === 'succession' || a.kind === 'heir');
  const born = (sim.stats.births || 0) - (s0.births || 0), died = (sim.stats.deaths || 0) - (s0.deaths || 0);
  const text = `${done} day${done === 1 ? '' : 's'} pass. ${born} born, ${died} died; the town goes from ${pop0} to ${sim.npcs.length}.${sim.player.age !== p0.age ? ` You are ${sim.player.age}.` : ''}`;
  log(sim, 'family', text, [], true);
  return { ok: true, text, from: c0 };
}

export function lifeAction(sim, what, id, n) {
  if (what === 'skip') { if (sim.player.dead) return { ok: false, text: 'Choose an heir first.' }; return skipTime(sim, +n || +id || 7); }
  if (what === 'succeed') return succeed(sim, +id, false);
  if (what === 'retire') return succeed(sim, +id, true);
  return { ok: false, text: 'Unknown action.' };
}
