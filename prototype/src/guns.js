// Guns, fights and factions. Who carries what, how the three crews fight each other (and who gets caught in it), how new
// people are drawn into the life, how the player joins a crew, and how the sim hands a fight to the top-down arena (or resolves
import { drawDelay } from './inventory.js';
// it without one). The war is between crews: civilians are only ever caught in the crossfire, and murders of ordinary people are rare.
import { DAY, dayOf, clamp, log, rel, remember, first, chron, bname } from './state.js';
import { newFact, learn, nearPlayer } from './social.js';
import { die } from './family.js';
import { hurt } from './body.js';
import { SAFE, mobsters, killOne } from './mafia.js';
import { zonesOf, zoneOf, liveNpc } from './network.js';
import { ZONES } from './data.js';
import { WEAPONS, autoFight } from './arena.js';
import { orderAction, challengeWon, addRespect } from './hierarchy.js';
import { sfx } from './sound.js';

export const AMMO_PACK = 24, AMMO_COST = 40;
const liveIds = (sim, ids) => ids.map(i => liveNpc(sim, i)).filter(Boolean);

// ---- who is on which side ----
export function sideMembers(sim, key) {
  const U = sim.under; if (!U) return [];
  if (key === 'fam') return [...mobsters(sim), ...U.gangs.flatMap(g => liveIds(sim, g.ids))];
  if (key === 'rival') return liveIds(sim, U.rival.ids);
  if (key === 'player') { const C = sim.player.crime; return C ? liveIds(sim, C.crew) : []; }
  return [];
}
export const zoneAt = (sim, x, y) => { let best = null, bd = 1e9; for (const b of sim.world.bldgs) { const d = Math.hypot(b.front.x - x, b.front.y - y); if (d < bd && b.zone) { bd = d; best = b.zone; } } return best; };

// ---- the player's weapons ----
export const LICENCE_FEE = 120;
export const licenceValid = (sim, p = sim.player) => !!p.licence && p.licence > sim.t;
export function gunAction(sim, what, id) {
  const p = sim.player, C = p.crime, say = (text, ok = true) => ({ ok, text }), free = sim.laws && sim.laws.guns === 'free';
  if (p.age < 18) return say('You are a child.', false); if (p.arrested) return say('Not from a cell.', false);
  if (what === 'licence') {
    if (free) return say('Nobody asks for a licence here.', true); if (licenceValid(sim, p)) return say('Your licence is still good.', false);
    const b = p.in != null ? sim.world.bldgs[p.in] : null; if (!b || (b.kind !== 'police' && b.kind !== 'hall')) return say('Apply at the police station or Town Hall.', false);
    if (p.age < 21) return say('You must be 21.', false); if (p.money < LICENCE_FEE) return say(`The fee is $${LICENCE_FEE}.`, false);
    p.money -= LICENCE_FEE; if ((p.record || 0) > 0 || (C && C.heat > 30)) return say(`Denied. ${p.record ? 'A criminal record' : 'Something about your recent activity'} does not go with a firearm. The fee is not refunded.`, false);
    p.licence = sim.t + 365 * DAY; return say('Approved: a firearms licence, good for a year.');
  }
  if (what === 'buylegal' || (what === 'buy' && free)) {
    const W = WEAPONS[id]; if (!W || !W.price) return say('No such weapon.', false);
    if (!free) { const b = p.in != null ? sim.world.bldgs[p.in] : null; if (!b || (b.kind !== 'gunshop' && b.kind !== 'hardware')) return say('Go to the gun shop (or the hardware store, in a small town).', false); if (!licenceValid(sim, p)) return say('You need a firearms licence. Apply at the police station.', false); if (id === 'smg') return say('The shop does not sell those.', false); }
    const price = Math.round(W.price * 1.15); if (p.money < price) return say(`A ${W.name.toLowerCase()} costs $${price}.`, false); if (p.gun && p.gun.kind === id) return say('You already carry one.', false);
    p.money -= price; p.gun = { kind: id, ammo: AMMO_PACK * 2, legal: true }; return say(`Bought a ${W.name.toLowerCase()} and ${AMMO_PACK * 2} rounds for $${price}. It is legal.`);
  }
  if (what === 'buy') {
    const W = WEAPONS[id]; if (!W || !W.price) return say('No such weapon.', false); if (!C) return say('You need to know the right people first. Ask around.', false);
    if (C.sup.fixer < W.need) return say(`The fixer will not sell you a ${W.name.toLowerCase()} yet (needs ${W.need}/100).`, false);
    const price = Math.round(W.price * (1 - C.sup.fixer / 300) * (p.gang ? 0.85 : 1)); if (p.money < price) return say(`A ${W.name.toLowerCase()} costs $${price}.`, false);
    if (p.gun && p.gun.kind === id) return say('You already carry one.', false);
    p.money -= price; p.gun = { kind: id, ammo: AMMO_PACK * 2, legal: false }; C.heat += 3; return say(`Bought a ${W.name.toLowerCase()} and ${AMMO_PACK * 2} rounds for $${price}.`);
  }
  if (what === 'ammo') { if (!p.gun) return say('You have no gun.', false); if (p.money < AMMO_COST) return say(`A box costs $${AMMO_COST}.`, false); if (p.gun.ammo >= 240) return say('You carry enough.', false); p.money -= AMMO_COST; p.gun.ammo += AMMO_PACK; return say(`+${AMMO_PACK} rounds.`); }
  if (what === 'drop') { if (!p.gun) return say('You carry nothing.', false); p.gun = null; return say('You throw it in the river.'); }
  return say('Unknown action.', false);
}

