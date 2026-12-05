// The calendar: the real weekday and date of every game day (day 0 is Tuesday 13 October 2026), and the holidays that fall on them.
// Major holidays close the shops, offices and schools; every holiday lifts the town's mood and gives the player things to do
// (see holidays.js). Pure functions of the day number, so a replay sees the same year.
export const START_UTC = Date.UTC(2026, 9, 13);
export const dateOfDay = day => { const d = new Date(START_UTC + day * 86400000); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), dow: d.getUTCDay() }; };
// the nth given weekday of a month (n = 1..4) or the last one (n = -1)
const nthDow = (y, m, dow, n) => { if (n > 0) { const first = new Date(Date.UTC(y, m, 1)).getUTCDay(); return 1 + ((dow - first + 7) % 7) + (n - 1) * 7; } const last = new Date(Date.UTC(y, m + 1, 0)); return last.getUTCDate() - ((last.getUTCDay() - dow + 7) % 7); };
export const HOLIDAYS = [
  { id: 'newyear', name: "New Year's Day", major: true, on: (y, m, d) => m === 0 && d === 1, gift: false, blurb: 'A quiet, bleary morning. Almost everything is shut.' },
  { id: 'valentine', name: "Valentine's Day", major: false, on: (y, m, d) => m === 1 && d === 14, gift: true, blurb: 'Cards, flowers and nervous people.' },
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
export const closedOnHoliday = (kind, t) => { const h = holidayOnDay(Math.floor(t / 1440)); return !!(h && h.major && !OPEN_ALWAYS.has(kind)); };
