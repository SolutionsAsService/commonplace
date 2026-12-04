import { mix, hash } from './theme.js';

// World themes. The default (river) keeps the original generator output byte for byte; the others change the
// water body, the ground, the planting, the wall palette and the backdrop. Rules are data, so a mod can add one.
export const WTHEMES = {
  river: { name: 'River town', blurb: 'A river with bridges, round trees and warm walls.', ground: ['#8cc45a', '#97cf63'], tuft: '#5c6a37', sand: '#f0dca8', water: '#5fb3d6', waterHi: '#d4f0fa', slab: ['#c98a56', '#a86e42', '#8a5a34'], backdrop: null, tree: 1, styles: null, tint: null, beach: 0 },
  coastal: { name: 'Coastal', blurb: 'A harbour town on a wide sea, with beaches and palms.', rw: n => (n === 'hamlet' ? 6 : 7), ground: ['#9ccf6a', '#a6d874'], tuft: '#5f7a3c', sand: '#f2e0b0', water: '#4fb0d8', waterHi: '#e2f6fb', slab: ['#d9a066', '#b87c4a', '#946236'], backdrop: 'sea', tree: 0.8, styles: [['palm', 0.5], ['round', 0.5]], tint: ['#9fd8e0', 0.18], beach: 3, light: 'Harbour Light' },
  mountain: { name: 'Mountain', blurb: 'A valley under peaks: narrow stream, pines, stone and slate.', rw: () => 3, ground: ['#7aa870', '#85b27a'], tuft: '#4a6a3e', sand: '#cfc8b8', water: '#6fb0cc', waterHi: '#e0f2f6', slab: ['#8d8a96', '#6f6c7a', '#55525e'], backdrop: 'peaks', tree: 1.5, styles: [['pine', 0.8], ['round', 0.2]], tint: ['#9aa6b8', 0.22], beach: 0, light: 'Summit Beacon' },
  desert: { name: 'Desert', blurb: 'A canal town in the sand: adobe walls, cacti, long shadows.', rw: () => 3, ground: ['#e3c07a', '#ebca86'], tuft: '#a9854a', sand: '#f2d896', water: '#46b3a8', waterHi: '#d8f5ee', slab: ['#d29a5e', '#b27a44', '#8e5e32'], backdrop: 'dunes', tree: 0.5, styles: [['cactus', 0.65], ['palm', 0.35]], tint: ['#e8b070', 0.3], beach: 0, light: 'Dune Watchtower' },
  country: { name: 'Country', blurb: 'Farm country: wheat and clover fields, dirt roads, red barn walls and a creek. Nobody asks for a gun licence.', rw: () => 2, ground: ['#b8c85a', '#c4d266'], tuft: '#6a7a2e', sand: '#e4cf94', water: '#6fb0cc', waterHi: '#e0f2f6', slab: ['#b98a4e', '#9a6e3a', '#7a5428'], backdrop: null, tree: 1.5, styles: [['round', 0.8], ['pine', 0.2]], tint: ['#c0643a', 0.14], beach: 0, fields: ['#c9c35a', '#a9bf4e', '#d6b95a', '#8fb450', '#c8cf66'], road: '#a88a5a', laws: 'free', gunshop: 'Feed & Firearms', light: 'County Beacon' },
  industrial: { name: 'Industrial', blurb: 'A foundry town: grey ground, chimneys, brick and haze.', rw: () => 4, ground: ['#8a9a72', '#94a47c'], tuft: '#56603f', sand: '#bdb6a8', water: '#6c9aae', waterHi: '#cfe0e6', slab: ['#9a7a62', '#7a5e4a', '#5a4434'], backdrop: 'stacks', tree: 0.55, styles: [['round', 0.6], ['pine', 0.4]], tint: ['#a8967e', 0.25], beach: 0, light: 'Signal Tower' },
};
export const THEME_KEYS = Object.keys(WTHEMES);
export const themeOf = w => WTHEMES[(w && w.theme) || 'river'] || WTHEMES.river;
export const tintWall = (c, th) => (th.tint ? mix(c, th.tint[0], th.tint[1]) : c);
export function treeStyle(th, x, y) {
  if (!th.styles) return undefined;
  let u = hash(x, y, 91);
  for (const [s, w] of th.styles) { u -= w; if (u <= 0) return s; }
  return th.styles[0][0];
}
