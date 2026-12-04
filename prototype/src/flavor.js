// The country version of everything: the same simulation with a rural voice. A county town has a Sheriff's Office with deputies
// (hats and all), a county jail, a county courthouse and judge, a volunteer fire department, a feed store that sells guns and a
// roadhouse instead of a bar. The internal roles and rules do not change (a deputy is an Officer to the code); only what the
// player reads, and how the people look, does. Towns in the city themes keep the city voice.
const TOWN = { cop: 'Officer', chief: 'Chief', pd: 'Maplewood PD', roles: {}, titles: {}, rural: false, county: false };
const RURAL = {
  rural: true, county: true, cop: 'Deputy', chief: 'Sheriff', pd: "County Sheriff's Office",
  roles: { Chief: 'Sheriff', Officer: 'Deputy', 'Fire chief': 'Fire captain', Firefighter: 'Volunteer firefighter', Judge: 'County judge', Doctor: 'Country doctor', Reporter: 'Gazette reporter', Cook: 'Short-order cook', Bartender: 'Roadhouse barkeep', Cashier: 'Store clerk', Foreman: 'Elevator foreman', Teacher: 'Schoolteacher', Trainer: 'Gym hand', Gunsmith: 'Gunsmith' },
  titles: { police: "County Sheriff's Office", court: 'County Courthouse', hall: 'Town Hall and Grange', fire: 'Volunteer Fire Department', clinic: 'Rural Health Clinic', school: 'Consolidated School', diner: 'Roadside Diner', bar: 'The Roadhouse', market: 'General Store', hardware: 'Feed and Hardware', ledger: 'The County Gazette', mill: 'Grain Elevator', gym: 'Barn Gym', cafe: 'Corner Coffee', bakery: 'Farm Bakery', books: 'Used Books and Seed', gunshop: 'Feed & Firearms', tower: 'Co-op Tower', bank: 'Farmers Bank', hotel: 'Roadside Motel', shelter: 'Animal Rescue' },
  gangs: [['The Crossroads Riders', '#c8362a'], ['The Creekside Crew', '#3a78c8']], rival: ['The Rail Spur Boys', 'The Salvage Yard Outfit', 'The Dust Road Cartel'], family: 'the old families of the county',
};
export const FLAVORS = { country: RURAL, mountain: { ...RURAL, titles: { ...RURAL.titles, mill: 'Sawmill', gym: 'Lodge Gym', diner: 'Trailhead Diner' } } };
export const flavorOf = sim => FLAVORS[sim && sim.theme] || TOWN;
export const copWord = sim => flavorOf(sim).cop;
export const chiefWord = sim => flavorOf(sim).chief;
export const roleLabel = (sim, role) => (role && flavorOf(sim).roles[role]) || role;
export const isRural = sim => !!flavorOf(sim).rural;

// the town's own words, applied to its buildings once the world exists
export function applyFlavor(sim) {
  const F = flavorOf(sim); if (!F.rural) return;
  for (const b of sim.world.bldgs) { const t = F.titles[b.kind]; if (t) b.title = t; }
}
