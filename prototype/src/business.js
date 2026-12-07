import { saleFactor } from './calendar.js';
import { clamp, chron, log, dayOf, DAY, rel, first } from './state.js';
import { JOBS } from './data.js';
import { KEY, slotsOf } from './career.js';
import { isOpen } from './sim.js';
import { freeHomes, moveHousehold } from './dynasty.js';

// Commerce: shops with prices, hours and staff that compete for customers, can fail, can be owned, borrowed against and inherited;
// and houses that can be let. Everything is plain numbers on sim.biz[buildingId] and on the houses, so it saves and replays.
export const OWNABLE = { cafe: 2600, bakery: 2200, hardware: 3600, books: 2100, diner: 3100, bar: 3300 };
export const MAX_OWNED = 3, UPKEEP = 40, COGS = 0.3, DEFAULT_AVG = 300;
// Slice 43: starting a business is a choice of trade, not just buying whatever shop is on the map.
export const START_TRADES = {
  cafe: { name: 'Coffee counter', cost: 1200, perk: 1.08, blurb: 'regulars and quick cups', skill: 'service' },
  bakery: { name: 'Bakehouse', cost: 1000, perk: 1.06, blurb: 'early trade and cheap ingredients', skill: 'trades' },
  hardware: { name: 'Supply store', cost: 1600, perk: 1.14, blurb: 'high prices, steady custom', skill: 'management' },
  books: { name: 'Bookshop', cost: 900, perk: 1.05, blurb: 'rumours pass over the counter', skill: 'social' },
  diner: { name: 'Diner', cost: 1400, perk: 1.12, blurb: 'three sittings a day', skill: 'service' },
  bar: { name: 'Roadhouse', cost: 1500, perk: 1.13, blurb: 'the evening crowd', skill: 'social' },
};
export const startOptions = sim => Object.entries(START_TRADES).map(([k, T]) => {
  const free = sim.world.bldgs.filter(b => b.kind === k && !sim.biz[b.id].closed && sim.biz[b.id].owner == null);
  return { key: k, ...T, places: free.map(b => b.id), cost: Math.round((T.cost + (free.length ? Math.min(1.5, (sim.biz[free[0].id].avg || 0) / 400) * T.cost : 0)) / 50) * 50 };
});

export const PRICE_STEPS = [0.6, 0.8, 1, 1.2, 1.4, 1.6, 2];
export const HOURS = [['Short', [2, -2]], ['Standard', [0, 0]], ['Long', [-1, 2]]];
export const RENTS = [300, 400, 500, 600, 800, 1000];
export const ownedBy = (sim, p) => (p.owned || []).filter(id => sim.biz[id] && sim.biz[id].owner === p.id);
export const housesOf = (sim, p) => (p.inherited || []).map(id => sim.world.bldgs[id]).filter(b => b && b.kind === 'house');
export const housePrice = b => 1800 + 400 * (b.floors || 1);
export const priceOf = (sim, b) => Math.round(sim.kinds[b.kind].price * (sim.biz[b.id].priceMul || 1) * saleFactor(b.kind, sim.t) * 10) / 10;
export const bizPrice = (sim, b) => Math.round((OWNABLE[b.kind] || 0) * (1 + Math.min(1.5, (sim.biz[b.id].avg || 0) / 250)) / 50) * 50;
export const investCost = (sim, b) => 600 * (sim.biz[b.id].level || 1);
export const staffOf = (sim, id) => sim.npcs.filter(n => n.job && n.job.bid === id);
export const hoursOf = (sim, b) => { const k = sim.kinds[b.kind], z = sim.biz[b.id]; return z && z.hshift ? [k.hours[0] + z.hshift[0], k.hours[1] + z.hshift[1]] : k.hours; };
export function wageBill(sim, id) {
  const b = sim.world.bldgs[id], k = sim.kinds[b.kind]; let w = 0;
  for (const n of staffOf(sim, id)) w += n.job.wage * Math.max(1, n.job.shift[1] - n.job.shift[0]) * (k.days.length / 7);
  const std = k.hours[1] - k.hours[0], now = hoursOf(sim, b); return Math.round(w * clamp((now[1] - now[0]) / std, 0.5, 1.5));
}
export const dailyProfit = (sim, id, y) => Math.round((y * (1 - COGS) - wageBill(sim, id) - UPKEEP) * 10) / 10;
export const staffRatio = (sim, b) => { const slots = (JOBS[b.kind] || []).filter(([r]) => !KEY.has(r)).length; if (!slots) return 1; const have = staffOf(sim, b.id).filter(n => !KEY.has(n.job.role)).length; return Math.min(1, have / slots); };

