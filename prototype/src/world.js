import { RNG } from './rng.js';
import { ZONES } from './data.js';
import { WTHEMES, tintWall, treeStyle } from './themes.js';

export const T = { GRASS: 0, ROAD: 1, WALK: 2, WATER: 3, PLAZA: 4, BRIDGE: 5, BLDG: 6, TREE: 7, PARK: 8, SAND: 9 };
// Slice 44: the water layout is chosen from the seed, so a county is not always one river with the same bridges.
export const WATER_PATTERNS = ['river', 'river', 'river', 'meadow', 'delta', 'lake', 'canal', 'river', 'meadow', 'fork'];
export const waterPattern = seed => WATER_PATTERNS[((seed >>> 0) ^ 0x5eed) % WATER_PATTERNS.length];
export const WATER_NAMES = { river: 'the river', lake: 'the lake', canal: 'the canal', delta: 'the two channels', fork: 'the fork', meadow: 'the meadow' };
export const WATER_LIGHT = { river: null, lake: 'Lake Light', canal: 'Canal Watch', delta: 'Delta Light', fork: 'Fork Beacon', meadow: 'Prairie Beacon' };
export const WATER_CUES = { river: ['towpath', 'quay'], lake: ['landing', 'quay'], canal: ['towpath', 'lock'], delta: ['ford', 'quay'], fork: ['ford', 'parting'], meadow: ['green', 'beacon'] };
export const CUE_INFO = {
  towpath: { name: 'Towpath', text: 'A worn path where horses once pulled the barges.' },
  quay: { name: 'The Quay', text: 'Boats tie up here; the planks are dark with water.' },
  landing: { name: 'Lake Landing', text: 'A short pier for the boats that cross the lake.' },
  lock: { name: 'Canal Lock', text: 'The gates lift a barge a metre at a time.' },
  ford: { name: 'The Old Ford', text: 'Stepping stones where the road once crossed.' },
  parting: { name: 'The Parting', text: 'Here the two channels split around the mill island.' },
  green: { name: 'Market Green', text: 'No river here: a well, a green and a crossroads.' },
  beacon: { name: 'Prairie Beacon', text: 'A lit marker for travellers on the dry road.' },
};


const safePattern = (p, size) => size === 'hamlet' && (p === 'delta' || p === 'fork' || p === 'lake') ? 'river' : p;   // a small town has no room for two channels or a lake bulge
export const WALKABLE = new Set([T.GRASS, T.ROAD, T.WALK, T.PLAZA, T.BRIDGE, T.PARK, T.SAND]);
export const COST = { [T.GRASS]: 2.2, [T.ROAD]: 2.6, [T.WALK]: 1, [T.PLAZA]: 1, [T.BRIDGE]: 1, [T.PARK]: 1.2, [T.SAND]: 1.8 };
export const SIZES = {
  hamlet: { W: 40, H: 34, pop: 34, name: 'Hamlet', label: 'Hamlet', nc: 3, nr: 2 },
  small: { W: 56, H: 42, pop: 62, name: 'Small Town', label: 'Small town', nc: 3, nr: 3 },
  large: { W: 72, H: 50, pop: 110, name: 'Large Town', label: 'Large town', nc: 4, nr: 4 },
  city: { W: 100, H: 66, pop: 240, name: 'City', label: 'City', nc: 6, nr: 4, core: 1.1, tall: true },
  metropolis: { W: 132, H: 86, pop: 420, name: 'Metropolis', label: 'Metropolis', nc: 8, nr: 5, core: 1.7, tall: true },
  region: { W: 160, H: 110, pop: 560, name: 'Region', label: 'Region', nc: 9, nr: 6, core: 2.0, tall: true },
};

