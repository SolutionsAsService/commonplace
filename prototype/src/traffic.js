// Street traffic (slice 41). Cars are pure functions of the world, the day and the clock: no state, no RNG, so the
// renderer and the simulation see exactly the same traffic and a replay repeats it. The same module holds the car
// silhouette that the renderer draws and the yielding rule that makes people wait at the kerb.
import { T } from './world.js';

export const CAR_SHAPE = { car: { len: 1.8, wid: 0.9, h: 24 }, bus: { len: 3.4, wid: 1.1, h: 36 }, scooter: { len: 0.95, wid: 0.45, h: 12 }, personPx: 42 };
export const TRAFFIC_COLS = ['#3fa59a', '#e0525a', '#f6c91c', '#5a6a86', '#e8788a', '#fb9045', '#3a78c8'];
export const YIELD_RADIUS = 2.2, YIELD_MAX_TICKS = 30;

export function trafficAt(sim, t = 0) {
  const out = [], m = sim.t + t, w = sim.world;
  w.roads.forEach((rd, ri) => {
    const L = (rd.o === 'h' ? w.W : w.H) + 2, n = Math.max(1, Math.round(L / 18));
    for (let i = 0; i < n; i++) {
      const fwd = i % 2 === 0, sp = 0.15 + ((ri * 3 + i) % 5) * 0.012, u = ((m * sp + i * L / n + ri * 5) % L) - 1, v = fwd ? u : L - 2 - u, col = TRAFFIC_COLS[(ri * 2 + i) % TRAFFIC_COLS.length], bus = ri === 0 && i === 0;
      if (rd.o === 'h') out.push({ x: v, y: rd.y + (fwd ? 1.3 : 0.1), dir: 'x', col, bus }); else out.push({ x: rd.x + (fwd ? 1.3 : 0.1), y: v, dir: 'y', col });
    }
  });
  return out;
}
// Cars close enough to a road tile that a person about to step onto it should wait.
export function carsNear(sim, tx, ty, radius = YIELD_RADIUS, t = 0) {
  const cx = tx + 0.5, cy = ty + 0.5, s = CAR_SHAPE;
  return trafficAt(sim, t).filter(c => {
    const sh = c.bus ? s.bus : s.car, half = Math.max(sh.len, sh.wid) / 2;
    return Math.hypot(c.x - cx, c.y - cy) < radius + half;
  });
}
export function pedestrianYields(sim, n, tx, ty) {
  if (n.isPlayer || n.driving || n.scooting) return false;
  const w = sim.world, tile = w.tiles[ty * w.W + tx];
  if (tile !== T.ROAD && tile !== T.BRIDGE) return false;
  return carsNear(sim, tx, ty).length > 0;
}
