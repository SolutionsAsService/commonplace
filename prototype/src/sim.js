import { RNG, fnv } from './rng.js';
import { applyFlavor } from './flavor.js';
import { closedOnHoliday } from './calendar.js';
import { roadDaily } from './road.js';
import { holidayDaily } from './holidays.js';
import { milestoneDaily } from './milestones.js';
import { ensureCemetery, cemDaily } from './cemetery.js';
import { festivalDaily } from './festivals.js';
import { pedestrianYields, YIELD_MAX_TICKS } from './traffic.js';
import { staffTick, interiorNpcStep } from './staff.js';
import { genWorld, findPath, walkable } from './world.js';
import * as D from './data.js';
import { genPeople } from './people.js';
import { layout } from './interiors.js';
import { DAY, hourOf, dowOf, dayOf, clamp, rel, bld, onShift, log, remember, NEEDS, roomOf } from './state.js';
import { newFact, learn, converse, theft, policeTick, interview, release, dailyNews, nearPlayer } from './social.js';
import { interiorStep, pendingTick } from './player.js';
import { dailyJobs, resolveHire, finishShift, SKILLS } from './career.js';
import { dailyRomance, discover, initCouples } from './romance.js';
import { genPets, petTick } from './pets.js';
import { genHistory } from './history.js';
import { bizRoll, landlordDaily, pickShop, priceOf } from './business.js';
import { initFamily, familyDaily } from './family.js';
import { dynastyDaily, householdsDaily } from './dynasty.js';
import { courtTick, courtDaily } from './court.js';
import { vehicleTick } from './vehicle.js';
import { prisonDaily } from './prison.js';
import { initFit, bodyDaily, setFit, hurt } from './body.js';
import { initUnder, underDaily, underTick } from './crime.js';
import { fireTick, fireDaily } from './emergency.js';
import { initMafia, mafiaDaily, mafiaTick } from './mafia.js';
import { loadMods, runMods } from './mods.js';
import { applyEdits } from './worldedit.js';

const START = 1 * DAY + 16 * 60 + 27;           // Tuesday 14 Oct, 4:27 PM (as in the concept art)
export const WALK_SPEED = n => (n.age < 13 ? 0.32 : n.age > 65 ? 0.28 : 0.38);

const WTHEMES_LAW = { country: 'free' };
export function createSim(seed = 1842, opts = {}) {
  const size = opts.size || 'small';
  const sim = { seed, rng: new RNG(seed), t: START - 360, kinds: D.KINDS, events: [], facts: [], cases: [], news: [], alerts: [], feed: [], pending: [],
    results: [], couples: {}, nextFact: 0, stats: { talks: 0, gossip: 0, distorted: 0, thefts: 0, arrests: 0, romances: 0, arguments: 0, stories: 0, meals: 0 }, biz: {}, deliveries: 0 };
  sim.size = size; sim.theme = opts.theme || 'river'; sim.setting = opts.setting || null; sim.world = genWorld(seed, size, sim.theme, sim.setting);
  sim.edits = opts.edits || []; sim.editReport = applyEdits(sim.world, sim.edits, 'structure');
  sim.laws = { guns: (WTHEMES_LAW[sim.theme] || 'licence') };
  for (const b of sim.world.bldgs) { b.title = D.KINDS[b.kind].title; sim.biz[b.id] = { rev: 0, today: 0, visits: 0 }; }
  applyFlavor(sim); sim.history = genHistory(sim);
  genPeople(sim); sim.player.subs = 0; sim.player.dispatch = false; sim.player.skills = { writing: 55, social: 40, tech: 30, service: 20, trades: 10, management: 25 }; sim.player.apps = []; sim.player.job = null;
  for (const n of sim.npcs) { n.nextDecide = sim.t + sim.rng.int(0, 40); n.pix = n.ix; n.piy = n.iy; }
  initFamily(sim); seedSecrets(sim); initCouples(sim); genPets(sim); initFit(sim); initMafia(sim); initUnder(sim); for (const n of sim.npcs) if (!n.isPlayer && n.age >= 22 && n.age < 75 && !n.armed && sim.rng.chance(sim.laws.guns === 'free' ? 0.3 : 0.03)) n.armed = 'legal';
  { const lk = applyEdits(sim.world, sim.edits, 'look'); sim.editReport.applied += lk.applied; sim.editReport.rejected.push(...lk.rejected); } loadMods(sim, opts.mods);
  ensureCemetery(sim);
  const warm = opts.warm ?? 360;
  for (let i = 0; i < warm; i++) tick(sim);
  sim.events.length = 0; sim.feed.length = 0;
  for (const n of sim.npcs) { n.px = n.x; n.py = n.y; }
  return sim;
}

