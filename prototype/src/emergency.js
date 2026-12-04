// Fires and the fire crew. A fire starts in a house or shop (an accident, or arson), people get out, the firefighters
// run to it from wherever they are, and how quickly it goes out decides the damage. Towns without a crew burn longer.
import { DAY, dayOf, clamp, log, chron, bname, first, rel, remember } from './state.js';
import { newFact } from './social.js';
import { exitBuilding } from './player.js';
import { hurt } from './body.js';
import { die } from './family.js';

const WEIGHT = { house: 3, apts: 2, mill: 2, diner: 1, cafe: 1, bakery: 1, bar: 1, market: 1, books: 1, hardware: 1, gym: 1, ledger: 1, school: 0.5, clinic: 0.5 };
const HEROICS = ['carried a cat out of a burning kitchen', 'rescued a cake', 'found the cause: a toaster, again', 'put it out in a single cold, hard look at the hose', 'was thanked by a very wet dog'];
export const trappedIn = sim => sim.world.bldgs.filter(b => b.fire && !b.fire.out && (b.fire.trapped || []).length);
export const isFirefighter = n => n.job && /^Fire/.test(n.job.role) && n.alive !== false;
export const firefighters = sim => sim.npcs.filter(n => isFirefighter(n) && !n.arrested);
export const onFire = sim => sim.world.bldgs.filter(b => b.fire && !b.fire.out);

export function startFire(sim, b, cause = 'accident') {
  if (!b || (b.fire && !b.fire.out)) return null;
  b.fire = { t0: sim.t, prog: 0, dmg: 0, out: false, cause, crew: 0 };
  const inside = sim.npcs.filter(n => n.in === b.id && !n.isPlayer), trap = (b.kind === 'house' || b.kind === 'apts') && inside.length >= 2 && sim.rng.chance(0.4) ? sim.rng.pick(inside) : null;
  if (trap) { b.fire.trapped = [trap.id]; trap.trapped = b.id; }
  for (const n of sim.npcs) if (n.in === b.id) {
    if (n === trap) continue;
    if (n.isPlayer) { exitBuilding(sim); sim.alerts.push({ kind: 'fire', title: 'Fire!', text: `Fire at ${bname(sim, b.id)}. You are out on the street before you have decided to move.` }); continue; }
    n.in = null; n.x = n.px = b.front.x + 0.5; n.y = n.py = b.front.y + 0.5; n.path = []; n.plan = []; n.pi = 0; n.st = 'idle'; n.act = 'idle'; n.until = 0; n.nextDecide = sim.t + 5;
  }
  const ff = newFact(sim, { kind: 'fire', subjects: [], place: b.id, sev: 2, public: true, headline: `Fire at ${bname(sim, b.id)}${cause === 'arson' ? ', and the police do not think it was an accident' : ''}` });
  b.fire.fact = ff.id;
  log(sim, 'fire', `Fire at ${bname(sim, b.id)}!${trap ? ' Someone is still inside.' : ''}`, [], true);
  const p = sim.player; if (isFirefighter(p)) sim.alerts.push({ kind: 'fire', title: 'The bell goes', text: `Fire at ${bname(sim, b.id)}. Your crew is on the way; so should you be.` });
  return b.fire;
}

