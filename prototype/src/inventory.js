// What you carry, and where. Pockets and a waistband are always with you; a backpack and a suitcase are bought, and a suitcase or bag
// can be left at home. Everything has bulk and every container a capacity, so you choose what goes where. Where you hide your
// product and your gun matters when you are stopped: a waistband, a bag and a suitcase are searched differently. The product stays
// in crime.stock and the gun in p.gun (so every older system still works); the inventory says where each one is kept.
// Nothing here changes a game until you set a hiding place, so old saves and scripts behave exactly as before.
import { clamp, bld } from './state.js';

export const ITEMS = {
  sandwich: { name: 'Sandwich', bulk: 1, price: 6, use: 'eat', blurb: 'Lunch' },
  soda: { name: 'Bottle of soda', bulk: 1, price: 3, use: 'drink', blurb: 'Fun and a little food' },
  firstaid: { name: 'First-aid kit', bulk: 2, price: 25, use: 'heal', blurb: 'Patches you up' },
  phone: { name: 'Phone', bulk: 1, price: 80, blurb: 'Nothing on it yet' },
  burner: { name: 'Burner phone', bulk: 1, price: 20, dirty: 0.8, blurb: 'Looks bad if found' },
  picks: { name: 'Lockpick set', bulk: 1, price: 15, dirty: 0.9, blurb: 'Burglar tools' },
  crowbar: { name: 'Crowbar', bulk: 3, price: 18, dirty: 0.4, blurb: 'Handy, and suspicious' },
  candy: { name: 'Sweets', bulk: 1, price: 0, use: 'treat', blurb: 'Halloween sweets' },
  moneybelt: { name: 'Money belt', bulk: 1, price: 25, blurb: 'Pickpockets miss you more often' },
  moonshine: { name: 'Jar of moonshine', bulk: 2, price: 0, dirty: 0.6, blurb: 'Corn liquor, unlicensed' },
  wallet: { name: "Someone's wallet", bulk: 1, price: 0, dirty: 0.7, use: 'cashout', blurb: 'Cards and ID. Cash them out or ditch it.' },
  wheat: { name: 'Sack of wheat', bulk: 2, price: 0, blurb: 'Sell at the elevator or the Saturday market' },
  corn: { name: 'Crate of corn', bulk: 2, price: 0, blurb: 'Sell at the elevator or the Saturday market' },
  pumpkin: { name: 'Pumpkins', bulk: 2, price: 0, blurb: 'Sell at the elevator or the Saturday market' },
  cattle: { name: 'Rustled calf', bulk: 8, price: 0, livestock: true, blurb: 'Branded. Not yours.' },
};
export const CONT = {
  pockets: { name: 'Pockets', cap: 4, conceal: 0.35, fixed: true },
  waistband: { name: 'Waistband', cap: 2, conceal: 0.55, fixed: true },
  bag: { name: 'Backpack', cap: 10, conceal: 0.5, price: 35 },
  suitcase: { name: 'Suitcase', cap: 24, conceal: 0.7, price: 60, hands: true },
  trunk: { name: 'Car trunk', cap: 16, conceal: 0.6, fixed: true },
  loft: { name: 'Barn loft', cap: 30, conceal: 0.85, fixed: true },
};
const SHOPS = new Set(['market', 'hardware', 'gunshop', 'general']);
const PER_BULK = 10;                                     // units of product in one bulk of space
export const gunBulk = g => (!g ? 0 : g.kind === 'pistol' ? 2 : 5);
const iReply = (ok, text) => ({ ok, text });
const sum = (o, f) => Object.entries(o).reduce((a, [k, n]) => a + n * f(k), 0);

export function ensureInv(p) {
  if (!p.inv) p.inv = { c: [{ k: 'pockets', at: 'body', items: {} }, { k: 'waistband', at: 'body', items: {} }], hide: null, gunAt: null };
  const has = p.inv.c.find(c => c.k === 'trunk');
  if (p.car && !has) p.inv.c.push({ k: 'trunk', at: 'body', items: {} }); else if (!p.car && has) { p.inv.c = p.inv.c.filter(c => c.k !== 'trunk'); if (p.inv.hide === 'trunk') p.inv.hide = null; if (p.inv.gunAt === 'trunk') p.inv.gunAt = null; }
  const loft = p.inv.c.find(c => c.k === 'loft');
  if (p.barn && !loft) p.inv.c.push({ k: 'loft', at: 'barn', items: {} }); else if (!p.barn && loft) p.inv.c = p.inv.c.filter(c => c.k !== 'loft');
  return p.inv;
}
export const contOf = (p, k) => (p.inv ? p.inv.c.find(c => c.k === k) : null);
export const bulkOf = (p, k) => {
  const c = contOf(p, k), I = p.inv; if (!c) return 0;
  return sum(c.items, i => ITEMS[i].bulk) + (I.hide === k && p.crime ? Math.ceil(p.crime.stock / PER_BULK) : 0) + (I.gunAt === k ? gunBulk(p.gun) : 0);
};
export const roomIn = (p, k) => { const c = contOf(p, k); return c ? CONT[k].cap - bulkOf(p, k) : 0; };
const onBody = c => c.at === 'body';

