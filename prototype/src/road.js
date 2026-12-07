// The road: what happens between towns, and the country crime that needs one. Journeys can break down, pick up a kind or a
// dangerous driver, find a roadside stand, or run into a sheriff's checkpoint that really searches what you carry (see inventory.js).
// Rustling: take calves from a farm at night, carry them in the trunk, and sell them in another town of the county. A calf cannot be
// hidden: a checkpoint, or an auctioneer who knows the brand, ends it. Nothing here runs outside a county.
import { DAY, hourOf, clamp, log, bld } from './state.js';
import { RNG, fnv } from './rng.js';
import { ITEMS, ensureInv, contOf, roomIn, searchMisses, searchTools, placeItem, hasItem } from './inventory.js';
import { fileCase } from './court.js';
import { startChase } from './crime.js';
import { copWord, isRural } from './flavor.js';
import { skyOf, fairOf, SKIES } from './weather.js';
import { monthOf } from './draw_weather.js';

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
  if (line || rng.chance(cow ? 0.4 + ringHeat(sim) / 200 : 0.1)) {
    if (cow) { takeCalves(p); lockUp(sim, p, `State v. ${roadName(p)} (livestock theft)`, 'theft'); if (C) C.heat = clamp(C.heat + 20, 0, 100); return { stop: true, text: `A ${cw} at a checkpoint looks in your trunk and calls the brand inspector. The calves are not yours. You are held.` }; }
    if (C && C.stock > 0) { if (searchMisses(sim)) return { minutes: 8, text: `A ${cw} checkpoint waves you through after a look at your things.` }; startChase(sim, 'stop'); return { stop: true, text: `A ${cw} at a checkpoint finds what you are carrying.` }; }
    const t = searchTools(sim) || (line ? searchTools(sim) : null), duty = line ? Math.min(p.money, 12) : 0; return { minutes: line ? 25 : 12, cost: duty, text: line ? `At the county line a ${cw} inspects your things${duty ? ` and charges $${duty} duty` : ''}. ${t || 'Nothing found.'}` : t ? `A ${cw} checkpoint searches you. ${t}` : `A ${cw} checkpoint checks your papers and waves you on.` };
  }
  const sky = skyOf(sim);
  if (sky.kind === 'storm' && rng.chance(0.2)) return { minutes: 120, text: 'A ford is flooded and you wait two hours for the water to drop.' };
  if (mode === 'car' && rng.chance(0.09 * sky.risk)) { const cost = Math.min(p.money, 45); return { minutes: 110, cost, text: `The car breaks down on the county road. A farmer tows you for $${cost}.` }; }
  if (mode === 'hitch') {
    if (rng.chance(0.12 * (sky.kind === 'fog' ? 1.3 : 1))) { const lose = Math.min(p.money, 50); if (lose > 0 && !(p.gun && p.gun.ammo > 0)) return { cost: lose, text: `The driver pulls over and takes $${lose} off you before you get out.` }; }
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
    const H = herdOf(sim); if (H.n <= 0) return rReply(false, 'The pastures nearby are bare. Give the farmers time to restock.');
    const h = hourOf(sim.t), night = h >= 22 || h < 5, odds = clamp(0.4 + (p.skills.trades || 0) / 250 + (night ? 0.25 : -0.1) + skyOf(sim).rustle - ringHeat(sim) / 400, 0.12, 0.88);
    if (!rng.chance(odds)) {
      if (rng.chance(0.4)) { p.hurt = Math.max(p.hurt || 0, sim.t + 2 * DAY); return rReply(false, `A farmer with a shotgun finds you at the fence (${Math.round(odds * 100)}% chance). You get away hurt.`); }
      if (copsOf(sim).length && rng.chance(0.4)) startChase(sim, 'stop');
      return rReply(false, `The dogs start up and you leave empty-handed (${Math.round(odds * 100)}% chance).`);
    }
    H.n--; ringBump(sim, 3); tr.items.cattle = (tr.items.cattle || 0) + 1; p.rustleTown = sim.townId || sim.seed; return rReply(true, `You load a calf into the trunk (${Math.round(odds * 100)}% chance). Get it out of this county before the sheriff hears.`);
  }
  if (what === 'still' || what === 'brew' || what === 'bottle' || what === 'drink' || what === 'sellshine') return moonshine(sim, p, what, here, rng);
  if (['fairgame', 'fairfood', 'rjoin'].includes(what)) return countyFun(sim, p, what, here, rng);
  if (['farmwork', 'abuy', 'asell', 'atend', 'showcalf'].includes(what)) return farmLife(sim, p, what, here, rng);
  if (FIELD_ACTIONS.includes(what)) return fieldLife(sim, p, what, here, rng);
  if (['barn', 'bstill', 'bbrew', 'bbottle'].includes(what)) return barnShine(sim, p, what, here, rng);
  if (['rscout', 'rtruce', 'rsabotage', 'rtip'].includes(what)) return rivalAction(sim, p, what, here, rng);
  if (what === 'sell') {
    const n = calves(p); if (!n) return rReply(false, 'You have no calves.'); if (!here || !['mill', 'hardware', 'market'].includes(here.kind)) return rReply(false, 'Sell them at the grain elevator or the feed store.');
    if ((sim.townId || sim.seed) === p.rustleTown) { takeCalves(p); lockUp(sim, p, `State v. ${roadName(p)} (livestock theft)`, 'theft'); return rReply(false, 'The auctioneer knows these brands. He calls the sheriff.', { arrested: true }); }
    takeCalves(p); const pay = Math.round(n * CALF_PRICE * (sim.ring && sim.ring.joined ? 1.2 : 1)); p.money += pay; p.rustleTown = null; log(sim, 'crime', `${p.name} sells ${n} calf${n > 1 ? 'ves' : ''} at the auction.`, [p.id], false); return rReply(true, `The buyer asks no questions. ${n} calf${n > 1 ? 'ves' : ''} for $${pay}.`);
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
    const jars = p.inv ? p.inv.c.reduce((a, c) => a + (c.items.moonshine || 0), 0) : 0; if (!jars) return rReply(false, 'You have no jars.'); const atFair = fairOf(sim).on && !here; if (!atFair && (!here || !['bar', 'diner', 'hotel'].includes(here.kind))) return rReply(false, 'Sell it at the roadhouse or the diner, quietly.');
    if (atFair && rng.chance(0.1)) { dropShine(p); const fine = Math.min(p.money, 80); p.money -= fine; if (p.crime) p.crime.heat += 6; return rReply(false, `A deputy walking the fairgrounds spots the jars. They are poured out and the fine is $${fine}.`); }
    const q = (S && S.q) || 0.6, pay = Math.round(jars * JAR_PRICE * (0.7 + q * 0.6) * rivalFactor(sim) * (fairOf(sim).on && !here ? 1.4 : 1)); for (const c of p.inv.c) c.items.moonshine = 0; for (const c of p.inv.c) if (!c.items.moonshine) Reflect.deleteProperty(c.items, 'moonshine');
    p.money += pay; if (p.crime) p.crime.heat += 2; if (rng.chance(0.08)) { sim.under && (sim.under.tip = (sim.under.tip || 0) + 1); log(sim, 'crime', 'Word gets round about someone selling shine.', [p.id], false); } return rReply(true, `${jars} jar${jars > 1 ? 's' : ''} for $${pay}. No questions.`);
  }
  if (what === 'drink') return rReply(false, 'Not on duty.');
  return rReply(false, 'What?');
}
// each morning: a still can be reported or can blow up
export function roadDaily(sim) {
  thiefDaily(sim); rivalDaily(sim); barnDaily(sim); countyDaily(sim); farmDaily(sim);
  const p = sim.player, S = p.still; if (!S || !S.batch || p.arrested || !isRural(sim)) return;
  const rng = sim.rng; if (rng.chance(0.015)) { p.hurt = Math.max(p.hurt || 0, sim.t + 4 * DAY); p.still = null; sim.alerts.push({ kind: 'still', title: 'Boom', text: 'The still blows. You are hurt and the back room is a mess.' }); return; }
  if (rng.chance(0.03 + (copsOf(sim).length ? 0 : -0.03))) { const fine = Math.min(p.money, 250); p.money -= fine; p.still = null; sim.stats.arrests++; sim.alerts.push({ kind: 'still', title: 'Raided', text: `A deputy follows his nose to your back room. The still is smashed and the fine is $${fine}.` }); }
}

