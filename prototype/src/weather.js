// Weather and the county fair. Weather is a pure function of the county, the day and the season, so every town of a county has the
// same sky and a replay sees the same days. It slows the road, changes the odds of country work, and shows in the City tab. The fair
// comes round to each country town every four weeks for three days: crowds, games, food, higher prices and more pickpockets.
import { RNG, fnv } from './rng.js';
import { dayOf, hourOf } from './state.js';
import { isRural } from './flavor.js';

export const SKIES = {
  clear: { name: 'Clear', road: 1, risk: 1, rustle: 0, blurb: 'A dry day on the roads.' },
  cloud: { name: 'Overcast', road: 1, risk: 1, rustle: 0.03, blurb: 'Grey, but dry.' },
  rain: { name: 'Rain', road: 1.25, risk: 1.5, rustle: 0.08, blurb: 'Slow, wet roads. The dogs stay in.' },
  storm: { name: 'Thunderstorm', road: 1.6, risk: 2.2, rustle: -0.05, blurb: 'Washouts and flooded fords. Stay in if you can.' },
  fog: { name: 'Fog', road: 1.15, risk: 1.3, rustle: 0.12, blurb: 'You cannot see the fence from the road. Nor can they.' },
  snow: { name: 'Snow', road: 1.5, risk: 1.8, rustle: 0.02, blurb: 'Chains on, and tracks in the snow.' },
};
const month = day => new Date(Date.UTC(2026, 9, 13 + day)).getUTCMonth();       // 0 = January; the game starts in mid October

// the sky on a day: a seeded draw for the season, repeated from the day before about half the time so weather comes in spells
export function skyOn(key, theme, day, depth = 0) {
  const r = new RNG(parseInt(fnv(key + '|' + day), 16)), m = month(day), cold = m >= 10 || m <= 2, hills = theme === 'mountain';
  if (depth < 6 && day > 0 && r.next() < 0.5) return skyOn(key, theme, day - 1, depth + 1);
  const x = r.next();
  if (cold && (hills || m === 11 || m === 0 || m === 1) && x < (hills ? 0.3 : 0.16)) return 'snow';
  if (x < 0.42) return 'clear'; if (x < 0.62) return 'cloud'; if (x < 0.82) return 'rain'; if (x < 0.9) return 'fog'; return cold && !hills ? 'rain' : 'storm';
}
// sim.skyOverride pins the sky (screenshots, tests, mods)
export const skyOf = sim => { const key = sim.realmKey || ('seed' + sim.seed), k = sim.skyOverride || skyOn(key, sim.theme, dayOf(sim.t)); return { kind: k, ...SKIES[k] }; };
export const weatherAt = (sim, t) => { const k = skyOn(sim.realmKey || ('seed' + sim.seed), sim.theme, dayOf(t)); return { kind: k, ...SKIES[k] }; };

// the fair: every 28 days for 3 days, on a different date in each town
export const FAIR_EVERY = 28, FAIR_DAYS = 3;
export function fairOf(sim) {
  if (!isRural(sim)) return { on: false };
  const off = parseInt(fnv(String(sim.townId || sim.seed)), 16) % FAIR_EVERY, d = dayOf(sim.t), phase = (d + off) % FAIR_EVERY;
  if (phase < FAIR_DAYS) return { on: true, name: `${sim.townName || 'County'} Fair`, daysLeft: FAIR_DAYS - phase, day: phase };
  return { on: false, startsIn: FAIR_EVERY - phase };
}
export const fairCrowd = sim => (fairOf(sim).on && hourOf(sim.t) >= 9 && hourOf(sim.t) < 23 ? 3 : 1);