// footprint specs: width range, depth range, floors
const SPEC = {
  house: { w: [3, 4], d: [3, 4], f: [2, 2] }, apts: { w: [5, 6], d: [4, 4], f: [4, 4] }, hall: { w: [6, 6], d: [4, 5], f: [3, 3] },
  school: { w: [5, 6], d: [4, 5], f: [2, 2] }, clinic: { w: [4, 5], d: [3, 4], f: [2, 2] }, police: { w: [4, 4], d: [3, 4], f: [2, 2] },
  books: { w: [3, 3], d: [3, 4], f: [2, 2] }, diner: { w: [3, 4], d: [3, 4], f: [1, 1] }, ledger: { w: [3, 3], d: [3, 4], f: [3, 3] },
  market: { w: [4, 4], d: [3, 4], f: [1, 1] }, bar: { w: [3, 4], d: [3, 4], f: [2, 2] }, mill: { w: [5, 6], d: [4, 5], f: [3, 3] },
  tower: { w: [4, 6], d: [4, 5], f: [10, 28] }, hotel: { w: [5, 6], d: [4, 5], f: [8, 14] }, bank: { w: [4, 5], d: [4, 4], f: [4, 6] }, shelter: { w: [3, 4], d: [3, 4], f: [1, 1] }, court: { w: [4, 5], d: [3, 4], f: [2, 2] }, fire: { w: [5, 6], d: [3, 4], f: [2, 2] }, gym: { w: [4, 5], d: [3, 4], f: [1, 2] }, gunshop: { w: [3, 4], d: [3, 4], f: [1, 1] },
  cafe: { w: [3, 3], d: [3, 3], f: [1, 2] }, bakery: { w: [3, 3], d: [3, 3], f: [1, 2] }, hardware: { w: [4, 4], d: [3, 4], f: [1, 1] },
};
const REQ = [   // big footprints first so they find a lot
  ['hall', ['founders']], ['mill', ['millrace']], ['apts', ['riverside', 'downtown']], ['school', ['oldtown', 'larkspur']], ['clinic', ['larkspur', 'oldtown']],
  ['police', ['riverside', 'downtown']], ['market', ['riverside', 'downtown']], ['bar', ['riverside', 'downtown']],
  ['books', ['downtown']], ['diner', ['downtown']], ['ledger', ['downtown']],
];
const FILL = {
  core: [['tower', 3], ['hotel', 1], ['bank', 1.1], ['apts', 0.9]],
  downtown: [['cafe', 2], ['bakery', 1.4], ['hardware', 1], ['apts', 1.6], ['house', 0.6]],
  founders: [['house', 1], ['apts', 0.3]], riverside: [['house', 2], ['apts', 0.8]], millrace: [['house', 2]],
  oldtown: [['house', 3]], larkspur: [['house', 3], ['apts', 0.2]],
};
const COURTS = ['Birch Court', 'Larch Court', 'Aspen Flats', 'Cedar Terrace', 'Rowan Lofts', 'Maple Mews'];
const STREETS = ['Main St', 'Fern Lane', 'Oak Ave', 'Elm St', 'Mill Rd', 'Harbor Way', 'Chestnut St', 'Linden Ave', 'Pine St', 'Orchard Rd'];

export function genWorld(seed, sizeKey = 'small', theme = 'river', setting = null) {
  for (let attempt = 0; attempt < 24; attempt++) {
    const w = build(seed + attempt * 7919, sizeKey, theme, setting, waterPattern(seed));
    if (w && validate(w).ok) { w.seed = seed; w.setting = setting; return w; }
  }
  throw new Error('world generation failed for seed ' + seed);
}

