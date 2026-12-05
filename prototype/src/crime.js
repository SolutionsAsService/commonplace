// The underworld. Two street gangs that look like rivals and are secretly run by the Family; a rival mob that is not; a small
import { copWord } from './flavor.js';
import { searchMisses, searchTools } from './inventory.js';
// drug market the three of them split; and a ladder the player can climb (runner, dealer, supplier, boss, kingpin) with real
// money, real heat and a high chance of an early death. Also: assaults and injuries, and the police chase.
import { DAY, dayOf, clamp, log, rel, remember, first, chron, bname } from './state.js';
import { newFact, learn, theft, nearPlayer } from './social.js';
import { die } from './family.js';
import { SAFE, mobsters, killOne } from './mafia.js';
import { fileCase } from './court.js';
import { setFit, hurt } from './body.js';
import { startFire } from './emergency.js';
import { initNetwork, marketDaily, zonesOf } from './network.js';
import { crimeJob, JOB_KINDS, crimesDaily, qualityOf } from './crimes.js';
import { recruitDaily, musterDaily, startEncounter, sideMembers } from './guns.js';
import { smuggleDaily } from './smuggle.js';
import { hierarchyDaily } from './hierarchy.js';

export const RANKS = ['', 'Runner', 'Dealer', 'Supplier', 'Boss', 'Kingpin'];
export const RANK_AT = [0, 0, 600, 3000, 10000, 30000];
export const DRUG_COST = 18, BASE_PRICE = 40, LAB_COST = [0, 800, 1200, 4000], SMUGGLE_COST = 400, HIRE_COST = 100, LAUNDER_COST = 300;
import { flavorOf } from './flavor.js';
const GANGS = [['The Larch Street Boys', '#c8362a'], ['The Riverside Wolves', '#3a78c8']];
const RIVAL = ['The Brannigan Outfit', 'The Harbour Syndicate', 'The Night Ledger'];
const npcAlive = (sim, i) => { const n = sim.byId[i]; return n && n.alive !== false ? n : null; };
export const liveOf = (sim, ids) => ids.map(i => npcAlive(sim, i)).filter(Boolean);
export const streetPrice = (sim, C) => Math.round(sim.under.price * (0.8 + 0.25 * (C ? C.q || 1 : 1)));
export const shareOf = (sim, C) => { if (!C || !sim.under.turf) return 0; const zs = Object.values(sim.under.turf); return zs.reduce((a, T) => a + (T.inf.player + 1 + C.rank * 1.5) / (T.inf.fam + T.inf.rival + T.inf.player + 1 + C.rank * 1.5 + 5), 0) / Math.max(1, zs.length); };

const gangOf = (sim, g) => (flavorOf(sim).gangs || GANGS)[g];
export function initUnder(sim) {
  const M = sim.mafia; if (!M) { sim.under = null; return; }
  const rng = sim.rng, taken = new Set(M.ids), ok = n => !n.isPlayer && !n.cast && !taken.has(n.id) && !(n.job && SAFE.has(n.job.role)) && n.home !== sim.player.home;
  const pool = sim.npcs.filter(n => ok(n) && n.age >= 17 && n.age < 56); if (pool.length < 9) { sim.under = null; return; }
  const take = (n, tag) => { taken.add(n.id); return n; };
  const rboss = take(pool.filter(n => n.age >= 34 && !taken.has(n.id)).sort((a, b) => a.tr.agree - b.tr.agree || a.id - b.id)[0] || pool[0]);
  const rcrew = pool.filter(n => !taken.has(n.id) && n.home !== rboss.home).sort((a, b) => a.tr.consc - b.tr.consc || a.id - b.id).slice(0, 2).map(take);
  rboss.crew = 'rival'; for (const n of rcrew) n.crew = 'rival';
  const U = sim.under = { rival: { name: rng.pick(flavorOf(sim).rival || RIVAL), boss: rboss.id, ids: [rboss.id, ...rcrew.map(n => n.id)] }, gangs: [], price: BASE_PRICE, users: [], war: 0, sold: { fam: 0, rival: 0, player: 0 }, police: { corrupt: 0, informants: [] }, contract: null };
  for (let g = 0; g < 2; g++) {
    const kids = sim.npcs.filter(n => !n.isPlayer && !n.cast && !taken.has(n.id) && !(n.job && SAFE.has(n.job.role)) && n.age >= 16 && n.age <= 45 && n.home !== sim.player.home).sort((a, b) => b.tr.impulse - a.tr.impulse || a.id - b.id).slice(0, 4);
    if (kids.length < 2) break; kids.forEach(take);
    for (const n of kids) { n.gang = g + 1; n.look = { ...n.look, hat: 'bandana', hatCol: gangOf(sim, g)[1] }; }
    U.gangs.push({ name: gangOf(sim, g)[0], color: gangOf(sim, g)[1], boss: kids[0].id, ids: kids.map(n => n.id) });
  }
  // the secret: the gang bosses answer to the Family boss, and a few people suspect it
  for (const g of U.gangs) {
    const f = newFact(sim, { kind: 'ties', subjects: [g.boss, M.boss], place: null, sev: 3, public: false });
    learn(sim, sim.byId[g.boss], f, 1, null, { direct: true });
    const gossips = sim.npcs.filter(n => !n.isPlayer && !taken.has(n.id) && n.age >= 20 && n.tr.extra > 0.5); for (let i = 0; i < 2 && gossips.length; i++) learn(sim, gossips.splice(rng.int(0, gossips.length - 1), 1)[0], f, 0.3, null, {});
  }
  U.users = sim.npcs.filter(n => ok(n) && !taken.has(n.id) && n.age >= 18 && n.age < 56).sort((a, b) => a.tr.consc - b.tr.consc || a.id - b.id).slice(0, 4).map(n => (n.user = true, n.id));
  initNetwork(sim);
}

