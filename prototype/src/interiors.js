// Room layouts for the cutaway interior view. Pure data: the renderer draws them, the sim picks standing spots from them.
export const IW = 9, IH = 7;
const F = (k, x, y, w, h, z, c) => ({ k, x, y, w, h, z, c });
export const SETS = {
  home: [F('bed', 0, 0, 2, 3, .55, '#7a5a8a'), F('nightstand', 2, 0, 1, 1, .5), F('shelf', 0, 4, 1, 2, 2.2), F('rug', 3, 2, 3, 3, 0, '#6b3a46'), F('sofa', 4, 0, 3, 1, .8, '#bb4d24'),
    F('table', 4, 3, 2, 1, .45), F('kitchen', 8, 1, 1, 4, 1.15), F('stool', 7, 5, 1, 1, .6), F('plant', 8, 6, 1, 1, 1.1), F('lamp', 3, 0, 1, 1, 1.5), F('record', 0, 6, 1, 1, .8)],
  diner: [F('counter', 1, 1, 6, 1, 1), F('stool', 1, 2, 1, 1, .6), F('stool', 3, 2, 1, 1, .6), F('stool', 5, 2, 1, 1, .6), F('booth', 0, 4, 2, 2, .8, '#ab554c'), F('booth', 3, 4, 2, 2, .8, '#ab554c'), F('booth', 6, 4, 2, 2, .8, '#ab554c'), F('grill', 8, 0, 1, 3, 1.3), F('neon', 3, 0, 3, 1, 1.9)],
  books: [F('shelf', 0, 0, 1, 6, 2.2), F('shelf', 2, 0, 1, 3, 2), F('shelf', 4, 0, 1, 3, 2), F('shelf', 2, 4, 3, 1, 1.4), F('counter', 6, 0, 2, 1, 1), F('chair', 7, 3, 1, 1, .7, '#bb4d24'), F('rug', 5, 2, 3, 3, 0, '#4e3041'), F('plant', 8, 6, 1, 1, 1.1)],
  ledger: [F('desk', 1, 1, 2, 1, .8), F('desk', 4, 1, 2, 1, .8), F('desk', 1, 4, 2, 1, .8), F('press', 7, 0, 2, 3, 1.5), F('board', 3, 0, 2, 1, 2), F('cabinet', 8, 5, 1, 2, 1.3), F('plant', 0, 6, 1, 1, 1.1), F('rug', 3, 3, 3, 2, 0, '#5b6378')],
  hall: [F('desk', 3, 1, 3, 1, .9), F('flag', 1, 0, 1, 1, 2.4), F('flag', 7, 0, 1, 1, 2.4), F('rug', 2, 2, 5, 3, 0, '#8a3b4e'), F('bench', 1, 5, 3, 1, .6), F('bench', 5, 5, 3, 1, .6), F('cabinet', 8, 2, 1, 2, 1.3), F('plant', 0, 6, 1, 1, 1.1)],
  market: [F('shelf', 1, 1, 1, 4, 1.4), F('shelf', 3, 1, 1, 4, 1.4), F('shelf', 5, 1, 1, 4, 1.4), F('counter', 7, 1, 1, 3, 1), F('fridge', 0, 0, 5, 1, 1.8, '#5b6378'), F('crate', 7, 5, 2, 1, .6), F('board', 7, 0, 2, 1, 2), F('plant', 0, 6, 1, 1, 1.1)],
  bar: [F('counter', 1, 1, 6, 1, 1.05), F('stool', 1, 2, 1, 1, .7), F('stool', 3, 2, 1, 1, .7), F('stool', 5, 2, 1, 1, .7), F('table', 1, 4, 1, 1, .6), F('table', 4, 4, 1, 1, .6), F('table', 7, 4, 1, 1, .6), F('jukebox', 8, 0, 1, 2, 1.6), F('neon', 2, 0, 3, 1, 2)],
  police: [F('cell', 0, 0, 2, 3, 1.6), F('cell', 2, 0, 2, 3, 1.6), F('cell', 4, 0, 2, 3, 1.6), F('desk', 7, 1, 2, 1, .8), F('board', 6, 0, 2, 1, 2), F('table', 1, 4, 3, 1, .45), F('bench', 1, 5, 3, 1, .6), F('bench', 6, 4, 2, 1, .6), F('cabinet', 8, 3, 1, 2, 1.3), F('plant', 0, 6, 1, 1, 1.1)],
  clinic: [F('cot', 0, 1, 2, 1, .6), F('cot', 0, 3, 2, 1, .6), F('desk', 4, 1, 2, 1, .8), F('cabinet', 8, 0, 1, 3, 1.5), F('bench', 4, 5, 3, 1, .6), F('plant', 8, 6, 1, 1, 1.1), F('board', 6, 0, 2, 1, 2), F('shelf', 7, 3, 1, 2, 1.6)],
  school: [F('board', 2, 0, 5, 1, 2), F('desk', 1, 2, 1, 1, .6), F('desk', 3, 2, 1, 1, .6), F('desk', 5, 2, 1, 1, .6), F('desk', 1, 4, 1, 1, .6), F('desk', 3, 4, 1, 1, .6), F('desk', 5, 4, 1, 1, .6), F('desk', 7, 3, 2, 1, .8)],
  mill: [F('machine', 0, 1, 3, 2, 1.8, '#5b6378'), F('machine', 4, 1, 3, 2, 1.8, '#6a6a78'), F('crate', 0, 5, 2, 1, .8), F('crate', 3, 5, 1, 1, .8), F('belt', 4, 4, 5, 1, .35), F('cabinet', 8, 0, 1, 1, 1.4), F('crate', 7, 5, 2, 1, .8), F('board', 7, 0, 2, 1, 2)],
};
SETS.court = [F('desk', 3, 0, 3, 1, 1.2), F('flag', 1, 0, 1, 1, 2.4), F('flag', 7, 0, 1, 1, 2.4), F('desk', 1, 2, 2, 1, .8), F('desk', 6, 2, 2, 1, .8), F('rug', 3, 2, 3, 2, 0, '#6e2b3a'), F('bench', 1, 5, 3, 1, .6), F('bench', 5, 5, 3, 1, .6), F('cabinet', 8, 2, 1, 2, 1.3)];
SETS.fire = [F('cot', 0, 1, 2, 1, .6), F('cot', 0, 3, 2, 1, .6), F('desk', 4, 1, 2, 1, .8), F('cabinet', 8, 0, 1, 3, 1.5), F('rug', 3, 3, 4, 2, 0, '#8a2b2b'), F('bench', 4, 5, 3, 1, .6), F('board', 6, 0, 2, 1, 2), F('plant', 0, 6, 1, 1, 1.1)];
SETS.gym = [F('bench', 1, 1, 3, 1, .6), F('bench', 1, 3, 3, 1, .6), F('rug', 5, 1, 3, 3, 0, '#3a4f6b'), F('cabinet', 8, 0, 1, 3, 1.5), F('desk', 4, 5, 2, 1, .8), F('plant', 8, 6, 1, 1, 1.1), F('machine', 5, 4, 2, 1, 1.2, '#5b6378'), F('board', 6, 0, 2, 1, 2)];
SETS.gunshop = [F('desk', 3, 1, 3, 1, .9), F('cabinet', 0, 0, 1, 4, 1.6), F('cabinet', 8, 0, 1, 4, 1.6), F('cabinet', 3, 3, 3, 1, .9), F('bench', 4, 6, 3, 1, .6), F('plant', 8, 6, 1, 1, 1.1), F('board', 6, 0, 2, 1, 2), F('rug', 2, 2, 4, 1, 0, '#5b6378')];
// Slice 42: places that used to borrow another room set now have their own, with 9 to 11 props each.
SETS.house = SETS.home;
SETS.bank = [F('counter', 2, 1, 5, 1, 1.1, '#c9a14a'), F('desk', 1, 3, 2, 1, .8), F('desk', 5, 3, 2, 1, .8), F('cabinet', 8, 0, 1, 3, 1.6), F('rug', 2, 4, 5, 2, 0, '#3d6b64'), F('bench', 0, 5, 2, 1, .6), F('flag', 0, 0, 1, 1, 2.4), F('plant', 8, 6, 1, 1, 1.1), F('lamp', 4, 0, 1, 1, 1.6), F('board', 6, 0, 2, 1, 2)];
SETS.hotel = [F('counter', 1, 1, 4, 1, 1), F('sofa', 6, 3, 2, 1, .8, '#bb4d24'), F('rug', 1, 3, 4, 3, 0, '#8a3b4e'), F('shelf', 7, 0, 1, 3, 2), F('plant', 0, 0, 1, 1, 1.1), F('plant', 8, 6, 1, 1, 1.1), F('lamp', 3, 0, 1, 1, 1.6), F('cabinet', 8, 3, 1, 2, 1.3), F('bench', 1, 5, 2, 1, .6), F('stool', 1, 2, 1, 1, .6), F('stool', 3, 2, 1, 1, .6)];
SETS.cafe = [F('counter', 1, 1, 4, 1, 1), F('machine', 6, 0, 2, 2, 1.5, '#5b6378'), F('table', 1, 3, 1, 1, .6), F('table', 4, 3, 1, 1, .6), F('table', 7, 3, 1, 1, .6), F('chair', 2, 3, 1, 1, .7, '#bb4d24'), F('chair', 5, 3, 1, 1, .7, '#bb4d24'), F('board', 3, 0, 2, 1, 2), F('plant', 0, 6, 1, 1, 1.1), F('stool', 1, 2, 1, 1, .6)];
SETS.bakery = [F('counter', 1, 1, 5, 1, 1), F('oven', 7, 0, 2, 2, 1.7, '#8a5a3c'), F('shelf', 0, 0, 1, 4, 1.6), F('crate', 0, 5, 2, 1, .7), F('table', 3, 4, 2, 1, .6), F('board', 3, 0, 2, 1, 2), F('plant', 8, 6, 1, 1, 1.1), F('stool', 2, 2, 1, 1, .6), F('stool', 4, 2, 1, 1, .6)];
SETS.hardware = [F('shelf', 0, 0, 1, 6, 1.8), F('shelf', 2, 1, 1, 4, 1.6), F('shelf', 4, 1, 1, 4, 1.6), F('counter', 6, 1, 2, 1, 1), F('crate', 7, 4, 2, 1, .8), F('crate', 2, 6, 2, 1, .8), F('cabinet', 8, 0, 1, 2, 1.4), F('board', 6, 0, 1, 1, 2), F('bench', 5, 5, 2, 1, .6), F('plant', 0, 6, 1, 1, 1.1)];
SETS.shelter = [F('cot', 0, 1, 2, 1, .6), F('cot', 0, 3, 2, 1, .6), F('cot', 0, 5, 2, 1, .6), F('desk', 4, 1, 2, 1, .8), F('cabinet', 8, 0, 1, 3, 1.5), F('rug', 3, 3, 4, 2, 0, '#3fa59a'), F('bench', 4, 5, 3, 1, .6), F('plant', 8, 6, 1, 1, 1.1), F('board', 6, 0, 2, 1, 2)];
SETS.tower = [F('desk', 1, 1, 2, 1, .8), F('desk', 4, 1, 2, 1, .8), F('desk', 1, 4, 2, 1, .8), F('desk', 4, 4, 2, 1, .8), F('board', 3, 0, 3, 1, 2.2), F('cabinet', 8, 0, 1, 3, 1.5), F('plant', 0, 6, 1, 1, 1.1), F('rug', 3, 2, 3, 2, 0, '#5b6378'), F('chair', 7, 3, 1, 1, .7, '#bb4d24')];
SETS.apts = SETS.home; SETS.light = SETS.home;

const cache = {};
export function layout(kind) {
  if (cache[kind]) return cache[kind];
  const items = SETS[kind] || SETS.home, blocked = new Set();
  for (const it of items) if (it.z > 0.1) for (let x = it.x; x < it.x + it.w; x++) for (let y = it.y; y < it.y + it.h; y++) blocked.add(x + ',' + y);
  const free = [];
  for (let y = 0; y < IH; y++) for (let x = 0; x < IW; x++) if (!blocked.has(x + ',' + y)) free.push({ x: x + 0.5, y: y + 0.5 });
  return (cache[kind] = { items, blocked, free, door: { x: 4.5, y: IH - 0.5 } });
}
export function inteWalk(kind, x, y) { const L = layout(kind); return x >= 0 && y >= 0 && x < IW && y < IH && !L.blocked.has(Math.floor(x) + ',' + Math.floor(y)); }
