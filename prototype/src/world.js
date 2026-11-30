import { RNG } from './rng.js';
import { ZONES } from './data.js';

export const W = 36, H = 28;
export const T = { GRASS: 0, ROAD: 1, WALK: 2, WATER: 3, PLAZA: 4, BRIDGE: 5, BLDG: 6, TREE: 7, PARK: 8 };
export const WALKABLE = new Set([T.GRASS, T.ROAD, T.WALK, T.PLAZA, T.BRIDGE, T.PARK]);
export const COST = { [T.GRASS]: 2.2, [T.ROAD]: 2.6, [T.WALK]: 1, [T.PLAZA]: 1, [T.BRIDGE]: 1, [T.PARK]: 1.2 };

// Maplewood preset. Every door faces +y (screen lower-left) so it is visible in the isometric view.
// [kind, x, y, w, h(depth), floors, zone, name?]
const LAYOUT = [
  ['hall',   5, 2, 6, 5, 3, 'founders'],
  ['school', 0, 1, 4, 5, 2, 'oldtown'],
  ['house',  11, 2, 3, 4, 2, 'oldtown'],
  ['books',  16, 7, 3, 3, 2, 'downtown', 'Riverbend Books'],
  ['diner',  19, 7, 3, 3, 1, 'downtown', 'Maplewood Diner'],
  ['ledger', 22, 7, 2, 3, 3, 'downtown'],
  ['mill',   26, 1, 4, 5, 3, 'millrace'],
  ['house',  26, 7, 2, 3, 2, 'millrace'],
  ['house',  28, 7, 2, 3, 2, 'millrace'],
  ['house',  0, 7, 2, 3, 2, 'oldtown'],
  ['house',  2, 7, 3, 3, 2, 'oldtown'],
  ['house',  1, 14, 3, 4, 2, 'oldtown'],
  ['house',  4, 14, 3, 4, 2, 'oldtown'],
  ['house',  7, 14, 3, 4, 2, 'oldtown'],
  ['house',  10, 14, 3, 4, 2, 'oldtown'],
  ['apts',   16, 14, 5, 4, 4, 'riverside', 'Riverside Apts'],
  ['market', 21, 14, 3, 4, 1, 'riverside'],
  ['bar',    24, 14, 3, 4, 2, 'riverside'],
  ['police', 27, 14, 3, 4, 2, 'riverside'],
  ['house',  1, 22, 3, 3, 2, 'larkspur'],
  ['house',  4, 22, 3, 3, 2, 'larkspur'],
  ['house',  7, 22, 3, 3, 2, 'larkspur'],
  ['clinic', 10, 22, 4, 3, 2, 'larkspur'],
  ['light',  34, 3, 1, 1, 6, 'riverside', 'Maple Point Lighthouse'],
];

