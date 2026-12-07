import { C, mix, shade, hash, skyAt, darkness } from './theme.js';
import { poly, wpoly, box, onFace, halftone, rr } from './iso.js';
import { T } from './world.js';
import { CAR_SHAPE } from './traffic.js';
import { drawTower } from './draw_tower.js';
import { themeOf } from './themes.js';

const FL = 30; // px per storey
const TREE_COL = ['#e09e4d', '#bb4d24', '#d9a441', '#d96b8a', '#6b8a4e', '#c9742e', '#5fb05a', '#7fc45a'];

// ---------- sky and backdrop ----------
export function drawSky(ctx, cw, ch, h, view, t) {
  const sky = skyAt(h), hor = ch * 0.5 - view.camY * 0.05 * view.zoom;
  const bands = 9, top = 0;
  for (let i = 0; i < bands; i++) {
    const f0 = i / bands, f1 = (i + 1) / bands, y0 = f0 * Math.max(hor, ch * 0.3), y1 = f1 * Math.max(hor, ch * 0.3);
    const f = (f0 + f1) / 2, col = f < 0.5 ? mix(sky[0], sky[1], f * 2) : mix(sky[1], sky[2], (f - 0.5) * 2);
    ctx.fillStyle = col; ctx.fillRect(0, y0, cw, y1 - y0 + 1);
    if (i < bands - 1) { // halftone seam to the next band
      const next = (f1 + 0.5 / bands) < 0.5 ? mix(sky[0], sky[1], (f1 + 0.5 / bands) * 2) : mix(sky[1], sky[2], (f1 + 0.5 / bands - 0.5) * 2);
      ctx.fillStyle = next; ctx.fillRect(0, y1 - 1, cw, 1);
      ctx.save(); ctx.beginPath(); ctx.rect(0, y1 - 10, cw, 10); ctx.clip(); ctx.fillStyle = halftone(ctx, 0.6, next); ctx.fillRect(0, y1 - 10, cw, 10); ctx.restore();
    }
  }
  const floorY = Math.max(hor, ch * 0.3);
  ctx.fillStyle = '#7ab85a'; ctx.fillRect(0, floorY, cw, ch - floorY);
  // sun or moon
  const dayFrac = (h - 6) / 14; // 6..20
  const ink = view.ink;
  if (h >= 6 && h <= 20.5) {
    const sx = cw * (0.12 + 0.76 * dayFrac), sy = floorY - Math.sin(Math.min(1, Math.max(0, dayFrac)) * Math.PI) * floorY * 0.55 - 16 * view.zoom;
    const r = 34 * Math.max(0.8, view.zoom * 0.8);
    ctx.fillStyle = h > 16.5 ? '#e0602a' : '#f3c25a'; ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.fill(); ctx.lineWidth = ink; ctx.strokeStyle = C.ink; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.clip(); ctx.fillStyle = halftone(ctx, 0.35); ctx.fillRect(sx - r * 0.1, sy - r, r * 2, r * 2); ctx.restore();
  } else {
    const mx = cw * 0.8, my = floorY * 0.3, r = 24 * Math.max(0.8, view.zoom * 0.8);
    ctx.fillStyle = C.paper; ctx.beginPath(); ctx.arc(mx, my, r, 0, 7); ctx.fill(); ctx.lineWidth = ink; ctx.strokeStyle = C.ink; ctx.stroke();
    ctx.fillStyle = '#d9b99a'; for (const [a, b, s] of [[-.3, -.2, .22], [.25, .15, .16], [-.1, .35, .12]]) { ctx.beginPath(); ctx.arc(mx + a * r, my + b * r, s * r, 0, 7); ctx.fill(); }
  }
  // stars at night
  const dk = darkness(h);
  if (dk > 0.6) { ctx.fillStyle = C.paper; for (let i = 0; i < 60; i++) { const x = hash(i, 1) * cw, y = hash(i, 2) * floorY * 0.7; ctx.globalAlpha = (dk - 0.6) * 2 * (0.4 + 0.6 * Math.abs(Math.sin(t * 0.002 + i))); ctx.fillRect(x, y, 2 * view.dpr, 2 * view.dpr); } ctx.globalAlpha = 1; }
  // clouds: flat shapes with ink
  ctx.fillStyle = mix(sky[2], '#ffffff', 0.15); ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.7;
  for (let i = 0; i < 4; i++) { const x = ((hash(i, 9) * cw * 1.4 + t * 0.012 * (1 + i * 0.3)) % (cw * 1.4)) - cw * 0.2, y = floorY * (0.18 + hash(i, 5) * 0.4), s = (40 + hash(i, 3) * 40) * view.zoom * 0.8;
    ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.28, 0, 0, 7); ctx.ellipse(x + s * 0.4, y - s * 0.18, s * 0.5, s * 0.22, 0, 0, 7); ctx.fill(); ctx.stroke(); }
  // mountains and skyline silhouettes
  const mt = mix('#7a9cc6', sky[1], 0.35), mt2 = mix('#5f9a62', sky[1], 0.15);
  const z = Math.max(0.8, view.zoom);
  for (const [col, off, hh, sc] of [[mt, 0, 150, 1], [mt2, 90, 100, 1.4]]) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, floorY);
    for (let x = 0; x <= cw + 40; x += 40) ctx.lineTo(x, floorY - (hh * (0.35 + 0.65 * Math.abs(Math.sin(x * 0.006 * sc + off + view.camX * 0.0004)))) * z * 0.6);
    ctx.lineTo(cw + 40, floorY); ctx.closePath(); ctx.fill(); ctx.lineWidth = ink * 0.8; ctx.strokeStyle = C.ink; ctx.stroke();
  }
  ctx.fillStyle = halftone(ctx, 0.25); ctx.fillRect(0, floorY - 60 * z, cw, 60 * z);
  return floorY;
}

// ---------- theme backdrops: drawn outside the map along its two back edges ----------
function drawBackdrop(ctx, view, w, TH, t) {
  if (!TH.backdrop || TH.backdrop === 'sea') return;
  const ink = view.ink, z = view.zoom, kind = TH.backdrop;
  const draw = (ax, ay, dx, dy, n) => {
    for (let i = -1; i < n; i++) {
      const u = i * 5 + 1, hh = hash(Math.round(ax + dx * u), Math.round(ay + dy * u), 17), px = ax + dx * u, py = ay + dy * u, off = -2 - hh * 2;
      const ox = dx ? 0 : off, oy = dx ? off : 0;                      // push outward from the map
      if (kind === 'peaks') {
        const ht = 70 + hh * 110, a = view.p(px, py, 0), b = view.p(px + dx * 7, py + dy * 7, 0), c = view.p(px + dx * 3.5 + ox, py + dy * 3.5 + oy, ht);
        ctx.fillStyle = mix('#8d93ab', '#6f6a8a', hh); ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 1.4; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...c); ctx.lineTo(...b); ctx.closePath(); ctx.fill(); ctx.stroke();
        const k = 0.72, sa = [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k], sb = [b[0] + (c[0] - b[0]) * k, b[1] + (c[1] - b[1]) * k];
        ctx.fillStyle = C.paper; ctx.beginPath(); ctx.moveTo(...sa); ctx.lineTo(...c); ctx.lineTo(...sb); ctx.lineTo(sb[0] - 3 * z, sb[1] + 3 * z); ctx.lineTo((sa[0] + sb[0]) / 2, sa[1] + 5 * z); ctx.lineTo(sa[0] + 3 * z, sa[1] + 3 * z); ctx.closePath(); ctx.fill();
      } else if (kind === 'dunes') {
        const ht = 22 + hh * 26, a = view.p(px, py, 0), b = view.p(px + dx * 8, py + dy * 8, 0), c = view.p(px + dx * 4 + ox * 0.5, py + dy * 4 + oy * 0.5, ht);
        ctx.fillStyle = mix('#e8c68a', '#d6a766', hh); ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 1.2; ctx.beginPath(); ctx.moveTo(...a); ctx.quadraticCurveTo(c[0] - 6 * z, c[1] - 4 * z, c[0], c[1]); ctx.quadraticCurveTo(c[0] + 8 * z, c[1] + 3 * z, b[0], b[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (kind === 'stacks' && i % 2 === 0) {
        const ht = 60 + hh * 50, a = view.p(px + ox * 0.5, py + oy * 0.5, 0), c = view.p(px + ox * 0.5, py + oy * 0.5, ht);
        ctx.strokeStyle = C.ink; ctx.lineWidth = 7 * z + ink * 2; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...c); ctx.stroke();
        ctx.strokeStyle = '#a2584a'; ctx.lineWidth = 7 * z; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...c); ctx.stroke();
        ctx.strokeStyle = '#f0e6d2'; ctx.lineWidth = 2 * z; ctx.beginPath(); ctx.moveTo(c[0], c[1] + 6 * z); ctx.lineTo(c[0], c[1] + 12 * z); ctx.stroke();
        for (let k = 0; k < 4; k++) { const ph = ((t * 0.00025 + hh + k * 0.25) % 1), r = (5 + ph * 11) * z; ctx.fillStyle = `rgba(150,140,160,${(0.55 * (1 - ph)).toFixed(2)})`; ctx.beginPath(); ctx.arc(c[0] + ph * 14 * z, c[1] - ph * 40 * z, r, 0, 7); ctx.fill(); }
      }
    }
  };
  draw(0, 0, 1, 0, Math.ceil(w.W / 5) + 1);          // along the back-left edge (y = 0)
  draw(0, 0, 0, 1, Math.ceil(w.H / 5) + 1);          // along the back-right edge (x = 0)
}