// the product that does not fit where you said you keep it is carried loose, in plain sight
export function looseProduct(p) { const I = p.inv; if (!I || !I.hide || !p.crime) return 0; const c = contOf(p, I.hide); if (!c) return p.crime.stock; const room = CONT[I.hide].cap - sum(c.items, i => ITEMS[i].bulk) - (I.gunAt === I.hide ? gunBulk(p.gun) : 0); return Math.max(0, p.crime.stock - Math.max(0, room) * PER_BULK); }

// when an officer stops you: does the search miss what you carry? only once you have chosen a hiding place
export function searchMisses(sim) {
  const p = sim.player, I = p.inv; if (!I) return false; ensureInv(p); if (!I.hide || !contOf(p, I.hide)) return false;
  const c = CONT[I.hide], loose = looseProduct(p) > 0; if (loose) return false;
  return sim.rng.chance(c.conceal);
}
// the tools found on you in a search: confiscated and fined
export function searchTools(sim) {
  const p = sim.player, I = p.inv; if (!I) return null; let n = 0;
  for (const c of I.c) if (onBody(c)) for (const [k, q] of Object.entries(c.items)) if (ITEMS[k].dirty && !ITEMS[k].livestock && sim.rng.chance(ITEMS[k].dirty * (1 - CONT[c.k].conceal * 0.6))) { n += q; delete c.items[k]; }
  if (!n) return null; const fine = Math.min(p.money, 30 * n); p.money -= fine; return `${n} illegal item${n > 1 ? 's' : ''} found and taken. Fine: $${fine}.`;
}

export const hasItem = (p, id) => !!(p.inv && p.inv.c.some(c => c.items[id]));
const c_far = (a, b) => (a.at === 'barn' || b.at === 'barn' ? 'The barn is out of town: be outdoors to get to it.' : 'It is not with you.');
export const placeItem = (p, id) => place(p, id);
// seconds to get the gun out: ready in the waistband, slow from a suitcase or the trunk
export const drawDelay = p => { const I = p.inv; if (!p.gun) return 0; const at = I && I.gunAt; return at === 'waistband' ? 0.15 : at === 'pockets' ? 0.5 : at === 'bag' ? 1.3 : at === 'suitcase' ? 2.6 : at === 'trunk' ? 3.2 : 0.5; };
const place = (p, id) => { const order = ['pockets', 'waistband', 'bag', 'suitcase', 'trunk']; for (const k of order) { const c = contOf(p, k); if (c && onBody(c) && roomIn(p, k) >= ITEMS[id].bulk) { c.items[id] = (c.items[id] || 0) + 1; return k; } } return null; };

