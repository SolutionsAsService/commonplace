// Sprite lab (gdada-sprite-quality): a contact sheet at 3x and at game zoom, plus measured distinctness of the town's people.
import { drawPerson } from './draw_people.js';

function pick(sim) {            // one person per outfit first, then different hair styles, up to 16
  const seen = new Set(), out = [];
  for (const n of sim.npcs) { const k = n.look.outfit; if (!seen.has(k)) { seen.add(k); out.push(n); } }
  for (const n of sim.npcs) { if (out.length >= 16) break; const k = 'h' + n.look.hair; if (!seen.has(k) && !out.includes(n)) { seen.add(k); out.push(n); } }
  return out.slice(0, 16);
}
export function spriteSheet(sim, zooms = [3, 1.3]) {
  const list = pick(sim), W = 120 * list.length / 2, cv = document.createElement('canvas'); cv.width = Math.max(W, 700); cv.height = 640; const x = cv.getContext('2d');
  x.fillStyle = '#bfe6a8'; x.fillRect(0, 0, cv.width, cv.height);
  const view = z => ({ zoom: z, dpr: 1, ink: 2.3 });
  list.forEach((n, i) => {
    const col = i % 8, row = Math.floor(i / 8);
    drawPerson(x, view(2.6), { ...n, face: 1 }, 60 + col * 118, 150 + row * 170, { t: 0 });
    drawPerson(x, view(1.3), { ...n, face: -1, facey: 1 }, 60 + col * 118, 600 - (1 - row) * 0 - 0, { t: 0 });
  });
  // game-zoom strip: everyone at 1.3 with the walk pose and the back view
  list.forEach((n, i) => { const col = i % 16; drawPerson(x, view(1.3), { ...n, face: 1 }, 30 + col * 60, 505, { t: 400 + i * 40, moving: true }); drawPerson(x, view(1.3), { ...n, face: 1, facey: -1 }, 30 + col * 60, 590, { t: 700 + i * 40, moving: true }); });
  return cv;
}
export function spriteMetrics(sim, zoom = 1.3) {
  const people = sim.npcs.slice(0, 60), S = 90, items = [];
  for (const n of people) {
    const mk = flat => { const c = document.createElement('canvas'); c.width = S; c.height = 110; const g = c.getContext('2d', { willReadFrequently: true }); drawPerson(g, { zoom, dpr: 1, ink: 2.3 }, { ...n, face: 1 }, S / 2, 100, { t: 0, flat }); return g.getImageData(0, 0, S, 110).data; };
    const m = mk(true), c = mk(false); let r = 0, g = 0, b = 0, k = 0; const mask = new Uint8Array(S * 110);
    for (let i = 0; i < S * 110; i++) { if (m[i * 4 + 3] > 128) { mask[i] = 1; r += c[i * 4]; g += c[i * 4 + 1]; b += c[i * 4 + 2]; k++; } }
    items.push({ n, mask, col: [r / k, g / k, b / k], area: k });
  }
  let sum = 0, pairs = 0, twins = 0, minD = 1; const twinNames = [];
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    let inter = 0, uni = 0; const a = items[i].mask, b = items[j].mask; for (let q = 0; q < a.length; q++) { const x = a[q], y = b[q]; if (x && y) inter++; if (x || y) uni++; }
    const iou = inter / uni, dc = Math.hypot(items[i].col[0] - items[j].col[0], items[i].col[1] - items[j].col[1], items[i].col[2] - items[j].col[2]);
    sum += iou; pairs++; minD = Math.min(minD, 1 - iou); if (iou > 0.9 && dc < 40) { twins++; if (twinNames.length < 4) twinNames.push(items[i].n.name + ' / ' + items[j].n.name); }
  }
  const kinds = new Set(people.map(n => n.look.outfit)), hairs = new Set(people.map(n => n.look.hair));
  return { people: items.length, pairs, meanSilhouetteIoU: +(sum / pairs).toFixed(3), nearTwinPairs: twins, nearTwinOfPairs: `${twins}/${pairs}`, twinExamples: twinNames, outfits: kinds.size, hairStyles: hairs.size, meanHeightPx: +(items.reduce((s, o) => s + o.area, 0) / items.length).toFixed(0) };
}

// Every option of one kind on one body, for checking that nothing is broken.
import { HAIR_STYLES, FACIAL, EYE_SHAPES, MOUTHS, HATS, GLASSES, defaultLook } from './looks.js';
export function optionSheet() {
  const cv = document.createElement('canvas'); cv.width = 1000; cv.height = 900; const x = cv.getContext('2d'); x.fillStyle = '#bfe6a8'; x.fillRect(0, 0, 1400, 900);
  const base = { ...defaultLook(), hairCol: '#6b4226', skin: '#e8b88f', outfit: 'casual', f: true };
  const view = { zoom: 1.9, dpr: 1, ink: 2.3 };
  const row = (list, key, y, extra = {}) => list.forEach(([id], i) => { drawPerson(x, view, { id: 3, face: 1, age: 30, look: { ...base, ...extra, [key]: id } }, 40 + i * 48, y, { t: 0 }); x.fillStyle = '#1c1420'; x.font = '9px sans-serif'; x.textAlign = 'center'; x.fillText(id, 40 + i * 48, y + 11); });
  row(HAIR_STYLES.slice(0, 14), 'hair', 105); row(HAIR_STYLES.slice(14), 'hair', 230);
  row(FACIAL, 'beard', 355, { hair: 'short' }); row(EYE_SHAPES, 'eyeShape', 480, { hair: 'short' }); row(MOUTHS, 'mouth', 605, { hair: 'short' });
  row(HATS, 'hat', 730, { hair: 'short' }); row(GLASSES, 'glasses', 855, { hair: 'short' });
  return cv;
}

// The four isometric facings of the same people: down-right, down-left (front views), up-right, up-left (back views), standing and walking.
export function facingSheet(sim) {
  const list = pick(sim).slice(0, 8), cv = document.createElement('canvas'); cv.width = 1000; cv.height = 640; const x = cv.getContext('2d');
  x.fillStyle = '#bfe6a8'; x.fillRect(0, 0, 1000, 640);
  const view = z => ({ zoom: z, dpr: 1, ink: 2.3 }), F = [[1, false], [-1, false], [1, true], [-1, true]];
  list.forEach((n, i) => { F.forEach(([f, bk], k) => { drawPerson(x, view(2.1), { ...n, face: f, back: bk }, 70 + i * 122, 120 + k * 150, { t: 0 }); }); });
  x.fillStyle = '#1c1420'; x.font = '13px sans-serif'; ['down-right', 'down-left', 'up-right (back)', 'up-left (back)'].forEach((l, k) => x.fillText(l, 6, 130 + k * 150 - 100));
  return cv;
}
