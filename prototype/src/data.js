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
  downtown:  { name: 'Downtown',        a: '#bb4d24', b: '#e09e4d', wall: ['#a9503a','#c46a3e','#8f4636','#b0623f'] },
  founders:  { name: "Founders Square", a: '#944123', b: '#d0b2a8', wall: ['#9a4a35','#a85a3f','#874031'] },
  riverside: { name: 'Riverside',       a: '#3d6b64', b: '#ab554c', wall: ['#7a5a6e','#6b5470','#8a6070','#9a6874'] },
  millrace:  { name: 'Millrace',        a: '#5b6378', b: '#c9a14a', wall: ['#6a6a78','#7a6e68','#5f6370'] },
  oldtown:   { name: 'Old Town',        a: '#4e3041', b: '#e0b24a', wall: ['#c98a5a','#b8794e','#d09a62','#a9684a','#c27b5a'] },
  larkspur:  { name: 'Larkspur',        a: '#6b8a4e', b: '#d96b8a', wall: ['#cfa070','#c48a60','#d8b080'] },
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
  light:   { title: 'Maple Point Lighthouse', decor: true },
};

export const JOBS = {
  diner:  [['Owner',9],['Cook',7],['Waiter',5],['Waiter',5]],
  books:  [['Owner',9],['Clerk',5]],
  ledger: [['Editor',11],['Reporter',8],['Reporter',8]],
  hall:   [['Mayor',14],['Clerk',8],['Clerk',8]],
  market: [['Manager',8],['Cashier',5],['Cashier',5]],
  bar:    [['Owner',9],['Bartender',6],['Bartender',6]],
  police: [['Chief',13],['Officer',10],['Officer',10]],
  clinic: [['Doctor',16],['Nurse',10],['Nurse',10]],
  school: [['Principal',11],['Teacher',9],['Teacher',9],['Teacher',9]],
  mill:   [['Foreman',11],['Worker',8],['Worker',8],['Worker',8],['Worker',8],['Worker',8],['Worker',8],['Worker',8]],
};