export function genWorld(seed) {
  const rng = new RNG(seed ^ 0x9e3779b9);
  const tiles = new Uint8Array(W * H).fill(T.GRASS);
  const set = (x, y, t) => { if (x >= 0 && y >= 0 && x < W && y < H) tiles[y * W + x] = t; };
  const get = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? T.WATER : tiles[y * W + x];
  const rect = (x0, y0, x1, y1, t) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, t); };

  rect(30, 0, 33, H - 1, T.WATER);                       // river
  rect(0, 11, 29, 12, T.ROAD); rect(14, 0, 15, H - 1, T.ROAD);
  rect(0, 19, 29, 20, T.ROAD); rect(24, 0, 25, 10, T.ROAD); rect(0, 26, 29, 27, T.ROAD);
  rect(30, 11, 33, 12, T.BRIDGE);
  rect(5, 7, 13, 9, T.PLAZA); rect(0, 10, 13, 10, T.WALK);                            // Founders Square
  rect(16, 0, 23, 5, T.PARK); rect(16, 21, 29, 25, T.PARK); // two parks
  // sidewalks beside every road
  const road = (x, y) => get(x, y) === T.ROAD;
  for (let y = 0; y < H; y++) for (let x = 0; x < 30; x++) {
    if (get(x, y) === T.GRASS || get(x, y) === T.PARK) {
      if (road(x - 1, y) || road(x + 1, y) || road(x, y - 1) || road(x, y + 1)) {
        if (get(x, y) === T.GRASS) set(x, y, T.WALK);
      }
    }
  }
  const bldgs = [];
  let id = 0;
  for (const [kind, x, y, w, h, floors, zone, name] of LAYOUT) {
    const z = ZONES[zone];
    const b = { id: id++, kind, x, y, w, h, floors, zone, name: name || null,
      door: { x: x + Math.floor(w / 2), y: y + h - 1 }, front: { x: x + Math.floor(w / 2), y: y + h },
      wall: rng.pick(z.wall), wall2: rng.pick(z.wall), accent: rng.chance(0.5) ? z.a : z.b, accent2: rng.chance(0.5) ? z.b : z.a,
      roof: kind === 'hall' ? 'clock' : kind === 'mill' ? 'saw' : kind === 'light' ? 'light' : rng.pick(['flat', 'gable', 'flat', 'cornice']),
      seed: rng.int(1, 1e6) };
    if (kind === 'apts') { b.units = []; }
    bldgs.push(b);
    if (kind !== 'light') rect(x, y, x + w - 1, y + h - 1, T.BLDG); else set(x, y, T.BLDG);
  }
  // paths from every door-front down to the nearest walkable road/walk
  for (const b of bldgs) {
    if (b.kind === 'light') continue;
    let { x, y } = b.front;
    if (get(x, y) === T.GRASS || get(x, y) === T.PARK) set(x, y, T.WALK);
    for (let k = 0; k < 8; k++) {
      const t = get(x, y);
      if (t === T.ROAD || t === T.PLAZA) break;
      if (t === T.GRASS || t === T.PARK) set(x, y, T.WALK);
      y++;
    }
  }
  // park paths
  for (let x = 16; x <= 23; x++) set(x, 3, T.WALK); for (let y = 0; y <= 5; y++) set(19, y, T.WALK);
  for (let x = 16; x <= 29; x++) set(x, 23, T.WALK); for (let y = 21; y <= 25; y++) set(22, y, T.WALK);
  // trees: seeded, only on grass, never on paths or beside a door
  const trees = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (get(x, y) !== T.GRASS && get(x, y) !== T.PARK) continue;
    if (x >= 30 && x <= 33) continue;
    const near = bldgs.some(b => Math.abs(b.front.x - x) <= 1 && Math.abs(b.front.y - y) <= 1);
    const park = get(x, y) === T.PARK;
    if (!near && rng.chance(park ? 0.16 : 0.1)) { set(x, y, T.TREE); trees.push({ x, y, hue: rng.pick(['#e09e4d', '#bb4d24', '#d9a441', '#d96b8a', '#6b8a4e', '#c9742e']), r: rng.range(0.8, 1.15) }); }
  }
  const lamps = [], benches = [];
  for (let x = 2; x < 30; x += 5) lamps.push({ x, y: 10 }, { x: x + 1, y: 13 }, { x, y: 21 });
  for (let y = 2; y < 27; y += 6) lamps.push({ x: 13, y });
  [[17,4],[21,4],[18,24],[25,24],[7,10],[11,10]].forEach(([x, y]) => benches.push({ x, y }));
  const spots = []; // outdoor relax spots (park benches, plaza)
  for (const b of benches) spots.push({ x: b.x, y: b.y });
  for (let i = 0; i < 6; i++) spots.push({ x: 6 + i * 1.2, y: 8 });
  return { W, H, tiles, bldgs, trees, lamps, benches, spots, fountain: { x: 22, y: 23 } };
}

export function walkable(world, x, y) { return x >= 0 && y >= 0 && x < W && y < H && WALKABLE.has(world.tiles[y * W + x]); }

// A* over tiles (4-neighbour). Returns array of {x,y} tile centres from start (exclusive) to goal (inclusive), or null.
export function findPath(world, sx, sy, gx, gy) {
  sx |= 0; sy |= 0; gx |= 0; gy |= 0;
  if (!walkable(world, gx, gy) || !walkable(world, sx, sy)) return null;
  if (sx === gx && sy === gy) return [];
  const N = W * H, g = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const open = [[0, sy * W + sx]]; g[sy * W + sx] = 0;
  const h = (i) => Math.abs((i % W) - gx) + Math.abs(((i / W) | 0) - gy);
  while (open.length) {
    let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
    const [, cur] = open.splice(bi, 1)[0];
    if (closed[cur]) continue; closed[cur] = 1;
    const cx = cur % W, cy = (cur / W) | 0;
    if (cx === gx && cy === gy) { const p = []; let c = cur; while (c !== sy * W + sx) { p.push({ x: c % W, y: (c / W) | 0 }); c = from[c]; } return p.reverse(); }
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (!walkable(world, nx, ny)) continue;
      const ni = ny * W + nx; if (closed[ni]) continue;
      const ng = g[cur] + COST[world.tiles[ni]];
      if (ng < g[ni]) { g[ni] = ng; from[ni] = cur; open.push([ng + h(ni), ni]); }
    }
  }
  return null;
}