function seedSecrets(sim) {
  const by = name => sim.npcs.find(n => n.name === name), rng = sim.rng;
  const mayor = by('Constance Whitlock'), walt = by('Walt Brennan'), dani = by('Dani Kowalski'), marcus = by('Marcus Bell'), hank = by('Hank Okafor');
  const mill = sim.world.bldgs.find(b => b.kind === 'mill'), foreman = sim.npcs.find(n => n.job && n.job.bid === mill.id && n.job.role === 'Foreman');
  const f1 = newFact(sim, { kind: 'stake', subjects: [mayor.id], place: mill.id, sev: 3 });
  learn(sim, walt, f1, 0.55, null, { direct: false }); if (foreman) learn(sim, foreman, f1, 0.8, null, { direct: true });
  const f2 = newFact(sim, { kind: 'romance', subjects: [dani.id, marcus.id], place: null, sev: 1 });
  dani.partner = marcus.id; marcus.partner = dani.id;
  for (const [a, b] of [[dani, marcus], [marcus, dani]]) { const r = rel(a, b); r.state = 'dating'; r.aff = 78; r.attr = 80; r.fam = 70; r.trust = 85; }
  learn(sim, dani, f2, 1, null, { direct: true }); learn(sim, marcus, f2, 1, null, { direct: true });
  const diner = sim.npcs.find(n => n.job && n.job.bid === sim.world.bldgs.find(b => b.kind === 'diner').id && n.job.role === 'Waiter'); if (diner) learn(sim, diner, f2, 0.7, null, { direct: true });
  const f3 = newFact(sim, { kind: 'debt', subjects: [hank.id], place: null, sev: 2 });
  learn(sim, marcus, f3, 0.85, null, { direct: true }); learn(sim, hank, f3, 1, null, { direct: true });
}

// ---------------- time step ----------------
export function tick(sim) {
  if (sim.player.dead || sim.encounter) return;      // the player has died (time waits for an heir), or is in a fight
  sim.t++;
  const h = hourOf(sim.t), m = sim.t % 60;
  for (const n of sim.npcs) {
    n.px = n.x; n.py = n.y; n.pix = n.ix; n.piy = n.iy;
    if (n.in != null && !n.isPlayer) interiorNpcStep(sim, n);
    if (n.isPlayer) playerTick(sim, n); else aiTick(sim, n);
  }
  petTick(sim);
  if (sim.t % 5 === 0) interactions(sim);
  if (sim.t % 10 === 0) { policeTick(sim); staffTick(sim); moods(sim); crimeTick(sim); courtTick(sim); fireTick(sim); mafiaTick(sim); underTick(sim); vehicleTick(sim); }
  if (m === 0) { hourly(sim, h); runMods(sim, 'hourly'); }
  if (h === 6 && m === 0) dailyNews(sim);
  if (sim.t % DAY === 0) { holidayDaily(sim); milestoneDaily(sim); cemDaily(sim); festivalDaily(sim); roadDaily(sim); bizRoll(sim); landlordDaily(sim, dayOf(sim.t)); courtDaily(sim, dayOf(sim.t)); bodyDaily(sim); fireDaily(sim); mafiaDaily(sim, dayOf(sim.t)); underDaily(sim, dayOf(sim.t)); prisonDaily(sim); dailyJobs(sim); dailyRomance(sim); householdsDaily(sim); familyDaily(sim); runMods(sim, 'daily'); dynastyDaily(sim); }
  if (sim.t % DAY === 7 * 60 && sim.rng.chance(0.0)) { /* reserved: festival */ }
}

