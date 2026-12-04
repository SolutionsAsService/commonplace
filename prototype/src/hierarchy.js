// Rank inside a crew. A street gang runs associate, soldier, lieutenant, captain, boss; the Family runs soldier, capo,
// underboss, don. Respect comes from earning, winning fights and carrying out jobs; the top rung is taken, not given: a challenge
// to the boss (or the don) is a gunfight in the arena. Leaders collect from everyone below them and give orders to their people.
import { DAY, clamp, log, chron } from './state.js';
import { sideMembers, startEncounter, commandFight, recruitNow } from './guns.js';
import { zonesOf, zoneOf } from './network.js';
import { ZONES } from './data.js';

export const GANG_TIERS = ['Associate', 'Soldier', 'Lieutenant', 'Captain', 'Boss'], GANG_AT = [0, 25, 70, 150, 300];
export const FAM_TIERS = ['Soldier', 'Capo', 'Underboss', 'Don'], FAM_AT = [0, 40, 120, 300];
const hReply = (ok, text) => ({ ok, text });

export function standing(sim, p = sim.player) {
  const U = sim.under, M = sim.mafia; if (!U) return null;
  if (p.mob) { const don = M.boss === p.id; let t = 0; for (let i = 0; i < 3; i++) if ((p.resp || 0) >= FAM_AT[i]) t = i; if (don) t = 3; return { kind: 'family', tier: t, name: FAM_TIERS[t], names: FAM_TIERS, at: FAM_AT, leader: don, resp: p.resp || 0 }; }
  if (p.gang) { const g = U.gangs[p.gang - 1], boss = g && g.boss === p.id; let t = 0; for (let i = 0; i < 4; i++) if ((p.resp || 0) >= GANG_AT[i]) t = i; if (boss) t = 4; return { kind: 'gang', tier: t, name: GANG_TIERS[t], names: GANG_TIERS, at: GANG_AT, leader: boss, resp: p.resp || 0, g }; }
  return null;
}
export const addRespect = (sim, v) => { const p = sim.player; if (p.gang || p.mob) p.resp = (p.resp || 0) + v; };
export function squadOf(sim, p = sim.player) {
  const s = standing(sim, p); if (!s) return [];
  if (s.kind === 'gang') return sideMembers(sim, 'fam').filter(n => n.gang === p.gang && n !== p).slice(0, 1 + 2 * Math.max(0, s.tier - 1));
  return sideMembers(sim, 'fam').filter(n => n !== p && (n.mob || n.gang)).slice(0, 2 + 2 * s.tier);
}

export function hierarchyDaily(sim) {
  const p = sim.player, C = p.crime, U = sim.under, M = sim.mafia; if (!U || p.dead) return; const s = standing(sim, p); if (!s) return;
  if (C) { const seen = C.revSeen ?? C.rev; if (C.rev > seen) p.resp = (p.resp || 0) + (C.rev - seen) / 300; C.revSeen = C.rev; }
  p.resp = (p.resp || 0) + 0.25;
  if (!s.leader || p.arrested) return;
  let inc = 0;
  if (s.kind === 'gang') inc = squadOf(sim, p).length * 12 + Object.values(U.turf).filter(t => t.owner === 'fam').length * 18 + 10;
  else inc = 80 + sideMembers(sim, 'fam').length * 14 + Object.values(U.turf).filter(t => t.owner === 'fam').length * 25;
  p.money += inc; if (C) { C.rev += inc * 0.5; C.heat += 0.5; }
}