// ---- fights ----
export function startEncounter(sim, enc) {
  if (sim.encounter || sim.player.dead) return null;
  enc.id = (sim.encN = (sim.encN || 0) + 1); enc.t = sim.t;
  const p = sim.player, armed = p.gun && p.gun.ammo > 0;
  if (sim.manualFights && !sim.skipping) { sim.encounter = enc; return enc; }
  if (enc.kind === 'watch') return resolveWatch(sim, enc, null);
  return resolveFight(sim, enc, autoFight(sim.rng, arenaSpec(sim, enc)));
}
export function arenaSpec(sim, enc) {
  const p = sim.player, look = n => ({ skin: n.look.skin, hair: n.look.hairCol, jacket: n.look.jacket || n.look.shirt || '#888' });
  const es = (enc.enemyIds || []).map(i => liveNpc(sim, i)).filter(Boolean).map(n => ({ npcId: n.id, name: n.name, look: look(n), hp: 70 + (n.mob ? 12 : 0), skill: clamp(0.3 + (n.tr.consc < 0.5 ? 0.15 : 0) + (n.mob ? 0.15 : 0), 0.2, 0.8), gun: n.mob ? (sim.rng.chance(0.4) ? 'smg' : 'pistol') : n.crew ? 'pistol' : sim.rng.chance(0.25) ? 'shotgun' : 'pistol' }));
  const allies = (enc.allyIds || []).map(i => liveNpc(sim, i)).filter(Boolean).map(n => ({ npcId: n.id, name: n.name, look: look(n) }));
  if (enc.kind === 'watch') { const side = ids => ids.map(i => liveNpc(sim, i)).filter(Boolean).map(n => ({ npcId: n.id, name: n.name, look: look(n), hp: 70 + (n.mob ? 12 : 0), skill: clamp(0.3 + (n.mob ? 0.2 : 0) + (n.tr.consc < 0.5 ? 0.1 : 0), 0.2, 0.8), gun: n.mob ? 'smg' : n.armed ? 'shotgun' : 'pistol' })); return { spectate: true, player: { hp: 100, gun: null, ammo: 0, look: look(p), name: p.name }, sideA: side(enc.sideA), sideB: side(enc.sideB), enemies: [], allies: [], civilians: enc.civilians || 0, cops: null, seed: (sim.seed * 31 + (enc.id || 1) * 977 + sim.t) | 0, kind: 'watch', noCops: true, limit: 40 }; }
  if (enc.kind === 'yard') { const hand = p.inmate && p.inmate.shiv ? 'shiv' : 'fists'; return { player: { hp: Math.max(25, 100 - (p.hurt > sim.t ? 30 : 0)), gun: hand, ammo: 999, look: look(p), name: p.name, fit: p.fit ?? 50, crewBonus: 0 }, enemies: es.map(e => ({ ...e, gun: sim.rng.chance(0.35) ? 'shiv' : 'fists', hp: 60, skill: 0.35 })), allies: [], civilians: enc.civilians || 0, cops: null, seed: (sim.seed * 31 + (enc.id || 1) * 977 + sim.t) | 0, kind: 'yard', noCops: true }; }
  return { player: { hp: Math.max(25, 100 - (p.hurt > sim.t ? 30 : 0)), gun: p.gun && p.gun.ammo > 0 ? p.gun.kind : null, ammo: p.gun ? p.gun.ammo : 0, look: look(p), name: p.name, fit: p.fit ?? 50, draw: drawDelay(p), crewBonus: allies.length * 0.5 }, enemies: es, allies, civilians: enc.civilians || 0, cops: enc.cops || null, seed: (sim.seed * 31 + (enc.id || 1) * 977 + sim.t) | 0, kind: enc.kind, noCops: !!enc.noCops };
}
// mode 'play' carries the arena's result; 'auto' rolls it; 'flee' leaves
export function fightAction(sim, mode, res, pos) {
  const enc = sim.encounter; if (!enc) return { ok: false, text: 'There is no fight.' };
  if (pos) placeThem(sim, pos);
  if (enc.kind === 'watch') { sim.encounter = null; const wr = mode === 'play' && res ? sanitize(res, true) : null; if (wr && wr.positions) placeThem(sim, wr.positions); return resolveWatch(sim, enc, wr); }
  let r;
  if (mode === 'play' && res) r = sanitize(res); else if (mode === 'flee') r = { outcome: 'fled', hp: 100, shots: 0, hits: 0, kills: { e: 0, cop: 0, civ: 0 }, civDead: 0, civHurt: 0, dead: [], hurt: [], ammoLeft: sim.player.gun ? sim.player.gun.ammo : 0, copsKilled: 0, secs: 0 };
  else r = autoFight(sim.rng, arenaSpec(sim, enc));
  sim.encounter = null; return resolveFight(sim, enc, r);
}
function placeThem(sim, pos) {
  if (!pos || typeof pos !== 'object') return; const w = sim.world;
  for (const k of Object.keys(pos).slice(0, 24)) { const n = sim.byId[+k], v = pos[k]; if (!n || n.alive === false || !Array.isArray(v)) continue; const x = +v[0], y = +v[1];
    if (v.length === 3) { const b = sim.world.bldgs[+v[2]]; if (!b || !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > 9 || y > 7) continue; n.in = b.id; n.ix = n.pix = x; n.iy = n.piy = y; n.x = n.px = b.front.x + 0.5; n.y = n.py = b.front.y + 0.5; n.path = []; n.plan = []; n.pi = 0; n.st = 'idle'; n.nextDecide = sim.t + 3; continue; } if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > w.W || y > w.H) continue; n.x = n.px = x; n.y = n.py = y; n.in = null; n.path = []; n.plan = []; n.pi = 0; n.st = 'idle'; n.nextDecide = sim.t + 3; }
}
function sanitize(r, watch) {
  const ids = a => (Array.isArray(a) ? a : []).map(Number).filter(Number.isFinite).slice(0, 12); const n = (x, a, b) => Math.max(a, Math.min(b, Math.round(+x || 0))); return { outcome: watch ? 'watched' : ['won', 'down', 'fled'].includes(r.outcome) ? r.outcome : 'fled', hp: n(r.hp, 0, 100), shots: n(r.shots, 0, 999), hits: n(r.hits, 0, 999), kills: { e: n(r.kills && r.kills.e, 0, 12), cop: n(r.kills && r.kills.cop, 0, 6), civ: n(r.kills && r.kills.civ, 0, 12) }, civDead: n(r.civDead, 0, 12), civHurt: n(r.civHurt, 0, 12), civDeadIds: ids(r.civDeadIds), civHurtIds: ids(r.civHurtIds), positions: r.positions && typeof r.positions === 'object' ? r.positions : null, dead: (r.dead || []).map(Number).filter(Number.isFinite).slice(0, 12), hurt: (r.hurt || []).map(Number).filter(Number.isFinite).slice(0, 12), ammoLeft: n(r.ammoLeft, 0, 999), copsKilled: n(r.copsKilled, 0, 6), secs: n(r.secs, 0, 300) }; }

