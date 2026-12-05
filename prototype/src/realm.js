// The connected world: a county of towns you can travel between. Each town is its own simulation, built the first time you arrive
// (from a seed derived from the county's SHADW genome) and frozen while you are away; when you come back it catches up, so the
// town you left has lived on. You are one person: your money, skills, car, gun and looks travel with you, while the people,
// the crew, the job and the stash stay in the town they belong to and are waiting if you return.
import { County, COUNTY_KEYS } from './county.js';
import { createSim, tick } from './sim.js';
import { skipTime } from './dynasty.js';
import { makeNpc, resetIds, getNextId, setNextId } from './people.js';
import { RNG } from './rng.js';
import { DAY, dayOf, clamp, log, chron } from './state.js';
import { startChase } from './crime.js';
import { fileCase } from './court.js';
import { engineStop } from './sound.js';
import { flavorOf } from './flavor.js';
import { packInv, homeInv, ensureInv } from './inventory.js';
import { roadEvent } from './road.js';
import { skyOf } from './weather.js';

const HERO_KEYS = ['name', 'sex', 'age', 'stage', 'look', 'tr', 'skills', 'level', 'cred', 'xp', 'subs', 'dispatch', 'money', 'fit', 'needs', 'mood', 'ill', 'hurt', 'gun', 'car', 'licence', 'record', 'born', 'bday', 'rustleTown'];
const clone = v => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
export const MODES = { walk: 'On foot', hitch: 'Hitch a ride', bus: 'The county bus', car: 'Drive your car', coach: 'Long-distance coach' };

export function packHero(p) {
  const h = {}; for (const k of HERO_KEYS) if (p[k] !== undefined) h[k] = clone(p[k]);
  h.inv = packInv(p); const C = p.crime; h.crime = C ? { rank: C.rank, rev: C.rev, stock: C.stock, heat: Math.round(C.heat * 0.5), q: C.q, hostile: false } : null;
  return h;
}
const freshCrime = c => ({ rank: c.rank, stock: c.stock, rev: c.rev, heat: c.heat, crew: [], dealers: {}, stand: { fam: 0, rival: 0, police: 0, town: 0 }, sup: { fixer: 0, smuggler: 0, chemist: 0 }, ships: [], stash: {}, loans: [], den: false, bribe: 0, sting: null, job: null, lab: 0, q: c.q || 1, hostile: false });

