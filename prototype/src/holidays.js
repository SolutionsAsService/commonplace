// What a holiday does: the town's mood rises, families draw closer, and the player can celebrate, give gifts, hand out and collect
// Halloween candy, and host a holiday dinner. Each is once per holiday. Shops close on the major ones (calendar.js).
import { DAY, clamp, log, rel, first, bld } from './state.js';
import { holidayOnDay, nextHoliday, termBreak, noteQuiet } from './calendar.js';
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
  easter: 'Church bells, a ham dinner and a long hunt for the last painted egg.', mothers: 'Breakfast in bed, a card you made yourself and flowers from the market.', fathers: 'A barbecue, a tie nobody will wear and a nap on the sofa.', graduation: 'You watch the caps go up on the school lawn and clap until your hands sting.',
  newyear: 'You see the first sunrise of the year from the green with a thermos of coffee.', valentine: 'A card, a dance at the hall, and a lot of people pretending not to look at each other.', memorial: 'You stand for the parade and the wreaths, then eat too much at a barbecue.',
  july4: 'Burgers, a ball game on the green, and fireworks that make the dog hide.', labor: 'A last picnic of the summer on the riverbank.', halloween: 'You walk the streets among tiny witches and pirates, and carve a pumpkin.',
  thanksgiving: 'You lean on a neighbour\'s fence and talk until the pies come out.', xmaseve: 'Carols on the green and everyone holding a paper cup of cider.', xmas: 'Presents on the porch, a long walk, an empty street and a warm window in every house.', nye: 'You count down in the square with half the town.',
};

// each morning: the holiday arrives
// who has a birthday today (the same test the ageing uses)
export const birthdaysToday = sim => { const d = holDay(sim), k = d % 365; return sim.npcs.filter(n => n.alive !== false && n.bday === k && !n.dummy); };
export function holidayDaily(sim) {
  const d = holDay(sim); if (sim.holidaySeen === d) return; sim.holidaySeen = d;
  const bd = birthdaysToday(sim); for (const n of bd) n.mood = clamp((n.mood ?? 50) + 8);
  const pl = sim.player; if (pl && !pl.dummy && bd.includes(pl)) noteQuiet(sim, { kind: 'birthday', title: 'Happy birthday', text: `It is your birthday. Throw a party from the City tab, or just enjoy the day.` }, log);
  const br = termBreak(d), prev = termBreak(d - 1); if (br && !prev) log(sim, 'school', `School is out: ${br.name} begins.`, [], true); else if (!br && prev) log(sim, 'school', `School is back after ${prev.name}.`, [], true);
  const h = todayHoliday(sim); if (!h) return;
  for (const n of sim.npcs) { if (n.alive === false || n.arrested || n.dummy) continue; n.mood = clamp((n.mood ?? 50) + (h.major ? 10 : 7)); }
  if (h.id === 'thanksgiving' || h.id === 'xmas' || h.id === 'xmaseve') for (const n of sim.npcs) { if (!n.hh) continue; for (const m of n.hh) if (m !== n && m.alive !== false) { const r = rel(n, m); r.aff = clamp(r.aff + 2, -100, 100); } }
  log(sim, 'holiday', `It is ${h.name}. ${h.blurb}`, [], true);
  const p = sim.player; if (p && !p.dummy) noteQuiet(sim, { kind: 'holiday', title: h.name, text: `${h.blurb}${h.major ? ' The shops and offices are closed.' : ''} Open the City tab for things to do.` }, log);
}

