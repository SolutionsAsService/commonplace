import { C, mix, shade, hash, skyAt } from './theme.js';
import { poly, wpoly, box, halftone, rr } from './iso.js';
import { IW, IH, layout } from './interiors.js';
import { drawPerson, drawBubble } from './draw_people.js';
import { roomOf } from './state.js';
import { drawPetCached } from './draw_pets.js';

const WH = 112; // wall height px
const WALL = { home: '#f0c9b0', apts: '#f0c9b0', house: '#f0c9b0', diner: '#f4a878', books: '#c9a078', ledger: '#b8c4d8', hall: '#e8a0a8', court: '#d8c0b0', fire: '#e8a090', gym: '#a8c0d8', gunshop: '#c8a88a', market: '#f2e0c0', bar: '#b88aa8', police: '#a8bcd8', clinic: '#c8e4e0', school: '#f4d078', mill: '#b8b8c8' };
const FLOOR = { home: ['#f0a85c', '#e89c50'], apts: ['#f0a85c', '#e89c50'], house: ['#f0a85c', '#e89c50'], diner: ['#f1d9b7', '#bb4d24'], books: ['#c98a8a', '#bc7c7c'], ledger: ['#9a7a5a', '#8c6d50'], hall: ['#d9c3a8', '#b79d86'], court: ['#a88a6a', '#96785a'], fire: ['#8a8590', '#7a7580'], gym: ['#7a8aa0', '#6a7a90'], gunshop: ['#7a5a3a', '#6a4a2a'], market: ['#e6d0b0', '#cdb492'], bar: ['#b87a56', '#a86c4a'], police: ['#8d8a92', '#7c7983'], clinic: ['#e0e8e0', '#c8d6d0'], school: ['#c79a62', '#b88a54'], mill: ['#8a8590', '#7a7580'] };
const WALL2 = { bank: '#e8d0a0', hotel: '#d8b8a8', cafe: '#e8c090', bakery: '#f0d0a0', hardware: '#b8b0a0', shelter: '#c8e0c0', tower: '#b8c8d8' };
const FLOOR2 = { bank: ['#c9b892','#b8a880'], hotel: ['#c98a8a','#b87a7a'], cafe: ['#d8b890','#c8a880'], bakery: ['#e8c890','#d8b880'], hardware: ['#a8a098','#989088'], shelter: ['#a8c8b0','#98b8a0'], tower: ['#a8b8c8','#98a8b8'] };
const ITEM = {
  bed: ['#a88ab8', '#7a5a8a'], nightstand: ['#a9684a', '#8a4b3a'], shelf: ['#7a4a32', '#5a3426'], sofa: ['#d06238', '#a04526'], table: ['#b8794e', '#8a5a3a'], kitchen: ['#d8d0c0', '#a8a090'], stool: ['#bb4d24', '#8a3a1c'], plant: ['#7b5a3a', '#5a3a2a'],
  lamp: ['#e0b24a', '#a08030'], record: ['#c9c0bc', '#7a727a'], counter: ['#c78a52', '#8a5a34'], booth: ['#ab554c', '#7a3a38'], grill: ['#9a9aa8', '#6a6a78'], neon: ['#2a1626', '#2a1626'],
  chair: ['#bb4d24', '#8a3a1c'], desk: ['#b8794e', '#8a5a3a'], press: ['#5b6378', '#3e4558'], board: ['#2f4a3a', '#2f4a3a'], cabinet: ['#9a8a7a', '#6a5a4a'], flag: ['#c1442a', '#8a3020'], bench: ['#a9684a', '#7a4a34'],
  fridge: ['#c8d4d8', '#98a8b0'], crate: ['#b8884e', '#8a6030'], jukebox: ['#c1442a', '#8a2a20'], cell: ['#6a6a78', '#4a4a58'], cot: ['#e8e0d8', '#b8b0a8'], machine: ['#5b6378', '#3e4558'], belt: ['#3a3a44', '#2a2a32'],
};

