// See the generator first (gdada-procgen rule 1): writes a PNG per size/seed and prints a stats table from a many-seed sweep.
// node tools/worldpreview.mjs [outdir] [sweepSeeds]
import { genWorld as gw, build, T, validate, SIZES } from '../src/world.js';
const genWorld = process.env.RAW ? (s, z) => { const w = build(s, z); if (!w) throw new Error('null'); return w; } : gw;
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
const out = process.argv[2] || '/tmp/wp', sweep = +process.argv[3] || 12; mkdirSync(out, { recursive: true });
const COL = { [T.GRASS]: '#8cc45a', [T.ROAD]: '#8d94ad', [T.WALK]: '#f6e8cc', [T.WATER]: '#5fb3d6', [T.PLAZA]: '#f3deb8', [T.BRIDGE]: '#c99a62', [T.BLDG]: '#444', [T.TREE]: '#3f8a3f', [T.PARK]: '#93cd5e' };
const KC = { house: '#e98a5a', apts: '#b5a0d8', hall: '#c0392b', school: '#f4d078', clinic: '#7fc6c0', police: '#3a78c8', books: '#c9a078', diner: '#f4a878', ledger: '#b8c4d8', market: '#f2e0c0', bar: '#b88aa8', mill: '#777', cafe: '#f9c', bakery: '#fc8', hardware: '#9ab', light: '#fff', tower: '#3a78c8', hotel: '#e8b878', bank: '#d9cdb8' };
const hex = c => [1, 3, 5].map(i => parseInt(c.length === 4 ? c[(i + 1) / 2] + c[(i + 1) / 2] : c.slice(i, i + 2), 16));
function png(w, h, px) { const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; px.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]); }
function draw(world, S = 10) {
  const w = world.W * S, h = world.H * S, px = Buffer.alloc(w * h * 4);
  const fill = (x0, y0, x1, y1, c) => { const [r, g, b] = hex(c); for (let y = Math.max(0, y0); y < Math.min(h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) { const i = (y * w + x) * 4; px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255; } };
  for (let y = 0; y < world.H; y++) for (let x = 0; x < world.W; x++) fill(x * S, y * S, x * S + S, y * S + S, COL[world.tiles[y * world.W + x]]);
  for (const b of world.bldgs) { fill(b.x * S, b.y * S, (b.x + b.w) * S, (b.y + b.h) * S, KC[b.kind] || '#f0f'); fill(b.door.x * S + 2, (b.y + b.h) * S - 3, b.door.x * S + S - 2, (b.y + b.h) * S, '#222'); }
  return png(w, h, px);
}
const sizes = Object.keys(SIZES), rows = [];
for (const sz of sizes) {
  let ok = 0, tb = 0, th = 0, tc = 0, tt = 0, minCap = 1e9, ms = 0, fail = [];
  for (let s = 1; s <= sweep; s++) {
    const t0 = Date.now();
    try { const w = genWorld(s * 101, sz), v = validate(w); ms += Date.now() - t0; ok++; tb += w.bldgs.length; th += v.homes; tc += w.blocks.length; tt += w.trees.length; minCap = Math.min(minCap, v.cap / w.pop); if (s <= 2) writeFileSync(`${out}/${sz}-${s}.png`, draw(w)); }
    catch (e) { fail.push(s); if (process.env.RAW) console.log(sz, s, e.message); }
  }
  rows.push({ size: sz, ok: `${ok}/${sweep}`, bldgs: (tb / ok).toFixed(1), homes: (th / ok).toFixed(1), blocks: (tc / ok).toFixed(1), trees: (tt / ok).toFixed(0), 'min housing/pop': minCap.toFixed(2), 'ms/gen': (ms / ok).toFixed(0), failed: fail.join(',') || '-' });
}
console.table(rows);
process.exit(rows.every(r => r.failed === '-') ? 0 : 1);
