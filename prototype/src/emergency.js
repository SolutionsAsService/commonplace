// Fires and the fire crew. A fire starts in a house or shop (an accident, or arson), people get out, the firefighters
// run to it from wherever they are, and how quickly it goes out decides the damage. Towns without a crew burn longer.
import { DAY, dayOf, clamp, log, chron, bname, first } from './state.js';
import { newFact } from './social.js';
import { exitBuilding } from './player.js';

const WEIGHT = { house: 3, apts: 2, mill: 2, diner: 1, cafe: 1, bakery: 1, bar: 1, market: 1, books: 1, hardware: 1, gym: 1, ledger: 1, school: 0.5, clinic: 0.5 };
const HEROICS = ['carried a cat out of a burning kitchen', 'rescued a cake', 'found the cause: a toaster, again', 'put it out in a single cold, hard look at the hose', 'was thanked by a very wet dog'];
export const isFirefighter = n => n.job && /^Fire/.test(n.job.role) && n.alive !== false;
export const firefighters = sim => sim.npcs.filter(n => isFirefighter(n) && !n.arrested);
export const onFire = sim => sim.world.bldgs.filter(b => b.fire && !b.fire.out);

export function startFire(sim, b, cause = 'accident') {
  if (!b || (b.fire && !b.fire.out)) return null;
  b.fire = { t0: sim.t, prog: 0, dmg: 0, out: false, cause, crew: 0 };
  for (const n of sim.npcs) if (n.in === b.id) {
    if (n.isPlayer) { exitBuilding(sim); sim.alerts.push({ kind: 'fire', title: 'Fire!', text: `Fire at ${bname(sim, b.id)}. You are out on the street before you have decided to move.` }); continue; }
    n.in = null; n.x = n.px = b.front.x + 0.5; n.y = n.py = b.front.y + 0.5; n.path = []; n.plan = []; n.pi = 0; n.st = 'idle'; n.act = 'idle'; n.until = 0; n.nextDecide = sim.t + 5;
  }
  newFact(sim, { kind: 'fire', subjects: [], place: b.id, sev: 2, public: true, headline: `Fire at ${bname(sim, b.id)}${cause === 'arson' ? ', and the police do not think it was an accident' : ''}` });
  log(sim, 'fire', `Fire at ${bname(sim, b.id)}!`, [], true);
  const p = sim.player; if (isFirefighter(p)) sim.alerts.push({ kind: 'fire', title: 'The bell goes', text: `Fire at ${bname(sim, b.id)}. Your crew is on the way; so should you be.` });
  return b.fire;
}

export function fireTick(sim) {
  const crews = firefighters(sim), station = sim.world.bldgs.some(b => b.kind === 'fire');
  for (const b of onFire(sim)) {
    const F = b.fire, here = sim.npcs.filter(n => n.in === b.id && n.resp === b.id && !n.arrested).length;
    F.crew = here; F.prog += here * 9 + (station ? 2 : 6); F.dmg++;
    for (const n of crews) if (!n.isPlayer && n.resp !== b.id && n.in !== b.id) { n.resp = b.id; n.plan = [{ k: 'goto', bid: b.id, act: 'work', until: sim.t + 150, label: 'Fighting the fire', force: true }]; n.pi = 0; n.st = 'idle'; n.startNow = true; }
    if (F.prog >= 60) putOut(sim, b);
  }
}
function putOut(sim, b) {
  const F = b.fire, heavy = F.dmg > 14, z = sim.biz[b.id], rng = sim.rng; F.out = true; F.t1 = sim.t;
  for (const n of sim.npcs) if (n.resp === b.id) n.resp = null;
  if (b.kind === 'house' || b.kind === 'apts') for (const n of sim.npcs) if (n.home === b && !n.isPlayer) n.money = Math.round(n.money * (heavy ? 0.7 : 0.92));
  if (heavy && z) { z.burnt = sim.t + Math.max(2, Math.round(F.dmg / 6)) * DAY; z.level = Math.max(1, (z.level || 1) - 1); }
  const hero = sim.npcs.filter(n => isFirefighter(n) && n.in === b.id)[0];
  const text = `The fire at ${bname(sim, b.id)} is out${heavy ? ` after a long fight; it will be closed for days` : ''}.${hero ? ` ${first(hero.name)} ${rng.pick(HEROICS)}.` : ''}`;
  log(sim, 'fire', text, [], true); if (heavy) chron(sim, `A fire badly damages ${bname(sim, b.id)}.`);
  if (hero && hero.isPlayer) hero.xp = (hero.xp || 0) + 5;
}

export function fireDaily(sim) {
  const rng = sim.rng; if (!rng.chance(0.014 * sim.npcs.length / 70)) return;
  const bs = sim.world.bldgs.filter(b => WEIGHT[b.kind] && !(b.fire && !b.fire.out)), tot = bs.reduce((a, b) => a + WEIGHT[b.kind], 0); if (!tot) return;
  let r = rng.next() * tot; for (const b of bs) { r -= WEIGHT[b.kind]; if (r <= 0) { startFire(sim, b); return; } }
}
