// A county: the map of connected towns. The terrain is a SHADW Terrain realm map (rivers, forests, roads and the buildings on
// them), addressed by a phrase through the shared genome. Clusters of houses become towns; the roads and the open ground between
// them are what you travel on. Each town is generated from a seed derived from the county's genome, so the same county is the
// same set of towns for everybody, and the towns are only built when you first arrive.
import { COUNTY_DATA } from './county_data.js';
import { genomeFromPhrase, deriveSeed } from './shadw.js';
import { RNG } from './rng.js';

export const COUNTY_KEYS = Object.keys(COUNTY_DATA);
export const TILE_KM = 0.4;
const STEP = { '=': 1, H: 1.15, '.': 3.2, ',': 4.5, T: 7, _: 2, '%': 4, '-': 6, ':': 3, '&': 11 };       // terrain cost; water and walls are not passable
const PRE = ['Maple', 'Cedar', 'Willow', 'Prairie', 'Fox', 'Elk', 'Hickory', 'Bramble', 'Silver', 'Lone', 'Copper', 'Dry', 'Black', 'Red', 'Pine', 'Stone', 'Clover', 'Dust', 'Rowan', 'Quail', 'Sparrow', 'Tin', 'Wheat', 'Ash'];
const SUF = ['ton', 'ville', 'ford', 'field', 'creek', 'burg', 'wood', 'mill', 'bend', 'ridge', 'hollow', 'crossing', 'springs', 'rock', 'falls', 'junction', 'port', 'dale'];
export const CLASS_OF = n => (n >= 12 ? 'large' : n >= 9 ? 'small' : 'hamlet');
export const THEME_FOR = kind => (kind === 'realm_highland_forest' ? 'mountain' : 'country');

