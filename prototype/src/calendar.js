// The calendar: the real weekday and date of every game day (day 0 is Tuesday 13 October 2026), and the holidays that fall on them.
// Major holidays close the shops, offices and schools; every holiday lifts the town's mood and gives the player things to do
// (see holidays.js). Pure functions of the day number, so a replay sees the same year.
export const START_UTC = Date.UTC(2026, 9, 13);
export const dateOfDay = day => { const d = new Date(START_UTC + day * 86400000); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), dow: d.getUTCDay() }; };
// the nth given weekday of a month (n = 1..4) or the last one (n = -1)
const nthDow = (y, m, dow, n) => { if (n > 0) { const first = new Date(Date.UTC(y, m, 1)).getUTCDay(); return 1 + ((dow - first + 7) % 7) + (n - 1) * 7; } const last = new Date(Date.UTC(y, m + 1, 0)); return last.getUTCDate() - ((last.getUTCDay() - dow + 7) % 7); };
// Easter Sunday (the anonymous Gregorian algorithm)
export const easterOf = y => { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return [mo - 1, da]; };
export const HOLIDAYS = [
  { id: 'newyear', name: "New Year's Day", major: true, on: (y, m, d) => m === 0 && d === 1, gift: false, blurb: 'A quiet, bleary morning. Almost everything is shut.' },
  { id: 'valentine', name: "Valentine's Day", major: false, on: (y, m, d) => m === 1 && d === 14, gift: true, blurb: 'Cards, flowers and nervous people.' },
  { id: 'easter', name: 'Easter Sunday', major: false, on: (y, m, d) => { const [em, ed] = easterOf(y); return m === em && d === ed; }, gift: false, blurb: 'Church bells, painted eggs and a hunt on the green.' },
  { id: 'mothers', name: "Mother's Day", major: false, on: (y, m, d) => m === 4 && d === nthDow(y, 4, 0, 2), gift: true, blurb: 'Flowers, cards and breakfast in bed.' },
  { id: 'fathers', name: "Father's Day", major: false, on: (y, m, d) => m === 5 && d === nthDow(y, 5, 0, 3), gift: true, blurb: 'Ties, tools and a barbecue.' },
  { id: 'graduation', name: 'Graduation Day', major: false, on: (y, m, d) => m === 5 && d === 4, gift: false, blurb: 'Caps in the air on the school lawn; the last day of the school year.' },
  { id: 'memorial', name: 'Memorial Day', major: true, on: (y, m, d) => m === 4 && d === nthDow(y, 4, 1, -1), gift: false, blurb: 'Flags, a parade and a long weekend.' },
  { id: 'july4', name: 'Fourth of July', major: true, on: (y, m, d) => m === 6 && d === 4, gift: false, blurb: 'Barbecues all day and fireworks over the town at night.' },
  { id: 'labor', name: 'Labor Day', major: true, on: (y, m, d) => m === 8 && d === nthDow(y, 8, 1, 1), gift: false, blurb: 'The last long weekend of summer.' },
  { id: 'halloween', name: 'Halloween', major: false, on: (y, m, d) => m === 9 && d === 31, gift: false, blurb: 'Costumes, pumpkins and children out after dark for sweets.' },
  { id: 'thanksgiving', name: 'Thanksgiving', major: true, on: (y, m, d) => m === 10 && d === nthDow(y, 10, 4, 4), gift: true, blurb: 'Families around a table. The shops are shut.' },
  { id: 'xmaseve', name: 'Christmas Eve', major: false, on: (y, m, d) => m === 11 && d === 24, gift: true, blurb: 'Last-minute shopping, lights and carols.' },
  { id: 'xmas', name: 'Christmas Day', major: true, on: (y, m, d) => m === 11 && d === 25, gift: true, blurb: 'Presents, family, and the whole town closed.' },
  { id: 'nye', name: "New Year's Eve", major: false, on: (y, m, d) => m === 11 && d === 31, gift: false, blurb: 'Parties until midnight.' },
];
const holidayCache = new Map();
export function holidayOnDay(day) {
  if (holidayCache.has(day)) return holidayCache.get(day); const { y, m, d } = dateOfDay(day); const h = HOLIDAYS.find(h => h.on(y, m, d)) || null; const r = h ? { ...h, year: y } : null; holidayCache.set(day, r); return r;
}
// the next holiday strictly after today
export function nextHoliday(day) { for (let i = 1; i < 400; i++) { const h = holidayOnDay(day + i); if (h) return { ...h, inDays: i }; } return null; }
// these keep serving on a major holiday: food, drink, beds, emergency services and homes
const OPEN_ALWAYS = new Set(['diner', 'bar', 'hotel', 'police', 'fire', 'house', 'apts', 'light', 'cafe']);
// school holidays: the long summer break, Christmas and spring break
export function termBreak(day) { const { m, d } = dateOfDay(day); if ((m === 5 && d >= 5) || m === 6 || (m === 7 && d <= 24)) return { id: 'summer', name: 'summer break' }; if ((m === 11 && d >= 20) || (m === 0 && d <= 3)) return { id: 'winter', name: 'winter break' }; if (m === 2 && d >= 22 && d <= 29) return { id: 'spring', name: 'spring break' }; return null; }
export const closedOnHoliday = (kind, t) => { const day = Math.floor(t / 1440), h = holidayOnDay(day); if (kind === 'school' && termBreak(day)) return true; return !!(h && h.major && !OPEN_ALWAYS.has(kind)); };
// shop sales: the day after Thanksgiving, the long weekends, post-Christmas clearance and the January sale
const SALE_KINDS = new Set(['market', 'hardware', 'books', 'bakery', 'cafe', 'gym']);
export function saleOnDay(day) {
  const { m, d, dow } = dateOfDay(day), prev = holidayOnDay(day - 1), h = holidayOnDay(day);
  if (prev && prev.id === 'thanksgiving') return { name: 'Black Friday sale', off: 0.25 };
  if (h && (h.id === 'memorial' || h.id === 'labor')) return { name: `${h.name} sale`, off: 0.15 };
  if (m === 11 && d >= 26) return { name: 'Christmas clearance', off: 0.2 };
  if (m === 0 && d >= 2 && d <= 8) return { name: 'January sale', off: 0.1 };
  return null;
}
export const saleFactor = (kind, t) => { if (!SALE_KINDS.has(kind)) return 1; const s = saleOnDay(Math.floor(t / 1440)); return s ? 1 - s.off : 1; };
// a notice for the player, unless a time skip is running (a year of skipping must not queue a year of notices)
// (it goes to the journal as news, not as a pop-up, so a holiday never interrupts what you are doing)
export const noteQuiet = (sim, alert, logFn) => { if (!sim.skipping && logFn) logFn(sim, alert.kind, `${alert.title}: ${alert.text}`, [], true); };