const bail = m => { if (process.env.WGDBG) console.log('bail:', m); return null; };
export function build(seed, sizeKey, theme = 'river', setting = null, pattern = waterPattern(seed)) {
  const TH = WTHEMES[theme] || WTHEMES.river, S = SIZES[sizeKey] || SIZES.small, rng = new RNG(seed ^ 0x9e3779b9), { W, H } = S;
  const tiles = new Uint8Array(W * H).fill(T.GRASS);
  const get = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? -1 : tiles[y * W + x];
  const set = (x, y, t) => { if (x >= 0 && y >= 0 && x < W && y < H) tiles[y * W + x] = t; };
  const rect = (x0, y0, x1, y1, t) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, t); };

  // ---- 1. a seeded water layout, with bridges wherever a road crosses it ----
  const pat = safePattern(pattern, sizeKey);
  const rw = setting && setting.rw ? setting.rw : TH.rw ? TH.rw(sizeKey) : sizeKey === 'hamlet' ? 3 : 4, base = W - rw - (sizeKey === 'hamlet' ? 4 : 5), ph = rng.range(0, 6), xr = [];
  const bands = (y) => {    const meander = Math.round(Math.sin(y * 0.28 + ph) * 1.4 + Math.sin(y * 0.11 + ph * 2) * 1.0);
    if (pat === 'meadow') return [];
    if (pat === 'lake') { const bulge = Math.abs(y - H * 0.45) < H * 0.18 ? 2 + Math.round(Math.sin(y * 0.2 + ph) * 0.8) : 0; return [[base + meander - bulge, rw + bulge * 2]]; }
    if (pat === 'delta' || pat === 'fork') { const split = pat === 'fork' && y > H * 0.6 ? Math.round((y - H * 0.6) * 0.35) : 0; return [[base + meander - 4 - split, rw - 1], [base + meander + 2 + split, rw - 1]]; }
    if (pat === 'canal') return [[Math.round(W * 0.72), 2]];
    return [[base + meander, rw]];
  };
  for (let y = 0; y < H; y++) {
    const bs = bands(y); xr[y] = bs.length ? bs[0][0] : W + rw;
    for (const [x0, w] of bs) rect(x0, y, x0 + w - 1, y, T.WATER);
  }
  const landR = Math.min(W - 2, Math.min(...xr) - 2);            // last interior x for blocks
  // ---- 2. street grid ----
  const nc = S.nc, nr = S.nr, hr = [], vr = [];
  for (let j = 0; j < nr; j++) hr.push(Math.round(2 + (j + 1) * (H - 6) / nr));            // the last one is the bottom street at H-4
  for (let i = 0; i < nc - 1; i++) vr.push(Math.round(2 + (i + 1) * (landR - 2) / nc) + rng.int(-1, 1) - 1);
  const my = hr.reduce((best, y) => Math.abs(y - H * 0.4) < Math.abs(best - H * 0.4) ? y : best, hr[0]);
  const roads = [], names = {};
  const sw = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (get(x, y) === T.GRASS) set(x, y, T.WALK); };
  for (const y of hr) sw(0, y - 1, W - 1, y + 2);
  for (const x of vr) sw(x - 1, 0, x + 2, H - 1);
  for (const y of hr) { for (let x = 0; x < W; x++) { const wtr = get(x, y) === T.WATER; set(x, y, wtr ? T.BRIDGE : T.ROAD); set(x, y + 1, get(x, y + 1) === T.WATER ? T.BRIDGE : T.ROAD); } roads.push({ o: 'h', y, x0: 0, x1: W - 1 }); }
  for (const x of vr) { for (let y = 0; y < H; y++) { set(x, y, T.ROAD); set(x + 1, y, T.ROAD); } roads.push({ o: 'v', x, y0: 0, y1: H - 1 }); }
  // promenade along the river
  for (let y = 0; y < H; y++) if (get(xr[y] - 1, y) === T.GRASS) set(xr[y] - 1, y, T.WALK);
  hr.forEach((y, i) => names['h' + y] = STREETS[i % STREETS.length]); vr.forEach((x, i) => names['v' + x] = STREETS[(i + 3) % STREETS.length]);

  // ---- 3. blocks and zoning ----
  const cols = [], rowsY = [];
  let prev = 2; for (const x of vr) { cols.push([prev, x - 2]); prev = x + 3; } cols.push([prev, landR]);
  prev = 2; for (const y of hr) { rowsY.push([prev, y - 2]); prev = y + 3; } rowsY.push([prev, H - 3]);
  const blocks = [];
  rowsY.forEach(([y0, y1], r) => cols.forEach(([x0, x1], c) => { if (x1 - x0 >= 4 && y1 - y0 >= 4) blocks.push({ x0, x1, y0, y1, r, c, w: x1 - x0 + 1, h: y1 - y0 + 1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 }); }));
  if (blocks.length < 3) return bail('blocks ' + blocks.length);
  const mainRow = hr.indexOf(my);                // the block row just north of Main St is rowsY index mainRow
  const cc = (cols.length - 1) / 2;
  for (const b of blocks) b.dist = Math.abs(b.c - Math.round(cc)) + Math.abs(b.r - mainRow) * 0.6 + (b.r === mainRow + 1 ? 0.05 : 0);
  const ordered = blocks.slice().sort((a, b) => a.dist - b.dist);
  const civic = blocks.filter(b => b.r === mainRow && b.h >= 8).sort((a, b) => a.dist - b.dist)[0] || ordered[0];
  civic.zone = 'founders';
  const lastCol = cols.length - 1;
  if (S.core) for (const b of ordered) if (!b.zone && b.dist <= S.core && b.c !== lastCol) b.zone = 'core';
  for (const b of ordered) {
    if (b.zone) continue;
    if (b.r <= mainRow && b.c === lastCol && !blocks.some(o => o.zone === 'millrace')) b.zone = 'millrace';
    else if (b.c === lastCol) b.zone = 'riverside';
    else if (b.dist <= 1.05 && (b.r === mainRow || b.r === mainRow + 1)) b.zone = 'downtown';
    else b.zone = (b.r + b.c) % 2 ? 'oldtown' : 'larkspur';
  }
  if (!blocks.some(b => b.zone === 'millrace')) { const m = blocks.filter(b => b.zone !== 'founders' && b.zone !== 'downtown' && b.h >= 6).sort((a, b) => (b.c - a.c) || (a.r - b.r))[0]; if (m) m.zone = 'millrace'; }
  if (!blocks.some(b => b.zone === 'downtown')) { const d = ordered.find(b => b !== civic && b.h >= 6); d.zone = 'downtown'; }
  // parks: far blocks that are not needed for buildings
  const parkCandidates = blocks.filter(b => ['oldtown', 'larkspur'].includes(b.zone) && b.dist >= 1.5).sort((a, b) => b.dist - a.dist);
  const parks = []; const wantParks = Math.max(1, Math.floor(blocks.length / 5)); for (const b of parkCandidates) { if (parks.length >= wantParks) break; if (blocks.filter(o => ['oldtown', 'larkspur'].includes(o.zone) && !o.park).length <= 2) break; b.park = true; parks.push(b); }
  if (!blocks.some(b => b.zone === 'larkspur' && !b.park) && !blocks.some(b => b.zone === 'oldtown' && !b.park)) return bail('no residential block');

  // ---- 4. rows (facing a street or a lane), planned kind by kind, then laid out densely ----
  const rowsAll = [];
  for (const b of blocks) {
    if (b.park) continue;
    if (b.h >= 9) {
      const two = b.h >= 11, d1 = two ? (b.zone === 'founders' ? 5 : 4) : 3, L = b.zone === 'founders' && b.h >= 13 ? 3 : 1, d2 = two ? Math.min(5, b.h - d1 - L) : 4;
      rowsAll.push({ b, zone: b.zone, x0: b.x0, x1: b.x1, yb: b.y1, d: d2, plan: [], used: 0 });
      rowsAll.push({ b, zone: b.zone, x0: b.x0, x1: b.x1, yb: b.y1 - d2 - L, d: d1, first: true, plan: [], used: 0 });
      b.lane = [b.y1 - d2 - L + 1, L];
    } else rowsAll.push({ b, zone: b.zone, x0: b.x0, x1: b.x1, yb: b.y1, d: Math.min(5, b.h - 1), plan: [], used: 0 });
  }
  const capOf = r => r.x1 - r.x0 + 1, left = r => capOf(r) - r.used;
  const fitsRow = (r, k) => r.d >= SPEC[k].d[0] && left(r) >= SPEC[k].w[0];
  const reqBase = sizeKey === 'hamlet' ? REQ : REQ.concat([['shelter', ['oldtown', 'larkspur']], ['court', ['founders', 'downtown']], ['fire', ['larkspur', 'oldtown']], ['gym', ['oldtown', 'larkspur']]].concat(sizeKey === 'small' ? [] : [['gunshop', ['millrace', 'riverside', 'oldtown']]]));
  const reqAll = S.tall ? reqBase.concat([['tower', ['core']], ['tower', ['core']], ['tower', ['core']], ['hotel', ['core', 'downtown']], ['bank', ['core', 'downtown']], ['bank', ['downtown', 'core']]]) : reqBase;
  if (S.tall) { SPEC.apts.f = [6, 10]; }
  for (const [kind, zs] of reqAll) {
    let best = null;
    for (const z of zs) { const c = rowsAll.filter(r => r.zone === z && fitsRow(r, kind)); if (kind === 'hall') c.sort((p, q) => (q.first ? 1 : 0) - (p.first ? 1 : 0) || left(q) - left(p)); else c.sort((p, q) => left(q) - left(p) || rng.next() - 0.5); if (c.length) { best = c[0]; break; } }
    if (!best) best = rowsAll.filter(r => fitsRow(r, kind)).sort((p, q) => left(q) - left(p))[0];
    if (!best) return bail('no row for ' + kind + ' rows=' + rowsAll.length + ' lefts=' + rowsAll.map(r => left(r) + '/' + r.d + r.zone[0]).join(' '));
    best.plan.push(kind); best.used += SPEC[kind].w[0] + 1;
  }
  if (S.tall) { FILL.oldtown = [['house', 1.2], ['apts', 2.2]]; FILL.larkspur = [['house', 1.2], ['apts', 2.2]]; FILL.riverside = [['house', 1], ['apts', 2.2]]; FILL.millrace = [['house', 1.2], ['apts', 1.6]]; FILL.downtown = [['cafe', 1.4], ['bakery', 1], ['hardware', 0.7], ['apts', 2.2], ['house', 0.3]]; }
  const pickFill = (r) => { const tbl = FILL[r.zone].filter(([k]) => fitsRow(r, k)); if (!tbl.length) return null; const tot = tbl.reduce((q, [, w]) => q + w, 0); let x = rng.next() * tot; for (const [k, w] of tbl) { x -= w; if (x <= 0) return k; } return tbl[0][0]; };
  for (const r of rowsAll) for (let g = 0; g < 12; g++) { const k = pickFill(r); if (!k) break; r.plan.push(k); r.used += SPEC[k].w[0] + 1; }
  // housing top-up: turn shop fillers into houses until the town can hold its people
  const planCap = () => rowsAll.reduce((c, r) => c + r.plan.reduce((q, k) => q + (k === 'apts' ? (S.tall ? 8 : 4) * 4 * 1.9 : k === 'house' ? 3.2 : 0), 0), 0);
  for (const r of rowsAll) for (let i = 0; i < r.plan.length; i++) { if (planCap() >= S.pop * 1.15) break; if (['cafe', 'bakery', 'hardware'].includes(r.plan[i]) && r.zone !== 'downtown') r.plan[i] = 'house'; }
  const bldgs = []; let id = 0, apt = 0;
  for (const r of rowsAll) {
    rng.shuffle(r.plan);
    const ks = r.plan.map(k => ({ k, w: SPEC[k].w[0] })); let free = capOf(r) - ks.reduce((q, o) => q + o.w, 0);
    for (let g = 0; g < 40 && free > 0; g++) { const o = rng.pick(ks); if (o.w < SPEC[o.k].w[1]) { o.w++; free--; } }
    const gaps = ks.length + 1, base = Math.floor(free / gaps); let x = r.x0 + base + (free - base * gaps > 0 ? 1 : 0);
    for (const o of ks) {
      const s = SPEC[o.k], d = Math.min(r.d, s.d[1]), y = r.yb - d + 1, z = ZONES[r.zone];
      const b = { id: id++, kind: o.k, x, y, w: o.w, h: d, floors: rng.int(s.f[0], s.f[1]), zone: r.zone, name: null,
        door: { x: x + Math.floor(o.w / 2), y: y + d - 1 }, front: { x: x + Math.floor(o.w / 2), y: y + d }, side: 'S',
        wall: tintWall(rng.pick(z.wall), TH), wall2: tintWall(rng.pick(z.wall), TH), accent: rng.chance(0.5) ? z.a : z.b, accent2: rng.chance(0.5) ? z.b : z.a,
        roof: o.k === 'court' || o.k === 'fire' ? 'cornice' : o.k === 'hall' ? 'clock' : o.k === 'mill' ? 'saw' : rng.pick(['flat', 'gable', 'flat', 'cornice']), seed: rng.int(1, 1e6) };
      if (b.kind === 'apts') { b.units = []; b.name = COURTS[apt++ % COURTS.length]; }
      if (b.zone === 'downtown' && (b.kind === 'cafe' || b.kind === 'bakery' || b.kind === 'hardware' || b.kind === 'apts')) b.floors = Math.max(b.floors, rng.int(1, 3));
      bldgs.push(b); x += o.w + base + (free - base * gaps > 1 ? 1 : 0);
    }
  }
  const player = bldgs.filter(b => b.kind === 'apts').sort((a, b) => (b.zone === 'riverside') - (a.zone === 'riverside'))[0];
  if (!player) return bail('no apts'); player.name = 'Riverside Apts';
  for (const b of bldgs) rect(b.x, b.y, b.x + b.w - 1, b.y + b.h - 1, T.BLDG);

  // ---- 5. lanes, plazas, parks, paths ----
  for (const b of blocks) {
    if (b.park) {
      rect(b.x0, b.y0, b.x1, b.y1, T.PARK);
      const mx = Math.round(b.cx), my2 = Math.round(b.cy); for (let x = b.x0; x <= b.x1; x++) set(x, my2, T.WALK); for (let y = b.y0; y <= b.y1; y++) set(mx, y, T.WALK);
      b.fountain = { x: mx, y: my2 - 1 };
    } else if (b.lane) { const [ly, L] = b.lane; rect(b.x0 - 1, ly, b.x1 + 1, ly + L - 1, L >= 3 ? T.PLAZA : T.WALK); if (L >= 3) b.plaza = true; }
  }
  // doorways: make every front tile and the route to a road walkable
  for (const b of bldgs) {
    let x = b.front.x, y = b.front.y;
    for (let k = 0; k < 6; k++) { const t = get(x, y); if (t === T.ROAD || t === T.WALK || t === T.PLAZA) break; if (t === T.GRASS || t === T.PARK) set(x, y, T.WALK); y++; }
  }
  // ---- 6. trees, lamps, benches, landmarks ----
  const doorCells = new Set();
  for (const b of bldgs) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) doorCells.add((b.front.x + dx) + ',' + (b.front.y + dy));
  const nearDoor = (x, y) => doorCells.has(x + ',' + y);   // one lookup instead of a scan of every building per tile
  const trees = [], lamps = [], benches = [], spots = [], hues = ['#e09e4d', '#bb4d24', '#d9a441', '#d96b8a', '#6b8a4e', '#c9742e', '#5fb05a', '#7fc45a'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = get(x, y); if (t !== T.GRASS && t !== T.PARK) continue;
    const edge = x < 3 || y < 2 || y >= H - 3 || x > xr[y] + rw;
    const bank = x > xr[y] + rw - 1 || x < xr[y] && x > xr[y] - 3;
    const p = (edge ? 0.62 : t === T.PARK ? 0.2 : 0.12) * TH.tree * (setting && setting.tree ? setting.tree : 1);
    if (!nearDoor(x, y) && rng.chance(p) && !(bank && !edge && rng.chance(0.4))) { set(x, y, T.TREE); trees.push({ x, y, hue: rng.pick(hues), r: rng.range(0.85, 1.15), style: treeStyle(TH, x, y) }); }
  }
  if (TH.beach) for (let y = 0; y < H; y++) for (let x = Math.max(0, xr[y] - TH.beach); x < xr[y]; x++) if (get(x, y) === T.GRASS) set(x, y, T.SAND);
  for (const y of hr) for (let x = 3; x < landR; x += 5) { if (!nearDoor(x, y - 1)) lamps.push({ x, y: y - 1 }); if (!nearDoor(x + 2, y + 2)) lamps.push({ x: x + 2, y: y + 2 }); }
  for (const b of blocks) {
    if (b.park) { benches.push({ x: Math.round(b.cx) + 2, y: Math.round(b.cy) + 1 }, { x: Math.round(b.cx) - 3, y: Math.round(b.cy) - 2 }); for (let i = 0; i < 4; i++) spots.push({ x: b.x0 + 1 + i * Math.max(1, (b.w - 3) / 3), y: Math.round(b.cy) + 1 }); }
    if (b.plaza) { const [ly] = b.lane; for (let x = b.x0 + 1; x < b.x1; x += 3) { benches.push({ x, y: ly }); spots.push({ x: x + 0.5, y: ly + 1 }); } }
  }
  for (const b of bldgs) if (b.kind === 'diner' || b.kind === 'cafe') spots.push({ x: b.front.x + 1.5, y: b.front.y + 0.5 });
  if (spots.length < 4) for (let i = 0; i < 6; i++) spots.push({ x: vr[0] - 1 + i * 0.5, y: hr[0] - 1 });
  const fountainBlock = parks[0] || civic, fountain = fountainBlock.fountain || { x: Math.round(civic.cx), y: civic.lane ? civic.lane[0] + 1 : Math.round(civic.cy) };
  if (!fountainBlock.fountain) { fountain.y = Math.min(fountain.y, H - 4); }
  // ---- 6b. the cemetery: a quiet corner of the farthest park, with drawn plots for the town's dead ----
  // Additive only: no tile, tree, bench or social spot is changed, so an existing town behaves exactly as before.
  const cemBlock = parks[parks.length - 1] || { x0: 0, y0: 3, x1: 3, y1: H - 5 };
  let gx0 = cemBlock.x0 + 1, gx1 = cemBlock.x1 - 1, gy0 = cemBlock.y0 + 1, gy1 = cemBlock.y1 - 1;
  const occupied = (x, y) => trees.some(t => t.x === x && t.y === y) || benches.some(b => b.x === x && b.y === y) || spots.some(s => Math.round(s.x) === x && Math.round(s.y) === y) || lamps.some(l => l.x === x && l.y === y) || (fountain.x === x && fountain.y === y);
  const freeTile = t => t === T.GRASS || t === T.PARK || t === T.WALK || t === T.PLAZA;
  const mapNow = { W, H, tiles }, hall = bldgs.find(b => b.kind === 'hall');
  const reachable = (x, y) => !hall || !!findPath(mapNow, hall.front.x, hall.front.y, x, y);
  const cellsIn = () => { const out = []; for (let y = gy0; y <= gy1; y++) for (let x = gx0; x <= gx1; x++) if (freeTile(get(x, y)) && !occupied(x, y) && reachable(x, y)) out.push({ x, y }); return out; };
  let cells = cellsIn();
  if (cells.length < 4) { gx0 = cemBlock.x0; gx1 = cemBlock.x1; gy0 = cemBlock.y0; gy1 = cemBlock.y1; cells = cellsIn(); }
  const spaced = cells.filter(c => (c.x - gx0) % 2 === 0 && (c.y - gy0) % 2 === 0);
  const gravePlots = (spaced.length >= 4 ? spaced : cells).slice(0, 60).map((c, i) => ({ ...c, i }));
  const centre = gravePlots[Math.floor(gravePlots.length / 2)] || { x: (gx0 + gx1) / 2, y: (gy0 + gy1) / 2 };
  const cemetery = { x0: gx0, y0: gy0, x1: gx1, y1: gy1, x: centre.x, y: centre.y, plots: gravePlots };
  // lighthouse on the far bank
  let lhY = Math.max(3, Math.round(H * 0.18)); const bsY = bands(lhY), lastEnd = bsY.length ? bsY[bsY.length - 1][0] + bsY[bsY.length - 1][1] - 1 : W - 4;
  let lhX = Math.min(W - 2, lastEnd + 1);
  const waterName = WATER_NAMES[pat] || 'the river', landmarkName = WATER_LIGHT[pat] || TH.light || 'Maple Point Lighthouse';
  for (let x = Math.min(W - 2, lastEnd + 1); x >= Math.max(0, lastEnd + 1 - 14); x--) { let found = false; for (let y = 3; y < H - 2; y++) if (get(x, y) === T.GRASS || get(x, y) === T.TREE) { lhX = x; lhY = y; found = true; break; } if (found) break; }

  if (get(lhX, lhY) === T.GRASS || get(lhX, lhY) === T.TREE) { const dup = trees.findIndex(t => t.x === lhX && t.y === lhY); if (dup >= 0) trees.splice(dup, 1); const z = ZONES.riverside; bldgs.push({ id: id++, kind: 'light', x: lhX, y: lhY, w: 1, h: 1, floors: 6, zone: 'riverside', name: landmarkName, door: { x: lhX, y: lhY }, front: { x: lhX, y: lhY + 1 }, side: 'S', wall: '#fcf3df', wall2: '#fcf3df', accent: '#d9402a', accent2: '#d9402a', roof: 'light', seed: 1 }); set(lhX, lhY, T.BLDG); }
  // one or two placed cues that tell the player which water layout they are in, without a cutscene
  const cueOk = t => t === T.GRASS || t === T.PARK || t === T.WALK || t === T.PLAZA, cues = WATER_CUES[pat] || [], landmarks = [];
  for (let k = 0; k < cues.length; k++) {
    const cy = Math.round(H * (0.33 + k * 0.34)), bs = bands(cy), cx = bs.length ? Math.max(0, bs[0][0] - 1) : Math.max(0, W - 5);
    let px = cx, py = cy, found = false;
    for (let dy = 0; dy < 8 && !found; dy++) for (let dx = 0; dx < 6 && !found; dx++) {
      const qx = Math.max(0, cx - dx), qy = Math.max(0, Math.min(H - 1, cy + (dx % 2 ? -dy : dy)));
      if (cueOk(get(qx, qy))) { px = qx; py = qy; found = true; }
    }
    if (found) landmarks.push({ kind: cues[k], x: px + 0.5, y: py + 0.5 });
  }
  // crosswalks at every intersection, lane marks along the streets between them
  const cross = [], marks = [];
  for (const y of hr) for (const x of vr) { cross.push({ x: x - 1, y, o: 'v' }, { x: x + 2, y, o: 'v' }, { x, y: y - 1, o: 'h' }, { x, y: y + 2, o: 'h' }); }
  for (const y of hr) { let s = null; for (let x = 0; x <= W; x++) { const inter = vr.some(v => x >= v - 1 && x <= v + 2) || x >= W; if (!inter && s === null) s = x; if (inter && s !== null) { marks.push([s, y + 1, x, y + 1]); s = null; } } }
  for (const x of vr) { let s = null; for (let y = 0; y <= H; y++) { const inter = hr.some(h => y >= h - 1 && y <= h + 2) || y >= H; if (!inter && s === null) s = y; if (inter && s !== null) { marks.push([x + 1, s, x + 1, y]); s = null; } } }
  return { W, H, theme, size: sizeKey, label: S.label, pop: S.pop, water: pat, waterName, landmarkName, landmarks, tiles, bldgs, trees, lamps, benches, spots, fountain, gravePlots, cemetery, roads, hr, vr, riverX: xr, crosswalks: cross, marks, blocks: blocks.map(b => ({ x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, zone: b.zone, park: !!b.park })), names };
}

