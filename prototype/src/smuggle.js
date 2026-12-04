// Smuggling. The product comes in by boat, truck or courier; customs looks for it, rivals hijack it, and the price in town
// follows what gets through. The Family and the rival mob bring their own in, the player can bring in more, with an escort.
import { DAY, dayOf, clamp, log, chron, first } from './state.js';
import { newFact } from './social.js';
import { startEncounter } from './guns.js';
import { sideMembers } from './guns.js';
import { zonesOf } from './network.js';

export const ROUTES = {
  boat:    { name: 'By boat', cost: 600, units: [60, 100], days: [3, 5], customs: 0.2, hijack: 0.16, rank: 3 },
  truck:   { name: 'By truck', cost: 350, units: [30, 50], days: [2, 3], customs: 0.14, hijack: 0.12, rank: 2 },
  courier: { name: 'By courier', cost: 150, units: [8, 14], days: [1, 2], customs: 0.06, hijack: 0.04, rank: 2 },
};
export const ESCORT_FEE = 120;
const reply = (ok, text) => ({ ok, text });
const BASE = 40;

export function shipAction(sim, route, escort) {
  const p = sim.player, C = p.crime, R = ROUTES[route], rng = sim.rng; if (!C) return reply(false, 'You are not in the trade.'); if (!R) return reply(false, 'No such route.');
  if (p.arrested) return reply(false, 'Not from a cell.'); if (C.rank < R.rank) return reply(false, `Needs rank ${R.rank}.`);
  C.ships = C.ships || []; if (C.ships.length >= 2) return reply(false, 'Two shipments are already out.');
  const esc = escort ? Math.min(2, sideMembers(sim, 'player').length) : 0; if (escort && !esc) return reply(false, 'You have nobody to send with it.');
  const fee = R.cost + esc * ESCORT_FEE; if (p.money < fee) return reply(false, `That costs $${fee}.`);
  p.money -= fee; const units = rng.int(R.units[0], R.units[1]) + Math.round(C.sup.smuggler / 10), days = rng.int(R.days[0], R.days[1]);
  C.ships.push({ route, units, eta: sim.t + days * DAY, esc, cost: fee }); C.heat += 4;
  return reply(true, `${R.name}: ${units} units due in about ${days} days${esc ? ', with ' + esc + ' armed escort' : ''}.`);
}

// the chance a given shipment is stopped by customs, and by a rival crew
export const customsOdds = (sim, C, R) => clamp(R.customs * (1 - C.sup.smuggler / 200) * (1 + C.heat / 200) * (1 - (sim.under.police.corrupt || 0) / 300), 0.02, 0.6);
export const hijackOdds = (sim, C, R, esc) => clamp(R.hijack * (1 + (C.hostile ? 0.6 : 0)) * (esc ? 0.7 : 1), 0.02, 0.5);

export function smuggleDaily(sim) {
  const U = sim.under, p = sim.player, C = p.crime, rng = sim.rng; if (!U) return;
  // the price in town follows what gets through
  U.scarcity = clamp((U.scarcity || 0) * 0.97, -0.3, 0.8); U.price = Math.round(BASE * (1 + U.scarcity));
  // the Family and the rival mob bring their own in; customs and the rival get some of it
  for (const key of ['fam', 'rival']) if (rng.chance(0.045)) {
    const R = ROUTES[rng.pick(['boat', 'truck', 'courier'])], units = rng.int(R.units[0], R.units[1]);
    if (rng.chance(R.customs * (key === 'fam' ? 1 - (U.police.corrupt || 0) / 200 : 1))) { U.scarcity += units / 250; const f = newFact(sim, { kind: 'seizure', subjects: [], place: null, sev: 2, public: true, headline: `Customs seize ${units} units on the ${R.name.replace('By ', '')} road` }); log(sim, 'news', `Customs seized a shipment (${units} units).`, [], true); }
    else if (key === 'fam' && rng.chance(R.hijack * 1.4) && sideMembers(sim, 'rival').length) { U.war += 0.8; log(sim, 'crime', 'A Family shipment was hijacked on the road.', [], false); }
    else U.scarcity -= units / 500;
  }
  if (!C || !C.ships || !C.ships.length) return;
  for (const s of C.ships.slice()) {
    if (sim.t < s.eta) continue; C.ships.splice(C.ships.indexOf(s), 1); const R = ROUTES[s.route];
    if (rng.chance(customsOdds(sim, C, R))) { U.scarcity += s.units / 250; C.heat += 20; sim.alerts.push({ kind: 'crime', title: 'Seized', text: `Customs got the ${R.name.toLowerCase().replace('by ', '')} shipment: ${s.units} units, and the $${s.cost} it cost you. Someone may have talked.` }); newFact(sim, { kind: 'seizure', subjects: [], place: null, sev: 2, public: true, headline: `Customs seize ${s.units} units` }); continue; }
    if (rng.chance(hijackOdds(sim, C, R, s.esc))) {
      const foes = sideMembers(sim, C.hostile ? 'fam' : 'rival').filter(n => !n.arrested).slice(0, 3);
      if (foes.length) { startEncounter(sim, { kind: 'hijack', title: 'The shipment is hit', text: `Armed men stop your ${R.name.toLowerCase().replace('by ', '')} shipment on the road.`, enemyIds: foes.map(n => n.id), allyIds: sideMembers(sim, 'player').slice(0, s.esc).map(n => n.id), cargo: s.units, zone: zonesOf(sim)[0], civilians: 0, noCops: true }); continue; }
    }
    C.stock += s.units; U.scarcity -= s.units / 600; sim.alerts.push({ kind: 'crime', title: 'It came in', text: `${s.units} units arrived (${R.name.toLowerCase()}).` });
  }
}