// ---------- ground ----------
const tileCls = t => (t === T.ROAD || t === T.BRIDGE ? 1 : t === T.WATER ? 2 : 0);
export function drawGround(ctx, view, sim, t, cull) {
  const w = sim.world, ink = view.ink, W = w.W, H = w.H, TH = themeOf(w);
  drawBackdrop(ctx, view, w, TH, t);
  // earth slab (the "miniature" edge)
  const slab = 26 * view.zoom, sl = [view.p(0, H), view.p(W, H), [view.p(W, H)[0], view.p(W, H)[1] + slab], [view.p(0, H)[0], view.p(0, H)[1] + slab]];
  poly(ctx, sl, TH.slab[0], view);
  const sr = [view.p(W, H), view.p(W, 0), [view.p(W, 0)[0], view.p(W, 0)[1] + slab], [view.p(W, H)[0], view.p(W, H)[1] + slab]];
  poly(ctx, sr, TH.slab[1], view);
  ctx.strokeStyle = TH.slab[2]; ctx.lineWidth = ink * 0.6; for (const f of [0.4, 0.7]) { ctx.beginPath(); ctx.moveTo(sl[0][0], sl[0][1] + slab * f); ctx.lineTo(sl[1][0], sl[1][1] + slab * f); ctx.lineTo(sr[1][0], sr[1][1] + slab * f); ctx.stroke(); }
  // only the tiles on screen: a metropolis has 11,000 of them
  let gx0 = 1e9, gx1 = -1e9, gy0 = 1e9, gy1 = -1e9; const cwid = ctx.canvas.width, chei = ctx.canvas.height;
  for (const [qx, qy] of [[0, 0], [cwid, 0], [0, chei + 200], [cwid, chei + 200]]) { const [wx, wy] = view.inv(qx, qy); gx0 = Math.min(gx0, wx); gx1 = Math.max(gx1, wx); gy0 = Math.min(gy0, wy); gy1 = Math.max(gy1, wy); }
  const X0 = Math.max(0, Math.floor(gx0) - 2), X1 = Math.min(W - 1, Math.ceil(gx1) + 2), Y0 = Math.max(0, Math.floor(gy0) - 2), Y1 = Math.min(H - 1, Math.ceil(gy1) + 2);
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    const tt = w.tiles[y * W + x], a = view.p(x, y), b = view.p(x + 1, y), c = view.p(x + 1, y + 1), d = view.p(x, y + 1);
    if (cull(a, b, c, d)) continue;
    let col;
    switch (tt) {
      case T.WATER: col = TH.water; break;
      case T.SAND: col = hash(x, y, 3) > 0.7 ? shade(TH.sand, -0.06) : TH.sand; break;
      case T.ROAD: col = TH.road || C.road; break;
      case T.BRIDGE: col = C.bridge; break;
      case T.PLAZA: col = C.plaza[(x + y) & 1]; break;
      case T.WALK: col = C.walk[(x * 3 + y) % 7 === 0 ? 1 : 0]; break;
      case T.PARK: col = C.park; break;
      case T.BLDG: col = C.walk[0]; break;
      default: col = TH.fields ? TH.fields[(Math.floor(x / 5) * 3 + Math.floor(y / 4) * 7 + (hash(Math.floor(x / 5), Math.floor(y / 4), 6) > 0.5 ? 1 : 0)) % TH.fields.length] : TH.ground[hash(x, y) > 0.55 ? 1 : 0];
    }
    ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.lineTo(...d); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    if (tt === T.WATER) {
      ctx.strokeStyle = TH.waterHi; ctx.lineWidth = ink * 0.8; ctx.lineCap = 'round';
      for (let k = 0; k < 2; k++) { const u = hash(x, y, k + 1), v = hash(y, x, k + 3), ph = Math.sin(t * 0.0016 + u * 9 + x * 0.7), p0 = view.p(x + 0.15 + u * 0.4 + ph * 0.08, y + 0.2 + v * 0.5); ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.quadraticCurveTo(p0[0] + 5 * view.zoom, p0[1] - 3 * view.zoom, p0[0] + 10 * view.zoom, p0[1]); ctx.stroke(); }
    } else if (tt === T.GRASS || tt === T.PARK) {
      ctx.strokeStyle = TH.tuft; ctx.lineWidth = ink * 0.6; ctx.lineCap = 'round';
      for (let k = 0; k < 2; k++) { const p0 = view.p(x + hash(x, y, k + 7), y + hash(y, x, k + 11)); ctx.beginPath(); ctx.moveTo(p0[0] - 2 * view.zoom, p0[1]); ctx.lineTo(p0[0], p0[1] - 4 * view.zoom); ctx.lineTo(p0[0] + 2 * view.zoom, p0[1]); ctx.stroke(); }
      if (hash(x, y, 5) < 0.18) { const p0 = view.p(x + hash(x, y, 2), y + hash(x, y, 4)); ctx.fillStyle = hash(x, y, 8) < 0.5 ? '#e09e4d' : '#bb4d24'; ctx.beginPath(); ctx.moveTo(p0[0], p0[1] - 2 * view.zoom); ctx.lineTo(p0[0] + 2.5 * view.zoom, p0[1]); ctx.lineTo(p0[0], p0[1] + 2 * view.zoom); ctx.lineTo(p0[0] - 2.5 * view.zoom, p0[1]); ctx.fill(); }
    } else if (tt === T.WALK || tt === T.PLAZA) {
      ctx.strokeStyle = shade(col, -0.18); ctx.lineWidth = ink * 0.5; ctx.beginPath(); ctx.moveTo(...b); ctx.lineTo(...c); ctx.moveTo(...d); ctx.lineTo(...c); ctx.stroke();
      if (hash(x, y, 5) < 0.1) { const p0 = view.p(x + hash(x, y, 2), y + hash(x, y, 4)); ctx.fillStyle = '#bb4d24'; ctx.beginPath(); ctx.moveTo(p0[0], p0[1] - 2 * view.zoom); ctx.lineTo(p0[0] + 2.5 * view.zoom, p0[1]); ctx.lineTo(p0[0], p0[1] + 2 * view.zoom); ctx.lineTo(p0[0] - 2.5 * view.zoom, p0[1]); ctx.fill(); }
    } else if (tt === T.BRIDGE) {
      ctx.strokeStyle = shade(col, -0.35); ctx.lineWidth = ink * 0.6; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...c); ctx.stroke();
    }
    // ink curb where road/water meets something else
    const cl = tileCls(tt);
    if (cl) {
      ctx.strokeStyle = C.ink; ctx.lineWidth = ink; ctx.lineCap = 'round';
      const nb = (dx, dy) => (x + dx < 0 || y + dy < 0 || x + dx >= W || y + dy >= H) ? cl : tileCls(w.tiles[(y + dy) * W + x + dx]);
      ctx.beginPath();
      if (nb(1, 0) !== cl) { ctx.moveTo(...b); ctx.lineTo(...c); } if (nb(0, 1) !== cl) { ctx.moveTo(...d); ctx.lineTo(...c); }
      if (nb(-1, 0) !== cl) { ctx.moveTo(...a); ctx.lineTo(...d); } if (nb(0, -1) !== cl) { ctx.moveTo(...a); ctx.lineTo(...b); }
      ctx.stroke();
    }
  }
  // lane marks between intersections, then zebra crossings at every intersection (both come from the generator)
  ctx.strokeStyle = C.paper; ctx.lineWidth = ink * 0.9; ctx.setLineDash([6 * view.zoom, 7 * view.zoom]); ctx.lineCap = 'butt';
  for (const [x1, y1, x2, y2] of w.marks) { const p = view.p(x1, y1), q = view.p(x2, y2); if (cull(p, q, p, q)) continue; ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke(); }
  ctx.setLineDash([]); ctx.lineWidth = ink * 1.1;
  for (const c of w.crosswalks) {
    for (let s = 0.1; s < 2; s += 0.24) {
      const a = c.o === 'v' ? view.p(c.x + 0.15, c.y + s) : view.p(c.x + s, c.y + 0.15), b = c.o === 'v' ? view.p(c.x + 0.85, c.y + s) : view.p(c.x + s, c.y + 0.85);
      if (cull(a, b, a, b)) continue; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
    }
  }
}