export function walkable(world, x, y) { return x >= 0 && y >= 0 && x < world.W && y < world.H && WALKABLE.has(world.tiles[y * world.W + x]); }

// A* over tiles (4-neighbour). Returns tile centres from start (exclusive) to goal (inclusive), or null (a search that finds none returns null: it never approximates).
// Scratch buffers are reused between searches (a stamp marks what belongs to the current search), and repeated routes are cached:
// a commute between two door fronts is asked for again and again, and the world's walkable tiles never change.
let SC = { n: 0, g: null, from: null, closed: null, stamp: 0 };
export function findPath(world, sx, sy, gx, gy) {
  sx |= 0; sy |= 0; gx |= 0; gy |= 0;
  if (!walkable(world, gx, gy) || !walkable(world, sx, sy)) return null;
  if (sx === gx && sy === gy) return [];
  const key = ((sy * 4096 + sx) * 4096 + gy) * 4096 + gx, cache = world._pc || (world._pc = new Map());
  const hit = cache.get(key); if (hit !== undefined) return hit === null ? null : hit.map(q => ({ x: q.x, y: q.y }));
  const W = world.W, H = world.H, N = W * H, tiles = world.tiles;
  if (SC.n < N) SC = { n: N, g: new Float32Array(N), from: new Int32Array(N), closed: new Uint32Array(N), stamp: 0 };
  const stamp = ++SC.stamp, g = SC.g, from = SC.from, closed = SC.closed, seen = new Uint32Array(0);
  const gStamp = SC.gs || (SC.gs = new Uint32Array(SC.n)); if (gStamp.length < N) SC.gs = new Uint32Array(N);
  const gs = SC.gs;
  const hp = []; const push = (f, v) => { let i = hp.length; hp.push([f, v]); while (i > 0) { const p = (i - 1) >> 1; if (hp[p][0] <= hp[i][0]) break; const t = hp[p]; hp[p] = hp[i]; hp[i] = t; i = p; } };
  const pop = () => { const top = hp[0], last = hp.pop(); if (hp.length) { hp[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < hp.length && hp[l][0] < hp[m][0]) m = l; if (r < hp.length && hp[r][0] < hp[m][0]) m = r; if (m === i) break; const t = hp[m]; hp[m] = hp[i]; hp[i] = t; i = m; } } return top; };
  const start = sy * W + sx, goal = gy * W + gx; gs[start] = stamp; g[start] = 0; push(0, start);
  let result = null;
  while (hp.length) {
    const cur = pop()[1];
    if (closed[cur] === stamp) continue; closed[cur] = stamp;
    if (cur === goal) { const p = []; let c = cur; while (c !== start) { p.push({ x: c % W, y: (c / W) | 0 }); c = from[c]; } result = p.reverse(); break; }
    const cx = cur % W, cy = (cur / W) | 0, gc = g[cur];
    for (let d = 0; d < 4; d++) {
      const nx = cx + (d === 0 ? 1 : d === 1 ? -1 : 0), ny = cy + (d === 2 ? 1 : d === 3 ? -1 : 0);
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = ny * W + nx, t = tiles[ni]; if (!WALKABLE.has(t) || closed[ni] === stamp) continue;
      const ng = gc + COST[t];
      if (gs[ni] !== stamp || ng < g[ni]) { gs[ni] = stamp; g[ni] = ng; from[ni] = cur; push(ng + Math.abs(nx - gx) + Math.abs(ny - gy), ni); }
    }
  }
  if (cache.size > 20000) cache.clear();
  cache.set(key, result === null ? null : result.map(q => ({ x: q.x, y: q.y })));
  return result;
}

