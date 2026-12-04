// The web of people. Two things live here: the social graph the player can look at (who is tied to whom, and how), and the
// drug market's own network: customers who spread the word through their friends, dealers placed in districts, and turf that
// the Family, the rival mob and the player fight over. Everything is derived from the same relationships the rest of the sim uses.
import { DAY, clamp, rel, log, chron, bname, first } from './state.js';
import { learn, theft } from './social.js';
import { die } from './family.js';
import { ZONES } from './data.js';
import { SAFE, mobsters, killOne } from './mafia.js';
import { setFit, hurt } from './body.js';

export const zonesOf = sim => [...new Set(sim.world.bldgs.map(b => b.zone))].filter(z => ZONES[z]).sort();
export const zoneOf = n => n.home && n.home.zone;
export const liveNpc = (sim, i) => { const n = sim.byId[i]; return n && n.alive !== false ? n : null; };
const crewOf = n => (n.mob ? 'fam' : n.gang ? 'fam' : n.crew === 'rival' ? 'rival' : null);   // the gangs are the Family's, in secret
const FAC = { fam: 'the Family', rival: 'the rival mob', player: 'you' };

export function initNetwork(sim) {
  const U = sim.under; if (!U) return; const rng = sim.rng, zs = zonesOf(sim);
  U.turf = {}; zs.forEach((z, i) => { const o = i % 3 === 0 ? 'rival' : i % 3 === 1 ? 'fam' : null; U.turf[z] = { inf: { fam: o === 'fam' ? 28 : 6, rival: o === 'rival' ? 28 : 6, player: 0 }, owner: o }; });
  U.cust = {}; for (const id of U.users) addCustomer(sim, id, null, rng.int(15, 45));
  U.sup = {};                                                       // the player's supply contacts are filled in when they join
}
export function addCustomer(sim, id, sup, addict = 8) {
  const U = sim.under, n = liveNpc(sim, id); if (!U || !n || U.cust[id]) return null;
  n.user = true; if (!U.users.includes(id)) U.users.push(id);
  const z = U.turf[zoneOf(n)], own = z ? z.owner : null;
  return (U.cust[id] = { id, addict, loyalty: 40, taste: 1 + (id * 7 % 3), sup: sup || (own === 'rival' ? 'rival' : 'fam'), n: 0 });
}

// ---- turf ----
function turfDaily(sim, C) {
  const U = sim.under, rng = sim.rng, zs = Object.keys(U.turf), famCrew = [...mobsters(sim), ...U.gangs.flatMap(g => g.ids.map(i => liveNpc(sim, i)).filter(Boolean))], riv = U.rival.ids.map(i => liveNpc(sim, i)).filter(Boolean);
  for (const z of zs) {
    const T = U.turf[z], inZone = a => a.filter(n => zoneOf(n) === z && !n.arrested).length;
    T.inf.fam = T.inf.fam * 0.985 + inZone(famCrew) * 0.7; T.inf.rival = T.inf.rival * 0.985 + inZone(riv) * 1.1;
    T.inf.player = T.inf.player * 0.985 + (C ? C.crew.filter(id => liveNpc(sim, id) && (C.dealers[id] || {}).zone === z).length * 1.4 + (C.push && C.push[z] ? 0 : 0) : 0);
    // an owner needs a clear lead over the rest
    const order = Object.entries(T.inf).sort((a, b) => b[1] - a[1]), [k, v] = order[0], second = order[1][1], prev = T.owner;
    const owner = v > 14 && v > second * 1.35 ? k : T.owner && T.inf[T.owner] > second * 0.9 && T.inf[T.owner] > 10 ? T.owner : null;
    if (owner !== prev) { T.owner = owner; log(sim, 'turf', owner ? `${ZONES[z].name} now belongs to ${FAC[owner]}.` : `${ZONES[z].name} is up for grabs.`, [], true); chron(sim, owner ? `${FAC[owner][0].toUpperCase() + FAC[owner].slice(1)} takes ${ZONES[z].name}.` : `Nobody holds ${ZONES[z].name}.`); }
    // contested: shots are fired
    if (order[1][1] > 12 && v < second * 1.4 && rng.chance(0.03)) shootout(sim, z, order[0][0], order[1][0], C);
  }
  // tribute from shops in the player's districts, weekly
  if (C && sim.t % (7 * DAY) < DAY) { let n = 0; for (const z of zs) if (U.turf[z].owner === 'player') n += sim.world.bldgs.filter(b => b.zone === z && ['diner', 'cafe', 'bakery', 'bar', 'market', 'books', 'hardware'].includes(b.kind)).length; if (n) { const amt = n * 35; sim.player.money += amt; C.rev += amt; C.heat += n * 1.5; C.stand.town = clamp(C.stand.town - n, -100, 100); sim.alerts.push({ kind: 'crime', title: 'Collections', text: `Shops in your districts paid $${amt}. They did not enjoy it.` }); } }
}
function shootout(sim, z, a, b, C) {
  const U = sim.under, rng = sim.rng, side = rng.chance(0.5) ? a : b;
  const pool = side === 'fam' ? [...mobsters(sim), ...U.gangs.flatMap(g => g.ids.map(i => liveNpc(sim, i)).filter(Boolean))] : side === 'rival' ? U.rival.ids.map(i => liveNpc(sim, i)).filter(Boolean) : (C ? C.crew.map(i => liveNpc(sim, i)).filter(Boolean) : []);
  const v = pool.filter(n => !n.arrested)[rng.int(0, Math.max(0, pool.filter(n => !n.arrested).length - 1))]; if (!v) return;
  U.war += 0.5; sim.stats.shootouts = (sim.stats.shootouts || 0) + 1;
  if (rng.chance(0.07) && !v.isPlayer) { const other = side === 'fam' ? U.rival.ids.map(i => liveNpc(sim, i)).filter(Boolean) : mobsters(sim); if (other.length) killOne(sim, sim.mafia, v, rng.pick(other), 'war'); }
  else { hurt(sim, v, rng.int(3, 8), 'a shooting'); log(sim, 'turf', `Shots in ${ZONES[z].name}: ${v.name} is hurt.`, [v.id], true); if (side === 'player' && C) { C.heat += 12; sim.alerts.push({ kind: 'crime', title: 'Shots in ' + ZONES[z].name, text: `${v.name}, one of your dealers, was shot at and is hurt.` }); const d = C.dealers[v.id]; if (d) d.loyalty = clamp(d.loyalty - 15); } }
}

