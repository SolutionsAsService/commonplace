// What a criminal can do besides the trade: pickpocket, burgle, scam, rob, lend at a price, run a den, take a contract,
// buy a cop or a judge, meet the people who supply you, place dealers in districts, and survive a cell. Each one has odds the
// player can see, a payout, and a trace left in the heat.
import { DAY, dayOf, clamp, log, rel, remember, first, chron, bname } from './state.js';
import { SAFE, mobsters, killOne } from './mafia.js';
import { hurt, setFit } from './body.js';
import { addCustomer, zonesOf, zoneOf, liveNpc } from './network.js';
import { ZONES } from './data.js';
import { startEncounter, sideMembers } from './guns.js';
import { housesOf } from './business.js';
import { bust, startChase, streetPrice, DRUG_COST } from './crime.js';
import { ensureInv, placeItem } from './inventory.js';

export const JOB_KINDS = new Set(['pickpocket', 'burgle', 'scam', 'heist', 'collect', 'loan', 'den', 'hit', 'declinehit', 'bribe', 'meet', 'assign', 'pay', 'push', 'sample', 'train', 'contacts', 'escape', 'meetbuyer', 'declinebuyer', 'raid', 'stash']);
export const BRIBE_COP = 300, BRIBE_JUDGE = 800, MEET_FEE = 80, PUSH_COST = 200, DEN_COST = 1500, SCAM_COST = 100;
const lawful = n => n.job && SAFE.has(n.job.role);
const out = (ok, text) => ({ ok, text });
export const qualityOf = C => Math.min(5, Math.max(C.lab ? Math.min(C.lab, 3) : 1, C.q || 1) + (C.lab >= 3 ? (C.sup.chemist >= 50 ? 1 : 0) + (C.sup.chemist >= 85 ? 1 : 0) : 0));

