// The road: what happens between towns, and the country crime that needs one. Journeys can break down, pick up a kind or a
// dangerous driver, find a roadside stand, or run into a sheriff's checkpoint that really searches what you carry (see inventory.js).
// Rustling: take calves from a farm at night, carry them in the trunk, and sell them in another town of the county. A calf cannot be
// hidden: a checkpoint, or an auctioneer who knows the brand, ends it. Nothing here runs outside a county.
import { DAY, hourOf, clamp, log, bld } from './state.js';
import { ITEMS, ensureInv, contOf, roomIn, searchMisses, searchTools, placeItem, hasItem } from './inventory.js';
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
  // the county line: a long haul crosses an inspection that looks harder and charges a small duty
  const line = trip && trip.km >= 45 && rng.chance(0.35);
  // a checkpoint: more likely if the sheriff has reason to look, and it searches what is on you
  if (line || rng.chance(cow ? 0.4 : 0.1)) {
    if (cow) { takeCalves(p); lockUp(sim, p, `State v. ${roadName(p)} (livestock theft)`, 'theft'); if (C) C.heat = clamp(C.heat + 20, 0, 100); return { stop: true, text: `A ${cw} at a checkpoint looks in your trunk and calls the brand inspector. The calves are not yours. You are held.` }; }
    if (C && C.stock > 0) { if (searchMisses(sim)) return { minutes: 8, text: `A ${cw} checkpoint waves you through after a look at your things.` }; startChase(sim, 'stop'); return { stop: true, text: `A ${cw} at a checkpoint finds what you are carrying.` }; }
    const t = searchTools(sim) || (line ? searchTools(sim) : null), duty = line ? Math.min(p.money, 12) : 0; return { minutes: line ? 25 : 12, cost: duty, text: line ? `At the county line a ${cw} inspects your things${duty ? ` and charges $${duty} duty` : ''}. ${t || 'Nothing found.'}` : t ? `A ${cw} checkpoint searches you. ${t}` : `A ${cw} checkpoint checks your papers and waves you on.` };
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
  if (what === 'still' || what === 'brew' || what === 'bottle' || what === 'drink' || what === 'sellshine') return moonshine(sim, p, what, here, rng);
  if (what === 'sell') {
    const n = calves(p); if (!n) return rReply(false, 'You have no calves.'); if (!here || !['mill', 'hardware', 'market'].includes(here.kind)) return rReply(false, 'Sell them at the grain elevator or the feed store.');
    if ((sim.townId || sim.seed) === p.rustleTown) { takeCalves(p); lockUp(sim, p, `State v. ${roadName(p)} (livestock theft)`, 'theft'); return rReply(false, 'The auctioneer knows these brands. He calls the sheriff.', { arrested: true }); }
    takeCalves(p); const pay = n * CALF_PRICE; p.money += pay; p.rustleTown = null; log(sim, 'crime', `${p.name} sells ${n} calf${n > 1 ? 'ves' : ''} at the auction.`, [p.id], false); return rReply(true, `The buyer asks no questions. ${n} calf${n > 1 ? 'ves' : ''} for $${pay}.`);
  }
  return rReply(false, 'What?');
}

