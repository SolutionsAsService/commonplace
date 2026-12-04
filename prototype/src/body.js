// Bodies and health, kept light: fitness drifts down, the gym and some jobs push it up, it shows as muscle on the sprite,
// helps health and lifespan, and now and then someone catches a cold. No chores: a cold passes by itself, the clinic is a shortcut.
import { DAY, clamp, log } from './state.js';

export const GYM_FEE = 12, DOCTOR_FEE = 25;
export const muscleOf = fit => Math.round(clamp((fit - 58) / 36, 0, 1) * 5) / 5;
export const healthOf = (sim, n) => Math.round(clamp(55 + (n.needs.hunger + n.needs.energy + n.needs.hygiene) / 3 * 0.45 - (n.needs.hunger < 15 ? 25 : 0) + ((n.fit ?? 50) - 50) * 0.3 - (n.ill && n.ill > sim.t ? 25 : 0) - (n.hurt && n.hurt > sim.t ? 20 : 0), 0, 100));
export const isHurt = (sim, n) => !!n.hurt && n.hurt > sim.t;
export function hurt(sim, n, days, how) {
  n.hurt = Math.max(n.hurt || 0, sim.t + days * DAY);
  if (n.isPlayer) sim.alerts.push({ kind: 'hurt', title: 'Hurt', text: `You are hurt (${how}). It heals in about ${days} days, or the clinic will patch you up for $${DOCTOR_FEE}.` });
}
export const ageFactor = n => Math.exp(-((n.fit ?? 50) - 50) / 70);   // multiplies the death hazard: fit people live a little longer

// Fitness changes the sprite: a new look object (the sprite cache keys on the object) with more muscle and a little more width.
export function setFit(n, v) {
  n.fit = clamp(v); if (n.age < 16) return;
  const m = muscleOf(n.fit), L = n.look;
  if ((L.muscle || 0) !== m) { const bw = L.bw ?? L.wide ?? 1; n.look = { ...L, bw, muscle: m, wide: bw + 0.12 * m }; }
}
export function initFit(sim) {
  for (const n of sim.npcs) {
    const r = n.job ? n.job.role : '';
    let f = 36 + (n.id * 47 % 36) - Math.max(0, n.age - 48) * 0.7;
    if (n.age < 16) f = 55; if (n.isPlayer) f = 50 + 40 * (n.look.muscle || 0);
    if (r === 'Firefighter') f = 90; else if (r === 'Fire chief') f = 80; else if (r === 'Officer' || r === 'Chief') f = Math.max(f, 62);
    setFit(n, clamp(f, 5, 98));
  }
}

export function bodyDaily(sim) {
  const rng = sim.rng, clinic = sim.world.bldgs.find(b => b.kind === 'clinic');
  for (const n of sim.npcs) {
    const r = n.job ? n.job.role : '', duty = r === 'Firefighter' || r === 'Fire chief' ? 0.2 : r === 'Officer' ? 0.04 : 0;
    setFit(n, (n.fit ?? 50) - 0.12 + duty);
    if (n.ill && sim.t >= n.ill) n.ill = 0; if (n.hurt && sim.t >= n.hurt) n.hurt = 0;
    if (n.isPlayer && n.age < 16) n.money += 3;                                              // pocket money
    if (n.hurt && !n.isPlayer && clinic && n.money >= DOCTOR_FEE && rng.chance(0.3)) { n.hurt = 0; n.money -= DOCTOR_FEE; sim.biz[clinic.id].rev += DOCTOR_FEE; }
    if (!n.ill && n.age >= 3 && rng.chance(0.011 * (1.5 - (n.fit ?? 50) / 100))) {
      n.ill = sim.t + 3 * DAY;
      if (n.isPlayer) sim.alerts.push({ kind: 'ill', title: 'Under the weather', text: `You have caught a cold. It passes in a few days, or the clinic will sort you out for $${DOCTOR_FEE}.` });
    } else if (n.ill && !n.isPlayer && clinic && n.money >= DOCTOR_FEE && rng.chance(0.4)) { n.ill = 0; n.money -= DOCTOR_FEE; sim.biz[clinic.id].rev += DOCTOR_FEE; }
  }
}

// ---- the player's side ----
export function bodyAction(sim, what) {
  const p = sim.player, b = p.in != null ? sim.world.bldgs[p.in] : null, say = (text, ok = true) => { log(sim, 'act', text, [], true); return { text, ok }; };
  if (what === 'workout') {
    if (!b || b.kind !== 'gym') return say('Go to the gym.', false);
    if (p.ill > sim.t || p.hurt > sim.t) return say('You are in no state to lift anything.', false);
    if (p.money < GYM_FEE) return say('Not enough cash for a day pass.', false);
    if (p.needs.energy < 25) return say('Too tired. The weights will still be there.', false);
    p.money -= GYM_FEE; sim.biz[b.id].rev += GYM_FEE; sim.biz[b.id].today += GYM_FEE;
    p.act = 'workout'; p.st = 'doing'; p.actStart = sim.t; p.until = sim.t + 50;
    return say(['You lift things and put them down, and feel briefly invincible.', 'You run in place next to a man who runs in place harder.', 'You do one pull-up. Nobody needs to know it was one.'][sim.t % 3]);
  }
  if (what === 'doctor') {
    if (!b || b.kind !== 'clinic') return say('Go to the clinic.', false);
    if (!(p.ill > sim.t) && !(p.hurt > sim.t)) return say('The doctor says you are fine and to stop checking.', false);
    if (p.money < DOCTOR_FEE) return say(`A visit costs $${DOCTOR_FEE}.`, false);
    p.money -= DOCTOR_FEE; sim.biz[b.id].rev += DOCTOR_FEE; p.ill = 0; p.hurt = 0;
    return say('The doctor prescribes rest, fluids and not reading the comments. You feel better.');
  }
  return { text: 'Unknown action.', ok: false };
}
