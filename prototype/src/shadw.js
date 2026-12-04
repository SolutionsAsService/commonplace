// The SHADW Terrain address of a world. A phrase is hashed with SHAKE256 (FIPS 202) under the domain tag
// "shadw.terrain.genome/v2", and the 512 bits that come out are the world's genome: the same phrase is the same world, one
// changed character is an unrelated one. This is a line-for-line port of PrometheusIntelligence/shadw-terrain's
// `packages/shared-utils/src/shake256.ts` and `terrain/procedural/src/genome.ts`, so a county named here is the county that
// Terrain builds for that phrase (a test pins the hashes against Terrain's own output).
const KC_RATE = 136;
const KC_RC = [0x00000000, 0x00000001, 0x00000000, 0x00008082, 0x80000000, 0x0000808a, 0x80000000, 0x80008000, 0x00000000, 0x0000808b, 0x00000000, 0x80000001, 0x80000000, 0x80008081, 0x80000000, 0x00008009, 0x00000000, 0x0000008a, 0x00000000, 0x00000088, 0x00000000, 0x80008009, 0x00000000, 0x8000000a, 0x00000000, 0x8000808b, 0x80000000, 0x0000008b, 0x80000000, 0x00008089, 0x80000000, 0x00008003, 0x80000000, 0x00008002, 0x80000000, 0x00000080, 0x00000000, 0x0000800a, 0x80000000, 0x8000000a, 0x80000000, 0x80008081, 0x80000000, 0x00008080, 0x00000000, 0x80000001, 0x80000000, 0x80008008];
const KC_ROT = [0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14];
const KC_PI = Array.from({ length: 25 }, (_, i) => { const x = i % 5, y = Math.floor(i / 5); return y + 5 * ((2 * x + 3 * y) % 5); });
function kcRotl(hi, lo, n) {
  if (n === 0) return [hi, lo]; if (n === 32) return [lo, hi]; if (n > 32) { [hi, lo] = [lo, hi]; n -= 32; }
  return [((hi << n) | (lo >>> (32 - n))) >>> 0, ((lo << n) | (hi >>> (32 - n))) >>> 0];
}
function kcF(s) {
  const c = new Uint32Array(10), b = new Uint32Array(50);
  for (let round = 0; round < 24; round++) {
    for (let x = 0; x < 5; x++) { c[2 * x] = s[2 * x] ^ s[2 * (x + 5)] ^ s[2 * (x + 10)] ^ s[2 * (x + 15)] ^ s[2 * (x + 20)]; c[2 * x + 1] = s[2 * x + 1] ^ s[2 * (x + 5) + 1] ^ s[2 * (x + 10) + 1] ^ s[2 * (x + 15) + 1] ^ s[2 * (x + 20) + 1]; }
    for (let x = 0; x < 5; x++) { const [rh, rl] = kcRotl(c[2 * ((x + 1) % 5)], c[2 * ((x + 1) % 5) + 1], 1), dh = c[2 * ((x + 4) % 5)] ^ rh, dl = c[2 * ((x + 4) % 5) + 1] ^ rl; for (let y = 0; y < 25; y += 5) { s[2 * (x + y)] ^= dh; s[2 * (x + y) + 1] ^= dl; } }
    for (let i = 0; i < 25; i++) { const [h, l] = kcRotl(s[2 * i], s[2 * i + 1], KC_ROT[i]); b[2 * KC_PI[i]] = h; b[2 * KC_PI[i] + 1] = l; }
    for (let y = 0; y < 25; y += 5) for (let x = 0; x < 5; x++) { const i = y + x, i1 = y + ((x + 1) % 5), i2 = y + ((x + 2) % 5); s[2 * i] = b[2 * i] ^ (~b[2 * i1] & b[2 * i2]); s[2 * i + 1] = b[2 * i + 1] ^ (~b[2 * i1 + 1] & b[2 * i2 + 1]); }
    s[0] ^= KC_RC[2 * round]; s[1] ^= KC_RC[2 * round + 1];
  }
}
function kcXor(s, pos, v) { const lane = pos >> 3, k = pos & 7; if (k < 4) s[2 * lane + 1] ^= v << (8 * k); else s[2 * lane] ^= v << (8 * (k - 4)); }
function kcRead(s, pos) { const lane = pos >> 3, k = pos & 7; return (k < 4 ? s[2 * lane + 1] >>> (8 * k) : s[2 * lane] >>> (8 * (k - 4))) & 0xff; }
export function shake256(data, outputBytes) {
  const input = typeof data === 'string' ? new TextEncoder().encode(data) : data, s = new Uint32Array(50); let pos = 0;
  for (const byte of input) { kcXor(s, pos++, byte); if (pos === KC_RATE) { kcF(s); pos = 0; } }
  kcXor(s, pos, 0x1f); kcXor(s, KC_RATE - 1, 0x80); kcF(s);
  const out = new Uint8Array(outputBytes); let read = 0;
  for (let i = 0; i < outputBytes; i++) { if (read === KC_RATE) { kcF(s); read = 0; } out[i] = kcRead(s, read++); }
  return out;
}
export const shake256Hex = (data, n) => Array.from(shake256(data, n), b => b.toString(16).padStart(2, '0')).join('');

export const GENOME_VERSION = 'shadw.terrain.genome/v2';
export function genomeFromPhrase(phrase) {
  const text = String(phrase).normalize('NFC').trim(); if (!text) throw new RangeError('the phrase must not be empty'); if (text.length > 512) throw new RangeError('the phrase must be at most 512 characters');
  const hash = shake256Hex(`${GENOME_VERSION}\n${text}`, 64); return { version: GENOME_VERSION, phrase: text, hash, seed: parseInt(hash.slice(0, 8), 16) >>> 0 };
}
export const genomeByte = (g, i) => parseInt(g.hash.slice(i * 2, i * 2 + 2), 16);
// a stream of 32-bit numbers drawn from any text under a genome: the county's own way of naming and seeding its towns
export function deriveSeed(g, label) { return parseInt(shake256Hex(`${GENOME_VERSION}/commonplace\n${g.hash}\n${label}`, 4), 16) >>> 0; }
