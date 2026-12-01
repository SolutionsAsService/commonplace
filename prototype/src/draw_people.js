import { C, mix, shade } from './theme.js';
import { rr } from './iso.js';

// Outfits: what a person wears says what they do (role-driven, see people.js outfitFor).
export const OUTFITS = {
  casual: { open: true }, hoodie: { closed: true, hood: true }, dress: { dress: true }, suit: { open: true, tie: true, formal: true }, uniform: { closed: true, badge: true, cap: true },
  coat: { coat: true }, scrubs: { closed: true, vneck: true }, apron: { apron: true, open: false }, overall: { vest: true }, student: { open: true, pack: true },
  senior: { cardigan: true, open: true }, kid: { closed: true, shorts: true },
};

// Chibi figure after the Style Guide sheet: big head, big glossy eyes, ears, shoes, visible hands, clean dark outline around the union of the parts.
export function drawPerson(ctx, view, n, sx, sy, o = {}) {
  const L = n.look, z = view.zoom * L.h * 1.2, ink = view.ink, t = o.t || 0, flat = !!o.flat;
  const moving = !!o.moving, ph = t * 0.016 + n.id * 1.7, step = moving ? Math.sin(ph) : 0;
  const bob = moving ? Math.abs(Math.cos(ph)) * 1.5 * z : Math.sin(t * 0.003 + n.id) * 0.4 * z;
  const fc = n.face || 1, back = moving && (n.facey || 0) < -0.3, wd = L.wide || 1, y = sy - bob;
  const OF = OUTFITS[L.outfit || 'casual'] || OUTFITS.casual, jacket = L.jacket, pants = L.pants, skin = L.skin;
  const shirt = L.shirt || (OF.formal ? '#fffaf0' : shade(jacket, 0.55));
  const hipY = y - 12 * z, shY = y - 24 * z, hx = sx, hy = y - 33.5 * z, R = 9 * z;
  const parts = [];        // [pathFn, fill]
  const add = (fn, fill) => parts.push([fn, fill]);
  const details = [];      // drawn after fills, thin ink
  // ---- behind the body ----
  if (OF.pack) add(() => rr(ctx, sx - 7.4 * z * wd - (fc > 0 ? 1 : -1) * 1.5 * z, shY + 1 * z, 13 * z * wd, 12 * z, 3 * z), '#e0525a');
  const hairBack = [];
  switch (L.hair) {
    case 'long': hairBack.push(() => rr(ctx, hx - R - 1.2 * z, hy - 2 * z, 2 * R + 2.4 * z, 17 * z, 5 * z)); break;
    case 'bob': hairBack.push(() => rr(ctx, hx - R - 1.2 * z, hy - 2 * z, 2 * R + 2.4 * z, 10.5 * z, 4.5 * z)); break;
    case 'pony': hairBack.push(() => { ctx.beginPath(); ctx.ellipse(hx - fc * (R + 3 * z), hy + 3 * z, 3.8 * z, 8 * z, 0.5 * fc, 0, 7); }); break;
    case 'bun': hairBack.push(() => { ctx.beginPath(); ctx.arc(hx, hy - R - 2.5 * z, 4.6 * z, 0, 7); }); break;
  }
  if (OF.hood) add(() => { ctx.beginPath(); ctx.ellipse(hx, shY - 0.5 * z, 8 * z, 3.6 * z, 0, 0, 7); }, shade(jacket, -0.1));
  for (const h of hairBack) add(h, L.hairCol);
  // ---- legs and shoes ----
  const shoes = OF.formal ? '#3a2a2a' : OF.uniform ? '#1f2230' : shade(pants, -0.35);
  for (const s of [-1, 1]) {
    const lx = sx + s * 3.1 * z * wd + s * step * 2.4 * z, lift = Math.max(0, -step * s) * 2.2 * z, legH = OF.shorts ? 4.5 * z : 9.2 * z;
    if (OF.dress) { add(() => rr(ctx, lx - 2 * z, y - 11 * z - lift * 0.3, 4 * z, 8.4 * z, 1.6 * z), skin); }
    else if (OF.shorts) { add(() => rr(ctx, lx - 2 * z, y - 7.5 * z - lift * 0.3, 4 * z, 5.4 * z, 1.4 * z), skin); add(() => rr(ctx, lx - 2.8 * z, hipY - 1 * z, 5.6 * z, legH, 1.8 * z), pants); }
    else add(() => rr(ctx, lx - 2.6 * z, hipY - 1 * z - lift * 0.2, 5.2 * z, 10.2 * z, 2 * z), s < 0 ? shade(pants, -0.1) : pants);
    add(() => rr(ctx, lx - 3.2 * z + fc * 0.7 * z, y - 3.6 * z - lift, 6.6 * z, 3.8 * z, 1.8 * z), shoes);
  }
  // ---- torso ----
  const tw = 6.3 * z * wd;
  if (OF.dress) add(() => { ctx.beginPath(); ctx.moveTo(sx - tw, shY + 4 * z); ctx.lineTo(sx + tw, shY + 4 * z); ctx.lineTo(sx + tw * 1.28, y - 7 * z); ctx.lineTo(sx - tw * 1.28, y - 7 * z); ctx.closePath(); }, jacket);
  add(() => rr(ctx, sx - tw, shY, tw * 2, 12.8 * z, 3.2 * z), OF.dress ? jacket : (OF.closed || OF.coat || OF.apron || OF.vest) ? (OF.vest || OF.apron ? shirt : jacket) : shirt);
  if (!OF.closed && !OF.dress && !OF.vest && !OF.apron) {
    const ph2 = OF.coat ? 17 * z : 12.4 * z;
    add(() => rr(ctx, sx - tw - 0.4 * z, shY, tw * 0.95, ph2, 2.6 * z), jacket); add(() => rr(ctx, sx + tw * 0.05 + 0.4 * z, shY, tw * 0.95, ph2, 2.6 * z), shade(jacket, -0.08));
  }
  if (OF.vest) { add(() => rr(ctx, sx - tw - 0.4 * z, shY, tw * 0.8, 12.6 * z, 2 * z), jacket); add(() => rr(ctx, sx + tw * 0.2 + 0.4 * z, shY, tw * 0.8, 12.6 * z, 2 * z), jacket); }
  if (OF.apron) add(() => { ctx.beginPath(); ctx.moveTo(sx - tw * 0.6, shY + 1 * z); ctx.lineTo(sx + tw * 0.6, shY + 1 * z); ctx.lineTo(sx + tw * 0.95, y - 8 * z); ctx.lineTo(sx - tw * 0.95, y - 8 * z); ctx.closePath(); }, jacket);
  // ---- arms and hands ----
  for (const s of [-1, 1]) {
    const swing = -s * step * 2.6 * z, ax = sx + s * (tw + 1.6 * z), top = shY + 1.2 * z + Math.max(0, swing) * 0.2;
    const sleeve = OF.apron || OF.vest ? shirt : OF.coat ? jacket : (OF.closed ? jacket : jacket);
    add(() => rr(ctx, ax - 2.2 * z, top, 4.4 * z, 8.4 * z + swing * 0.3, 2.2 * z), s < 0 ? shade(sleeve, -0.1) : sleeve);
    add(() => { ctx.beginPath(); ctx.arc(ax + swing * 0.1, top + 9.4 * z + swing * 0.35, 2.3 * z, 0, 7); }, skin);
  }
  // ---- neck, ears, head ----
  add(() => rr(ctx, hx - 2.4 * z, shY - 3 * z, 4.8 * z, 5 * z, 1.5 * z), shade(skin, -0.1));
  for (const s of [-1, 1]) add(() => { ctx.beginPath(); ctx.arc(hx + s * (R - 0.2 * z), hy + 1.4 * z, 2.3 * z, 0, 7); }, skin);
  add(() => { ctx.beginPath(); ctx.arc(hx, hy, R, 0, 7); }, skin);
  // ---- hair (front) and hats ----
  const capShape = (r) => () => { ctx.beginPath(); ctx.arc(hx, hy - 1.3 * z, r * z, Math.PI * 1.0, 0); ctx.closePath(); };
  const bangs = () => { ctx.beginPath(); ctx.arc(hx, hy - 1.2 * z, R + 1.1 * z, Math.PI, 2 * Math.PI); ctx.lineTo(hx + R * 0.95, hy - 0.3 * z); ctx.lineTo(hx + R * 0.5, hy - 3.8 * z); ctx.lineTo(hx + R * 0.02, hy - 0.8 * z); ctx.lineTo(hx - R * 0.5, hy - 3.9 * z); ctx.lineTo(hx - R * 0.95, hy - 0.3 * z); ctx.closePath(); };
  const cap = L.hair === 'cap';
  if (L.hair === 'curls') for (const [a, b, r] of [[-7.5, -3.5, 4.6], [-3.6, -8.6, 4.8], [3.6, -8.6, 4.8], [7.5, -3.5, 4.6], [0, -10.8, 4.4], [-8.6, 2, 3.4], [8.6, 2, 3.4]]) add(() => { ctx.beginPath(); ctx.arc(hx + a * z, hy + b * z, r * z, 0, 7); }, L.hairCol);
  else if (L.hair === 'crest') { add(capShape(9.2), L.hairCol); add(() => { ctx.beginPath(); ctx.moveTo(hx - 6 * z, hy - 5 * z); ctx.lineTo(hx - 2.5 * z, hy - 13.5 * z); ctx.lineTo(hx + 2.5 * z, hy - 13.5 * z); ctx.lineTo(hx + 6 * z, hy - 5 * z); ctx.closePath(); }, shade(L.hairCol, 0.12)); }
  else if (L.hair !== 'bald') add(back ? capShape(R / z + 1.4) : bangs, L.hairCol);
  if (back && ['long', 'bob'].includes(L.hair)) add(() => rr(ctx, hx - R, hy - 1 * z, 2 * R, 9 * z, 4 * z), L.hairCol);
  if (cap && !OF.cap) { add(() => { ctx.beginPath(); ctx.arc(hx, hy - 1 * z, R + 1.2 * z, Math.PI * 1.04, -0.04 * Math.PI); ctx.closePath(); }, jacket); add(() => rr(ctx, hx - 1 * z + (fc > 0 ? 3.5 * z : -13.5 * z), hy - 3.2 * z, 10 * z, 3.2 * z, 1.6 * z), shade(jacket, -0.2)); }
  if (OF.cap) { add(() => { ctx.beginPath(); ctx.arc(hx, hy - 1 * z, R + 1.3 * z, Math.PI * 1.04, -0.04 * Math.PI); ctx.closePath(); }, '#2f4a7a'); add(() => rr(ctx, hx - 1 * z + (fc > 0 ? 3.5 * z : -13.5 * z), hy - 3.2 * z, 10 * z, 3.2 * z, 1.6 * z), '#1f2230'); }
  if (L.hat && !cap && !OF.cap && L.hair !== 'crest') { add(() => { ctx.beginPath(); ctx.arc(hx, hy - 1.6 * z, R + 1.5 * z, Math.PI * 1.02, -0.02 * Math.PI); ctx.closePath(); }, L.hat); add(() => rr(ctx, hx - R - 1.6 * z, hy - 3.6 * z, 2 * R + 3.2 * z, 3.6 * z, 1.6 * z), shade(L.hat, -0.18)); }
  // ---- paint ----
  if (flat) { ctx.fillStyle = '#000'; ctx.strokeStyle = '#000'; ctx.lineWidth = ink * 2.1; ctx.lineJoin = 'round'; for (const [fn] of parts) { fn(); ctx.stroke(); fn(); ctx.fill(); } return [sx, y - 46 * z]; }
  ctx.fillStyle = 'rgba(40,30,50,0.2)'; ctx.beginPath(); ctx.ellipse(sx + 2 * z, sy + 0.5 * z, 9 * z, 3.4 * z, 0, 0, 7); ctx.fill();
  if (o.selected || o.hover) { ctx.strokeStyle = '#fff'; ctx.lineWidth = ink * 2.1 + 5 * view.dpr; ctx.lineJoin = 'round'; for (const [fn] of parts) { fn(); ctx.stroke(); } }
  ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 2.1; ctx.lineJoin = 'round'; for (const [fn] of parts) { fn(); ctx.stroke(); }
  for (const [fn, fill] of parts) { fn(); ctx.fillStyle = fill; ctx.fill(); }
  // ---- detail lines (thin) ----
  ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const ln = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  ln(sx, shY + 1 * z, sx, shY + 12.4 * z);                                   // front seam
  if (!OF.dress) ln(sx - tw, hipY + 0.2 * z, sx + tw, hipY + 0.2 * z);        // belt line
  if (OF.tie) { ctx.fillStyle = '#d9402a'; ctx.beginPath(); ctx.moveTo(sx - 1.4 * z, shY + 0.6 * z); ctx.lineTo(sx + 1.4 * z, shY + 0.6 * z); ctx.lineTo(sx + 0.9 * z, shY + 8 * z); ctx.lineTo(sx, shY + 9.2 * z); ctx.lineTo(sx - 0.9 * z, shY + 8 * z); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  if (OF.badge) { ctx.fillStyle = '#f6c91c'; ctx.beginPath(); ctx.arc(sx + tw * 0.45, shY + 4.2 * z, 1.7 * z, 0, 7); ctx.fill(); ctx.stroke(); }
  if (OF.vest) { ctx.strokeStyle = '#fff'; ctx.lineWidth = ink * 1.1; ln(sx - tw * 0.8, shY + 7.5 * z, sx - 0.4 * z, shY + 7.5 * z); ln(sx + 0.4 * z, shY + 7.5 * z, sx + tw * 0.8, shY + 7.5 * z); ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.7; }
  if (OF.vneck) { ln(sx - 2.4 * z, shY, sx, shY + 3.4 * z); ln(sx + 2.4 * z, shY, sx, shY + 3.4 * z); }
  if (OF.apron) { ln(sx - tw * 0.6, shY + 1 * z, sx - tw * 0.2, shY - 1 * z); ln(sx + tw * 0.6, shY + 1 * z, sx + tw * 0.2, shY - 1 * z); }
  if (OF.cardigan || OF.coat) { ctx.fillStyle = '#f6c91c'; for (const k of [0.25, 0.55, 0.8]) { ctx.beginPath(); ctx.arc(sx + 1.4 * z, shY + k * 12 * z, 0.7 * z, 0, 7); ctx.fill(); } }
  // ---- face ----
  if (!back) {
    const ex = [hx + fc * 4.4 * z, hx - fc * 0.9 * z], ey = hy + 1.2 * z;
    ctx.fillStyle = 'rgba(240,110,120,0.32)'; for (const x of ex) { ctx.beginPath(); ctx.ellipse(x + fc * 0.2 * z, ey + 3.6 * z, 2.1 * z, 1.2 * z, 0, 0, 7); ctx.fill(); }
    for (const x of ex) {
      ctx.fillStyle = '#2a1a22'; ctx.beginPath(); ctx.ellipse(x, ey, 1.9 * z, 2.6 * z, 0, 0, 7); ctx.fill();
      if (L.eyes) { ctx.fillStyle = L.eyes; ctx.beginPath(); ctx.ellipse(x, ey + 0.5 * z, 1.4 * z, 1.9 * z, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#2a1a22'; ctx.beginPath(); ctx.ellipse(x, ey + 0.3 * z, 0.8 * z, 1.1 * z, 0, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - 0.6 * z, ey - 0.9 * z, 0.75 * z, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x + 0.5 * z, ey + 1 * z, 0.35 * z, 0, 7); ctx.fill();
    }
    const mo = L.mouth || 'smile', mx = hx + fc * 1.8 * z, my = hy + 5.6 * z;
    ctx.strokeStyle = shade(L.hairCol, -0.2); ctx.lineWidth = ink * 0.8; ctx.beginPath();
    for (const x of ex) { const ang = mo === 'angry' ? (x === ex[0] ? 0.5 : -0.5) * fc : 0; ctx.moveTo(x - 2.2 * z, ey - 3.9 * z + (mo === 'angry' ? -ang * 2 * z : 0)); ctx.lineTo(x + 2.2 * z, ey - 4.1 * z + (mo === 'angry' ? ang * 2 * z : 0)); }
    ctx.stroke();
    ctx.strokeStyle = C.ink; ctx.fillStyle = C.ink; ctx.lineWidth = ink * 0.75; ctx.beginPath();
    if (mo === 'grin') { ctx.arc(mx, my - 0.8 * z, 2.3 * z, 0.05 * Math.PI, 0.95 * Math.PI); ctx.closePath(); ctx.fillStyle = '#7a1f2a'; ctx.fill(); ctx.stroke(); }
    else if (mo === 'angry') { ctx.arc(mx, my + 2 * z, 2 * z, 1.1 * Math.PI, 1.9 * Math.PI); ctx.stroke(); }
    else if (mo === 'sleepy') { ctx.moveTo(mx - 1.4 * z, my); ctx.lineTo(mx + 1.4 * z, my); ctx.stroke(); }
    else if (mo === 'neutral') { ctx.moveTo(mx - 1.3 * z, my); ctx.lineTo(mx + 1.3 * z, my + 0.2 * z); ctx.stroke(); }
    else { ctx.arc(mx, my - 1 * z, 2.1 * z, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
    ctx.fillStyle = shade(skin, -0.18); ctx.beginPath(); ctx.arc(hx + fc * 2.4 * z, hy + 3.4 * z, 0.7 * z, 0, 7); ctx.fill();   // nose
    if (L.beard) {
      ctx.fillStyle = L.beardCol || L.hairCol; ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.8; ctx.beginPath();
      if (L.beard === 'stache') ctx.ellipse(hx + fc * 1.8 * z, hy + 4.2 * z, 3.8 * z, 1.2 * z, 0, 0, 7);
      else { ctx.moveTo(hx - 8 * z, hy + 1.5 * z); ctx.quadraticCurveTo(hx - 8.6 * z, hy + 11 * z, hx, hy + 11.4 * z); ctx.quadraticCurveTo(hx + 8.6 * z, hy + 11 * z, hx + 8 * z, hy + 1.5 * z); ctx.quadraticCurveTo(hx, hy + 5.4 * z, hx - 8 * z, hy + 1.5 * z); }
      ctx.fill(); ctx.stroke();
    }
    if (n.glasses || (n.id % 5 === 0 && n.glasses !== false)) { ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.8; ctx.beginPath(); ctx.arc(ex[0], ey, 3.2 * z, 0, 7); ctx.moveTo(ex[1] + 3.2 * z, ey); ctx.arc(ex[1], ey, 3.2 * z, 0, 7); ctx.moveTo(ex[1] + 3.2 * z, ey); ctx.lineTo(ex[0] - 3.2 * z, ey); ctx.stroke(); }
  }
  // highlight stripe on the hair, for shape
  if (L.hair !== 'bald' && L.hair !== 'curls') { ctx.strokeStyle = shade(L.hairCol, 0.35); ctx.lineWidth = ink * 0.9; ctx.beginPath(); ctx.arc(hx, hy - 1.4 * z, R - 1.6 * z, Math.PI * 1.12, Math.PI * 1.38); ctx.stroke(); }
  return [sx, y - 46 * z];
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