// ---- customers choose between shops of a kind ----
const byKind = sim => sim._byKind || (sim._byKind = sim.world.bldgs.reduce((m, b) => ((m[b.kind] = m[b.kind] || []).push(b), m), {}));
export function appeal(sim, b, n) {
  const z = sim.biz[b.id]; let a = (1 + 0.25 * ((z.level || 1) - 1)) * Math.pow(z.priceMul || 1, -1.6) * (0.6 + 0.4 * (z.staffR == null ? 1 : z.staffR));
  if (n && n.home) a /= 1 + Math.hypot(n.home.front.x - b.front.x, n.home.front.y - b.front.y) / 40;
  return a;
}
export function pickShop(sim, n, kind) {
  const open = (byKind(sim)[kind] || []).filter(b => isOpen(sim, b, sim.t + 20)); if (!open.length) return null;
  const w = open.map(b => appeal(sim, b, n)), tot = w.reduce((s, x) => s + x, 0); let r = sim.rng.next() * tot, b = open[open.length - 1];
  for (let i = 0; i < open.length; i++) { r -= w[i]; if (r <= 0) { b = open[i]; break; } }
  const mul = sim.biz[b.id].priceMul || 1; if (mul > 1 && !sim.rng.chance(clamp(1.45 - 0.45 * mul, 0.2, 1))) return null;       // too dear: some stay away
  return b;
}

// ---- once a day (skipping = the takings are the shop's average, since nobody walks) ----
export function bizRoll(sim, skipping = false) {
  const p = sim.player;
  for (const id in sim.biz) {
    const z = sim.biz[id], b = sim.world.bldgs[id];
    if (z.closed) { if (sim.t - z.closed > 90 * DAY && sim.rng.chance(0.04)) reopen(sim, b, z); continue; }
    const sells = b.kind in OWNABLE || b.kind === 'diner' || b.kind === 'market';
    const skill = z.started ? (sim.player.skills[z.started.skill] || 0) : 0, y0 = skipping ? (z.avg == null ? DEFAULT_AVG : z.avg) : z.today, y = z.started ? Math.round(y0 * (1 + (z.started.perk - 1) * (0.5 + skill / 200))) : y0;
    z.avg = z.avg == null ? y : z.avg * 0.8 + y * 0.2; z.today = 0; z.staffR = staffRatio(sim, b);
    if (z.owner != null && z.owner === p.id) { const pr = dailyProfit(sim, id, y); p.money += pr; z.profit = (z.profit || 0) + pr; z.lastProfit = pr; }
    else if (z.owner == null && sells && b.kind !== 'market') {
      const need = (wageBill(sim, id) + UPKEEP) / (1 - COGS); z.low = z.avg < 0.45 * need ? (z.low || 0) + 1 : Math.max(0, (z.low || 0) - 1);
      if (z.low >= 30) closeShop(sim, b, z);
    }
  }
  if (p.debt > 0) {
    p.debt = Math.round(p.debt * 1.0005 * 100) / 100; p.debtDays = p.money < -300 ? (p.debtDays || 0) + 1 : Math.max(0, (p.debtDays || 0) - 2);
    if (p.debtDays >= 15) seize(sim, p);
  }
}
function closeShop(sim, b, z) {
  if (z.started) delete z.started;
  z.closed = sim.t; z.low = 0; const name = b.name || b.title;
  for (const n of staffOf(sim, b.id)) { n.job = null; n.role = 'Between jobs'; }
  chron(sim, `${name} closes down.`); log(sim, 'closed', `${name} has closed for good, for now. Its staff are out of work.`, [], true);
}
function reopen(sim, b, z) {
  const keys = (JOBS[b.kind] || []).map(([role, wage], slot) => ({ role, wage, slot })).filter(s => KEY.has(s.role));
  z.closed = null; z.low = 0; z.avg = null; z.level = 1; z.priceMul = 1;
  for (const s of keys) { const c = sim.npcs.filter(n => !n.isPlayer && !n.job && n.age >= 25 && n.age < 62); if (!c.length) break; const n = c[sim.rng.int(0, c.length - 1)]; n.job = { bid: b.id, slot: s.slot, role: s.role, wage: s.wage, shift: slotsOf(sim).find(x => x.bid === b.id && x.slot === s.slot).shift }; n.role = s.role; }
  chron(sim, `${b.name || b.title} reopens under new management.`);
}
function seize(sim, p) {
  let got = 0;
  for (const id of ownedBy(sim, p)) { const b = sim.world.bldgs[id], v = Math.round(bizPrice(sim, b) * 0.5); got += v; sim.biz[id].owner = null; sim.biz[id].level = 1; }
  for (const b of housesOf(sim, p)) if (b.landlord === p.id && p.home !== b) { got += Math.round(housePrice(b) * 0.5); b.landlord = null; b.rent = null; p.inherited = p.inherited.filter(x => x !== b.id); }
  p.owned = []; p.money += got; const paid = Math.min(p.debt, Math.max(0, p.money)); p.money -= paid; p.debt = Math.max(0, p.debt - paid); if (p.debt < 1) p.debt = 0; p.debtDays = 0; p.cred = Math.round((p.cred || 40) * 0.7);
  chron(sim, `${p.name} defaults on a loan and loses ${got ? 'their businesses and rentals' : 'standing'}.`);
  sim.alerts.push({ kind: 'bank', title: 'The bank calls it in', text: `You were too long below water. Your businesses and rentals were sold for $${got}, and your standing took a hit.${p.debt ? ` $${Math.round(p.debt)} is still owed.` : ''}` });
}
export const farmAssets = p => (p.field && p.field.owned ? 2200 : 0) + (p.tractor ? 900 : 0) + (p.owned ? p.owned.length * 210 : 0);
export const creditLimit = (sim, p) => Math.round((1500 + 0.6 * (farmAssets(p) + ownedBy(sim, p).reduce((s, id) => s + bizPrice(sim, sim.world.bldgs[id]), 0) + housesOf(sim, p).reduce((s, b) => s + housePrice(b), 0))) / 100) * 100;