// a pickpocket in the crowd: it can happen to you too. A money belt makes it rarer, and a thin purse is not worth the risk.
export const THIEF_CHANCE = { hamlet: 0.01, small: 0.025, large: 0.045, city: 0.07, metropolis: 0.09, region: 0.11 };
export function thiefDaily(sim) {
  const p = sim.player; if (!p || p.dummy || p.arrested || p.age < 12 || p.money < 60) return;
  const base = THIEF_CHANCE[sim.size] || 0.03, odds = base * (hasItem(p, 'moneybelt') ? 0.25 : 1) * (fairOf(sim).on ? 3 : 1);
  if (!sim.rng.chance(odds)) return;
  const lost = Math.min(Math.round(p.money * 0.2), 120); p.money -= lost; sim.alerts.push({ kind: 'thief', title: 'Pickpocketed', text: `In the crowd someone bumps you. Later you find $${lost} gone.` });
}

// ---- the other shiners, and the barn ----
export const BARN_RENT = 200, BARN_STILL = 350, BARN_MASH = 60, TRUCE_COST = 150;
// one or two rivals in a country town: neighbours with a still of their own, who undercut you until something is done
export function rivalsOf(sim) {
  if (!sim.rivals) {
    const pool = sim.npcs.filter(n => !n.isPlayer && !n.dummy && n.age >= 25 && n.age <= 62 && n.sex === 'm'), n = sim.size === 'hamlet' || sim.size === 'small' ? 1 : 2, list = [];
    for (let i = 0; i < n && pool.length; i++) { const r = pool.splice(sim.rng.int(0, pool.length - 1), 1)[0]; list.push({ id: r.id, name: r.name, strength: Math.round((0.4 + sim.rng.next() * 0.5) * 100) / 100, until: 0, truce: 0, grudge: 0, known: false }); }
    sim.rivals = { list };
  }
  return sim.rivals;
}
const activeRivals = sim => rivalsOf(sim).list.filter(r => r.until <= sim.t && r.truce <= sim.t);
// what the competition does to your price
export const rivalFactor = sim => (isRural(sim) ? Math.max(0.6, 1 - 0.15 * activeRivals(sim).reduce((a, r) => a + r.strength, 0)) : 1);
const outdoors = p => p.in == null;
const dropShine = p => { if (p.inv) for (const c of p.inv.c) c.items.moonshine = 0; if (p.inv) for (const c of p.inv.c) if (!c.items.moonshine) Reflect.deleteProperty(c.items, 'moonshine'); };