export class Realm {
  constructor(countyKey, o = {}) {
    this.startKey = countyKey; this.counties = new Map(); this.getCounty(countyKey); this.towns = new Map(); this.current = null; this.hero = null; this.visited = new Set(); this.manualFights = !!o.manualFights; this.opts = o; this.trips = 0;
  }
  get sim() { return this.current ? this.towns.get(this.current).sim : null; }
  getCounty(k) { if (!this.counties.has(k)) this.counties.set(k, new County(k)); return this.counties.get(k); }
  get county() { return this.getCounty(this.current ? this.current.split('/')[0] : this.startKey); }
  // a town by id, in any county; a bare id (an older save) means a town of the county you are in
  townById(id) { if (id == null) return null; if (!String(id).includes('/')) id = this.county.key + '/' + id; const k = id.split('/')[0]; return COUNTY_KEYS.includes(k) ? this.getCounty(k).town(id) : null; }
  get town() { return this.townById(this.current); }
  // the first town: the default person there is you
  open(townId) {
    const t = this.county.town(townId || this.county.startTown().id); const sim = this.build(t); this.towns.set(t.id, { sim }); this.current = t.id; this.visited.add(t.id); setNextId(sim.nextNpcId); sim.body = sim.player; return sim;
  }
  build(t) {
    resetIds(); const sim = createSim(t.seed, { size: t.size, theme: t.theme, edits: [], mods: this.opts.mods, setting: t.setting }); sim.manualFights = this.manualFights; sim.townId = t.id; sim.townName = t.name; sim.nextNpcId = getNextId(); sim.realmKey = t.id.split('/')[0]; return sim;
  }
  // the person leaves a town: the body stays behind as nobody (out of the list), a harmless stand-in keeps the old code happy
  park(sim) {
    const body = sim.player; if (body.away) return; body.saved = { crime: body.crime || null, gang: body.gang || 0, mob: body.mob || 0, resp: body.resp || 0, job: body.job || null, inmate: body.inmate || null, sentence: body.sentence || null, homeC: homeInv(body) };
    body.away = true; body.isPlayer = false; body.driving = false; engineStop(); sim.npcs.splice(sim.npcs.indexOf(body), 1); sim.chase = null; sim.encounter = null;
    const d = makeNpc(sim, { name: 'Nobody', sex: 'f', age: 28, player: true }); d.home = body.home; d.unit = body.unit; d.hh = [d]; d.in = body.home.id; d.dummy = true; d.job = null; d.money = 0; d.skills = {}; d.apps = []; d.alive = true; d.role = 'Away'; d.parents = []; d.children = [];
    sim.player = d; sim.body = body; sim.nextNpcId = getNextId();
  }
  bring(sim, hero) {
    const body = sim.body; if (!body) return; const d = sim.player; if (d && d.dummy) { delete sim.byId[d.id]; }
    body.away = false; body.isPlayer = true; for (const k of Object.keys(hero)) if (k !== 'crime' && k !== 'inv') body[k] = clone(hero[k]);
    body.inv = hero.inv ? clone(hero.inv) : null; if (body.inv || (body.saved && body.saved.homeC.length)) { if (!body.inv) body.inv = { c: [{ k: 'pockets', at: 'body', items: {} }, { k: 'waistband', at: 'body', items: {} }], hide: null, gunAt: null }; const have = new Set(body.inv.c.map(c => c.k)); for (const c of (body.saved ? body.saved.homeC : [])) if (!have.has(c.k)) body.inv.c.push(c); ensureInv(body); } body.apps = []; body.pending = null; body.path = []; body.plan = []; body.pi = 0; body.st = 'idle'; body.act = 'idle'; body.until = 0; body.arrested = 0;
    const s = body.saved; if (s) { body.gang = s.gang; body.mob = s.mob; body.resp = s.resp; body.job = s.job; body.inmate = s.inmate; body.sentence = null; }
    if (hero.crime) { const fresh = freshCrime(hero.crime); const old = s && s.crime; if (old) { fresh.crew = old.crew; fresh.dealers = old.dealers; fresh.stand = old.stand; fresh.sup = old.sup; fresh.ships = old.ships; fresh.stash = old.stash; fresh.loans = old.loans; fresh.den = old.den; fresh.lab = old.lab; } body.crime = fresh; } else body.crime = null;
    if (!sim.npcs.includes(body)) sim.npcs.push(body); sim.byId[body.id] = body; sim.player = body; body.in = null; const f = body.home.front; body.x = body.px = f.x + 0.5; body.y = body.py = f.y + 0.5; body.nextDecide = sim.t; delete sim.body;
  }
  // what a journey would cost and take today, weather included (no side effects)
  quote(toId, mode) { const sim = this.sim, t = this.townById(toId); if (!t || t.id === this.current) return null; const other = t.county !== this.county.key; if (other !== (mode === 'coach')) return null; const sky = skyOf(sim), tr = other ? { minutes: 330, cost: 70, km: 220 } : this.county.trip(this.current, toId, mode, null); if (!tr) return null; return { ...tr, minutes: Math.round(tr.minutes * sky.road), sky: sky.kind }; }
  // can you go, and how: the checks that do not move you
  plan(toId, mode) {
    if (toId != null && !String(toId).includes('/')) toId = this.county.key + '/' + toId;
    const sim = this.sim, p = sim.player, t = this.townById(toId); if (!t) return { ok: false, text: 'No such town.' }; if (toId === this.current) return { ok: false, text: 'You are already here.' };
    if (!MODES[mode]) return { ok: false, text: 'How?' }; if (p.arrested) return { ok: false, text: 'Not from a cell.' }; if (sim.encounter) return { ok: false, text: 'Not now.' };
    if (mode === 'car' && !p.car) return { ok: false, text: 'You have no car.' }; if (p.age < 16 && mode === 'car') return { ok: false, text: 'You are too young to drive.' };
    const rng = new RNG(sim.seed ^ (this.trips * 2654435761 >>> 0)), other = t.county !== this.county.key, sky = skyOf(sim);
    if (other && mode !== 'coach') return { ok: false, text: 'Only the long-distance coach crosses the county line.' }; if (!other && mode === 'coach') return { ok: false, text: 'The coach only runs between counties.' };
    const trip = other ? { minutes: 300 + rng.int(0, 60), cost: 70, km: 220 } : this.county.trip(this.current, toId, mode, rng); if (trip) { trip.minutes = Math.round(trip.minutes * sky.road); trip.sky = sky.kind; }
    if (!trip) return { ok: false, text: 'There is no way through.' }; if (p.money < trip.cost) return { ok: false, text: `That costs $${trip.cost}.` };
    return { ok: true, trip, town: t };
  }
  travel(toId, mode) {
    const pl = this.plan(toId, mode); if (!pl.ok) return pl; const from = this.sim, p = from.player, C = p.crime, rng = from.rng, { trip, town } = pl, T = from.t + trip.minutes; this.trips++;
    p.money -= trip.cost;
    // the road: a stolen car or something in the boot can get you stopped before you get anywhere
    if (p.car && p.driving !== false && mode === 'car' && p.car.stolen && p.car.hot > from.t && rng.chance(0.3)) {
      if (C) startChase(from, 'stop'); else { p.arrested = from.t + 180; p.in = from.world.bldgs.find(b => b.kind === 'police').id; p.path = []; p.st = 'doing'; p.act = 'held'; p.plan = []; p.until = p.arrested; p.car = null; from.stats.arrests++; fileCase(from, { kind: 'criminal', title: `State v. ${p.name.split(' ').slice(1).join(' ') || p.name} (auto theft)`, charge: 'theft', def: p.id, ev: 0.9, truth: true, place: p.in }); }
      return { ok: false, text: `A ${flavorOf(from).cop.toLowerCase()} pulls you over on the county road. The car was hot.`, stopped: true };
    }
    if (C && C.stock > 0 && mode !== 'walk' && rng.chance(0.08 + C.heat / 500)) { startChase(from, 'stop'); return { ok: false, text: `A ${flavorOf(from).cop.toLowerCase()} flags you down at a checkpoint on the way to ${town.name}.`, stopped: true }; }
    const ev = roadEvent(from, mode, trip); if (ev && ev.stop) return { ok: false, text: ev.text, stopped: true };
    const T2 = T + ((ev && ev.minutes) || 0); if (ev && ev.cost) p.money = Math.max(0, p.money - ev.cost);
    const fromName = this.townById(from.townId).name;
    const hero = packHero(p); hero.needs.energy = clamp(hero.needs.energy - Math.min(40, trip.minutes / 14)); hero.needs.hunger = clamp(hero.needs.hunger - Math.min(40, trip.minutes / 12)); hero.money = p.money;
    this.park(from); from.leftAt = from.t;
    let rec = this.towns.get(town.id), isNew = false; if (!rec) { const sim = this.build(town); rec = { sim }; this.towns.set(town.id, rec); isNew = true; sim.body = sim.player; this.park(sim); }
    const dest = rec.sim; setNextId(dest.nextNpcId);
    const days = Math.floor((T2 - dest.t) / DAY); if (days >= 1) { skipTime(dest, days); }
    if (dest.t < T2) dest.t = T2; dest.nextNpcId = getNextId();
    this.bring(dest, hero); setNextId(dest.nextNpcId);
    this.current = town.id; this.visited.add(town.id); dest.nextNpcId = getNextId();
    const home = dest.player.home;
    dest.alerts.push({ kind: 'arrive', title: 'Arrived', text: `${town.name}, ${Math.round(trip.km)} km and ${trip.minutes < 90 ? trip.minutes + ' minutes' : (trip.minutes / 60).toFixed(1) + ' hours'} from ${fromName}. You are put up at ${home.name || home.title || 'a room'}.${ev && ev.text ? ' On the road: ' + ev.text : ''}` });
    chron(dest, `${dest.player.name} arrives from ${fromName}.`);
    return { ok: true, road: ev && ev.text, text: `${ev && ev.text ? ev.text + ' ' : ''}You arrive in ${town.name}${isNew ? ' (your first time here)' : ''}${days >= 1 ? `; ${days} day${days > 1 ? 's' : ''} have passed there` : ''}.`, trip, days, isNew, from: from.townId, to: town.id };
  }
}