// ---------- shadows (halftone, cast to the lower right) ----------
export function drawShadows(ctx, view, sim) {
  for (const b of sim.world.bldgs) {
    const L = b.kind === 'light' ? 3.5 : Math.min(4.5, b.floors * 0.55 + 0.3), x1 = b.x + b.w, y1 = b.y, y2 = b.y + b.h;
    wpoly(ctx, view, [[x1, y1, 0], [x1 + L, y1 + L * 0.28, 0], [x1 + L, y2 + L * 0.28, 0], [x1, y2, 0]], 'rgba(60,40,80,0.22)', { ink: false });
  }
  for (const tr of sim.world.trees) { const p = view.p(tr.x + 0.95, tr.y + 0.75), r = 14 * tr.r * view.zoom; ctx.fillStyle = 'rgba(60,40,80,0.2)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], r, r * 0.45, 0, 0, 7); ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = halftone(ctx, 0.4); ctx.fillRect(p[0] - r, p[1] - r, r * 2, r * 2); ctx.restore(); }
}

// ---------- buildings ----------
function fq(view, b, side, u, v, w, h) { // face-local rect -> screen quad
  const g = (uu, vv) => side === 'L' ? view.p(b.x + uu / 32, b.y + b.h, vv) : view.p(b.x + b.w, b.y + uu / 32, vv);
  return [g(u, v), g(u + w, v), g(u + w, v + h), g(u, v + h)];
}
function win(ctx, view, env, b, side, u, v, w, h, lit, o = {}) {
  const q = fq(view, b, side, u, v, w, h);
  const glass = o.glass || mix(C.slate, env.sky[1], 0.35);
  if (view.lod) { poly(ctx, q, lit ? '#f7b24a' : glass, view, { lw: 0.5 }); if (lit) env.glows.push(q); return; }
  poly(ctx, q, lit ? '#f7b24a' : glass, view, { lw: 0.8 });
  if (!lit) { const m = (a, c, t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]; ctx.strokeStyle = 'rgba(251,220,178,0.5)'; ctx.lineWidth = view.ink * 0.6; ctx.beginPath(); const a = m(q[0], q[3], 0.2), c = m(q[1], q[2], 0.2); ctx.moveTo(...m(q[0], q[1], 0.15)); ctx.lineTo(...m(q[0], q[3], 0.7)); ctx.stroke(); }
  // mullion
  ctx.strokeStyle = C.ink; ctx.lineWidth = view.ink * 0.6; ctx.beginPath(); const mid = (p, q2) => [(p[0] + q2[0]) / 2, (p[1] + q2[1]) / 2]; ctx.moveTo(...mid(q[0], q[3])); ctx.lineTo(...mid(q[1], q[2])); ctx.moveTo(...mid(q[0], q[1])); ctx.lineTo(...mid(q[3], q[2])); ctx.stroke();
  if (lit) env.glows.push(q);
  if (o.sill) { const s = fq(view, b, side, u - 2, v - 2, w + 4, 2); poly(ctx, s, o.sill, view, { lw: 0.7 }); }
  if (o.shutters) { for (const [uu, c] of [[u - 4, o.shutters], [u + w, o.shutters]]) poly(ctx, fq(view, b, side, uu, v, 4, h), c, view, { lw: 0.7 }); }
}

// A building whose door faces +x (the right-hand face) is drawn by the same code with the building and the view transposed: the facade lands on the right face.
// A building whose door faces away from the camera is drawn as a plain facade (windows where the door would be).
function drawFire(ctx, view, b, t) {
  const k = view.zoom, top = b.floors * 30 + 4, n = Math.max(3, Math.min(7, Math.round(b.w * 1.2)));
  ctx.save(); ctx.lineJoin = 'round'; ctx.strokeStyle = '#2a1a21'; ctx.lineWidth = Math.max(1.4, view.ink * 0.8);
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n, [x, y] = view.p(b.x + b.w * f, b.y + b.h * (0.3 + 0.4 * ((i * 37) % 10) / 10), top), a = (26 + 11 * Math.sin(t * 0.012 + i * 2.1)) * k, w = (9 + 3 * Math.sin(t * 0.017 + i)) * k;
    for (const [s, col] of [[1, '#e0502a'], [0.62, '#f6c91c']]) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - w * s, y); ctx.quadraticCurveTo(x - w * s * 0.9, y - a * s * 0.6, x + Math.sin(t * 0.01 + i) * 2 * k, y - a * s); ctx.quadraticCurveTo(x + w * s * 0.9, y - a * s * 0.6, x + w * s, y); ctx.closePath(); if (s === 1) { ctx.fill(); ctx.stroke(); } else ctx.fill(); }
  }
  ctx.fillStyle = 'rgba(70,64,72,.55)'; for (let i = 0; i < 4; i++) { const [x, y] = view.p(b.x + b.w / 2, b.y + b.h / 2, top + 24 + i * 12); ctx.beginPath(); ctx.arc(x + Math.sin(t * 0.002 + i) * 8 * k, y - ((t * 0.02 + i * 14) % 40) * k * 0.4, (6 + i * 2) * k, 0, 7); ctx.fill(); }
  ctx.restore();
}
export function drawBuilding(ctx, view, sim, env, b) {
  if (b.fire && !b.fire.out) { drawBuildingBase(ctx, view, sim, env, b); return drawFire(ctx, view, b, env.t || 0); }
  return drawBuildingBase(ctx, view, sim, env, b);
}
function drawBuildingBase(ctx, view, sim, env, b) {
  if (b.kind === 'light') return drawLighthouse(ctx, view, sim, env, b);
  const side = b.side || 'S';
  if (side === 'E') {
    const tb = { ...b, x: b.y, y: b.x, w: b.h, h: b.w, door: { x: b.door.y, y: b.door.x }, front: { x: b.front.y, y: b.front.x } };
    const tv = Object.create(view); tv.p = (x, y, z = 0) => view.p(y, x, z); tv.flip = true;
    return drawBuildingCore(ctx, tv, sim, env, tb, {});
  }
  return drawBuildingCore(ctx, view, sim, env, b, { noDoor: side === 'N' || side === 'W' });
}
function drawBuildingCore(ctx, view, sim, env, b, opts = {}) {
  if (b.kind === 'tower' || b.kind === 'hotel' || b.kind === 'bank') return drawTower(ctx, view, sim, env, b, opts, drawSign);
  const ink = view.ink, k = sim.kinds[b.kind], occ = env.occ.get(b.id) || 0, dk = env.dark;
  const G = b.kind === 'light' ? 0 : 36; // ground floor height
  const Hh = b.kind === 'light' ? 150 : b.kind === 'diner' ? 40 : b.kind === 'market' ? 44 : G + (b.floors - 1) * FL;
  const wallL = view.flip ? shade(b.wall, -0.22) : b.wall, wallR = view.flip ? b.wall : shade(b.wall, -0.22);
  const x0 = b.x, y0 = b.y, x1 = b.x + b.w, y1 = b.y + b.h;
  const p = (x, y, z) => view.p(x, y, z);
  // faces
  const Lq = [p(x0, y1, 0), p(x1, y1, 0), p(x1, y1, Hh), p(x0, y1, Hh)], Rq = [p(x1, y0, 0), p(x1, y1, 0), p(x1, y1, Hh), p(x1, y0, Hh)];
  poly(ctx, Lq, wallL, view); poly(ctx, Rq, wallR, view);
  // brick courses (flat marks, no noise)
  ctx.lineWidth = ink * 0.4; ctx.strokeStyle = shade(wallL, -0.12);
  if (!view.lod) for (let v = 5; v < Hh - 2; v += 6) { const a = p(x0, y1, v), c = p(x1, y1, v); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...c); ctx.stroke(); }
  ctx.strokeStyle = shade(wallR, -0.12);
  if (!view.lod) for (let v = 5; v < Hh - 2; v += 6) { const a = p(x1, y0, v), c = p(x1, y1, v); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...c); ctx.stroke(); }
  // base band
  poly(ctx, fq(view, b, 'L', 0, 0, b.w * 32, 4), shade(b.wall, -0.35), view, { lw: 0.6 }); poly(ctx, fq(view, b, 'R', 0, 0, b.h * 32, 4), shade(b.wall, -0.5), view, { lw: 0.6 });
  const shop = k.sign && !opts.noDoor, Wl = b.w * 32, Wr = b.h * 32;
  const dx = (b.door.x - b.x) * 32;
  // upper windows
  const lit = (f, c, s) => dk > 0.25 && hash(b.seed, f * 7 + c, s) < (0.16 + 0.4 * Math.min(1, occ / 3)) * Math.min(1, dk * 1.4);
  for (let f = shop ? 1 : 0; f < b.floors; f++) {
    const v = f === 0 ? 12 : G + (f - 1) * FL + 9;
    if (view.lod && b.floors >= 5 && f > 0) {   // zoomed out: a glass strip per floor and only the lit panes
      const gcol = mix(C.slate, env.sky[1], 0.35); poly(ctx, fq(view, b, 'L', 3, v, Wl - 6, 16), gcol, view, { lw: 0.4 }); poly(ctx, fq(view, b, 'R', 3, v, Wr - 6, 16), shade(gcol, -0.2), view, { lw: 0.4 });
      for (let c = 0; c < b.w * 2; c++) if (lit(f, c, 1)) poly(ctx, fq(view, b, 'L', c * 16 + 4, v + 2, 8, 12), '#f7b24a', view, { ink: false });
      continue;
    }
    if (f === 0 && !shop) { // ground floor of houses: door and windows
      for (let c = 0; c < b.w; c++) { if (!opts.noDoor && c === b.door.x - b.x) continue; win(ctx, view, env, b, 'L', c * 32 + 7, v + 4, 18, 18, lit(0, c, 1), { sill: b.accent, shutters: b.accent2 }); }
    } else if (b.kind === 'apts') {
      for (let c = 0; c < b.w * 2; c++) win(ctx, view, env, b, 'L', c * 16 + 3, v, 10, 16, lit(f, c, 1), { sill: shade(b.wall, 0.25) });
    } else {
      for (let c = 0; c < b.w; c++) win(ctx, view, env, b, 'L', c * 32 + 7, v, 18, 17, lit(f, c, 2), { sill: b.accent, shutters: k.home ? b.accent2 : null });
    }
    const nr = Math.max(1, Math.floor(b.h)); for (let c = 0; c < nr; c++) if (f > 0 || shop) win(ctx, view, env, b, 'R', c * 32 + 9, v, 14, 16, lit(f, c, 3), { sill: shade(b.wall, 0.1) }); else if (c % 2 === 0) win(ctx, view, env, b, 'R', c * 32 + 9, v + 4, 14, 16, lit(0, c, 3));
  }
  if (!opts.noDoor) {
  // storefront / door
  const doorQ = fq(view, b, 'L', dx + 7, 0, 18, 27);
  if (shop || b.kind === 'apts') {
    // shop windows either side of the door
    for (let c = 0; c < b.w; c++) { if (c === b.door.x - b.x) continue; win(ctx, view, env, b, 'L', c * 32 + 3, 6, 26, 22, k.hours && dk > 0.2 && sim.t != null && env.open.get(b.id), { glass: mix('#3c2a3a', env.sky[2], 0.25) }); }
  }
  poly(ctx, doorQ, mix('#3a2018', b.accent, 0.25), view, { lw: 0.9 });
  ctx.fillStyle = C.paper; const kb = view.p(b.door.x + 0.68, b.y + b.h, 13); ctx.beginPath(); ctx.arc(kb[0], kb[1], 1.4 * view.zoom, 0, 7); ctx.fill();
  box(ctx, view, b.door.x + 0.1, b.y + b.h, 0.8, 0.28, 4, 0, { top: C.walk[0], l: C.walk[1], r: shade(C.walk[1], -0.25) }, { lw: 0.7 });
  }
  // cornice
  poly(ctx, fq(view, b, 'L', -2, Hh - 4, Wl + 4, 5), b.accent, view, { lw: 0.8 }); poly(ctx, fq(view, b, 'R', -2, Hh - 4, Wr + 2, 5), shade(b.accent, -0.3), view, { lw: 0.8, ht: 0.3 });
  // awning and sign on shops
  if (shop && b.kind !== 'ledger' && b.kind !== 'hall' && b.kind !== 'police' && b.kind !== 'clinic' && b.kind !== 'school' && b.kind !== 'mill') {
    const n = b.w * 3, sc = b.kind === 'books' ? ['#3d6b64', C.paper] : b.kind === 'market' ? ['#3d6b64', '#e0b24a'] : b.kind === 'bar' ? ['#5b2a46', '#e09e4d'] : [C.accent, C.paper];
    for (let i = 0; i < n; i++) wpoly(ctx, view, [[x0 + b.w * i / n, y1 + 0.02, 34], [x0 + b.w * (i + 1) / n, y1 + 0.02, 34], [x0 + b.w * (i + 1) / n, y1 + 0.42, 25], [x0 + b.w * i / n, y1 + 0.42, 25]], sc[i & 1], { lw: 0.7 });
    wpoly(ctx, view, [[x0, y1 + 0.42, 25], [x0 + b.w, y1 + 0.42, 25], [x0 + b.w, y1 + 0.42, 22], [x0, y1 + 0.42, 22]], mix(sc[0], '#000', 0.25), { lw: 0.6 });
  }
  if (shop && b.kind !== 'hall' && b.kind !== 'school') drawSign(ctx, view, env, b, k, Hh, Wl, dk);
  if (b.kind === 'hall' && !opts.noDoor) drawHallFront(ctx, view, env, b, Hh, Wl);
  if (b.kind === 'apts' && !opts.noDoor) { ctx.fillStyle = C.paper; const lp = view.p(b.door.x + 0.1, b.y + b.h, 33); ctx.font = `bold ${7 * view.zoom}px Arial`; ctx.fillStyle = C.paper; ctx.fillText('3B', lp[0] - 3, lp[1]); }
  // roof
  drawRoof(ctx, view, sim, env, b, Hh);
}