// orders, and the challenge for the top
export function orderAction(sim, what, id) {
  const p = sim.player, C = p.crime, U = sim.under, M = sim.mafia, s = standing(sim, p);
  if (!U) return hReply(false, 'Nobody here.'); if (!s) return hReply(false, 'You belong to nobody.'); if (p.arrested) return hReply(false, 'Not from a cell.'); if (p.age < 18) return hReply(false, 'You are a child.');
  if (sim.encounter) return hReply(false, 'Not now.');
  const need = { recruit: s.kind === 'gang' ? 2 : 1, strike: s.kind === 'gang' ? 2 : 1, collect: s.kind === 'gang' ? 2 : 1 }[what];
  if (what === 'recruit') {
    if (s.tier < need) return hReply(false, `You need to be a ${s.names[need].toLowerCase()}.`); if (p.money < 60) return hReply(false, 'It costs $60 in favours.');
    const n = recruitNow(sim, s.kind === 'gang' ? 'gang' : 'mob', s.g); if (!n) return hReply(false, 'Nobody suitable is around.'); p.money -= 60; p.resp = (p.resp || 0) + 3; return hReply(true, `${n.name} is in.`);
  }
  if (what === 'strike') {
    if (s.tier < need) return hReply(false, `You need to be a ${s.names[need].toLowerCase()}.`); if (p.money < 100) return hReply(false, 'Guns and cars cost $100.');
    const mine = squadOf(sim, p).filter(n => !n.arrested).slice(0, 4), foes = sideMembers(sim, 'rival').filter(n => !n.arrested).slice(0, 4); if (mine.length < 2) return hReply(false, 'You have too few people.'); if (!foes.length) return hReply(false, 'There is nobody to hit.');
    const z = U.turf && Object.entries(U.turf).sort((a, b) => b[1].inf.rival - a[1].inf.rival)[0][0]; p.money -= 100; const r = commandFight(sim, z, mine, foes); p.resp = (p.resp || 0) + 6; if (C) C.heat += 8; if (U.turf[z]) U.turf[z].inf.fam += 5;
    return hReply(true, `Your people hit the rival crew in ${ZONES[z].name}: ${r.dead} dead, ${r.wounded} wounded.`);
  }
  if (what === 'collect') {
    if (s.tier < need) return hReply(false, `You need to be a ${s.names[need].toLowerCase()}.`); if (p.collectedOn === Math.floor(sim.t / DAY)) return hReply(false, 'You already collected today.');
    const k = Object.values(U.turf).filter(t => t.owner === 'fam').length, amt = 40 * k + 15 * squadOf(sim, p).length; if (!amt) return hReply(false, 'The crew holds nothing to collect from.'); p.collectedOn = Math.floor(sim.t / DAY); p.money += amt; p.resp = (p.resp || 0) + 2; if (C) { C.rev += amt * 0.5; C.heat += 3; }
    return hReply(true, `Your people bring in $${amt} from the districts the crew holds.`);
  }
  if (what === 'policy') {
    if (!(s.kind === 'family' && s.leader)) return hReply(false, 'Only the don sets the Family\'s policy.'); const pol = id === 'war' ? 'war' : id === 'peace' ? 'peace' : null; if (!pol) return hReply(false, 'Peace or war?');
    U.policy = pol; return hReply(true, pol === 'war' ? 'You declare war on the rival mob. Expect more gunfire.' : 'You send word that the Family wants quiet. Shootouts become rarer.');
  }
  if (what === 'challenge') {
    if (s.leader) return hReply(false, 'You are already at the top.'); const top = s.kind === 'gang' ? 3 : 2; if (s.tier < top) return hReply(false, `Only a ${s.names[top].toLowerCase()} can challenge.`);
    if (!p.gun || p.gun.ammo < 8) return hReply(false, 'You need a gun and some ammunition.');
    const bossId = s.kind === 'gang' ? s.g.boss : M.boss, boss = sim.byId[bossId]; if (!boss || boss.alive === false) { takeOver(sim, p, s); return hReply(true, 'The chair was empty. It is yours.'); }
    const guards = (s.kind === 'gang' ? sideMembers(sim, 'fam').filter(n => n.gang === p.gang) : sideMembers(sim, 'fam').filter(n => n.mob)).filter(n => n.id !== p.id && n.id !== bossId).slice(0, 2);
    startEncounter(sim, { kind: 'challenge', title: s.kind === 'gang' ? 'The challenge' : 'The coup', text: `You go for ${boss.name}, and their people are with them.`, enemyIds: [bossId, ...guards.map(n => n.id)], takeover: { kind: s.kind, bossId }, zone: zonesOf(sim)[0], civilians: 0, noCops: true });
    return hReply(true, 'You call them out.');
  }
  return hReply(false, 'Unknown order.');
}
export function takeOver(sim, p, s) {
  const U = sim.under, M = sim.mafia; if (s.kind === 'gang') { s.g.boss = p.id; if (!s.g.ids.includes(p.id)) s.g.ids.push(p.id); chron(sim, `${p.name} takes over ${s.g.name}.`); } else { M.boss = p.id; chron(sim, `${p.name} becomes don of the Family.`); }
  p.resp = Math.max(p.resp || 0, s.kind === 'gang' ? GANG_AT[3] : FAM_AT[2]); sim.alerts.push({ kind: 'crime', title: s.kind === 'gang' ? 'The chair is yours' : 'Don', text: s.kind === 'gang' ? `You lead ${s.g.name}. Everyone below you pays you now.` : 'You are the don. The Family answers to you.' });
}
// called when a challenge fight is won
export function challengeWon(sim, enc, res) {
  const p = sim.player, s = standing(sim, p); if (!s || !enc.takeover) return;
  const boss = sim.byId[enc.takeover.bossId]; if (boss && boss.alive !== false) { boss.gang = undefined; boss.mob = undefined; boss.armed = false; if (s.kind === 'gang') s.g.ids = s.g.ids.filter(i => i !== boss.id); else sim.mafia.ids = sim.mafia.ids.filter(i => i !== boss.id); }
  takeOver(sim, p, s);
}