export function resolveFight(sim, enc, res) {   // eslint-disable-line
  const p = sim.player, C = p.crime, rng = sim.rng; let text = '';
  if (res && res.positions) placeThem(sim, res.positions);
  if (p.gun && enc.kind !== 'yard') p.gun.ammo = Math.min(p.gun.ammo, res.ammoLeft ?? p.gun.ammo);
  const killers = liveIds(sim, enc.enemyIds || []);
  if (enc.kind === 'yard') { res = { ...res, hurt: [...(res.hurt || []), ...(res.dead || [])], dead: [], civDead: 0, civDeadIds: [], copsKilled: 0 }; }
  for (const id of res.dead || []) { const n = sim.byId[id]; if (n && n.alive !== false && !n.isPlayer) { killShot(sim, n, p, 'shot dead in a gunfight', false); } }
  for (const id of res.hurt || []) { const n = sim.byId[id]; if (n && n.alive !== false && !n.isPlayer) hurt(sim, n, rng.int(4, 9), 'a gunfight'); }
  let civs = 0;
  if ((res.civDeadIds && res.civDeadIds.length) || (res.civHurtIds && res.civHurtIds.length)) {
    for (const id of res.civDeadIds || []) { const v = sim.byId[id]; if (v && v.alive !== false && !v.isPlayer) { civs++; const nm = v.name; killShot(sim, v, p, 'caught in the crossfire', true); log(sim, 'murder', `${nm} was killed by a stray bullet.`, [v.id], true); } }
    for (const id of res.civHurtIds || []) { const v = sim.byId[id]; if (v && v.alive !== false && !v.isPlayer) { hurt(sim, v, rng.int(3, 7), 'a stray bullet'); log(sim, 'fight', `${v.name} was hit by a stray bullet.`, [v.id], nearPlayer(sim, v)); } }
  } else civs = collateral(sim, enc.zone, res.civDead || 0, res.civHurt || 0, p, killers[0] || null, true);
  const kills = (res.dead || []).length, cash = kills * 90;
  if (res.outcome === 'won' && (p.gang || p.mob)) addRespect(sim, 5 + kills * 2);
  if (enc.stashBid != null && C && res.outcome !== 'won') C.stash[enc.stashBid] = Math.floor((C.stash[enc.stashBid] || 0) * 0.3);
  if (res.copsKilled) { const cops = sim.npcs.filter(o => o.job && sim.world.bldgs[o.job.bid].kind === 'police' && o.job.role === 'Officer' && o.alive !== false); for (let i = 0; i < Math.min(res.copsKilled, cops.length); i++) { killShot(sim, cops[i], p, 'shot dead by a fugitive', true); } if (C) { C.heat = 100; C.stand.police = clamp(C.stand.police - 40, -100, 100); } chron(sim, `${p.name} kills a police officer.`); }
  if (enc.kind === 'yard' && p.inmate) { const I = p.inmate; if (res.outcome === 'won') { I.resp += 10; I.behave = clamp(I.behave - 12, 0, 100); text = 'You hold your own in the yard. Word gets round, and the guards write it down.'; } else { hurt(sim, p, 6, 'a beating in the yard'); I.resp = Math.max(0, I.resp - 5); I.behave = clamp(I.behave - 6, 0, 100); text = 'You take a beating in the yard and wake up in the infirmary.'; } log(sim, 'fight', text, [], true); sim.lastFight = { id: enc.id, kind: 'yard', outcome: res.outcome, text }; sim.stats.fights = (sim.stats.fights || 0) + 1; if (!p.dead) sim.alerts.push({ kind: 'fight', title: res.outcome === 'won' ? 'The yard' : 'The infirmary', text }); return { ok: true, text, outcome: res.outcome }; }
  if (res.outcome === 'won') {
    p.money += cash; if (C) { C.heat += 10 + kills * 4; C.stand.town = clamp(C.stand.town - civs * 6, -100, 100); if (enc.zone && sim.under.turf[enc.zone] && ['turf', 'crossfire', 'raid', 'defend'].includes(enc.kind)) sim.under.turf[enc.zone].inf.player += 6 + kills * 2; if (enc.kind === 'ambush') C.stand.fam = clamp(C.stand.fam + (C.hostile ? 0 : 4), -100, 100); if (enc.loot) { C.stock += enc.loot; } }
    if (enc.kind === 'hijack' && enc.cargo && C) C.stock += enc.cargo;
    if (enc.kind === 'challenge') challengeWon(sim, enc, res);
    text = `You win the fight${kills ? `, ${kills} down` : ''}${cash ? `, $${cash} off the bodies` : ''}${enc.loot ? `, ${enc.loot} units of stock taken` : ''}.`;
  } else if (res.outcome === 'down') {
    const deadly = ['ambush', 'hijack', 'raid', 'defend', 'turf', 'crossfire', 'challenge', 'stash', 'homeowner'].includes(enc.kind) && rng.chance(0.55);
    if (enc.kind === 'cops') { text = 'You go down. The police take you in.'; if (C) bustFromFight(sim, p, C); else hurt(sim, p, 8, 'a gunfight'); }
    else if (deadly) { p.dead = true; sim.succession = { t: sim.t }; chron(sim, `${p.name} is shot dead.`); sim.alerts.push({ kind: 'succession', title: 'A life ends', text: `${p.name} was shot in a gunfight. ${enc.title}.` }); text = 'You are dead.'; }
    else { hurt(sim, p, 12, 'a gunshot'); p.money = Math.round(p.money * 0.7); if (C) { C.stock = Math.floor(C.stock * 0.5); } text = 'You go down, and wake up in the clinic with fewer things in your pockets.'; }
  } else {
    if (C) { C.stock = Math.floor(C.stock * 0.6); C.heat += 8; } if (enc.kind === 'cops' && C) { C.heat += 20; } text = 'You get away, mostly. Some of what you were carrying does not.';
  }
  if (enc.kind === 'hijack' && res.outcome !== 'won') text += ' The cargo is gone.';
  if (enc.stashBid != null && res.outcome !== 'won') text += ' Most of the stash is gone.';
  if (enc.kind === 'challenge' && res.outcome !== 'won') { p.resp = Math.max(0, (p.resp || 0) - 30); text += ' You lose standing.'; }
  log(sim, 'fight', text, [], true); sim.stats.fights = (sim.stats.fights || 0) + 1;
  if (!p.dead) sim.alerts.push({ kind: 'fight', title: res.outcome === 'won' ? 'Survived' : res.outcome === 'fled' ? 'Got away' : 'Down', text });
  sim.lastFight = { id: enc.id, kind: enc.kind, outcome: res.outcome, text }; return { ok: true, text, outcome: res.outcome };
}
function bustFromFight(sim, p, C) { C.stock = 0; p.arrested = sim.t + 6 * 60; p.in = sim.world.bldgs.find(b => b.kind === 'police').id; p.path = []; p.st = 'doing'; p.act = 'held'; p.plan = []; p.until = p.arrested; sim.stats.arrests++; }

