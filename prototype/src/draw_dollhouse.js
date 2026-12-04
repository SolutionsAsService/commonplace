import { C, mix, shade, hash } from './theme.js';
import { poly, wpoly } from './iso.js';
import { IW, IH, layout } from './interiors.js';
import { drawPersonCached, drawBubble } from './draw_people.js';
import { drawPetCached } from './draw_pets.js';
import { drawItem } from './draw_interior.js';
import { TOWER_GROUND, TOWER_FLOOR } from './draw_tower.js';

// Look inside: the building as a dollhouse. Floors stacked, the two back walls of each storey, furniture, and the people who are in there right now.
const FLOOR_H = 30, GROUND_H = 36;
const WALLS = { diner: '#f4a878', books: '#e0b890', ledger: '#b8c4d8', hall: '#e8a0a8', court: '#d8c0b0', fire: '#e8a090', gym: '#a8c0d8', gunshop: '#c8a88a', market: '#f2e0c0', bar: '#d6a8c8', police: '#a8bcd8', clinic: '#c8e4e0', school: '#f4d078', mill: '#c4c4d0', cafe: '#f4c8a0', bakery: '#f6d8a8', hardware: '#d8d0b8' };
const FLOORS = { diner: '#f1d9b7', books: '#c98a8a', ledger: '#9a7a5a', hall: '#d9c3a8', court: '#a88a6a', fire: '#8a8590', gym: '#7a8aa0', gunshop: '#7a5a3a', market: '#e6d0b0', bar: '#b87a56', police: '#8d8a92', clinic: '#e0e8e0', school: '#c79a62', mill: '#8a8590', cafe: '#e8c898', bakery: '#e8d4b0', hardware: '#c8b898' };
const tallKind = b => b.kind === 'tower' || b.kind === 'hotel' || b.kind === 'bank';
export const realHeights = b => (b.kind === 'diner' ? [40] : b.kind === 'market' ? [44] : tallKind(b) ? Array.from({ length: b.floors }, (_, f) => (f === 0 ? TOWER_GROUND : TOWER_FLOOR)) : Array.from({ length: b.floors }, (_, f) => (f === 0 ? GROUND_H : FLOOR_H)));
export const totalHeight = b => realHeights(b).reduce((s, h) => s + h, 0);
// a 28 storey tower is shown as 8 storeys of equal height in the dollhouse
export const heightsOf = b => { const h = realHeights(b); if (h.length <= 8) return h; const t = h.reduce((s, x) => s + x, 0); return Array.from({ length: 8 }, () => t / 8); };
const SKIP = new Set(['neon', 'flag', 'board', 'lamp']);   // these are drawn against absolute wall coordinates

export function floorOf(sim, b, n, heights) {
  if (b.kind === 'apts' && n.unit && n.home === b) return Math.min(heights.length - 1, Math.max(0, parseInt(String(n.unit).slice(1), 10) - 1 || 0));
  if (b.kind === 'house') return Math.floor(hash(n.id, 3) * heights.length) % heights.length;
  return hash(n.id, 5) < 0.7 ? 0 : Math.floor(hash(n.id, 9) * heights.length) % heights.length;
}