export function drawInterior(ctx, view, sim, env, b, ui) {
  const ink = view.ink, kind = b.kind, L = layout(kind), p = (x, y, z) => view.p(x, y, z);
  const wall = WALL[kind] || WALL2[kind] || '#8a5a7a', [f0, f1] = FLOOR[kind] || FLOOR2[kind] || FLOOR.home;
  // backdrop: plum with halftone vignette
  ctx.fillStyle = '#7ab85a'; ctx.fillRect(0, 0, env.cw, env.ch);
  for (let i = 0; i < 18; i++) { const tx = hash(i, 4) * env.cw, ty = hash(i, 9) * env.ch, r = (40 + hash(i, 2) * 50) * view.zoom * 0.5; ctx.fillStyle = i % 3 ? '#5fa84e' : '#e8a24c'; ctx.beginPath(); ctx.arc(tx, ty, r, 0, 7); ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = view.ink; ctx.stroke(); }
  // slab under the floor
  const sl = 16 * view.zoom;
  poly(ctx, [p(0, IH, 0), p(IW, IH, 0), [p(IW, IH, 0)[0], p(IW, IH, 0)[1] + sl], [p(0, IH, 0)[0], p(0, IH, 0)[1] + sl]], shade(f1, -0.45), view);
  poly(ctx, [p(IW, IH, 0), p(IW, 0, 0), [p(IW, 0, 0)[0], p(IW, 0, 0)[1] + sl], [p(IW, IH, 0)[0], p(IW, IH, 0)[1] + sl]], shade(f1, -0.6), view, { ht: 0.4 });
  // floor
  for (let y = 0; y < IH; y++) for (let x = 0; x < IW; x++) {
    const chk = kind === 'diner' || kind === 'market' || kind === 'hall' || kind === 'clinic' ? ((x + y) & 1) : (y & 1);
    wpoly(ctx, view, [[x, y, 0], [x + 1, y, 0], [x + 1, y + 1, 0], [x, y + 1, 0]], chk ? f1 : f0, { ink: false });
  }
  ctx.strokeStyle = shade(f1, -0.35); ctx.lineWidth = ink * 0.5;
  if (kind === 'home' || kind === 'apts' || kind === 'house' || kind === 'bar' || kind === 'school' || kind === 'ledger') for (let y = 0; y <= IH; y += 1) { ctx.beginPath(); ctx.moveTo(...p(0, y, 0)); ctx.lineTo(...p(IW, y, 0)); ctx.stroke(); }
  ctx.strokeStyle = C.ink; ctx.lineWidth = ink; ctx.beginPath(); ctx.moveTo(...p(0, IH, 0)); ctx.lineTo(...p(IW, IH, 0)); ctx.lineTo(...p(IW, 0, 0)); ctx.stroke();
  // walls: x=0 (faces +x, in shade) and y=0 (faces +y, lit)
  const wA = [[0, 0, 0], [IW, 0, 0], [IW, 0, WH], [0, 0, WH]], wB = [[0, 0, 0], [0, IH, 0], [0, IH, WH], [0, 0, WH]];
  wpoly(ctx, view, wA, wall, {}); wpoly(ctx, view, wB, shade(wall, -0.18), {});
  // wainscot and skirting
  wpoly(ctx, view, [[0, 0, 0], [IW, 0, 0], [IW, 0, 34], [0, 0, 34]], shade(wall, -0.18), { lw: 0.7 });
  wpoly(ctx, view, [[0, 0, 0], [0, IH, 0], [0, IH, 34], [0, 0, 34]], shade(wall, -0.3), { lw: 0.7 });
  wpoly(ctx, view, [[0, 0, 0], [IW, 0, 0], [IW, 0, 6], [0, 0, 6]], shade(wall, -0.5), { lw: 0.6 });
  // wall tops (thickness)
  wpoly(ctx, view, [[-0.3, -0.3, WH], [IW, -0.3, WH], [IW, 0, WH], [-0.3, 0, WH]], C.paper, { lw: 1.1 });
  wpoly(ctx, view, [[-0.3, -0.3, WH], [0, -0.3, WH], [0, IH, WH], [-0.3, IH, WH]], mix(C.paper, '#8a6a58', 0.2), { lw: 1.1 });
  wpoly(ctx, view, [[-0.3, IH, WH], [0, IH, WH], [0, IH, WH - 5], [-0.3, IH, WH - 5]], shade(C.paper, -0.3), { lw: 0.8 });
  const sky = skyAt(env.h);
  // windows
  const wq = (wl, u, v, w, h) => wl === 'A' ? [p(u, 0, v), p(u + w, 0, v), p(u + w, 0, v + h), p(u, 0, v + h)] : [p(0, u, v), p(0, u + w, v), p(0, u + w, v + h), p(0, u, v + h)];
  const mixp = (a, c, t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
  const window_ = (wl, u, w, curtain) => {
    const q = wq(wl, u, 48, w, 50);
    poly(ctx, q, sky[1], view, { lw: 1.1 });
    // dusk bands inside the glass: flat bands, never a gradient
    const bands = [[0, 0.35, sky[2]], [0.35, 0.7, mix(sky[2], sky[1], 0.5)]];
    for (const [a, c, col] of bands) poly(ctx, [mixp(q[0], q[3], a), mixp(q[1], q[2], a), mixp(q[1], q[2], c), mixp(q[0], q[3], c)], col, view, { ink: false });
    ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.8; ctx.beginPath(); ctx.moveTo(...mixp(q[0], q[1], .5)); ctx.lineTo(...mixp(q[3], q[2], .5)); ctx.moveTo(...mixp(q[0], q[3], .5)); ctx.lineTo(...mixp(q[1], q[2], .5)); ctx.stroke();
    poly(ctx, q, null, view, { lw: 1.2 });
    if (curtain) for (const s of [0, 1]) { const a = s ? 0.8 : 0, c = s ? 1 : 0.2; poly(ctx, [mixp(q[0], q[1], a), mixp(q[0], q[1], c), mixp(q[3], q[2], c), mixp(q[3], q[2], a)], '#6b3a46', view, { lw: 0.7 }); }
  };
  window_('A', 1.2, 2.0, true); window_('A', 6.0, 2.0, true); window_('B', 1.6, 1.8, true); window_('B', 4.6, 1.8, false);
  // posters: the lighthouse is the town's motif
  const poster = (wl, u, v, w, h, k) => {
    const q = wq(wl, u, v, w, h); poly(ctx, q, C.paper, view, { lw: 1 });
    const q2 = wq(wl, u + w * 0.1, v + h * 0.12, w * 0.8, h * 0.76); poly(ctx, q2, k === 0 ? '#3f7088' : '#e09e4d', view, { lw: 0.5 });
    if (k === 0) { const t = [p(u + w * 0.5, 0, v + h * 0.15 + (wl === 'B' ? 0 : 0))]; const a = wl === 'A' ? [p(u + w * .38, 0, v + h * .2), p(u + w * .62, 0, v + h * .2), p(u + w * .56, 0, v + h * .75), p(u + w * .44, 0, v + h * .75)] : [p(0, u + w * .38, v + h * .2), p(0, u + w * .62, v + h * .2), p(0, u + w * .56, v + h * .75), p(0, u + w * .44, v + h * .75)]; poly(ctx, a, C.paper, view, { lw: 0.5 }); const m = (a1, a2, f) => mixp(a1, a2, f); poly(ctx, [m(a[0], a[3], .4), m(a[1], a[2], .4), m(a[1], a[2], .62), m(a[0], a[3], .62)], '#c1442a', view, { ink: false }); }
  };
  if (kind === 'home' || kind === 'apts' || kind === 'house') { poster('A', 4.0, 44, 0.9, 38, 0); poster('A', 4.4 + 0.9, 52, 0.7, 28, 1); poster('B', 3.2, 52, 1.0, 40, 0); }
  else poster('A', 3.9, 46, 1.0, 40, 0);
  // light patches from the windows fall on the floor
  for (const [u, w] of [[1.2, 2.0], [6.0, 2.0]]) wpoly(ctx, view, [[u, 0.2, 0], [u + w, 0.2, 0], [u + w + 1.4, 2.8, 0], [u + 1.4, 2.8, 0]], 'rgba(240,170,80,0.28)', { ink: false, ht: 0.25 });
  // items and people, sorted
  const draw = [];
  for (const it of L.items) draw.push({ k: it.x + it.w / 2 + it.y + it.h / 2 + (it.z === 0 ? -9 : 0), f: () => drawItem(ctx, view, it, env, wall) });
  const myRoom = roomOf(sim, sim.player), occ = sim.npcs.filter(n => n.in === b.id && (roomOf(sim, n) === myRoom || (env.fight && env.fight.has(n.id))));
  for (const n of occ) {
    const alpha = env.alpha, ix = n.isPlayer ? n.ix : n.pix + (n.ix - n.pix) * alpha, iy = n.isPlayer ? n.iy : n.piy + (n.iy - n.piy) * alpha;
    const qi = ((sim.queues || {})[b.id] || []).indexOf(n.id);
    draw.push({ k: ix + iy + 0.2, f: () => { const [sx, sy] = p(ix, iy, 0); const head = drawPerson(ctx, view, n, sx, sy, { t: env.t, selected: ui.selected === n.id || n.isPlayer && false, hover: ui.hover === n.id, moving: !!(n.ipath && n.ipath.length) || !!n.iwalk }); env.people.push({ id: n.id, x: sx, y: sy - 18 * view.zoom, top: head }); if (qi >= 0) { ctx.fillStyle = '#f6c91c'; ctx.strokeStyle = C.ink; ctx.lineWidth = view.ink * 0.8; ctx.beginPath(); ctx.arc(sx + 12 * view.zoom, head[1] - 8 * view.zoom, 7 * view.zoom, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = C.ink; ctx.font = `700 ${9 * view.zoom}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText(String(qi + 1), sx + 12 * view.zoom, head[1] - 5 * view.zoom); } if (n.bubble && n.bubble.until > sim.t) drawBubble(ctx, view, n.bubble.k, head[0], head[1] - 2 * view.zoom, env.t); } });
  }
  const mine = sim.player.home === b ? sim.player.unit : null;
  for (const pet of sim.pets) {
    if (pet.in !== b.id || pet.away) continue; if (b.kind === 'apts' && pet.unit !== mine) continue;
    const ix = pet.pix + (pet.ix - pet.pix) * env.alpha, iy = pet.piy + (pet.iy - pet.piy) * env.alpha, mv = Math.hypot(pet.ix - pet.pix, pet.iy - pet.piy) > 0.01;
    draw.push({ k: ix + iy + 0.1, f: () => { const [sx, sy] = p(ix, iy, 0); const pp = { ...pet, fc: (pet.ix - pet.pix) >= 0 ? 1 : -1, back: false }; const head = drawPetCached(ctx, view, pp, sx, sy, { t: env.t, moving: mv, selected: ui.selPet === pet.id, hover: ui.hover === 100000 + pet.id }); env.people.push({ id: 100000 + pet.id, x: sx, y: sy - 8 * view.zoom, top: head, pet: true }); } });
  }
  if (env.fight) env.fight.overlay(draw, view, (x, y) => [x, y], ctx, env.t);
  draw.sort((a, b2) => a.k - b2.k); for (const d of draw) d.f();
  // exit mat
  const ex = [p(3.2, IH - 0.9, 0), p(5.8, IH - 0.9, 0), p(5.8, IH - 0.1, 0), p(3.2, IH - 0.1, 0)];
  poly(ctx, ex, ui.hoverExit ? C.light : '#8a3b4e', view, { lw: 1 });
  ctx.fillStyle = C.paper; ctx.font = `900 ${10 * view.zoom}px "Arial Black", Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const ec = p(4.5, IH - 0.5, 0); ctx.fillText('EXIT', ec[0], ec[1]);
  // title plate
  env.interiorTitle = b.name || b.title;
}

export function drawItem(ctx, view, it, env, wall) {
  const [cT, cL] = it.c ? [it.c, shade(it.c, -0.25)] : (ITEM[it.k] || ['#a9684a', '#7a4a34']);
  const cols = { top: shade(cT, 0.1), l: cT, r: shade(cT, -0.32) }, ink = view.ink;
  const p = (x, y, z) => view.p(x, y, z);
  if (it.k === 'rug') { wpoly(ctx, view, [[it.x, it.y, 0.2], [it.x + it.w, it.y, 0.2], [it.x + it.w, it.y + it.h, 0.2], [it.x, it.y + it.h, 0.2]], cT, { lw: 0.9 }); wpoly(ctx, view, [[it.x + .22, it.y + .22, .25], [it.x + it.w - .22, it.y + .22, .25], [it.x + it.w - .22, it.y + it.h - .22, .25], [it.x + .22, it.y + it.h - .22, .25]], shade(cT, 0.35), { lw: 0.5, ht: 0.3 }); wpoly(ctx, view, [[it.x + .6, it.y + .6, .3], [it.x + it.w - .6, it.y + .6, .3], [it.x + it.w - .6, it.y + it.h - .6, .3], [it.x + .6, it.y + it.h - .6, .3]], shade(cT, -0.2), { lw: 0.4 }); return; }
  const h = it.z * 32, z0 = 0;
  if (it.k === 'plant') { box(ctx, view, it.x + .25, it.y + .25, .5, .5, 10, 0, { top: '#8a5a3a', l: '#a9684a', r: '#6a3e2c' }, { lw: 0.8 }); const c = p(it.x + .5, it.y + .5, 12); ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 2.2; ctx.fillStyle = '#6b8a4e'; for (const [dx, dy, r] of [[0, -14, 11], [-9, -8, 8], [9, -8, 8]]) { ctx.beginPath(); ctx.arc(c[0] + dx * view.zoom, c[1] + dy * view.zoom, r * view.zoom, 0, 7); ctx.stroke(); } for (const [dx, dy, r] of [[0, -14, 11], [-9, -8, 8], [9, -8, 8]]) { ctx.beginPath(); ctx.arc(c[0] + dx * view.zoom, c[1] + dy * view.zoom, r * view.zoom, 0, 7); ctx.fill(); } return; }
  if (it.k === 'lamp') { const c = p(it.x + .5, it.y + .5, 0), t = p(it.x + .5, it.y + .5, 46); ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 2.2; ctx.beginPath(); ctx.moveTo(...c); ctx.lineTo(...t); ctx.stroke(); ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.moveTo(t[0] - 9 * view.zoom, t[1]); ctx.lineTo(t[0] + 9 * view.zoom, t[1]); ctx.lineTo(t[0] + 5 * view.zoom, t[1] - 12 * view.zoom); ctx.lineTo(t[0] - 5 * view.zoom, t[1] - 12 * view.zoom); ctx.closePath(); ctx.fill(); ctx.lineWidth = ink; ctx.stroke(); env.beacons.push({ p: [t[0], t[1] - 6 * view.zoom], r: 40 * view.zoom, ground: [c[0], c[1]] }); return; }
  if (it.k === 'neon') { const q = [p(it.x, 0.02, 70), p(it.x + it.w, 0.02, 70), p(it.x + it.w, 0.02, 92), p(it.x, 0.02, 92)]; poly(ctx, q, '#2a1626', view, { lw: 1 }); ctx.strokeStyle = '#ff7a5a'; ctx.lineWidth = ink * 1.4; ctx.lineCap = 'round'; ctx.beginPath(); const m = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; ctx.moveTo(...m(m(q[0], q[1], .12), m(q[3], q[2], .12), .5)); ctx.lineTo(...m(m(q[0], q[1], .3), m(q[3], q[2], .3), .75)); ctx.lineTo(...m(m(q[0], q[1], .5), m(q[3], q[2], .5), .3)); ctx.lineTo(...m(m(q[0], q[1], .7), m(q[3], q[2], .7), .75)); ctx.lineTo(...m(m(q[0], q[1], .88), m(q[3], q[2], .88), .5)); ctx.stroke(); return; }
  if (it.k === 'flag') { box(ctx, view, it.x + .35, it.y + .35, .3, .3, 6, 0, { top: '#c9a14a', l: '#c9a14a', r: '#8a6a2a' }, { lw: 0.7 }); const a = p(it.x + .5, it.y + .5, 6), c = p(it.x + .5, it.y + .5, 76); ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 1.4; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...c); ctx.stroke(); wpoly(ctx, view, [[it.x + .5, it.y + .5, 76], [it.x + .5, it.y + 1.1, 70], [it.x + .5, it.y + 1.1, 58], [it.x + .5, it.y + .5, 64]], '#c1442a', { lw: 0.8 }); return; }
  box(ctx, view, it.x, it.y, it.w, it.h, h, z0, cols, { lw: 0.95 });
  // decoration on the visible faces
  const topz = h;
  const stripes = (face) => {
    const cs = ['#bb4d24', '#e0b24a', '#3d6b64', '#ab554c', '#5b6378', '#d9a441', '#8a3b4e'];
    if (face === 'L') { const n = Math.max(3, Math.floor(it.w * 4)); for (let i = 0; i < n; i++) for (let r = 0; r < Math.floor(h / 22); r++) { const a = it.x + (i + 0.1) / n * it.w, c = it.x + (i + 0.85) / n * it.w, v0 = 4 + r * 22, hh = 16 - hash(i, r) * 4; wpoly(ctx, view, [[a, it.y + it.h, v0], [c, it.y + it.h, v0], [c, it.y + it.h, v0 + hh], [a, it.y + it.h, v0 + hh]], cs[(i * 3 + r * 5) % cs.length], { lw: 0.35 }); } }
    else { const n = Math.max(3, Math.floor(it.h * 4)); for (let i = 0; i < n; i++) for (let r = 0; r < Math.floor(h / 22); r++) { const a = it.y + (i + 0.1) / n * it.h, c = it.y + (i + 0.85) / n * it.h, v0 = 4 + r * 22, hh = 16 - hash(i, r + 3) * 4; wpoly(ctx, view, [[it.x + it.w, a, v0], [it.x + it.w, c, v0], [it.x + it.w, c, v0 + hh], [it.x + it.w, a, v0 + hh]], cs[(i * 2 + r * 3) % cs.length], { lw: 0.35, ht: 0.3 }); } }
  };
  switch (it.k) {
    case 'shelf': stripes('L'); stripes('R'); break;
    case 'bed': wpoly(ctx, view, [[it.x + .15, it.y + .15, topz + .5], [it.x + it.w - .15, it.y + .15, topz + .5], [it.x + it.w - .15, it.y + .85, topz + .5], [it.x + .15, it.y + .85, topz + .5]], '#fbdcb2', { lw: 0.7 }); wpoly(ctx, view, [[it.x + .1, it.y + 1.0, topz + .6], [it.x + it.w - .1, it.y + 1.0, topz + .6], [it.x + it.w - .1, it.y + it.h - .1, topz + .6], [it.x + .1, it.y + it.h - .1, topz + .6]], '#8a3b4e', { lw: 0.7 }); break;
    case 'sofa': box(ctx, view, it.x, it.y, it.w, 0.3, 24, 0, { top: shade(cT, 0.15), l: shade(cT, -0.1), r: shade(cT, -0.4) }, { lw: 0.9 }); for (let i = 1; i < it.w; i++) { const a = p(it.x + i, it.y + .3, topz), c = p(it.x + i, it.y + 1, topz); ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.8; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...c); ctx.stroke(); } break;
    case 'counter': case 'desk': case 'table': wpoly(ctx, view, [[it.x + .05, it.y + .05, topz + .3], [it.x + it.w - .05, it.y + .05, topz + .3], [it.x + it.w - .05, it.y + it.h - .05, topz + .3], [it.x + .05, it.y + it.h - .05, topz + .3]], shade(cT, 0.3), { lw: 0.5, ink: true }); if (it.k === 'desk') { box(ctx, view, it.x + it.w * 0.55, it.y + .2, .45, .35, 7, topz, { top: '#d8d0c0', l: '#9a9aa8', r: '#6a6a78' }, { lw: 0.6 }); } break;
    case 'kitchen': for (let i = 0; i < 2; i++) { const c = p(it.x + .5, it.y + .8 + i * 1.6, topz + 0.5); ctx.fillStyle = '#2a1a21'; ctx.beginPath(); ctx.ellipse(c[0], c[1], 6 * view.zoom, 3 * view.zoom, 0, 0, 7); ctx.fill(); } break;
    case 'booth': box(ctx, view, it.x, it.y, 0.3, it.h, 26, 0, { top: shade(cT, 0.1), l: cT, r: shade(cT, -0.4) }, { lw: 0.9 }); break;
    case 'board': wpoly(ctx, view, [[it.x + .1, 0.02, h + 6], [it.x + it.w - .1, 0.02, h + 6], [it.x + it.w - .1, 0.02, h + 40], [it.x + .1, 0.02, h + 40]], '#2f4a3a', { lw: 1 }); break;
    case 'cell': ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 1.1; for (let i = 0; i <= 4; i++) { const a = p(it.x + 0.1 + i * (it.w - .2) / 4, it.y + it.h, 0), c = p(it.x + 0.1 + i * (it.w - .2) / 4, it.y + it.h, h); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...c); ctx.stroke(); } break;
    case 'machine': for (let i = 0; i < 3; i++) { const c = p(it.x + 0.5 + i * .8, it.y + it.h, h * 0.6); ctx.fillStyle = '#e09e4d'; ctx.beginPath(); ctx.arc(c[0], c[1], 3 * view.zoom, 0, 7); ctx.fill(); ctx.stroke(); } break;
    case 'record': { const c = p(it.x + .5, it.y + .5, topz + 1); ctx.fillStyle = '#120808'; ctx.beginPath(); ctx.ellipse(c[0], c[1], 9 * view.zoom, 4.5 * view.zoom, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#e09e4d'; ctx.beginPath(); ctx.ellipse(c[0], c[1], 3 * view.zoom, 1.5 * view.zoom, 0, 0, 7); ctx.fill(); break; }
  }
}