function drawSign(ctx, view, env, b, k, Hh, Wl, dk) {
  const neon = b.kind === 'diner' || b.kind === 'bar';
  const vSign = b.kind === 'diner' || b.kind === 'market' ? 29 : 34;
  const sh = Hh - vSign - 4 < 8 ? 8 : Math.min(14, Hh - vSign - 3);
  const q = fq(view, b, 'L', 6, vSign + 1, Wl - 12, Math.max(10, sh));
  const word = k.sign, lines = word.length > 9 ? word.split(' ') : [word];
  poly(ctx, q, neon ? '#2a1626' : mix(b.accent, '#2a1626', 0.55), view, { lw: 0.9 });
  const lw = view.ink / view.zoom;
  onFace(ctx, view, 'L', b.x, b.y + b.h, 0, (lw0, mir) => {
    const sg = mir ? -1 : 1;
    ctx.save(); ctx.scale(sg, -1); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const fs = lines.length > 1 ? 6.6 : Math.min(10, (Wl - 14) / (word.length * 0.62));
    ctx.font = `900 ${fs}px "Arial Black", Impact, sans-serif`; ctx.lineJoin = 'round';
    lines.forEach((ln, i) => { const y = -(vSign + 1 + Math.max(10, sh) / 2) + (i - (lines.length - 1) / 2) * (fs + 0.8); ctx.lineWidth = lw * 1.3; ctx.strokeStyle = C.ink; ctx.strokeText(ln, sg * Wl / 2, y); ctx.fillStyle = neon ? (b.kind === 'bar' ? '#ffb15a' : '#ff6a4a') : C.paper; ctx.fillText(ln, sg * Wl / 2, y); });
    ctx.restore();
  });
  if (neon && dk > 0.2) env.glows.push(q);
}

function drawHallFront(ctx, view, env, b, Hh, Wl) {
  // columns, pediment steps and a clock tower
  const n = 4; for (let i = 0; i < n; i++) { const u = 18 + i * ((Wl - 52) / (n - 1)); poly(ctx, fq(view, b, 'L', u, 4, 8, Hh - 12), mix(C.paper, b.wall, 0.4), view, { lw: 0.8 }); poly(ctx, fq(view, b, 'L', u - 2, Hh - 12, 12, 4), C.paper, view, { lw: 0.6 }); }
  const dx = (b.door.x - b.x) * 32; poly(ctx, fq(view, b, 'L', dx + 2, 0, 28, 30), '#3a2018', view, { lw: 0.9 });
  for (let s = 0; s < 3; s++) box(ctx, view, b.x + 1.6 - s * 0.05, b.y + b.h + s * 0.2, b.w - 3.2 + s * 0.1, 0.2, 3, s * 3, { top: C.walk[0], l: C.walk[1], r: C.walk[1] }, { lw: 0.6 });
}

