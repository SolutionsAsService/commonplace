import { C, mix, shade } from './theme.js';
import { rr, spriteZoomStep } from './iso.js';
import { defaultLook } from './looks.js';

// Outfit presets: flags the renderer understands (colours come from the look itself).
export const OUTFITS = {
  casual: { open: true }, hoodie: { closed: true, hood: true }, dress: { dress: true }, suit: { open: true, tie: true, formal: true }, uniform: { closed: true, badge: true, cap: true }, fire: { closed: true, helmet: true, reflect: true },
  coat: { coat: true }, scrubs: { closed: true, vneck: true }, apron: { apron: true }, overall: { vest: true }, student: { open: true, pack: true },
  senior: { cardigan: true, open: true }, kid: { closed: true, shorts: true },
};
// Hair = a top shape + an optional back mass + an optional extra (tails, buns, dreads...).
const HAIR_DEF = {
  short: { top: 'bangs' }, crop: { top: 'side' }, buzz: { top: 'buzz' }, spiky: { top: 'spiky' }, flattop: { top: 'flat' }, slick: { top: 'slick' }, curtains: { top: 'curtains' }, messy: { top: 'messy' },
  undercut: { top: 'under' }, mullet: { top: 'bangs', back: 'short' }, pixie: { top: 'pixie' }, bob: { top: 'bangs', back: 'bob' }, long: { top: 'bangs', back: 'long' }, xlong: { top: 'bangs', back: 'xlong' },
  wavy: { top: 'bangs', back: 'long', wavy: 1 }, pony: { top: 'bangs', extra: 'pony' }, hpony: { top: 'bangs', extra: 'hpony' }, twin: { top: 'bangs', extra: 'twin' }, pigtail: { top: 'bangs', extra: 'braids' },
  bun: { top: 'bangs', extra: 'bun' }, topknot: { top: 'slick', extra: 'bun' }, dbuns: { top: 'bangs', extra: 'dbuns' }, afro: { top: 'afro' }, curls: { top: 'curls' }, dreads: { top: 'bangs', extra: 'dreads' },
  mohawk: { top: 'mohawk' }, headband: { top: 'bangs', back: 'bob', extra: 'headband' }, bald: { top: 'none' }, crest: { top: 'mohawk' }, cap: { top: 'bangs' },
};

// Sprite cache: a person is ~100 path operations, so each (look, facing, walk frame, zoom) is drawn once to a small canvas and blitted afterwards.
// Selected and hovered people are drawn directly (they carry a highlight outline).
const SPR = new Map(), LOOK_ID = new WeakMap(); let LOOK_N = 0;
export const spriteCacheSize = () => SPR.size;
export function drawPersonCached(ctx, view, n, sx, sy, o = {}) {
  if (o.selected || o.hover || o.flat || typeof document === 'undefined') return drawPerson(ctx, view, n, sx, sy, o);
  const z = view.zoom * n.look.h * 1.2, zk = spriteZoomStep(z), moving = !!o.moving, FR = 8;
  let lid = LOOK_ID.get(n.look); if (lid === undefined) { lid = ++LOOK_N; LOOK_ID.set(n.look, lid); }
  const frame = moving ? Math.floor((((o.t || 0) * 0.016 + n.id * 1.7) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) / (2 * Math.PI / FR)) : -1;
  const key = lid + '|' + (n.face || 1) + '|' + (n.back ? 1 : 0) + '|' + frame + '|' + zk + '|' + view.dpr;
  let e = SPR.get(key);
  if (!e) {
    const w = Math.ceil(64 * zk), h = Math.ceil(74 * zk), c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), v2 = { zoom: zk / (n.look.h * 1.2), dpr: view.dpr, ink: view.ink };
    const t2 = moving ? ((frame + 0.5) * 2 * Math.PI / FR - n.id * 1.7) / 0.016 : 0;
    drawPerson(g, v2, n, w / 2, h - 5 * zk, { t: t2, moving });
    e = { c, w, h, off: 5 * zk, top: 46 * zk }; SPR.set(key, e);
    if (SPR.size > 3000) { let k = 0; for (const kk of SPR.keys()) { SPR.delete(kk); if (++k > 600) break; } }
  }
  ctx.drawImage(e.c, sx - e.w / 2, sy - e.h + e.off);
  return [sx, sy - e.top];
}