export function fireTick(sim) {
  const crews = firefighters(sim), station = sim.world.bldgs.some(b => b.kind === 'fire');
  for (const b of onFire(sim)) {
    const F = b.fire, here = sim.npcs.filter(n => n.in === b.id && n.resp === b.id && !n.arrested).length;
    F.crew = here; F.prog += here * 9 + (station ? 2 : 6); F.dmg++;
    for (const id of (F.trapped || []).slice()) { const t = sim.byId[id]; if (!t || t.alive === false) { F.trapped.splice(F.trapped.indexOf(id), 1); continue; } t.plan = []; t.path = []; t.pi = 0; t.act = 'idle'; t.nextDecide = sim.t + 30; if (here && sim.rng.chance(0.5)) rescued(sim, b, t, sim.npcs.find(n => n.in === b.id && n.resp === b.id)); else if (F.dmg > 12 && sim.rng.chance(0.05)) lost(sim, b, t); }
    for (const n of crews) if (!n.isPlayer && n.resp !== b.id && n.in !== b.id) { n.resp = b.id; n.plan = [{ k: 'goto', bid: b.id, act: 'work', until: sim.t + 150, label: 'Fighting the fire', force: true }]; n.pi = 0; n.st = 'idle'; n.startNow = true; }
    if (F.prog >= 60) putOut(sim, b);
  }
}
function rescued(sim, b, t, hero) {
  const F = b.fire; F.trapped.splice(F.trapped.indexOf(t.id), 1); t.trapped = 0; t.in = null; t.x = t.px = b.front.x + 0.5; t.y = t.py = b.front.y + 0.5; t.nextDecide = sim.t + 5;
  if (sim.rng.chance(0.3)) hurt(sim, t, 4, 'smoke');
  remember(sim, t, { kind: 'rescued', with: hero ? hero.id : null, place: b.id, val: 1, sig: 1, text: 'Was carried out of a fire' }); if (hero) { const r = rel(t, hero); r.aff = clamp(r.aff + 40, -100, 100); r.trust = clamp(r.trust + 30); }
  log(sim, 'fire', `${hero ? first(hero.name) : 'Someone'} carries ${first(t.name)} out of the fire at ${bname(sim, b.id)}.`, [t.id], true);
}
function lost(sim, b, t) { const F = b.fire; F.trapped.splice(F.trapped.indexOf(t.id), 1); t.trapped = 0; const name = t.name; die(sim, t); t.cause = 'fire'; log(sim, 'fire', `${name} did not make it out of the fire at ${bname(sim, b.id)}.`, [t.id], true); chron(sim, `${name} dies in a house fire.`); }
// the player rushes in: any player can try, a firefighter is better at it
export function rescueAction(sim, bid) {
  const p = sim.player, b = sim.world.bldgs[bid]; if (!b || !b.fire || b.fire.out || !(b.fire.trapped || []).length) return { ok: false, text: 'Nobody is trapped there.' };
  if (p.in != null) return { ok: false, text: 'Get outside first.' }; if (p.arrested) return { ok: false, text: 'Not from a cell.' };
  if (Math.hypot(p.x - b.front.x, p.y - b.front.y) > 8) return { ok: false, text: 'You are too far away. Get close to the fire.' };
  const t = sim.byId[b.fire.trapped[0]], odds = clamp(0.3 + ((p.fit ?? 50) / 100) * 0.45 + (isFirefighter(p) ? 0.15 : 0) + b.fire.crew * 0.05, 0.1, 0.92);
  if (sim.rng.chance(odds)) { rescued(sim, b, t, p); p.xp = (p.xp || 0) + 8; p.cred = clamp((p.cred || 40) + 4); if (!isFirefighter(p)) p.money += 0; return { ok: true, text: `You carry ${t.name} out (${Math.round(odds * 100)}% chance). Everyone says you are a hero; you say you need to sit down.` }; }
  hurt(sim, p, 6, 'burns'); return { ok: false, text: `The heat drives you back (${Math.round(odds * 100)}% chance). You are burned and ${t.name} is still inside. The crew may still get to them.` };
}
function putOut(sim, b) {
  const F = b.fire, heavy = F.dmg > 14, z = sim.biz[b.id], rng = sim.rng; F.out = true; F.t1 = sim.t;
  for (const id of (F.trapped || []).slice()) { const t = sim.byId[id]; if (t && t.alive !== false) { if (rng.chance(0.3)) lost(sim, b, t); else rescued(sim, b, t, null); } }
  for (const n of sim.npcs) if (n.resp === b.id) { n.resp = null; if (heavy && /^Fire/.test(n.job ? n.job.role : '') && rng.chance(0.12)) hurt(sim, n, 4, 'burns'); }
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
