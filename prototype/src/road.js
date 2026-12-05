// The road: what happens between towns, and the country crime that needs one. Journeys can break down, pick up a kind or a
// dangerous driver, find a roadside stand, or run into a sheriff's checkpoint that really searches what you carry (see inventory.js).
// Rustling: take calves from a farm at night, carry them in the trunk, and sell them in another town of the county. A calf cannot be
// hidden: a checkpoint, or an auctioneer who knows the brand, ends it. Nothing here runs outside a county.
import { DAY, hourOf, clamp, log, bld } from './state.js';
import { ITEMS, ensureInv, contOf, roomIn, searchMisses, searchTools } from './inventory.js';
import { fileCase } from './court.js';
import { startChase } from './crime.js';
import { copWord, isRural } from './flavor.js';

export const CALF_PRICE = 380;
const rReply = (ok, text, extra) => ({ ok, text, ...extra });
const copsOf = sim => sim.npcs.filter(o => o.job && sim.world.bldgs[o.job.bid].kind === 'police' && !o.arrested);
export const calves = p => (p.inv ? p.inv.c.reduce((a, c) => a + (c.items.cattle || 0), 0) : 0);
const takeCalves = p => { for (const c of p.inv.c) c.items.cattle = 0; for (const c of p.inv.c) if (!c.items.cattle) Reflect.deleteProperty(c.items, 'cattle'); };
const roadName = p => p.name.split(' ').slice(1).join(' ') || p.name;

// held in the county jail: the same path every arrest in a town takes
function lockUp(sim, p, title, charge) {
  const pd = sim.world.bldgs.find(b => b.kind === 'police'); if (!pd) return;
  p.arrested = sim.t + 2 * DAY; p.in = pd.id; p.path = []; p.st = 'doing'; p.act = 'held'; p.plan = []; p.until = p.arrested; p.driving = false; sim.stats.arrests++;
  fileCase(sim, { kind: 'criminal', title, charge, def: p.id, ev: 0.95, truth: true, place: pd.id });
}

// What the road does on a journey. Returns extra minutes, a cost and a line for the arrival note, or a stop that ends the trip.
export function roadEvent(sim, mode, trip) {
  const p = sim.player, rng = sim.rng, C = p.crime, cow = calves(p) > 0, cw = copWord(sim).toLowerCase(); ensureInv(p);
  // a checkpoint: more likely if the sheriff has reason to look, and it searches what is on you
  if (rng.chance(cow ? 0.4 : 0.1)) {
    if (cow) { takeCalves(p); lockUp(sim, p, `State v. ${roadName(p)} (livestock theft)`, 'theft'); if (C) C.heat = clamp(C.heat + 20, 0, 100); return { stop: true, text: `A ${cw} at a checkpoint looks in your trunk and calls the brand inspector. The calves are not yours. You are held.` }; }
    if (C && C.stock > 0) { if (searchMisses(sim)) return { minutes: 8, text: `A ${cw} checkpoint waves you through after a look at your things.` }; startChase(sim, 'stop'); return { stop: true, text: `A ${cw} at a checkpoint finds what you are carrying.` }; }
    const t = searchTools(sim); return { minutes: 12, text: t ? `A ${cw} checkpoint searches you. ${t}` : `A ${cw} checkpoint checks your papers and waves you on.` };
  }
  if (mode === 'car' && rng.chance(0.09)) { const cost = Math.min(p.money, 45); return { minutes: 110, cost, text: `The car breaks down on the county road. A farmer tows you for $${cost}.` }; }
  if (mode === 'hitch') {
    if (rng.chance(0.12)) { const lose = Math.min(p.money, 50); if (lose > 0 && !(p.gun && p.gun.ammo > 0)) return { cost: lose, text: `The driver pulls over and takes $${lose} off you before you get out.` }; }
    if (rng.chance(0.15)) { p.needs.hunger = clamp(p.needs.hunger + 25); return { minutes: -15, text: 'A woman in a pickup shares her lunch and drives you most of the way.' }; }
  }
  if (rng.chance(0.1) && p.money >= 4) { for (const k of ['pockets', 'waistband', 'bag', 'suitcase', 'trunk']) { const c = contOf(p, k); if (c && roomIn(p, k) >= ITEMS.sandwich.bulk) { c.items.sandwich = (c.items.sandwich || 0) + 1; return { cost: 4, text: 'You stop at a roadside stand and buy a sandwich for $4.' }; } } }
  return null;
}

export function roadAction(sim, what) {
  const p = sim.player; if (p.age < 16) return rReply(false, 'You are too young.'); if (p.arrested) return rReply(false, 'Not from a cell.');
  if (!isRural(sim)) return rReply(false, 'That is country work.');
  ensureInv(p); const here = bld(sim, p.in), rng = sim.rng;
  if (what === 'rustle') {
    if (here) return rReply(false, 'Be out on the farms, not in a building.'); if (!p.car) return rReply(false, 'You need a truck or car to haul them.'); const tr = contOf(p, 'trunk'); if (!tr || roomIn(p, 'trunk') < ITEMS.cattle.bulk) return rReply(false, 'There is no room in the trunk.');
    if (p.needs.energy < 25) return rReply(false, 'Too tired.'); p.needs.energy = clamp(p.needs.energy - 15);
    const h = hourOf(sim.t), night = h >= 22 || h < 5, odds = clamp(0.4 + (p.skills.trades || 0) / 250 + (night ? 0.25 : -0.1), 0.15, 0.85);
    if (!rng.chance(odds)) {
      if (rng.chance(0.4)) { p.hurt = Math.max(p.hurt || 0, sim.t + 2 * DAY); return rReply(false, `A farmer with a shotgun finds you at the fence (${Math.round(odds * 100)}% chance). You get away hurt.`); }
      if (copsOf(sim).length && rng.chance(0.4)) startChase(sim, 'stop');
      return rReply(false, `The dogs start up and you leave empty-handed (${Math.round(odds * 100)}% chance).`);
    }
    tr.items.cattle = (tr.items.cattle || 0) + 1; p.rustleTown = sim.townId || sim.seed; return rReply(true, `You load a calf into the trunk (${Math.round(odds * 100)}% chance). Get it out of this county before the sheriff hears.`);
  }
  if (what === 'sell') {
    const n = calves(p); if (!n) return rReply(false, 'You have no calves.'); if (!here || !['mill', 'hardware', 'market'].includes(here.kind)) return rReply(false, 'Sell them at the grain elevator or the feed store.');
    if ((sim.townId || sim.seed) === p.rustleTown) { takeCalves(p); lockUp(sim, p, `State v. ${roadName(p)} (livestock theft)`, 'theft'); return rReply(false, 'The auctioneer knows these brands. He calls the sheriff.', { arrested: true }); }
    takeCalves(p); const pay = n * CALF_PRICE; p.money += pay; p.rustleTown = null; log(sim, 'crime', `${p.name} sells ${n} calf${n > 1 ? 'ves' : ''} at the auction.`, [p.id], false); return rReply(true, `The buyer asks no questions. ${n} calf${n > 1 ? 'ves' : ''} for $${pay}.`);
  }
  return rReply(false, 'What?');
}