// someone shot dead: a body, a witness or two, and a case that goes cold
export function killShot(sim, v, killer, how, blame) {
  if (!v || v.alive === false || v.isPlayer) return;
  const M = sim.mafia, name = v.name, kl = killer && !killer.isPlayer ? killer : null;
  if (M && kl) killOne(sim, M, v, kl, 'war'); else { const f = newFact(sim, { kind: 'murder', subjects: [v.id], place: v.home.id, sev: 3, public: true, present: [] }); if (killer) f.killer = blame ? killer.id : null; die(sim, v); v.cause = 'shot'; for (const x of sim.facts) if (x.kind === 'death' && x.subjects[0] === v.id) x.published = true; if (blame) sim.cases.push({ id: sim.cases.length, fact: f.id, open: true, ev: {}, interviewed: [], leads: [], opened: sim.t, arrested: null, reporter: null, murder: true }); log(sim, 'murder', `${name} was shot dead.`, [v.id], true); chron(sim, `${name} is shot dead.`); }
}
// the people who are in the wrong street: mostly hurt, rarely killed
export function collateral(sim, zone, dead, hurtN, shooter, culprit, fromPlayer) {
  const rng = sim.rng, pool = sim.npcs.filter(n => !n.isPlayer && !n.arrested && n.in == null && !n.mob && !n.gang && !n.crew && n.age >= 6 && (!zone || zoneOf(n) === zone)); let k = 0;
  const pick = () => pool.length ? pool.splice(rng.int(0, pool.length - 1), 1)[0] : null;
  for (let i = 0; i < dead; i++) { const v = pick(); if (!v) break; k++; const name = v.name; killShot(sim, v, shooter, 'caught in the crossfire', !!fromPlayer && shooter && shooter.isPlayer); log(sim, 'murder', `${name} was killed by a stray bullet.`, [v.id], true); }
  for (let i = 0; i < hurtN; i++) { const v = pick(); if (!v) break; hurt(sim, v, rng.int(3, 7), 'a stray bullet'); log(sim, 'fight', `${v.name} was hit by a stray bullet.`, [v.id], nearPlayer(sim, v)); }
  return k;
}

