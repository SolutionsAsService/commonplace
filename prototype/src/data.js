// Static tables: names, zones, building kinds. Colours come from theme.json (THEME.md rules T1-T9).
export const FIRST_F = ['Amara','Beth','Carmen','Dani','Elise','Farah','Greta','Hana','Iris','Joan','Keiko','Lena','Mina','Nora','Olive','Pia','Quinn','Rhea','Sana','Tess','Uma','Vera','Wren','Yara','Zoe','Ada','Bea','Cleo','Dina','Esme'];
export const FIRST_M = ['Aron','Ben','Cal','Dev','Eli','Finn','Gus','Hugo','Ivan','Jon','Kai','Leo','Milo','Nico','Omar','Pete','Ravi','Sam','Tom','Uri','Vic','Wes','Xavi','Yusuf','Zane','Abe','Bo','Cyrus','Dom','Emil'];
export const LAST = ['Adler','Bakshi','Calloway','Dunmore','Ekwueme','Farrow','Gallo','Hobart','Ito','Jansen','Kessler','Lindqvist','Moreau','Nakamura','Okoye','Pruitt','Quill','Rask','Santos','Thorne','Underhill','Vasquez','Whitaker','Yoon','Zielinski','Ashby','Brandt','Cho','Dietrich','Ferreira','Greer','Haddad','Ibarra','Jovanovic','Kowal','Larkin','Mbeki','Novak','Ortega','Petrov'];
export const HAIR = ['bun','curls','short','long','cap','bald','pony','bob','crest'];
export const HAIR_COL = ['#2a1a21','#4a2c1a','#8a4b22','#c98a3a','#d8d0c0','#a1362b','#3b3f6b','#e0b24a'];
export const SKIN = ['#f1c9a5','#e0a982','#c68a62','#9a6341','#6f4430','#f6d9bf'];
export const JACKET = ['#bb4d24','#e09e4d','#4e3041','#5b6378','#ab554c','#3d6b64','#8a3b4e','#c9a14a','#2f4a5a','#d96b3c'];
export const PANTS = ['#2a1a21','#392424','#4e3041','#2f3a48','#574d4b','#1f2a2e'];

// Zones: each gets two accents the others lack (theme rule T4).
export const ZONES = {
  downtown:  { name: 'Downtown',        a: '#d9402a', b: '#f6c91c', wall: ['#e98a5a','#f2b36a','#e56f5a','#f0c27a'] },
  founders:  { name: "Founders Square", a: '#c0392b', b: '#fcf3df', wall: ['#e0a07a','#f0c9a0','#d98a6a'] },
  riverside: { name: 'Riverside',       a: '#3a78c8', b: '#e8788a', wall: ['#8fb4e0','#b5a0d8','#e8a0b8','#7fc6c0'] },
  millrace:  { name: 'Millrace',        a: '#5b6aa8', b: '#f0a030', wall: ['#9aa6c0','#b8a89a','#8fa0b8'] },
  oldtown:   { name: 'Old Town',        a: '#e0525a', b: '#f6c91c', wall: ['#f2c48a','#f0a8a0','#a8cce8','#f4dc8a','#b8dca0'] },
  core:      { name: 'Core',            a: '#3a78c8', b: '#7fc6c0', wall: ['#8fb4d8','#9fd0e8','#a8c8e8','#7fc6c0'] },
  larkspur:  { name: 'Larkspur',        a: '#3fa59a', b: '#e8788a', wall: ['#f6d49a','#cfe6a8','#f4b8b0'] },
};