function decay(n, sleeping) {
  const N = n.needs, k = sleeping ? 0.4 : 1;
  N.hunger = clamp(N.hunger - 0.08 * k); N.energy = clamp(N.energy - (sleeping ? 0 : 0.06));
  N.social = clamp(N.social - 0.045); N.fun = clamp(N.fun - 0.034 * k); N.hygiene = clamp(N.hygiene - 0.035 * k);
}
function moods(sim) {
  for (const n of sim.npcs) {
    const N = n.needs, base = (N.hunger + N.energy + N.social + N.fun + N.hygiene) / 5;
    let v = 0; for (const m of n.mem) if (sim.t - m.t < 600) v += m.val * 8 * (1 - (sim.t - m.t) / 600);
    n.mood = clamp(base * 0.75 + 20 + v - (n.ill && n.ill > sim.t ? 15 : 0));
  }
}
function playerTick(sim, n) {
  decay(n, n.act === 'sleep');
  interiorStep(sim); pendingTick(sim);
  if (n.arrested) { if (sim.t >= n.arrested) release(sim, n); return; }
  if (n.st === 'moving') moveStep(sim, n);
  else if (n.st === 'doing') { applyAct(sim, n); if (sim.t >= n.until) { if (n.shiftOn) finishShift(sim, n); n.st = 'idle'; n.act = 'idle'; } }
  if (n.needs.energy <= 0 && n.act !== 'sleep') { n.act = 'sleep'; n.st = 'doing'; n.until = sim.t + 240; log(sim, 'faint', 'You pass out from exhaustion and sleep where you are.', [], true); }
}

// Under three: always at home with the family, fed and looked after (no pathing, no errands).
function infantTick(sim, n) {
  const N = n.needs; for (const k in N) N[k] = Math.max(N[k], 55);
  if (n.in !== n.home.id) { n.in = n.home.id; n.x = n.px = n.home.front.x; n.y = n.py = n.home.front.y; n.path = []; n.st = 'idle'; }
  n.act = 'idle'; n.label = 'At home with family';
}
function aiTick(sim, n) {
  decay(n, n.act === 'sleep');
  if (n.age < 3) return infantTick(sim, n);
  if (n.arrested) { if (sim.t >= n.arrested) release(sim, n); return; }
  if (n.st === 'moving') { moveStep(sim, n); return; }
  if (n.st === 'doing') {
    applyAct(sim, n);
    if (n.in != null && sim.t % 17 === 0 && n.act !== 'sleep') jitterInside(sim, n);
    if (sim.t >= n.until) endStep(sim, n);
    return;
  }
  if (n.startNow || sim.t >= n.nextDecide) { n.startNow = false; if (n.pi < n.plan.length) startStep(sim, n); else decide(sim, n); }
}