// Validator: required kinds present, every door reachable from the town hall, nothing overlaps, no door on a non-walkable front.
export function validate(world) {
  const errs = [], kinds = new Set(world.bldgs.map(b => b.kind));
  for (const [k] of REQ) if (!kinds.has(k)) errs.push('missing ' + k);
  const occ = new Map();
  for (const b of world.bldgs) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) { const key = x + ',' + y; if (occ.has(key)) errs.push(`overlap ${b.kind}/${occ.get(key)}`); occ.set(key, b.kind); if (x >= world.W || y >= world.H) errs.push('outside'); }
  const hall = world.bldgs.find(b => b.kind === 'hall');
  if (!hall) return { ok: false, errs };
  let unreachable = 0;
  for (const b of world.bldgs) { if (b.kind === 'light') continue; if (!walkable(world, b.front.x, b.front.y)) { errs.push(`front blocked ${b.kind}`); continue; } if (!findPath(world, hall.front.x, hall.front.y, b.front.x, b.front.y)) { unreachable++; errs.push(`unreachable ${b.kind}`); } }
  const homes = world.bldgs.filter(b => b.kind === 'house' || b.kind === 'apts');
  const cap = homes.reduce((s, b) => s + (b.kind === 'apts' ? b.floors * 4 * 1.9 : 3.2), 0);
  if (cap < world.pop * 1.0) errs.push(`housing ${cap.toFixed(0)} < pop ${world.pop}`);
  return { ok: errs.length === 0, errs, homes: homes.length, cap, unreachable };
}

