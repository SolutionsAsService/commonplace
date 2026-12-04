import { clamp, chron, log } from './state.js';

// Owning a shop: buy one, take a share of its takings, invest to improve it, hand it on. The town's own staff keep working it.
export const OWNABLE = { cafe: 2600, bakery: 2200, hardware: 3600, books: 2100, diner: 3100, bar: 3300 };
export const MAX_OWNED = 3, UPKEEP = 55, SHARE = 0.4;
export const ownerOf = (sim, id) => (sim.biz[id] || {}).owner;
export const ownedBy = (sim, p) => (p.owned || []).filter(id => sim.biz[id] && sim.biz[id].owner === p.id);

export function bizPrice(sim, b) { const z = sim.biz[b.id] || {}; return Math.round((OWNABLE[b.kind] || 0) * (1 + Math.min(1.5, (z.avg || 0) / 250)) / 50) * 50; }
export const investCost = (sim, b) => 600 * (sim.biz[b.id].level || 1);
export const dailyProfit = (sim, id, y) => Math.round((y * SHARE * (1 + 0.25 * ((sim.biz[id].level || 1) - 1)) - UPKEEP) * 10) / 10;

// Called at each day boundary in place of the plain reset: yesterday's takings feed an average, the owner is paid, the counter resets.
export function bizRoll(sim, skipping = false) {
  const p = sim.player;
  for (const id in sim.biz) {
    const z = sim.biz[id], y = skipping ? (z.avg == null ? 300 : z.avg) : z.today;
    z.avg = z.avg == null ? y : z.avg * 0.8 + y * 0.2; z.today = 0;
    if (z.owner != null && z.owner === p.id) { const pr = dailyProfit(sim, id, y); p.money += pr; z.profit = (z.profit || 0) + pr; z.lastProfit = pr; }
  }
}

export function bizAction(sim, what, id) {
  const p = sim.player, b = sim.world.bldgs[id], z = b && sim.biz[b.id];
  if (!b || !z) return { ok: false, text: 'No such place.' };
  if (what === 'buy') {
    if (!(b.kind in OWNABLE)) return { ok: false, text: 'That cannot be bought.' };
    if (z.owner != null) return { ok: false, text: 'Someone already owns it.' };
    if (ownedBy(sim, p).length >= MAX_OWNED) return { ok: false, text: `You can run ${MAX_OWNED} businesses at most.` };
    const cost = bizPrice(sim, b); if (p.money < cost) return { ok: false, text: `It costs $${cost}.` };
    p.money -= cost; z.owner = p.id; z.level = z.level || 1; z.paid = cost; z.profit = 0; (p.owned = p.owned || []).push(b.id);
    chron(sim, `${p.name} buys ${b.name || b.title}.`); log(sim, 'biz', `You now own ${b.name || b.title}.`, [], true);
    return { ok: true, text: `You bought ${b.name || b.title} for $${cost}. Its staff stay on.` };
  }
  if (z.owner !== p.id) return { ok: false, text: 'You do not own that.' };
  if (what === 'invest') {
    if ((z.level || 1) >= 3) return { ok: false, text: 'Already as good as it gets.' };
    const c = investCost(sim, b); if (p.money < c) return { ok: false, text: `It costs $${c}.` };
    p.money -= c; z.level = (z.level || 1) + 1; return { ok: true, text: `${b.name || b.title} is improved (level ${z.level}).` };
  }
  if (what === 'sell') {
    const v = Math.round(bizPrice(sim, b) * 0.7); p.money += v; z.owner = null; z.level = 1; p.owned = (p.owned || []).filter(x => x !== b.id);
    chron(sim, `${p.name} sells ${b.name || b.title}.`); return { ok: true, text: `Sold for $${v}.` };
  }
  return { ok: false, text: 'Unknown action.' };
}

// A business belongs to a person: when play passes on, owned shops go with it (or to the heir's estate if they are not the player).
export function handOnBusinesses(sim, from, to) {
  to.owned = to.owned || [];
  for (const id of ownedBy(sim, from)) { sim.biz[id].owner = to.id; if (!to.owned.includes(id)) to.owned.push(id); }
  from.owned = [];
}