// ---------------- movement ----------------
function moveStep(sim, n) {
  if (!n.path.length) { arrive(sim, n); return; }
  // a person waits at the kerb while a car passes, for at most YIELD_MAX_TICKS minutes so nobody is stuck
  if (pedestrianYields(sim, n, n.path[0].x, n.path[0].y) && (n.yieldTicks = (n.yieldTicks || 0) + 1) <= YIELD_MAX_TICKS) { n.yielding = true; return; }
  n.yieldTicks = 0; n.yielding = false;
  if (n.scooting && n.st === 'moving') n.needs.energy = clamp(n.needs.energy - 0.03);  // riding costs a little energy, so it is not a free permanent rung
  let budget = WALK_SPEED(n) * (n.isPlayer ? (n.driving ? 4 : n.scooting ? 2.1 : 1.15) : 1);
  while (budget > 0 && n.path.length) {
    const tx = n.path[0].x + 0.5, ty = n.path[0].y + 0.5, dx = tx - n.x, dy = ty - n.y, d = Math.hypot(dx, dy);
    if (d <= budget) { n.x = tx; n.y = ty; n.path.shift(); budget -= d; } else { n.x += dx / d * budget; n.y += dy / d * budget; budget = 0; }
    n.face = dx >= 0 ? 1 : -1; n.facey = dy;
  }
  if (!n.path.length) arrive(sim, n);
}
export function goTo(sim, n, tx, ty) {
  // leave any building first
  if (n.in != null) { const b = sim.world.bldgs[n.in]; n.x = n.px = b.front.x + 0.5; n.y = n.py = b.front.y + 0.5; n.in = null; }
  const p = findPath(sim.world, n.x, n.y, tx, ty);
  if (!p) return false;
  n.path = p; n.st = 'moving'; return true;
}
function arrive(sim, n) {
  const d = n.dest; n.st = 'idle';
  if (!d) return;
  n.dest = null;
  if (d.bid != null) {
    const b = sim.world.bldgs[d.bid], k = sim.kinds[b.kind];
    if (k.hours && !isOpen(sim, b, sim.t) && !(n.home === b) && !(n.job && n.job.bid === b.id) && !d.force) { if (n.isPlayer) { log(sim, 'closed', `${b.name || b.title} is closed right now.`, [], true); return; } n.plan = []; n.pi = 0; n.nextDecide = sim.t + 5; return; }
    if (n.isPlayer) n.driving = false;
    enter(sim, n, b);
    if (n.isPlayer) { n.st = 'idle'; n.act = 'idle'; return; }
    startDo(sim, n, d);
  } else if (d.spot) startDo(sim, n, d);
  else if (d.visit) visitDone(sim, n, d);
}
function enter(sim, n, b) {
  n.in = b.id; const L = layout(b.kind), s = sim.rng.pick(L.free);
  n.ix = n.pix = s.x; n.iy = n.piy = s.y; n.x = n.px = b.front.x + 0.5; n.y = n.py = b.front.y + 0.5;
  sim.biz[b.id].visits++;
}
function jitterInside(sim, n) {
  const b = sim.world.bldgs[n.in], L = layout(b.kind), s = sim.rng.pick(L.free);
  if (Math.hypot(s.x - n.ix, s.y - n.iy) < 4.5) { n.ix = n.pix = s.x; n.iy = n.piy = s.y; n.ipath = []; n.iwalk = false; n.ispx = n.ix; n.ispy = n.iy; }
}
export function isOpen(sim, b, t) {
  const k = sim.kinds[b.kind]; if (!k.hours) return true;
  const z = sim.biz[b.id]; if (z && z.closed) return false; if (z && z.burnt && t < z.burnt) return false; if (b.fire && !b.fire.out) return false;
  const hr = z && z.hshift ? [k.hours[0] + z.hshift[0], k.hours[1] + z.hshift[1]] : k.hours, h = hourOf(t), dow = dowOf(t);
  if (hr[1] > 24) return (dow !== undefined) && (h >= hr[0] || h < hr[1] - 24);
  return k.days.includes(dow) && !closedOnHoliday(b.kind, t) && h >= hr[0] && h < hr[1];
}

