// Palette tokens, mirrored in ../theme.json and checked by gdada-find-gaming-theme/scripts/check_theme.py.
export const C = {
  ink: '#1a1420', paper: '#fcf3df', shade: '#7a5a8a', light: '#fbc76b', accent: '#fb9045', rose: '#e8788a', slate: '#6a8ba9', teal: '#3fa59a',
  plate: '#fcf3df', text: '#1c1420',
  grass: ['#8cc45a', '#97cf63'], park: '#93cd5e', walk: ['#f6e8cc', '#ecd9b8'], road: '#8d94ad', plaza: ['#f3deb8', '#e8cb9f'], water: '#5fb3d6', waterHi: '#d4f0fa', bridge: '#c99a62',
};
export function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
export function rgb(a) { return '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
export function mix(a, b, t) { const x = hex(a), y = hex(b); return rgb(x.map((v, i) => v + (y[i] - v) * t)); }
export function shade(c, k) { return k < 0 ? mix(c, '#2a1626', -k) : mix(c, '#fff0d0', k); }
export function hash(x, y, s = 0) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
const KEYS = [
  [0, ['#150f2a', '#2a1b3d', '#4e3041']], [5, ['#1d1636', '#4e3041', '#8a4b50']], [6.5, ['#6a4a78', '#c0705a', '#f0b070']], [8, ['#7fb8e6', '#cfe3ef', '#fdf0d0']],
  [12, ['#6fb2ea', '#c4e2f2', '#fdf3d6']], [16, ['#7fb8e6', '#cfe3ef', '#ffeccd']], [17.5, ['#78aee0', '#ffd7a0', '#ffb872']], [19, ['#5a5a9a', '#c8708a', '#f09a5a']],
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