// ---- the market, customer by customer ----
export function marketDaily(sim, C, price, sellRate) {
  const U = sim.under, rng = sim.rng, p = sim.player, M = sim.mafia, mk = { units: 0, gross: 0, byDealer: {}, newCust: 0 };
  turfDaily(sim, C);
  const dealerIn = z => C ? C.crew.find(id => liveNpc(sim, id) && (C.dealers[id] || {}).zone === z) : null;
  const sell = (z, k, who) => {                                                           // the player sells k units in district z
    const d = dealerIn(z); C.stock -= k; mk.units += k; mk.gross += k * price; if (d != null) mk.byDealer[d] = (mk.byDealer[d] || 0) + k * price;
  };
  for (const id of Object.keys(U.cust).map(Number)) {
    const c = U.cust[id], n = liveNpc(sim, id); if (!n) { delete U.cust[id]; U.users = U.users.filter(x => x !== id); continue; }
    c.addict = Math.max(0, c.addict - 0.15);
    if (n.arrested) continue;
    const z = zoneOf(n), T = U.turf[z], def = T && T.owner === 'rival' ? 'rival' : 'fam';
    if (c.sup !== 'player' && c.loyalty < 40) c.sup = def;
    if (!(rng.chance(Math.min(0.75, 0.2 + c.addict / 250)))) continue;
    const k = 1 + (c.addict > 50 ? rng.int(0, 2) : 0), pr = c.sup === 'player' ? price : U.price;
    if (n.money < pr) { if (c.addict > 60 && rng.chance(0.08)) { const shops = sim.world.bldgs.filter(b => b.kind === 'market' || b.kind === 'books'); if (shops.length) theft(sim, n, rng.pick(shops)); } continue; }
    if (c.sup === 'player') {
      if (C && C.stock >= k) { n.money -= k * pr; sell(z, k); c.loyalty = clamp(c.loyalty + (C.q >= c.taste ? 2.5 : -3)); c.n++; if (c.loyalty < 25) c.sup = def; }
      else { c.loyalty = clamp(c.loyalty - 6); if (c.loyalty < 20) c.sup = def; continue; }
    } else {
      n.money -= k * U.price; U.sold[c.sup] += k; M.cash = (M.cash || 0) + k * U.price;
      if (C && c.sup !== 'player' && C.q > 2 && rng.chance(0.004 * (C.q - 2) * (1 + (C.stand.town + 100) / 200))) c.sup = 'player';       // word gets round that the product is better
    }
    c.addict = Math.min(100, c.addict + 3 * k); setFit(n, (n.fit ?? 50) - 0.4 * k); n.needs.fun = clamp(n.needs.fun + 6);
    if (rng.chance(0.00012 * Math.pow(c.addict / 30, 2))) { const name = n.name; die(sim, n); n.cause = 'overdose'; for (const x of sim.facts) if (x.kind === 'death' && x.subjects[0] === n.id) x.published = false; log(sim, 'death', `${name} died of an overdose.`, [n.id], true); chron(sim, `${name} dies of an overdose.`); delete U.cust[id]; continue; }
    // word of mouth: a happy customer brings a friend
    if ((c.sup === 'player' ? c.loyalty > 60 && rng.chance(0.12) : c.loyalty >= 35 && rng.chance(0.012)) && Object.keys(U.cust).length < sim.npcs.length * 0.12) {
      const friends = Object.keys(n.rel).map(Number).map(i => liveNpc(sim, i)).filter(f => f && f.age >= 18 && f.age < 60 && !f.isPlayer && !f.cast && !f.user && !crewOf(f) && !(f.job && SAFE.has(f.job.role)) && rel(n, f).aff > 20);
      if (friends.length) { const f = rng.pick(friends), nc = addCustomer(sim, f.id, c.sup, 6); if (nc && c.sup === 'player') { mk.newCust++; sim.alerts.push({ kind: 'crime', title: 'Word of mouth', text: `${n.name} has told ${f.name} about you.` }); } }
    }
  }
  // people passing through, spread over the districts by who holds them
  if (C) for (const z of Object.keys(U.turf)) {
    const T = U.turf[z], res = sim.npcs.filter(n => zoneOf(n) === z).length, D = res * 0.1, pres = 1 + C.rank * 1.5 + (dealerIn(z) != null ? 6 : 0);
    const share = (T.inf.player + pres) / (T.inf.fam + T.inf.rival + T.inf.player + pres + 5), x = D * share, k = Math.min(C.stock, Math.floor(x) + (rng.chance(x % 1) ? 1 : 0)); if (k > 0) sell(z, k);
  }
  return mk;
}