export function holidayAction(sim, what, id) {
  const p = sim.player, h = todayHoliday(sim); if (p.arrested) return holReply(false, 'Not from a cell.'); if (p.age < 3) return holReply(false, 'Too young.');
  const hr = hourOf(sim.t), today = { id: 'bday', year: Math.floor(holDay(sim) / 365) };
  if (what === 'bgift') {
    const n = sim.byId[+id]; if (!n || n === p || !birthdaysToday(sim).includes(n)) return holReply(false, 'It is not their birthday.'); if (done(p, today, 'bg', n.id)) return holReply(false, 'You have wished them already.'); if (p.money < 20) return holReply(false, 'A birthday present is $20.');
    p.money -= 20; mark(p, today, 'bg', n.id); const r2 = rel(n, p); r2.aff = clamp(r2.aff + 10, -100, 100); r2.trust = clamp(r2.trust + 2); n.mood = clamp((n.mood ?? 50) + 6); return holReply(true, `${first(n.name)} is touched that you remembered ($20).`);
  }
  if (what === 'bparty') {
    if (!birthdaysToday(sim).includes(p)) return holReply(false, 'A party is for your own birthday.'); if (done(p, today, 'bp')) return holReply(false, 'You have thrown it already.'); if (!p.home || p.in !== p.home.id) return holReply(false, 'Host it at home.'); if (p.money < 60) return holReply(false, 'A party is $60.');
    const guests = Object.keys(p.rel).map(Number).map(i => sim.byId[i]).filter(n => n && n.alive !== false && n !== p && n.age >= 6 && rel(p, n).aff > 10).sort((a, b) => rel(p, b).aff - rel(p, a).aff).slice(0, 8); p.money -= 60; mark(p, today, 'bp');
    for (const g of guests) { const r = rel(g, p); r.aff = clamp(r.aff + 6, -100, 100); g.mood = clamp((g.mood ?? 50) + 8); } p.needs.fun = clamp(p.needs.fun + 30); p.needs.social = clamp(p.needs.social + 35); p.mood = clamp((p.mood ?? 50) + 10);
    return holReply(true, guests.length ? `${guests.length} friends come, with a cake. Best birthday in years ($60).` : 'Nobody you know well enough came, but the cake was good ($60).');
  }
  if (!h) return holReply(false, 'There is no holiday today.');
  if (what === 'celebrate') {
    if (done(p, h, 'c')) return holReply(false, `You have celebrated ${h.name} already.`); if (p.in != null) return holReply(false, 'Go out into the town.'); const cost = h.id === 'xmas' || h.id === 'thanksgiving' ? 0 : CELEBRATE_COST; if (p.money < cost) return holReply(false, `That costs $${cost}.`);
    p.money -= cost; mark(p, h, 'c'); p.needs.fun = clamp(p.needs.fun + 35); p.needs.social = clamp(p.needs.social + 30); p.mood = clamp((p.mood ?? 50) + 10); return holReply(true, CELEBRATE[h.id] + (cost ? ` ($${cost})` : ''));
  }
  if (what === 'gift') {
    if (!h.gift) return holReply(false, `Nobody gives gifts on ${h.name}.`); const n = sim.byId[+id]; if (!n || n.alive === false || n === p) return holReply(false, 'Give it to whom?'); if (done(p, h, 'g', n.id)) return holReply(false, `You have given ${first(n.name)} something already.`); if (p.money < GIFT_COST) return holReply(false, `A gift is $${GIFT_COST}.`);
    p.money -= GIFT_COST; mark(p, h, 'g', n.id); const r = rel(p, n), r2 = rel(n, p), close = r.state === 'dating' || r.state === 'married', parent = ((h.id === 'mothers' && n.sex === 'f') || (h.id === 'fathers' && n.sex === 'm')) && (p.parents || []).includes(n.id), gain = parent ? 25 : close ? 20 : 14; r2.aff = clamp(r2.aff + gain, -100, 100); r2.trust = clamp(r2.trust + 3); r.aff = clamp(r.aff + 3, -100, 100); n.mood = clamp((n.mood ?? 50) + 6);
    return holReply(true, `${first(n.name)} opens it and smiles${parent ? ' (it means the world to a parent)' : close ? ' (a good one, from you)' : ''} ($${GIFT_COST}).`);
  }
  if (what === 'dinner') {
    if (h.id !== 'thanksgiving' && h.id !== 'xmas') return holReply(false, 'The big dinner is at Thanksgiving and Christmas.'); if (done(p, h, 'd')) return holReply(false, 'The table has been laid already today.'); if (!p.home || p.in !== p.home.id) return holReply(false, 'Cook at home.'); if (p.money < DINNER_COST) return holReply(false, `The dinner costs $${DINNER_COST}.`);
    p.money -= DINNER_COST; mark(p, h, 'd'); let n = 0; for (const m of (p.hh || [])) if (m !== p && m.alive !== false) { rel(m, p).aff = clamp(rel(m, p).aff + 8, -100, 100); rel(p, m).aff = clamp(rel(p, m).aff + 4, -100, 100); n++; }
    p.needs.hunger = clamp(p.needs.hunger + 50); p.needs.fun = clamp(p.needs.fun + 15); return holReply(true, n ? `You host dinner for ${n} at home. Nobody leaves hungry ($${DINNER_COST}).` : `A quiet dinner for one, but a good one ($${DINNER_COST}).`);
  }
  if (h.id !== 'halloween' && h.id !== 'easter') return holReply(false, 'What?'); const eve = h.id === 'halloween';
  if (what === 'candy') { if (p.money < CANDY_BAG) return holReply(false, `A bag of sweets is $${CANDY_BAG}.`); ensureInv(p); let n = 0; for (let i = 0; i < 4; i++) if (placeItem(p, 'candy')) n++; if (!n) return holReply(false, 'You have nowhere to put it.'); p.money -= CANDY_BAG; return holReply(true, `A bag of ${n} sweets for $${CANDY_BAG}.`); }
  if (what === 'trickortreat') {
    if (p.age < 4 || p.age > 13) return holReply(false, 'Trick or treating is for children.'); if (eve && (hr < 17 || hr >= 21)) return holReply(false, 'Go out after five in the evening.'); if (!eve && (hr < 9 || hr >= 17)) return holReply(false, 'The egg hunt is between nine and five.'); if (p.in != null) return holReply(false, 'Be out on the streets.'); if (done(p, h, 't')) return holReply(false, 'You have a full bag already.');
    ensureInv(p); let n = 0; for (let i = 0; i < 5; i++) if (placeItem(p, 'candy')) n++; mark(p, h, 't'); p.needs.fun = clamp(p.needs.fun + 25); return holReply(true, eve ? `Door to door in a paper costume: ${n} sweets in the bag.` : `You find ${n} painted eggs, and a chocolate one at the end.`);
  }
  if (what === 'handout') {
    if (p.age < 14) return holReply(false, 'That is for the grown-ups.'); if (eve && (hr < 17 || hr >= 21)) return holReply(false, 'The children are out between five and nine.'); if (!eve && (hr < 9 || hr >= 17)) return holReply(false, 'The egg hunt is between nine and five.');
    const held = (p.inv ? p.inv.c.reduce((a, c) => a + (c.items.candy || 0), 0) : 0); if (!held) return holReply(false, 'You have no sweets: buy a bag.');
    const kids = sim.npcs.filter(n => n.age >= 4 && n.age <= 13 && n.alive !== false && !n.arrested).slice(0, held); if (!kids.length) return holReply(false, 'No children about.');
    let left = kids.length; for (const c of p.inv.c) { while (left > 0 && (c.items.candy || 0) > 0) { c.items.candy--; left--; } if (!c.items.candy) Reflect.deleteProperty(c.items, 'candy'); }
    for (const k of kids) { const r = rel(k, p); r.aff = clamp(r.aff + 5, -100, 100); k.mood = clamp((k.mood ?? 50) + 8); } p.needs.social = clamp(p.needs.social + 10); return holReply(true, eve ? `${kids.length} children come to the door in costume. You are the house with good sweets.` : `${kids.length} children race across the green after the eggs you hid.`);
  }
  return holReply(false, 'What?');
}