export class County {
  constructor(key, data = COUNTY_DATA[key]) {
    if (!data) throw new RangeError('no such county: ' + key);
    this.key = key; this.data = data; this.phrase = data.phrase; this.genome = data.genome; this.W = data.tiles[0].length; this.H = data.tiles.length; this.tiles = data.tiles; this.routes = new Map();
    this.towns = this.buildTowns(); this.farms = this.farmsOf();
  }
  buildTowns() {
    const hs = this.data.buildings.filter(b => b.kind === 'house' || b.kind === 'hut').map(b => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 })), seen = new Array(hs.length).fill(-1); let c = 0; this._clusters = [];
    for (let i = 0; i < hs.length; i++) { if (seen[i] >= 0) continue; const st = [i], cl = []; seen[i] = c; while (st.length) { const a = st.pop(); cl.push(a); for (let j = 0; j < hs.length; j++) if (seen[j] < 0 && Math.hypot(hs[a].x - hs[j].x, hs[a].y - hs[j].y) < 9) { seen[j] = c; st.push(j); } } this._clusters.push(cl); c++; }
    this._hs = hs; const rng = new RNG(deriveSeed(this.genome, 'names')), used = new Set(), towns = [];
    const big = this._clusters.map((cl, i) => ({ cl, i })).filter(o => o.cl.length >= 4).sort((a, b) => b.cl.length - a.cl.length || a.i - b.i);
    big.forEach(({ cl }, idx) => {
      const x = Math.round(cl.reduce((a, i) => a + hs[i].x, 0) / cl.length), y = Math.round(cl.reduce((a, i) => a + hs[i].y, 0) / cl.length);
      let name = ''; for (let k = 0; k < 40; k++) { name = rng.pick(PRE) + rng.pick(SUF); if (!used.has(name)) break; } used.add(name);
      towns.push({ id: 't' + idx, idx, name, x, y, houses: cl.length, size: CLASS_OF(cl.length), seed: deriveSeed(this.genome, 'town-seed:' + idx), theme: THEME_FOR(this.data.kind), rural: true });
    });
    towns.sort((a, b) => a.x - b.x || a.y - b.y); towns.forEach((t, i) => { t.id = this.key + '/t' + i; t.idx = i; t.county = this.key; t.seed = deriveSeed(this.genome, 'town-seed:' + i + ':' + t.name); });
    for (const t of towns) t.setting = this.settingOf(t);
    return towns;
  }
  // what the land around a town is like, read from the county's terrain: the river it sits on, the woods about it, the hills behind
  settingOf(t, R = 12) {
    let n = 0, wat = 0, tree = 0, cliff = 0, road = 0;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const x = t.x + dx, y = t.y + dy; if (x < 0 || y < 0 || x >= this.W || y >= this.H) continue; n++; const c = this.tiles[y][x]; if (c === '~' || c === '-') wat++; else if (c === 'T' || c === '&') tree++; else if (c === '^') cliff++; else if (c === '=' || c === 'H') road++; }
    const w = wat / n, f = tree / n, h = cliff / n, rw = w > 0.2 ? 4 : w > 0.09 ? 3 : 2, tr = Math.round(Math.max(0.5, Math.min(2.2, 0.6 + f * 4)) * 100) / 100;
    const kind = w > 0.2 ? 'lake town' : w > 0.09 ? 'river town' : f > 0.3 ? 'forest town' : h > 0.04 ? 'hill town' : road / n > 0.06 ? 'crossroads town' : 'prairie town';
    const farms = this._clusters.filter(cl => cl.length < 4).filter(cl => Math.hypot(this._hs[cl[0]].x - t.x, this._hs[cl[0]].y - t.y) <= 26).length;
    return { rw, tree: tr, farms, kind, water: Math.round(w * 100) / 100, forest: Math.round(f * 100) / 100, hills: Math.round(h * 100) / 100 };
  }
  farmsOf() { return this._clusters.filter(cl => cl.length < 4).map(cl => ({ x: this._hs[cl[0]].x, y: this._hs[cl[0]].y })); }
  town(id) { return this.towns.find(t => t.id === id) || null; }
  // the biggest town, where the long-distance coach stops
  hub() { return this.towns.slice().sort((a, b) => b.houses - a.houses || a.idx - b.idx)[0]; }
  startTown() { return this.towns.slice().sort((a, b) => a.houses - b.houses)[Math.floor(this.towns.length / 3)] || this.towns[0]; }
  passable(x, y) { return x >= 0 && y >= 0 && x < this.W && y < this.H && STEP[this.tiles[y][x]] != null; }
  // the cheapest way from one town to another over the roads and the open ground (Dijkstra on the tile grid)
  route(aId, bId) {
    const key = aId + '>' + bId; if (this.routes.has(key)) return this.routes.get(key); const A = this.town(aId), B = this.town(bId); if (!A || !B) return null;
    const W = this.W, H = this.H, nearest = (t) => { let best = null, bd = 1e9; for (let r = 0; r < 8 && !best; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = t.x + dx, y = t.y + dy; if (this.passable(x, y)) { const d = Math.abs(dx) + Math.abs(dy) - (this.tiles[y][x] === '=' ? 3 : 0); if (d < bd) { bd = d; best = [x, y]; } } } return best; };
    const s = nearest(A), g = nearest(B); if (!s || !g) { this.routes.set(key, null); return null; }
    const dist = new Float32Array(W * H).fill(1e9), prev = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H); const heap = [[0, s[1] * W + s[0]]]; dist[s[1] * W + s[0]] = 0;
    const push = it => { heap.push(it); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    const target = g[1] * W + g[0];
    while (heap.length) { const [d, i] = pop(); if (done[i]) continue; done[i] = 1; if (i === target) break; const x = i % W, y = (i / W) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (!this.passable(nx, ny)) continue; if (dx && dy && (!this.passable(x + dx, y) || !this.passable(x, y + dy))) continue; const c = STEP[this.tiles[ny][nx]] * (dx && dy ? 1.4142 : 1), j = ny * W + nx; if (d + c < dist[j]) { dist[j] = d + c; prev[j] = i; push([d + c, j]); } } }
    if (!done[target]) { this.routes.set(key, null); return null; }
    const path = []; for (let i = target; i >= 0; i = prev[i]) path.push([i % W, (i / W) | 0]); path.reverse();
    let len = 0, road = 0; for (let k = 1; k < path.length; k++) { const l = Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]); len += l; if (this.tiles[path[k][1]][path[k][0]] === '=' || this.tiles[path[k][1]][path[k][0]] === 'H') road += l; }
    const r = { from: aId, to: bId, path, km: Math.round(len * TILE_KM * 10) / 10, roadFraction: len ? road / len : 0 }; this.routes.set(key, r); return r;
  }
  // how long, and what it costs, by each way of going
  trip(aId, bId, mode, rng) {
    const r = this.route(aId, bId); if (!r) return null; const km = r.km, bad = r.roadFraction < 0.5 ? 1.7 : 1;
    if (mode === 'car') return { minutes: Math.max(5, Math.round(km / 70 * 60 * bad)), cost: Math.round(km * 0.09 * 10) / 10, km };
    if (mode === 'bus') return { minutes: Math.round(km / 45 * 60 * bad + 35), cost: Math.round(4 + km * 0.12), km };
    if (mode === 'hitch') return { minutes: Math.round(km / 40 * 60 * bad + (rng ? rng.int(20, 110) : 60)), cost: 0, km };
    return { minutes: Math.round(km / 5 * 60 * (r.roadFraction < 0.5 ? 1.3 : 1)), cost: 0, km };
  }
}