export function invAction(sim, what, id) {
  const p = sim.player; if (p.age < 6) return iReply(false, 'Too young to carry much.'); const I = ensureInv(p), parts = String(id == null ? '' : id).split(':');
  const here = bld(sim, p.in);
  if (what === 'buy') {
    const it = ITEMS[parts[0]]; if (!it) return iReply(false, 'No such thing.'); const food = it.use === 'eat' || it.use === 'drink';
    if (!here || !(SHOPS.has(here.kind) || (food && ['diner', 'cafe', 'bakery'].includes(here.kind)))) return iReply(false, 'Buy that in a shop.'); if (p.money < it.price) return iReply(false, `${it.name} costs $${it.price}.`);
    const k = place(p, parts[0]); if (!k) return iReply(false, 'You have nowhere to put it.'); p.money -= it.price; return iReply(true, `Bought a ${it.name.toLowerCase()} for $${it.price}; it goes in your ${CONT[k].name.toLowerCase()}.`);
  }
  if (what === 'buyc') {
    const k = parts[0], d = CONT[k]; if (!d || d.fixed) return iReply(false, 'Not for sale.'); if (!here || !SHOPS.has(here.kind)) return iReply(false, 'Buy that in a shop.'); if (contOf(p, k)) return iReply(false, `You already have a ${d.name.toLowerCase()}.`); if (p.money < d.price) return iReply(false, `A ${d.name.toLowerCase()} costs $${d.price}.`);
    p.money -= d.price; I.c.push({ k, at: 'body', items: {} }); return iReply(true, `Bought a ${d.name.toLowerCase()} for $${d.price}.`);
  }
  if (what === 'use') {
    const [it, from] = parts, c = contOf(p, from), def = ITEMS[it]; if (!c || !c.items[it]) return iReply(false, 'You do not have that.'); if (!def.use) return iReply(false, `Nothing to do with a ${def.name.toLowerCase()}.`); let msg = '';
    if (def.use === 'eat') p.needs.hunger = clamp(p.needs.hunger + 35); else if (def.use === 'treat') { p.needs.hunger = clamp(p.needs.hunger + 8); p.needs.fun = clamp(p.needs.fun + 8); } else if (def.use === 'cashout') { const k = sim.rng.int(20, 70); p.money += k; if (p.crime) p.crime.heat += 4; c.items[it] = 1; msg = `You run the cards for $${k}. The wallet goes in the river.`; } else if (def.use === 'drink') { p.needs.hunger = clamp(p.needs.hunger + 8); p.needs.fun = clamp(p.needs.fun + 6); } else if (def.use === 'heal') { if (!(p.hurt > sim.t) && !(p.ill > sim.t)) return iReply(false, 'You are not hurt.'); p.hurt = 0; p.ill = 0; }
    if (--c.items[it] <= 0) delete c.items[it]; return iReply(true, msg || (def.use === 'heal' ? 'You patch yourself up.' : `You have the ${def.name.toLowerCase()}.`));
  }
  if (what === 'move') {
    const [it, from, to] = parts, a = contOf(p, from), b = contOf(p, to); if (!a || !b || !a.items[it]) return iReply(false, 'You cannot do that.'); const reach = c => c.at === 'body' || (c.at === 'barn' && p.in == null && !!p.barn); if (!reach(a) || !reach(b)) return iReply(false, c_far(a, b));
    if (roomIn(p, to) < ITEMS[it].bulk) return iReply(false, `No room in the ${CONT[to].name.toLowerCase()}.`); if (--a.items[it] <= 0) delete a.items[it]; b.items[it] = (b.items[it] || 0) + 1; return iReply(true, `Moved to the ${CONT[to].name.toLowerCase()}.`);
  }
  if (what === 'drop') { const [it, from] = parts, c = contOf(p, from); if (!c || !c.items[it]) return iReply(false, 'You do not have that.'); if (--c.items[it] <= 0) delete c.items[it]; return iReply(true, 'Thrown away.'); }
  if (what === 'hide' || what === 'gunat') {
    const k = parts[0], c = contOf(p, k); if (!c || !onBody(c)) return iReply(false, 'You have no such place.'); if (what === 'hide') { if (!p.crime) return iReply(false, 'You have nothing to hide.'); const room = CONT[k].cap - sum(c.items, i => ITEMS[i].bulk) - (I.gunAt === k ? gunBulk(p.gun) : 0); I.hide = k; return iReply(true, `Product goes in your ${CONT[k].name.toLowerCase()}${room * PER_BULK < p.crime.stock ? `; it holds about ${Math.max(0, room * PER_BULK)} units, the rest is in plain sight` : ''}.`); }
    if (!p.gun) return iReply(false, 'You have no gun.'); if (gunBulk(p.gun) > CONT[k].cap) return iReply(false, 'It will not fit.'); I.gunAt = k; return iReply(true, `Gun goes in your ${CONT[k].name.toLowerCase()}.`);
  }
  if (what === 'leave' || what === 'take') {
    const k = parts[0], c = contOf(p, k); if (!c || CONT[k].fixed) return iReply(false, 'That stays on you.'); if (!p.home || p.in !== p.home.id) return iReply(false, 'Do that at home.');
    if (what === 'leave') { if (I.hide === k || I.gunAt === k) return iReply(false, 'You are hiding something in it.'); c.at = 'home'; return iReply(true, `The ${CONT[k].name.toLowerCase()} stays at home.`); } c.at = 'body'; return iReply(true, `You pick up the ${CONT[k].name.toLowerCase()}.`);
  }
  return iReply(false, 'What?');
}

// what goes with you on a journey: the containers you hold; a container left at home stays in that town
export function packInv(p) { const I = p.inv; if (!I) return null; return { c: JSON.parse(JSON.stringify(I.c.filter(onBody))), hide: I.hide, gunAt: I.gunAt }; }
export function homeInv(p) { return p.inv ? p.inv.c.filter(c => !onBody(c)) : []; }