export function drawDollhouse(ctx, view, sim, env, b, ui) {
  const x0 = b.x, y0 = b.y, x1 = b.x + b.w, y1 = b.y + b.h, heights = heightsOf(b), kind = b.kind, homeLike = kind === 'house' || kind === 'apts';
  const wall = homeLike ? '#f0c9b0' : (WALLS[kind] || (kind === 'tower' ? '#dfe6f0' : kind === 'hotel' ? '#f2dcc0' : kind === 'bank' ? '#e6dcc8' : '#e8d8c0')), flo = homeLike ? '#f0a85c' : (FLOORS[kind] || '#d9b98a'), ink = view.ink;
  const people = sim.npcs.filter(p => p.in === b.id && !p.isPlayer);
  let zb = 0; const sx = b.w / IW, sy = b.h / IH;
  heights.forEach((H, f) => {
    const zv = Object.create(view); zv.p = (x, y, z = 0) => view.p(x, y, z + zb);
    const sky = env.sky || ['#9fd0f0', '#cfe3ef', '#ffeccd'];
    // slab and its front edge
    wpoly(ctx, zv, [[x0, y1, 0], [x1, y1, 0], [x1, y1, -3], [x0, y1, -3]], shade(flo, -0.45), { lw: 0.8 });
    wpoly(ctx, zv, [[x1, y0, 0], [x1, y1, 0], [x1, y1, -3], [x1, y0, -3]], shade(flo, -0.6), { lw: 0.8 });
    for (let yy = 0; yy < b.h; yy++) for (let xx = 0; xx < b.w; xx++) wpoly(ctx, zv, [[x0 + xx, y0 + yy, 0], [x0 + xx + 1, y0 + yy, 0], [x0 + xx + 1, y0 + yy + 1, 0], [x0 + xx, y0 + yy + 1, 0]], (xx + yy) & 1 ? flo : shade(flo, -0.07), { ink: false });
    // the two back walls of this storey
    wpoly(ctx, zv, [[x0, y0, 0], [x1, y0, 0], [x1, y0, H], [x0, y0, H]], wall, { lw: 1 });
    wpoly(ctx, zv, [[x0, y0, 0], [x0, y1, 0], [x0, y1, H], [x0, y0, H]], shade(wall, -0.18), { lw: 1 });
    wpoly(ctx, zv, [[x0, y0, 0], [x1, y0, 0], [x1, y0, 7], [x0, y0, 7]], shade(wall, -0.4), { lw: 0.6 });
    wpoly(ctx, zv, [[x0, y0, 0], [x0, y1, 0], [x0, y1, 7], [x0, y0, 7]], shade(wall, -0.5), { lw: 0.6 });
    // a window on each wall, dusk sky in it
    const wy = Math.min(H - 8, 14), wh = Math.max(10, H - 22);
    for (let k = 0; k < Math.max(1, Math.floor(b.w / 3)); k++) { const u = x0 + 0.5 + k * 3; if (u + 1.4 < x1) wpoly(ctx, zv, [[u, y0, wy], [u + 1.4, y0, wy], [u + 1.4, y0, wy + wh], [u, y0, wy + wh]], sky[1], { lw: 0.9 }); }
    for (let k = 0; k < Math.max(1, Math.floor(b.h / 3)); k++) { const u = y0 + 0.5 + k * 3; if (u + 1.4 < y1) wpoly(ctx, zv, [[x0, u, wy], [x0, u + 1.4, wy], [x0, u + 1.4, wy + wh], [x0, u, wy + wh]], shade(sky[1], -0.1), { lw: 0.9 }); }
    wpoly(ctx, zv, [[x0 - 0.2, y0 - 0.2, H], [x1, y0 - 0.2, H], [x1, y0, H], [x0 - 0.2, y0, H]], C.paper, { lw: 0.9 });
    wpoly(ctx, zv, [[x0 - 0.2, y0 - 0.2, H], [x0, y0 - 0.2, H], [x0, y1, H], [x0 - 0.2, y1, H]], mix(C.paper, '#8a6a58', 0.2), { lw: 0.9 });
    // furniture and people, back to front
    const set = f === 0 ? layout(kind) : layout(homeLike ? 'home' : 'ledger'), draw = [];
    for (const it of set.items) {
      if (SKIP.has(it.k)) continue;
      const q = { ...it, x: x0 + it.x * sx, y: y0 + it.y * sy, w: Math.max(0.5, it.w * sx), h: Math.max(0.5, it.h * sy), z: it.z * Math.max(0.55, (sx + sy) / 2) };
      if (q.x + q.w > x1) q.x = x1 - q.w; if (q.y + q.h > y1) q.y = y1 - q.h;
      draw.push({ k: q.x + q.w / 2 + q.y + q.h / 2 + (q.z === 0 ? -9 : 0), f: () => drawItem(ctx, zv, q, env, wall) });
    }
    for (const n of people) {
      if (floorOf(sim, b, n, heights) !== f) continue;
      const px = x0 + (n.ix / IW) * b.w, py = y0 + (n.iy / IH) * b.h;
      draw.push({ k: px + py + 0.2, f: () => { const [qx, qy] = zv.p(px, py, 0); const head = drawPersonCached(ctx, zv, { ...n, face: hash(n.id, 2) < 0.5 ? 1 : -1, back: false }, qx, qy, { t: env.t, hover: ui.hover === n.id, selected: ui.selected === n.id }); env.people.push({ id: n.id, x: qx, y: qy - 18 * view.zoom, top: head }); if (n.bubble && n.bubble.until > sim.t) drawBubble(ctx, zv, n.bubble.k, head[0], head[1] - 2 * view.zoom, env.t); } });
    }
    for (const pet of sim.pets) {
      if (pet.in !== b.id || pet.away) continue;
      const pf = floorOf(sim, b, { id: pet.id + 700, unit: pet.unit, home: pet.home != null ? sim.world.bldgs[pet.home] : null }, heights); if (pf !== f) continue;
      const px = x0 + (pet.ix / IW) * b.w, py = y0 + (pet.iy / IH) * b.h;
      draw.push({ k: px + py + 0.1, f: () => { const [qx, qy] = zv.p(px, py, 0); drawPetCached(ctx, zv, { ...pet, fc: hash(pet.id, 2) < 0.5 ? 1 : -1, back: false }, qx, qy, { t: env.t }); } });
    }
    draw.sort((a, c) => a.k - c.k); for (const d of draw) d.f();
    zb += H;
  });
  // the glass shell: faint front faces, corner posts and the roofline
  const top = zb, glass = 'rgba(190,225,255,0.10)', line = 'rgba(26,20,32,0.55)';
  wpoly(ctx, view, [[x0, y1, 0], [x1, y1, 0], [x1, y1, top], [x0, y1, top]], glass, { lw: 0.8, stroke: line });
  wpoly(ctx, view, [[x1, y0, 0], [x1, y1, 0], [x1, y1, top], [x1, y0, top]], glass, { lw: 0.8, stroke: line });
  ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 1.2; ctx.lineJoin = 'round'; ctx.beginPath();
  for (const [x, y] of [[x1, y1], [x1, y0], [x0, y1]]) { ctx.moveTo(...view.p(x, y, 0)); ctx.lineTo(...view.p(x, y, top)); }
  ctx.moveTo(...view.p(x0, y1, top)); ctx.lineTo(...view.p(x1, y1, top)); ctx.lineTo(...view.p(x1, y0, top)); ctx.stroke();
}