export function crimeJob(sim, what, id, n) {
  const p = sim.player, C = p.crime, U = sim.under, rng = sim.rng, M = sim.mafia;
  if (!U) return out(false, 'Nothing is going on in this town.');
  // a cell: the only things you can do
  if (p.arrested) {
    if (what === 'train') { if (p.needs.energy < 20) return out(false, 'Too tired.'); p.needs.energy = clamp(p.needs.energy - 10); setFit(p, (p.fit ?? 50) + 0.8); return out(true, 'You do press-ups until the guard asks you to stop.'); }
    if (what === 'contacts') {
      const mates = sim.npcs.filter(m => m !== p && m.arrested); const m = mates.length ? rng.pick(mates) : null; const r = rng.next();
      if (C) { const k = rng.pick(['fixer', 'smuggler', 'chemist']); C.sup[k] = clamp(C.sup[k] + 7, 0, 100); }
      if (m) { const a = rel(p, m), b = rel(m, p); a.aff = clamp(a.aff + 12, -100, 100); b.aff = clamp(b.aff + 12, -100, 100); a.trust = clamp(a.trust + 8); b.trust = clamp(b.trust + 8); return out(true, `You make friends with ${m.name} over a card game.${C ? ' You also learn a few useful names.' : ''}`); }
      return out(true, `A man in the next cell talks all night. ${C ? 'You learn a few useful names.' : 'You learn about his sister.'}`);
    }
    if (what === 'escape') {
      const odds = clamp(0.08 + ((p.fit ?? 50) / 300), 0.05, 0.4);
      if (rng.chance(odds)) { p.arrested = 0; p.in = null; const pd = sim.world.bldgs.find(b => b.kind === 'police'); p.x = p.px = pd.front.x + 0.5; p.y = p.py = pd.front.y + 0.5; p.st = 'idle'; p.act = 'idle'; p.path = []; if (C) C.heat += 35; chron(sim, `${p.name} escapes custody.`); return out(true, `Out through the laundry (${Math.round(odds * 100)}% chance). You are a wanted person now.`); }
      p.arrested += 2 * DAY; hurt(sim, p, 3, 'a beating from the guards'); return out(false, `They caught you (${Math.round(odds * 100)}% chance). Two more days, and a beating.`);
    }
    return out(false, 'Not from a cell.');
  }
  if (what === 'bribe' && id === 'judge') { return bribeJudge(sim, p, n); }
  if (!C && what !== 'sample') return out(false, 'You are not in the trade.');
  if (p.age < 16) return out(false, 'You are a child.');
  if (what === 'raid') {
    const z = id; if (!U.turf[z]) return out(false, 'Raid where?'); if (!p.gun || p.gun.ammo < 6) return out(false, 'You need a gun and some ammunition.'); if (sim.encounter) return out(false, 'Not now.');
    const owner = U.turf[z].owner, foes = owner && owner !== 'player' ? sideMembers(sim, owner).filter(n => !n.arrested).slice(0, 3) : sideMembers(sim, 'rival').filter(n => !n.arrested).slice(0, 2);
    if (!foes.length) return out(false, 'Nobody there to raid.'); C.heat += 6;
    startEncounter(sim, { kind: 'raid', title: `Raid on ${ZONES[z].name}`, text: `You hit their place in ${ZONES[z].name}.`, enemyIds: foes.map(n => n.id), zone: z, civilians: 2, loot: rng.int(6, 16) }); return out(true, 'You go in.');
  }
  if (what === 'stash') {
    const [mode, bidS] = String(id || '').split(':'), bid = +bidS, ok = [p.home, ...housesOf(sim, p)].some(b => b && b.id === bid); if (!ok) return out(false, 'You need a place of your own for a stash.');
    C.stash = C.stash || {}; const have = C.stash[bid] || 0, k = Math.max(1, Math.round(+n || 20));
    if (mode === 'deposit') { const u = Math.min(k, C.stock, 150 - have); if (u <= 0) return out(false, have >= 150 ? 'The stash is full.' : 'You have nothing on you.'); C.stock -= u; C.stash[bid] = have + u; return out(true, `${u} units into the stash at ${bname(sim, bid)}.`); }
    if (mode === 'withdraw') { const u = Math.min(k, have); if (u <= 0) return out(false, 'Nothing there.'); C.stash[bid] = have - u; C.stock += u; return out(true, `${u} units out of the stash.`); }
    return out(false, 'Deposit or withdraw?');
  }
  if (what === 'pickpocket') {
    if (p.in != null) return out(false, 'Be outside, in a crowd.');
    const t = sim.npcs.filter(m => m !== p && !m.arrested && m.in == null && Math.hypot(m.x - p.x, m.y - p.y) < 6 && m.money > 15 && !lawful(m))[0]; if (!t) return out(false, 'Nobody worth lifting is close.');
    const odds = clamp(0.62 + (p.fit ?? 50) / 400 - C.heat / 300, 0.15, 0.9);
    if (rng.chance(odds)) { const k = Math.min(Math.round(t.money), rng.int(15, 80)); t.money -= k; p.money += k; C.heat += 3; remember(sim, t, { kind: 'robbed', with: p.id, place: null, val: -0.5, sig: 0.6, text: 'Had my pocket picked' }); let w = ''; if (rng.chance(0.5)) { ensureInv(p); if (placeItem(p, 'wallet')) w = ' The wallet is in your things.'; } return out(true, `You lift $${k} off ${t.name} (${Math.round(odds * 100)}% chance).${w}`); }
    C.heat += 8; const r = rel(t, p); r.aff = clamp(r.aff - 25, -100, 100); if (rng.chance(0.5)) { startChase(sim, 'stop'); return out(false, `${t.name} grabs your wrist (${Math.round(odds * 100)}% chance), and shouts.`); } return out(false, `${t.name} noticed. You walk away fast.`);
  }
  if (what === 'burgle') {
    if (p.in != null) return out(false, 'Be outside.');
    const homes = sim.world.bldgs.filter(b => (b.kind === 'house' || b.kind === 'apts') && b !== p.home && sim.npcs.some(m => m.home === b) && sim.npcs.every(m => m.home !== b || (m.in !== b.id && !m.arrested)));
    if (!homes.length) return out(false, 'Everybody seems to be home right now.');
    const b = rng.pick(homes), res = sim.npcs.filter(m => m.home === b), odds = clamp(0.52 + (p.fit ?? 50) / 300 - C.heat / 300, 0.15, 0.88);
    if (rng.chance(odds)) { const loot = rng.int(80, 500); const per = Math.ceil(loot / res.length); for (const m of res) m.money = Math.max(0, m.money - per); p.money += loot; C.heat += 12; C.stand.town = clamp(C.stand.town - 2, -100, 100); for (const m of res) remember(sim, m, { kind: 'burgled', with: null, place: b.id, val: -0.7, sig: 0.8, text: 'Came home to a burgled house' }); log(sim, 'theft', `${bname(sim, b.id)} was burgled.`, [], false); return out(true, `You take $${loot} from ${bname(sim, b.id)} (${Math.round(odds * 100)}% chance) and leave by the back.`); }
    C.heat += 15; const armedRes = res.find(m => m.armed); if (armedRes && !sim.encounter && rng.chance(0.6)) { startEncounter(sim, { kind: 'homeowner', title: 'Somebody is home', text: `${armedRes.name} was in the cellar, and has a shotgun.`, enemyIds: [armedRes.id], zone: b.zone, civilians: 1, noCops: true }); return out(false, 'The house was not empty.'); }
    if (rng.chance(0.5)) { startChase(sim, 'stop'); return out(false, `A neighbour saw you at ${bname(sim, b.id)} (${Math.round(odds * 100)}% chance). Someone is calling the police.`); } return out(false, 'A dog. A very large dog. You leave.');
  }
  if (what === 'scam') {
    if (p.money < SCAM_COST) return out(false, `A convincing set-up costs $${SCAM_COST}.`); p.money -= SCAM_COST;
    const odds = clamp(0.62 - C.heat / 300 + (p.skills ? (p.skills.social || 0) / 400 : 0), 0.2, 0.85);
    if (rng.chance(odds)) { const v = sim.npcs.filter(m => m !== p && m.age >= 25 && m.money > 300 && !lawful(m)).sort((a, b) => b.money - a.money)[0], gain = rng.int(250, 900); if (v) v.money -= Math.min(v.money, Math.round(gain * 0.7)); p.money += gain; C.heat += 6; C.stand.town = clamp(C.stand.town - 3, -100, 100); return out(true, `A fake investment lands $${gain} (${Math.round(odds * 100)}% chance). ${v ? v.name + ' will be missing it.' : ''}`); }
    C.heat += 10; return out(false, `The mark asked one question too many (${Math.round(odds * 100)}% chance). You lose the $${SCAM_COST}.`);
  }
  if (what === 'heist') {
    if (C.rank < 3) return out(false, 'Suppliers and above only.'); if (C.crew.length < 2) return out(false, 'You need at least two people you trust.'); if (p.money < 500) return out(false, 'Gear costs $500.');
    const bank = sim.world.bldgs.find(b => b.kind === 'bank'), target = bank || sim.world.bldgs.find(b => b.kind === 'market'), odds = clamp(0.4 + 0.05 * C.crew.length + (p.fit ?? 50) / 500 - C.heat / 400 + C.stand.fam / 500, 0.15, 0.8); p.money -= 500;
    if (rng.chance(odds)) { const loot = bank ? rng.int(4000, 9000) : rng.int(700, 1500), crew = Math.round(loot * 0.35); for (const i of C.crew) { const m = liveNpc(sim, i); if (m) m.money += Math.round(crew / C.crew.length); } p.money += loot - crew; C.heat += 40; C.stand.police = clamp(C.stand.police - 10, -100, 100); C.stand.town = clamp(C.stand.town - 5, -100, 100); chron(sim, `${bname(sim, target.id)} is robbed in daylight.`); log(sim, 'theft', `${bname(sim, target.id)} was robbed.`, [], true); return out(true, `The job at ${bname(sim, target.id)} pays $${loot} (${Math.round(odds * 100)}% chance); the crew takes $${crew}.`); }
    const r = rng.next(); C.heat += 25;
    if (r < 0.55) { bust(sim, `during a robbery at ${bname(sim, target.id)}`, true, 'robbery'); return out(false, `The alarm was not on the plan (${Math.round(odds * 100)}% chance). You are in cuffs.`); }
    if (r < 0.9) { hurt(sim, p, 6, 'a gunshot'); return out(false, `It goes wrong and you run (${Math.round(odds * 100)}% chance). You are shot in the arm and empty-handed.`); }
    p.dead = true; sim.succession = { t: sim.t }; chron(sim, `${p.name} is killed during a robbery.`); sim.alerts.push({ kind: 'succession', title: 'A life ends', text: `${p.name} was shot by a guard during the job.` }); return out(false, 'It went very wrong.');
  }
  if (what === 'collect') {
    if (C.collected === dayOf(sim.t)) return out(false, 'You already leaned on them today.');
    const zs = Object.keys(U.turf).filter(z => U.turf[z].inf.player >= 8); if (!zs.length) return out(false, 'You have no influence anywhere yet. Place dealers or push into a district.');
    let k = 0; for (const z of zs) k += sim.world.bldgs.filter(b => b.zone === z && ['diner', 'cafe', 'bakery', 'bar', 'market', 'books', 'hardware'].includes(b.kind)).length; if (!k) return out(false, 'No shops in the districts you hold.');
    C.collected = dayOf(sim.t); const amt = k * 45; p.money += amt; C.rev += amt; C.heat += 6; C.stand.town = clamp(C.stand.town - 3, -100, 100); return out(true, `You lean on ${k} shopkeepers and collect $${amt}.`);
  }
  if (what === 'loan') {
    const m = liveNpc(sim, id), amt = +n || 200; if (!m || m.age < 18 || m === p) return out(false, 'Choose someone.'); if (C.loans.some(l => l.id === m.id)) return out(false, 'They already owe you.'); if (C.loans.length >= 6) return out(false, 'You cannot keep track of more.'); if (p.money < amt) return out(false, `You do not have $${amt}.`);
    p.money -= amt; m.money += amt; C.loans.push({ id: m.id, amt, owed: Math.round(amt * 1.25), due: sim.t + 7 * DAY }); return out(true, `${m.name} takes $${amt} and owes you $${Math.round(amt * 1.25)} in a week.`);
  }
  if (what === 'den') {
    if (C.rank < 3) return out(false, 'Suppliers and above only.'); if (C.den) return out(false, 'You already run one.'); if (p.money < DEN_COST) return out(false, `A den costs $${DEN_COST}.`); p.money -= DEN_COST; C.den = true; return out(true, 'You set up cards and a bar in a back room. The money starts coming, and so does the noise.');
  }
  if (what === 'hit' || what === 'declinehit') {
    const k = U.contract; if (!k) return out(false, 'Nobody has offered you anything.'); const t = liveNpc(sim, k.target); if (!t) { U.contract = null; return out(false, 'The target is already gone.'); }
    if (what === 'declinehit') { U.contract = null; C.stand.fam = clamp(C.stand.fam - 8, -100, 100); return out(true, 'You say no. The Family notes it.'); }
    const odds = clamp(0.6 + (p.fit ?? 50) / 300 - C.heat / 400, 0.2, 0.85); U.contract = null;
    if (rng.chance(odds)) { killOne(sim, M, t, p, 'contract'); p.money += k.pay; C.heat += 30; C.stand.fam = clamp(C.stand.fam + 12, -100, 100); return out(true, `It is done (${Math.round(odds * 100)}% chance). $${k.pay}, and you are part of something now.`); }
    hurt(sim, t, 6, 'an attack'); C.heat += 20; C.stand.fam = clamp(C.stand.fam - 10, -100, 100); startChase(sim, 'stop'); return out(false, `${t.name} saw it coming (${Math.round(odds * 100)}% chance). They live, and they have seen you.`);
  }
  if (what === 'bribe') {
    if (id !== 'cop') return out(false, 'Bribe whom?'); if (p.money < BRIBE_COP) return out(false, `It costs $${BRIBE_COP}.`); p.money -= BRIBE_COP; C.bribe = sim.t + 7 * DAY; C.heat = Math.max(0, C.heat - 15); U.police.corrupt = Math.min(100, U.police.corrupt + 4); C.stand.police = clamp(C.stand.police + 8, -100, 100);
    return out(true, 'A patrol officer finds your envelope. For a week, most stops will not happen.');
  }
  if (what === 'meet') {
    const k = id; if (!['fixer', 'smuggler', 'chemist'].includes(k)) return out(false, 'Meet whom?'); if (C.met && C.met[k] === dayOf(sim.t)) return out(false, 'You met them today.'); if (p.money < MEET_FEE) return out(false, `Drinks cost $${MEET_FEE}.`);
    p.money -= MEET_FEE; C.met = C.met || {}; C.met[k] = dayOf(sim.t); const g = Math.round(12 * (1 - C.sup[k] / 130)); C.sup[k] = clamp(C.sup[k] + g, 0, 100);
    return out(true, `${{ fixer: 'The fixer', smuggler: 'The smuggler', chemist: 'The chemist' }[k]} likes you a little more (${Math.round(C.sup[k])}/100).`);
  }
  if (what === 'assign') { const m = liveNpc(sim, id), d = C.dealers[id]; if (!m || !d) return out(false, 'Not one of yours.'); const zs = zonesOf(sim), i = zs.indexOf(d.zone); d.zone = zs[(i + 1) % zs.length]; return out(true, `${m.name} now works ${ZONES[d.zone].name}.`); }
  if (what === 'pay') { const m = liveNpc(sim, id), d = C.dealers[id]; if (!m || !d) return out(false, 'Not one of yours.'); d.cut = d.cut >= 0.5 ? 0.3 : Math.round((d.cut + 0.1) * 10) / 10; return out(true, `${m.name} keeps ${Math.round(d.cut * 100)}% now.`); }
  if (what === 'push') { const z = id; if (!U.turf[z]) return out(false, 'No such district.'); if (C.rank < 2) return out(false, 'Dealers and above only.'); if (p.money < PUSH_COST) return out(false, `It costs $${PUSH_COST}.`); p.money -= PUSH_COST; U.turf[z].inf.player += 8; C.heat += 5; return out(true, `You spend $${PUSH_COST} on favours in ${ZONES[z].name}.`); }
  if (what === 'sample') {
    if (!C) return out(false, 'You have nothing to offer.'); const m = liveNpc(sim, id); if (!m || m.age < 18 || m === p || lawful(m)) return out(false, 'Not them.'); if (C.stock < 1) return out(false, 'You have no stock.'); if (U.cust && U.cust[m.id] && U.cust[m.id].sup === 'player') return out(false, 'They already buy from you.');
    const r = rel(p, m, false) || { aff: 0, trust: 0 }, odds = clamp(0.3 + r.aff / 200 + r.trust / 300 + (m.user ? 0.3 : 0) - 0.1 * (m.age > 55 ? 1 : 0), 0.05, 0.9); C.stock -= 1;
    if (rng.chance(odds)) { const c = addCustomer(sim, m.id, 'player', 25); if (c) { c.sup = 'player'; c.loyalty = 45 + 5 * (C.q || 1); } else if (U.cust[m.id]) { U.cust[m.id].sup = 'player'; U.cust[m.id].loyalty = 45 + 5 * (C.q || 1); } return out(true, `${m.name} tries it and wants more (${Math.round(odds * 100)}% chance).`); }
    const rr = rel(m, p); rr.aff = clamp(rr.aff - 12, -100, 100); C.heat += 3; if (rng.chance(0.2)) { C.heat += 10; return out(false, `${m.name} said no, loudly, to the wrong person.`); } return out(false, `${m.name} said no (${Math.round(odds * 100)}% chance).`);
  }
  if (what === 'meetbuyer' || what === 'declinebuyer') {
    const s = C.sting; if (!s || sim.t < s.t || sim.t > s.until) return out(false, 'Nobody is waiting for you.'); C.sting = null; if (what === 'declinebuyer') return out(true, 'You let it go. Probably wise.');
    if (C.stock < 30) return out(false, 'He wants 30 units and you do not have them.');
    if (!s.real) { C.stock -= 30; bust(sim, 'in a sting', true); return out(false, 'He was a policeman. Obviously.'); }
    const pay = Math.round(30 * streetPrice(sim, C) * 1.5); C.stock -= 30; p.money += pay; C.rev += pay; C.heat += 12; return out(true, `A clean sale: $${pay}. He was exactly what he said.`);
  }
  return out(false, 'Unknown action.');
}
function bribeJudge(sim, p, caseId) {
  const C = p.crime, k = (sim.docket || [])[+caseId]; if (!k || k.status !== 'pending' || k.def !== p.id) return out(false, 'No hearing of yours to fix.'); if (k.bribe) return out(false, 'The judge is already in your pocket.'); if (p.money < BRIBE_JUDGE) return out(false, `It costs $${BRIBE_JUDGE}.`);
  p.money -= BRIBE_JUDGE; if (sim.rng.chance(0.15)) { if (C) C.heat += 30; sim.under.police.corrupt = Math.max(0, sim.under.police.corrupt - 5); return out(false, `The judge keeps the $${BRIBE_JUDGE} and tells the clerk. Your heat soars.`); }
  k.bribe = true; return out(true, 'A word through the clerk. The hearing will be gentler.');
}

