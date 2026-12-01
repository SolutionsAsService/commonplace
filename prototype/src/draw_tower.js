import { C, mix, shade, hash } from './theme.js';
import { poly, wpoly, box } from './iso.js';

// Towers, hotels and banks: tiered glass shafts with setbacks, window strips, a crown and a beacon.
export const TOWER_GROUND = 40, TOWER_FLOOR = 24;
export const towerZ = f => (f <= 0 ? 0 : TOWER_GROUND + (f - 1) * TOWER_FLOOR);
const tiersOf = n => (n >= 18 ? [[0, 6, 0], [6, 14, 0.55], [14, n, 1.1]] : n >= 10 ? [[0, 5, 0], [5, n, 0.55]] : [[0, n, 0]]);

function fqT(view, tb, side, u, v, w, h) {            // face-local rect on a tier's face (32 local px per tile), like fq() for ordinary buildings
  const g = (uu, vv) => side === 'L' ? view.p(tb.x + uu / 32, tb.y + tb.h, vv) : view.p(tb.x + tb.w, tb.y + uu / 32, vv);
  return [g(u, v), g(u + w, v), g(u + w, v + h), g(u, v + h)];
}

export function drawTower(ctx, view, sim, env, b, opts, drawSignFn) {
  const ink = view.ink, dk = env.dark, n = b.floors, kind = b.kind;
  const base = kind === 'bank' ? '#d9cdb8' : kind === 'hotel' ? '#e6c8a0' : b.wall;
  const glass = kind === 'bank' ? '#8fa8c0' : kind === 'hotel' ? '#7fa8c0' : mix('#6f9ccf', b.wall, 0.4);
  const cL = view.flip ? shade(base, -0.22) : base, cR = view.flip ? base : shade(base, -0.22);
  const tiers = tiersOf(n), occ = env.occ.get(b.id) || 0;
  tiers.forEach(([f0, f1, inset], ti) => {
    const tb = { x: b.x + inset, y: b.y + inset, w: b.w - 2 * inset, h: b.h - 2 * inset }, z0 = towerZ(f0), top = Math.max(z0 + 20, towerZ(f1));
    const x0 = tb.x, y0 = tb.y, x1 = tb.x + tb.w, y1 = tb.y + tb.h, p = (x, y, z) => view.p(x, y, z);
    // concrete shaft, then glass strips on top of it
    poly(ctx, [p(x0, y1, z0), p(x1, y1, z0), p(x1, y1, top), p(x0, y1, top)], cL, view);
    poly(ctx, [p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, top), p(x1, y0, top)], cR, view);
    for (let f = Math.max(f0, ti === 0 ? 1 : f0); f < f1; f++) {
      const zf = f === 0 ? 0 : towerZ(f), strip = f === 0 ? 0 : 3;
      if (f === 0) continue;
      for (const side of ['L', 'R']) {
        const len = (side === 'L' ? tb.w : tb.h) * 32, q = fqT(view, tb, side, 4, zf + strip, len - 8, TOWER_FLOOR - 8);
        poly(ctx, q, side === 'L' ? glass : shade(glass, -0.22), view, { lw: 0.5 });
        // mullions and lit panes
        const cols = Math.max(2, Math.floor(len / 14));
        for (let c = 0; c < cols; c++) {
          const lit = dk > 0.25 && hash(b.seed, f * 31 + c, side === 'L' ? 1 : 2) < (0.2 + 0.4 * Math.min(1, occ / 6)) * Math.min(1, dk * 1.4);
          if (lit) { const pq = fqT(view, tb, side, 4 + c * (len - 8) / cols + 1, zf + strip + 1, (len - 8) / cols - 2, TOWER_FLOOR - 10); poly(ctx, pq, '#ffcf6a', view, { ink: false }); }
        }
        ctx.strokeStyle = 'rgba(26,20,32,0.55)'; ctx.lineWidth = ink * 0.45; ctx.beginPath();
        if (!view.lod) for (let c = 1; c < cols; c++) { const u = 4 + c * (len - 8) / cols, a = fqT(view, tb, side, u, zf + strip, 0.1, 0)[0], d = fqT(view, tb, side, u, zf + strip, 0.1, TOWER_FLOOR - 8)[3]; ctx.moveTo(...a); ctx.lineTo(...d); }
        ctx.stroke();
      }
    }
    // slab lines between floors
    ctx.strokeStyle = shade(base, -0.45); ctx.lineWidth = ink * 0.6; ctx.beginPath();
    for (let f = Math.max(1, f0); f <= f1 && f < n + 1; f++) { const z = towerZ(f); if (z > top) break; ctx.moveTo(...p(x0, y1, z)); ctx.lineTo(...p(x1, y1, z)); ctx.lineTo(...p(x1, y0, z)); }
    ctx.stroke();
    // roof of this tier (a setback terrace, or the crown)
    wpoly(ctx, view, [[x0, y0, top], [x1, y0, top], [x1, y1, top], [x0, y1, top]], ti === tiers.length - 1 ? '#c8ccd8' : shade(base, 0.2), { lw: 1 });
    wpoly(ctx, view, [[x0, y1, top], [x1, y1, top], [x1, y1, top + 3], [x0, y1, top + 3]], shade(base, -0.3), { lw: 0.6 });
    wpoly(ctx, view, [[x1, y0, top], [x1, y1, top], [x1, y1, top + 3], [x1, y0, top + 3]], shade(base, -0.4), { lw: 0.6 });
    if (ti === tiers.length - 1) {
      box(ctx, view, x0 + tb.w * 0.2, y0 + tb.h * 0.25, tb.w * 0.4, tb.h * 0.4, 12, top, { top: '#d8dce8', l: '#9aa4b8', r: '#6e7890' }, { lw: 0.8 });
      if (n >= 14) { const a = p(x0 + tb.w * 0.5, y0 + tb.h * 0.5, top + 12), c = p(x0 + tb.w * 0.5, y0 + tb.h * 0.5, top + 52); ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 1.3; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...c); ctx.stroke();
        const blink = Math.sin(env.t * 0.004 + b.id) > 0; ctx.fillStyle = blink ? '#ff4a3a' : '#7a2a2a'; ctx.beginPath(); ctx.arc(c[0], c[1], 2.2 * view.zoom, 0, 7); ctx.fill(); if (dk > 0.2 && blink) env.beacons.push({ p: c, r: 40 * view.zoom, ground: c }); }
    }
  });
  // street level: a stone podium, the entrance and the sign
  const k = sim.kinds[kind], Wl = b.w * 32, dx = (b.door.x - b.x) * 32;
  poly(ctx, fqT(view, b, 'L', 0, 0, Wl, TOWER_GROUND - 2), kind === 'bank' ? '#cfc3ab' : shade(base, -0.05), view, { lw: 0.8 });
  poly(ctx, fqT(view, b, 'R', 0, 0, b.h * 32, TOWER_GROUND - 2), shade(kind === 'bank' ? '#cfc3ab' : base, -0.25), view, { lw: 0.8 });
  if (!opts.noDoor) {
    poly(ctx, fqT(view, b, 'L', dx + 4, 0, 24, 28), '#2f3a48', view, { lw: 0.9 }); poly(ctx, fqT(view, b, 'L', dx + 4, 14, 24, 14), env.open.get(b.id) ? '#ffcf6a' : '#5b6378', view, { lw: 0.6 });
    wpoly(ctx, view, [[b.door.x - 0.1, b.y + b.h + 0.02, 31], [b.door.x + 1.1, b.y + b.h + 0.02, 31], [b.door.x + 1.1, b.y + b.h + 0.5, 28], [b.door.x - 0.1, b.y + b.h + 0.5, 28]], b.accent, { lw: 0.8 });
    box(ctx, view, b.door.x + 0.1, b.y + b.h, 0.8, 0.28, 4, 0, { top: C.walk[0], l: C.walk[1], r: shade(C.walk[1], -0.25) }, { lw: 0.7 });
    for (let c = 0; c < b.w; c++) { if (c === b.door.x - b.x) continue; const q = fqT(view, b, 'L', c * 32 + 3, 5, 26, 24); poly(ctx, q, dk > 0.2 && env.open.get(b.id) ? '#ffcf6a' : mix('#3c2a3a', env.sky[2], 0.25), view, { lw: 0.8 }); if (dk > 0.2 && env.open.get(b.id)) env.glows.push(q); }
    if (kind === 'hotel' || kind === 'bank') { const kk = { ...k, sign: kind === 'hotel' ? 'HOTEL' : 'BANK' }; drawSignFn(ctx, view, env, b, kk, TOWER_GROUND, Wl, dk); }
  }
}