// ---- daily ----
function incident(sim, g, m) {
  const rng = sim.rng; if (m.arrested) return;
  const shops = sim.world.bldgs.filter(b => b.kind === 'market' || b.kind === 'books');
  if (rng.chance(0.55) && shops.length) { theft(sim, m, rng.pick(shops)); return; }
  const vs = sim.npcs.filter(n => n !== m && n.age >= 18 && !n.arrested && !n.gang && !n.crew && !n.mob && !(n.job && SAFE.has(n.job.role))); if (!vs.length) return;
  const v = rng.pick(vs), place = v.in != null ? v.in : null;
  const wit = sim.npcs.filter(n => n !== v && n !== m && !n.arrested && ((place != null && n.in === place) || (place == null && n.in == null && Math.hypot(n.x - v.x, n.y - v.y) < 5)));
  const f = newFact(sim, { kind: 'assault', subjects: [m.id, v.id], place: place ?? v.home.id, sev: 2, public: false, present: wit.map(w => w.id) });
  learn(sim, v, f, 0.95, null, { direct: true, suspect: rng.chance(0.75) ? m.id : null });
  for (const w of wit) if (rng.chance(0.5)) learn(sim, w, f, rng.range(0.4, 0.8), null, { direct: true, suspect: m.id });
  hurt(sim, v, rng.int(3, 7), 'a beating'); if (v.isPlayer) v.money = Math.max(0, v.money - 25);
  remember(sim, v, { kind: 'assaulted', with: m.id, place: f.place, val: -0.9, sig: 1, text: 'Was beaten up' });
  sim.stats.assaults = (sim.stats.assaults || 0) + 1;
  log(sim, 'assault', `${v.name} was beaten up.`, [v.id], v.isPlayer || nearPlayer(sim, v));
  sim.pending.push({ t: sim.t + rng.int(20, 90), kind: 'report', fact: f.id, by: v.id });
}

export function underDaily(sim, day) {
  const U = sim.under; if (!U) return; const rng = sim.rng, p = sim.player;
  // street crime: the gangs, busier in a war
  for (const g of U.gangs) { const live = liveOf(sim, g.ids); if (live.length && rng.chance(0.2 + 0.1 * Math.min(2, U.war))) incident(sim, g, rng.pick(live)); }
  recruitDaily(sim); musterDaily(sim); smuggleDaily(sim); hierarchyDaily(sim);
  // the war: the Family and the rival mob kill each other now and then; the town sees it as two gangs fighting
  const fam = mobsters(sim).filter(n => !n.arrested), riv = liveOf(sim, U.rival.ids).filter(n => !n.arrested);
  U.war = Math.max(0, U.war - 0.02);
  if (fam.length && riv.length && rng.chance(0.0006 + 0.0008 * U.war)) {
    const famAttacks = rng.chance(0.5); U.war += 1;
    killOne(sim, sim.mafia, rng.pick(famAttacks ? riv : fam), rng.pick(famAttacks ? fam : riv), 'war');
  }
  // the market: customers, dealers and districts (network.js), then the player's books
  const C = p.crime, mk = marketDaily(sim, C, C ? streetPrice(sim, C) : U.price, 1);
  U.sold.player += mk.units;
  if (C) playerDaily(sim, C, mk, day);
  if (sim.under.police.corrupt > 0) sim.under.police.corrupt = Math.max(0, sim.under.police.corrupt - 0.05);
}

