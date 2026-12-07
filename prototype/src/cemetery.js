// The cemetery: a plot in the town with stones for the dead. Graves come from real funerals (and a handful of founding
// stones), flowers wilt, kin come back on the anniversary, and the town lays wreaths on Memorial Day. The cemetery has
// its own RNG stream, so a burial can never change who lives where on a replayed seed.
import { RNG } from './rng.js';
import { FIRST_F, FIRST_M, LAST } from './data.js';
import { dateOfDay, holidayOnDay } from './calendar.js';
import { dayOf, clamp, rel, log, chron, first } from './state.js';

const cemReply = (ok, text) => ({ ok, text });
export const CEM_FLOWERS = 12, CEM_STONE = 45, CEM_FLOWER_DAYS = 6, CEM_TEND_ENERGY = 15, CEM_VISITS_PER_DAY = 3;
export const CEM_EPITAPHS = ['Beloved, and deeply missed', 'A life of quiet kindness', 'They kept the lights on', 'Gone but not forgotten', 'Here lies a good neighbour', 'At rest by the river'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const cemDate = day => { const q = dateOfDay(day); return `${MONTHS[q.m]} ${q.d}, ${q.y}`; };
export const cemGraves = sim => ensureCemetery(sim).graves;
export const cemWeeds = (sim, d = dayOf(sim.t)) => clamp(d - ensureCemetery(sim).tended, 0, 30);
export const cemAt = (sim, p = sim.player) => {
  const c = sim.world.cemetery; if (!c || !p) return false;
  return p.in == null && p.x >= c.x0 - 2 && p.x <= c.x1 + 2 && p.y >= c.y0 - 2 && p.y <= c.y1 + 2;
};
const cemKin = (sim, g) => (g.kin || []).map(i => sim.byId[i]).filter(k => k && k.alive !== false && k !== sim.player);

// A burial is one stone on one plot. When every plot is taken the oldest later stone is turned over: land is finite.
export function cemBury(sim, rec, announce = true) {
  const c = ensureCemetery(sim);
  let i = rec.plot;
  if (i == null || c.byPlot[i]) {
    const used = new Set(c.graves.map(g => g.plot)), free = (sim.world.gravePlots || []).map(q => q.i).filter(k => !used.has(k));
    if (free.length) i = free[0];
    else if (!c.graves.length) return null;   // a town with no plots simply has no cemetery
    else {
      // founding stones are the town's oldest layer: turn a later stone first, and only a founder if none are left
      const later = c.graves.filter(g => !g.founder);
      const old = (later.length ? later : c.graves).reduce((a, b) => a.day <= b.day ? a : b);
      i = old.plot; c.graves = c.graves.filter(g => g !== old); delete c.byPlot[i];
      if (announce) chron(sim, `The cemetery is full. The oldest stone that can be turned, ${old.name}'s, is turned for ${rec.name}.`);
    }
  }
  const g = { ...rec, plot: i, flowers: [], visits: 0, lastVisit: -1 };
  c.graves.push(g); c.byPlot[i] = g; c.burials++;
  if (announce) {
    chron(sim, `${g.name} is buried in the cemetery, aged ${g.age}.`);
    log(sim, 'cemetery', `${g.name}'s stone is up in the cemetery.`, g.kin || [], true);
  }
  return g;
}

export function ensureCemetery(sim) {
  if (sim.cemetery) return sim.cemetery;
  const plots = sim.world.gravePlots || [];
  const c = { graves: [], byPlot: {}, rng: new RNG((sim.seed ^ 0x5eed) >>> 0), tended: dayOf(sim.t) - 30, lastDay: -1, burials: 0, visits: 0, flowers: 0 };
  sim.cemetery = c;
  const open = plots.map(q => q.i); c.rng.shuffle(open);
  const n = Math.min(10, Math.max(4, Math.floor(plots.length * 0.45)));
  for (let k = 0; k < n; k++) {
    const name = `${c.rng.chance(0.5) ? c.rng.pick(FIRST_F) : c.rng.pick(FIRST_M)} ${c.rng.pick(LAST)}`;
    cemBury(sim, { id: -(k + 1), name, age: c.rng.int(42, 91), day: -(c.rng.int(3, 48) * 365 + c.rng.int(0, 200)), kin: [], epitaph: c.rng.pick(CEM_EPITAPHS), founder: true, plot: open[k] }, false);
  }
  return c;
}

// Once each morning: bury the funerals held today, wilt old flowers, let kin and the town remember.
export function cemDaily(sim) {
  const c = ensureCemetery(sim), d = dayOf(sim.t);
  if (c.lastDay === d) return c;
  c.lastDay = d;
  for (const f of sim.funerals || []) {
    if (!f.done || f.buried) continue;
    f.buried = true;
    cemBury(sim, { id: f.id, name: f.name, age: f.age, day: d, kin: f.kin || [], epitaph: c.rng.pick(CEM_EPITAPHS) });
  }
  for (const g of c.graves) g.flowers = (g.flowers || []).filter(f => d - f.day < CEM_FLOWER_DAYS);
  for (const g of c.graves) {
    if (g.day >= 0 && d > g.day && (d - g.day) % 365 === 0) {
      for (const k of cemKin(sim, g).slice(0, 2)) if (c.rng.chance(0.55)) {
        g.flowers.push({ day: d, by: k.name }); k.mood = clamp((k.mood ?? 50) + 5);
      }
    }
  }
  const ho = holidayOnDay(d);
  if (ho && ho.id === 'memorial') {
    for (const g of c.graves) if (!g.flowers.some(f => f.day === d && f.by === 'the town')) g.flowers.push({ day: d, by: 'the town' });
    c.tended = d;
    log(sim, 'cemetery', 'For Memorial Day the town lays wreaths on every stone in the cemetery.', [], true);
  }
  return c;
}

export function cemAction(sim, what, id, n) {
  const c = ensureCemetery(sim), p = sim.player, d = dayOf(sim.t);
  if (p.arrested) return cemReply(false, 'Not from a cell. Wait out your sentence.');
  if (p.age < 6) return cemReply(false, 'Too young to go there alone. Come back when you are six.');
  if (what === 'tend') {
    if (!cemAt(sim)) return cemReply(false, p.in != null ? 'Go out to the cemetery. The walk button is in the City tab.' : 'Walk to the cemetery first (City tab).');
    if (c.tended === d) return cemReply(false, 'The plot is tidy today. Come back tomorrow.');
    if (p.needs.energy < CEM_TEND_ENERGY + 5) return cemReply(false, 'Too tired to clear the plot. Rest or eat first.');
    c.tended = d; p.needs.energy = clamp(p.needs.energy - CEM_TEND_ENERGY); p.mood = clamp((p.mood ?? 50) + 6); p.needs.fun = clamp(p.needs.fun + 6);
    const kin = [], seen = new Set();
    for (const g of c.graves) if (d - g.day <= 60 && g.day <= d) for (const k of cemKin(sim, g)) if (!seen.has(k.id)) { seen.add(k.id); kin.push(k); }
    for (const k of kin.slice(0, 8)) rel(k, p).aff = clamp(rel(k, p).aff + 3, -100, 100);
    log(sim, 'cemetery', `You clear the weeds from the cemetery${kin.length ? '; the family notices' : ''}.`, [], true);
    return cemReply(true, kin.length ? `An hour pulling weeds and straightening stones. ${kin.length} of the bereaved nod to you on their way past.` : 'An hour pulling weeds and straightening stones. The plot looks like someone cares.');
  }
  const g = c.byPlot[+id]; if (!g) return cemReply(false, 'There is no stone there. Pick one from the City tab.');
  if (!cemAt(sim)) return cemReply(false, p.in != null ? 'Go out to the cemetery. The walk button is in the City tab.' : 'Walk to the cemetery first (City tab).');
  const kin = cemKin(sim, g), mine = g.kin.includes(p.id), close = mine || (p.rel[g.id] && (p.rel[g.id].fam > 0 || p.rel[g.id].aff >= 40));
  const overgrown = cemWeeds(sim) > 14, regard = overgrown ? 0.5 : 1;   // an untended plot weakens what the family makes of your visit
  if (what === 'visit') {
    if (c.visitDay !== d) { c.visitDay = d; c.visitCount = 0; }
    if (c.visitCount >= CEM_VISITS_PER_DAY) return cemReply(false, `You have paid your respects at ${CEM_VISITS_PER_DAY} stones today. Come back tomorrow.`);
    if (g.lastVisit === d) return cemReply(false, 'You have stood here today. Come back tomorrow.');
    c.visitCount++; g.lastVisit = d; g.visits++; c.visits++;
    p.mood = clamp((p.mood ?? 50) + (close ? 2 : 5)); p.needs.social = clamp(p.needs.social + 8); p.needs.fun = clamp(p.needs.fun - (close ? 4 : 0));
    if (close) for (const k of kin.slice(0, 4)) { const r = rel(k, p); r.aff = clamp(r.aff + 4 * regard, -100, 100); r.trust = clamp(r.trust + 1); }
    if (close) log(sim, 'cemetery', `You visit ${g.name}'s stone.`, [], true);
    return cemReply(true, close ? `You stand at ${g.name}'s stone. "${g.epitaph}". ${first(g.name)} was ${g.age}, buried ${cemDate(g.day)}.` : `You read the stone: "${g.epitaph}". ${g.name}, ${g.age}, buried ${cemDate(g.day)}.`);
  }
  if (what === 'flowers') {
    if (g.flowers.some(f => f.day === d && f.by === 'you')) return cemReply(false, 'You have left flowers today. Come back tomorrow.');
    if (p.money < CEM_FLOWERS) return cemReply(false, `Flowers are $${CEM_FLOWERS}. You have $${Math.round(p.money)}.`);
    p.money -= CEM_FLOWERS; g.flowers.push({ day: d, by: 'you' }); c.flowers++; p.mood = clamp((p.mood ?? 50) + 3);
    for (const k of kin.slice(0, 4)) { const r = rel(k, p); r.aff = clamp(r.aff + 6 * regard, -100, 100); r.trust = clamp(r.trust + 1); }
    return cemReply(true, `You leave flowers at ${g.name}'s stone ($${CEM_FLOWERS}). They will last about ${CEM_FLOWER_DAYS} days.`);
  }
  if (what === 'stone') {
    if (!mine && !(p.rel[g.id] && p.rel[g.id].fam > 0)) return cemReply(false, 'Only the family may choose the words. Visit a relative\'s stone instead.');
    if (g.inscribed) return cemReply(false, 'The stone has its words. Nothing more to cut.');
    const phrase = CEM_EPITAPHS[+n]; if (!phrase) return cemReply(false, 'Choose the words from the list above.');
    if (p.money < CEM_STONE) return cemReply(false, `A stonemason is $${CEM_STONE}. You have $${Math.round(p.money)}.`);
    p.money -= CEM_STONE; g.epitaph = phrase; g.inscribed = true; p.mood = clamp((p.mood ?? 50) + 6);
    for (const k of kin.slice(0, 4)) rel(k, p).aff = clamp(rel(k, p).aff + 8, -100, 100);
    chron(sim, `${p.name} has "${phrase}" cut into ${g.name}'s stone.`);
    return cemReply(true, `The mason cuts "${phrase}" into ${g.name}'s stone ($${CEM_STONE}).`);
  }
  return cemReply(false, 'What? Choose Visit, Flowers, Tend or Cut the words.');
}