// ---------------- plan execution ----------------
function startStep(sim, n) {
  const s = n.plan[n.pi];
  if (!s) { n.plan = []; n.pi = 0; return; }
  n.label = s.label || '';
  if (s.k === 'goto') {
    const b = sim.world.bldgs[s.bid];
    if (n.in === b.id) { startDo(sim, n, s); return; }
    n.dest = { bid: b.id, act: s.act, mins: s.mins, until: s.until, force: s.force, step: s };
    if (!goTo(sim, n, b.front.x, b.front.y)) { n.plan = []; n.pi = 0; n.nextDecide = sim.t + 10; }
  } else if (s.k === 'spot') {
    n.dest = { spot: true, act: s.act, mins: s.mins, step: s };
    if (!goTo(sim, n, Math.floor(s.x), Math.floor(s.y))) { n.plan = []; n.pi = 0; n.nextDecide = sim.t + 10; }
  } else if (s.k === 'visit') {
    const t = sim.byId[s.tid]; n.dest = { visit: true, tid: s.tid, cid: s.cid, mins: s.mins, act: s.act, bid: undefined };
    if (t.in != null) { const b = sim.world.bldgs[t.in]; n.dest.bid = b.id; n.dest.visit = false; n.dest.interview = { tid: s.tid, cid: s.cid }; n.dest.force = true; n.dest.mins = 8; n.dest.act = 'interview'; if (n.in === b.id) { startDo(sim, n, n.dest); return; } goTo(sim, n, b.front.x, b.front.y); }
    else { n.dest.bid = null; goTo(sim, n, Math.floor(t.x), Math.floor(t.y)); }
  }
}
function startDo(sim, n, d) {
  n.st = 'doing'; n.act = d.act || 'idle';
  const mins = d.until ? Math.max(5, d.until - sim.t) : (d.mins || 20);
  n.until = sim.t + mins; n.actStart = sim.t;
  const b = n.in != null ? sim.world.bldgs[n.in] : null;
  if (n.act === 'eat' && b && (b.kind === 'diner' || b.kind === 'market' || b.kind === 'cafe' || b.kind === 'bakery')) { pay(sim, n, b, priceOf(sim, b)); }
  if (n.act === 'shop' && b && b.kind === 'hardware') { pay(sim, n, b, priceOf(sim, b)); }
  if (n.act === 'workout' && b && b.kind === 'gym') pay(sim, n, b, 12);
  if (n.act === 'drink' && b) { pay(sim, n, b, priceOf(sim, b)); }
  if (n.act === 'browse' && b && n.tr.consc > 0.3 && sim.rng.chance(0.9)) pay(sim, n, b, priceOf(sim, b));
  if (n.act === 'eat' && b && b === n.home) n.money = Math.max(0, n.money - 4);
  if (n.act === 'eat') sim.stats.meals++;
  if (d.interview) { n.until = sim.t + 8; }
}
function pay(sim, n, b, amt) { amt = Math.min(amt, n.money); n.money -= amt; sim.biz[b.id].rev += amt; sim.biz[b.id].today += amt; }
function visitDone(sim, n, d) {
  const t = sim.byId[d.tid]; if (Math.hypot(t.x - n.x, t.y - n.y) < 5 && t.in == null) interview(sim, n, t, sim.cases[d.cid]);
  else { const c = sim.cases[d.cid]; c.pendingInt = null; }
  n.plan = []; n.pi = 0; n.nextDecide = sim.t + 3;
}
const ACT = {
  sleep: { energy: .28 }, work: { energy: -.02, fun: -.03 }, school: { fun: -.02, social: .07 }, eat: { hunger: 3 },
  relax: { fun: .35, energy: .03 }, shop: { fun: .12 }, browse: { fun: .45 }, drink: { fun: .35, social: .15 }, shower: { hygiene: 3.2 }, workout: { energy: -.12, fun: .12, hygiene: -.1, hunger: -.1 }, chat: { social: .3 }, held: {}, interview: {}, idle: {},
};
function applyAct(sim, n) {
  const a = ACT[n.act]; if (!a) return;
  if (n.act === 'workout') { setFit(n, (n.fit ?? 50) + 0.045); if (sim.rng.chance(0.0003)) { hurt(sim, n, 4, 'a pulled muscle'); n.act = 'idle'; n.until = sim.t; } }
  for (const k in a) n.needs[k] = clamp(n.needs[k] + a[k]);
  if (n.act === 'sleep' && n.needs.energy >= 98 && !n.isPlayer && sim.t >= n.actStart + 240) n.until = sim.t;
}
function endAct(sim, n) { if (n.act === 'work' && n.isPlayer) return; }
function endStep(sim, n) {
  if (n.act === 'work' && n.job) { n.money += n.job.wage * Math.max(0.5, (sim.t - n.actStart) / 60); sim.biz[n.job.bid].rev += 0; }
  if (n.act === 'interview') { const d = n.plan[n.pi]; if (d && d.k === 'visit') { const t = sim.byId[d.tid], c = sim.cases[d.cid]; if (t && (t.in === n.in)) interview(sim, n, t, c); else if (c) c.pendingInt = null; } }
  n.st = 'idle'; n.pi++;
  if (n.pi < n.plan.length) { n.startNow = true; return; }
  n.plan = []; n.pi = 0; n.act = 'idle'; n.nextDecide = sim.t + sim.rng.int(1, 8);
  if (n.in != null) { n.x = n.px = sim.world.bldgs[n.in].front.x + 0.5; n.y = n.py = sim.world.bldgs[n.in].front.y + 0.5; }
}