// ---- the graph ----
// How two people are tied. Hidden links (the gangs to the Family) show only to a player who knows them.
export function tieOf(sim, a, b, viewer) {
  const R = rel(a, b, false), S = rel(b, a, false); if (a === b) return null;
  const fam = (R && R.fam >= 60) || (a.hh && a.hh.includes(b)) || (a.parents || []).includes(b.id) || (b.parents || []).includes(a.id) || a.spouse === b.id;
  if (a.spouse === b.id || (R && ['married', 'engaged', 'dating'].includes(R.state))) return 'romance';
  if (fam) return 'family';
  const C = viewer.crime;
  if (C && ((a === viewer && C.crew.includes(b.id)) || (b === viewer && C.crew.includes(a.id)))) return 'crew';
  const U = sim.under;
  if (U && U.cust && ((a === viewer && U.cust[b.id] && U.cust[b.id].sup === 'player') || (b === viewer && U.cust[a.id] && U.cust[a.id].sup === 'player'))) return 'customer';
  if (U) {
    const gl = n => (n.gang ? 'g' + n.gang : n.mob ? 'm' : n.crew === 'rival' ? 'r' : null), ga = gl(a), gb = gl(b);
    if (ga && ga === gb && (viewer.know && Object.keys(viewer.know).some(i => sim.facts[i] && (sim.facts[i].kind === 'ties' || sim.facts[i].kind === 'mob')))) return 'crew2';
    if (ga && gb && ga !== gb && ((ga === 'g1' || ga === 'g2') && gb === 'm' || (gb === 'g1' || gb === 'g2') && ga === 'm') && Object.keys(viewer.know).some(i => sim.facts[i] && sim.facts[i].kind === 'ties')) return 'crew2';
  }
  if (a.job && b.job && a.job.bid === b.job.bid) return 'work';
  const aff = Math.max(R ? R.aff : -100, S ? S.aff : -100);
  if ((R && R.aff <= -20) || (S && S.aff <= -20)) return 'enemy';
  if (aff >= 40) return 'friend';
  return null;
}
export const TIE_COLOR = { family: '#d6303a', romance: '#e8788a', friend: '#3fa59a', work: '#3a78c8', crew: '#7a4ad0', customer: '#e0b24a', crew2: '#8a2b2b', enemy: '#555' };
export function egoGraph(sim, p = sim.player, limit = 20) {
  const cand = [];
  for (const n of sim.npcs) {
    if (n === p) continue; const t = tieOf(sim, p, n, p), r = rel(p, n, false); const known = r && (r.fam > 0 || r.aff > 15 || r.aff < -15 || r.trust > 30);
    if (t || known) cand.push({ n, t: t || 'known', s: (r ? Math.abs(r.aff) + r.fam + r.trust * 0.5 : 0) + (t === 'family' ? 60 : t === 'crew' || t === 'customer' ? 70 : 0) });
  }
  cand.sort((a, b) => b.s - a.s); const nodes = cand.slice(0, limit), ids = new Set(nodes.map(x => x.n.id)), edges = [];
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) { const t = tieOf(sim, nodes[i].n, nodes[j].n, p); if (t && t !== 'known') edges.push({ a: nodes[i].n.id, b: nodes[j].n.id, t }); }
  return { nodes: nodes.map(x => ({ id: x.n.id, name: x.n.name, t: x.t, s: x.s, role: x.n.job ? x.n.job.role : x.n.role || '' })), edges };
}