// Chibi figure after the Style Guide sheet. Feet at (sx, sy). o: { t, moving, selected, hover, flat }. n.face = +-1 (screen side), n.back = facing away from the camera.
export function drawPerson(ctx, view, n, sx, sy, o = {}) {
  const L = n.look, d = defaultLook(), g = (k) => (L[k] === undefined || L[k] === null ? d[k] : L[k]);
  const z = view.zoom * L.h * 1.2, ink = view.ink, t = o.t || 0, flat = !!o.flat;
  const moving = !!o.moving, ph = t * 0.016 + n.id * 1.7, step = moving ? Math.sin(ph) : 0;
  const bob = moving ? Math.abs(Math.cos(ph)) * 1.5 * z : Math.sin(t * 0.003 + n.id) * 0.4 * z;
  const fc = n.face || 1, back = !!n.back || (moving && (n.facey || 0) < -0.3 && n.back !== false), wd = L.wide || 1, y = sy - bob;
  const OF = OUTFITS[g('outfit')] || OUTFITS.casual, jacket = g('jacket'), pants = g('pants'), skin = g('skin'), hairCol = g('hairCol');
  const shirt = g('shirt'), HS = HAIR_DEF[g('hair')] || HAIR_DEF.short, bottom = OF.shorts ? 'shorts' : g('bottom'), sleeve = OF.coat || OF.vest || OF.apron ? 'long' : g('sleeve');
  const hipY = y - 12 * z, shY = y - 24 * z, hx = sx, hy = y - 33.5 * z, R = 9 * z;
  const parts = [], add = (fn, fill) => parts.push([fn, fill]);
  const mus = L.muscle || 0, hatId = OF.cap ? 'police' : OF.helmet ? 'fire' : g('hat'), hatCol = g('hatCol');
  // ---- behind the body ----
  const hasPack = g('bag') === 'backpack' || OF.pack, packFn = () => (back ? rr(ctx, sx - 6.6 * z * wd, shY + 1.5 * z, 13.2 * z * wd, 11 * z, 3 * z) : rr(ctx, sx - 7.4 * z * wd - fc * 1.2 * z, shY + 1 * z, 13 * z * wd, 12 * z, 3 * z));
  if (hasPack && !back) add(packFn, L.bagCol || '#e0525a');
  if (OF.hood) add(() => { ctx.beginPath(); ctx.ellipse(hx, shY - 0.5 * z, 8 * z, 3.6 * z, 0, 0, 7); }, shade(jacket, -0.1));
  if (HS.top === 'afro') add(() => { ctx.beginPath(); ctx.arc(hx, hy - 2.4 * z, R * 1.5, 0, 7); }, hairCol);
  if (HS.back === 'short') add(() => rr(ctx, hx - R * 0.9, hy + 1 * z, R * 1.8, 8 * z, 3 * z), hairCol);
  if (HS.back === 'bob') add(() => rr(ctx, hx - R - 1.2 * z, hy - 2 * z, 2 * R + 2.4 * z, 10.5 * z, 4.5 * z), hairCol);
  if (HS.back === 'long') add(() => rr(ctx, hx - R - 1.2 * z, hy - 2 * z, 2 * R + 2.4 * z, 17 * z, 5 * z), hairCol);
  if (HS.back === 'xlong') add(() => rr(ctx, hx - R - 1.6 * z, hy - 2 * z, 2 * R + 3.2 * z, 26 * z, 6 * z), hairCol);
  if (HS.extra === 'pony') add(() => { ctx.beginPath(); ctx.ellipse(hx - fc * (R + 3 * z), hy + 3 * z, 3.8 * z, 8 * z, 0.5 * fc, 0, 7); }, hairCol);
  if (HS.extra === 'hpony') add(() => { ctx.beginPath(); ctx.ellipse(hx - fc * (R * 0.6), hy - R - 3 * z, 3.6 * z, 9 * z, -0.9 * fc, 0, 7); }, hairCol);
  if (HS.extra === 'twin') for (const s of [-1, 1]) add(() => { ctx.beginPath(); ctx.ellipse(hx + s * (R + 3.2 * z), hy + 5 * z, 3.6 * z, 9 * z, -0.12 * s, 0, 7); }, hairCol);
  if (HS.extra === 'braids') for (const s of [-1, 1]) for (let k = 0; k < 4; k++) add(() => { ctx.beginPath(); ctx.ellipse(hx + s * (R + 2.2 * z + k * 0.4 * z), hy + (3 + k * 4) * z, 2.6 * z, 2.6 * z, 0, 0, 7); }, k % 2 ? shade(hairCol, -0.15) : hairCol);
  if (HS.extra === 'dreads') for (let k = -3; k <= 3; k++) add(() => rr(ctx, hx + k * 2.7 * z - 1.2 * z, hy + 1 * z, 2.6 * z, (10 + Math.abs(k) * 1.5) * z, 1.3 * z), k % 2 ? shade(hairCol, -0.12) : hairCol);
  // ---- legs and shoes ----
  const shoeCol = OF.formal ? '#3a2a2a' : OF.uniform ? '#1f2230' : g('shoeCol'), sh = g('shoeStyle'), shHt = sh === 'boots' ? 6 * z : sh === 'heels' ? 3.2 * z : 3.8 * z;
  for (const s of [-1, 1]) {
    const lx = sx + s * 3.1 * z * wd + s * step * 2.4 * z, lift = Math.max(0, -step * s) * 2.2 * z;
    if (OF.dress || bottom === 'skirt') add(() => rr(ctx, lx - 2 * z, y - 11 * z - lift * 0.3, 4 * z, 8.4 * z, 1.6 * z), skin);
    else if (bottom === 'shorts') { add(() => rr(ctx, lx - 2 * z, y - 7.5 * z - lift * 0.3, 4 * z, 5.4 * z, 1.4 * z), skin); add(() => rr(ctx, lx - 2.8 * z, hipY - 1 * z, 5.6 * z, 4.5 * z, 1.8 * z), pants); }
    else add(() => rr(ctx, lx - (bottom === 'joggers' ? 2.9 : 2.6) * z, hipY - 1 * z - lift * 0.2, (bottom === 'joggers' ? 5.8 : 5.2) * z, 10.2 * z, 2 * z), s < 0 ? shade(pants, -0.1) : pants);
    add(() => rr(ctx, lx - 3.2 * z + fc * 0.7 * z, y - shHt - lift, 6.6 * z, shHt + 0.2 * z, 1.8 * z), shoeCol);
  }
  // ---- torso ----
  const tw = 6.3 * z * wd * (1 + 0.1 * mus), bodyFill = OF.dress ? jacket : (OF.vest || OF.apron) ? shirt : (OF.closed || OF.coat) ? jacket : shirt;
  if (OF.dress) add(() => { ctx.beginPath(); ctx.moveTo(sx - tw, shY + 4 * z); ctx.lineTo(sx + tw, shY + 4 * z); ctx.lineTo(sx + tw * 1.28, y - 7 * z); ctx.lineTo(sx - tw * 1.28, y - 7 * z); ctx.closePath(); }, jacket);
  else if (bottom === 'skirt') add(() => { ctx.beginPath(); ctx.moveTo(sx - tw, hipY - 3 * z); ctx.lineTo(sx + tw, hipY - 3 * z); ctx.lineTo(sx + tw * 1.3, hipY + 5 * z); ctx.lineTo(sx - tw * 1.3, hipY + 5 * z); ctx.closePath(); }, pants);
  add(() => rr(ctx, sx - tw, shY, tw * 2, 12.8 * z, 3.2 * z), bodyFill);
  if (!OF.closed && !OF.dress && !OF.vest && !OF.apron) {
    const ph2 = OF.coat ? 17 * z : 12.4 * z;
    add(() => rr(ctx, sx - tw - 0.4 * z, shY, tw * 0.95, ph2, 2.6 * z), jacket); add(() => rr(ctx, sx + tw * 0.05 + 0.4 * z, shY, tw * 0.95, ph2, 2.6 * z), shade(jacket, -0.08));
  }
  if (OF.vest) { add(() => rr(ctx, sx - tw - 0.4 * z, shY, tw * 0.8, 12.6 * z, 2 * z), jacket); add(() => rr(ctx, sx + tw * 0.2 + 0.4 * z, shY, tw * 0.8, 12.6 * z, 2 * z), jacket); }
  if (OF.apron) add(() => { ctx.beginPath(); ctx.moveTo(sx - tw * 0.6, shY + 1 * z); ctx.lineTo(sx + tw * 0.6, shY + 1 * z); ctx.lineTo(sx + tw * 0.95, y - 8 * z); ctx.lineTo(sx - tw * 0.95, y - 8 * z); ctx.closePath(); }, jacket);
  // ---- arms and hands ----
  for (const s of [-1, 1]) {
    const swing = -s * step * 2.6 * z, ax = sx + s * (tw + 1.6 * z), top = shY + 1.2 * z + Math.max(0, swing) * 0.2, sl = OF.apron || OF.vest ? shirt : OF.dress ? skin : jacket;
    const aw = 1 + 0.55 * mus;
    if (sleeve === 'long') add(() => rr(ctx, ax - 2.2 * z * aw, top, 4.4 * z * aw, 8.4 * z + swing * 0.3, 2.2 * z), s < 0 ? shade(sl, -0.1) : sl);
    else { add(() => rr(ctx, ax - 2 * z * aw, top + 3 * z, 4 * z * aw, 5.6 * z + swing * 0.3, 2 * z), skin); if (sleeve === 'short') add(() => rr(ctx, ax - 2.4 * z * aw, top, 4.8 * z * aw, 3.8 * z, 1.8 * z), s < 0 ? shade(sl, -0.1) : sl); }
    if (mus > 0.35) add(() => { ctx.beginPath(); ctx.arc(ax, top + 1.6 * z, (2.4 + 1.6 * mus) * z, 0, 7); }, sleeve === 'none' || sleeve === 'short' && !OF.closed ? sl : sl);
    add(() => { ctx.beginPath(); ctx.arc(ax + swing * 0.1, top + 9.4 * z + swing * 0.35, (2.3 + 0.6 * mus) * z, 0, 7); }, skin);
  }
  if (hasPack && back) add(packFn, L.bagCol || '#e0525a');
  if (g('bag') === 'shoulder') add(() => rr(ctx, sx + tw * 0.5, hipY - 1 * z, 6 * z, 6 * z, 1.6 * z), L.bagCol || '#8a5a2a');
  // ---- neck, ears, head ----
  add(() => rr(ctx, hx - 2.4 * z, shY - 3 * z, 4.8 * z, 5 * z, 1.5 * z), shade(skin, -0.1));
  for (const s of [-1, 1]) add(() => { ctx.beginPath(); ctx.arc(hx + s * (R - 0.2 * z), hy + 1.4 * z, 2.3 * z, 0, 7); }, skin);
  const fs = g('faceShape');
  add(() => {
    ctx.beginPath();
    if (fs === 'oval') ctx.ellipse(hx, hy, R * 0.93, R * 1.08, 0, 0, 7);
    else if (fs === 'square') { rr(ctx, hx - R * 0.96, hy - R * 0.97, R * 1.92, R * 1.94, R * 0.5); }
    else if (fs === 'heart') { ctx.moveTo(hx - R, hy - 0.5 * z); ctx.arc(hx, hy - 0.5 * z, R, Math.PI, 0); ctx.quadraticCurveTo(hx + R * 0.9, hy + R * 0.9, hx, hy + R * 1.1); ctx.quadraticCurveTo(hx - R * 0.9, hy + R * 0.9, hx - R, hy - 0.5 * z); ctx.closePath(); }
    else ctx.arc(hx, hy, R, 0, 7);
  }, skin);
  // ---- hair (front) ----
  const arcTop = (r, up = 1.3) => { ctx.beginPath(); ctx.arc(hx, hy - up * z, r, Math.PI, 2 * Math.PI); };
  const zig = (pts) => { for (const [a, b] of pts) ctx.lineTo(hx + a * R, hy + b * z); ctx.closePath(); };
  const top = HS.top;
  if (top === 'bangs') add(() => { arcTop(R + 1.1 * z, 1.2); zig([[0.95, -0.3], [0.5, -3.8], [0.02, -0.8], [-0.5, -3.9], [-0.95, -0.3]]); }, hairCol);
  else if (top === 'side') add(() => { arcTop(R + 1.1 * z, 1.2); ctx.lineTo(hx + R * 0.95, hy - 0.5 * z); ctx.quadraticCurveTo(hx + R * 0.2, hy - 6.5 * z, hx - R * 0.9, hy - 0.8 * z); ctx.closePath(); }, hairCol);
  else if (top === 'buzz') add(() => { ctx.beginPath(); ctx.arc(hx, hy - 0.4 * z, R + 0.5 * z, Math.PI * 1.06, Math.PI * 1.94); ctx.closePath(); }, shade(hairCol, 0.05));
  else if (top === 'spiky') add(() => { arcTop(R + 1 * z, 1.2); ctx.closePath(); for (let k = -2; k <= 2; k++) { ctx.moveTo(hx + k * 3.5 * z - 2.2 * z, hy - 8 * z); ctx.lineTo(hx + k * 3.7 * z, hy - 14.5 * z + Math.abs(k) * 1.6 * z); ctx.lineTo(hx + k * 3.5 * z + 2.2 * z, hy - 8 * z); } }, hairCol);
  else if (top === 'flat') add(() => rr(ctx, hx - R - 0.8 * z, hy - R - 4.5 * z, 2 * R + 1.6 * z, 10 * z, 3 * z), hairCol);
  else if (top === 'slick') add(() => { arcTop(R + 1 * z, 1.1); ctx.closePath(); }, hairCol);
  else if (top === 'curtains') add(() => { arcTop(R + 1.1 * z, 1.2); zig([[0.95, 0.6], [0.2, -4.6], [0, -7], [-0.2, -4.6], [-0.95, 0.6]]); }, hairCol);
  else if (top === 'messy') add(() => { arcTop(R + 1.1 * z, 1.2); ctx.closePath(); for (const [a, b, r] of [[-7, -7, 3], [-2, -11, 3.2], [3.5, -10, 3.4], [7.5, -6, 3]]) { ctx.moveTo(hx + a * z + r * z, hy + b * z); ctx.arc(hx + a * z, hy + b * z, r * z, 0, 7); } }, hairCol);
  else if (top === 'under') add(() => { ctx.beginPath(); ctx.arc(hx, hy - 3.5 * z, R * 0.82, Math.PI, 2 * Math.PI); ctx.closePath(); }, hairCol);
  else if (top === 'pixie') add(() => { arcTop(R + 1.1 * z, 1.2); ctx.lineTo(hx + R * 0.95, hy - 0.8 * z); ctx.lineTo(hx + R * 0.3, hy - 4.2 * z); ctx.lineTo(hx - R * 0.95, hy + 2.4 * z); ctx.closePath(); }, hairCol);
  else if (top === 'afro') add(() => { arcTop(R + 0.6 * z, 1.4); ctx.closePath(); }, shade(hairCol, 0.08));
  else if (top === 'curls') for (const [a, b, r] of [[-7.5, -3.5, 4.6], [-3.6, -8.6, 4.8], [3.6, -8.6, 4.8], [7.5, -3.5, 4.6], [0, -10.8, 4.4], [-8.6, 2, 3.4], [8.6, 2, 3.4]]) add(() => { ctx.beginPath(); ctx.arc(hx + a * z, hy + b * z, r * z, 0, 7); }, hairCol);
  else if (top === 'mohawk') { add(() => { ctx.beginPath(); ctx.arc(hx, hy - 0.6 * z, R + 0.6 * z, Math.PI * 1.2, Math.PI * 1.8); ctx.closePath(); }, shade(hairCol, 0.05)); add(() => { ctx.beginPath(); ctx.moveTo(hx - 6 * z, hy - 6 * z); ctx.lineTo(hx - 2.5 * z, hy - 15 * z); ctx.lineTo(hx + 2.5 * z, hy - 15 * z); ctx.lineTo(hx + 6 * z, hy - 6 * z); ctx.closePath(); }, hairCol); }
  if (back && (HS.back === 'long' || HS.back === 'xlong' || HS.back === 'bob')) add(() => rr(ctx, hx - R, hy - 1 * z, 2 * R, HS.back === 'bob' ? 8 * z : 14 * z, 4 * z), hairCol);
  if (HS.extra === 'bun') add(() => { ctx.beginPath(); ctx.arc(hx - fc * 1.2 * z, hy - R - 2.6 * z, 4.6 * z, 0, 7); }, hairCol);
  if (HS.extra === 'dbuns') for (const s of [-1, 1]) add(() => { ctx.beginPath(); ctx.arc(hx + s * R * 0.72, hy - R - 1.6 * z, 3.8 * z, 0, 7); }, hairCol);
  if (HS.extra === 'headband') add(() => rr(ctx, hx - R - 0.6 * z, hy - 4.6 * z, 2 * R + 1.2 * z, 3 * z, 1.4 * z), L.hatCol || '#e0525a');
  // ---- hats ----
  const hatPath = { beanie: [() => { ctx.beginPath(); ctx.arc(hx, hy - 1.6 * z, R + 1.5 * z, Math.PI * 1.02, -0.02 * Math.PI); ctx.closePath(); }, () => rr(ctx, hx - R - 1.6 * z, hy - 3.6 * z, 2 * R + 3.2 * z, 3.6 * z, 1.6 * z)],
    cap: [() => { ctx.beginPath(); ctx.arc(hx, hy - 1 * z, R + 1.2 * z, Math.PI * 1.04, -0.04 * Math.PI); ctx.closePath(); }, () => rr(ctx, hx - 1 * z + (fc > 0 ? 3.5 * z : -13.5 * z), hy - 3.2 * z, 10 * z, 3.2 * z, 1.6 * z)],
    police: [() => { ctx.beginPath(); ctx.arc(hx, hy - 1 * z, R + 1.3 * z, Math.PI * 1.04, -0.04 * Math.PI); ctx.closePath(); }, () => rr(ctx, hx - 1 * z + (fc > 0 ? 3.5 * z : -13.5 * z), hy - 3.2 * z, 10 * z, 3.2 * z, 1.6 * z)],
    fire: [() => { ctx.beginPath(); ctx.arc(hx, hy - 1 * z, R + 1.5 * z, Math.PI * 1.02, -0.02 * Math.PI); ctx.closePath(); }, () => rr(ctx, hx - R - 3 * z, hy - 3.4 * z, 2 * R + 6 * z, 3 * z, 1.4 * z)],
    beret: [() => { ctx.beginPath(); ctx.ellipse(hx + fc * 1.6 * z, hy - R + 0.4 * z, R + 2 * z, 4.2 * z, -0.12 * fc, 0, 7); }, () => { ctx.beginPath(); ctx.arc(hx + fc * 2 * z, hy - R - 3 * z, 1.1 * z, 0, 7); }],
    cowboy: [() => { ctx.beginPath(); ctx.ellipse(hx, hy - 3 * z, R + 7 * z, 3 * z, 0, 0, 7); }, () => rr(ctx, hx - R * 0.75, hy - R - 5.5 * z, R * 1.5, 8 * z, 3 * z)],
    bandana: [() => rr(ctx, hx - R - 0.4 * z, hy - 5.6 * z, 2 * R + 0.8 * z, 4 * z, 1.6 * z), () => { ctx.beginPath(); ctx.moveTo(hx - fc * (R + 0.4 * z), hy - 4 * z); ctx.lineTo(hx - fc * (R + 5 * z), hy - 6.5 * z); ctx.lineTo(hx - fc * (R + 4.5 * z), hy - 1.5 * z); ctx.closePath(); }],
    party: [() => { ctx.beginPath(); ctx.moveTo(hx - 6 * z, hy - R + 1.5 * z); ctx.lineTo(hx, hy - R - 13 * z); ctx.lineTo(hx + 6 * z, hy - R + 1.5 * z); ctx.closePath(); }, () => { ctx.beginPath(); ctx.arc(hx, hy - R - 13 * z, 1.7 * z, 0, 7); }] };
  const HP = hatPath[hatId];
  if (HP && hatId !== 'headphones') { add(HP[0], hatId === 'police' ? '#2f4a7a' : hatId === 'fire' ? '#d9402a' : hatCol); add(HP[1], hatId === 'police' ? '#1f2230' : hatId === 'fire' ? '#f6c91c' : shade(hatCol, -0.2)); }
  if (hatId === 'headphones') { add(() => { ctx.beginPath(); ctx.arc(hx, hy, R + 1.6 * z, Math.PI * 1.08, Math.PI * 1.92); ctx.arc(hx, hy, R - 0.4 * z, Math.PI * 1.92, Math.PI * 1.08, true); ctx.closePath(); }, shade(hatCol, -0.1)); for (const s of [-1, 1]) add(() => rr(ctx, hx + s * (R + 0.4 * z) - 2.4 * z, hy - 1 * z, 4.8 * z, 7 * z, 2 * z), hatCol); }
  // ---- paint ----
  if (flat) { ctx.fillStyle = '#000'; ctx.strokeStyle = '#000'; ctx.lineWidth = ink * 2.1; ctx.lineJoin = 'round'; for (const [fn] of parts) { fn(); ctx.stroke(); fn(); ctx.fill(); } return [sx, y - 46 * z]; }
  ctx.fillStyle = 'rgba(40,30,50,0.2)'; ctx.beginPath(); ctx.ellipse(sx + 2 * z, sy + 0.5 * z, 9 * z, 3.4 * z, 0, 0, 7); ctx.fill();
  if (o.selected || o.hover) { ctx.strokeStyle = '#fff'; ctx.lineWidth = ink * 2.1 + 5 * view.dpr; ctx.lineJoin = 'round'; for (const [fn] of parts) { fn(); ctx.stroke(); } }
  ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 2.1; ctx.lineJoin = 'round'; for (const [fn] of parts) { fn(); ctx.stroke(); }
  for (const [fn, fill] of parts) { fn(); ctx.fillStyle = fill; ctx.fill(); }
  // ---- detail lines ----
  ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const ln = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  if (!back) {
  ln(sx, shY + 1 * z, sx, shY + 12.4 * z);
  if (!OF.dress && bottom !== 'skirt') ln(sx - tw, hipY + 0.2 * z, sx + tw, hipY + 0.2 * z);
  const tie = OF.tie || g('neck') === 'tie';
  if (tie) { ctx.fillStyle = g('neckCol'); ctx.beginPath(); ctx.moveTo(sx - 1.4 * z, shY + 0.6 * z); ctx.lineTo(sx + 1.4 * z, shY + 0.6 * z); ctx.lineTo(sx + 0.9 * z, shY + 8 * z); ctx.lineTo(sx, shY + 9.2 * z); ctx.lineTo(sx - 0.9 * z, shY + 8 * z); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  if (g('neck') === 'scarf') { ctx.fillStyle = g('neckCol'); rr(ctx, sx - 4.6 * z, shY - 2.4 * z, 9.2 * z, 3.6 * z, 1.8 * z); ctx.fill(); ctx.stroke(); rr(ctx, sx + fc * 1.5 * z, shY + 0.5 * z, 3 * z, 6.5 * z, 1.2 * z); ctx.fill(); ctx.stroke(); }
  if (g('neck') === 'necklace') { ctx.beginPath(); ctx.arc(sx, shY - 1.6 * z, 4.2 * z, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke(); ctx.fillStyle = g('neckCol'); ctx.beginPath(); ctx.arc(sx, shY + 2.8 * z, 1.4 * z, 0, 7); ctx.fill(); ctx.stroke(); }
  if (g('bag') === 'shoulder') { ln(sx - tw * 0.7, shY + 0.5 * z, sx + tw * 0.8, hipY - 0.5 * z); }
  if (OF.reflect) { ctx.fillStyle = '#f6c91c'; ctx.fillRect(sx - tw, shY + 7.4 * z, tw * 2, 1.9 * z); }
  if (OF.badge) { ctx.fillStyle = '#f6c91c'; ctx.beginPath(); ctx.arc(sx + tw * 0.45, shY + 4.2 * z, 1.7 * z, 0, 7); ctx.fill(); ctx.stroke(); }
  if (OF.vest) { ctx.strokeStyle = '#fff'; ctx.lineWidth = ink * 1.1; ln(sx - tw * 0.8, shY + 7.5 * z, sx - 0.4 * z, shY + 7.5 * z); ln(sx + 0.4 * z, shY + 7.5 * z, sx + tw * 0.8, shY + 7.5 * z); ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.7; }
  if (OF.vneck) { ln(sx - 2.4 * z, shY, sx, shY + 3.4 * z); ln(sx + 2.4 * z, shY, sx, shY + 3.4 * z); }
  if (OF.apron) { ln(sx - tw * 0.6, shY + 1 * z, sx - tw * 0.2, shY - 1 * z); ln(sx + tw * 0.6, shY + 1 * z, sx + tw * 0.2, shY - 1 * z); }
  if (OF.cardigan || OF.coat) { ctx.fillStyle = '#f6c91c'; for (const k of [0.25, 0.55, 0.8]) { ctx.beginPath(); ctx.arc(sx + 1.4 * z, shY + k * 12 * z, 0.7 * z, 0, 7); ctx.fill(); } }
  }
  // ---- face ----
  if (!back) {
    const ex = [hx + fc * 4.4 * z, hx - fc * 0.9 * z], ey = hy + 1.2 * z, es = g('eyeShape'), age = n.age || 30;
    if (g('blush')) { ctx.fillStyle = 'rgba(240,110,120,0.32)'; for (const x of ex) { ctx.beginPath(); ctx.ellipse(x + fc * 0.2 * z, ey + 3.6 * z, 2.1 * z, 1.2 * z, 0, 0, 7); ctx.fill(); } }
    if (L.shadow) { ctx.fillStyle = L.shadow; ctx.globalAlpha = 0.55; for (const x of ex) { ctx.beginPath(); ctx.ellipse(x, ey - 2.7 * z, 2.6 * z, 1.2 * z, 0, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
    for (const x of ex) {
      const rx = es === 'wide' ? 2.6 : es === 'small' ? 1.3 : es === 'almond' ? 2.5 : 1.9, ry = es === 'wide' ? 3.1 : es === 'small' ? 1.6 : es === 'almond' ? 1.8 : 2.6, rot = es === 'almond' ? 0.28 * fc * (x === ex[0] ? -1 : 1) : 0;
      ctx.fillStyle = '#2a1a22'; ctx.beginPath(); ctx.ellipse(x, ey, rx * z, ry * z, rot, 0, 7); ctx.fill();
      if (L.eyes && es !== 'small') { ctx.fillStyle = L.eyes; ctx.beginPath(); ctx.ellipse(x, ey + 0.5 * z, rx * 0.74 * z, ry * 0.72 * z, rot, 0, 7); ctx.fill(); ctx.fillStyle = '#2a1a22'; ctx.beginPath(); ctx.ellipse(x, ey + 0.3 * z, rx * 0.42 * z, ry * 0.42 * z, rot, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - 0.6 * z, ey - 0.9 * z, 0.75 * z, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x + 0.5 * z, ey + 1 * z, 0.35 * z, 0, 7); ctx.fill();
      if (es === 'sparkle') { ctx.fillStyle = '#fff'; for (const [a, b] of [[1.1, 1.2], [-1.2, -1.6]]) { ctx.beginPath(); ctx.moveTo(x + a * z, ey + b * z - 0.9 * z); ctx.lineTo(x + a * z + 0.35 * z, ey + b * z); ctx.lineTo(x + a * z, ey + b * z + 0.9 * z); ctx.lineTo(x + a * z - 0.35 * z, ey + b * z); ctx.closePath(); ctx.fill(); } }
      if (es === 'sleepy') { ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(x, ey - 1.6 * z, rx * z + 0.4 * z, 1.7 * z, 0, 0, 7); ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.8; ln(x - rx * z, ey - 0.2 * z, x + rx * z, ey - 0.2 * z); }
      if (es === 'lash') { ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.9; ln(x - rx * z - 0.8 * z, ey - ry * z * 0.55, x - rx * z + 0.2 * z, ey - ry * z * 0.2); ln(x - rx * 0.4 * z, ey - ry * z - 0.9 * z, x - rx * 0.2 * z, ey - ry * z); ln(x + rx * 0.5 * z, ey - ry * z - 0.9 * z, x + rx * 0.3 * z, ey - ry * z); }
    }
    const mo = g('mouth'), mx = hx + fc * 1.8 * z, my = hy + 5.6 * z, br = g('brows'), lipC = L.lip || shade(hairCol, -0.2);
    if (br !== 'none') {
      ctx.strokeStyle = shade(hairCol, -0.2); ctx.lineWidth = ink * (br === 'thick' ? 1.7 : br === 'bushy' ? 2.1 : 0.85); ctx.beginPath();
      for (const x of ex) {
        const ang = mo === 'angry' ? (x === ex[0] ? 0.5 : -0.5) * fc : 0, yb = ey - 3.9 * z - (ry => 0)(0);
        if (br === 'arched') { ctx.moveTo(x - 2.2 * z, yb + 0.8 * z); ctx.quadraticCurveTo(x, yb - 1.6 * z, x + 2.2 * z, yb + 0.6 * z); }
        else { ctx.moveTo(x - 2.2 * z, yb + (mo === 'angry' ? -ang * 2 * z : 0)); ctx.lineTo(x + 2.2 * z, yb - 0.2 * z + (mo === 'angry' ? ang * 2 * z : 0)); }
      }
      ctx.stroke();
    }
    ctx.strokeStyle = L.lip || C.ink; ctx.fillStyle = L.lip || C.ink; ctx.lineWidth = ink * 0.8; ctx.beginPath();
    if (mo === 'grin') { ctx.arc(mx, my - 0.8 * z, 2.3 * z, 0.05 * Math.PI, 0.95 * Math.PI); ctx.closePath(); ctx.fillStyle = '#7a1f2a'; ctx.fill(); ctx.strokeStyle = C.ink; ctx.stroke(); }
    else if (mo === 'angry') { ctx.arc(mx, my + 2 * z, 2 * z, 1.1 * Math.PI, 1.9 * Math.PI); ctx.stroke(); }
    else if (mo === 'sleepy' || mo === 'neutral') { ctx.moveTo(mx - 1.4 * z, my); ctx.lineTo(mx + 1.4 * z, my + (mo === 'neutral' ? 0.2 * z : 0)); ctx.stroke(); }
    else if (mo === 'smirk') { ctx.moveTo(mx - 1.6 * z, my + 0.2 * z); ctx.quadraticCurveTo(mx + 0.4 * z, my + 1.2 * z, mx + 2.1 * z * fc, my - 0.8 * z); ctx.stroke(); }
    else if (mo === 'open') { ctx.ellipse(mx, my, 1.6 * z, 1.9 * z, 0, 0, 7); ctx.fillStyle = '#7a1f2a'; ctx.fill(); ctx.strokeStyle = C.ink; ctx.stroke(); }
    else if (mo === 'pout') { ctx.ellipse(mx, my, 1.5 * z, 1 * z, 0, 0, 7); ctx.fillStyle = L.lip || '#d9402a'; ctx.fill(); ctx.strokeStyle = C.ink; ctx.stroke(); }
    else { ctx.arc(mx, my - 1 * z, 2.1 * z, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
    const ns = g('nose'); ctx.strokeStyle = shade(skin, -0.3); ctx.fillStyle = shade(skin, -0.18); ctx.lineWidth = ink * 0.7;
    if (ns === 'dot') { ctx.beginPath(); ctx.arc(hx + fc * 2.4 * z, hy + 3.4 * z, 0.7 * z, 0, 7); ctx.fill(); } else if (ns === 'button') { ctx.beginPath(); ctx.arc(hx + fc * 2.4 * z, hy + 3.2 * z, 1.1 * z, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke(); } else if (ns === 'long') { ln(hx + fc * 2.4 * z, hy + 0.8 * z, hx + fc * 2.4 * z, hy + 3.6 * z); ln(hx + fc * 2.4 * z, hy + 3.6 * z, hx + fc * 3.4 * z, hy + 3.9 * z); }
    if (L.freckles) { ctx.fillStyle = shade(skin, -0.28); for (const [a, b] of [[3, 2.6], [4.6, 3.4], [1.6, 3.2], [3.4, 4.2], [5.4, 2.4]]) { ctx.beginPath(); ctx.arc(hx + fc * a * z, hy + b * z, 0.38 * z, 0, 7); ctx.fill(); } }
    if (L.mole) { ctx.fillStyle = shade(skin, -0.55); ctx.beginPath(); ctx.arc(hx + fc * 5.8 * z, hy + 4.4 * z, 0.6 * z, 0, 7); ctx.fill(); }
    if (L.scar) { ctx.strokeStyle = shade(skin, -0.4); ctx.lineWidth = ink * 0.8; ln(hx + fc * 5 * z, hy - 1.6 * z, hx + fc * 6.4 * z, hy + 3 * z); ctx.strokeStyle = '#fff'; ctx.lineWidth = ink * 0.4; ln(hx + fc * 5 * z, hy - 0.2 * z, hx + fc * 5.8 * z, hy + 0.1 * z); }
    if (age > 55) { ctx.strokeStyle = shade(skin, -0.2); ctx.lineWidth = ink * 0.5; ln(hx + fc * 1 * z, hy - 5.6 * z, hx + fc * 5 * z, hy - 5.6 * z); ln(hx + fc * 3 * z, hy + 5.2 * z, hx + fc * 5.4 * z, hy + 4.4 * z); }
    // facial hair
    const fh = g('beard'), bc = L.beardCol || shade(hairCol, -0.05);
    if (fh && fh !== 'none') {
      ctx.fillStyle = bc; ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.8;
      const jaw = (depth, wid) => { ctx.beginPath(); ctx.moveTo(hx - wid, hy + 1.5 * z); ctx.quadraticCurveTo(hx - wid - 0.6 * z, hy + depth, hx, hy + depth + 0.4 * z); ctx.quadraticCurveTo(hx + wid + 0.6 * z, hy + depth, hx + wid, hy + 1.5 * z); ctx.quadraticCurveTo(hx, hy + 5.4 * z, hx - wid, hy + 1.5 * z); ctx.fill(); ctx.stroke(); };
      if (fh === 'stubble') { ctx.globalAlpha = 0.5; for (let k = 0; k < 26; k++) { const a = Math.PI * (0.12 + 0.76 * (k / 25)), rr2 = R * (0.62 + 0.3 * ((k * 7) % 5) / 5); ctx.beginPath(); ctx.arc(hx + Math.cos(a) * rr2, hy + Math.sin(a) * rr2 * 0.95, 0.45 * z, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
      else if (fh === 'stache' || fh === 'handlebar' || fh === 'chops') { ctx.beginPath(); ctx.ellipse(hx + fc * 1.8 * z, hy + 4.2 * z, 3.8 * z, 1.2 * z, 0, 0, 7); ctx.fill(); ctx.stroke(); if (fh === 'handlebar') { for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(hx + fc * 1.8 * z + s * 4.3 * z, hy + 3.6 * z, 1.1 * z, 0, 7); ctx.fill(); ctx.stroke(); } } if (fh === 'chops') for (const s of [-1, 1]) { rr(ctx, hx + s * (R - 1.8 * z) - 1.2 * z, hy + 0.4 * z, 2.4 * z, 6 * z, 1.2 * z); ctx.fill(); ctx.stroke(); } }
      else if (fh === 'goatee') { ctx.beginPath(); ctx.ellipse(hx + fc * 1.2 * z, hy + 7.4 * z, 2.2 * z, 2.6 * z, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(hx + fc * 1.8 * z, hy + 4.2 * z, 3 * z, 0.9 * z, 0, 0, 7); ctx.fill(); }
      else if (fh === 'soul') { ctx.beginPath(); ctx.ellipse(hx + fc * 1.4 * z, hy + 6.6 * z, 1 * z, 1.1 * z, 0, 0, 7); ctx.fill(); }
      else if (fh === 'beard') jaw(10.5 * z, 7.6 * z); else if (fh === 'full') { jaw(13 * z, 8.4 * z); ctx.beginPath(); ctx.ellipse(hx + fc * 1.8 * z, hy + 4.2 * z, 3.8 * z, 1.2 * z, 0, 0, 7); ctx.fill(); }
    }
    // glasses
    const gl = g('glasses');
    if (gl !== 'none') {
      ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.9; ctx.fillStyle = 'rgba(255,255,255,0.12)';
      for (const x of ex) {
        ctx.beginPath();
        if (gl === 'square' || gl === 'shades') rr(ctx, x - 3.2 * z, ey - 2.6 * z, 6.4 * z, 5.2 * z, 1.2 * z);
        else if (gl === 'half') { ctx.arc(x, ey, 3.2 * z, 0, Math.PI); ctx.moveTo(x - 3.2 * z, ey); ctx.lineTo(x + 3.2 * z, ey); }
        else if (gl === 'cat') { ctx.moveTo(x - 3.2 * z, ey - 1 * z); ctx.lineTo(x + 3.4 * z, ey - 3 * z); ctx.lineTo(x + 3 * z, ey + 2.6 * z); ctx.lineTo(x - 2.6 * z, ey + 2.6 * z); ctx.closePath(); }
        else ctx.arc(x, ey, 3.2 * z, 0, 7);
        if (gl === 'shades') { ctx.fillStyle = '#1c1420'; ctx.fill(); } else ctx.fill(); ctx.stroke();
      }
      ln(ex[1] + fc * 3.2 * z, ey, ex[0] - fc * 3.2 * z, ey);
    }
  }
  // ear jewellery
  const er = g('ear');
  if (er !== 'none' && !back) for (const s of [-1, 1]) { const x = hx + s * (R - 0.2 * z), yy = hy + 3.2 * z; ctx.strokeStyle = C.ink; ctx.fillStyle = '#f6c91c'; ctx.lineWidth = ink * 0.6; if (er === 'stud') { ctx.beginPath(); ctx.arc(x, yy - 0.8 * z, 0.9 * z, 0, 7); ctx.fill(); ctx.stroke(); } else if (er === 'hoop') { ctx.beginPath(); ctx.arc(x, yy + 0.6 * z, 1.8 * z, 0, 7); ctx.stroke(); } else { ln(x, yy - 0.4 * z, x, yy + 2 * z); ctx.beginPath(); ctx.arc(x, yy + 2.8 * z, 1 * z, 0, 7); ctx.fill(); ctx.stroke(); } }
  if (HS.top !== 'bald' && HS.top !== 'curls' && HS.top !== 'buzz' && !HP) { ctx.strokeStyle = shade(hairCol, 0.35); ctx.lineWidth = ink * 0.9; ctx.beginPath(); ctx.arc(hx, hy - 1.4 * z, R - 1.6 * z, Math.PI * 1.12, Math.PI * 1.38); ctx.stroke(); }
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
  else if (kind === 'ring') { ctx.strokeStyle = '#d9a441'; ctx.lineWidth = ink * 1.3; ctx.beginPath(); ctx.arc(cx, cy + 1 * z, 2.6 * z, 0, 7); ctx.stroke(); ctx.fillStyle = '#7fd6f0'; ctx.beginPath(); ctx.moveTo(cx, cy - 4.4 * z); ctx.lineTo(cx + 1.8 * z, cy - 2.4 * z); ctx.lineTo(cx, cy - 1.2 * z); ctx.lineTo(cx - 1.8 * z, cy - 2.4 * z); ctx.closePath(); ctx.fill(); ctx.lineWidth = ink * 0.6; ctx.strokeStyle = C.ink; ctx.stroke(); }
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