function barnShine(sim, p, what, here, rng) {
  if (!outdoors(p)) return rReply(false, 'The barn is out in the country: be outdoors.');
  if (what === 'barn') { if (p.barn) return rReply(false, 'You already rent a barn.'); if (p.money < BARN_RENT) return rReply(false, `A barn costs $${BARN_RENT}.`); p.money -= BARN_RENT; p.barn = { since: sim.t }; ensureInv(p); return rReply(true, 'You rent an old barn off a county road. Its loft is a good place to keep things.'); }
  if (!p.barn) return rReply(false, 'Rent a barn first.');
  const S = p.bstill;
  if (what === 'bstill') { if (S) return rReply(false, 'The barn already has a still.'); if (p.money < BARN_STILL) return rReply(false, `A big still costs $${BARN_STILL}.`); p.money -= BARN_STILL; p.bstill = { batch: 0, ready: 0, jars: 0, q: 0 }; return rReply(true, 'A big copper still in the barn: twice the batch of the one at home.'); }
  if (!S) return rReply(false, 'The barn has no still.');
  if (what === 'bbrew') { if (S.batch) return rReply(false, 'A batch is already running.'); if (p.money < BARN_MASH) return rReply(false, `The mash costs $${BARN_MASH}.`); p.money -= BARN_MASH; const q = clamp(0.5 + (p.skills.trades || 0) / 150 + rng.next() * 0.2, 0.3, 1); S.batch = 1; S.ready = sim.t + 3 * DAY; S.q = Math.round(q * 100) / 100; S.jars = 8 + Math.round(q * 6); return rReply(true, `A big batch is on: about ${S.jars} jars in three days.`); }
  if (what === 'bbottle') {
    if (!S.batch) return rReply(false, 'Nothing is brewing.'); if (sim.t < S.ready) return rReply(false, 'It is not ready.'); ensureInv(p); const loft = contOf(p, 'loft'); let n = 0;
    while (S.jars > 0) { if (loft && roomIn(p, 'loft') >= ITEMS.moonshine.bulk) { loft.items.moonshine = (loft.items.moonshine || 0) + 1; } else if (!placeItem(p, 'moonshine')) break; S.jars--; n++; }
    if (!S.jars) S.batch = 0; return rReply(n > 0, n ? `You bottle ${n} jar${n > 1 ? 's' : ''}${S.jars ? `; ${S.jars} more wait for room` : ''}.` : 'There is no room for the jars.');
  }
  return rReply(false, 'What?');
}

function rivalAction(sim, p, what, here, rng) {
  const R = rivalsOf(sim), act = activeRivals(sim); if (!R.list.length) return rReply(false, 'Nobody else is making it here.');
  if (what === 'rscout') { for (const r of R.list) r.known = true; return rReply(true, R.list.map(r => `${r.name} (${Math.round(r.strength * 100)}% of the market${r.until > sim.t ? ', out of business' : r.truce > sim.t ? ', on a truce' : ''})`).join('; ') + '.'); }
  const known = act.filter(r => r.known); if (!act.length) return rReply(false, 'Every rival is out of business or on a truce.');
  if (what === 'rtruce') { const cost = TRUCE_COST * act.length; if (p.money < cost) return rReply(false, `A truce with ${act.length} costs $${cost}.`); p.money -= cost; for (const r of act) { r.truce = sim.t + 14 * DAY; r.grudge = 0; } return rReply(true, `You shake on it for $${cost}. Two weeks of peace, and no undercutting.`); }
  if (!known.length) return rReply(false, 'Scout them first.');
  const r = known.slice().sort((a, b) => b.strength - a.strength)[0];
  if (what === 'rtip') { r.until = sim.t + 10 * DAY; const found = rng.chance(0.15); if (found) r.grudge = Math.min(3, r.grudge + 1); return rReply(true, `A deputy raids ${r.name}'s still. ${found ? 'Somebody saw you use the phone box. ' : ''}${r.name} is out of business for ten days.`); }
  if (what === 'rsabotage') {
    if (!outdoors(p)) return rReply(false, 'Be outdoors: it is somebody\'s barn.'); if (p.needs.energy < 20) return rReply(false, 'Too tired.'); p.needs.energy = clamp(p.needs.energy - 15);
    const h = hourOf(sim.t), night = h >= 22 || h < 5, odds = clamp(0.45 + (p.skills.trades || 0) / 250 + (night ? 0.15 : 0) - r.strength * 0.3, 0.1, 0.85);
    r.grudge = Math.min(3, r.grudge + 1);
    if (rng.chance(odds)) { r.until = sim.t + 20 * DAY; return rReply(true, `You put a hole in ${r.name}'s still (${Math.round(odds * 100)}% chance). They are out of business for three weeks, and they will not forget it.`); }
    p.hurt = Math.max(p.hurt || 0, sim.t + 3 * DAY); return rReply(false, `${r.name} catches you at the barn door (${Math.round(odds * 100)}% chance) and you leave hurt.`);
  }
  return rReply(false, 'What?');
}

