import { dateOfDay, closedOnHoliday } from './calendar.js';
// Shared helpers for the simulation modules (no rendering, no DOM).
export const DAY = 1440;
export const hourOf = t => (t % DAY) / 60;
export const dayOf = t => Math.floor(t / DAY);
export const dowOf = t => dateOfDay(dayOf(t)).dow;       // day 0 is Tuesday 13 Oct 2026, as the date on screen says; 0 = Sunday
export const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
export const NEEDS = ['hunger', 'energy', 'social', 'fun', 'hygiene'];

export function rel(a, b, create = true) {
  let r = a.rel[b.id];
  if (!r && create) r = a.rel[b.id] = { aff: 0, trust: 20, attr: 0, fam: 0, state: 'none', last: -1e9 };
  return r;
}
export const bld = (sim, id) => (id == null ? null : sim.world.bldgs[id]);
export const bname = (sim, id) => { const b = bld(sim, id); return b ? (b.name || (b.kind === 'house' ? `${b.street || 'the'} house` : b.title)) : 'outside'; };
export const nm = (sim, id) => sim.byId[id]?.name || 'someone';
export const first = n => n.split(' ')[0];

export function roomOf(sim, n) {
  if (n.in == null) return null;
  const b = sim.world.bldgs[n.in];
  if (b.kind !== 'apts') return 'r';
  return n.home === b ? n.unit : 'lobby';
}
export function onShift(sim, n, t = sim.t) {
  const j = n.job; if (!j) return false;
  const b = bld(sim, j.bid), k = sim.kinds[b.kind];
  if (!k.days.includes(dowOf(t)) || closedOnHoliday(b.kind, t)) return false;
  const h = hourOf(t); return h >= j.shift[0] && h < j.shift[1];
}

export function log(sim, kind, text, ids = [], vis = false) {
  const e = { t: sim.t, kind, text, ids, seen: vis };
  sim.events.push(e); if (sim.events.length > 600) sim.events.shift();
  return e;
}
// The chronicle: one line per turning point of the town (births, deaths, weddings, moves, who took over), for the dynasty view.
export function chron(sim, text) { (sim.chronicle = sim.chronicle || []).push({ t: sim.t, text }); if (sim.chronicle.length > 400) sim.chronicle.shift(); }
export function remember(sim, n, m) {
  n.mem.push({ t: sim.t, ...m });
  if (n.mem.length > 40) { let k = 0; for (let i = 1; i < n.mem.length; i++) if (n.mem[i].sig < n.mem[k].sig) k = i; n.mem.splice(k, 1); }
}

export function factText(sim, f) {
  const s = f.subjects.map(id => nm(sim, id));
  const place = bname(sim, f.place);
  switch (f.kind) {
    case 'theft': return `${s[0]} took something from ${place} without paying`;
    case 'romance': return `${s[0]} and ${s[1]} are seeing each other`;
    case 'lostpet': return f.headline || 'A pet was lost';
    case 'birth': return `${s[1] || s[2] || 'A family'} welcomed ${s[0]}`;
    case 'death': return `${s[0]} has died`;
    case 'engaged': return `${s[0]} and ${s[1]} are engaged`;
    case 'wedding': return `${s[0]} and ${s[1]} got married at Town Hall`;
    case 'breakup': return `${s[0]} and ${s[1]} have split up${f.note ? ' (' + f.note + ')' : ''}`;
    case 'cheating': return `${s[0]} has been seeing ${s[1]} behind ${s[2]}'s back`;
    case 'stake': return `Mayor ${s[0]} holds a stake in Mill Works while voting on its permit`;
    case 'debt': return `${s[0]} owes a lot of money to a gambling ring`;
    case 'argument': return `${s[0]} and ${s[1]} had a shouting match at ${place}`;
    case 'fire': return f.headline || `A fire broke out at ${place}`;
    case 'murder': return `${s[0]} was found dead; the police are asking questions`;
    case 'seizure': return f.headline || 'Customs made a seizure';
    case 'assault': return `${s[0]} beat up ${s[1]}`;
    case 'ties': return `${s[0]}'s crew takes its orders from ${s[1]}`;
    case 'mob': return `${s[0]} is said to run something crooked on the side`;
    case 'verdict': return f.headline || `${s[0]} was before the court`;
    case 'arrest': return `${s[0]} was taken in over the ${place} theft`;
    case 'story': return f.headline || `Ledger story about ${s[0]}`;
    case 'cleared': return `${s[0]} was released with no charge`;
    default: return f.kind;
  }
}
export const factTitle = (sim, f) => (f.distorted ? '(as it is being told) ' : '') + factText(sim, f);