// ---- landlords: rent is collected on the 1st ----
export function landlordDaily(sim, day) {
  const d = new Date(Date.UTC(2026, 9, 13 + day)); if (d.getUTCDate() !== 1) return;
  const p = sim.player;
  for (const b of housesOf(sim, p)) {
    if (b.landlord !== p.id || !b.rent || p.home === b) continue;
    const res = sim.npcs.filter(n => n.home === b && !n.isPlayer); if (!res.length) { b.arrears = 0; continue; }
    const payer = res.filter(n => n.age >= 18).sort((a, c) => c.money - a.money)[0] || res[0];
    if (payer.money >= b.rent) { payer.money -= b.rent; p.money += b.rent; b.arrears = 0; b.income = (b.income || 0) + b.rent; }
    else {
      b.arrears = (b.arrears || 0) + 1;
      if (b.arrears >= 2) {
        let spot = freeHomes(sim).find(h => h.b.landlord == null && !h.b.rent);
        if (!spot) {   // no empty home in town: they move in with the least crowded household
          const load = new Map(); for (const n of sim.npcs) if (n.home.kind === 'house') load.set(n.home.id, (load.get(n.home.id) || 0) + 1);
          const alt = sim.world.bldgs.filter(h => h.kind === 'house' && h !== b && h !== p.home && load.get(h.id) && load.get(h.id) + res.length <= 8).sort((x, y) => load.get(x.id) - load.get(y.id) || x.id - y.id)[0];
          if (alt) spot = { b: alt, unit: null };
        }
        if (spot) { moveHousehold(sim, res, spot.b, spot.unit); chron(sim, `${payer.name}'s family is evicted from ${b.name || 'a house'}.`); b.arrears = 0; }
      }
    }
  }
}