// a grudge becomes a fire or a phone call to the sheriff
function rivalDaily(sim) {
  if (!isRural(sim) || !sim.rivals) return; const p = sim.player; if (!p || p.dummy) return;
  for (const r of sim.rivals.list) {
    if (r.grudge > 0 && r.truce <= sim.t && r.until <= sim.t && sim.rng.chance(0.05 * r.grudge)) {
      if (p.barn) { p.bstill = null; p.barn = null; ensureInv(p); r.grudge = Math.max(0, r.grudge - 1); sim.alerts.push({ kind: 'still', title: 'The barn burns', text: `${r.name} did not forget. Your barn, the still and everything in the loft burn.` }); }
      else if (p.still) { const fine = Math.min(p.money, 250); p.money -= fine; p.still = null; r.grudge = Math.max(0, r.grudge - 1); sim.alerts.push({ kind: 'still', title: 'Reported', text: `${r.name} sent a deputy to your back room. The still is smashed and the fine is $${fine}.` }); }
    }
    r.grudge = Math.max(0, Math.round((r.grudge - 0.03) * 100) / 100);
  }
}
function barnDaily(sim) {
  const p = sim.player, S = p && p.bstill; if (!S || !S.batch || p.arrested || !isRural(sim)) return; const rng = sim.rng;
  if (rng.chance(0.015)) { p.hurt = Math.max(p.hurt || 0, sim.t + 4 * DAY); p.bstill = null; sim.alerts.push({ kind: 'still', title: 'Boom', text: 'The big still blows. The loft is scorched and you are hurt.' }); return; }
  if (rng.chance(copsOf(sim).length ? 0.012 : 0)) { const fine = Math.min(p.money, 300); p.money -= fine; p.bstill = null; p.barn = null; ensureInv(p); sim.alerts.push({ kind: 'still', title: 'Raided', text: `A deputy finds the barn. The still is smashed, the loft emptied and the fine is $${fine}.` }); }
}

// ---- the pastures, the rustling ring, the fair ----
// farms near the town set how many calves graze about; they come back slowly
export function herdOf(sim) { if (!sim.herd) { const f = sim.setting && sim.setting.farms != null ? sim.setting.farms : 2, max = Math.max(2, f * 3); sim.herd = { n: max, max }; } return sim.herd; }
// other thieves work the county too: the more calves go missing, the harder the sheriff looks
export function ringOf(sim) { if (!sim.ring) sim.ring = { heat: 0, joined: false }; return sim.ring; }
export const ringHeat = sim => (sim.ring ? sim.ring.heat : 0);
export const ringBump = (sim, n) => { const R = ringOf(sim); R.heat = clamp(R.heat + n * (R.joined ? 1.5 : 1), 0, 60); };

function countyFun(sim, p, what, here, rng) {
  if (what === 'rjoin') { const R = ringOf(sim); if (R.joined) return rReply(false, 'You already ride with them.'); if (p.money < 100) return rReply(false, 'The Rail Spur Boys want $100 to let you in.'); p.money -= 100; R.joined = true; return rReply(true, 'The Rail Spur Boys take your money and your word. They know a buyer who pays 20% over, and the sheriff will look at them harder.'); }
  const f = fairOf(sim); if (!f.on) return rReply(false, 'The fair is not on.'); if (here) return rReply(false, 'Be out on the fairgrounds.');
  if (what === 'fairfood') { if (p.money < 8) return rReply(false, 'A funnel cake costs $8.'); p.money -= 8; p.needs.hunger = clamp(p.needs.hunger + 40); p.needs.fun = clamp(p.needs.fun + 10); return rReply(true, 'Funnel cake, sugar to the elbows.'); }
  if (what === 'fairgame') { if (p.money < 20) return rReply(false, 'The ring toss is $20 a go.'); p.money -= 20; p.needs.fun = clamp(p.needs.fun + 10); const odds = 0.42 + (p.skills.social || 0) / 500; if (rng.chance(odds)) { p.money += 45; return rReply(true, `The ring lands (${Math.round(odds * 100)}% chance). $45 and a stuffed bear.`); } return rReply(false, `The ring bounces off (${Math.round(odds * 100)}% chance). $20 gone.`); }
  return rReply(false, 'What?');
}