// ---- each day ----
export function crimesDaily(sim, C) {
  const p = sim.player, U = sim.under, rng = sim.rng; if (p.dead) return;
  // loans: collected when due, with persuasion
  for (let i = C.loans.length - 1; i >= 0; i--) {
    const l = C.loans[i], m = liveNpc(sim, l.id); if (!m) { C.loans.splice(i, 1); continue; }
    if (sim.t >= l.due - 2 * DAY && m.money >= 20 && rng.chance(0.3)) { const k = Math.min(m.money, l.owed); m.money -= k; p.money += k; l.owed -= k; C.rev += Math.max(0, k - l.amt * 0); if (l.owed <= 0) { C.loans.splice(i, 1); continue; } }
    if (sim.t > l.due + DAY && l.owed > 0) { const rr = rel(m, p); rr.aff = clamp(rr.aff - 15, -100, 100); hurt(sim, m, rng.int(3, 6), 'a visit from a collector'); C.heat += 4; const k = Math.min(m.money, l.owed); m.money -= k; p.money += k; l.owed -= k; l.due = sim.t + 3 * DAY; if (l.owed <= 0) C.loans.splice(i, 1); else l.owed = Math.round(l.owed * 1.1); }
  }
  if (C.den) { const inc = 40 + 6 * Object.keys(U.cust || {}).length + 15 * Object.values(U.turf).filter(t => t.owner === 'player').length; p.money += inc; C.rev += inc; C.heat += 1; if (C.heat > 55 && rng.chance(0.03)) { C.den = false; C.heat += 10; sim.alerts.push({ kind: 'crime', title: 'The den is raided', text: 'The police closed your den for the night, and the week.' }); } }
  // the Family offers contracts to those it trusts
  if (!U.contract && C.rank >= 3 && C.stand.fam >= 20 && rng.chance(0.015)) {
    const t = rng.pick(sim.npcs.filter(n => !n.isPlayer && n.age >= 25 && !n.mob && !n.gang && !n.crew && !lawful(n))); if (t) { U.contract = { target: t.id, pay: rng.int(1200, 2500), until: sim.t + 7 * DAY }; sim.alerts.push({ kind: 'crime', title: 'A job', text: `The Family has a job: ${t.name}. $${U.contract.pay}. Say yes in the Business tab, or say no.` }); }
  }
  if (U.contract && sim.t > U.contract.until) U.contract = null;
  // buyers: the police set a trap, or someone real turns up
  if (!C.sting && C.rank >= 3 && rng.chance(0.01)) C.sting = { t: sim.t + DAY, until: sim.t + 3 * DAY, real: true };
  if (C.sting && !C.sting.until) { C.sting.until = C.sting.t + 2 * DAY; sim.alerts.push({ kind: 'crime', title: 'A new buyer', text: 'A stranger wants 30 units at the gym, cash. Open the Business tab. He could be a trap.' }); }
  else if (C.sting && C.sting.real && !C.sting.told) { C.sting.told = true; sim.alerts.push({ kind: 'crime', title: 'A new buyer', text: 'A stranger wants 30 units at the gym, cash. Open the Business tab. He could be a trap.' }); }
  if (C.sting && sim.t > C.sting.until) C.sting = null;
  C.q = qualityOf(C);
  if (C.bribe && sim.t > C.bribe) C.bribe = 0;
  // stash houses: the police find them, rivals rob them
  for (const bid of Object.keys(C.stash || {})) {
    const units = C.stash[bid]; if (!units) continue; const b = sim.world.bldgs[bid]; C.heat += units * 0.008;
    if (rng.chance(clamp(C.heat / 2500 + units / 12000, 0, 0.1) * (C.bribe > sim.t ? 0.4 : 1))) { C.stash[bid] = 0; C.heat += 8; sim.alerts.push({ kind: 'crime', title: 'Stash raided', text: `The police found the stash at ${bname(sim, bid)}: ${units} units gone.` }); continue; }
    if (!sim.encounter && rng.chance(0.006 + units / 12000)) {
      const foes = sideMembers(sim, C.hostile ? 'fam' : 'rival').filter(n => !n.arrested).slice(0, 2);
      if (foes.length) startEncounter(sim, { kind: 'stash', title: 'Someone knows about the stash', text: `Armed men are at ${bname(sim, bid)}.`, enemyIds: foes.map(n => n.id), stashBid: +bid, zone: b.zone, civilians: 0, noCops: true });
    }
  }
}