// kind: title, hours [open, close] (24h), days (0=Sun..6=Sat), interior set, sign
export const KINDS = {
  house:   { title: 'House', home: true },
  apts:    { title: 'Apartments', home: true },
  diner:   { title: 'Maplewood Diner', hours: [6, 21], days: [0,1,2,3,4,5,6], sign: 'DINER', price: 11 },
  books:   { title: 'Riverbend Books', hours: [9, 19], days: [1,2,3,4,5,6], sign: 'RIVERBEND BOOKS', price: 14 },
  ledger:  { title: 'The Maplewood Ledger', hours: [8, 18], days: [1,2,3,4,5], sign: 'LEDGER' },
  hall:    { title: 'Town Hall', hours: [8, 17], days: [1,2,3,4,5], sign: 'TOWN HALL' },
  market:  { title: 'Corner Market', hours: [7, 21], days: [0,1,2,3,4,5,6], sign: 'MARKET', price: 9 },
  bar:     { title: 'The Anchor', hours: [16, 26], days: [0,1,2,3,4,5,6], sign: 'THE ANCHOR', price: 8 },
  police:  { title: 'Maplewood PD', hours: [0, 24], days: [0,1,2,3,4,5,6], sign: 'POLICE' },
  clinic:  { title: 'Maplewood Clinic', hours: [8, 18], days: [1,2,3,4,5], sign: 'CLINIC' },
  school:  { title: 'Maplewood Elementary', hours: [8, 15], days: [1,2,3,4,5], sign: 'SCHOOL' },
  mill:    { title: 'Mill Works', hours: [6, 18], days: [1,2,3,4,5,6], sign: 'MILL WORKS' },
  cafe:    { title: 'Corner Cafe', hours: [7, 17], days: [0,1,2,3,4,5,6], sign: 'CAFE', price: 6 },
  bakery:  { title: 'Rise Bakery', hours: [6, 15], days: [1,2,3,4,5,6], sign: 'BAKERY', price: 5 },
  hardware:{ title: 'Hardware', hours: [8, 18], days: [1,2,3,4,5,6], sign: 'HARDWARE', price: 18 },
  tower:   { title: 'Office Tower', hours: [8, 19], days: [1,2,3,4,5], sign: null },
  hotel:   { title: 'Grand Hotel', hours: [0, 24], days: [0,1,2,3,4,5,6], sign: null, price: 60 },
  bank:    { title: 'First Bank', hours: [9, 17], days: [1,2,3,4,5], sign: null },
  court:   { title: 'Maplewood Courthouse', hours: [9, 17], days: [1,2,3,4,5], sign: 'COURTHOUSE' },
  fire:    { title: 'Maplewood Fire Station', hours: [0, 24], days: [0,1,2,3,4,5,6], sign: 'FIRE STATION' },
  gym:     { title: 'Ironworks Gym', hours: [6, 22], days: [0,1,2,3,4,5,6], sign: 'GYM', price: 12 },
  gunshop: { title: 'Hardy Arms', hours: [9, 18], days: [1,2,3,4,5,6], sign: 'ARMS', price: 0 },
  shelter: { title: 'Animal Shelter', hours: [9, 17], days: [1,2,3,4,5,6], sign: 'SHELTER' },
  light:   { title: 'Maple Point Lighthouse', decor: true },
};

export const JOBS = {
  diner:  [['Owner',9],['Cook',7],['Waiter',5],['Waiter',5]],
  books:  [['Owner',9],['Clerk',5]],
  ledger: [['Editor',11],['Reporter',8],['Reporter',8]],
  hall:   [['Mayor',14],['Clerk',8],['Clerk',8]],
  market: [['Manager',8],['Cashier',5],['Cashier',5]],
  bar:    [['Owner',9],['Bartender',6],['Bartender',6]],
  police: [['Chief',13],['Officer',10],['Officer',10],['Officer',10],['Officer',10]],
  fire:   [['Fire chief',15],['Firefighter',11],['Firefighter',11],['Firefighter',11]],
  gym:    [['Trainer',9],['Trainer',9]],
  clinic: [['Doctor',16],['Nurse',10],['Nurse',10]],
  school: [['Principal',11],['Teacher',9],['Teacher',9],['Teacher',9]],
  tower:  [['Analyst',14],['Analyst',14],['Analyst',14],['Accountant',13],['Accountant',13],['Receptionist',10],['Receptionist',10],['Manager',22]],
  hotel:  [['Concierge',10],['Housekeeper',7],['Housekeeper',7],['Housekeeper',7],['Manager',15]],
  bank:   [['Teller',11],['Teller',11],['Loan officer',17],['Manager',24]],
  court:  [['Judge',20],['Clerk',9],['Bailiff',10]],
  gunshop: [['Gunsmith',11],['Clerk',7]],
  shelter: [['Keeper',7],['Vet tech',9]],
  cafe:   [['Owner',8],['Barista',5]],
  bakery: [['Baker',7],['Assistant',5]],
  hardware: [['Owner',8],['Clerk',5]],
  mill:   [['Foreman',11],['Worker',8],['Worker',8],['Worker',8],['Worker',8],['Worker',8],['Worker',8],['Worker',8]],
};