// ---------------- decision: needs -> goals -> plan ----------------
function decide(sim, n) {
  const h = hourOf(sim.t), dow = dowOf(sim.t), rng = sim.rng, N = n.needs, wk = dow >= 1 && dow <= 5;
  const cands = [];
  const sleepy = (100 - N.energy) / 100 * 1.4 + ((h >= 22 || h < 5.5) ? 1.1 : 0);
  if (n.age < 18 && h >= 21) cands.push({ u: 4, plan: homeAct(sim, n, 'sleep', Math.max(300, (24 - h + 6.5) * 60 % 600), 'Sleeping') });
  if (n.age >= 6 && n.age < 18 && wk && !closedOnHoliday('school', sim.t) && h >= 7.2 && h < 15) { const sc = sim.world.bldgs.find(b => b.kind === 'school'); cands.push({ u: 3.2, plan: [{ k: 'goto', bid: sc.id, act: 'school', until: sim.t + Math.round((15 - h) * 60), label: 'At school' }] }); }
  if (n.job) {
    const [s, e] = n.job.shift, b = bld(sim, n.job.bid), k = sim.kinds[b.kind];
    if (k.days.includes(dow) && !closedOnHoliday(b.kind, sim.t) && h >= s - 0.45 && h < e - 0.3 && !(n.hurt > sim.t)) {
      const endT = sim.t + Math.round((e - h) * 60);
      cands.push({ u: 3 + (n.tr.consc - 0.5), plan: [{ k: 'goto', bid: b.id, act: 'work', until: endT, label: `At work (${n.job.role})`, force: true }] });
    }
  }
  cands.push({ u: sleepy, plan: homeAct(sim, n, 'sleep', Math.min(540, Math.max(270, (100 - N.energy) / 0.28)), 'Sleeping') });
  const meal = (h >= 7 && h < 9.5) || (h >= 11.5 && h < 14) || (h >= 17.5 && h < 20.5);
  cands.push({ u: (100 - N.hunger) / 100 * 1.7 + (meal ? 0.35 : 0), plan: eatPlan(sim, n) });
  cands.push({ u: (100 - N.hygiene) / 100 * 1.1, plan: homeAct(sim, n, 'shower', 15, 'Freshening up') });
  cands.push({ u: (100 - N.social) / 100 * (0.35 + n.tr.extra) * 1.3, plan: venuePlan(sim, n, n.favs.social, 'Out with people') });
  cands.push({ u: (100 - N.fun) / 100 * 0.95, plan: venuePlan(sim, n, n.favs.fun, 'Having fun') });
  cands.push({ u: (100 - N.fun) / 100 * 0.8, plan: homeAct(sim, n, 'relax', 50, 'Relaxing at home') });
  if (n.age >= 16) cands.push({ u: 0.3 + (meal ? 0 : 0.1), plan: venuePlan(sim, n, 'market', 'Running errands') });
  cands.push({ u: 0.12, plan: venuePlan(sim, n, 'park', 'Taking a walk') });
  if (n.age >= 14 && n.money > 12) {
    cands.push({ u: ((h >= 7 && h < 11) ? 1.8 : 0.6) * (0.5 + (100 - N.hunger) / 100 + (100 - N.social) / 200), plan: venuePlan(sim, n, 'cafe', 'Coffee') });
    cands.push({ u: ((h >= 6.5 && h < 12) ? 1.3 : 0.15) * (0.4 + (100 - N.hunger) / 100), plan: venuePlan(sim, n, 'bakery', 'Fresh bread') });
    if (n.age >= 20 && dow !== 0) cands.push({ u: 0.36, plan: venuePlan(sim, n, 'hardware', 'Picking things up') });
  }
  if (n.age >= 16 && n.age < 72 && !(n.ill > sim.t) && !(n.hurt > sim.t) && n.money > 14) { const gym = sim.world.bldgs.find(b => b.kind === 'gym'); if (gym && !gym.fire) cands.push({ u: 0.22 + (n.fit < 45 ? 0.12 : 0) + n.tr.consc * 0.15 + (n.job && /^Fire/.test(n.job.role) ? 0.5 : 0), plan: [{ k: 'goto', bid: gym.id, act: 'workout', mins: sim.rng.int(40, 70), label: 'At the gym' }] }); }
  let best = null, bu = -1;
  for (const c of cands) { if (!c.plan) continue; const u = c.u * (0.85 + 0.3 * rng.next()); if (u > bu) { bu = u; best = c; } }
  if (!best) { n.nextDecide = sim.t + 10; return; }
  n.plan = best.plan; n.pi = 0; startStep(sim, n);
}
function homeAct(sim, n, act, mins, label) { return [{ k: 'goto', bid: n.home.id, act, mins: Math.round(mins), label }]; }
function eatPlan(sim, n) {
  const h = hourOf(sim.t), diner = n.favs.eat === 'diner' ? pickShop(sim, n, 'diner') : null, market = sim.rng.chance(0.2) ? pickShop(sim, n, 'market') : null;
  if (diner && n.money > 14) return [{ k: 'goto', bid: diner.id, act: 'eat', mins: 22, label: 'Eating at the diner' }];
  if (market && n.money > 12) return [{ k: 'goto', bid: market.id, act: 'eat', mins: 12, label: 'Grabbing food' }];
  return [{ k: 'goto', bid: n.home.id, act: 'eat', mins: 25, label: 'Cooking at home' }];
}
function venuePlan(sim, n, where, label) {
  const h = hourOf(sim.t), world = sim.world;
  if (n.age < 18 && where === 'bar') where = 'park';
  if (where === 'park' || where === 'plaza') {
    const s = sim.rng.pick(world.spots);
    return [{ k: 'spot', x: s.x, y: s.y, act: 'relax', mins: sim.rng.int(25, 60), label }];
  }
  if (!(world.bldgs.some(x => x.kind === where))) return null;
  const b = pickShop(sim, n, where);
  if (!b) return venuePlan(sim, n, 'park', label);
  const act = where === 'books' ? 'browse' : where === 'bar' ? 'drink' : (where === 'diner' || where === 'cafe' || where === 'bakery') ? 'eat' : (where === 'market' || where === 'hardware') ? 'shop' : 'relax';
  if ((where === 'bar' || where === 'diner') && n.money < 8) return venuePlan(sim, n, 'park', label);
  if (where === 'diner' && n.needs.hunger > 70) { return [{ k: 'goto', bid: b.id, act: 'chat', mins: 35, label }]; }
  return [{ k: 'goto', bid: b.id, act, mins: act === 'shop' ? sim.rng.int(10, 25) : sim.rng.int(30, 75), label }];
}

