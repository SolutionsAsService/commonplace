import { RNG } from './rng.js';
import { FIRST_F, FIRST_M, LAST } from './data.js';
import { WTHEMES } from './themes.js';

// Generated town history: a founding story, dated events tied to real buildings, and a build year for every building.
// It has its own RNG stream (never sim.rng), so it cannot change who lives where or how the first day plays out.
const ORIGIN = {
  river: ['a ferry crossing where the road met the river', 'a mill race and a ford'],
  coastal: ['a fishing harbour and a salt works', 'a landing for coastal steamers'],
  mountain: ['a lumber camp at the foot of the pass', 'a silver claim and a toll road'],
  desert: ['a well and a railway water stop', 'an irrigation canal dug by hand'],
  industrial: ['a foundry beside a railway yard', 'a brickworks and a company store'],
};
const ORIGIN_BY_WATER = {
  meadow: ['a crossroads on dry ground', 'a market green and a well'],
  lake: ['a landing on the lake', 'a fishing quay and a boat shed'],
  canal: ['a canal lock and a towpath', 'a bridgekeeper\'s cottage and a basin'],
  delta: ['two channels and a ford', 'a ferry between the banks'],
  fork: ['the fork in the water and a mill race', 'a landing where the channels part'],
};
const BY_WATER = {
  meadow: [['dry', 'The Dry Summer', y => `No water ran through town in ${y}. The green became a market and the well a meeting place.`, ['hall', 'market']]],
  lake: [['regatta', 'The First Regatta', y => `Boats raced the length of the lake in ${y}. The quay has been crowded every summer since.`, ['market']]],
  canal: [['lock', 'The Lock Opened', y => `The first lock gates swung in ${y}. Cargo barges tied the town to the next county.`, ['mill']]],
  delta: [['ford', 'The Ford Was Bridged', y => `A bridge replaced the old ford in ${y}; the ferryman became the first toll keeper.`, ['market']]],
  fork: [['fork', 'The Channels Divided', y => `A flood in ${y} cut a second channel and left the mill on an island.`, ['mill']]],
};
const COMMON = [
  ['fire', 'The Great Fire', y => `A fire in ${y} took a whole row of timber shopfronts. The town rebuilt in brick and made a rule about chimneys.`, ['hall', 'diner', 'books']],
  ['election', 'The Close Vote', y => `The ${y} mayoral vote was settled by eleven ballots. Both candidates kept their grudge for thirty years.`, ['hall']],
  ['school', 'The School Opens', y => `Lessons began in ${y} with forty children and one stove. Half the town can still name the first teacher.`, ['school']],
  ['boom', 'The Boom Years', y => `After ${y} the population doubled in a decade and the main streets were paved.`, ['market']],
  ['closure', 'The Closing', y => `A big employer shut its doors in ${y}. A third of the town left; the rest learned to open small shops.`, ['mill']],
  ['festival', 'The First Lantern Night', y => `In ${y} residents hung lanterns along the streets to light a stranded wedding party home. They have done it every autumn since.`, ['hall', 'bar']],
  ['clinic', 'The Fever Winter', y => `A fever winter in ${y} filled the schoolroom with cots. The clinic was founded the next spring.`, ['clinic']],
  ['library', 'The Bookshop Bequest', y => `In ${y} a retired teacher left her whole library to the town, and the bookshop grew round it.`, ['books']],
];
const BY_THEME = {
  river: [['flood', 'The Spring Flood', y => `The river rose over the promenade in ${y}. The bridges held; the lower streets were rebuilt a metre higher.`, ['mill']]],
  coastal: [['storm', 'The Great Storm', y => `A gale in ${y} wrecked half the fishing fleet. The lighthouse stood, and the harbour wall was rebuilt twice as high.`, ['light']], ['harbour', 'The Harbour Dredged', y => `Dredging in ${y} let larger boats reach the quay, and the town trade tripled.`, ['market']]],
  mountain: [['slide', 'The Rockslide', y => `A slide in ${y} closed the pass for a winter. The town lived on stored flour and the school stove.`, ['hall']], ['pass', 'The Pass Road Opens', y => `The road over the pass opened in ${y}. Strangers arrived the same month.`, ['market']]],
  desert: [['drought', 'The Long Dry', y => `In ${y} the canal ran thin for two summers. Water rights became the only subject at the town hall.`, ['hall']], ['rail', 'The Railway Comes', y => `The railway reached the water stop in ${y} and the well became a market.`, ['market']]],
  industrial: [['strike', 'The Foundry Strike', y => `A strike in ${y} lasted nine weeks. The mill kept its doors shut and the diner fed the picket for free.`, ['mill', 'diner']], ['smog', 'The Grey Winter', y => `A windless winter in ${y} sat soot on the whole town. Chimney rules followed.`, ['clinic']]],
};
const BUILT = { hall: [0, 14], court: [20, 110], fire: [30, 100], gym: [100, 170], gunshop: [20, 120], mill: [8, 30], school: [14, 45], clinic: [40, 90], police: [50, 110], bar: [10, 80], diner: [30, 100], books: [20, 100], market: [25, 90], ledger: [30, 100], cafe: [70, 160], bakery: [10, 90], hardware: [10, 80], shelter: [140, 170], tower: [150, 185], hotel: [100, 170], bank: [20, 120], apts: [90, 175] };