function overdose(sim, u) {
  const name = u.name; die(sim, u); u.cause = 'overdose'; for (const x of sim.facts) if (x.kind === 'death' && x.subjects[0] === u.id) x.published = false;
  log(sim, 'death', `${name} died of an overdose.`, [u.id], true); chron(sim, `${name} dies of an overdose.`);
}

// ---- the player's business ----
const DEATH = [0, 0.0004, 0.0015, 0.004, 0.01, 0.022];
function playerDaily(sim, C, mk, day) {
  const p = sim.player, U = sim.under, rng = sim.rng; if (p.dead) return;
  if (C.job && sim.t >= C.job.t) {                                                                 // a smuggling run comes back
    const r = rng.next() - C.sup.smuggler / 500, j = C.job; C.job = null;
    if (r < 0.6) { C.stock += j.units; sim.alerts.push({ kind: 'crime', title: 'The run came in', text: `${j.units} units arrived untouched. Cheap, too.` }); }
    else if (r < 0.82) sim.alerts.push({ kind: 'crime', title: 'Seized', text: 'Customs got the lot. The $' + SMUGGLE_COST + ' is gone, and so is the product.' });
    else { sim.alerts.push({ kind: 'crime', title: 'The run was blown', text: 'Your courier was stopped. Someone is going to talk.' }); C.heat += 30; }
  }
  crimesDaily(sim, C);
  // takings: runners keep a third of what they sell, the Family 15% until you are a boss
  const gross = mk.gross, cuts = Object.entries(mk.byDealer).reduce((t, [id, g]) => { const d = C.dealers[id] || { cut: 0.3 }, share = Math.round(g * (d.cut ?? 0.3)); const r = npcAlive(sim, +id); if (r) r.money += share; return t + share; }, 0);
  const tribute = p.mob ? 0 : C.rank < 4 || p.gang ? Math.round(gross * (p.gang ? 0.2 : 0.15)) : 0, sold = mk.units;
  C.rev += gross; p.money += gross - cuts - tribute; sim.mafia.cash = (sim.mafia.cash || 0) + tribute; if (tribute) C.stand.fam = clamp(C.stand.fam + 0.3, -100, 100);
  C.stand.town = clamp(C.stand.town - sold * 0.04, -100, 100); C.stand.fam = C.stand.fam * 0.995; C.stand.police = C.stand.police * 0.99;
  C.heat = Math.max(0, C.heat + sold * 0.7 + C.crew.length * 0.3 - (sold ? 1.2 : 3.5));
  // dealers: loyalty, skimming, informing
  for (const id of C.crew.slice()) { const d = C.dealers[id] || (C.dealers[id] = { zone: Object.keys(sim.under.turf)[0], loyalty: 55, cut: 0.3 }); d.loyalty = clamp(d.loyalty + (d.cut > 0.3 ? 1.2 : 0.4) - C.heat / 90 - 0.3); const r = npcAlive(sim, id);
    if (r && d.loyalty < 30 && C.stock > 0 && rng.chance(0.04)) { const sk = Math.min(C.stock, rng.int(2, 6)); C.stock -= sk; d.loyalty -= 5; sim.alerts.push({ kind: 'crime', title: 'Skimming', text: `${r.name} has been skimming: ${sk} units short. Pay them more, or deal with it.` }); } }
  for (let i = C.crew.length - 1; i >= 0; i--) { const r = npcAlive(sim, C.crew[i]); if (!r) C.crew.splice(i, 1); else if (!r.arrested && rng.chance(0.008)) { r.arrested = sim.t + 5 * DAY; r.in = sim.world.bldgs.find(b => b.kind === 'police').id; r.act = 'held'; r.st = 'doing'; r.plan = []; const dl = C.dealers[r.id] || { loyalty: 40 }; C.crew.splice(i, 1); delete C.dealers[r.id]; if (rng.chance(0.6 * (1 - dl.loyalty / 130))) { C.heat += 25; r.informant = true; sim.under.police.informants.push(r.id); sim.alerts.push({ kind: 'crime', title: 'A runner talks', text: `${r.name} was picked up and has been talking. The police may set a trap.` }); if (!C.sting && rng.chance(0.7)) C.sting = { t: sim.t + 2 * DAY, real: false }; } } }
  // promotion
  const rk = C.rev >= RANK_AT[5] ? 5 : C.rev >= RANK_AT[4] ? 4 : C.rev >= RANK_AT[3] ? 3 : C.rev >= RANK_AT[2] ? 2 : 1;
  if (rk > C.rank) { C.rank = rk; if (rk >= 4) C.hostile = true; sim.alerts.push({ kind: 'crime', title: 'Moving up', text: `You are a ${RANKS[rk].toLowerCase()} now.${rk >= 4 ? ' The Family does not take tribute from you any more, and does not like it.' : ''}` }); chron(sim, `${p.name} is whispered about as a ${RANKS[rk].toLowerCase()}.`); }
  // the risks: a raid when the heat is high, and an early death
  if (C.heat > 45 && !p.arrested && rng.chance((C.heat - 40) / 450) && !sim.chase) startChase(sim, 'raid');
  const protect = clamp(C.crew.length * 0.08 + Math.max(0, C.stand.fam) / 400, 0, 0.5), risk = DEATH[C.rank] * (1 - protect) * Math.exp(-((p.fit ?? 50) - 50) / 100) * (C.hostile ? 1.5 : 1);
  if (rng.chance(risk * (p.gang ? 0.75 : p.mob ? 0.6 : 1)) && !sim.encounter && !p.arrested) {
    const side = C.hostile && !p.mob ? 'fam' : 'rival', foes = sideMembers(sim, side).filter(n => !n.arrested).slice(0, 2 + (C.rank >= 4 ? 1 : 0));
    if (foes.length) startEncounter(sim, { kind: 'ambush', title: 'Ambush', text: 'A car slows beside you and the window comes down.', enemyIds: foes.map(n => n.id), allyIds: sideMembers(sim, 'player').slice(0, 1).map(n => n.id), civilians: 2, zone: null });
    else { p.dead = true; sim.succession = { t: sim.t }; chron(sim, `${p.name} is shot dead in a car park.`); sim.alerts.push({ kind: 'succession', title: 'A life ends', text: `${p.name} has been shot. Nobody saw anything.` }); }
  }
}