// ---- the crews fight each other ----
// The fight itself, as a roll: who goes down on each side.
function fightRoll(sim, pa, pb) {
  const rng = sim.rng, hp = new Map([...pa, ...pb].map(n => [n.id, 100]));
  for (let r = 0; r < 7; r++) {
    const la = pa.filter(n => hp.get(n.id) > 0), lb = pb.filter(n => hp.get(n.id) > 0); if (!la.length || !lb.length) break;
    for (const [from, to] of [[la, lb], [lb, la]]) for (const s of from) { const t = rng.pick(to.filter(n => hp.get(n.id) > 0)); if (t && rng.chance(0.3)) hp.set(t.id, hp.get(t.id) - rng.int(22, 48)); }
  }
  return { down: [...pa, ...pb].filter(n => hp.get(n.id) <= 0).map(n => n.id), hurt: [...pa, ...pb].filter(n => hp.get(n.id) > 0 && hp.get(n.id) < 100).map(n => n.id), bystanders: { dead: rng.chance(0.06) ? 1 : 0, hurt: rng.chance(0.3) ? rng.int(1, 2) : 0 } };
}
// what happened, put into the world: wounds, a death now and then, a bystander, a line in the log
function applyFight(sim, zone, pa, pb, out) {
  const rng = sim.rng, M = sim.mafia, U = sim.under; let dead = 0, wounded = 0;
  const alive = side => side.filter(n => !out.down.includes(n.id));
  for (const id of out.down) { const v = sim.byId[id]; if (!v || v.alive === false) continue; const mine = pa.some(n => n.id === id) ? pa : pb, other = mine === pa ? pb : pa, kl = alive(other)[0] || other[0]; if (rng.chance(0.45) && M && kl) { killOne(sim, M, v, kl, 'war'); dead++; } else { hurt(sim, v, rng.int(4, 10), 'a shooting'); wounded++; } }
  for (const id of out.hurt) { const n = sim.byId[id]; if (n && n.alive !== false) hurt(sim, n, rng.int(2, 5), 'a shooting'); }
  const by = collateral(sim, zone, out.bystanders.dead, out.bystanders.hurt, null, pa[0], false);
  U.war += 0.4; sim.stats.shootouts = (sim.stats.shootouts || 0) + 1;
  const name = ZONES[zone] ? ZONES[zone].name : 'town';
  log(sim, 'turf', `Gunfire in ${name}: ${dead} dead, ${wounded} wounded${by ? ', and a bystander among them' : ''}.`, [], true); if (dead) chron(sim, `A shootout in ${name} leaves ${dead} dead.`);
  return { dead, wounded, by };
}
export function factionFight(sim, zone, a, b) {
  const rng = sim.rng, p = sim.player, A = sideMembers(sim, a).filter(n => !n.arrested), B = sideMembers(sim, b).filter(n => !n.arrested);
  if (!A.length || !B.length) return false; const pa = A.sort(() => rng.next() - 0.5).slice(0, 4), pb = B.sort(() => rng.next() - 0.5).slice(0, 4), name = ZONES[zone] ? ZONES[zone].name : 'town';
  const near = !p.dead && !p.arrested && p.in == null && !sim.encounter && zoneAt(sim, p.x, p.y) === zone, roll = rng.next();
  if (near && roll < 0.3) {                                                  // you are in the street: in the crossfire, or close
    const foes = (a === 'player' ? pb : pa).slice(0, 3);
    applyFight(sim, zone, pa, pb, fightRoll(sim, pa, pb));
    startEncounter(sim, { kind: 'crossfire', title: 'Caught in the crossfire', text: `Shots in ${name}, and you are in the street.`, enemyIds: foes.map(n => n.id), civilians: 3, zone }); return true;
  }
  if (near && roll < 0.8) { startEncounter(sim, { kind: 'watch', title: `Shots in ${name}`, text: 'Two crews are at it down the street. You can watch, or keep your head down.', sideA: pa.map(n => n.id), sideB: pb.map(n => n.id), zone, civilians: 3 }); return true; }
  applyFight(sim, zone, pa, pb, fightRoll(sim, pa, pb)); return true;
}
// a fight you watched (or skipped): the arena's result decides who fell, otherwise it is rolled
function resolveWatch(sim, enc, res) {
  const rng = sim.rng, pa = enc.sideA.map(i => liveNpc(sim, i)).filter(Boolean), pb = enc.sideB.map(i => liveNpc(sim, i)).filter(Boolean); if (!pa.length || !pb.length) return { ok: true, text: 'It was over before you looked.' };
  let out;
  if (res && res.outcome === 'watched') out = { down: (res.dead || []).filter(id => pa.concat(pb).some(n => n.id === id)), hurt: (res.hurt || []).filter(id => pa.concat(pb).some(n => n.id === id)), bystanders: { dead: res.civDead || 0, hurt: res.civHurt || 0 } };
  else out = fightRoll(sim, pa, pb);
  const r = applyFight(sim, enc.zone, pa, pb, out); const text = `${r.dead} dead, ${r.wounded} wounded${r.by ? ', and a bystander too' : ''}.`;
  sim.lastFight = { id: enc.id, kind: 'watch', outcome: 'watched', text }; return { ok: true, text, outcome: 'watched' };
}