// each morning: the herds recover, other rustlers come and go, the fair opens
function countyDaily(sim) {
  if (!isRural(sim)) return; const H = herdOf(sim), R = sim.ring || ringOf(sim), d = Math.floor(sim.t / DAY);
  if (d % 4 === 0 && H.n < H.max) H.n++;
  if (sim.rng.chance(0.3)) R.heat = clamp(R.heat + 4, 0, 60); R.heat = clamp(R.heat - 1.2, 0, 60);
  const f = fairOf(sim); if (f.on && f.day === 0) { sim.alerts.push({ kind: 'fair', title: 'The fair opens', text: `${f.name} opens on the green for three days: games, food, crowds and good prices. Pickpockets love it too.` }); log(sim, 'fair', `${f.name} opens today.`, [], false); }
}

// ---- honest country work: day labour, raising calves, the Saturday auction, the livestock show ----
export const FARM_PAY = 55, CALF_BUY = 210, CALF_SELL = 330, CALF_FEED = 6, SHOW_ENTRY = 25, SHOW_PRIZE = 180, OWN_MAX = 4;
const dayNo = sim => Math.floor(sim.t / DAY);
export const harvestTime = sim => { const m = monthOf(dayNo(sim)); return m === 9 || m === 10; };
export const auctionOn = sim => isRural(sim) && new Date(Date.UTC(2026, 9, 13 + dayNo(sim))).getUTCDay() === 6 && hourOf(sim.t) >= 8 && hourOf(sim.t) < 16;
const auctionFactor = sim => { const r = new RNG(parseInt(fnv('auction' + (sim.townId || sim.seed) + dayNo(sim)), 16)); return 0.88 + r.next() * 0.3; };
export const ownedOf = p => (p.owned || (p.owned = []));
export const calfValue = (sim, c) => Math.round(CALF_SELL * (0.9 + c.care * 0.06) * auctionFactor(sim) + (c.ribbon ? 60 : 0));
const mature = (sim, c) => dayNo(sim) - c.day >= 6;
function farmLife(sim, p, what, here, rng) {
  if (p.age < 14) return rReply(false, 'You are too young.'); if (!isRural(sim)) return rReply(false, 'That is country work.'); const d = dayNo(sim), O = ownedOf(p), H = herdOf(sim);
  if (what === 'farmwork') {
    if (here) return rReply(false, 'The work is out on the farms.'); if (H.max <= 0) return rReply(false, 'There are no farms near here.'); if (p.farmDay === d) return rReply(false, 'You have done a day already.'); if (p.needs.energy < 30) return rReply(false, 'Too tired.');
    const sky = skyOf(sim); if (sky.kind === 'storm' || sky.kind === 'snow') return rReply(false, `Nobody works the fields in ${sky.name.toLowerCase()}.`);
    const wet = sky.kind === 'rain' ? 0.8 : 1, harvest = harvestTime(sim), pay = Math.round(FARM_PAY * wet * (harvest ? 1.5 : 1) * (1 + (p.skills.trades || 0) / 200) * (p.tractor ? 1.4 : 1));
    p.farmDay = d; p.money += pay; p.needs.energy = clamp(p.needs.energy - 30); p.needs.hunger = clamp(p.needs.hunger - 15); p.skills.trades = Math.min(100, (p.skills.trades || 0) + 1);
    return rReply(true, `A day's work for $${pay}${harvest ? ' (harvest, time and a half)' : ''}${sky.kind === 'rain' ? ' (wet, so a short day)' : ''}.`);
  }
  if (what === 'abuy') {
    if (!auctionOn(sim)) return rReply(false, 'The cattle auction is on Saturdays, 8 to 4.'); if (!here || !['mill', 'hardware', 'market'].includes(here.kind)) return rReply(false, 'Go to the auction at the elevator or the feed store.');
    if (O.length >= OWN_MAX) return rReply(false, `You can graze ${OWN_MAX}.`); if (p.money < CALF_BUY) return rReply(false, `A calf is $${CALF_BUY}.`);
    p.money -= CALF_BUY; O.push({ day: d, care: 1, tend: d - 1, ribbon: false }); return rReply(true, `You win a calf for $${CALF_BUY}. It needs six days and some feed before it sells well.`);
  }
  if (what === 'atend') {
    if (!O.length) return rReply(false, 'You have no calves.'); if (here) return rReply(false, 'Be out in the pasture.'); if (O.every(c => c.tend === d)) return rReply(false, 'They have been fed today.'); const cost = CALF_FEED * O.length; if (p.money < cost) return rReply(false, `Feed for ${O.length} is $${cost}.`);
    p.money -= cost; for (const c of O) { c.care = Math.min(5, c.care + 1); c.tend = d; } return rReply(true, `You feed and water ${O.length} calf${O.length > 1 ? 'ves' : ''} ($${cost}).`);
  }
  if (what === 'asell') {
    if (!auctionOn(sim)) return rReply(false, 'The cattle auction is on Saturdays, 8 to 4.'); if (!here || !['mill', 'hardware', 'market'].includes(here.kind)) return rReply(false, 'Go to the auction at the elevator or the feed store.');
    const ready = O.filter(c => mature(sim, c)); if (!ready.length) return rReply(false, O.length ? 'None of yours are fully grown yet (six days).' : 'You have no calves.');
    const pay = ready.reduce((a, c) => a + calfValue(sim, c), 0); p.money += pay; p.owned = O.filter(c => !mature(sim, c)); return rReply(true, `${ready.length} calf${ready.length > 1 ? 'ves' : ''} sold for $${pay}. Honest money.`);
  }
  if (what === 'showcalf') {
    const f = fairOf(sim); if (!f.on) return rReply(false, 'The fair is not on.'); if (here) return rReply(false, 'Be out at the show ring.'); const c = O.filter(x => mature(sim, x) && !x.ribbon).sort((a, b) => b.care - a.care)[0]; if (!c) return rReply(false, 'You need a fully grown calf that has not won yet.'); if (p.money < SHOW_ENTRY) return rReply(false, `Entry is $${SHOW_ENTRY}.`);
    p.money -= SHOW_ENTRY; const odds = clamp(0.12 + c.care * 0.1, 0.12, 0.7); if (rng.chance(odds)) { c.ribbon = true; p.money += SHOW_PRIZE; return rReply(true, `Blue ribbon (${Math.round(odds * 100)}% chance)! $${SHOW_PRIZE}, and it will fetch $60 more at auction.`); } return rReply(false, `Not placed (${Math.round(odds * 100)}% chance). The judge liked the neighbour's.`);
  }
  return rReply(false, 'What?');
}
// calves that are not fed lose condition, and sometimes one sickens
function farmDaily(sim) {
  const p = sim.player; if (!p || p.dummy || !isRural(sim)) return; leaseDaily(sim, p); handDaily(sim, p); fieldDaily(sim, p); if (!p.owned || !p.owned.length) return; const d = dayNo(sim), keep = [];
  for (const c of p.owned) { if (c.tend < d - 1) c.care = Math.max(0, c.care - 0.5); if (sim.rng.chance(c.care >= 3 ? 0.01 : 0.03)) { sim.alerts.push({ kind: 'farm', title: 'A calf sickens', text: 'One of your calves sickens and dies in the night.' }); continue; } keep.push(c); }
  p.owned = keep;
}