// a picture of the county for the map: terrain, fields, roads, farms, towns and the route
const COL = { '-': '#8ccbe0', ':': '#e3d9a0', '&': '#3a6a3a', '^': '#7a7a80', '.': '#c9c35a', ',': '#a9bf4e', T: '#4f8a4a', '~': '#5fb3d6', '=': '#8a6a42', H: '#6a4a2a', '#': '#8a8590', _: '#b8b0a0', '%': '#9a9088' };
export function drawCounty(ctx, county, o = {}) {
  const w = o.w || 480, h = o.h || 480, sx = w / county.W, sy = h / county.H; ctx.save(); ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < county.H; y++) { const row = county.tiles[y]; for (let x = 0; x < county.W; x++) { const c = row[x]; ctx.fillStyle = COL[c] || '#c9c35a'; ctx.fillRect(x * sx, y * sy, Math.ceil(sx), Math.ceil(sy)); } }
  for (const f of county.data.fields || []) { ctx.fillStyle = f.kind === 'orchard' ? '#6aa05a' : '#e0c860'; ctx.globalAlpha = 0.65; ctx.fillRect(f.x * sx, f.y * sy, f.w * sx, f.h * sy); ctx.globalAlpha = 1; }
  ctx.fillStyle = '#7a4a3a'; for (const f of county.farms) ctx.fillRect(f.x * sx - 1.5, f.y * sy - 1.5, 3, 3);
  if (o.route) { ctx.strokeStyle = '#d9402a'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]); ctx.beginPath(); o.route.path.forEach(([x, y], i) => (i ? ctx.lineTo(x * sx + sx / 2, y * sy + sy / 2) : ctx.moveTo(x * sx + sx / 2, y * sy + sy / 2))); ctx.stroke(); ctx.setLineDash([]); }
  const pts = [];
  for (const t of county.towns) {
    const px = t.x * sx, py = t.y * sy, r = t.size === 'large' ? 8 : t.size === 'small' ? 6.5 : 5; pts.push({ id: t.id, x: px, y: py, r: r + 5 });
    ctx.fillStyle = t.id === o.here ? '#f6c91c' : o.visited && o.visited.has(t.id) ? '#fcf3df' : '#e0e0e8'; ctx.strokeStyle = '#2a1a21'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill(); ctx.stroke();
    if (t.id === o.hover || t.id === o.here || o.labels !== false) { ctx.font = '700 12px Trebuchet MS, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#fcf3df'; ctx.strokeText(t.name, px, py - r - 4); ctx.fillStyle = '#2a1a21'; ctx.fillText(t.name, px, py - r - 4); }
  }
  ctx.restore(); return pts;
}