function drawRoof(ctx, view, sim, env, b, Hh) {
  const x0 = b.x, y0 = b.y, x1 = b.x + b.w, y1 = b.y + b.h, p = (x, y, z) => view.p(x, y, z), ink = view.ink;
  const roofCol = mix(b.accent, '#8a2a2a', 0.45);
  if (b.roof === 'gable' && b.kind !== 'hall' && b.kind !== 'mill') {
    const rise = 24, ym = (y0 + y1) / 2;
    wpoly(ctx, view, [[x1, y0, Hh], [x1, y1, Hh], [x1, ym, Hh + rise]], shade(b.wall, -0.3), { ht: 0.4 });
    wpoly(ctx, view, [[x0, y1, Hh], [x1, y1, Hh], [x1, ym, Hh + rise], [x0, ym, Hh + rise]], roofCol);
    ctx.strokeStyle = shade(roofCol, -0.3); ctx.lineWidth = ink * 0.5; for (let f = 0.25; f < 1; f += 0.25) { const a = p(x0, y1 + (ym - y1) * f, Hh + rise * f), c = p(x1, y1 + (ym - y1) * f, Hh + rise * f); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...c); ctx.stroke(); }
    wpoly(ctx, view, [[x0, ym, Hh + rise], [x1, ym, Hh + rise], [x1 + 0.02, ym, Hh + rise + 0], [x0, ym, Hh + rise]], null, { lw: 1.3 });
    // chimney
    box(ctx, view, x0 + 0.6, ym - 0.55, 0.5, 0.5, 16, Hh + 12, { top: '#2a1a21', l: '#8a4b3a', r: '#5a2a2a' }, { lw: 0.8 });
    return;
  }
  if (b.kind === 'mill') return drawMillRoof(ctx, view, sim, env, b, Hh);
  // flat roof with parapet
  wpoly(ctx, view, [[x0, y0, Hh], [x1, y0, Hh], [x1, y1, Hh], [x0, y1, Hh]], C.paper, { lw: 1.3 });
  wpoly(ctx, view, [[x0 + .1, y0 + .1, Hh], [x1 - .1, y0 + .1, Hh], [x1 - .1, y1 - .1, Hh], [x0 + .1, y1 - .1, Hh]], mix(['#9fb6d8', '#c8b0d8', '#e8b8a0', '#a8d0b8', '#d8c890', '#b8b8c8', '#9ad0d8'][Math.floor(hash(b.seed, 7) * 7)], b.accent, 0.08), { lw: 0.6 });
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = ink * 0.5; ctx.beginPath();
  for (let xx = x0 + 0.3; xx < x1 - 0.1; xx += 0.25) { ctx.moveTo(...p(xx, y0 + .1, Hh)); ctx.lineTo(...p(xx, y1 - .1, Hh)); } ctx.stroke();
  const nUnits = 1 + Math.floor(hash(b.seed, 1) * 3);
  for (let i = 0; i < nUnits; i++) {
    const rx = x0 + 0.35 + hash(b.seed, i + 5) * Math.max(0.1, b.w - 1.3), ry = y0 + 0.3 + hash(b.seed, i + 9) * Math.max(0.1, b.h - 1.1);
    if (hash(b.seed, i + 20) < 0.55) box(ctx, view, rx, ry, 0.55, 0.45, 8, Hh, { top: '#c9c0bc', l: '#9a8e92', r: '#6e6470' }, { lw: 0.7 });
    else box(ctx, view, rx, ry, 0.3, 0.3, 14, Hh, { top: '#2a1a21', l: '#8a4b3a', r: '#5a2a2a' }, { lw: 0.7 });
  }
  if (b.kind === 'hall') {
    const cx = (x0 + x1) / 2 - 0.9, cy = y0 + 0.9;
    box(ctx, view, cx, cy, 1.8, 1.8, 62, Hh, { top: shade(b.wall, 0.1), l: b.wall, r: shade(b.wall, -0.3) }, { lw: 1.1 });
    // clock faces
    for (const [side, ox, oy] of [['L', cx, cy + 1.8], ['R', cx + 1.8, cy]]) onFace(ctx, view, side, ox, oy, Hh + 36, (lw, mir) => { const sg = mir ? -1 : 1; const u = 28.8; ctx.fillStyle = C.paper; ctx.strokeStyle = C.ink; ctx.lineWidth = lw * 1.2; ctx.beginPath(); ctx.arc(u, 0, 12, 0, 7); ctx.fill(); ctx.stroke(); const ang = (sim.t / 60 % 12) / 12 * 6.283 - 1.57, am = (sim.t % 60) / 60 * 6.283 - 1.57; ctx.lineWidth = lw * 1.4; ctx.beginPath(); ctx.moveTo(u, 0); ctx.lineTo(u + sg * Math.cos(ang) * 7, -Math.sin(ang) * 7); ctx.moveTo(u, 0); ctx.lineTo(u + sg * Math.cos(am) * 10, -Math.sin(am) * 10); ctx.stroke(); });
    const apex = [(cx + 0.9), (cy + 0.9)]; const t0 = Hh + 62;
    wpoly(ctx, view, [[cx - .1, cy + 1.9, t0], [cx + 1.9, cy + 1.9, t0], [apex[0], apex[1], t0 + 34]], C.slate);
    wpoly(ctx, view, [[cx + 1.9, cy - .1, t0], [cx + 1.9, cy + 1.9, t0], [apex[0], apex[1], t0 + 34]], shade(C.slate, -0.35), { ht: 0.4 });
    ctx.strokeStyle = C.ink; ctx.lineWidth = ink; const a = p(apex[0], apex[1], t0 + 34), c = p(apex[0], apex[1], t0 + 48); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...c); ctx.stroke();
  }
  if (b.kind === 'ledger') { box(ctx, view, x0 + 0.3, y0 + 0.4, 0.5, 0.4, 14, Hh, { top: C.paper, l: C.accent, r: shade(C.accent, -0.3) }, { lw: 0.7 }); }
}
function drawMillRoof(ctx, view, sim, env, b, Hh) {
  const x0 = b.x, y0 = b.y, x1 = b.x + b.w, y1 = b.y + b.h, ink = view.ink;
  wpoly(ctx, view, [[x0, y0, Hh], [x1, y0, Hh], [x1, y1, Hh], [x0, y1, Hh]], '#4a4452', { lw: 1.1 });
  for (let i = 0; i < b.w; i++) {
    const xa = x0 + i, ym = y0 + 0.3;
    wpoly(ctx, view, [[xa, y1, Hh], [xa + 1, y1, Hh], [xa + 1, y1, Hh + 16], [xa, y1, Hh]], shade(b.wall, 0.1), { lw: 0.7 });
    wpoly(ctx, view, [[xa, y1, Hh], [xa, y0, Hh + 16], [xa + 1, y0, Hh + 16], [xa + 1, y1, Hh]], '#6a6a78', { lw: 0.7 });
  }
  for (const [cx, cy, hh] of [[x0 + 0.4, y0 + 0.4, 70], [x0 + 1.5, y0 + 0.6, 54]]) {
    box(ctx, view, cx, cy, 0.6, 0.6, hh, Hh, { top: '#2a1a21', l: '#9a5040', r: '#5f2f30' }, { lw: 0.9 });
    for (let i = 0; i < 3; i++) { const pr = view.p(cx + 0.3, cy + 0.3, Hh + hh + 10 + i * 14 + ((sim.t * 0.5 + i * 7) % 14)), s = (6 + i * 3.5) * view.zoom; ctx.fillStyle = `rgba(210,190,200,${0.8 - i * 0.2})`; ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.6; ctx.beginPath(); ctx.arc(pr[0] + i * 4 * view.zoom, pr[1], s, 0, 7); ctx.fill(); ctx.stroke(); }
  }
  // water tower
  const tx = x1 - 0.8, ty = y0 + 0.8; for (const [dx, dy] of [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]]) { ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 1.1; const a = view.p(tx + dx, ty + dy, Hh), c = view.p(tx + dx, ty + dy, Hh + 30); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...c); ctx.stroke(); }
  box(ctx, view, tx - 0.1, ty - 0.1, 0.8, 0.8, 18, Hh + 30, { top: '#d0b2a8', l: '#a1503a', r: '#6e3a30' }, { lw: 0.9 });
}
function drawLighthouse(ctx, view, sim, env, b) {
  const x = b.x + 0.5, y = b.y + 0.5, ink = view.ink, dk = env.dark, water = sim.world.water;
  if (water === 'meadow') { // a squat brick beacon, not a coastal tower on dry land
    const [gx, gy] = view.p(x, y, 0), z = view.zoom;
    poly(ctx, [[gx - 13 * z, gy], [gx - 10 * z, gy - 54 * z], [gx + 10 * z, gy - 54 * z], [gx + 13 * z, gy]], '#c1442a', view, { lw: 1 });
    ctx.fillStyle = '#f6c91c'; ctx.fillRect(gx - 7 * z, gy - 72 * z, 14 * z, 18 * z); ctx.strokeStyle = C.ink; ctx.lineWidth = ink; ctx.strokeRect(gx - 7 * z, gy - 72 * z, 14 * z, 18 * z);
    ctx.beginPath(); ctx.moveTo(gx, gy - 72 * z); ctx.lineTo(gx, gy - 96 * z); ctx.stroke(); poly(ctx, [[gx, gy - 96 * z], [gx + 16 * z, gy - 91 * z], [gx, gy - 86 * z]], '#3a78c8', view, { lw: 0.7 });
    if (dk > 0.25) env.beacons.push({ p: [gx, gy - 63 * z], r: 55 * z }); return;
  }
  const stripes = water === 'canal' ? ['#b8c4d8', '#3a78c8'] : water === 'lake' ? ['#e8e0c8', '#3fa59a'] : water === 'delta' || water === 'fork' ? ['#f2e0c0', '#bb4d24'] : [C.paper, '#c1442a'];
  const segs = 5, H0 = 120;
  for (let i = 0; i < segs; i++) {
    const z0 = i * H0 / segs, z1 = (i + 1) * H0 / segs, r0 = 0.62 - i * 0.07, r1 = 0.62 - (i + 1) * 0.07, col = stripes[i % 2];
    const a = view.p(x, y, z0), b0 = view.p(x, y, z1), w0 = r0 * 32 * view.zoom * 1.3, w1 = r1 * 32 * view.zoom * 1.3;
    ctx.beginPath(); ctx.moveTo(a[0] - w0, a[1]); ctx.lineTo(a[0] + w0, a[1]); ctx.lineTo(b0[0] + w1, b0[1]); ctx.lineTo(b0[0] - w1, b0[1]); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = shade(col, -0.35); ctx.fillRect(a[0], a[1] - 200, 100, 400); ctx.fillStyle = halftone(ctx, 0.4); ctx.fillRect(a[0], a[1] - 200, 100, 400); ctx.restore();
    ctx.lineWidth = ink; ctx.strokeStyle = C.ink; ctx.beginPath(); ctx.moveTo(a[0] - w0, a[1]); ctx.lineTo(a[0] + w0, a[1]); ctx.lineTo(b0[0] + w1, b0[1]); ctx.lineTo(b0[0] - w1, b0[1]); ctx.closePath(); ctx.stroke();
  }
  const top = view.p(x, y, H0), r = 15 * view.zoom;
  ctx.fillStyle = '#2a1a21'; ctx.fillRect(top[0] - r * 1.4, top[1] - 2 * view.zoom, r * 2.8, 5 * view.zoom); ctx.strokeStyle = C.ink; ctx.lineWidth = ink; ctx.strokeRect(top[0] - r * 1.4, top[1] - 2 * view.zoom, r * 2.8, 5 * view.zoom);
  ctx.fillStyle = dk > 0.2 ? '#ffd27a' : '#e09e4d'; ctx.fillRect(top[0] - r * 0.7, top[1] - 16 * view.zoom, r * 1.4, 14 * view.zoom); ctx.strokeRect(top[0] - r * 0.7, top[1] - 16 * view.zoom, r * 1.4, 14 * view.zoom);
  ctx.fillStyle = '#c1442a'; ctx.beginPath(); ctx.moveTo(top[0] - r, top[1] - 16 * view.zoom); ctx.lineTo(top[0], top[1] - 30 * view.zoom); ctx.lineTo(top[0] + r, top[1] - 16 * view.zoom); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (dk > 0.25) env.beacons.push({ p: [top[0], top[1] - 9 * view.zoom], r: 70 * view.zoom });
}