// ---- a field of your own: crops by the season, a tractor, a hired hand, the rodeo ----
export const FIELD_BUY = 2200, LEASE_DAYS = 60, LEASE_RENEW = 100, INSURE_COST = 30, HAIL_PAY = 120, FROST_PAY = 150, FIELD_RENT = 150, SEED_COST = 40, TRACTOR_COST = 900, HAND_WAGE = 12, RODEO_ENTRY = 30, RODEO_PRIZE = 140;
export const CROPS = { wheat: { name: 'Winter wheat', months: [9, 10, 11, 0], days: 14, base: 6, price: 34, snowOk: true }, corn: { name: 'Corn', months: [2, 3, 4, 5, 6], days: 10, base: 8, price: 30 }, pumpkin: { name: 'Pumpkins', months: [6, 7, 8, 9], days: 9, base: 7, price: 26 } };
export const FIELD_ACTIONS = ['buyfield', 'sellfield', 'renewlease', 'insure', 'selltractor', 'fieldrent', 'plantwheat', 'plantcorn', 'plantpumpkin', 'water', 'harvest', 'sellcrop', 'tractor', 'hire', 'fire', 'rodeo'];
export const inSeason = (sim, crop) => CROPS[crop].months.includes(monthOf(dayNo(sim)));
const cropFactor = sim => { const r = new RNG(parseInt(fnv('crop' + (sim.townId || sim.seed) + Math.floor(dayNo(sim) / 7)), 16)); return 0.85 + r.next() * 0.3; };
export const cropPrice = (sim, crop, market) => Math.round(CROPS[crop].price * cropFactor(sim) * (market ? 1.15 : 1));
const cropsHeld = p => (p.inv ? p.inv.c.reduce((a, c) => a + Object.keys(CROPS).reduce((b, k) => b + (c.items[k] || 0), 0), 0) : 0);
function fieldLife(sim, p, what, here, rng) {
  if (p.age < 14) return rReply(false, 'You are too young.'); if (!isRural(sim)) return rReply(false, 'That is country work.'); const d = dayNo(sim), F = p.field;
  if (what === 'tractor') { if (p.tractor) return rReply(false, 'You already have one.'); if (p.money < TRACTOR_COST) return rReply(false, `A used tractor is $${TRACTOR_COST}.`); p.money -= TRACTOR_COST; p.tractor = true; return rReply(true, 'A used red tractor: day labour pays 40% more and your field yields 25% more.'); }
  if (what === 'hire') { if (p.hand) return rReply(false, 'You have a hand already.'); p.hand = { since: d }; return rReply(true, `A hired hand starts: $${HAND_WAGE} a day. He feeds the calves and waters the field every morning.`); }
  if (what === 'fire') { if (!p.hand) return rReply(false, 'You have nobody.'); p.hand = null; return rReply(true, 'You let the hand go.'); }
  if (what === 'rodeo') {
    const f = fairOf(sim); if (!f.on) return rReply(false, 'The fair is not on.'); if (f.day !== 1) return rReply(false, 'The rodeo is on the second day of the fair.'); if (here) return rReply(false, 'Be out at the rodeo ring.'); if (p.money < RODEO_ENTRY) return rReply(false, `Entry is $${RODEO_ENTRY}.`); if (p.hurt > sim.t) return rReply(false, 'You are hurt.');
    if (p.rodeoDay === d) return rReply(false, 'One ride a day.'); p.rodeoDay = d; p.money -= RODEO_ENTRY; const odds = clamp(0.2 + (p.fit ?? 50) / 300 + (p.skills.trades || 0) / 500, 0.15, 0.7);
    if (rng.chance(odds)) { p.money += RODEO_PRIZE; return rReply(true, `Eight seconds on a bull (${Math.round(odds * 100)}% chance). $${RODEO_PRIZE} and a buckle.`); }
    if (rng.chance(0.4)) { p.hurt = Math.max(p.hurt || 0, sim.t + 5 * DAY); return rReply(false, `The bull throws you in two seconds (${Math.round(odds * 100)}% chance). A cracked rib: hurt for five days.`); } return rReply(false, `You hit the dirt (${Math.round(odds * 100)}% chance), bruised and out $${RODEO_ENTRY}.`);
  }
  if (what === 'fieldrent') { if (here) return rReply(false, 'The field is out in the country.'); if (F) return rReply(false, 'You rent a field already.'); if (p.money < FIELD_RENT) return rReply(false, `A field is $${FIELD_RENT}.`); p.money -= FIELD_RENT; p.field = { crop: null, moist: 1, stress: 0, hail: false, ready: false, yield: 0, planted: 0, owned: false, leaseEnd: d + LEASE_DAYS, insured: false }; return rReply(true, `You lease a few acres off a county road for ${LEASE_DAYS} days. What you sow depends on the season.`); }
  if (what === 'sellcrop') {
    const held = Object.keys(CROPS).filter(k => p.inv && p.inv.c.some(c => c.items[k])); if (!held.length) return rReply(false, 'You have nothing to sell.');
    const market = auctionOn(sim) && !here, shop = here && ['mill', 'hardware', 'market'].includes(here.kind); if (!market && !shop) return rReply(false, 'Sell at the elevator, the feed store, or the Saturday market on the green.');
    let pay = 0, n = 0; for (const k of held) for (const c of p.inv.c) { const q = c.items[k] || 0; if (q) { pay += q * cropPrice(sim, k, market); n += q; c.items[k] = 0; Reflect.deleteProperty(c.items, k); } }
    p.money += pay; return rReply(true, `${n} load${n > 1 ? 's' : ''} for $${pay}${market ? ' at the Saturday market' : ''}.`);
  }
  if (what === 'selltractor') { if (!p.tractor) return rReply(false, 'You have no tractor.'); p.tractor = false; const v = Math.round(TRACTOR_COST * 0.6); p.money += v; return rReply(true, `The tractor goes for $${v}.`); }
  if (!F) return rReply(false, 'Rent a field first.'); if (here) return rReply(false, 'Be out on the field.');
  if (what === 'buyfield') { if (F.owned) return rReply(false, 'The land is yours already.'); if (p.money < FIELD_BUY) return rReply(false, `The farm bank wants $${FIELD_BUY} for the acres: borrow against your assets in the Business tab.`); p.money -= FIELD_BUY; F.owned = true; F.leaseEnd = null; return rReply(true, `You buy the field outright for $${FIELD_BUY}: no more lease, 10% better yields, and collateral at the bank.`); }
  if (what === 'sellfield') { if (!F.owned) return rReply(false, 'You only lease it.'); if (F.crop) return rReply(false, 'Bring the crop in first.'); const v = Math.round(FIELD_BUY * 0.8); p.money += v; p.field = null; return rReply(true, `You sell the land for $${v}.`); }
  if (what === 'renewlease') { if (F.owned) return rReply(false, 'You own it.'); if (p.money < LEASE_RENEW) return rReply(false, `Renewing is $${LEASE_RENEW}.`); p.money -= LEASE_RENEW; F.leaseEnd = Math.max(F.leaseEnd || d, d) + LEASE_DAYS; return rReply(true, `The lease runs another ${LEASE_DAYS} days ($${LEASE_RENEW}).`); }
  if (what === 'insure') { if (!F.crop || F.ready) return rReply(false, 'Insure a growing crop.'); if (F.insured) return rReply(false, 'It is insured.'); if (p.money < INSURE_COST) return rReply(false, `Crop insurance is $${INSURE_COST}.`); p.money -= INSURE_COST; F.insured = true; return rReply(true, `Insured for $${INSURE_COST}: hail pays $${HAIL_PAY}, a killing frost $${FROST_PAY}.`); }
  if (what.startsWith('plant')) {
    const crop = what.slice(5); if (F.crop) return rReply(false, `The field is growing ${CROPS[F.crop].name.toLowerCase()}.`); if (!inSeason(sim, crop)) return rReply(false, `${CROPS[crop].name} is not sown in this season.`); const sky = skyOf(sim); if (sky.kind === 'storm' || sky.kind === 'snow') return rReply(false, 'Too foul to sow.'); if (p.money < SEED_COST) return rReply(false, `Seed is $${SEED_COST}.`);
    p.money -= SEED_COST; p.needs.energy = clamp(p.needs.energy - (p.tractor ? 8 : 20)); Object.assign(F, { crop, planted: d, moist: 1, stress: 0, hail: false, ready: false, yield: 0, insured: false, paid: false }); return rReply(true, `${CROPS[crop].name} sown: ready in about ${CROPS[crop].days} days.`);
  }
  if (what === 'water') { if (!F.crop || F.ready) return rReply(false, 'Nothing to water.'); if (F.wDay === d) return rReply(false, 'Watered today.'); if (p.needs.energy < 15) return rReply(false, 'Too tired.'); p.needs.energy = clamp(p.needs.energy - 10); F.wDay = d; F.moist = Math.min(3, F.moist + 1.5); return rReply(true, 'You run water down the rows.'); }
  if (what === 'harvest') {
    if (!F.crop) return rReply(false, 'Nothing is growing.'); if (!F.ready) return rReply(false, `Not ready: ${Math.max(0, CROPS[F.crop].days - (d - F.planted))} more days.`); ensureInv(p); let got = 0;
    while (F.yield > 0) { const k = F.crop; let put = false; for (const c of ['trunk', 'suitcase', 'bag', 'pockets', 'waistband']) { const cc = contOf(p, c); if (cc && roomIn(p, c) >= ITEMS[k].bulk) { cc.items[k] = (cc.items[k] || 0) + 1; put = true; break; } } if (!put) break; F.yield--; got++; }
    if (!F.yield) { F.crop = null; F.ready = false; } return rReply(got > 0, got ? `You bring in ${got} load${got > 1 ? 's' : ''}${F.yield ? `; ${F.yield} wait in the field for room` : ''}.` : 'You have nowhere to put it: the trunk helps.');
  }
  return rReply(false, 'What?');
}
function fieldDaily(sim, p) {
  const F = p.field; if (!F || !F.crop || F.ready) return; const d = dayNo(sim), sky = skyOf(sim), C = CROPS[F.crop];
  if (sky.kind === 'rain') F.moist = Math.min(3, F.moist + 1); else if (sky.kind !== 'snow') F.moist -= sky.kind === 'clear' ? 0.5 : 0.2; if (F.moist < 0) { F.stress++; F.moist = 0; }
  if (sky.kind === 'storm' && sim.rng.chance(0.08)) { F.hail = true; sim.alerts.push({ kind: 'farm', title: 'Hail', text: 'Hail flattens part of your crop.' }); if (F.insured && !F.paid) { F.paid = true; p.money += HAIL_PAY; log(sim, 'farm', `Crop insurance pays $${HAIL_PAY} for the hail.`, [], true); } }
  if (sky.kind === 'snow' && !C.snowOk) { sim.alerts.push({ kind: 'farm', title: 'Frost', text: `The snow ruins your ${C.name.toLowerCase()}. Start again when the season turns.` }); if (F.insured) { p.money += FROST_PAY; log(sim, 'farm', `Crop insurance pays $${FROST_PAY} for the frost.`, [], true); } p.field = { ...F, crop: null, ready: false, insured: false, paid: false }; return; }
  if (d - F.planted >= C.days) { F.ready = true; F.yield = Math.max(1, Math.round(C.base * (1 - Math.min(0.6, F.stress * 0.08)) * (F.hail ? 0.6 : 1) * (p.tractor ? 1.25 : 1) * (F.owned ? 1.1 : 1))); sim.alerts.push({ kind: 'farm', title: 'Ready to harvest', text: `Your ${C.name.toLowerCase()} is ready: about ${F.yield} loads.` }); }
}
function handDaily(sim, p) {
  if (!p.hand) return; if (p.money < HAND_WAGE) { p.hand = null; sim.alerts.push({ kind: 'farm', title: 'The hand quits', text: 'You could not pay him, and he has gone.' }); return; }
  p.money -= HAND_WAGE; const d = dayNo(sim); for (const c of (p.owned || [])) { c.care = Math.min(5, c.care + 1); c.tend = d; } if (p.field && p.field.crop && !p.field.ready) p.field.moist = Math.min(3, p.field.moist + 1.5);
}

// the lease: it runs out unless you renew it, and a crop in the ground goes with it
export function leaseDaily(sim, p) {
  const F = p.field; if (!F || F.owned || F.leaseEnd == null) return; const d = dayNo(sim), left = F.leaseEnd - d;
  if (left === 7) log(sim, 'farm', 'Your field lease runs out in a week. Renew it from the Property tab.', [], true);
  if (left < 0) { log(sim, 'farm', `The lease on your field has run out${F.crop ? ' and the crop goes with it' : ''}.`, [], true); p.field = null; }
}