// ---------- camera rotation: a rotated COPY of the world, drawn exactly like the original ----------
// One quarter turn maps a point (x, y) in a W x H world to (H - y, x) in an H x W world; a tile (x, y) to (H - 1 - y, x).
const SIDE_ROT = { S: 'W', W: 'N', N: 'E', E: 'S' };
export function rotCell(r, x, y, W, H) { for (let i = 0; i < r; i++) { const nx = H - 1 - y, ny = x; x = nx; y = ny; const t = W; W = H; H = t; } return [x, y, W, H]; }
export function rotPt(r, x, y, W, H) { for (let i = 0; i < r; i++) { const nx = H - y, ny = x; x = nx; y = ny; const t = W; W = H; H = t; } return [x, y]; }
function rotRect(r, x, y, w, h, W, H) { const [ax, ay] = rotCell(r, x, y, W, H), [bx, by] = rotCell(r, x + w - 1, y + h - 1, W, H); return { x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(ax - bx) + 1, h: Math.abs(ay - by) + 1 }; }
export function rotWorld(world, r) {
  r = ((r % 4) + 4) % 4; if (r === 0) return world;
  world._rot = world._rot || {}; if (world._rot[r]) return world._rot[r];
  const { W, H } = world, [, , W2, H2] = rotCell(r, 0, 0, W, H), tiles = new Uint8Array(W2 * H2);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [nx, ny] = rotCell(r, x, y, W, H); tiles[ny * W2 + nx] = world.tiles[y * W + x]; }
  const cell = c => { const [nx, ny] = rotCell(r, c.x, c.y, W, H); return { x: nx, y: ny }; };
  let side = s => { for (let i = 0; i < r; i++) s = SIDE_ROT[s]; return s; };
  const bldgs = world.bldgs.map(b => { const q = rotRect(r, b.x, b.y, b.w, b.h, W, H); return { ...b, x: q.x, y: q.y, w: q.w, h: q.h, door: cell(b.door), front: cell(b.front), side: side(b.side || 'S') }; });
  const roads = world.roads.map(rd => { const q = rd.o === 'h' ? rotRect(r, rd.x0, rd.y, rd.x1 - rd.x0 + 1, 2, W, H) : rotRect(r, rd.x, rd.y0, 2, rd.y1 - rd.y0 + 1, W, H); return q.w > q.h ? { o: 'h', y: q.y, x0: q.x, x1: q.x + q.w - 1 } : { o: 'v', x: q.x, y0: q.y, y1: q.y + q.h - 1 }; });
  const crosswalks = world.crosswalks.map(c => { const q = c.o === 'v' ? rotRect(r, c.x, c.y, 1, 2, W, H) : rotRect(r, c.x, c.y, 2, 1, W, H); return { x: q.x, y: q.y, o: q.w > q.h ? 'h' : 'v' }; });
  const marks = world.marks.map(([x1, y1, x2, y2]) => { const [a, b] = rotPt(r, x1, y1, W, H), [c, d] = rotPt(r, x2, y2, W, H); return [a, b, c, d]; });
  const gravePlots = world.gravePlots.map(g => ({ ...g, ...cell(g) }));
  const cq = rotRect(r, world.cemetery.x0, world.cemetery.y0, world.cemetery.x1 - world.cemetery.x0 + 1, world.cemetery.y1 - world.cemetery.y0 + 1, W, H);
  const cemetery = { ...world.cemetery, ...cell(world.cemetery), x0: cq.x, y0: cq.y, x1: cq.x + cq.w - 1, y1: cq.y + cq.h - 1, plots: gravePlots };
  const out = { ...world, W: W2, H: H2, tiles, bldgs, roads, crosswalks, marks, gravePlots, cemetery, trees: world.trees.map(t => ({ ...t, ...cell(t) })), lamps: world.lamps.map(l => ({ ...l, ...cell(l) })), benches: world.benches.map(b => ({ ...b, ...cell(b) })), fountain: cell(world.fountain), spots: [], _rot: null, rot: r };
  return (world._rot[r] = out);
}