// ---------------- interactions and hourly events ----------------
function interactions(sim) {
  const groups = new Map();
  for (const n of sim.npcs) {
    if (n.isPlayer || n.arrested || n.act === 'sleep' || n.st === 'moving' && n.in == null && false) continue;
    const key = n.in != null ? 'b' + n.in + ':' + roomOf(sim, n) : (n.st === 'moving' ? null : 'o' + Math.floor(n.x / 2) + ',' + Math.floor(n.y / 2));
    if (!key) continue; (groups.get(key) || groups.set(key, []).get(key)).push(n);
  }
  const rng = sim.rng;
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const used = new Set();
    for (const a of rng.shuffle(g.slice())) {
      if (used.has(a.id)) continue;
      const onJob = a.act === 'work' || a.act === 'school';
      if (sim.t - (a.lastTalk || -1e9) < 25 || !rng.chance((onJob ? 0.05 : 0.12) + 0.18 * a.tr.extra)) continue;
      const pool = g.filter(b => b !== a && !used.has(b.id));
      if (!pool.length) continue;
      const b = pool.map(o => ({ o, w: 0.3 + (rel(a, o).fam + Math.max(0, rel(a, o).aff)) / 100 + rng.next() * 0.5 })).sort((x, y) => y.w - x.w)[0].o;
      if (a.act === 'interview' || b.act === 'interview') continue;
      if (sim.t - (b.lastTalk || -1e9) < 25) continue;
      used.add(a.id); used.add(b.id); a.lastTalk = b.lastTalk = sim.t;
      converse(sim, a, b, rng.chance(0.12) && onJob ? 'work' : undefined);
    }
  }
}
function crimeTick(sim) {
  const rng = sim.rng;
  for (const n of sim.npcs) {
    if (n.isPlayer || n.arrested || n.in == null) continue;
    const b = sim.world.bldgs[n.in];
    if ((b.kind === 'market' || b.kind === 'books') && n.money < 22 && n.tr.consc < 0.45 && n.age >= 16 && n.act !== 'work' && rng.chance(0.03)) theft(sim, n, b);
  }
}
function hourly(sim, h) {
  const rng = sim.rng;
  for (const p of sim.pending.slice()) if ((p.kind === 'hire' || p.kind === 'discover') && p.t <= sim.t) { sim.pending.splice(sim.pending.indexOf(p), 1); if (p.kind === 'hire') resolveHire(sim, p); else discover(sim, p); }
  for (const p of sim.pending.slice()) if (p.kind === 'follow' && p.t <= sim.t) {
    sim.pending.splice(sim.pending.indexOf(p), 1);
    const f = sim.facts[p.fact], mayor = sim.byId[f.subjects[0]];
    const nf = newFact(sim, { kind: 'story', subjects: [mayor.id], place: f.place, sev: 2, public: true, headline: `Mayor ${mayor.name.split(' ')[1]} to sell her Mill Works stake after Ledger report`, parent: f.id });
    learn(sim, mayor, nf, 1, null, { direct: true });
    log(sim, 'consequence', `Because of your story, ${mayor.name} announces she will sell her Mill Works stake.`, [mayor.id], true);
  }
  if (h === 0 && sim.player.dispatch) { const inc = Math.round(sim.player.subs * 0.4); sim.player.money += inc; if (inc) log(sim, 'biz', `The Maple Dispatch earned $${inc} from ${sim.player.subs} subscribers.`, [], true); }
  for (const n of sim.npcs) {
    if (n.isPlayer || n.arrested || n.in == null) continue;
  }
  // rent and wages live in per-npc paths; month turnover bills the player
  if (h === 0) { const d = new Date(Date.UTC(2026, 9, 13 + dayOf(sim.t))); if (d.getUTCDate() === 1 && sim.player.home.kind === 'apts') { sim.player.money -= 850; log(sim, 'rent', 'Rent of $850 left your account for Riverside Apts #3B.', [], true); } }
}

export function snapshotHash(sim) {
  const s = sim.npcs.map(n => `${n.x.toFixed(1)},${n.y.toFixed(1)},${n.in},${n.act},${Math.round(n.needs.hunger)}`).join('|') + sim.facts.length + ':' + sim.stats.talks + ':' + sim.t;
  return fnv(s);
}
