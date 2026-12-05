// What a holiday does: the town's mood rises, families draw closer, and the player can celebrate, give gifts, hand out and collect
// Halloween candy, and host a holiday dinner. Each is once per holiday. Shops close on the major ones (calendar.js).
import { DAY, clamp, log, rel, first, bld } from './state.js';
import { holidayOnDay, nextHoliday } from './calendar.js';
import { ensureInv, placeItem } from './inventory.js';
import { hourOf } from './state.js';

export const GIFT_COST = 25, DINNER_COST = 40, CELEBRATE_COST = 10, CANDY_BAG = 8;
const holReply = (ok, text) => ({ ok, text });
const holDay = sim => Math.floor(sim.t / DAY);
export const todayHoliday = sim => holidayOnDay(holDay(sim));
export const upcoming = sim => nextHoliday(holDay(sim));
const holKey = h => h.id + h.year;
const marks = p => (p.hol || (p.hol = {}));
const done = (p, h, what, id = '') => { const m = marks(p), k = holKey(h) + ':' + what + id; return !!m[k]; };
const mark = (p, h, what, id = '') => { marks(p)[holKey(h) + ':' + what + id] = 1; };

const CELEBRATE = {
  newyear: 'You see the first sunrise of the year from the green with a thermos of coffee.', valentine: 'A card, a dance at the hall, and a lot of people pretending not to look at each other.', memorial: 'You stand for the parade and the wreaths, then eat too much at a barbecue.',
  july4: 'Burgers, a ball game on the green, and fireworks that make the dog hide.', labor: 'A last picnic of the summer on the riverbank.', halloween: 'You walk the streets among tiny witches and pirates, and carve a pumpkin.',
  thanksgiving: 'You lean on a neighbour\'s fence and talk until the pies come out.', xmaseve: 'Carols on the green and everyone holding a paper cup of cider.', xmas: 'Presents on the porch, a long walk, an empty street and a warm window in every house.', nye: 'You count down in the square with half the town.',
};

// each morning: the holiday arrives
export function holidayDaily(sim) {
  const h = todayHoliday(sim), d = holDay(sim); if (!h) return; if (sim.holidaySeen === d) return; sim.holidaySeen = d;
  for (const n of sim.npcs) { if (n.alive === false || n.arrested || n.dummy) continue; n.mood = clamp((n.mood ?? 50) + (h.major ? 10 : 7)); }
  if (h.id === 'thanksgiving' || h.id === 'xmas' || h.id === 'xmaseve') for (const n of sim.npcs) { if (!n.hh) continue; for (const m of n.hh) if (m !== n && m.alive !== false) { const r = rel(n, m); r.aff = clamp(r.aff + 2, -100, 100); } }
  log(sim, 'holiday', `It is ${h.name}. ${h.blurb}`, [], true);
  const p = sim.player; if (p && !p.dummy) sim.alerts.push({ kind: 'holiday', title: h.name, text: `${h.blurb}${h.major ? ' The shops and offices are closed.' : ''} Open the City tab for things to do.` });
}