// ---------- trees, lamps, props ----------
export function drawTree(ctx, view, tr, env) {
  if (tr.style && tr.style !== 'round') return drawTreeStyled(ctx, view, tr);
  const p = view.p(tr.x + 0.5, tr.y + 0.5), z = view.zoom * tr.r, ink = view.ink, base = ['#6b8a4e', '#6b8a4e'].includes(tr.hue) ? '#5fb05a' : (((tr.x * 7 + tr.y * 3) % 3 === 0) ? '#7fc45a' : (TREE_COL.includes(tr.hue) ? tr.hue : '#e09e4d'));
  ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 1.1; ctx.fillStyle = '#5a3a2c';
  ctx.beginPath(); ctx.moveTo(p[0] - 3 * z, p[1]); ctx.lineTo(p[0] - 2 * z, p[1] - 24 * z); ctx.lineTo(p[0] + 2 * z, p[1] - 24 * z); ctx.lineTo(p[0] + 3 * z, p[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
  const cs = [[0, -38, 16], [-11, -30, 13], [11, -29, 13], [-3, -48, 12], [8, -42, 10]];
  ctx.lineWidth = ink * 2.2; ctx.strokeStyle = C.ink;
  for (const [dx, dy, r] of cs) { ctx.beginPath(); ctx.arc(p[0] + dx * z, p[1] + dy * z, r * z, 0, 7); ctx.stroke(); }
  ctx.fillStyle = shade(base, -0.22); for (const [dx, dy, r] of cs) { ctx.beginPath(); ctx.arc(p[0] + dx * z, p[1] + dy * z, r * z, 0, 7); ctx.fill(); }
  ctx.fillStyle = base; for (const [dx, dy, r] of cs) { ctx.beginPath(); ctx.arc(p[0] + dx * z - 1.5 * z, p[1] + dy * z - 2 * z, r * z * 0.86, 0, 7); ctx.fill(); }
  ctx.fillStyle = shade(base, 0.28); for (const [dx, dy, r] of cs.slice(0, 3)) { ctx.beginPath(); ctx.arc(p[0] + dx * z - 4 * z, p[1] + dy * z - 5 * z, r * z * 0.38, 0, 7); ctx.fill(); }
  ctx.save(); ctx.beginPath(); for (const [dx, dy, r] of cs) { ctx.moveTo(p[0] + dx * z + r * z, p[1] + dy * z); ctx.arc(p[0] + dx * z, p[1] + dy * z, r * z, 0, 7); } ctx.clip();
  ctx.fillStyle = halftone(ctx, 0.35); ctx.beginPath(); ctx.moveTo(p[0] + 4 * z, p[1] - 70 * z); ctx.lineTo(p[0] + 40 * z, p[1] - 70 * z); ctx.lineTo(p[0] + 40 * z, p[1] + 10 * z); ctx.lineTo(p[0] - 8 * z, p[1] + 10 * z); ctx.fill(); ctx.restore();
}
export function drawLamp(ctx, view, l, env) {
  const p = view.p(l.x + 0.5, l.y + 0.5), ink = view.ink, z = view.zoom;
  ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 2.4; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - 40 * z); ctx.stroke();
  ctx.strokeStyle = '#2a2230'; ctx.lineWidth = ink * 1.1; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - 40 * z); ctx.stroke();
  ctx.fillStyle = env.dark > 0.3 ? '#ffd27a' : '#e0c890'; ctx.strokeStyle = C.ink; ctx.lineWidth = ink; ctx.beginPath(); ctx.arc(p[0], p[1] - 43 * z, 4.2 * z, 0, 7); ctx.fill(); ctx.stroke();
  if (env.dark > 0.3) env.beacons.push({ p: [p[0], p[1] - 43 * z], r: 46 * z, ground: [p[0], p[1]] });
}
export function drawBench(ctx, view, b) {
  box(ctx, view, b.x + 0.2, b.y + 0.35, 0.9, 0.3, 7, 0, { top: '#a9684a', l: '#8a4b3a', r: '#5f2f30' }, { lw: 0.7 });
  box(ctx, view, b.x + 0.2, b.y + 0.3, 0.9, 0.1, 15, 0, { top: '#a9684a', l: '#8a4b3a', r: '#5f2f30' }, { lw: 0.7 });
}
// A plot in the cemetery: an empty plot is a faint flat marker, a buried one an inked headstone with flowers left on it.
export function drawGrave(ctx, view, q, grave, weeds = 0) {
  const p = view.p(q.x + 0.5, q.y + 0.5), z = view.zoom, ink = view.ink, stone = '#ddd6c3';
  ctx.save(); ctx.globalAlpha = grave ? 1 : 0.3;
  poly(ctx, [[p[0] - 13 * z, p[1]], [p[0], p[1] + 5 * z], [p[0] + 13 * z, p[1]], [p[0], p[1] - 5 * z]], grave ? '#a4c47a' : '#9dc46e', view, { lw: 0.7 });
  // weeds grow with the days untended, so tending the plot clears something you can see
  if (weeds > 7) { ctx.strokeStyle = '#5f7a42'; ctx.lineWidth = ink * 0.6; for (let i = 0; i < Math.min(4, Math.floor(weeds / 7)); i++) { const wx = p[0] - 10 * z + i * 6 * z, wy = p[1] + 2 * z; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx - 1.5 * z, wy - 5 * z); ctx.moveTo(wx, wy); ctx.lineTo(wx + 2 * z, wy - 4 * z); ctx.stroke(); } }
  const l = p[0] - 7 * z, r = p[0] + 7 * z, bot = p[1] - 3 * z, top = p[1] - (grave ? 22 : 15) * z + hash(q.i, 7, 7) * 2 * z;
  poly(ctx, [[l, bot], [l, top + 5 * z], [l + 2.5 * z, top + 1 * z], [p[0], top], [r - 2.5 * z, top + 1 * z], [r, top + 5 * z], [r, bot]], stone, view, { lw: 1.1 });
  poly(ctx, [[r, bot], [r, top + 5 * z], [r + 2 * z, top + 5 * z], [r + 2 * z, bot + 1 * z]], shade(stone, -0.28), view, { lw: 0.7 });
  if (grave) {
    ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.7;
    ctx.beginPath(); ctx.moveTo(p[0], top + 5 * z); ctx.lineTo(p[0], top + 11 * z); ctx.moveTo(p[0] - 3 * z, top + 8 * z); ctx.lineTo(p[0] + 3 * z, top + 8 * z); ctx.stroke();
    if (grave.inscribed) { ctx.lineWidth = ink * 0.45; ctx.beginPath(); ctx.moveTo(l + 2 * z, bot - 3 * z); ctx.lineTo(r - 2 * z, bot - 3 * z); ctx.moveTo(l + 3 * z, bot - 6 * z); ctx.lineTo(r - 3 * z, bot - 6 * z); ctx.stroke(); }
    if (grave.flowers && grave.flowers.length) {
      const cols = ['#e0525a', '#f6c91c', '#e8788a', '#fb9045', '#fcf3df'];
      // a town wreath is drawn first, so it is never hidden by six fresh bunches
      const shown = grave.flowers.slice().sort((a, b) => (b.by === 'the town') - (a.by === 'the town')).slice(0, 5);
      for (let i = 0; i < shown.length; i++) {
        const fx = p[0] + (i - 2) * 3.4 * z, fy = p[1] + 2 * z - (i % 2) * 2 * z, wreath = shown[i].by === 'the town';
        ctx.fillStyle = wreath ? '#8a9c62' : cols[i % cols.length]; ctx.beginPath(); ctx.arc(fx, fy, 2.8 * z, 0, 7); ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.5; ctx.stroke();
        if (wreath) { ctx.fillStyle = C.paper; ctx.beginPath(); ctx.arc(fx, fy, 1.1 * z, 0, 7); ctx.fill(); }
      }
    }
  }
  ctx.restore();
}
export function drawFountain(ctx, view, f, t) {
  const p = view.p(f.x + 0.5, f.y + 0.5), z = view.zoom, ink = view.ink;
  ctx.fillStyle = C.walk[1]; ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 1.2; ctx.beginPath(); ctx.ellipse(p[0], p[1], 30 * z, 15 * z, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.water; ctx.beginPath(); ctx.ellipse(p[0], p[1] - 2 * z, 25 * z, 12 * z, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.walk[0]; ctx.beginPath(); ctx.rect(p[0] - 3 * z, p[1] - 22 * z, 6 * z, 20 * z); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = C.waterHi; ctx.lineWidth = ink; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(p[0], p[1] - 22 * z); ctx.quadraticCurveTo(p[0] + i * 14 * z, p[1] - 38 * z - Math.sin(t * 0.004 + i) * 2 * z, p[0] + i * 20 * z, p[1] - 4 * z); ctx.stroke(); }
}
export function drawCar(ctx, view, c) {
  const S = CAR_SHAPE[c.scooter ? 'scooter' : c.bus ? 'bus' : 'car'], L = S.len, Wd = S.wid, h = S.h, w = c.dir === 'x' ? L : Wd, d = c.dir === 'x' ? Wd : L;
  box(ctx, view, c.x, c.y, w, d, h, 2, { top: shade(c.col, 0.15), l: c.col, r: shade(c.col, -0.3) }, { lw: 0.8 });
  if (c.scooter) {  // a deck, two wheels and a handlebar, not a shrunken car with a glass cabin
    const z = view.zoom, p1 = view.p(c.x + w * 0.1, c.y + d / 2, 0), p2 = view.p(c.x + w * 0.9, c.y + d / 2, 0);
    ctx.fillStyle = C.ink; for (const q of [p1, p2]) { ctx.beginPath(); ctx.arc(q[0], q[1], 3 * z, 0, 7); ctx.fill(); }
    const [hx, hy] = view.p(c.x + w * 0.9, c.y + d / 2, h + 14);
    ctx.strokeStyle = C.ink; ctx.lineWidth = view.ink * 0.8; ctx.beginPath(); ctx.moveTo(p2[0], p2[1] - 3 * z); ctx.lineTo(hx, hy); ctx.lineTo(hx + 5 * z, hy + 2 * z); ctx.stroke();
    return;
  }
  const cw = c.bus ? w : w * 0.55, cd = c.bus ? d : d * 0.55, cx = c.bus ? c.x : c.x + (w - cw) / 2, cy = c.bus ? c.y : c.y + (d - cd) / 2;
  if (!c.bus) box(ctx, view, cx, cy, cw, cd, 7, 2 + h, { top: shade(c.col, 0.1), l: '#a6c0cf', r: '#6f8794' }, { lw: 0.7 });
  else { ctx.fillStyle = C.paper; }
}
// A parade float on Main Street (slice 39): four different silhouettes, decorated for the holiday. Ambient, like traffic.
export function drawFloat(ctx, view, f, t) {
  const z = view.zoom, ink = view.ink, horiz = f.horiz !== false, sign = f.sign || 1;
  const shape = [[2.4, 11], [1.7, 16], [2.1, 9], [2.7, 13]][f.i] || [2.3, 11];
  const len = shape[0], ht = shape[1], w = horiz ? len : 0.8, d = horiz ? 0.8 : len;
  const cols = ['#d9402a', '#3a78c8', '#e0a84a', '#ab554c'], col = f.id === 'xmaseve' ? '#3d6b64' : f.id === 'july4' ? cols[f.i] : cols[(f.i + 1) % 4];
  ctx.save(); if (f.alpha != null) ctx.globalAlpha = f.alpha;
  box(ctx, view, f.x - w / 2, f.y - d / 2, w, d, ht, 0, { top: shade(col, 0.22), l: col, r: shade(col, -0.3) }, { lw: 1 });
  const along = (u, h = 0) => view.p(f.x + (horiz ? u : 0), f.y + (horiz ? 0 : u), h);
  ctx.fillStyle = C.ink;
  for (const s of [-1, 1]) { const a = along(s * 0.8, 0); ctx.beginPath(); ctx.ellipse(a[0], a[1], (horiz ? 3 : 2) * z, (horiz ? 3 : 2) * z, 0, 0, 7); ctx.fill(); }
  ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.8;
  const flagCols = f.id === 'xmaseve' ? ['#f6c91c', '#e0525a', '#fcf3df'] : ['#f6c91c', '#d9402a', '#3a78c8'];
  if (f.i === 0) {              // the flag float: three tall poles with pennants leaning the way it travels
    for (let k = -1; k <= 1; k++) {
      const [bx, by] = along(k * 0.7, ht), [ax, ay] = along(k * 0.7, ht + 26);
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ax, ay); ctx.stroke();
      poly(ctx, [[ax, ay], [ax + sign * 11 * z, ay + 4 * z], [ax, ay + 8 * z]], flagCols[k + 1], view, { lw: 0.6 });
    }
  } else if (f.i === 1) {       // the band: a drum and three music stands
    const [dx, dy] = along(0, ht + 6); ctx.fillStyle = '#f6c91c'; ctx.beginPath(); ctx.ellipse(dx, dy, 7 * z, 4 * z, 0, 0, 7); ctx.fill(); ctx.stroke();
    for (let k = -1; k <= 1; k++) {
      const [sx, sy] = along(k * 0.55, ht), [tx, ty] = along(k * 0.55, ht + 18);
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke();
      poly(ctx, [[tx - 4 * z, ty], [tx + 4 * z, ty], [tx + 3 * z, ty + 5 * z], [tx - 3 * z, ty + 5 * z]], C.paper, view, { lw: 0.6 });
      ctx.fillStyle = C.paper; ctx.beginPath(); ctx.arc(sx, sy - 3 * z, 3 * z, 0, 7); ctx.fill(); ctx.stroke();
    }
  } else if (f.i === 2) {       // hay bales, or the Christmas tree wagon
    if (f.id === 'xmaseve') { const [tx, ty] = along(0, ht); poly(ctx, [[tx, ty - 30 * z], [tx - 12 * z, ty], [tx + 12 * z, ty]], '#3f7a55', view, { lw: 1 }); }
    else for (let k = -1; k <= 1; k++) { const u = k * 0.6; box(ctx, view, f.x + (horiz ? u : 0) - 0.25, f.y + (horiz ? 0 : u) - 0.25, 0.5, 0.5, 8, ht, { top: '#e0b24a', l: '#c98a3a', r: '#a36a2a' }, { lw: 0.7 }); }
  } else {                      // the fire engine: ladder, bell and a lamp, leaning the way it travels
    const [lx, ly] = along(0, ht); ctx.beginPath(); ctx.moveTo(lx - 14 * z * sign, ly); ctx.lineTo(lx + 14 * z * sign, ly - 20 * z); ctx.moveTo(lx - 10 * z * sign, ly - 2 * z); ctx.lineTo(lx + 18 * z * sign, ly - 22 * z); ctx.stroke();
    for (let k = 0; k < 4; k++) { const q = k / 4; ctx.beginPath(); ctx.moveTo(lx - 14 * z * sign + q * 28 * z * sign, ly - q * 20 * z); ctx.lineTo(lx - 10 * z * sign + q * 28 * z * sign, ly - 2 * z - q * 20 * z); ctx.stroke(); }
    ctx.fillStyle = f.id === 'xmaseve' ? '#f6c91c' : C.paper; ctx.beginPath(); ctx.arc(lx, ly - 10 * z, 3 * z, 0, 7); ctx.fill(); ctx.stroke();
  }
  if (f.id === 'xmaseve') {     // a string of lights over the float, twinkling with the clock
    const light = ['#f6c91c', '#e0525a', '#3fa59a', '#fcf3df'];
    for (let k = 0; k < 6; k++) { const [ax, ay] = along(-0.9 + k * 0.36, ht + 16); ctx.globalAlpha = (f.alpha ?? 1) * (0.55 + 0.45 * Math.abs(Math.sin(t * 0.003 + k))); ctx.fillStyle = light[k % 4]; ctx.beginPath(); ctx.arc(ax, ay, 2.3 * z, 0, 7); ctx.fill(); }
  }
  ctx.restore();
}
// Festival bunting over a street: drawn for the three days a town's own festival is on, never stored in the simulation.
export function drawBunting(ctx, view, b) {
  const z = view.zoom, ink = view.ink, [lx, ly] = view.p(b.x - 1.5, b.y, 28), [rx, ry] = view.p(b.x + 1.5, b.y, 28);
  ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.7;
  ctx.beginPath(); ctx.moveTo(lx, ly); ctx.quadraticCurveTo((lx + rx) / 2, (ly + ry) / 2 + 10 * z, rx, ry); ctx.stroke();
  const cols = b.id === 'regatta' ? ['#3a78c8', '#fcf3df', '#3fa59a'] : b.id === 'harvest' ? ['#e0a84a', '#ab554c', '#f6c91c'] : ['#d9402a', '#f6c91c', '#3d6b64'];
  for (let i = 0; i < 6; i++) {
    const q = (i + 0.5) / 6, x = lx + (rx - lx) * q, y = ly + (ry - ly) * q + 10 * z * Math.sin(Math.PI * q);
    poly(ctx, [[x - 3 * z, y], [x + 3 * z, y], [x, y + 9 * z]], cols[i % 3], view, { lw: 0.5 });
  }
}