export function genHistory(sim) {
  const w = sim.world, th = sim.theme || 'river', rng = new RNG((sim.seed ^ 0x7a11c0de) >>> 0), now = 2026;
  const founded = w.foundedYear || 1840 + rng.int(0, 56), pick = a => a[rng.int(0, a.length - 1)];
  const founders = [pick(FIRST_F) + ' ' + pick(LAST), pick(FIRST_M) + ' ' + pick(LAST)];
  const wp = w.water || 'river', origin = pick((wp !== 'river' && ORIGIN_BY_WATER[wp]) || ORIGIN[th] || ORIGIN.river);
  const first = bk => w.bldgs.find(b => b.kind === bk);
  const WATER_EVENT_IDS = ['flood', 'storm', 'harbour'], wetEvents = (BY_THEME[th] || []).filter(e =>
    !(WATER_EVENT_IDS.includes(e[0]) && wp !== 'river') && !(e[0] === 'drought' && wp !== 'canal'));
  const pool = COMMON.concat(wetEvents).concat(BY_WATER[wp] || []); rng.shuffle(pool);
  const picks = pool.slice(0, Math.min(pool.length, 7)).map(e => ({ ...e })), span = now - founded - 14;
  const events = picks.map((e, i) => {
    const year = founded + 8 + Math.round((i + rng.next() * 0.8) * span / picks.length), kinds = e[3], tgt = kinds.map(first).find(Boolean);
    return { id: e[0], year, title: e[1], text: e[2](year), bid: tgt ? tgt.id : null };
  }).sort((a, b) => a.year - b.year);
  events.unshift({ id: 'founding', year: founded, title: 'The Founding', text: `${founders[0]} and ${founders[1]} settled beside ${origin}. The town takes ${founded} as its year one.`, bid: first('hall') ? first('hall').id : null });
  const built = {};
  for (const b of w.bldgs) {
    const r = BUILT[b.kind], zoneOld = b.zone === 'founders' ? 0 : b.zone === 'oldtown' ? 0.15 : b.zone === 'core' ? 0.8 : 0.4;
    let y;
    if (b.kind === 'light') y = founded + 25 + rng.int(0, 30);
    else if (b.kind === 'house') y = Math.round(founded + 10 + (now - founded - 30) * Math.min(1, zoneOld + rng.next() * 0.55));
    else if (r) y = Math.min(now - 1, founded + r[0] + rng.int(0, Math.max(1, r[1] - r[0])));
    else y = founded + rng.int(20, 120);
    built[b.id] = Math.min(now - 1, y);
  }
  for (const e of events) if (e.bid != null && e.id !== 'founding') built[e.bid] = Math.min(built[e.bid], e.year > built[e.bid] ? built[e.bid] : e.year - 1);   // a building that "happened" must exist
  const byBuilding = {}; for (const e of events) if (e.bid != null) (byBuilding[e.bid] = byBuilding[e.bid] || []).push(e.id);
  return { theme: th, founded, founders, origin, events, built, byBuilding, read: [] };
}

export const plaqueOf = (sim, b) => {
  const h = sim.history; if (!h || b == null) return null;
  const ev = (h.byBuilding[b.id] || []).map(id => h.events.find(e => e.id === id)).filter(Boolean);
  return { built: h.built[b.id], events: ev };
};

// Reading the archive at the town hall: one entry per visit, a little writing practice each, and a lead for a story.
export function historyAction(sim, what) {
  const p = sim.player, h = sim.history, hall = sim.world.bldgs.find(b => b.kind === 'hall');
  if (what !== 'archive') return { ok: false, text: 'Unknown history action.' };
  if (!hall || p.in !== hall.id) return { ok: false, text: `Go to ${hall ? hall.name || hall.title : 'the town hall'} to read the archive.` };
  const next = h.events.find(e => !h.read.includes(e.id));
  if (!next) return { ok: true, text: 'You have read the whole archive.' };
  h.read.push(next.id); p.skills.writing = Math.min(100, p.skills.writing + 1);
  return { ok: true, text: `${next.title} (${next.year}): ${next.text}` };
}
