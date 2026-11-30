// Palette tokens, mirrored in ../theme.json and checked by gdada-find-gaming-theme/scripts/check_theme.py.
export const C = {
  ink: '#120808', paper: '#fbdcb2', shade: '#4e3041', light: '#e09e4d', accent: '#bb4d24', rose: '#ab554c', slate: '#5b6378', teal: '#3d6b64',
  plate: '#fbdcb2', text: '#1a0d0d',
  grass: ['#7f8c48', '#8d9750'], park: '#8d9c4e', walk: ['#d3b3a6', '#c8a79b'], road: '#474a60', plaza: ['#cda68a', '#bb9279'], water: '#3f7088', waterHi: '#78aab9', bridge: '#8a6a52',
};
export function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
export function rgb(a) { return '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
export function mix(a, b, t) { const x = hex(a), y = hex(b); return rgb(x.map((v, i) => v + (y[i] - v) * t)); }
export function shade(c, k) { return k < 0 ? mix(c, '#2a1626', -k) : mix(c, '#fff0d0', k); }
export function hash(x, y, s = 0) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
const KEYS = [
  [0, ['#150f2a', '#2a1b3d', '#4e3041']], [5, ['#1d1636', '#4e3041', '#8a4b50']], [6.5, ['#6a4a78', '#c0705a', '#f0b070']], [8, ['#7a9ab5', '#d9b89a', '#f3dcae']],
  [12, ['#6f9cc0', '#c8d6cf', '#f1e3bf']], [16, ['#8a86a8', '#e0a070', '#f6c88a']], [17.5, ['#6a4a7a', '#c8604a', '#f09a4a']], [19, ['#3a2a58', '#7a3a50', '#d0603a']],
  [20.5, ['#1c1536', '#3b2a4f', '#7a3a50']], [24, ['#150f2a', '#2a1b3d', '#4e3041']],
];
export function skyAt(h) {
  for (let i = 1; i < KEYS.length; i++) if (h <= KEYS[i][0]) { const [h0, a] = KEYS[i - 1], [h1, b] = KEYS[i], t = (h - h0) / (h1 - h0); return a.map((c, k) => mix(c, b[k], t)); }
  return KEYS[0][1];
}
// 0 = full day, 1 = full night
export function darkness(h) {
  if (h >= 8 && h <= 15.5) return 0;
  if (h > 15.5 && h < 20.5) return (h - 15.5) / 5 * 0.95;
  if (h >= 20.5 || h < 5) return 1;
  if (h >= 5 && h < 8) return 1 - (h - 5) / 3;
  return 0;
}
