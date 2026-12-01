import { C, mix, shade } from './theme.js';
import { rr } from './iso.js';

// Pets in the same chibi ink style as people: one outline around the union of the parts, flat colour, big eyes. Facing is +-1; `back` shows the rump.
export function drawPet(ctx, view, pet, sx, sy, o = {}) {
  const L = pet.look, z = view.zoom * (L.size || 1) * 1.15, ink = view.ink, t = o.t || 0, fc = pet.fc || 1, back = !!pet.back, moving = !!o.moving;
  const ph = t * 0.02 + pet.id * 1.3, step = moving ? Math.sin(ph) : 0, bob = moving ? Math.abs(Math.cos(ph)) * 1.2 * z : 0, y = sy - bob, K = pet.kind;
  const parts = [], add = (fn, fill) => parts.push([fn, fill]), coat = L.coat, coat2 = L.coat2;
  const ell = (cx, cy, rx, ry, rot = 0) => () => { ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, rot, 0, 7); };
  ctx.fillStyle = 'rgba(40,30,50,0.2)'; ctx.beginPath(); ctx.ellipse(sx + 1 * z, sy + 0.5 * z, 8 * z, 2.6 * z, 0, 0, 7); ctx.fill();
  if (K === 'dog' || K === 'cat' || K === 'rabbit') {
    const long = K === 'dog' ? 9 : K === 'cat' ? 7.5 : 6, bx = sx - fc * 1 * z, by = y - 8 * z, hx = sx + fc * (long - 1) * z * 0.9, hy = y - 13 * z;
    // tail
    const tw = Math.sin(t * 0.012 + pet.id) * 2.4 * z;
    if (K === 'dog') add(() => { ctx.beginPath(); ctx.moveTo(bx - fc * (long - 1) * z, by - 1 * z); ctx.quadraticCurveTo(bx - fc * (long + 4) * z, by - 7 * z + tw, bx - fc * (long + (L.tail === 'long' ? 6 : 2)) * z, by - (L.tail === 'curl' ? 12 : 5) * z + tw); ctx.lineTo(bx - fc * (long + 0.5) * z, by - 1 * z); ctx.closePath(); }, coat);
    if (K === 'cat') add(() => { ctx.beginPath(); ctx.moveTo(bx - fc * 5 * z, by); ctx.quadraticCurveTo(bx - fc * 11 * z, by - 3 * z, bx - fc * 9 * z, by - 12 * z + tw); ctx.lineTo(bx - fc * 7.6 * z, by - 11 * z + tw); ctx.quadraticCurveTo(bx - fc * 8 * z, by - 3 * z, bx - fc * 4 * z, by + 1 * z); ctx.closePath(); }, coat);
    if (K === 'rabbit') add(ell(bx - fc * 5.5 * z, by + 0.5 * z, 2.2 * z, 2.2 * z), '#fcf3df');
    // legs (two visible), swinging
    for (const s of [-1, 1]) { const lx = bx + s * 3.6 * z + s * step * 2 * z; add(() => rr(ctx, lx - 1.5 * z, y - 5 * z, 3 * z, 5.4 * z, 1.4 * z), s < 0 ? shade(coat, -0.12) : coat); }
    // body
    add(ell(bx, by, long * z, (K === 'rabbit' ? 5.4 : 4.6) * z), coat);
    if (L.pattern === 'patch' && K !== 'rabbit') add(ell(bx + fc * 1.5 * z, by - 0.5 * z, 3 * z, 2.4 * z), coat2);
    // head, ears, snout
    if (K === 'dog') { for (const s of [-1, 1]) add(L.ears === 'floppy' ? ell(hx + s * 3.6 * z - fc * 0.6 * z, hy + 1 * z, 2.2 * z, 4.2 * z, s * 0.2) : () => { ctx.beginPath(); ctx.moveTo(hx + s * 2 * z, hy - 3 * z); ctx.lineTo(hx + s * 4.4 * z, hy - 9 * z); ctx.lineTo(hx + s * 5.6 * z, hy - 2 * z); ctx.closePath(); }, shade(coat, -0.18)); }
    if (K === 'cat') { for (const s of [-1, 1]) add(() => { ctx.beginPath(); ctx.moveTo(hx + s * 1.4 * z, hy - 3 * z); ctx.lineTo(hx + s * 4 * z, hy - 9 * z); ctx.lineTo(hx + s * 5.2 * z, hy - 2 * z); ctx.closePath(); }, coat); }
    if (K === 'rabbit') { for (const s of [-1, 1]) add(ell(hx + s * 1.6 * z - fc * 0.4 * z, hy - 8 * z, 1.7 * z, 5.6 * z, s * 0.14), coat); }
    add(ell(hx, hy, (K === 'dog' ? 5.4 : 4.8) * z, (K === 'dog' ? 4.8 : 4.6) * z), coat);
    if (K === 'dog') add(ell(hx + fc * 4.2 * z, hy + 1.6 * z, 3 * z, 2.2 * z), coat2 === coat ? '#fcf3df' : coat2);
    if (L.pattern === 'tabby' && K === 'cat') { /* stripes drawn below */ }
    if (O_collar(K)) add(() => rr(ctx, hx - 3.4 * z - fc * 1.8 * z, hy + 3.6 * z, 6.8 * z, 1.8 * z, 0.8 * z), L.collar);
    paint(ctx, parts, ink, o);
    if (!back) {
      ctx.fillStyle = C.ink; for (const dx of [1.2, 3.6]) { ctx.beginPath(); ctx.arc(hx + fc * dx * z, hy - 0.8 * z, 0.85 * z, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#fff'; for (const dx of [1.2, 3.6]) { ctx.beginPath(); ctx.arc(hx + fc * dx * z - 0.3 * z, hy - 1.2 * z, 0.3 * z, 0, 7); ctx.fill(); }
      ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(hx + fc * (K === 'dog' ? 6.6 : 5.2) * z, hy + (K === 'dog' ? 0.6 : 1.4) * z, 0.9 * z, 0, 7); ctx.fill();
      if (K === 'cat') { ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.5; ctx.beginPath(); for (const s of [-1, 1]) { ctx.moveTo(hx + fc * 5 * z, hy + 1.6 * z + s * 0.6 * z); ctx.lineTo(hx + fc * 8.6 * z, hy + 1 * z + s * 1.4 * z); } ctx.stroke(); }
      ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.6; ctx.beginPath(); ctx.arc(hx + fc * 5.2 * z, hy + 2.2 * z, 1.1 * z, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    }
    if (L.pattern === 'tabby' && K === 'cat') { ctx.strokeStyle = shade(coat, -0.4); ctx.lineWidth = ink * 0.9; ctx.beginPath(); for (let k = -2; k <= 2; k++) { ctx.moveTo(bx + k * 2.6 * z, by - 4.4 * z); ctx.lineTo(bx + k * 2.6 * z - 0.4 * z, by - 1.4 * z); } ctx.stroke(); }
    return [sx, y - (K === 'rabbit' ? 24 : 20) * z];
  }
  if (K === 'bird') {
    add(ell(sx, y - 5 * z, 3.6 * z, 4 * z), coat); add(ell(sx - fc * 1.2 * z, y - 5 * z, 2 * z, 2.8 * z, 0.3 * fc), coat2); add(() => { ctx.beginPath(); ctx.moveTo(sx + fc * 3.4 * z, y - 6.4 * z); ctx.lineTo(sx + fc * 6 * z, y - 5.6 * z); ctx.lineTo(sx + fc * 3.4 * z, y - 4.8 * z); ctx.closePath(); }, '#f6a02c');
    paint(ctx, parts, ink, o); ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(sx + fc * 1.6 * z, y - 6.4 * z, 0.7 * z, 0, 7); ctx.fill(); return [sx, y - 12 * z];
  }
  // fish: a bowl
  ctx.fillStyle = 'rgba(160,220,240,0.7)'; ctx.strokeStyle = C.ink; ctx.lineWidth = ink; ctx.beginPath(); ctx.arc(sx, y - 6 * z, 5.4 * z, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = coat; ctx.beginPath(); ctx.ellipse(sx + Math.sin(t * 0.004) * 1.6 * z, y - 6 * z, 2 * z, 1.2 * z, 0, 0, 7); ctx.fill(); ctx.stroke(); return [sx, y - 13 * z];
}
const O_collar = K => K === 'dog' || K === 'cat';
function paint(ctx, parts, ink, o) {
  ctx.lineJoin = 'round';
  if (o.selected || o.hover) { ctx.strokeStyle = '#fff'; ctx.lineWidth = ink * 2.1 + 5; for (const [fn] of parts) { fn(); ctx.stroke(); } }
  ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 2; for (const [fn] of parts) { fn(); ctx.stroke(); }
  for (const [fn, fill] of parts) { fn(); ctx.fillStyle = fill; ctx.fill(); }
}

// cached like people
const PET_SPR = new Map();
export function drawPetCached(ctx, view, pet, sx, sy, o = {}) {
  if (o.selected || o.hover || pet.kind === 'fish' || typeof document === 'undefined') return drawPet(ctx, view, pet, sx, sy, o);
  const z = view.zoom * (pet.look.size || 1) * 1.15, zk = Math.round(z * 6) / 6, moving = !!o.moving, FR = 8;
  const frame = moving ? Math.floor((((o.t || 0) * 0.02 + pet.id * 1.3) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) / (2 * Math.PI / FR)) : Math.floor(((o.t || 0) * 0.004) % 4) * -1 - 1;
  const key = pet.id + '|' + pet.look.coat + pet.look.coat2 + '|' + (pet.fc || 1) + '|' + (pet.back ? 1 : 0) + '|' + frame + '|' + zk + '|' + view.dpr;
  let e = PET_SPR.get(key);
  if (!e) {
    const w = Math.ceil(70 * zk), h = Math.ceil(52 * zk), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    const t2 = moving ? ((frame + 0.5) * 2 * Math.PI / FR - pet.id * 1.3) / 0.02 : 400 * (-frame - 1); const top = drawPet(g, { zoom: zk / ((pet.look.size || 1) * 1.15), dpr: view.dpr, ink: view.ink }, pet, w / 2, h - 4 * zk, { t: t2, moving });
    e = { c, w, h, off: 4 * zk, top: h - 4 * zk - top[1] }; PET_SPR.set(key, e); if (PET_SPR.size > 1500) { let k = 0; for (const kk of PET_SPR.keys()) { PET_SPR.delete(kk); if (++k > 300) break; } }
  }
  ctx.drawImage(e.c, sx - e.w / 2, sy - e.h + e.off); return [sx, sy - e.top];
}