export function holidayAction(sim, what, id) {
  const p = sim.player, h = todayHoliday(sim); if (!h) return holReply(false, 'There is no holiday today.'); if (p.arrested) return holReply(false, 'Not from a cell.'); if (p.age < 3) return holReply(false, 'Too young.');
  const hr = hourOf(sim.t);
  if (what === 'celebrate') {
    if (done(p, h, 'c')) return holReply(false, `You have celebrated ${h.name} already.`); if (p.in != null) return holReply(false, 'Go out into the town.'); const cost = h.id === 'xmas' || h.id === 'thanksgiving' ? 0 : CELEBRATE_COST; if (p.money < cost) return holReply(false, `That costs $${cost}.`);
    p.money -= cost; mark(p, h, 'c'); p.needs.fun = clamp(p.needs.fun + 35); p.needs.social = clamp(p.needs.social + 30); p.mood = clamp((p.mood ?? 50) + 10); return holReply(true, CELEBRATE[h.id] + (cost ? ` ($${cost})` : ''));
  }
  if (what === 'gift') {
    if (!h.gift) return holReply(false, `Nobody gives gifts on ${h.name}.`); const n = sim.byId[+id]; if (!n || n.alive === false || n === p) return holReply(false, 'Give it to whom?'); if (done(p, h, 'g', n.id)) return holReply(false, `You have given ${first(n.name)} something already.`); if (p.money < GIFT_COST) return holReply(false, `A gift is $${GIFT_COST}.`);
    p.money -= GIFT_COST; mark(p, h, 'g', n.id); const r = rel(p, n), r2 = rel(n, p), close = r.state === 'dating' || r.state === 'married', gain = close ? 20 : 14; r2.aff = clamp(r2.aff + gain, -100, 100); r2.trust = clamp(r2.trust + 3); r.aff = clamp(r.aff + 3, -100, 100); n.mood = clamp((n.mood ?? 50) + 6);
    return holReply(true, `${first(n.name)} opens it and smiles${close ? ' (a good one, from you)' : ''} ($${GIFT_COST}).`);
  }
  if (what === 'dinner') {
    if (h.id !== 'thanksgiving' && h.id !== 'xmas') return holReply(false, 'The big dinner is at Thanksgiving and Christmas.'); if (done(p, h, 'd')) return holReply(false, 'The table has been laid already today.'); if (!p.home || p.in !== p.home.id) return holReply(false, 'Cook at home.'); if (p.money < DINNER_COST) return holReply(false, `The dinner costs $${DINNER_COST}.`);
    p.money -= DINNER_COST; mark(p, h, 'd'); let n = 0; for (const m of (p.hh || [])) if (m !== p && m.alive !== false) { rel(m, p).aff = clamp(rel(m, p).aff + 8, -100, 100); rel(p, m).aff = clamp(rel(p, m).aff + 4, -100, 100); n++; }
    p.needs.hunger = clamp(p.needs.hunger + 50); p.needs.fun = clamp(p.needs.fun + 15); return holReply(true, n ? `You host dinner for ${n} at home. Nobody leaves hungry ($${DINNER_COST}).` : `A quiet dinner for one, but a good one ($${DINNER_COST}).`);
  }
  if (h.id !== 'halloween') return holReply(false, 'What?');
  if (what === 'candy') { if (p.money < CANDY_BAG) return holReply(false, `A bag of sweets is $${CANDY_BAG}.`); ensureInv(p); let n = 0; for (let i = 0; i < 4; i++) if (placeItem(p, 'candy')) n++; if (!n) return holReply(false, 'You have nowhere to put it.'); p.money -= CANDY_BAG; return holReply(true, `A bag of ${n} sweets for $${CANDY_BAG}.`); }
  if (what === 'trickortreat') {
    if (p.age < 4 || p.age > 13) return holReply(false, 'Trick or treating is for children.'); if (hr < 17 || hr >= 21) return holReply(false, 'Go out after five in the evening.'); if (p.in != null) return holReply(false, 'Be out on the streets.'); if (done(p, h, 't')) return holReply(false, 'You have a full bag already.');
    ensureInv(p); let n = 0; for (let i = 0; i < 5; i++) if (placeItem(p, 'candy')) n++; mark(p, h, 't'); p.needs.fun = clamp(p.needs.fun + 25); return holReply(true, `Door to door in a paper costume: ${n} sweets in the bag.`);
  }
  if (what === 'handout') {
    if (p.age < 14) return holReply(false, 'That is for the grown-ups.'); if (hr < 17 || hr >= 21) return holReply(false, 'The children are out between five and nine.');
    const held = (p.inv ? p.inv.c.reduce((a, c) => a + (c.items.candy || 0), 0) : 0); if (!held) return holReply(false, 'You have no sweets: buy a bag.');
    const kids = sim.npcs.filter(n => n.age >= 4 && n.age <= 13 && n.alive !== false && !n.arrested).slice(0, held); if (!kids.length) return holReply(false, 'No children about.');
    let left = kids.length; for (const c of p.inv.c) { while (left > 0 && (c.items.candy || 0) > 0) { c.items.candy--; left--; } if (!c.items.candy) Reflect.deleteProperty(c.items, 'candy'); }
    for (const k of kids) { const r = rel(k, p); r.aff = clamp(r.aff + 5, -100, 100); k.mood = clamp((k.mood ?? 50) + 8); } p.needs.social = clamp(p.needs.social + 10); return holReply(true, `${kids.length} children come to the door in costume. You are the house with good sweets.`);
  }
  return holReply(false, 'What?');
}
