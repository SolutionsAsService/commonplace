import { C, mix, hash, darkness, skyAt } from './theme.js';
import { View, poly, QUALITY_FLOOR } from './iso.js';
import { T, rotWorld, rotPt, CUE_INFO } from './world.js';
import { visibleAt } from './viewcull.js';
import { drawSky, drawGround, drawShadows, drawBuilding, drawTree, drawLamp, drawBench, drawGrave, drawFountain, drawCar, drawFloat, drawBunting, drawLandmark } from './draw_world.js';
import { drawPersonCached, drawBubble, drawChip } from './draw_people.js';
import { drawPetCached } from './draw_pets.js';
import { drawInterior } from './draw_interior.js';
import { drawDollhouse, totalHeight } from './draw_dollhouse.js';
import { IW, IH } from './interiors.js';
import { hourOf } from './state.js';
import { cemWeeds } from './cemetery.js';
import { trafficAt } from './traffic.js';
import { paradeAt } from './milestones.js';
import { festivalOf } from './festivals.js';
import { drawWeather, drawHoliday, monthOf } from './draw_weather.js';
import { holidayOnDay } from './calendar.js';
import { skyOf } from './weather.js';

export class Renderer {
  constructor(canvas, sim) {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.sim = sim; this.view = new View(); this.iview = new View();
    this.cam = { x: 0, y: 0, z: 1, tz: 1 }; this.people = []; this.lastEnv = null; this.follow = true; this.rot = 0; this.rw = sim.world; this.fstate = {}; this.fade = null; this.q = 1; this.adapt = !/[?&]q=/.test(location.search); this.ema = 16; this.lastQ = 0;
    const [px, py] = this.view.p(sim.player.x, sim.player.y); this.cam.x = px; this.cam.y = py;
    this.cam.z = 1.25; this.cam.tz = 1.25; this.resize();
  }
  resize() {
    const r = this.cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    this.dpr = d * (this.q || 1); this.cv.width = Math.round(r.width * this.dpr); this.cv.height = Math.round(r.height * this.dpr); this.cw = this.cv.width; this.ch = this.cv.height; this.ctx.imageSmoothingEnabled = true; this.ctx.imageSmoothingQuality = 'high';
  }
  // Adaptive resolution: hold about 25 fps by trading internal pixels (not layout) for speed; ?q=1 locks full quality.
  tune(dt, now) {
    this.ema = this.ema * 0.9 + Math.min(200, dt) * 0.1; if (!this.adapt || now - this.lastQ < 2500) return;
    if (this.ema > 45 && this.q > QUALITY_FLOOR) { this.q = Math.max(QUALITY_FLOOR, this.q * 0.82); this.resize(); this.lastQ = now; }
    else if (this.ema < 22 && this.q < 1) { this.q = Math.min(1, this.q * 1.15); this.resize(); this.lastQ = now; }
  }
  setSim(sim) { this.sim = sim; this.rot = 0; this.rw = sim.world; this.fstate = {}; this.fade = null; }
  // Quarter turns of the camera. The simulation never rotates: we draw a rotated COPY of the world and map people through the same turn.
  rotateBy(d) {
    const sim = this.sim, v = this.view, r0 = this.rot, r1 = (((r0 + d) % 4) + 4) % 4; if (r1 === r0) return;
    if (this.cv && this.cw) { const f = document.createElement('canvas'); f.width = this.cw; f.height = this.ch; f.getContext('2d').drawImage(this.cv, 0, 0); this.fade = { img: f, t: performance.now() }; }
    const rw0 = rotWorld(sim.world, r0), [x, y] = v.inv(v.cx, v.cy), [bx, by] = rotPt((4 - r0) % 4, x, y, rw0.W, rw0.H), [nx, ny] = rotPt(r1, bx, by, sim.world.W, sim.world.H);
    this.rot = r1; this.cam.x = (nx - ny) * 32; this.cam.y = (nx + ny) * 16;
  }
  frame(now, alpha, ui) {
    const sim = this.sim, ctx = this.ctx, v = this.view, p = sim.player, h = hourOf(sim.t + alpha);
    const dk = darkness(h);
    const env = { cw: this.cw, ch: this.ch, h, t: now, alpha, dark: dk, glows: [], beacons: [], people: [], occ: new Map(), open: new Map(), sky: skyAt(h) };
    for (const n of sim.npcs) if (n.in != null) env.occ.set(n.in, (env.occ.get(n.in) || 0) + 1);
    for (const b of sim.world.bldgs) { const k = sim.kinds[b.kind]; env.open.set(b.id, !!k.hours && (k.hours[1] > 24 ? (h >= k.hours[0] || h < k.hours[1] - 24) : h >= k.hours[0] && h < k.hours[1])); }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.people = env.people;
    if (p.in != null && !ui.title) return this.interior(ctx, env, ui, now);
    // the rotated view of the world; people and cars are mapped through the same turn
    const rw = rotWorld(sim.world, this.rot), rsim = Object.create(sim); rsim.world = rw; this.rw = rw;
    const W0 = sim.world.W, H0 = sim.world.H, mp = (x, y) => rotPt(this.rot, x, y, W0, H0), rd = (dx, dy) => { for (let i = 0; i < this.rot; i++) { const t = dx; dx = -dy; dy = t; } return [dx, dy]; };
    const c = this.cam; c.z += (c.tz - c.z) * 0.12;
    v.dpr = this.dpr; v.zoom = c.z * this.dpr; v.cx = this.cw / 2; v.cy = this.ch / 2; v.lod = c.z < 0.8;   // zoomed out: skip mullions, highlights and brick courses
    if ((this.follow || ui.followNow) && !ui.title) { const [px, py] = this.playerScreen(alpha); c.x += (px - c.x) * 0.09; c.y += (py - 20 - c.y) * 0.09; }
    v.camX = c.x; v.camY = c.y;
    drawSky(ctx, this.cw, this.ch, h, v, now);
    const cull = (a, b, c2, d) => Math.max(a[0], b[0], c2[0], d[0]) < -40 || Math.min(a[0], b[0], c2[0], d[0]) > this.cw + 40 || Math.max(a[1], b[1], c2[1], d[1]) < -60 || Math.min(a[1], b[1], c2[1], d[1]) > this.ch + 140;
    const T0 = performance.now(); drawGround(ctx, v, rsim, now, cull); const T1 = performance.now(); drawShadows(ctx, v, rsim); const T2 = performance.now();
    // depth-sorted objects
    const items = [];
    const seen = (b) => { const Ht = totalHeight(b); let a = 1e9, c = -1e9, d = 1e9, e = -1e9; for (const [px, py, pz] of [[b.x, b.y, 0], [b.x + b.w, b.y, 0], [b.x + b.w, b.y + b.h, 0], [b.x, b.y + b.h, 0], [b.x, b.y, Ht + 60], [b.x + b.w, b.y + b.h, Ht + 60]]) { const [qx, qy] = v.p(px, py, pz); a = Math.min(a, qx); c = Math.max(c, qx); d = Math.min(d, qy); e = Math.max(e, qy); } return c > -80 && a < this.cw + 80 && e > -80 && d < this.ch + 80; };
    const fw = this.fight && this.fight.active ? this.fight : null; if (fw) fw.prepare(mp);
    for (const b of rw.bldgs) if (seen(b)) items.push({ L: 'bld:' + b.kind, k: b.x + b.w / 2 + b.y + b.h / 2 + 0.001 * b.w, f: () => { const fade = fw && fw.hides(b, v, totalHeight(b)); if (fade) ctx.globalAlpha = 0.3; if (ui.xray === b.id) drawDollhouse(ctx, v, rsim, env, b, ui); else drawBuilding(ctx, v, rsim, env, b); if (fade) ctx.globalAlpha = 1; } });
    for (const t of rw.trees) if (onView(t)) items.push({ L: 'tree', k: t.x + t.y + 1, f: () => drawTree(ctx, v, t, env) });
    for (const l of rw.lamps) if (onView(l)) items.push({ L: 'lamp', k: l.x + l.y + 1, f: () => drawLamp(ctx, v, l, env) });
    for (const b of rw.benches) if (onView(b)) items.push({ k: b.x + b.y + 0.9, f: () => drawBench(ctx, v, b) });
    const lod = sim.size === 'region', onView = q => !lod || visibleAt(v.p(q.x, q.y), this.cw, this.ch);
    const cem = sim.cemetery, byPlot = cem ? cem.byPlot : {}, weeds = cemWeeds(sim);
    for (const q of rw.gravePlots) if (onView(q)) items.push({ L: 'grave', k: q.x + q.y + 0.85, f: () => drawGrave(ctx, v, q, byPlot[q.i], weeds) });
    items.push({ k: rw.fountain.x + rw.fountain.y + 1, f: () => drawFountain(ctx, v, rw.fountain, now) });
    for (const car of trafficAt(rsim, alpha)) items.push({ L: 'car', k: car.x + car.y + 1, f: () => drawCar(ctx, v, car) });
    for (const q of sim.world.landmarks || []) { const [x, y] = mp(q.x, q.y); items.push({ L: 'landmark', k: x + y + 0.9, f: () => drawLandmark(ctx, v, { ...q, x, y }) }); }
    const fest = festivalOf(sim);
    if (fest.on) { const fy = sim.world.hr[Math.floor(sim.world.hr.length / 2)] - 0.5; for (const u of [0.15, 0.4, 0.65, 0.9]) { const [x, y] = mp(sim.world.W * u, fy); items.push({ L: 'bunting', k: x + y + 1.1, f: () => drawBunting(ctx, v, { x, y, id: fest.id }) }); } }
    const pdir = rd(1, 0), ph = hourOf(sim.t), fade = ph >= 12 + 50 / 60 ? Math.max(0.12, (13 - ph) * 6) : 1;
    for (const fl of paradeAt(sim, alpha)) {
      const [x, y] = mp(fl.x, fl.y);
      items.push({ L: 'float', k: x + y + 0.95, f: () => drawFloat(ctx, v, { ...fl, x, y, alpha: fade, horiz: Math.abs(pdir[0]) >= Math.abs(pdir[1]), sign: pdir[0] + pdir[1] > 0 ? 1 : -1 }, now) });
    }
    for (const n of sim.npcs) {
      if (n.in != null) continue;
      const [x, y] = mp(n.px + (n.x - n.px) * alpha, n.py + (n.y - n.py) * alpha);
      // isometric facing: from the step in SCREEN space (after the turn), remembered while standing still
      const st = this.fstate[n.id] || (this.fstate[n.id] = { dx: 0.3, dy: 0.7 });
      if (Math.abs(n.x - n.px) + Math.abs(n.y - n.py) > 1e-4) { st.dx = n.x - n.px; st.dy = n.y - n.py; }
      const [qx, qy] = rd(st.dx, st.dy), dxs = qx - qy, dys = qx + qy, nn = { ...n, face: dxs >= 0 ? 1 : -1, back: dys < 0 };
      items.push({ L: 'npc', k: x + y + 0.35, f: () => {
        const [sx, sy] = v.p(x, y), moving = n.st === 'moving' && !n.yielding, lift = n.isPlayer && n.scooting ? 10 * v.zoom : 0;
        if (n.isPlayer && n.driving && n.car) { drawCar(ctx, v, { x: x - 0.68, y: y - 0.3, dir: Math.abs(qx) >= Math.abs(qy) ? 'x' : 'y', col: n.car.color }); env.people.push({ id: n.id, x: sx, y: sy - 12 * v.zoom, top: [sx, sy - 18 * v.zoom] }); return; }
        if (n.isPlayer && n.scooting) drawCar(ctx, v, { x: x - 0.35, y: y - 0.2, dir: Math.abs(qx) >= Math.abs(qy) ? 'x' : 'y', col: '#f6c91c', scooter: true });
        const head = drawPersonCached(ctx, v, nn, sx, sy - lift, { t: now, moving, selected: ui.selected === n.id || (n.isPlayer && ui.selected == null && !ui.title), hover: ui.hover === n.id });
        env.people.push({ id: n.id, x: sx, y: sy - 18 * v.zoom - lift, top: head });
        if (n.bubble && n.bubble.until > sim.t) drawBubble(ctx, v, n.bubble.k, head[0], head[1] - 2 * v.zoom, now);
      } });
    }
    for (const pet of sim.pets) {
      if (pet.away || pet.in != null) continue;
      const [x, y] = mp(pet.px + (pet.x - pet.px) * alpha, pet.py + (pet.y - pet.py) * alpha), st = this.fstate['p' + pet.id] || (this.fstate['p' + pet.id] = { dx: 0.3, dy: 0.7 });
      if (Math.abs(pet.x - pet.px) + Math.abs(pet.y - pet.py) > 1e-4) { st.dx = pet.x - pet.px; st.dy = pet.y - pet.py; }
      const [qx, qy] = rd(st.dx, st.dy), pp = { ...pet, fc: qx - qy >= 0 ? 1 : -1, back: qx + qy < 0 }, moving = Math.abs(pet.x - pet.px) + Math.abs(pet.y - pet.py) > 1e-4;
      items.push({ L: 'pet', k: x + y + 0.3, f: () => {
        const [sx, sy] = v.p(x, y), head = drawPetCached(ctx, v, pp, sx, sy, { t: now, moving, selected: ui.selPet === pet.id, hover: ui.hover === 100000 + pet.id });
        env.people.push({ id: 100000 + pet.id, x: sx, y: sy - 8 * v.zoom, top: head, pet: true });
        if (pet.bubble && pet.bubble.until > sim.t) drawBubble(ctx, v, pet.bubble.k, head[0], head[1] - 2 * v.zoom, now);
      } });
    }
    if (this.fight && this.fight.active) this.fight.overlay(items, v, mp, ctx, now);
    items.sort((a, b) => a.k - b.k);
    const T3 = performance.now(); const byL = {}; for (const it of items) { const a = performance.now(); it.f(); const d = performance.now() - a; const key = (it.L || '?').split(':')[0] + (it.L && it.L.startsWith('bld:') && d > 4 ? ':' + it.L.slice(4) : ''); byL[key] = (byL[key] || 0) + d; } this.byL = byL; const T4 = performance.now();
    this.lighting(ctx, env, dk, h); const T5 = performance.now();
    this.leaves(ctx, v, now); if (sim.realmKey) { const sk = skyOf(sim); drawWeather(ctx, this.cw, this.ch, sk.kind, monthOf(Math.floor(sim.t / 1440)), now, v.dpr); }
    { const hd = holidayOnDay(Math.floor(sim.t / 1440)); if (hd) drawHoliday(ctx, this.cw, this.ch, hd.id, now, v.dpr, dk); } const T6 = performance.now();
    this.prof = { ground: T1 - T0, shadows: T2 - T1, build: T3 - T2, draw: T4 - T3, light: T5 - T4, leaves: T6 - T5, items: items.length, glows: env.glows.length, total: T6 - T0 };
    // chips
    for (const pr of env.people) { if (ui.hover === pr.id || ui.selected === pr.id || (pr.id === sim.player.id && !ui.title)) { const n = sim.byId[pr.id]; if (n) drawChip(ctx, v, n.name, pr.top[0], pr.top[1] - 24 * v.zoom, n.isPlayer ? 'You' : n.role || ''); else if (pr.pet) { const pt = sim.pets[pr.id - 100000]; drawChip(ctx, v, pt.name, pr.top[0], pr.top[1] - 6 * v.zoom, pt.kind + (pt.owner != null ? ' of ' + (sim.byId[pt.owner].isPlayer ? 'you' : sim.byId[pt.owner].name.split(' ')[0]) : '')); } } }
    if (ui.hoverCue) drawChip(ctx, v, ui.hoverCue.name, ui.hoverCue.sx, ui.hoverCue.sy - 30 * v.zoom, ui.hoverCue.text.slice(0, 38));
    if (ui.hoverBld != null) { const b = rw.bldgs[ui.hoverBld]; const [sx, sy] = v.p(b.x + b.w / 2, b.y + b.h / 2, totalHeight(b) + 20); drawChip(ctx, v, b.name || b.title, sx, sy - 6 * v.zoom, ui.xrayMode ? 'Click to look inside' : 'Click to enter'); }
    if (this.fade) { const a = 1 - (performance.now() - this.fade.t) / 260; if (a > 0) { ctx.save(); ctx.globalAlpha = a; ctx.drawImage(this.fade.img, 0, 0); ctx.restore(); } else this.fade = null; }
    if (this.fight && this.fight.active) this.fight.banner(ctx, this.cw, this.ch, v, mp);
    this.lastEnv = env;
  }
  playerScreen(alpha) { const p = this.sim.player, w = this.sim.world; const [x, y] = rotPt(this.rot, p.px + (p.x - p.px) * alpha, p.py + (p.y - p.py) * alpha, w.W, w.H); return [(x - y) * 32, (x + y) * 16]; }
  lighting(ctx, env, dk, h) {
    const v = this.view;
    // dusk (warm) then night (plum): multiply the whole scene
    const duskK = Math.max(0, 1 - Math.abs(h - 17.7) / 2.6);
    let tint = mix('#ffffff', '#ffe3c0', Math.max(duskK * 0.55, h > 15 && h < 20 ? 0.12 : 0));
    tint = mix(tint, '#7a70b0', dk * 0.7);
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = tint; ctx.fillRect(0, 0, this.cw, this.ch); ctx.restore();
    // lit windows and signs punch through the tint
    if (dk > 0.12) {
      ctx.save(); ctx.lineJoin = 'round';
      for (const q of env.glows) {
        const cx = (q[0][0] + q[2][0]) / 2, cy = (q[0][1] + q[2][1]) / 2;
        ctx.fillStyle = `rgba(255,170,70,${0.14 * Math.min(1, dk * 1.6)})`; ctx.beginPath(); q.forEach((pt, i) => { const px = cx + (pt[0] - cx) * 1.9, py = cy + (pt[1] - cy) * 1.9; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.closePath(); ctx.fill();
        ctx.fillStyle = `rgba(255,190,90,${0.25 * Math.min(1, dk * 1.6)})`; ctx.beginPath(); q.forEach((pt, i) => { const px = cx + (pt[0] - cx) * 1.35, py = cy + (pt[1] - cy) * 1.35; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffc45e'; ctx.beginPath(); q.forEach((pt, i) => (i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1]))); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = C.ink; ctx.lineWidth = v.ink * 0.7; ctx.stroke();
      }
      for (const bc of env.beacons) {
        const g = bc.ground || bc.p;
        ctx.fillStyle = 'rgba(255,200,110,0.1)'; for (const f of [1, 0.66, 0.36]) { ctx.beginPath(); ctx.ellipse(g[0], g[1], bc.r * f * 1.5, bc.r * f * 0.75, 0, 0, 7); ctx.fill(); }
        ctx.fillStyle = '#ffe6a8'; ctx.beginPath(); ctx.arc(bc.p[0], bc.p[1], 3.6 * v.zoom, 0, 7); ctx.fill();
      }
      ctx.restore();
    } else if (dk > 0.0 && env.beacons.length) { /* none by day */ }
    // warm sun wash in the corner at golden hour
    if (duskK > 0.1) { ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = `rgba(255,160,80,${0.2 * duskK})`; ctx.fillRect(0, 0, this.cw, this.ch); ctx.restore(); }
  }
  leaves(ctx, v, t) {
    const n = 26, z = v.dpr;
    for (let i = 0; i < n; i++) {
      const sp = 0.025 + hash(i, 1) * 0.03, x = ((hash(i, 2) * this.cw + t * sp * 6 + Math.sin(t * 0.001 + i) * 30) % (this.cw + 60)) - 30, y = ((hash(i, 3) * this.ch + t * sp * 11) % (this.ch + 40)) - 20, s = (3 + hash(i, 4) * 2.2) * z;
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * 0.002 * (1 + hash(i, 5)) + i); ctx.fillStyle = ['#e09e4d', '#bb4d24', '#d9a441', '#c9742e'][i % 4]; ctx.strokeStyle = C.ink; ctx.lineWidth = z * 0.9;
      ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.8, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.8, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    }
  }
  interior(ctx, env, ui, now) {
    const v = this.iview, p = this.sim.player, b = this.sim.world.bldgs[p.in];
    v.dpr = this.dpr; const fit = Math.min(this.cw / 600, this.ch / 470), fw = this.fight && this.fight.active && this.fight.indoor ? this.fight : null; v.zoom = fit * (fw ? 1.55 : 1.0); v.cx = this.cw / 2 + 4 * fit; v.cy = this.ch / 2 + 6 * fit;
    v.camX = 0; v.camY = (IW + IH) * 8 - 30; env.fight = fw;
    if (fw) {
      let tx = p.ix, ty = p.iy; if (fw.spectate) { const live = fw.A.units.filter(u => !u.dead && u.team !== 'obs'); if (live.length) { tx = live.reduce((a, u) => a + u.x, 0) / live.length / 32; ty = live.reduce((a, u) => a + u.y, 0) / live.length / 32; } }
      const gx = (tx - ty) * 32, gy = (tx + ty) * 16 - 30; this.icam = this.icam || { x: gx, y: gy }; this.icam.x += (gx - this.icam.x) * 0.14; this.icam.y += (gy - this.icam.y) * 0.14; v.camX = this.icam.x; v.camY = this.icam.y;
    }
    drawInterior(ctx, v, this.sim, env, b, ui);
    if (fw) fw.banner(ctx, this.cw, this.ch, v, (x, y) => [x, y]);
    // the same warm lamp-and-window treatment
    const glow = env.glows, beacons = env.beacons;
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = mix('#ffffff', '#ffd8b0', 0.1 + 0.2 * env.dark); ctx.fillRect(0, 0, this.cw, this.ch); ctx.restore();
    for (const q of glow) { ctx.fillStyle = '#ffc45e'; ctx.beginPath(); q.forEach((pt, i) => (i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1]))); ctx.closePath(); ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = v.ink * 0.8; ctx.stroke(); }
    for (const bc of beacons) { const g = bc.ground || bc.p; ctx.fillStyle = 'rgba(255,200,110,0.13)'; for (const f of [1, 0.66, 0.36]) { ctx.beginPath(); ctx.ellipse(g[0], g[1], bc.r * f * 2.6, bc.r * f * 1.3, 0, 0, 7); ctx.fill(); } }
    for (const pr of env.people) { if (ui.hover === pr.id || ui.selected === pr.id || pr.id === p.id) { const n = this.sim.byId[pr.id]; drawChip(ctx, v, n.name, pr.top[0], pr.top[1] - 6 * v.zoom, n.isPlayer ? 'You' : n.role || ''); } }
    this.lastEnv = env;
  }
  // ---- picking ----
  pick(px, py) {
    const sim = this.sim, p = sim.player;
    const best = this.people.filter(q => q.id !== p.id || true).map(q => ({ q, d: Math.hypot(q.x - px, q.y - py) })).filter(o => o.d < 20 * (p.in != null ? this.iview.zoom : this.view.zoom) * 0.9 + 6).sort((a, b) => a.d - b.d)[0];
    if (best && best.q.id >= 100000) return { type: 'pet', id: best.q.id - 100000 };
    if (best && best.q.id !== p.id) return { type: 'npc', id: best.q.id };
    if (best && best.q.id === p.id) return { type: 'self' };
    if (p.in != null) {
      const [x, y] = this.iview.inv(px, py);
      if (y > IH - 1.1 && x > 3 && x < 6 && y < IH + 0.6) return { type: 'exit' };
      if (x >= 0 && y >= 0 && x < IW && y < IH) return { type: 'floor', x, y };
      return { type: 'none' };
    }
    const v = this.view, hit = (poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c; } return c; };
    const order = this.rw.bldgs.slice().sort((a, b) => (b.x + b.y + b.w / 2 + b.h / 2) - (a.x + a.y + a.w / 2 + a.h / 2));
    for (const b of order) {
      if (b.kind === 'light') continue;
      const Hh = totalHeight(b);
      const pp = (x, y, z) => v.p(x, y, z);
      if (hit([pp(b.x, b.y + b.h, 0), pp(b.x + b.w, b.y + b.h, 0), pp(b.x + b.w, b.y + b.h, Hh), pp(b.x, b.y + b.h, Hh)]) || hit([pp(b.x + b.w, b.y, 0), pp(b.x + b.w, b.y + b.h, 0), pp(b.x + b.w, b.y + b.h, Hh), pp(b.x + b.w, b.y, Hh)]) || hit([pp(b.x, b.y, Hh), pp(b.x + b.w, b.y, Hh), pp(b.x + b.w, b.y + b.h, Hh), pp(b.x, b.y + b.h, Hh)])) return { type: 'bld', id: b.id };
    }
    const cw = sim.world;
    for (const q of cw.landmarks || []) {
      const [qx, qy] = rotPt(this.rot, q.x, q.y, cw.W, cw.H), [sx, sy] = v.p(qx, qy);
      if (Math.hypot(px - sx, py - sy) < 26 * v.zoom) { const I = CUE_INFO[q.kind] || { name: q.kind, text: '' }; return { type: 'cue', kind: q.kind, name: I.name, text: I.text, sx, sy }; }
    }
    const [rx, ry] = v.inv(px, py), w0 = sim.world, [x, y] = rotPt((4 - this.rot) % 4, rx, ry, this.rw.W, this.rw.H);
    return { type: 'ground', x, y };
  }
  zoomBy(f) { this.cam.tz = Math.max(0.28, Math.min(2.6, this.cam.tz * f)); }
  pan(dx, dy) { this.follow = false; this.cam.x -= dx / (this.cam.z * this.dpr) * this.dpr; this.cam.y -= dy / (this.cam.z * this.dpr) * this.dpr; }
}
