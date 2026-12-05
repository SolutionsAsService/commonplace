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