// ---- the chase ----
export function startChase(sim, kind) {
  if (sim.player.crime && sim.player.crime.bribe > sim.t && sim.rng.chance(0.7)) { log(sim, 'chase', 'A patrol officer sees you, remembers the envelope, and looks the other way.', [], true); return; }
  const p = sim.player, off = sim.npcs.find(o => o.job && sim.world.bldgs[o.job.bid].kind === 'police' && !o.arrested && /Officer|Chief/.test(o.job.role)); if (!off || p.arrested) return;
  if (kind === 'stop' && searchMisses(sim)) { log(sim, 'chase', `${copWord(sim)} ${off.name.split(' ').slice(1).join(' ') || off.name} pats you down, finds nothing, and waves you on.`, [off.id], true); return; }
  const toolText = kind === 'stop' ? searchTools(sim) : null;
  sim.chase = { off: off.id, kind, until: sim.t + 20 };
  sim.alerts.push({ kind: 'chase', title: kind === 'raid' ? 'Police!' : 'A stop', text: `${copWord(sim)} ${off.name.split(' ').slice(1).join(' ') || off.name} is on you${kind === 'raid' ? ' with a warrant' : ' and has seen what is in your coat'}. Run or surrender: open the Business tab.${toolText ? ' ' + toolText : ''}` });
}
export function underTick(sim) { if (sim.chase && sim.t >= sim.chase.until) chaseAction(sim, 'surrender', true); }
export function bust(sim, why, heavy, charge = 'drugs') {
  const p = sim.player, C = p.crime, off = sim.byId[sim.chase ? sim.chase.off : -1] || sim.npcs.find(o => o.job && sim.world.bldgs[o.job.bid].kind === 'police');
  const stock = C.stock; C.stock = 0; C.heat = 15; sim.chase = null; const armed = !!p.gun && !p.gun.legal; if (armed) p.gun = null;
  p.arrested = sim.t + 180; p.in = sim.world.bldgs.find(b => b.kind === 'police').id; p.path = []; p.st = 'doing'; p.act = 'held'; p.plan = []; p.pi = 0; p.until = p.arrested; p.money = Math.max(0, p.money - 60 - stock);
  sim.stats.arrests++; const k = fileCase(sim, { kind: 'criminal', title: `State v. ${p.name.split(' ').slice(1).join(' ') || p.name} (${charge === 'drugs' ? (heavy ? 'trafficking' : 'possession') : charge})`, charge, rank: C.rank, def: p.id, ev: 0.95, truth: true, place: p.in, armed });
  log(sim, 'arrest', `${p.name} was arrested ${why}.`, [p.id], true);
  sim.alerts.push({ kind: 'arrest', text: `You are arrested ${why}. Hearing: see the City tab. You could switch to someone else in the family while you wait.` });
  return k;
}
export function chaseAction(sim, what, auto) {
  const p = sim.player, ch = sim.chase, C = p.crime; if (!ch || !C) return { ok: false, text: 'Nobody is chasing you.' };
  const off = sim.byId[ch.off];
  if (what === 'run') {
    const odds = clamp(0.2 + ((p.fit ?? 50) - (off ? off.fit ?? 50 : 50)) / 150 + (p.needs.energy - 50) / 400 + (p.driving && p.car ? 0.3 : 0), 0.08, 0.9);
    if (sim.rng.chance(odds)) { sim.chase = null; C.heat += 8; C.stock = Math.floor(C.stock * 0.5); log(sim, 'chase', 'You vault a fence, drop half the stock and lose them in the alleys.', [p.id], true); return { ok: true, text: `You got away (${Math.round(odds * 100)}% chance). Half the stock is gone and the heat is up.` }; }
    bust(sim, 'after a chase', true); return { ok: true, text: 'They were faster. You are in cuffs, and winded.' };
  }
  if (what === 'fight') {
    if (!p.gun || p.gun.ammo <= 0) return { ok: false, text: 'You have nothing to fight with.' };
    const cops = sim.npcs.filter(o => o.job && sim.world.bldgs[o.job.bid].kind === 'police' && !o.arrested && o.alive !== false).slice(0, 2); sim.chase = null;
    startEncounter(sim, { kind: 'cops', title: 'Shots at the police', text: 'You pull the gun. There is no taking that back.', enemyIds: [], cops: { at: 0.6, n: 2 }, zone: null, civilians: 2 }); return { ok: true, text: 'You pull the gun.' };
  }
  if (what === 'surrender') { bust(sim, auto ? 'after dithering' : 'on the spot', false); return { ok: true, text: 'You put your hands up. Possession, probably.' }; }
  return { ok: false, text: 'Unknown action.' };
}