// ---- moonshine: a still at home, a batch of mash, jars to carry and sell ----
export const STILL_COST = 120, MASH_COST = 30, BREW_DAYS = 3, JAR_PRICE = 28;
function moonshine(sim, p, what, here, rng) {
  const home = p.home && p.in === p.home.id, S = p.still;
  if (what === 'still') { if (S) return rReply(false, 'You already have a still.'); if (!home) return rReply(false, 'Set it up at home, out of sight.'); if (p.money < STILL_COST) return rReply(false, `A copper still costs $${STILL_COST}.`); p.money -= STILL_COST; p.still = { ready: 0, batch: 0, jars: 0 }; return rReply(true, 'A copper still in the back room. Keep it quiet.'); }
  if (what === 'brew') { if (!S) return rReply(false, 'You have no still.'); if (!home) return rReply(false, 'Brew at home.'); if (S.batch) return rReply(false, 'A batch is already running.'); if (p.money < MASH_COST) return rReply(false, `The mash costs $${MASH_COST}.`); p.money -= MASH_COST; const q = clamp(0.4 + (p.skills.trades || 0) / 150 + rng.next() * 0.2, 0.3, 1); S.batch = 1; S.ready = sim.t + BREW_DAYS * DAY; S.jars = 4 + Math.round(q * 4); S.q = Math.round(q * 100) / 100; return rReply(true, `A batch is on. Ready in ${BREW_DAYS} days (about ${S.jars} jars).`); }
  if (what === 'bottle') { if (!S || !S.batch) return rReply(false, 'Nothing is brewing.'); if (sim.t < S.ready) return rReply(false, 'It is not ready.'); if (!home) return rReply(false, 'Collect it at home.'); ensureInv(p); let n = 0; while (S.jars > 0 && placeItem(p, 'moonshine')) { S.jars--; n++; } if (!S.jars) S.batch = 0; return rReply(n > 0, n ? `You bottle ${n} jar${n > 1 ? 's' : ''}${S.jars ? `; ${S.jars} more wait for room` : ''}.` : 'You have nowhere to put the jars.'); }
  if (what === 'sellshine') {
    const jars = p.inv ? p.inv.c.reduce((a, c) => a + (c.items.moonshine || 0), 0) : 0; if (!jars) return rReply(false, 'You have no jars.'); if (!here || !['bar', 'diner', 'hotel'].includes(here.kind)) return rReply(false, 'Sell it at the roadhouse or the diner, quietly.');
    const q = (S && S.q) || 0.6, pay = Math.round(jars * JAR_PRICE * (0.7 + q * 0.6)); for (const c of p.inv.c) c.items.moonshine = 0; for (const c of p.inv.c) if (!c.items.moonshine) Reflect.deleteProperty(c.items, 'moonshine');
    p.money += pay; if (p.crime) p.crime.heat += 2; if (rng.chance(0.08)) { sim.under && (sim.under.tip = (sim.under.tip || 0) + 1); log(sim, 'crime', 'Word gets round about someone selling shine.', [p.id], false); } return rReply(true, `${jars} jar${jars > 1 ? 's' : ''} for $${pay}. No questions.`);
  }
  if (what === 'drink') return rReply(false, 'Not on duty.');
  return rReply(false, 'What?');
}
// each morning: a still can be reported or can blow up
export function roadDaily(sim) {
  thiefDaily(sim);
  const p = sim.player, S = p.still; if (!S || !S.batch || p.arrested || !isRural(sim)) return;
  const rng = sim.rng; if (rng.chance(0.015)) { p.hurt = Math.max(p.hurt || 0, sim.t + 4 * DAY); p.still = null; sim.alerts.push({ kind: 'still', title: 'Boom', text: 'The still blows. You are hurt and the back room is a mess.' }); return; }
  if (rng.chance(0.03 + (copsOf(sim).length ? 0 : -0.03))) { const fine = Math.min(p.money, 250); p.money -= fine; p.still = null; sim.stats.arrests++; sim.alerts.push({ kind: 'still', title: 'Raided', text: `A deputy follows his nose to your back room. The still is smashed and the fine is $${fine}.` }); }
}

// a pickpocket in the crowd: it can happen to you too. A money belt makes it rarer, and a thin purse is not worth the risk.
export const THIEF_CHANCE = { hamlet: 0.01, small: 0.025, large: 0.045, city: 0.07, metropolis: 0.09 };
export function thiefDaily(sim) {
  const p = sim.player; if (!p || p.dummy || p.arrested || p.age < 12 || p.money < 60) return;
  const base = THIEF_CHANCE[sim.size] || 0.03, odds = base * (hasItem(p, 'moneybelt') ? 0.25 : 1);
  if (!sim.rng.chance(odds)) return;
  const lost = Math.min(Math.round(p.money * 0.2), 120); p.money -= lost; sim.alerts.push({ kind: 'thief', title: 'Pickpocketed', text: `In the crowd someone bumps you. Later you find $${lost} gone.` });
}