// ---- drawing new people in ----
export function commandFight(sim, zone, mine, foes) { const out = fightRoll(sim, mine, foes), r = applyFight(sim, zone, mine, foes, out); return { dead: r.dead, wounded: r.wounded }; }
// one person drawn in at once (an order from a leader)
export function recruitNow(sim, side, g) {
  const U = sim.under, M = sim.mafia, rng = sim.rng, p = sim.player; if (!U || !M) return null;
  const mem = side === 'gang' ? liveIds(sim, g.ids) : mobsters(sim);
  const pool = sim.npcs.filter(n => !n.isPlayer && !n.cast && n.age >= 16 && n.age <= 40 && !n.gang && !n.crew && !n.mob && !(n.job && SAFE.has(n.job.role)) && !n.arrested && n.home !== p.home);
  const sc = n => n.tr.impulse * 1.2 - n.tr.consc + (n.money < 80 ? 0.6 : 0) + (!n.job ? 0.5 : 0) + rng.next() * 0.3, c = pool.map(n => ({ n, s: sc(n) })).sort((a, b) => b.s - a.s)[0]; if (!c) return null; const n = c.n;
  if (side === 'gang') { n.gang = U.gangs.indexOf(g) + 1; n.look = { ...n.look, hat: 'bandana', hatCol: g.color }; g.ids.push(n.id); } else { n.mob = 'soldier'; M.ids.push(n.id); }
  n.armed = true; n.recruited = sim.t; sim.stats.recruits = (sim.stats.recruits || 0) + 1; return n;
}
export function recruitDaily(sim) {
  const U = sim.under, M = sim.mafia, rng = sim.rng, p = sim.player; if (!U || !M) return;
  const pool = () => sim.npcs.filter(n => !n.isPlayer && !n.cast && n.age >= 16 && n.age <= 38 && !n.gang && !n.crew && !n.mob && !(n.job && SAFE.has(n.job.role)) && !n.arrested && n.home !== p.home);
  const drawIn = (n, side, g) => {
    if (side === 'gang') { n.gang = U.gangs.indexOf(g) + 1; n.look = { ...n.look, hat: 'bandana', hatCol: g.color }; g.ids.push(n.id); } else if (side === 'rival') { n.crew = 'rival'; U.rival.ids.push(n.id); } else { n.mob = 'soldier'; M.ids.push(n.id); }
    n.armed = true; n.recruited = sim.t;
    for (const m of (n.hh || [])) if (m !== n) { const r = rel(m, n); r.aff = clamp(r.aff - 6, -100, 100); remember(sim, m, { kind: 'worry', with: n.id, place: null, val: -0.4, sig: 0.5, text: `${first(n.name)} has fallen in with a bad crowd` }); }
    const known = rel(p, n, false); log(sim, 'crime', `${n.name} has started running with ${side === 'gang' ? g.name : side === 'rival' ? 'a crew from out of town' : 'some very well-dressed men'}.`, [n.id], !!(known && known.aff > 15) || nearPlayer(sim, n));
    sim.stats.recruits = (sim.stats.recruits || 0) + 1;
  };
  const score = (n, mem) => n.tr.impulse * 1.2 - n.tr.consc + (n.money < 80 ? 0.6 : 0) + (!n.job ? 0.5 : 0) + (n.user ? 0.4 : 0) + mem.filter(m => (rel(n, m, false) || { aff: 0 }).aff > 30).length * 0.6 + rng.next() * 0.3;
  const want = [['gang', 0, 5], ['gang', 1, 5], ['rival', 0, 5]];
  for (const [side, gi, target] of want) {
    const g = side === 'gang' ? U.gangs[gi] : null, ids = side === 'gang' ? g && g.ids : U.rival.ids; if (!ids) continue; const mem = liveIds(sim, ids);
    if ((mem.length < target && rng.chance(side === 'rival' ? 0.16 : 0.09)) || (mem.length < target + 2 && rng.chance(0.006))) { const c = pool().map(n => ({ n, s: score(n, mem) })).sort((a, b) => b.s - a.s)[0]; if (c && c.s > -0.2) { drawIn(c.n, side, g); if (!mem.length) { if (side === 'rival') U.rival.boss = c.n.id; else g.boss = c.n.id; } } }
  }
  const made = mobsters(sim); if (made.length < 4 && rng.chance(0.03)) { const g = rng.pick(U.gangs); const cand = g && liveIds(sim, g.ids).find(n => n.id !== g.boss); if (cand) { g.ids = g.ids.filter(i => i !== cand.id); cand.gang = undefined; cand.mob = 'soldier'; cand.look = { ...cand.look, hat: 'none' }; M.ids.push(cand.id); log(sim, 'crime', `${cand.name} has been seen in better clothes lately.`, [cand.id], nearPlayer(sim, cand)); } }
  else if (made.length < 4 && rng.chance(0.02)) { const c = pool().sort((a, b) => score(b, made) - score(a, made))[0]; if (c) drawIn(c, 'mob'); }
}
// the player joins: a street gang, or (when trusted) the Family itself
export function crewAction(sim, what, id) {
  const p = sim.player, C = p.crime, U = sim.under, say = (text, ok = true) => ({ ok, text });
  if (!U) return say('Nobody here.', false); if (p.age < 18) return say('You are a child.', false); if (p.arrested) return say('Not from a cell.', false);
  if (what === 'order') { const [w, a] = String(id || '').split(':'); return orderAction(sim, w, a); }
  if (what === 'joingang') {
    if (p.gang || p.mob) return say('You already belong to someone.', false); const g = U.gangs[+id - 1]; if (!g) return say('No such crew.', false);
    if (!C) p.crime = { rank: 1, stock: 0, rev: 0, heat: 0, crew: [], dealers: {}, stand: { fam: 0, rival: 0, police: 0, town: 0 }, sup: { fixer: 0, smuggler: 0, chemist: 0 }, loans: [], den: false, bribe: 0, sting: null, job: null, lab: 0, q: 1, hostile: false, ships: [], stash: {} };
    p.gang = +id; p.crime.revSeen = p.crime.rev; p.look = { ...p.look, hat: 'bandana', hatCol: g.color }; p.crime.stand.fam += 12; p.crime.sup.fixer = Math.max(p.crime.sup.fixer, 12); chron(sim, `${p.name} joins ${g.name}.`);
    return say(`You are one of ${g.name} now. Tribute goes up, and so does protection. The leader will ask for things.`);
  }
  if (what === 'joinfamily') {
    if (p.mob) return say('You are already in.', false); if (!C || C.rank < 3 || C.stand.fam < 40) return say('The Family has not asked. It asks people it trusts: rank 3 and a standing of 40.', false);
    if (p.gang) { p.gang = 0; } p.mob = 'soldier'; U.sponsor = sim.mafia.boss; sim.mafia.ids.push(p.id); C.hostile = false; C.stand.fam = Math.max(C.stand.fam, 50); chron(sim, `${p.name} is made.`);
    return say('You kiss a ring, or something like it. You are in the Family. No more tribute; the Family can ask anything of you.');
  }
  if (what === 'leave') {
    if (!p.gang && !p.mob) return say('You are in nothing.', false); const was = p.mob ? 'the Family' : 'the gang'; if (p.mob) { sim.mafia.ids = sim.mafia.ids.filter(i => i !== p.id); p.mob = 0; C && (C.stand.fam = clamp(C.stand.fam - 40, -100, 100)); } p.gang = 0; p.look = { ...p.look, hat: 'none' }; hurt(sim, p, 8, 'a farewell beating'); if (C) C.stand.fam = clamp(C.stand.fam - 15, -100, 100);
    return say(`You leave ${was}. They remind you of what that costs.`);
  }
  return say('Unknown action.', false);
}
// a member is called to defend the crew's ground now and then
export function musterDaily(sim) {
  const p = sim.player, U = sim.under, rng = sim.rng; if (!U || p.dead || p.arrested || sim.encounter || !(p.gang || p.mob) || !rng.chance(0.045)) return;
  const zs = Object.entries(U.turf).filter(([, T]) => T.owner === 'fam'), z = zs.length ? rng.pick(zs)[0] : rng.pick(zonesOf(sim)), foes = sideMembers(sim, 'rival').filter(n => !n.arrested).slice(0, 3); if (!foes.length) return;
  const mates = sideMembers(sim, 'fam').filter(n => n !== p && !n.arrested).slice(0, 2);
  startEncounter(sim, { kind: 'defend', title: 'The crew is called', text: `The rival crew is pushing into ${ZONES[z].name}. Your crew wants you there.`, enemyIds: foes.map(n => n.id), allyIds: mates.map(n => n.id), zone: z, civilians: 2 });
}