// ---- the player's actions ----
export function crimeAction(sim, what, id, n) {
  const p = sim.player, U = sim.under, C = p.crime, say = (text, ok = true) => ({ ok, text });
  if (!U) return say('There is nothing going on in this town. Yet.', false);
  if (JOB_KINDS.has(what)) return crimeJob(sim, what, id, n);
  if (what === 'run' || what === 'surrender' || what === 'fight') return chaseAction(sim, what);
  if (p.age < 16) return say('You are a child.', false);
  if (what === 'start') { if (C) return say('You are in already.', false); if (p.arrested) return say('Not from a cell.', false); p.crime = { rank: 1, stock: 0, rev: 0, heat: 0, crew: [], dealers: {}, stand: { fam: 0, rival: 0, police: 0, town: 0 }, sup: { fixer: 0, smuggler: 0, chemist: 0 }, ships: [], stash: {}, loans: [], den: false, bribe: 0, sting: null, job: null, lab: 0, q: 1, hostile: false }; return say('A man outside the gym says there is money in carrying things. You nod. You are a runner now.'); }
  if (!C) return say('You are not in the trade.', false);
  if (p.arrested) return say('Not from a cell.', false);
  if (what === 'buy') {
    const k = clamp(+n || 10, 1, 40), cap = 30 * (C.rank + 1) + Math.round(C.sup.fixer / 4) - C.stock, u = Math.min(k, cap), unit = Math.round(DRUG_COST * (1 - C.sup.fixer / 250) * 10) / 10; if (u <= 0) return say('You cannot carry any more.', false);
    const cost = Math.round(u * unit); if (p.money < cost) return say(`That costs $${cost}.`, false); p.money -= cost; C.stock += u; C.heat += u * 0.1; return say(`Bought ${u} units for $${cost} ($${unit} each).`);
  }
  if (what === 'sell') {
    if (C.stock <= 0) return say('Nothing to sell.', false); if (sim.chase) return say('Not now.', false);
    const u = Math.min(C.stock, 4 + 3 * C.rank), price = streetPrice(sim, C); C.stock -= u; C.rev += u * price; p.money += u * price; C.heat += u * 1.2; U.sold.player += u;
    const text = `Sold ${u} units for $${u * price} on the street.`;
    if (sim.rng.chance(0.05 + C.heat / 300)) { startChase(sim, 'stop'); return say(text + ' Then a patrol car slows down.'); }
    return say(text);
  }
  if (what === 'lab') {
    if (C.rank < 2) return say('You need to be a dealer before anyone sells you a lab.', false);
    if (C.lab >= 3) return say('Your lab is as good as it gets.', false); const cost = LAB_COST[C.lab + 1]; if (p.money < cost) return say(`A better lab costs $${cost}.`, false);
    p.money -= cost; C.lab++; C.q = qualityOf(C); return say(C.lab === 1 ? 'You turn the spare room into a lab. The neighbours will notice the smell.' : `The lab is better now (quality ${C.q}).`);
  }
  if (what === 'cook') {
    if (!C.lab) return say('You have no lab.', false); const b = p.in != null ? sim.world.bldgs[p.in] : null; if (!b || b !== p.home) return say('Cook at home, where the lab is.', false);
    if (p.needs.energy < 30) return say('Too tired to cook safely.', false);
    p.needs.energy = clamp(p.needs.energy - 15); const u = 8 * C.lab; C.stock += u; C.heat += 6 + u * 0.3;
    if (sim.rng.chance(0.05)) { hurt(sim, p, 5, 'a lab accident'); startFire(sim, b, 'accident'); chron(sim, `${p.name}'s home burns after what the fire service calls a chemical accident.`); return say('The batch goes up in a flash. You are out of the house, singed, and the house is on fire.'); }
    return say(`Cooked ${u} units (quality ${C.q}). The house smells wrong.`);
  }
  if (what === 'smuggle') {
    if (C.rank < 2) return say('Dealers only.', false); if (C.job) return say('A run is already out.', false); if (p.money < SMUGGLE_COST) return say(`A run costs $${SMUGGLE_COST}.`, false);
    p.money -= SMUGGLE_COST; C.job = { t: sim.t + 3 * DAY, units: 30 + 10 * C.rank }; return say('You send a courier over the water. Three days.');
  }
  if (what === 'hire') {
    if (C.rank < 2) return say('Dealers only.', false); if (C.crew.length >= 2 * C.rank) return say('You cannot manage more people.', false); if (p.money < HIRE_COST) return say(`Signing costs $${HIRE_COST}.`, false);
    const c = sim.npcs.find(x => !x.isPlayer && !x.cast && !x.mob && !x.crew && !x.gang && x.age >= 18 && x.age < 46 && x.money < 150 && !(x.job && SAFE.has(x.job.role)) && !C.crew.includes(x.id)); if (!c) return say('Nobody desperate enough right now.', false);
    p.money -= HIRE_COST; C.crew.push(c.id); const cz = {}; for (const k of Object.values(U.cust || {})) { const n2 = sim.byId[k.id]; if (n2) cz[n2.home.zone] = (cz[n2.home.zone] || 0) + 1; } const zs = zonesOf(sim).sort((x, y) => (cz[y] || 0) - (cz[x] || 0) || (U.turf[x].inf.player - U.turf[y].inf.player)); C.dealers[c.id] = { zone: zs[0], loyalty: 55, cut: 0.3 }; return say(`${c.name} will run for you in ${zs[0]}.`);
  }
  if (what === 'launder') {
    if (!Object.values(sim.biz).some(z => z.owner === p.id)) return say('You need a shop of your own to run the money through.', false); if (p.money < LAUNDER_COST) return say(`Laundering costs $${LAUNDER_COST}.`, false);
    p.money -= LAUNDER_COST; C.heat = Math.max(0, C.heat - 25); return say('The books look lovely. The heat drops.');
  }
  if (what === 'quit') { if (C.rank >= 4) return say('Nobody retires from the top.', false); p.crime = null; return say('You walk away. People remember, but mostly they forget.'); }
  return say('Unknown action.', false);
}
