import { C, mix, shade } from './theme.js';
import { halftone, rr } from './iso.js';

// A person is a silhouette first: bold hair shape, one jacket colour, ink around the union of the parts.
export function drawPerson(ctx, view, n, sx, sy, o = {}) {
  const z = view.zoom * n.look.h * 0.95, ink = view.ink, t = o.t || 0;
  const moving = o.moving, ph = t * 0.014 + n.id * 1.7, bob = moving ? Math.abs(Math.sin(ph)) * 1.6 * z : 0;
  const fc = (n.face || 1);
  const L = n.look, y = sy - bob;
  // halftone ground shadow
  ctx.fillStyle = 'rgba(40,18,40,0.38)'; ctx.beginPath(); ctx.ellipse(sx + 4 * z, sy + 1 * z, 8 * z, 3.4 * z, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.clip(); ctx.fillStyle = halftone(ctx, 0.4); ctx.fillRect(sx - 12 * z, sy - 6 * z, 28 * z, 14 * z); ctx.restore();
  const sw = moving ? Math.sin(ph) * 3 * z : 0;
  const shapes = [];
  const leg = (dx, off) => () => { rr(ctx, sx + dx * z - 2.3 * z, y - 14 * z + off, 4.6 * z, 13.5 * z, 1.5 * z); };
  const torso = () => { ctx.beginPath(); ctx.moveTo(sx - 6.2 * z, y - 25 * z); ctx.lineTo(sx + 6.2 * z, y - 25 * z); ctx.lineTo(sx + 5 * z, y - 12 * z); ctx.lineTo(sx - 5 * z, y - 12 * z); ctx.closePath(); };
  const arm = (dx, off) => () => { rr(ctx, sx + dx * z - 1.8 * z, y - 25 * z + off, 3.6 * z, 12 * z, 1.6 * z); };
  const head = () => { ctx.beginPath(); ctx.arc(sx, y - 31.5 * z, 6.3 * z, 0, 7); };
  const hairShapes = [];
  const H = (fn) => hairShapes.push(fn);
  const hx = sx, hy = y - 31.5 * z;
  switch (L.hair) {
    case 'bun': H(() => { ctx.beginPath(); ctx.arc(hx, hy - 1.2 * z, 6.8 * z, Math.PI, 0); ctx.closePath(); }); H(() => { ctx.beginPath(); ctx.arc(hx - 1.2 * z * fc, hy - 8 * z, 3.6 * z, 0, 7); }); break;
    case 'curls': for (const [a, b, r] of [[-5, -3, 3.4], [-2.4, -6, 3.6], [2.4, -6, 3.6], [5, -3, 3.4], [0, -8, 3.2], [-6, 1, 2.6], [6, 1, 2.6]]) H(() => { ctx.beginPath(); ctx.arc(hx + a * z, hy + b * z, r * z, 0, 7); }); break;
    case 'long': H(() => { ctx.beginPath(); ctx.arc(hx, hy - 1 * z, 7 * z, Math.PI, 0); ctx.closePath(); }); H(() => { rr(ctx, hx - 7 * z, hy - 2 * z, 14 * z, 13 * z, 3 * z); }); break;
    case 'bob': H(() => { ctx.beginPath(); ctx.arc(hx, hy - 1 * z, 7 * z, Math.PI, 0); ctx.closePath(); }); H(() => { rr(ctx, hx - 7 * z, hy - 2 * z, 14 * z, 7.4 * z, 3 * z); }); break;
    case 'pony': H(() => { ctx.beginPath(); ctx.arc(hx, hy - 1.2 * z, 6.8 * z, Math.PI, 0); ctx.closePath(); }); H(() => { ctx.beginPath(); ctx.ellipse(hx - 8 * z * fc, hy + 1 * z, 3 * z, 5.5 * z, 0.4 * fc, 0, 7); }); break;
    case 'cap': H(() => { ctx.beginPath(); ctx.arc(hx, hy - 1.5 * z, 6.8 * z, Math.PI, 0); ctx.closePath(); }); H(() => { rr(ctx, hx - 1 * z + (fc > 0 ? 2 * z : -9 * z), hy - 2.5 * z, 8 * z, 2.6 * z, 1 * z); }); break;
    case 'crest': H(() => { ctx.beginPath(); ctx.moveTo(hx - 3 * z, hy - 4 * z); ctx.lineTo(hx, hy - 13 * z); ctx.lineTo(hx + 3 * z, hy - 4 * z); ctx.closePath(); }); break;
    case 'bald': break;
    default: H(() => { ctx.beginPath(); ctx.arc(hx, hy - 1.4 * z, 6.7 * z, Math.PI * 1.02, -0.02 * Math.PI); ctx.closePath(); });
  }
  const parts = [[leg(-2.8, sw), mix(L.pants, '#000', 0.1)], [leg(2.8, -sw), L.pants], [arm(-7.2, -sw * 0.7), shade(L.jacket, -0.2)], [torso, L.jacket], [arm(7.2, sw * 0.7), L.jacket], [head, L.skin], ...hairShapes.map(h => [h, L.hairCol])];
  // 1. highlight outline for the selected person (cream, as in the concept art)
  if (o.selected || o.hover) { ctx.strokeStyle = C.paper; ctx.lineWidth = ink * 2.2 + 5 * view.dpr; ctx.lineJoin = 'round'; for (const [fn] of parts) { fn(); ctx.stroke(); } }
  // 2. ink outline of the union, then fills
  ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 2.2; ctx.lineJoin = 'round'; for (const [fn] of parts) { fn(); ctx.stroke(); }
  for (const [fn, col] of parts) { fn(); ctx.fillStyle = col; ctx.fill(); }
  // jacket detail: a collar mark and a halftone shade on the far side
  ctx.save(); torso(); ctx.clip(); ctx.fillStyle = halftone(ctx, 0.45); ctx.fillRect(sx + 1 * z, y - 26 * z, 7 * z, 15 * z); ctx.strokeStyle = shade(L.jacket, -0.4); ctx.lineWidth = ink * 0.7; ctx.beginPath(); ctx.moveTo(sx, y - 25 * z); ctx.lineTo(sx, y - 12 * z); ctx.stroke(); ctx.restore();
  // face
  ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(sx + 2.1 * z * fc, hy + 0.6 * z, 0.95 * z, 0, 7); ctx.arc(sx - 1.6 * z * fc + 1.4 * z * fc, hy + 0.6 * z, 0.95 * z, 0, 7); ctx.fill();
  if (n.cast || n.isPlayer) { ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.6; ctx.beginPath(); ctx.arc(sx + 0.8 * z * fc, hy + 2.6 * z, 1.2 * z, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
  // glasses for some
  if (n.id % 5 === 0) { ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.6; ctx.beginPath(); ctx.arc(sx + 2.4 * z * fc, hy + 0.6 * z, 1.8 * z, 0, 7); ctx.arc(sx - 0.2 * z * fc, hy + 0.6 * z, 1.8 * z, 0, 7); ctx.stroke(); }
  return [sx, y - 46 * z];
}

export function drawBubble(ctx, view, kind, x, y, t) {
  const z = Math.max(0.9, view.zoom), ink = view.ink, w = 17 * z, h = 14 * z, by = y - 6 * z + Math.sin(t * 0.005) * 1.2 * z;
  ctx.fillStyle = C.paper; ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 1.1; ctx.lineJoin = 'round';
  rr(ctx, x - w / 2, by - h, w, h, 5 * z); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 2.4 * z, by - 0.5); ctx.lineTo(x + 0.5 * z, by + 4.5 * z); ctx.lineTo(x + 3 * z, by - 0.5); ctx.closePath(); ctx.fillStyle = C.paper; ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.paper; ctx.fillRect(x - 2.6 * z, by - 1.6 * z, 5.6 * z, 2.4 * z);
  const cx = x, cy = by - h / 2;
  if (kind === 'chat') { ctx.fillStyle = C.ink; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(cx + i * 4 * z, cy, 1.5 * z, 0, 7); ctx.fill(); } }
  else if (kind === 'heart') { ctx.fillStyle = '#d6303a'; ctx.beginPath(); ctx.moveTo(cx, cy + 4 * z); ctx.bezierCurveTo(cx - 8 * z, cy - 1 * z, cx - 3 * z, cy - 6 * z, cx, cy - 2 * z); ctx.bezierCurveTo(cx + 3 * z, cy - 6 * z, cx + 8 * z, cy - 1 * z, cx, cy + 4 * z); ctx.fill(); ctx.lineWidth = ink * 0.7; ctx.stroke(); }
  else if (kind === 'ask') { ctx.fillStyle = C.ink; ctx.font = `900 ${11 * z}px Arial Black, Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', cx, cy + 0.5 * z); }
  else if (kind === 'angry') { ctx.fillStyle = '#c1442a'; ctx.font = `900 ${12 * z}px Arial Black, Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', cx, cy + 0.5 * z); }
}

export function drawChip(ctx, view, text, x, y, sub) {
  const z = Math.max(1, view.zoom * 0.95), ink = view.ink;
  ctx.font = `800 ${11 * z}px "Trebuchet MS", Arial, sans-serif`; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  const w = Math.max(ctx.measureText(text).width, sub ? ctx.measureText(sub).width * 0.85 : 0) + 14 * z, h = (sub ? 27 : 17) * z;
  ctx.fillStyle = C.paper; ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 1.2; ctx.beginPath();
  const c = 5 * z, x0 = x - w / 2, y0 = y - h;
  ctx.moveTo(x0 + c, y0); ctx.lineTo(x0 + w - c, y0); ctx.lineTo(x0 + w, y0 + c); ctx.lineTo(x0 + w, y0 + h - c); ctx.lineTo(x0 + w - c, y0 + h); ctx.lineTo(x0 + c, y0 + h); ctx.lineTo(x0, y0 + h - c); ctx.lineTo(x0, y0 + c); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.text; ctx.fillText(text, x, y0 + (sub ? 9 : 8.6) * z);
  if (sub) { ctx.font = `600 ${9.5 * z}px "Trebuchet MS", Arial, sans-serif`; ctx.fillStyle = '#6b4a3e'; ctx.fillText(sub, x, y0 + 20 * z); }
}
