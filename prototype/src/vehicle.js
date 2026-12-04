// A car for the player: buy one or steal one, drive (about three times walking speed, outdoors), park to go inside. A stolen car is
// hot for three days: the police may stop you, and a chase in a car is easier to win. Cars are drawn under the player in the world.
import { DAY, clamp, log, chron, first } from './state.js';
import { fileCase } from './court.js';
import { startChase } from './crime.js';
import { engineStart, engineStop, sfx } from './sound.js';

export const CAR_PRICE = 1400, CAR_COLORS = ['#d9402a', '#3a78c8', '#f6c91c', '#3fa59a', '#8a5a2a', '#e8e4dc', '#1c1418', '#7a4ad0'];
const vReply = (ok, text) => ({ ok, text });

export function carAction(sim, what) {
  const p = sim.player, rng = sim.rng;
  if (p.age < 16) return vReply(false, 'You are too young to drive.');
  if (p.arrested) return vReply(false, 'Not from a cell.');
  if (what === 'buy') {
    if (p.car) return vReply(false, 'You already have a car.'); if (p.money < CAR_PRICE) return vReply(false, `A used car costs $${CAR_PRICE}.`);
    p.money -= CAR_PRICE; p.car = { color: CAR_COLORS[rng.int(0, CAR_COLORS.length - 1)], stolen: false, hot: 0 }; return vReply(true, 'You buy a used car with a good radio and a bad clutch.');
  }
  if (what === 'sell') { if (!p.car) return vReply(false, 'You have no car.'); const v = Math.round(CAR_PRICE * (p.car.stolen ? 0.3 : 0.6)); p.money += v; p.car = null; p.driving = false; engineStop(); return vReply(true, `Sold for $${v}.`); }
  if (what === 'steal') {
    if (p.car) return vReply(false, 'You already have a car.'); if (p.in != null) return vReply(false, 'Be outside, on a street with parked cars.');
    const C = p.crime, odds = clamp(0.72 - (C ? C.heat / 300 : 0) + (p.fit ?? 50) / 500, 0.2, 0.9);
    if (rng.chance(odds)) { p.car = { color: CAR_COLORS[rng.int(0, CAR_COLORS.length - 1)], stolen: true, hot: sim.t + 3 * DAY }; if (C) C.heat += 8; return vReply(true, `You are in and gone (${Math.round(odds * 100)}% chance). The car is hot for three days.`); }
    if (C) { C.heat += 10; if (rng.chance(0.5)) { startChase(sim, 'stop'); return vReply(false, `The alarm goes (${Math.round(odds * 100)}% chance). Someone is looking at you.`); } } return vReply(false, `The door will not open (${Math.round(odds * 100)}% chance).`);
  }
  if (what === 'drive') {
    if (!p.car) return vReply(false, 'You have no car.'); if (p.in != null) return vReply(false, 'Go outside first.');
    p.driving = !p.driving; if (p.driving) { engineStart(); return vReply(true, 'You pull away from the kerb.'); } engineStop(); return vReply(true, 'You park.');
  }
  return vReply(false, 'Unknown action.');
}
// a stolen car that is still hot can get you stopped
export function vehicleTick(sim) {
  const p = sim.player; if (!p.driving || !p.car) return;
  if (p.in != null || p.arrested) { p.driving = false; engineStop(); return; }
  if (p.car.stolen && p.car.hot > sim.t && sim.rng.chance(0.0035) && !sim.chase && !sim.encounter) {
    if (p.crime) startChase(sim, 'stop');
    else { p.arrested = sim.t + 180; p.in = sim.world.bldgs.find(b => b.kind === 'police').id; p.path = []; p.st = 'doing'; p.act = 'held'; p.plan = []; p.until = p.arrested; p.driving = false; p.car = null; engineStop(); sim.stats.arrests++; fileCase(sim, { kind: 'criminal', title: `State v. ${p.name.split(' ').slice(1).join(' ') || p.name} (auto theft)`, charge: 'theft', def: p.id, ev: 0.9, truth: true, place: p.in }); log(sim, 'arrest', `${p.name} was arrested in a stolen car.`, [p.id], true); sim.alerts.push({ kind: 'arrest', text: 'A patrol car lit you up. The car was hot. You are arrested; the hearing is in the City tab.' }); sfx('siren'); }
  }
}
