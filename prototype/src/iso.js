import { C } from './theme.js';
export const TW = 64, TH = 32;
// Resolution floor and sprite-cache zoom quantisation (slice 41): the adaptive renderer no longer drops to pixelly internal pixels.
export const QUALITY_FLOOR = 0.7, SPRITE_ZOOM_STEP = 12;
export const spriteZoomStep = z => Math.round(z * SPRITE_ZOOM_STEP) / SPRITE_ZOOM_STEP;
export class View {
  constructor() { this.camX = 0; this.camY = 0; this.zoom = 1; this.cx = 0; this.cy = 0; this.dpr = 1; }
  p(x, y, z = 0) { const sx = (x - y) * 32, sy = (x + y) * 16 - z; return [(sx - this.camX) * this.zoom + this.cx, (sy - this.camY) * this.zoom + this.cy]; }
  inv(px, py) { const sx = (px - this.cx) / this.zoom + this.camX, sy = (py - this.cy) / this.zoom + this.camY, a = sx / 32, b = sy / 16; return [(a + b) / 2, (b - a) / 2]; }
  get ink() { return Math.max(1.5 * this.dpr, 2.3 * this.dpr * Math.min(1.35, Math.max(0.75, this.zoom / this.dpr))); }
}
let HT = null;
export const STYLE = { ht: 0.0 };
export function halftone(ctx, alpha = 0.5, col = C.ink) {
  alpha = alpha * STYLE.ht;
  const k = col + alpha;
  if (!HT || HT.k !== k) {
    const c = document.createElement('canvas'); c.width = c.height = 6; const g = c.getContext('2d');
    g.fillStyle = col; g.globalAlpha = alpha; g.beginPath(); g.arc(1.5, 1.5, 1.25, 0, 7); g.arc(4.5, 4.5, 1.25, 0, 7); g.fill();
    HT = { k, pat: ctx.createPattern(c, 'repeat') };
  }
  return HT.pat;
}
const polyPath = (ctx, pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };
export function poly(ctx, pts, fill, view, o = {}) {
  polyPath(ctx, pts);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (o.ht) { ctx.save(); ctx.clip(); ctx.fillStyle = halftone(ctx, o.ht); ctx.fillRect(Math.min(...pts.map(p => p[0])) - 2, Math.min(...pts.map(p => p[1])) - 2, 4000, 4000); ctx.restore(); polyPath(ctx, pts); }
  if (o.ink !== false) { ctx.lineWidth = (o.lw || 1) * view.ink; ctx.strokeStyle = o.stroke || C.ink; ctx.lineJoin = 'round'; ctx.stroke(); }
}
// world-space polygon
export function wpoly(ctx, view, pts3, fill, o) { poly(ctx, pts3.map(([x, y, z]) => view.p(x, y, z)), fill, view, o); }
// A box in world space. cols = {top, l, r}. Visible faces: +y (left) lit, +x (right) in shade, top.
export function box(ctx, view, x, y, w, d, h, z0, cols0, o = {}) {
  const cols = view.flip ? { top: cols0.top, l: cols0.r, r: cols0.l } : cols0;
  const p = (a, b, c) => view.p(a, b, z0 + c);
  const L = [p(x, y + d, 0), p(x + w, y + d, 0), p(x + w, y + d, h), p(x, y + d, h)];
  const R = [p(x + w, y, 0), p(x + w, y + d, 0), p(x + w, y + d, h), p(x + w, y, h)];
  const T = [p(x, y, h), p(x + w, y, h), p(x + w, y + d, h), p(x, y + d, h)];
  poly(ctx, L, cols.l, view, { lw: o.lw }); poly(ctx, R, cols.r, view, { lw: o.lw }); poly(ctx, T, cols.top, view, { lw: o.lw });
}
// Draw in face-local px (32 local px = 1 tile). side 'L' = plane y=const facing +y, 'R' = plane x=const facing +x.
export function onFace(ctx, view, side, x, y, z, fn) {
  const [ox, oy] = view.p(x, y, z), k = view.zoom, a = ((side === 'L') !== !!view.flip) ? k : -k;
  ctx.save(); ctx.transform(a, 0.5 * k, 0, -k, ox, oy); fn(1 / k * view.ink, a < 0); ctx.restore();
}
export function rr(ctx, x, y, w, h, r = 0) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
