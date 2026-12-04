// Guns, fights and factions. Who carries what, how the three crews fight each other (and who gets caught in it), how new
// people are drawn into the life, how the player joins a crew, and how the sim hands a fight to the top-down arena (or resolves
// it without one). The war is between crews: civilians are only ever caught in the crossfire, and murders of ordinary people are rare.
import { DAY, dayOf, clamp, log, rel, remember, first, chron, bname } from './state.js';
import { newFact, learn, nearPlayer } from './social.js';
import { die } from './family.js';
import { hurt } from './body.js';
import { SAFE, mobsters, killOne } from './mafia.js';
import { zonesOf, zoneOf, liveNpc } from './network.js';
import { ZONES } from './data.js';
import { WEAPONS, autoFight } from './arena.js';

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
export function gunAction(sim, what, id) {
  const p = sim.player, C = p.crime, say = (text, ok = true) => ({ ok, text });
  if (p.age < 18) return say('You are a child.', false); if (p.arrested) return say('Not from a cell.', false);
  if (what === 'buy') {
    const W = WEAPONS[id]; if (!W) return say('No such weapon.', false); if (!C) return say('You need to know the right people first. Ask around.', false);
    if (C.sup.fixer < W.need) return say(`The fixer will not sell you a ${W.name.toLowerCase()} yet (needs ${W.need}/100).`, false);
    const price = Math.round(W.price * (1 - C.sup.fixer / 300) * (p.gang ? 0.85 : 1)); if (p.money < price) return say(`A ${W.name.toLowerCase()} costs $${price}.`, false);
    if (p.gun && p.gun.kind === id) return say('You already carry one.', false);
    p.money -= price; p.gun = { kind: id, ammo: AMMO_PACK * 2 }; C.heat += 3; return say(`Bought a ${W.name.toLowerCase()} and ${AMMO_PACK * 2} rounds for $${price}.`);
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
  return resolveFight(sim, enc, autoFight(sim.rng, arenaSpec(sim, enc)));
}
export function arenaSpec(sim, enc) {
  const p = sim.player, look = n => ({ skin: n.look.skin, hair: n.look.hairCol, jacket: n.look.jacket || n.look.shirt || '#888' });
  const es = (enc.enemyIds || []).map(i => liveNpc(sim, i)).filter(Boolean).map(n => ({ npcId: n.id, name: n.name, look: look(n), hp: 70 + (n.mob ? 12 : 0), skill: clamp(0.3 + (n.tr.consc < 0.5 ? 0.15 : 0) + (n.mob ? 0.15 : 0), 0.2, 0.8), gun: n.mob ? (sim.rng.chance(0.4) ? 'smg' : 'pistol') : n.crew ? 'pistol' : sim.rng.chance(0.25) ? 'shotgun' : 'pistol' }));
  const allies = (enc.allyIds || []).map(i => liveNpc(sim, i)).filter(Boolean).map(n => ({ npcId: n.id, name: n.name, look: look(n) }));
  return { player: { hp: Math.max(25, 100 - (p.hurt > sim.t ? 30 : 0)), gun: p.gun && p.gun.ammo > 0 ? p.gun.kind : null, ammo: p.gun ? p.gun.ammo : 0, look: look(p), name: p.name, fit: p.fit ?? 50, crewBonus: allies.length * 0.5 }, enemies: es, allies, civilians: enc.civilians || 0, cops: enc.cops || null, seed: (sim.seed * 31 + (enc.id || 1) * 977 + sim.t) | 0, kind: enc.kind, noCops: !!enc.noCops };
}
// mode 'play' carries the arena's result; 'auto' rolls it; 'flee' leaves
export function fightAction(sim, mode, res) {
  const enc = sim.encounter; if (!enc) return { ok: false, text: 'There is no fight.' };
  let r;
  if (mode === 'play' && res) r = sanitize(res); else if (mode === 'flee') r = { outcome: 'fled', hp: 100, shots: 0, hits: 0, kills: { e: 0, cop: 0, civ: 0 }, civDead: 0, civHurt: 0, dead: [], hurt: [], ammoLeft: sim.player.gun ? sim.player.gun.ammo : 0, copsKilled: 0, secs: 0 };
  else r = autoFight(sim.rng, arenaSpec(sim, enc));
  sim.encounter = null; return resolveFight(sim, enc, r);
}
function sanitize(r) { const n = (x, a, b) => Math.max(a, Math.min(b, Math.round(+x || 0))); return { outcome: ['won', 'down', 'fled'].includes(r.outcome) ? r.outcome : 'fled', hp: n(r.hp, 0, 100), shots: n(r.shots, 0, 999), hits: n(r.hits, 0, 999), kills: { e: n(r.kills && r.kills.e, 0, 12), cop: n(r.kills && r.kills.cop, 0, 6), civ: n(r.kills && r.kills.civ, 0, 12) }, civDead: n(r.civDead, 0, 12), civHurt: n(r.civHurt, 0, 12), dead: (r.dead || []).map(Number).filter(Number.isFinite).slice(0, 12), hurt: (r.hurt || []).map(Number).filter(Number.isFinite).slice(0, 12), ammoLeft: n(r.ammoLeft, 0, 999), copsKilled: n(r.copsKilled, 0, 6), secs: n(r.secs, 0, 300) }; }

export function resolveFight(sim, enc, res) {
  const p = sim.player, C = p.crime, rng = sim.rng; let text = '';
  if (p.gun) p.gun.ammo = Math.min(p.gun.ammo, res.ammoLeft ?? p.gun.ammo);
  const killers = liveIds(sim, enc.enemyIds || []);
  for (const id of res.dead || []) { const n = sim.byId[id]; if (n && n.alive !== false && !n.isPlayer) { killShot(sim, n, p, 'shot dead in a gunfight', false); } }
  for (const id of res.hurt || []) { const n = sim.byId[id]; if (n && n.alive !== false && !n.isPlayer) hurt(sim, n, rng.int(4, 9), 'a gunfight'); }
  const civs = collateral(sim, enc.zone, res.civDead || 0, res.civHurt || 0, p, killers[0] || null, true);
  const kills = (res.dead || []).length, cash = kills * 90;
  if (res.copsKilled) { const cops = sim.npcs.filter(o => o.job && sim.world.bldgs[o.job.bid].kind === 'police' && o.job.role === 'Officer' && o.alive !== false); for (let i = 0; i < Math.min(res.copsKilled, cops.length); i++) { killShot(sim, cops[i], p, 'shot dead by a fugitive', true); } if (C) { C.heat = 100; C.stand.police = clamp(C.stand.police - 40, -100, 100); } chron(sim, `${p.name} kills a police officer.`); }
  if (res.outcome === 'won') {
    p.money += cash; if (C) { C.heat += 10 + kills * 4; C.stand.town = clamp(C.stand.town - civs * 6, -100, 100); if (enc.zone && sim.under.turf[enc.zone] && ['turf', 'crossfire', 'raid', 'defend'].includes(enc.kind)) sim.under.turf[enc.zone].inf.player += 6 + kills * 2; if (enc.kind === 'ambush') C.stand.fam = clamp(C.stand.fam + (C.hostile ? 0 : 4), -100, 100); if (enc.loot) { C.stock += enc.loot; } }
    if (enc.kind === 'hijack' && enc.cargo && C) C.stock += enc.cargo;
    text = `You win the fight${kills ? `, ${kills} down` : ''}${cash ? `, $${cash} off the bodies` : ''}${enc.loot ? `, ${enc.loot} units of stock taken` : ''}.`;
  } else if (res.outcome === 'down') {
    const deadly = ['ambush', 'hijack', 'raid', 'defend', 'turf', 'crossfire'].includes(enc.kind) && rng.chance(0.55);
    if (enc.kind === 'cops') { text = 'You go down. The police take you in.'; if (C) bustFromFight(sim, p, C); else hurt(sim, p, 8, 'a gunfight'); }
    else if (deadly) { p.dead = true; sim.succession = { t: sim.t }; chron(sim, `${p.name} is shot dead.`); sim.alerts.push({ kind: 'succession', title: 'A life ends', text: `${p.name} was shot in a gunfight. ${enc.title}.` }); text = 'You are dead.'; }
    else { hurt(sim, p, 12, 'a gunshot'); p.money = Math.round(p.money * 0.7); if (C) { C.stock = Math.floor(C.stock * 0.5); } text = 'You go down, and wake up in the clinic with fewer things in your pockets.'; }
  } else {
    if (C) { C.stock = Math.floor(C.stock * 0.6); C.heat += 8; } if (enc.kind === 'cops' && C) { C.heat += 20; } text = 'You get away, mostly. Some of what you were carrying does not.';
  }
  if (enc.kind === 'hijack' && res.outcome !== 'won') text += ' The cargo is gone.';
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
export function factionFight(sim, zone, a, b) {
  const rng = sim.rng, U = sim.under, M = sim.mafia, C = sim.player.crime, A = sideMembers(sim, a).filter(n => !n.arrested), B = sideMembers(sim, b).filter(n => !n.arrested);
  if (!A.length || !B.length) return false; const pa = A.sort(() => rng.next() - 0.5).slice(0, 4), pb = B.sort(() => rng.next() - 0.5).slice(0, 4), hp = new Map([...pa, ...pb].map(n => [n.id, 100]));
  for (let r = 0; r < 7; r++) {
    const la = pa.filter(n => hp.get(n.id) > 0), lb = pb.filter(n => hp.get(n.id) > 0); if (!la.length || !lb.length) break;
    for (const [from, to] of [[la, lb], [lb, la]]) for (const s of from) { const t = rng.pick(to.filter(n => hp.get(n.id) > 0)); if (t && rng.chance(0.3)) hp.set(t.id, hp.get(t.id) - rng.int(22, 48)); }
  }
  const down = [...pa, ...pb].filter(n => hp.get(n.id) <= 0), shooters = x => (pa.includes(x) ? pb : pa).filter(n => hp.get(n.id) > 0);
  let dead = 0, wounded = 0;
  for (const v of down) { const kl = shooters(v)[0] || (pa.includes(v) ? pb[0] : pa[0]); if (rng.chance(0.45) && M) { killOne(sim, M, v, kl, 'war'); dead++; } else { hurt(sim, v, rng.int(4, 10), 'a shooting'); wounded++; } }
  for (const n of [...pa, ...pb]) if (hp.get(n.id) > 0 && hp.get(n.id) < 100 && !down.includes(n)) hurt(sim, n, rng.int(2, 5), 'a shooting');
  const bystanders = collateral(sim, zone, rng.chance(0.06) ? 1 : 0, rng.chance(0.3) ? rng.int(1, 2) : 0, null, pa[0], false);
  U.war += 0.4; sim.stats.shootouts = (sim.stats.shootouts || 0) + 1;
  const name = ZONES[zone] ? ZONES[zone].name : 'town';
  log(sim, 'turf', `Gunfire in ${name}: ${dead} dead, ${wounded} wounded${bystanders ? ', and a bystander among them' : ''}.`, [], true); if (dead) chron(sim, `A shootout in ${name} leaves ${dead} dead.`);
  const p = sim.player;
  if (!p.dead && !p.arrested && p.in == null && !sim.encounter && zoneAt(sim, p.x, p.y) === zone && rng.chance(0.5)) {
    const foes = (a === 'player' ? pb : pa).concat(b === 'player' ? [] : []).filter(n => hp.get(n.id) > 0).slice(0, 3); const e = foes.length ? foes : (pa.concat(pb)).filter(n => !n.isPlayer).slice(0, 2);
    startEncounter(sim, { kind: 'crossfire', title: 'Caught in the crossfire', text: `Shots in ${name}, and you are in the street.`, enemyIds: e.map(n => n.id), civilians: 3, zone });
  }
  return true;
}

// ---- drawing new people in ----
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
  const want = [['gang', 0, 5], ['gang', 1, 5], ['rival', 0, 4]];
  for (const [side, gi, target] of want) {
    const g = side === 'gang' ? U.gangs[gi] : null, ids = side === 'gang' ? g && g.ids : U.rival.ids; if (!ids) continue; const mem = liveIds(sim, ids); if (!mem.length) continue;
    if ((mem.length < target && rng.chance(0.09)) || (mem.length < target + 2 && rng.chance(0.006))) { const c = pool().map(n => ({ n, s: score(n, mem) })).sort((a, b) => b.s - a.s)[0]; if (c && c.s > -0.2) drawIn(c.n, side, g); }
  }
  const made = mobsters(sim); if (made.length < 4 && rng.chance(0.03)) { const g = rng.pick(U.gangs); const cand = g && liveIds(sim, g.ids).find(n => n.id !== g.boss); if (cand) { g.ids = g.ids.filter(i => i !== cand.id); cand.gang = undefined; cand.mob = 'soldier'; cand.look = { ...cand.look, hat: 'none' }; M.ids.push(cand.id); log(sim, 'crime', `${cand.name} has been seen in better clothes lately.`, [cand.id], nearPlayer(sim, cand)); } }
  else if (made.length < 4 && rng.chance(0.02)) { const c = pool().sort((a, b) => score(b, made) - score(a, made))[0]; if (c) drawIn(c, 'mob'); }
}
// the player joins: a street gang, or (when trusted) the Family itself
export function crewAction(sim, what, id) {
  const p = sim.player, C = p.crime, U = sim.under, say = (text, ok = true) => ({ ok, text });
  if (!U) return say('Nobody here.', false); if (p.age < 18) return say('You are a child.', false); if (p.arrested) return say('Not from a cell.', false);
  if (what === 'joingang') {
    if (p.gang || p.mob) return say('You already belong to someone.', false); const g = U.gangs[+id - 1]; if (!g) return say('No such crew.', false);
    if (!C) p.crime = { rank: 1, stock: 0, rev: 0, heat: 0, crew: [], dealers: {}, stand: { fam: 0, rival: 0, police: 0, town: 0 }, sup: { fixer: 0, smuggler: 0, chemist: 0 }, loans: [], den: false, bribe: 0, sting: null, job: null, lab: 0, q: 1, hostile: false, ships: [] };
    p.gang = +id; p.look = { ...p.look, hat: 'bandana', hatCol: g.color }; p.crime.stand.fam += 12; p.crime.sup.fixer = Math.max(p.crime.sup.fixer, 12); chron(sim, `${p.name} joins ${g.name}.`);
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