// Water cues (slice 46): a small ink prop that tells the player what kind of water this town has.
export function drawLandmark(ctx, view, q) {
  const [x, y] = view.p(q.x, q.y), z = view.zoom, ink = view.ink;
  const plank = (dx, dy, w, h, col) => poly(ctx, [[x + dx * z, y + dy * z], [x + (dx + w) * z, y + dy * z], [x + (dx + w) * z, y + (dy + h) * z], [x + dx * z, y + (dy + h) * z]], col, view, { lw: 0.7 });
  if (q.kind === 'quay' || q.kind === 'landing') { plank(-16, -3, 32, 6, '#c98a52'); plank(-14, 3, 28, 3, '#a86e42'); ctx.fillStyle = C.ink; ctx.fillRect(x - 11 * z, y - 14 * z, 3 * z, 11 * z); ctx.fillRect(x + 8 * z, y - 14 * z, 3 * z, 11 * z); if (q.kind === 'landing') poly(ctx, [[x - 12 * z, y - 8 * z], [x + 10 * z, y - 8 * z], [x + 6 * z, y - 2 * z], [x - 8 * z, y - 2 * z]], '#e0525a', view, { lw: 0.7 }); }
  else if (q.kind === 'towpath') { ctx.strokeStyle = '#e0b24a'; ctx.lineWidth = ink; ctx.setLineDash([4 * z, 3 * z]); ctx.beginPath(); ctx.moveTo(x - 18 * z, y); ctx.lineTo(x + 18 * z, y - 4 * z); ctx.stroke(); ctx.setLineDash([]); ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.8; ctx.beginPath(); ctx.moveTo(x + 6 * z, y - 3 * z); ctx.lineTo(x + 6 * z, y - 18 * z); ctx.stroke(); poly(ctx, [[x + 6 * z, y - 18 * z], [x + 17 * z, y - 15 * z], [x + 6 * z, y - 12 * z]], '#f6c91c', view, { lw: 0.6 }); }
  else if (q.kind === 'ford') { for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#d8d0c0' : '#a8b0b8'; ctx.beginPath(); ctx.ellipse(x + (i - 1.5) * 9 * z, y - i % 2 * 3 * z, 5 * z, 3 * z, 0, 0, 7); ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.6; ctx.stroke(); } }
  else if (q.kind === 'lock') { plank(-14, -4, 28, 8, '#8a9aa8'); ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.9; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(x + i * 8 * z, y - 18 * z); ctx.lineTo(x + i * 8 * z, y - 4 * z); ctx.stroke(); } }
  else if (q.kind === 'green') { poly(ctx, [[x - 16 * z, y], [x, y + 8 * z], [x + 16 * z, y], [x, y - 8 * z]], '#8fb45a', view, { lw: 0.7 }); ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.8; ctx.beginPath(); ctx.moveTo(x, y - 4 * z); ctx.lineTo(x, y - 20 * z); ctx.stroke(); poly(ctx, [[x, y - 20 * z], [x + 11 * z, y - 17 * z], [x, y - 14 * z]], '#f6c91c', view, { lw: 0.6 }); }
  else if (q.kind === 'parting') { poly(ctx, [[x - 16 * z, y - 4 * z], [x - 4 * z, y - 4 * z], [x, y + 4 * z], [x - 12 * z, y + 4 * z]], '#8fb45a', view, { lw: 0.7 }); poly(ctx, [[x + 4 * z, y - 4 * z], [x + 16 * z, y - 4 * z], [x + 12 * z, y + 4 * z], [x, y + 4 * z]], '#8fb45a', view, { lw: 0.7 }); ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.8; ctx.beginPath(); ctx.moveTo(x, y - 3 * z); ctx.lineTo(x, y - 18 * z); ctx.stroke(); poly(ctx, [[x, y - 18 * z], [x + 12 * z, y - 15 * z], [x, y - 12 * z]], '#3a78c8', view, { lw: 0.6 }); }
  else if (q.kind === 'beacon') { poly(ctx, [[x - 7 * z, y], [x - 4 * z, y - 24 * z], [x + 4 * z, y - 24 * z], [x + 7 * z, y]], '#fcf3df', view, { lw: 1 }); ctx.fillStyle = '#f6c91c'; ctx.beginPath(); ctx.arc(x, y - 27 * z, 4 * z, 0, 7); ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 0.7; ctx.stroke(); }
}

