// Local festivals (slice 40). Every county town keeps one three-day festival a year, chosen by the land around it:
// a regatta for the water towns in July, a harvest fair for the farm towns in October, and rodeo week in the hills
// and woods in August. The date is a pure function of the town, the year and the calendar, so a replay agrees and
// each town in a county has its own week. No RNG stream is consumed by the morning hook.
import { fnv } from './rng.js';
import { START_UTC, dateOfDay } from './calendar.js';
import { dayOf, hourOf, clamp, log, rel } from './state.js';
import { isRural } from './flavor.js';

const fReply = (ok, text) => ({ ok, text });
export const FEST_DAYS = 3, FEST_ENTRY = 15, FEST_FEAST = 10;
export const FESTIVALS = {
  regatta: { name: 'Regatta', month: 6, blurb: 'boat races on the river, a fish fry and lanterns along the bank', contest: 'the skiff race', skill: 'trades', prize: 55 },
  harvest: { name: 'Harvest Fair', month: 9, blurb: 'the weigh-in for the biggest pumpkin, pies, a fiddle band and a barn dance', contest: 'the pumpkin weigh-in', skill: 'trades', prize: 50 },
  rodeo: { name: 'Rodeo Week', month: 7, blurb: 'a parade of riders, calf roping, a pie auction and three nights of music', contest: 'the calf roping', skill: 'service', prize: 60 },
};
const dayNum = (y, m, d) => Math.round((Date.UTC(y, m, d) - START_UTC) / 86400000);
const festKind = sim => {
  const s = sim.setting || {}, kind = s.kind || '';
  if (/lake|river/.test(kind)) return 'regatta';
  if (/prairie|crossroads/.test(kind) || (s.farms || 0) >= 3) return 'harvest';
  return 'rodeo';
};
const startOf = (sim, y, def) => dayNum(y, def.month, 4 + (parseInt(fnv(String(sim.townId || sim.seed) + '|fest|' + y), 16) % 18));

export function festivalOf(sim, d = dayOf(sim.t)) {
  if (!isRural(sim)) return { on: false };
  const id = festKind(sim), F = FESTIVALS[id], y = dateOfDay(d).y, name = `${sim.townName || 'County'} ${F.name}`;
  let start = startOf(sim, y, F);
  if (d >= start + FEST_DAYS) start = startOf(sim, y + 1, F);
  if (d >= start && d < start + FEST_DAYS) return { on: true, id, ...F, name, start, day: d - start, daysLeft: FEST_DAYS - (d - start) };
  return { on: false, id, ...F, name, start, startsIn: Math.max(1, start - d) };
}

// The first morning: the town is in a good mood, the paper says so, and no modal alert is queued during a time skip.
export function festivalDaily(sim) {
  const f = festivalOf(sim), d = dayOf(sim.t);
  if (!f.on || f.day !== 0 || sim.festSeen === f.start) return;
  sim.festSeen = f.start;
  for (const n of sim.npcs) n.mood = clamp((n.mood ?? 50) + 6);
  log(sim, 'festival', `${f.name} opens for three days: ${f.blurb}.`, [], true);
}

// The contest odds are public: the player's own skill, plus a small, stated advantage from helping set up earlier.
export const festivalOdds = (sim, f = festivalOf(sim)) => clamp(0.32 + ((sim.player.skills[f.skill] || 0) / 250) + ((sim.player.festHelp === f.start) ? 0.1 : 0), 0.1, 0.9);

export function festivalAction(sim, what) {
  const f = festivalOf(sim), p = sim.player, d = dayOf(sim.t), h = hourOf(sim.t), M = p.fest || (p.fest = {});
  if (!f.on) return fReply(false, f.id ? `${f.name} is in ${f.startsIn} day${f.startsIn === 1 ? '' : 's'}. Open the City tab then; the county fair comes round every four weeks.` : 'Festivals are county-town occasions. Travel to a county town.');
  if (p.arrested) return fReply(false, 'Not from a cell. Wait out your sentence.');
  if (p.in != null) return fReply(false, `Leave the building first: be out in the town for ${f.name}.`);
  if (h < 9 || h >= 21) return fReply(false, 'The festival runs between nine in the morning and nine at night. Come back then.');
  const key = f.start + ':' + what + ':' + d;
  if (M[key]) return fReply(false, 'You have done that today. Come back tomorrow.');
  if (what === 'join') {
    M[key] = 1; p.needs.fun = clamp(p.needs.fun + 20); p.needs.social = clamp(p.needs.social + 18); p.mood = clamp((p.mood ?? 50) + 6);
    return fReply(true, `You spend the afternoon at ${f.name}: ${f.blurb}.`);
  }
  if (what === 'feast') {
    if (p.money < FEST_FEAST) return fReply(false, `You have $${Math.round(p.money)}; a plate is $${FEST_FEAST}. Earn $${FEST_FEAST - Math.round(p.money)} first, or join in for free.`);
    M[key] = 1; p.money -= FEST_FEAST; p.needs.hunger = clamp(p.needs.hunger + 40); p.needs.fun = clamp(p.needs.fun + 8);
    return fReply(true, `A paper plate of something fried, eaten standing up while the band plays ($${FEST_FEAST}).`);
  }
  if (what === 'contest') {
    if (p.money < FEST_ENTRY) return fReply(false, `You have $${Math.round(p.money)}; entering ${f.contest} is $${FEST_ENTRY}. Earn $${FEST_ENTRY - Math.round(p.money)} first, or help set up.`);
    M[key] = 1; p.money -= FEST_ENTRY;
    const odds = festivalOdds(sim, f), prize = p.festHelp === f.start ? Math.round(f.prize * 1.1) : f.prize;
    if (sim.rng.chance(odds)) { p.money += prize; p.mood = clamp((p.mood ?? 50) + 8); return fReply(true, `You win ${f.contest} (${Math.round(odds * 100)}% odds) and take $${prize}. The town cheers.`); }
    p.needs.fun = clamp(p.needs.fun + 8); return fReply(false, `You lose ${f.contest} (${Math.round(odds * 100)}% odds), $${FEST_ENTRY} gone, and a good story about it.`);
  }
  if (what === 'help') {
    if (p.needs.energy < 20) return fReply(false, 'Too tired to help set up. Rest first.');
    M[key] = 1; p.needs.energy = clamp(p.needs.energy - 15); p.mood = clamp((p.mood ?? 50) + 4); p.festHelp = f.start;
    const folk = sim.npcs.filter(n => !n.isPlayer && !n.arrested).slice(0, 5);
    for (const n of folk) rel(n, p).aff = clamp(rel(n, p).aff + 5, -100, 100);
    return fReply(true, `An hour hanging bunting and carrying chairs with ${folk.map(n => n.name.split(' ')[0]).join(', ')}. They remember your name, and the organisers give you a better draw in ${f.contest}.`);
  }
  return fReply(false, 'What? Join in, eat, help set up, or enter the contest.');
}
