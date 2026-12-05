// Weather and season, drawn over the world: rain and snow streaks, fog banks, the flash of a storm, a grey wash under cloud, an
// autumn warmth and a white winter wash. Everything is a pure function of the time, so a still frame is the same twice.
import { hash } from './theme.js';

const WASH = { clear: null, cloud: ['rgba(120,128,146,0.10)', 'multiply'], rain: ['rgba(96,108,134,0.22)', 'multiply'], storm: ['rgba(58,64,96,0.38)', 'multiply'], fog: ['rgba(214,220,226,0.30)', 'source-over'], snow: ['rgba(225,232,244,0.20)', 'source-over'] };

function streaks(ctx, w, h, t, dpr, n, len, slant, speed, col, width) {
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = width * dpr; ctx.lineCap = 'round'; ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const x = ((hash(i, 11) * (w + 160) + t * speed * slant) % (w + 160)) - 80, y = ((hash(i, 12) * h + t * speed) % (h + 60)) - 30, l = len * (0.6 + hash(i, 13) * 0.8) * dpr;
    ctx.moveTo(x, y); ctx.lineTo(x + slant * l * 0.35, y + l);
  }
  ctx.stroke(); ctx.restore();
}
function flakes(ctx, w, h, t, dpr, n) {
  ctx.save(); ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < n; i++) {
    const sp = 0.03 + hash(i, 21) * 0.04, x = ((hash(i, 22) * w + Math.sin(t * 0.0008 + i) * 24 + t * 0.01) % (w + 40)) - 20, y = ((hash(i, 23) * h + t * sp) % (h + 20)) - 10, r = (1.2 + hash(i, 24) * 2.2) * dpr;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  ctx.restore();
}
function fog(ctx, w, h, t, dpr) {
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const x = ((hash(i, 31) * w * 1.4 + t * 0.012 * (0.5 + hash(i, 32))) % (w * 1.4)) - w * 0.2, y = h * (0.15 + hash(i, 33) * 0.75), r = (140 + hash(i, 34) * 220) * dpr;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(230,234,238,0.34)'); g.addColorStop(1, 'rgba(230,234,238,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.restore();
}

// kind: clear | cloud | rain | storm | fog | snow; month 0..11; t in milliseconds
export function drawWeather(ctx, w, h, kind, month, t, dpr = 1) {
  const wash = WASH[kind]; if (wash) { ctx.save(); ctx.globalCompositeOperation = wash[1]; ctx.fillStyle = wash[0]; ctx.fillRect(0, 0, w, h); ctx.restore(); }
  if (kind === 'rain') streaks(ctx, w, h, t, dpr, 210, 24, 0.28, 1.1, 'rgba(200,220,245,0.75)', 1.3);
  else if (kind === 'storm') {
    streaks(ctx, w, h, t, dpr, 260, 30, 0.5, 1.7, 'rgba(180,200,230,0.6)', 1.3);
    const cyc = t % 9000; if (cyc < 140 || (cyc > 260 && cyc < 330)) { ctx.save(); ctx.fillStyle = `rgba(255,255,245,${cyc < 140 ? 0.45 : 0.3})`; ctx.fillRect(0, 0, w, h); ctx.restore(); }
  } else if (kind === 'fog') fog(ctx, w, h, t, dpr);
  else if (kind === 'snow') flakes(ctx, w, h, t, dpr, 150);
  // the season: October and November are warm and golden, deep winter is pale
  if (month === 9 || month === 10) { ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = 'rgba(230,140,60,0.10)'; ctx.fillRect(0, 0, w, h); ctx.restore(); }
  else if (month === 11 || month <= 1) { ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = 'rgba(190,210,240,0.12)'; ctx.fillRect(0, 0, w, h); ctx.restore(); }
}
export const monthOf = day => new Date(Date.UTC(2026, 9, 13 + day)).getUTCMonth();

// ---- holidays: a light touch over the world on the day itself ----
const tw = (t, i, sp) => 0.5 + 0.5 * Math.sin(t * sp + i * 7.3);
export function drawHoliday(ctx, w, h, id, t, dpr = 1, dark = 0) {
  if (id === 'halloween') {
    ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = `rgba(150,80,170,${0.12 + dark * 0.14})`; ctx.fillRect(0, 0, w, h); ctx.restore();
    if (dark > 0.1) { ctx.save(); ctx.fillStyle = 'rgba(20,10,30,0.85)'; for (let i = 0; i < 7; i++) { const x = ((hash(i, 41) * w * 1.3 + t * 0.03 * (0.6 + hash(i, 42))) % (w * 1.3)) - w * 0.15, y = h * (0.1 + hash(i, 43) * 0.5) + Math.sin(t * 0.004 + i) * 14 * dpr, s = (7 + hash(i, 44) * 6) * dpr, f = Math.sin(t * 0.02 + i * 2) * s * 0.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - s, y - s * 0.6 + f, x - s * 1.5, y + s * 0.2); ctx.quadraticCurveTo(x - s * 0.8, y + s * 0.1, x, y + s * 0.5); ctx.quadraticCurveTo(x + s * 0.8, y + s * 0.1, x + s * 1.5, y + s * 0.2); ctx.quadraticCurveTo(x + s, y - s * 0.6 + f, x, y); ctx.fill(); } ctx.restore(); }
  } else if (id === 'july4' && dark > 0.3) {
    ctx.save(); const cols = ['#ff5a4a', '#ffd84a', '#5ab4ff', '#ffffff', '#8aff7a'];
    for (let b = 0; b < 5; b++) { const period = 3200, ph = ((t + b * 700) % period) / period, n = Math.floor((t + b * 700) / period), cx = w * (0.15 + hash(n * 5 + b, 51) * 0.7), cy = h * (0.12 + hash(n * 5 + b, 52) * 0.3), r = ph * 110 * dpr, col = cols[(n + b) % 5]; if (ph > 0.9) continue;
      ctx.globalAlpha = Math.max(0, 1 - ph * 1.05); ctx.strokeStyle = col; ctx.lineWidth = 2 * dpr; ctx.beginPath(); for (let k = 0; k < 18; k++) { const a = k / 18 * 6.283; ctx.moveTo(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55 + ph * 14 * dpr); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r + ph * 22 * dpr); } ctx.stroke(); }
    ctx.restore();
  } else if (id === 'xmas' || id === 'xmaseve') {
    if (dark > 0.1) { ctx.save(); const cols = ['#ff4a4a', '#ffd84a', '#4aff7a', '#5ab4ff']; for (let i = 0; i < 46; i++) { const x = hash(i, 61) * w, y = h * (0.25 + hash(i, 62) * 0.7); ctx.globalAlpha = (0.35 + 0.65 * tw(t, i, 0.004)) * Math.min(1, dark * 2); ctx.fillStyle = cols[i % 4]; ctx.beginPath(); ctx.arc(x, y, (1.8 + hash(i, 63)) * dpr, 0, 7); ctx.fill(); } ctx.restore(); }
    ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = 'rgba(220,60,60,0.06)'; ctx.fillRect(0, 0, w, h); ctx.restore();
  } else if (id === 'valentine') {
    ctx.save(); ctx.fillStyle = '#ff7aa0'; for (let i = 0; i < 14; i++) { const x = hash(i, 71) * w + Math.sin(t * 0.002 + i) * 18 * dpr, y = h - ((hash(i, 72) * h + t * 0.03 * (0.6 + hash(i, 73))) % (h + 40)) + 20, s = (5 + hash(i, 74) * 5) * dpr; ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.moveTo(x, y + s * 0.4); ctx.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.5, y - s, x, y - s * 0.3); ctx.bezierCurveTo(x + s * 0.5, y - s, x + s, y - s * 0.4, x, y + s * 0.4); ctx.fill(); } ctx.restore();
  } else if (id === 'newyear' || id === 'nye') {
    if (id === 'newyear' || dark > 0.2) { ctx.save(); const cols = ['#ff5a8a', '#ffd84a', '#5ab4ff', '#8aff7a']; for (let i = 0; i < 70; i++) { const x = hash(i, 81) * w + Math.sin(t * 0.003 + i) * 12 * dpr, y = ((hash(i, 82) * h + t * 0.05 * (0.5 + hash(i, 83))) % (h + 20)) - 10; ctx.fillStyle = cols[i % 4]; ctx.fillRect(x, y, 3 * dpr, 5 * dpr); } ctx.restore(); }
  } else if (id === 'thanksgiving' || id === 'memorial' || id === 'labor') {
    ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = id === 'thanksgiving' ? 'rgba(230,150,60,0.08)' : 'rgba(255,255,255,0.04)'; ctx.fillRect(0, 0, w, h); ctx.restore();
  }
}
