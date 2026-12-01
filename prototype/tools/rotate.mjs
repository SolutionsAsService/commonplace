// Rotation invariants (slice 5): four views of one world must be the same world. node tools/rotate.mjs [seedsPerSize]
import { genWorld, rotWorld, rotPt, rotCell, T, walkable, findPath, SIZES } from '../src/world.js';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } return c; }; const per = +process.argv[2] || 3; let checks = 0;
for (const size of Object.keys(SIZES)) for (let i = 1; i <= per; i++) {
  const w = genWorld(i * 211, size);
  const hist = a => { const h = {}; for (const t of a) h[t] = (h[t] || 0) + 1; return JSON.stringify(h); };
  const base = hist(w.tiles);
  for (let r = 0; r < 4; r++) {
    const rw = rotWorld(w, r); checks++;
    ok(r % 2 === 0 ? rw.W === w.W && rw.H === w.H : rw.W === w.H && rw.H === w.W, `${size}/${i} r${r}: dimensions`);
    ok(hist(rw.tiles) === base, `${size}/${i} r${r}: tile histogram`);
    ok(rw.bldgs.length === w.bldgs.length && rw.bldgs.every((b, k) => b.w * b.h === w.bldgs[k].w * w.bldgs[k].h && b.kind === w.bldgs[k].kind), `${size}/${i} r${r}: buildings keep kind and area`);
    for (const b of rw.bldgs) { for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) if (rw.tiles[y * rw.W + x] !== T.BLDG) { ok(false, `${size}/${i} r${r}: ${b.kind} cell not a building tile`); y = 1e9; break; } }
    const hall = rw.bldgs.find(b => b.kind === 'hall'); let bad = 0, unreach = 0;
    for (const b of rw.bldgs) { if (b.kind === 'light') continue; if (!walkable(rw, b.front.x, b.front.y)) bad++; else if (!findPath(rw, hall.front.x, hall.front.y, b.front.x, b.front.y)) unreach++; }
    ok(bad === 0 && unreach === 0, `${size}/${i} r${r}: ${bad} blocked and ${unreach} unreachable door fronts`);
    // the door really sits on the building's side that the rotated 'side' says it does
    for (const b of rw.bldgs) { if (b.kind === 'light') continue; const f = b.front, d = b.door; const dir = { S: [0, 1], N: [0, -1], E: [1, 0], W: [-1, 0] }[b.side]; ok(f.x - d.x === dir[0] && f.y - d.y === dir[1], `${size}/${i} r${r}: ${b.kind} door side ${b.side} agrees with its front tile`); }
    // points round-trip
    for (const [x, y] of [[3.5, 4.25], [w.W - 2.5, w.H - 1.5], [w.W / 2, w.H / 2]]) { const [a, b] = rotPt(r, x, y, w.W, w.H); const [c, d] = rotPt((4 - r) % 4, a, b, rw.W, rw.H); ok(Math.abs(c - x) < 1e-9 && Math.abs(d - y) < 1e-9, `${size}/${i} r${r}: point round trip`); }
    // roads and crosswalks stay on road tiles
    ok(rw.crosswalks.every(c => rw.tiles[c.y * rw.W + c.x] === T.ROAD || rw.tiles[c.y * rw.W + c.x] === T.BRIDGE), `${size}/${i} r${r}: crosswalks on road tiles`);
  }
}
console.log(fails ? `${fails} FAILED of ${checks} rotations checked` : `PASS ${checks} rotated worlds (3 sizes x ${per} seeds x 4 views): dims, tiles, buildings, doors, reachability, round trips`);
process.exit(fails ? 1 : 0);