export function bizAction(sim, what, id, n) {
  if (sim.player.age < 18) return { ok: false, text: 'You must be 18 to sign a lease; keep working until then.' };
  const p = sim.player;
  if (what === 'borrow' || what === 'repay') {
    const amt = Math.round(+n || 0); if (!(amt > 0)) return { ok: false, text: 'Choose an amount.' };
    if (what === 'borrow') { const room = creditLimit(sim, p) - (p.debt || 0); if (amt > room) return { ok: false, text: room > 0 ? `The bank will lend you $${room} more.` : 'The bank will lend you nothing more.' }; p.money += amt; p.debt = (p.debt || 0) + amt; return { ok: true, text: `You borrow $${amt} at about 18% a year.` }; }
    const pay = Math.min(amt, p.debt || 0, Math.max(0, Math.floor(p.money))); if (pay <= 0) return { ok: false, text: 'Nothing to repay, or no money to do it with.' }; p.money -= pay; p.debt = Math.max(0, Math.round(((p.debt || 0) - pay) * 100) / 100); return { ok: true, text: `You repay $${pay}.` };
  }
  if (what === 'start' || what === 'startlist') {
    const T = START_TRADES[id], opts = startOptions(sim).find(o => o.key === id);
    if (!T) return { ok: false, text: 'Choose one of the six trades: ' + Object.keys(START_TRADES).join(', ') + '.' };
    if (what === 'startlist') return { ok: true, text: startOptions(sim).map(o => `${o.name} $${o.cost}`).join('; ') };
    if (!opts || !opts.places.length) return { ok: false, text: `No vacant ${T.name.toLowerCase()} in this town. Pick another trade, or travel.` };
    if (ownedBy(sim, p).length >= MAX_OWNED) return { ok: false, text: `You can run ${MAX_OWNED} businesses at most. Sell one first.` };
    if (p.money < opts.cost) return { ok: false, text: `Starting a ${T.name.toLowerCase()} is $${opts.cost}; you have $${Math.round(p.money)}. Borrow from the bank or pick a cheaper trade.` };
    if (+n && !opts.places.includes(+n)) return { ok: false, text: 'That address is not a vacant ' + T.name.toLowerCase() + '. Choose another lease in the Business tab.' };
    const bid = +n && opts.places.includes(+n) ? +n : opts.places[0], b = sim.world.bldgs[bid], z = sim.biz[b.id], name = b.name || b.title;
    p.money -= opts.cost; z.owner = p.id; z.level = z.level || 1; z.paid = opts.cost; z.profit = 0; z.started = { trade: id, day: dayOf(sim.t), perk: T.perk, skill: T.skill };
    (p.owned = p.owned || []).push(b.id);
    chron(sim, `${p.name} starts ${T.name} at ${name}.`); log(sim, 'biz', `You open ${T.name} at ${name}: ${T.blurb}.`, [], true);
    return { ok: true, text: `You sign the lease on ${name} and open a ${T.name.toLowerCase()} for $${opts.cost}: ${T.blurb}. Its staff stay on, and the till takes ${Math.round((T.perk - 1) * 100)}% more.` };
  }
  const b = sim.world.bldgs[what === 'fire' ? (sim.byId[id] && sim.byId[id].job ? sim.byId[id].job.bid : -1) : id], z = b && sim.biz[b.id];
  if (!b || !z) return { ok: false, text: 'No such place.' };
  const name = b.name || b.title;
  // houses
  if (what === 'buyhouse') {
    if (b.kind !== 'house') return { ok: false, text: 'Only houses are for sale.' };
    if (!freeHomes(sim).some(h => h.b === b && !h.unit)) return { ok: false, text: 'Someone lives there.' };
    if (b.landlord != null) return { ok: false, text: 'Already owned.' };
    const cost = housePrice(b); if (p.money < cost) return { ok: false, text: `It costs $${cost}.` };
    p.money -= cost; b.landlord = p.id; b.rent = null; b.owner = p.id; (p.inherited = p.inherited || []).includes(b.id) || p.inherited.push(b.id);
    chron(sim, `${p.name} buys a house on ${b.street || 'the street'}.`); return { ok: true, text: `You bought the house for $${cost}. Set a rent to let it, or move in.` };
  }
  if (what === 'rent' || what === 'sellhouse') {
    if (b.kind !== 'house' || !(p.inherited || []).includes(b.id) || !(b.landlord === p.id || b.owner === p.id)) return { ok: false, text: 'That house is not yours.' };
    if (what === 'rent') { const r = Math.round(+n || 0); if (r && !RENTS.includes(r)) return { ok: false, text: 'Pick one of the listed rents.' }; b.landlord = p.id; b.rent = r || null; return { ok: true, text: r ? `Listed at $${r} a month.` : 'Taken off the market.' }; }
    if (p.home === b || sim.npcs.some(x => x.home === b)) return { ok: false, text: 'Someone lives there.' };
    const v = Math.round(housePrice(b) * 0.65); p.money += v; b.landlord = null; b.rent = null; b.owner = null; p.inherited = p.inherited.filter(x => x !== b.id); return { ok: true, text: `Sold for $${v}.` };
  }
  // shops
  if (what === 'buy') {
    if (!(b.kind in OWNABLE)) return { ok: false, text: 'That cannot be bought.' };
    if (z.closed) return { ok: false, text: 'It is closed down.' };
    if (z.owner != null) return { ok: false, text: 'Someone already owns it.' };
    if (ownedBy(sim, p).length >= MAX_OWNED) return { ok: false, text: `You can run ${MAX_OWNED} businesses at most.` };
    const cost = bizPrice(sim, b); if (p.money < cost) return { ok: false, text: `It costs $${cost}.` };
    p.money -= cost; z.owner = p.id; z.level = z.level || 1; z.paid = cost; z.profit = 0; (p.owned = p.owned || []).push(b.id);
    chron(sim, `${p.name} buys ${name}.`); log(sim, 'biz', `You now own ${name}.`, [], true);
    return { ok: true, text: `You bought ${name} for $${cost}. Its staff stay on.` };
  }
  if (z.owner !== p.id) return { ok: false, text: 'You do not own that.' };
  if (what === 'invest') {
    if ((z.level || 1) >= 3) return { ok: false, text: 'Already as good as it gets.' };
    const c = investCost(sim, b); if (p.money < c) return { ok: false, text: `It costs $${c}.` };
    p.money -= c; z.level = (z.level || 1) + 1; return { ok: true, text: `${name} is improved (level ${z.level}).` };
  }
  if (what === 'sell') { if (z.started) delete z.started;
    const v = Math.round(bizPrice(sim, b) * 0.7); p.money += v; z.owner = null; z.level = 1; z.priceMul = 1; z.hshift = null; p.owned = (p.owned || []).filter(x => x !== b.id);
    chron(sim, `${p.name} sells ${name}.`); return { ok: true, text: `Sold for $${v}.` };
  }
  if (what === 'price') {
    const i = PRICE_STEPS.findIndex(x => Math.abs(x - (z.priceMul || 1)) < 0.01), j = clamp(i + (+n > 0 ? 1 : -1), 0, PRICE_STEPS.length - 1); if (i === j) return { ok: false, text: 'That is as far as prices go.' };
    z.priceMul = PRICE_STEPS[j]; return { ok: true, text: `Prices at ${name} are ${Math.round(z.priceMul * 100)}% of normal.` };
  }
  if (what === 'hours') { const h = HOURS[+n]; if (!h) return { ok: false, text: 'Unknown hours.' }; z.hshift = +n === 1 ? null : h[1].slice(); return { ok: true, text: `${name} keeps ${h[0].toLowerCase()} hours.` }; }
  if (what === 'wage') {
    const m = clamp(Math.round((z.wageMul || 1) * (+n > 0 ? 1.1 : 1 / 1.1) * 100) / 100, 0.8, 1.6); if (m === (z.wageMul || 1)) return { ok: false, text: 'Wages cannot go further.' };
    const k = m / (z.wageMul || 1); z.wageMul = m; for (const s of staffOf(sim, b.id)) if (!KEY.has(s.job.role)) s.job.wage = Math.round(s.job.wage * k * 10) / 10;
    return { ok: true, text: `Wages at ${name} are ${Math.round(m * 100)}% of the going rate.` };
  }
  if (what === 'hire') {
    const slot = slotsOf(sim).find(s => s.bid === b.id && s.holder == null && !KEY.has(s.role)); if (!slot) return { ok: false, text: 'No vacancy.' };
    const pool = sim.npcs.filter(x => !x.isPlayer && !x.job && x.age >= 19 && x.age < 66 && x.role === 'Between jobs'); if (!pool.length) return { ok: false, text: 'Nobody is looking for work.' };
    const x = pool.sort((a, c) => (c.tr.consc - a.tr.consc) || (a.id - c.id))[0];
    x.job = { bid: b.id, slot: slot.slot, role: slot.role, wage: Math.round(slot.wage * (z.wageMul || 1) * 10) / 10, shift: slot.shift }; x.role = slot.role; z.staffR = staffRatio(sim, b);
    return { ok: true, text: `${x.name} is hired as ${slot.role}.` };
  }
  if (what === 'fire') {
    const x = sim.byId[id]; if (!x || !x.job || x.job.bid !== b.id || KEY.has(x.job.role)) return { ok: false, text: 'You cannot let them go.' };
    x.job = null; x.role = 'Between jobs'; x.mood = Math.max(0, (x.mood || 50) - 12); const r = rel(x, p, true); if (r) { r.aff -= 20; r.trust -= 10; } z.staffR = staffRatio(sim, b);
    return { ok: true, text: `${first(x.name)} is let go. They will not forget it.` };
  }
  return { ok: false, text: 'Unknown action.' };
}

// Owned shops, houses and debt go with the line.
export function handOnBusinesses(sim, from, to) {
  to.owned = to.owned || []; to.inherited = to.inherited || [];
  for (const id of ownedBy(sim, from)) { sim.biz[id].owner = to.id; if (!to.owned.includes(id)) to.owned.push(id); }
  for (const b of sim.world.bldgs) if (b.landlord === from.id) { b.landlord = to.id; if (!to.inherited.includes(b.id)) to.inherited.push(b.id); }
  to.debt = (to.debt || 0) + (from.debt || 0); to.debtDays = 0; from.owned = []; from.debt = 0;
}
export function settleDebt(old) { const pay = Math.min(old.money, old.debt || 0); if (pay > 0) { old.money -= pay; old.debt -= pay; } }
