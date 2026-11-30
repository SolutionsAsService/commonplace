import { C, mix, shade } from './theme.js';
import { halftone, rr } from './iso.js';

// Chibi figure (Style Guide sheet): big head, big eyes, short body, one clean dark outline around the union of the parts.
export function drawPerson(ctx, view, n, sx, sy, o = {}) {
  const z = view.zoom * n.look.h * 0.95, zh = z * 1.32, ink = view.ink, t = o.t || 0;
  const moving = o.moving, ph = t * 0.014 + n.id * 1.7, bob = moving ? Math.abs(Math.sin(ph)) * 1.6 * z : 0;
  const fc = (n.face || 1), L = n.look, y = sy - bob;
  ctx.fillStyle = 'rgba(40,30,30,0.22)'; ctx.beginPath(); ctx.ellipse(sx + 2 * z, sy + 1 * z, 8.5 * z, 3.4 * z, 0, 0, 7); ctx.fill();
  const sw = moving ? Math.sin(ph) * 2.6 * z : 0, wd = L.wide || 1;
  const leg = (dx, off) => () => { rr(ctx, sx + dx * z - 2.5 * z, y - 11 * z + off, 5 * z, 11 * z, 2 * z); };
  const torso = () => { ctx.beginPath(); ctx.moveTo(sx - 6.6 * z * wd, y - 21 * z); ctx.lineTo(sx + 6.6 * z * wd, y - 21 * z); ctx.lineTo(sx + 5.6 * z * wd, y - 9.5 * z); ctx.lineTo(sx - 5.6 * z * wd, y - 9.5 * z); ctx.closePath(); };
  const arm = (dx, off) => () => { rr(ctx, sx + dx * z * wd - 2 * z, y - 20 * z + off, 4 * z, 10 * z, 2 * z); };
  const hx = sx, hy = y - 27.5 * z, R = 8.3 * z;
  const head = () => { ctx.beginPath(); ctx.arc(hx, hy, R, 0, 7); };
  const hs = [], H = fn => hs.push(fn);
  const cap = (r = 8.9) => { ctx.beginPath(); ctx.arc(hx, hy - 1.2 * z, r * z, Math.PI * 1.02, -0.02 * Math.PI); ctx.closePath(); };
  switch (L.hair) {
    case 'bun': H(() => cap(8.9)); H(() => { ctx.beginPath(); ctx.arc(hx - 1.5 * z * fc, hy - 10.5 * z, 4.4 * z, 0, 7); }); break;
    case 'curls': for (const [a, b, r] of [[-7, -3, 4.4], [-3.4, -8, 4.6], [3.4, -8, 4.6], [7, -3, 4.4], [0, -10, 4.2], [-8, 2, 3.2], [8, 2, 3.2]]) H(() => { ctx.beginPath(); ctx.arc(hx + a * z, hy + b * z, r * z, 0, 7); }); break;
    case 'long': H(() => cap(9.2)); H(() => rr(ctx, hx - 9 * z, hy - 2 * z, 18 * z, 11 * z, 4 * z)); break;
    case 'bob': H(() => cap(9.2)); H(() => rr(ctx, hx - 9 * z, hy - 2 * z, 18 * z, 9.5 * z, 4 * z)); break;
    case 'pony': H(() => cap(8.9)); H(() => { ctx.beginPath(); ctx.ellipse(hx - 10.5 * z * fc, hy + 2 * z, 3.8 * z, 7 * z, 0.4 * fc, 0, 7); }); break;
    case 'cap': H(() => cap(8.9)); H(() => rr(ctx, hx - 1 * z + (fc > 0 ? 3 * z : -12 * z), hy - 3 * z, 9.5 * z, 3.2 * z, 1.4 * z)); break;
    case 'crest': H(() => cap(8.4)); H(() => { ctx.beginPath(); ctx.moveTo(hx - 4 * z, hy - 6 * z); ctx.lineTo(hx, hy - 17 * z); ctx.lineTo(hx + 4 * z, hy - 6 * z); ctx.closePath(); }); break;
    case 'bald': break;
    default: H(() => cap(8.8));
  }
  const parts = [[leg(-3, sw), mix(L.pants, '#000', 0.08)], [leg(3, -sw), L.pants], [arm(-7.6, -sw * 0.6), shade(L.jacket, -0.15)], [torso, L.jacket], [arm(7.6, sw * 0.6), L.jacket], [head, L.skin], ...hs.map(h => [h, L.hairCol])];
  if (o.selected || o.hover) { ctx.strokeStyle = '#fff'; ctx.lineWidth = ink * 2.2 + 5 * view.dpr; ctx.lineJoin = 'round'; for (const [fn] of parts) { fn(); ctx.stroke(); } }
  ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 2.1; ctx.lineJoin = 'round'; for (const [fn] of parts) { fn(); ctx.stroke(); }
  for (const [fn, col] of parts) { fn(); ctx.fillStyle = col; ctx.fill(); }
  // flat cel shade on the far side of the jacket, a lighter collar, a hair highlight
  ctx.save(); torso(); ctx.clip(); ctx.fillStyle = 'rgba(30,20,40,0.2)'; ctx.fillRect(sx + 1.5 * z, y - 22 * z, 8 * z, 14 * z); ctx.fillStyle = shade(L.jacket, 0.35); ctx.fillRect(sx - 3 * z, y - 21 * z, 6 * z, 2.4 * z); ctx.restore();
  // face: big glossy eyes, mouth by expression
  const ex = [hx + 3.3 * z * fc, hx - 1.9 * z * fc], ey = hy + 0.6 * z, er = 1.9 * zh / 1.32;
  for (const x of ex) { ctx.fillStyle = L.eyes || '#2a1a1a'; ctx.beginPath(); ctx.ellipse(x, ey, er * 0.85, er * 1.15, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - 0.5 * z, ey - 0.8 * z, 0.62 * z, 0, 7); ctx.fill(); }
  ctx.strokeStyle = C.ink; ctx.fillStyle = C.ink; ctx.lineWidth = ink * 0.7; ctx.lineCap = 'round';
  const mx = hx + 0.7 * z * fc, my = hy + 4.6 * z, mo = L.mouth || 'smile';
  ctx.beginPath();
  if (mo === 'grin') { ctx.arc(mx, my - 0.6 * z, 2 * z, 0.05 * Math.PI, 0.95 * Math.PI); ctx.closePath(); ctx.fillStyle = '#7a1f2a'; ctx.fill(); ctx.stroke(); }
  else if (mo === 'angry') { ctx.arc(mx, my + 1.8 * z, 1.8 * z, 1.1 * Math.PI, 1.9 * Math.PI); ctx.stroke(); ctx.beginPath(); ctx.moveTo(ex[0] - 2 * z, ey - 3 * z); ctx.lineTo(ex[0] + 1.6 * z, ey - 2 * z); ctx.moveTo(ex[1] + 2 * z, ey - 3 * z); ctx.lineTo(ex[1] - 1.6 * z, ey - 2 * z); ctx.stroke(); }
  else if (mo === 'sleepy') { ctx.moveTo(mx - 1.4 * z, my); ctx.lineTo(mx + 1.4 * z, my); ctx.stroke(); }
  else if (mo === 'neutral') { ctx.moveTo(mx - 1.2 * z, my); ctx.lineTo(mx + 1.2 * z, my + 0.2 * z); ctx.stroke(); }
  else { ctx.arc(mx, my - 0.8 * z, 1.8 * z, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
  if (L.beard) {
    ctx.fillStyle = L.beardCol || L.hairCol; ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.8;
    ctx.beginPath();
    if (L.beard === 'stache') { ctx.ellipse(hx + 0.6 * z * fc, hy + 3.2 * z, 3.4 * z, 1.1 * z, 0, 0, 7); }
    else { ctx.moveTo(hx - 7 * z, hy + 1 * z); ctx.quadraticCurveTo(hx - 7.5 * z, hy + 9.5 * z, hx, hy + 10 * z); ctx.quadraticCurveTo(hx + 7.5 * z, hy + 9.5 * z, hx + 7 * z, hy + 1 * z); ctx.quadraticCurveTo(hx, hy + 5 * z, hx - 7 * z, hy + 1 * z); }
    ctx.fill(); ctx.stroke();
  }
  if (n.glasses || (n.id % 5 === 0 && n.glasses !== false)) { ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.7; ctx.beginPath(); ctx.arc(ex[0], ey, 2.8 * z, 0, 7); ctx.moveTo(ex[1] + 2.8 * z, ey); ctx.arc(ex[1], ey, 2.8 * z, 0, 7); ctx.stroke(); }
  return [sx, y - 38 * z];
}

export function drawBubble(ctx, view, kind, x, y, t) {
  const z = Math.max(0.9, view.zoom), ink = view.ink, w = 17 * z, h = 14 * z, by = y - 6 * z + Math.sin(t * 0.005) * 1.2 * z;
  ctx.fillStyle = '#fff'; ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 1.1; ctx.lineJoin = 'round';
  rr(ctx, x - w / 2, by - h, w, h, 6 * z); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 2.4 * z, by - 0.5); ctx.lineTo(x + 0.5 * z, by + 4.5 * z); ctx.lineTo(x + 3 * z, by - 0.5); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.fillRect(x - 2.6 * z, by - 1.6 * z, 5.6 * z, 2.4 * z);
  const cx = x, cy = by - h / 2;
  if (kind === 'chat') { ctx.fillStyle = C.ink; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(cx + i * 4 * z, cy, 1.5 * z, 0, 7); ctx.fill(); } }
  else if (kind === 'heart') { ctx.fillStyle = '#e8384a'; ctx.beginPath(); ctx.moveTo(cx, cy + 4 * z); ctx.bezierCurveTo(cx - 8 * z, cy - 1 * z, cx - 3 * z, cy - 6 * z, cx, cy - 2 * z); ctx.bezierCurveTo(cx + 3 * z, cy - 6 * z, cx + 8 * z, cy - 1 * z, cx, cy + 4 * z); ctx.fill(); ctx.lineWidth = ink * 0.7; ctx.stroke(); }
  else if (kind === 'ask') { ctx.fillStyle = C.ink; ctx.font = `900 ${11 * z}px Arial Black, Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', cx, cy + 0.5 * z); }
  else if (kind === 'angry') { ctx.fillStyle = '#e0452a'; ctx.font = `900 ${12 * z}px Arial Black, Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', cx, cy + 0.5 * z); }
}

export function drawChip(ctx, view, text, x, y, sub) {
  const z = Math.max(1, view.zoom * 0.95), ink = view.ink;
  ctx.font = `800 ${11 * z}px "Trebuchet MS", Arial, sans-serif`; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  const w = Math.max(ctx.measureText(text).width, sub ? ctx.measureText(sub).width * 0.85 : 0) + 14 * z, h = (sub ? 27 : 17) * z;
  ctx.fillStyle = C.paper; ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 1.2;
  rr(ctx, x - w / 2, y - h, w, h, 6 * z); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.text; ctx.fillText(text, x, y - h + (sub ? 9 : 8.6) * z);
  if (sub) { ctx.font = `600 ${9.5 * z}px "Trebuchet MS", Arial, sans-serif`; ctx.fillStyle = '#6b4a3e'; ctx.fillText(sub, x, y - h + 20 * z); }
}
