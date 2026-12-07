import { closedOnHoliday } from './calendar.js';
import { holidayDaily } from './holidays.js';
import { milestoneDaily } from './milestones.js';
import { cemDaily } from './cemetery.js';
import { festivalDaily } from './festivals.js';
import { policeTick, release } from './social.js';
import { prisonDaily } from './prison.js';
import { makeNpc } from './people.js';
import { FIRST_F, FIRST_M, LAST } from './data.js';
import { DAY, dayOf, dowOf, clamp, log, rel, first, chron } from './state.js';
import { dailyJobs } from './career.js';
import { dailyRomance } from './romance.js';
import { familyDaily, childrenOf, siblingsOf, grandchildrenOf, die } from './family.js';
import { runMods } from './mods.js';
import { ageFactor, bodyDaily } from './body.js';
import { fireDaily } from './emergency.js';
import { mafiaDaily } from './mafia.js';
import { underDaily } from './crime.js';
import { recordEstate, courtDaily, courtResolve, myHearing, whenText } from './court.js';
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
// Newcomers: a town that has been thinned (by age, crime or bad luck) attracts people looking for a home.
function newcomers(sim) {
  const rng = sim.rng; if (sim.npcs.length >= sim.world.pop * 0.9 || !rng.chance(0.025)) return;
  const free = freeHomes(sim); if (!free.length) return; const h = rng.pick(free), sur = rng.pick(LAST), hh = [];
  const mk = (sex, age) => { const n = makeNpc(sim, { name: `${rng.pick(sex === 'f' ? FIRST_F : FIRST_M)} ${sur}`, sex, age }); n.parents = []; n.children = []; n.alive = true; n.bday = dayOf(sim.t) % 365; n.born = sim.t - age * 365 * DAY; n.stage = age < 13 ? 'child' : age < 30 ? 'young adult' : age < 50 ? 'adult' : 'middle-aged'; n.home = h.b; n.unit = h.unit; n.hh = hh; hh.push(n); n.role = age < 6 ? 'Toddler' : age < 18 ? 'Student' : 'Between jobs'; n.look.outfit = age < 13 ? 'kid' : age < 18 ? 'student' : 'casual'; n.favs = { eat: 'home', drink: 'bar', fun: 'park', social: 'park' }; n.x = n.px = h.b.front.x; n.y = n.py = h.b.front.y; n.in = h.b.id; n.st = 'idle'; n.nextDecide = sim.t; n.pix = n.ix; n.piy = n.iy; n.fit = 45; n.money = rng.int(300, 900); sim.npcs.push(n); sim.byId[n.id] = n; return n; };
  const a = mk(rng.pick(['f', 'm']), rng.int(24, 44)); if (rng.chance(0.4)) mk(rng.pick(['f', 'm']), rng.int(3, 12));
  for (const x of hh) for (const y of hh) if (x !== y) { const r = rel(x, y); r.fam = 90; r.aff = 70; r.trust = 80; r.state = 'family'; }
  if (hh.length > 1) for (const k of hh.slice(1)) { k.parents = [a.id]; a.children = (a.children || []).concat(k.id); }
  chron(sim, `${a.name} moves to town${hh.length > 1 ? ' with a child' : ''}.`);
}
export function householdsDaily(sim) {
  newcomers(sim);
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
  if (p.age >= 55 && sim.rng.chance(8e-5 * Math.exp((p.age - 70) / 8) * ageFactor(p))) {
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

// ---- wills and disputes ----
// A will names shares of the money (percent; the rest goes to whoever you play next). Without one, the law gives
// a quarter of the estate to the other children and spouse; anyone left out or short-changed may contest.
export function writeWill(sim, id, pct) {
  const p = sim.player, n = sim.byId[id]; if (p.dead) return { ok: false, text: 'Too late for a will.' };
  if (!n || n.alive === false || !heirCandidates(sim, p).some(c => c.n === n)) return { ok: false, text: 'Choose someone from your family list.' };
  pct = Math.max(0, Math.min(100, Math.round(+pct || 0))); const w = p.will = p.will || { shares: {} };
  const others = Object.entries(w.shares).filter(([k]) => +k !== id).reduce((a, [, v]) => a + v, 0);
  if (others + pct > 100) return { ok: false, text: `A will cannot give away more than 100% (${others}% already).` };
  if (pct) w.shares[id] = pct; else delete w.shares[id];
  return { ok: true, text: pct ? `${n.name} will receive ${pct}% of your money.` : `${n.name} is left out of the will.` };
}
function estate(sim, old, heir) {
  const kin = heirCandidates(sim, old).filter(c => c.n !== heir && ['Son', 'Daughter', 'Spouse'].includes(c.label)).map(c => c.n), money = Math.max(0, Math.round(old.money)), paid = {}, notes = [];
  const w = old.will, listed = w ? Object.entries(w.shares).filter(([k, v]) => v > 0 && sim.byId[k] && sim.byId[k].alive !== false) : [];
  if (w && listed.length) { for (const [k, v] of listed) if (sim.byId[k] !== heir) paid[k] = Math.round(money * v / 100); }
  else if (kin.length) for (const n of kin) paid[n.id] = Math.round(money * 0.25 / kin.length);
  let gift = money - Object.values(paid).reduce((a, b) => a + b, 0);
  const fair = money * (w && listed.length ? 1 : 0.25) / Math.max(1, kin.length + 1);
  for (const n of kin) {
    const got = paid[n.id] || 0, aff = (rel(n, old, false) || { aff: 0 }).aff;
    if (got >= fair * 0.5 || money < 400) continue;
    const odds = clamp(0.35 + (got === 0 ? 0.3 : 0) - aff / 400, 0.1, 0.85);
    if (sim.rng.next() < odds) {
      const fee = Math.round(Math.min(gift, money * 0.08)), settle = Math.round(Math.min(gift - fee, money * 0.15)); gift -= fee + settle; paid[n.id] = got + settle;
      const r = rel(n, heir), q = rel(heir, n); r.aff = Math.max(-100, r.aff - 30); q.aff = Math.max(-100, q.aff - 30); r.trust = Math.max(0, r.trust - 25);
      notes.push(`${n.name} contests the will; fees $${fee}, settles for $${settle}.`); recordEstate(sim, { dead: old.name, heir: heir.id, kin: n.id, kinName: n.name, fee, settle }); chron(sim, `${n.name} contests ${old.name}'s will and wins $${settle} after $${fee} in fees.`);
    } else { const r = rel(n, heir); r.aff = Math.max(-100, r.aff - 8); notes.push(`${n.name} is bitter but lets it lie.`); }
  }
  for (const [k, v] of Object.entries(paid)) { const n = sim.byId[k]; if (n) n.money = (n.money || 0) + v; }
  return { gift: Math.max(0, gift), paid, notes, money };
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
  let gift, notes = []; if (retire) gift = Math.round(old.money * share); else { const e = estate(sim, old, heir); gift = e.gift; notes = e.notes; }
  heir.money += gift; old.money = retire ? old.money - gift : 0; heir.inherited = (old.inherited || []).slice(); if (!retire) old.inherited = [];
  for (const pet of sim.pets || []) if (pet.owner === old.id) pet.owner = heir.id;
  if (!retire && !(old.hh || []).includes(heir)) { moveTo(sim, heir, old.home, old.unit); heir.hh = old.hh || [heir]; if (!heir.hh.includes(heir)) heir.hh.push(heir); }
  handOnBusinesses(sim, old, heir);
  old.isPlayer = false; heir.isPlayer = true; sim.player = heir; old.dead = false;
  sim.line = sim.line || []; sim.line.push({ name: old.name, age: old.age, until: sim.t, how: retire ? 'handed over' : 'died' });
  sim.generation = (sim.generation || 1) + 1; sim.succession = null;
  old.job = null; old.pending = null; old.path = []; old.plan = []; old.pi = 0;
  if (retire) { old.role = 'Retired'; old.st = 'idle'; } else die(sim, old);
  chron(sim, `${heir.name} takes over${retire ? ' from ' + old.name : ''}, aged ${heir.age}.`);
  sim.alerts.push({ kind: 'heir', title: 'A new chapter', text: `You are ${heir.name} now, aged ${heir.age}.${gift ? ` You carry $${gift}.` : ''}${notes.length ? ' ' + notes.join(' ') : ''}` });
  let grown = '';
  if (heir.age < 18) { const yrs = 18 - heir.age; skipTime(sim, yrs * 365 + 2); grown = ` ${first(heir.name)} grew up first (${yrs} year${yrs > 1 ? 's' : ''}).`; }
  return { ok: true, text: `You are ${heir.name}.${grown}` };
}

// ---- skipping time: the days run without the walking ----
export function skipTime(sim, days) {
  days = Math.max(1, Math.min(3650 * 3, Math.round(days)));
  const p = sim.player, c0 = (sim.chronicle || []).length, s0 = { ...sim.stats }, pop0 = sim.npcs.length, p0 = { money: p.money, age: p.age };
  const hr = myHearing(sim, days * DAY); if (hr) return { ok: false, text: `You have a hearing on ${whenText(hr.t)}. Attend it first.` };
  let day = dayOf(sim.t), done = 0; sim.skipping = true;
  for (let i = 0; i < days && !sim.player.dead; i++, done++) {
    day++; sim.t = day * DAY; const pl = sim.player, d = new Date(Date.UTC(2026, 9, 13 + day));
    bizRoll(sim, true); holidayDaily(sim); milestoneDaily(sim); cemDaily(sim); festivalDaily(sim);
    if (pl.job) { const k = sim.kinds[sim.world.bldgs[pl.job.bid].kind]; if (k.days.includes(dowOf(sim.t)) && !closedOnHoliday(sim.world.bldgs[pl.job.bid].kind, sim.t)) { pl.job.doneDay = day - 1; pl.job.shifts++; pl.job.perf = clamp(pl.job.perf + 0.4, 0, 85); pl.money += pl.job.wage * Math.max(1, pl.job.shift[1] - pl.job.shift[0]); } }
    pl.money += (pl.dispatch ? pl.subs * 0.4 : 0) + (pl.job ? 0 : 22) - 22;                  // the paper, a little freelance work, and the cost of living
    if (d.getUTCDate() === 1 && pl.home.kind === 'apts') pl.money -= 850;
    pl.money = Math.max(-1000, pl.money);
    landlordDaily(sim, day); courtDaily(sim, day); courtResolve(sim); policeTick(sim); bodyDaily(sim); fireDaily(sim); mafiaDaily(sim, day); underDaily(sim, day); prisonDaily(sim); for (const n of sim.npcs.slice()) if (n.arrested && sim.t >= n.arrested) release(sim, n); dailyJobs(sim); dailyRomance(sim); householdsDaily(sim); familyDaily(sim); runMods(sim, 'daily'); dynastyDaily(sim);
  }
  sim.skipping = false;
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

// ---- switching: play any adult in the family for a while. The one you leave carries on as themselves (jail included). ----
export function switchables(sim, p = sim.player) {
  const ok = n => n && n.alive !== false && n !== p && n.age >= 6, seen = new Set(), out = [];
  const add = n => { if (ok(n) && !seen.has(n.id)) { seen.add(n.id); out.push(n); } };
  (p.hh || []).forEach(add); add(p.spouse != null ? sim.byId[p.spouse] : null); childrenOf(sim, p).forEach(add); (p.parents || []).forEach(i => add(sim.byId[i])); siblingsOf(sim, p).forEach(add);
  return out.slice(0, 10);
}
// The player is not the main character: anyone in town can be played, from age six. The one you leave carries on as themselves.
export function switchTo(sim, id) {
  const old = sim.player, t = sim.byId[id];
  if (old.dead) return { ok: false, text: 'Choose an heir first.' };
  if (!t || t === old || t.alive === false || t.age < 6) return { ok: false, text: 'You cannot be them.' };
  if (!t.skills) { t.skills = {}; for (const k of Object.keys(old.skills || {})) t.skills[k] = 10 + Math.round(((id * 13 + k.length * 7) % 20)); }
  t.apps = t.apps || []; t.pending = null; t.level = t.level || 1; t.cred = t.cred ?? 40; t.xp = t.xp || 0; t.subs = t.subs || 0; t.trapped = t.trapped || 0;
  old.isPlayer = false; old.pending = null;
  if (!old.arrested) { old.path = []; old.plan = []; old.pi = 0; if (old.st !== 'moving') { old.st = 'idle'; old.act = 'idle'; } old.until = 0; }
  old.nextDecide = sim.t + 2; old.startNow = false;
  t.isPlayer = true; sim.player = t; sim.chase = null;
  if (!t.arrested) { t.path = []; t.plan = []; t.pi = 0; if (t.act !== 'sleep') { t.st = 'idle'; t.act = 'idle'; } t.until = 0; }
  chron(sim, `You are ${t.name} now; ${first(old.name)} carries on as themselves.`);
  return { ok: true, text: `You are ${t.name}.${t.age < 16 ? ' A child: school, pocket money, and a lot of free time.' : ''}${t.arrested ? ' They are in a cell: you can wait it out, or switch back.' : ''}` };
}
export function lifeAction(sim, what, id, n) {
  if (what === 'switch') return switchTo(sim, +id);
  if (what === 'skip') { if (sim.player.dead) return { ok: false, text: 'Choose an heir first.' }; return skipTime(sim, +n || +id || 7); }
  if (what === 'succeed') return succeed(sim, +id, false);
  if (what === 'will') return writeWill(sim, +id, +n);
  if (what === 'retire') return succeed(sim, +id, true);
  return { ok: false, text: 'Unknown action.' };
}
