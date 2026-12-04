import { T, validate } from './world.js';
import { SIZES } from './world.js';
import { WTHEMES } from './themes.js';

// The world editor is an EDIT LIST laid over a generated world: the seed still makes the town, the list changes it. The list is
// plain data, so it saves, shares and replays. Every edit is checked: a bad one is refused with a reason, never half-applied.
export const SHOP_KINDS = ['house', 'cafe', 'bakery', 'hardware', 'books', 'diner', 'bar'];
const TILE_NAMES = { grass: T.GRASS, sand: T.SAND, park: T.PARK, plaza: T.PLAZA };
export const EDIT_TILES = Object.keys(TILE_NAMES);
const FREE = new Set([T.GRASS, T.SAND, T.PARK, T.PLAZA]);
export const EDIT_PHASE = { kind: 'structure', floors: 'structure', pop: 'structure', founded: 'structure', tile: 'look', tree: 'look', name: 'look', color: 'look' };
export const MAX_EDITS = 400;
const HEX = /^#[0-9a-f]{6}$/i;
const clean = s => String(s ?? '').replace(/[^\w .'&-]/g, '').trim().slice(0, 24);

const nearFront = (w, x, y) => w.bldgs.some(b => Math.abs(b.front.x - x) <= 1 && Math.abs(b.front.y - y) <= 1);
const onProp = (w, x, y) => w.lamps.some(l => l.x === x && l.y === y) || w.benches.some(l => l.x === x && l.y === y) || (w.fountain && w.fountain.x === x && w.fountain.y === y);
export const inWorld = (w, x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < w.W && y < w.H;

// Applies one edit. Returns { ok, text } and changes the world only when ok.
export function applyEdit(w, op) {
  if (!op || typeof op !== 'object') return { ok: false, text: 'Not an edit.' };
  const b = op.bid != null ? w.bldgs[op.bid] : null, i = op.y * w.W + op.x;
  switch (op.op) {
    case 'tile': {
      if (!inWorld(w, op.x, op.y) || !(op.t in TILE_NAMES)) return { ok: false, text: 'Pick a tile inside the town.' };
      const t = w.tiles[i]; if (!FREE.has(t)) return { ok: false, text: t === T.TREE ? 'Clear the tree first.' : 'Only open ground can be repainted (not roads, water or buildings).' };
      w.tiles[i] = TILE_NAMES[op.t]; return { ok: true, text: `Painted ${op.t}.` };
    }
    case 'tree': {
      if (!inWorld(w, op.x, op.y)) return { ok: false, text: 'Pick a tile inside the town.' };
      const t = w.tiles[i];
      if (op.on === false) { const k = w.trees.findIndex(q => q.x === op.x && q.y === op.y); if (k < 0) return { ok: false, text: 'No tree there.' }; w.trees.splice(k, 1); w.tiles[i] = T.GRASS; return { ok: true, text: 'Tree removed.' }; }
      if (!FREE.has(t) || t === T.PLAZA) return { ok: false, text: 'Trees go on grass, sand or park.' };
      if (nearFront(w, op.x, op.y) || onProp(w, op.x, op.y)) return { ok: false, text: 'Keep doors and street furniture clear.' };
      w.tiles[i] = T.TREE; const st = WTHEMES[w.theme || 'river'].styles; w.trees.push({ x: op.x, y: op.y, hue: '#5fb05a', r: 1, style: op.style || (st ? st[0][0] : undefined) }); return { ok: true, text: 'Tree planted.' };
    }
    case 'name': { if (!b) return { ok: false, text: 'No such building.' }; const n = clean(op.name); if (!n) return { ok: false, text: 'Give it a name.' }; b.name = n; return { ok: true, text: `Renamed to ${n}.` }; }
    case 'color': {
      if (!b) return { ok: false, text: 'No such building.' };
      if (op.wall && !HEX.test(op.wall)) return { ok: false, text: 'Colours are #rrggbb.' }; if (op.accent && !HEX.test(op.accent)) return { ok: false, text: 'Colours are #rrggbb.' };
      if (op.wall) b.wall = b.wall2 = op.wall; if (op.accent) b.accent = b.accent2 = op.accent; return { ok: true, text: 'Recoloured.' };
    }
    case 'floors': {
      if (!b || !SHOP_KINDS.includes(b.kind)) return { ok: false, text: 'Only houses and shops change height.' };
      const n = Math.round(op.n); if (!(n >= 1 && n <= 3)) return { ok: false, text: 'One to three floors.' }; b.floors = n; return { ok: true, text: `${n} floor${n > 1 ? 's' : ''}.` };
    }
    case 'kind': {
      if (!b || !SHOP_KINDS.includes(b.kind) || !SHOP_KINDS.includes(op.kind)) return { ok: false, text: 'Only houses, cafes, bakeries, hardware stores, bookshops, diners and bars can change use.' };
      if (b.kind === op.kind) return { ok: false, text: 'Already that.' };
      const was = b.kind, wasName = b.name; b.kind = op.kind; delete b.street; if (was === 'house') b.name = undefined;
      const v = validate(w); if (!v.ok) { b.kind = was; b.name = wasName; return { ok: false, text: 'The town would not work: ' + v.errs[0] + '.' }; }
      return { ok: true, text: `Now a ${op.kind}.` };
    }
    case 'pop': { const n = Math.round(op.n); if (!(n >= 12 && n <= Math.round(SIZES[w.size].pop * 1.6))) return { ok: false, text: `Between 12 and ${Math.round(SIZES[w.size].pop * 1.6)} people.` }; w.pop = n; return { ok: true, text: `Population target ${n}.` }; }
    case 'founded': { const n = Math.round(op.year); if (!(n >= 1500 && n <= 1990)) return { ok: false, text: 'A year between 1500 and 1990.' }; w.foundedYear = n; return { ok: true, text: `Founded in ${n}.` }; }
    default: return { ok: false, text: 'Unknown edit.' };
  }
}

// Applies a whole list (one phase or all). Refused edits are returned, never thrown. The world is validated once at the end of the
// structure phase; if the combined edits break it, the risky ones (kind) are rolled back by replaying without them.
export function applyEdits(w, edits, phase = null) {
  const rejected = []; let n = 0;
  for (const op of (edits || []).slice(0, MAX_EDITS)) {
    if (phase && (EDIT_PHASE[op && op.op] || 'look') !== phase) continue;
    const r = applyEdit(w, op); if (r.ok) n++; else rejected.push({ op, text: r.text });
  }
  w._rot = null;
  return { applied: n, rejected };
}

// ---- share codes: a world (seed, size, theme, edits, mods) as one pasteable line ----
const b64 = s => { const u = new TextEncoder().encode(s); let t = ''; for (const c of u) t += String.fromCharCode(c); return btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = s => { const t = atob(s.replace(/-/g, '+').replace(/_/g, '/')); return new TextDecoder().decode(Uint8Array.from(t, c => c.charCodeAt(0))); };
export function encodeShare(c) { return 'CP1.' + b64(JSON.stringify({ seed: c.seed, size: c.size, theme: c.theme, edits: c.edits || [], mods: (c.mods || []).map(m => ({ name: m.name, src: m.src })) })); }
export function decodeShare(code) {
  try {
    const s = String(code).trim(); if (!s.startsWith('CP1.')) return { ok: false, text: 'That is not a Commonplace share code (it should start with CP1.).' };
    const o = JSON.parse(unb64(s.slice(4)));
    if (!Number.isInteger(o.seed) || o.seed < 1 || o.seed > 1e9) return { ok: false, text: 'The code has a bad seed.' };
    if (!SIZES[o.size]) return { ok: false, text: 'The code names an unknown size.' };
    if (!WTHEMES[o.theme]) return { ok: false, text: 'The code names an unknown theme.' };
    if (!Array.isArray(o.edits) || o.edits.length > MAX_EDITS) return { ok: false, text: 'The code has too many edits.' };
    if (!Array.isArray(o.mods) || o.mods.length > 5 || o.mods.some(m => typeof m.src !== 'string' || m.src.length > 6000)) return { ok: false, text: 'The code carries bad mods.' };
    return { ok: true, config: { seed: o.seed, size: o.size, theme: o.theme, edits: o.edits.filter(e => e && EDIT_PHASE[e.op]), mods: o.mods.map(m => ({ name: String(m.name || 'Mod').slice(0, 40), src: m.src })) } };
  } catch (e) { return { ok: false, text: 'That code could not be read.' }; }
}

export const WORLD_PRESETS = [
  { id: 'maplewood', name: 'Maplewood', blurb: 'The first town: a river, a mill, and a rumour.', seed: 1842, size: 'small', theme: 'river' },
  { id: 'harbour', name: 'Gull Harbour', blurb: 'A wide sea, a small fleet, beaches.', seed: 2207, size: 'small', theme: 'coastal' },
  { id: 'pinecrest', name: 'Pinecrest', blurb: 'A hamlet under the pass. Everyone knows everyone.', seed: 3141, size: 'hamlet', theme: 'mountain' },
  { id: 'dustwater', name: 'Dustwater', blurb: 'A canal town in the sand; long shadows.', seed: 4096, size: 'large', theme: 'desert' },
  { id: 'ironbridge', name: 'Ironbridge', blurb: 'A foundry city, towers and chimneys.', seed: 5150, size: 'city', theme: 'industrial' },
  { id: 'metro', name: 'Metro One', blurb: 'A metropolis on a river. Four hundred stories.', seed: 6174, size: 'metropolis', theme: 'river' },
];