// pines, palms and cacti for the themed towns (round trees stay in drawTree)
function drawTreeStyled(ctx, view, tr) {
  const p = view.p(tr.x + 0.5, tr.y + 0.5), z = view.zoom * tr.r, ink = view.ink, st = tr.style, h = hash(tr.x, tr.y, 5);
  ctx.lineJoin = 'round'; ctx.strokeStyle = C.ink;
  if (st === 'pine') {
    ctx.lineWidth = ink * 1.1; ctx.fillStyle = '#5a3a2c'; ctx.fillRect(p[0] - 2 * z, p[1] - 12 * z, 4 * z, 12 * z); ctx.strokeRect(p[0] - 2 * z, p[1] - 12 * z, 4 * z, 12 * z);
    const g = mix('#3f7a50', '#2f6a58', h);
    for (let k = 0; k < 3; k++) { const y = p[1] - (8 + k * 16) * z, w = (20 - k * 5) * z; ctx.fillStyle = k % 2 ? shade(g, 0.08) : g; ctx.lineWidth = ink * 1.8; ctx.beginPath(); ctx.moveTo(p[0] - w, y); ctx.lineTo(p[0], y - 26 * z); ctx.lineTo(p[0] + w, y); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = shade(g, -0.25); ctx.beginPath(); ctx.moveTo(p[0] + w * 0.15, y - 20 * z); ctx.lineTo(p[0] + w, y); ctx.lineTo(p[0] + w * 0.1, y); ctx.closePath(); ctx.fill(); }
  } else if (st === 'palm') {
    ctx.lineWidth = ink * 2.2; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.quadraticCurveTo(p[0] + 6 * z, p[1] - 22 * z, p[0] + 2 * z, p[1] - 42 * z); ctx.stroke();
    ctx.strokeStyle = '#a77a4c'; ctx.lineWidth = ink * 1.1 + 2 * z; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.quadraticCurveTo(p[0] + 6 * z, p[1] - 22 * z, p[0] + 2 * z, p[1] - 42 * z); ctx.stroke();
    const tx = p[0] + 2 * z, ty = p[1] - 42 * z;
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + h * 2, ex = tx + Math.cos(a) * 22 * z, ey = ty + Math.sin(a) * 9 * z + 8 * z; ctx.strokeStyle = C.ink; ctx.fillStyle = k % 2 ? '#4f9a4a' : '#5fb05a'; ctx.lineWidth = ink * 1.4; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo((tx + ex) / 2, Math.min(ty, ey) - 10 * z, ex, ey); ctx.quadraticCurveTo((tx + ex) / 2, Math.min(ty, ey) - 3 * z, tx, ty + 1 * z); ctx.fill(); ctx.stroke(); }
  } else if (st === 'cactus') {
    const g = mix('#5fa05a', '#4f8f62', h);
    const limb = (x0, y0, x1, y1, w) => { ctx.strokeStyle = C.ink; ctx.lineCap = 'round'; ctx.lineWidth = w * z + ink * 2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.strokeStyle = g; ctx.lineWidth = w * z; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
    limb(p[0], p[1], p[0], p[1] - 34 * z, 8);
    limb(p[0], p[1] - 14 * z, p[0] - 9 * z, p[1] - 14 * z, 5); limb(p[0] - 9 * z, p[1] - 14 * z, p[0] - 9 * z, p[1] - 26 * z, 5);
    if (h > 0.4) { limb(p[0], p[1] - 20 * z, p[0] + 9 * z, p[1] - 20 * z, 5); limb(p[0] + 9 * z, p[1] - 20 * z, p[0] + 9 * z, p[1] - 30 * z, 5); }
    ctx.strokeStyle = shade(g, 0.4); ctx.lineWidth = ink * 0.6; ctx.beginPath(); ctx.moveTo(p[0] - 1.5 * z, p[1] - 4 * z); ctx.lineTo(p[0] - 1.5 * z, p[1] - 30 * z); ctx.stroke();
  }
  ctx.lineCap = 'butt';
}
