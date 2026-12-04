// Every customisable part of a person. The customiser, the NPC generator and the sprite renderer all read these lists.
export const SKINS = ['#fde0c8', '#f1c9a5', '#e8b88f', '#d9a27a', '#c68a62', '#a8714c', '#8a5a3c', '#6f4430', '#523024', '#f6d9bf', '#e9c5b0', '#c9a58f'];
export const HAIR_COLS = ['#1c1418', '#2a1a21', '#4a2c1a', '#6b4226', '#8a5a2a', '#b8793a', '#d9a441', '#f0d070', '#e8e4dc', '#a8a8b0', '#a1362b', '#d9702a', '#3a6fd0', '#7a4ad0', '#d96b8a', '#3fa59a'];
export const EYE_COLS = ['#2a1a22', '#6b3a1a', '#8a6a2a', '#3f9a4a', '#3a78c8', '#6a8ba9', '#8a3fb0', '#c0392b'];
export const CLOTH_COLS = ['#e0525a', '#fb9045', '#f6c91c', '#8cc45a', '#3fa59a', '#3a78c8', '#7a4ad0', '#e8788a', '#fcf3df', '#a8a8b0', '#5a6a86', '#3a3f52', '#2f4a7a', '#8a5a2a', '#1c1418', '#bb4d24'];
export const HAIR_STYLES = [['short', 'Short'], ['crop', 'Side part'], ['buzz', 'Buzz'], ['spiky', 'Spiky'], ['flattop', 'Flat top'], ['slick', 'Slick'], ['curtains', 'Curtains'], ['messy', 'Messy'], ['undercut', 'Undercut'], ['mullet', 'Mullet'], ['pixie', 'Pixie'], ['bob', 'Bob'], ['long', 'Long'], ['xlong', 'Extra long'], ['wavy', 'Wavy'], ['pony', 'Ponytail'], ['hpony', 'High pony'], ['twin', 'Twin tails'], ['pigtail', 'Braids'], ['bun', 'Bun'], ['topknot', 'Top knot'], ['dbuns', 'Double buns'], ['afro', 'Afro'], ['curls', 'Curls'], ['dreads', 'Dreads'], ['mohawk', 'Mohawk'], ['headband', 'Headband'], ['bald', 'Bald']];
export const FACE_SHAPES = [['round', 'Round'], ['oval', 'Oval'], ['square', 'Square'], ['heart', 'Heart']];
export const EYE_SHAPES = [['round', 'Round'], ['almond', 'Almond'], ['wide', 'Wide'], ['sleepy', 'Sleepy'], ['sparkle', 'Sparkle'], ['small', 'Small'], ['lash', 'Lashes']];
export const BROWS = [['thin', 'Thin'], ['thick', 'Thick'], ['arched', 'Arched'], ['straight', 'Straight'], ['bushy', 'Bushy'], ['none', 'None']];
export const NOSES = [['dot', 'Dot'], ['button', 'Button'], ['long', 'Long'], ['none', 'None']];
export const MOUTHS = [['smile', 'Smile'], ['grin', 'Grin'], ['neutral', 'Neutral'], ['smirk', 'Smirk'], ['open', 'Open'], ['pout', 'Pout'], ['angry', 'Cross'], ['sleepy', 'Sleepy']];
export const FACIAL = [['none', 'None'], ['stubble', 'Stubble'], ['stache', 'Moustache'], ['handlebar', 'Handlebar'], ['goatee', 'Goatee'], ['soul', 'Soul patch'], ['beard', 'Beard'], ['full', 'Full beard'], ['chops', 'Mutton chops']];
export const GLASSES = [['none', 'None'], ['round', 'Round'], ['square', 'Square'], ['shades', 'Sunglasses'], ['half', 'Half rim'], ['cat', 'Cat eye']];
export const HATS = [['none', 'None'], ['beanie', 'Beanie'], ['cap', 'Cap'], ['beret', 'Beret'], ['cowboy', 'Cowboy'], ['headphones', 'Headphones'], ['bandana', 'Bandana'], ['party', 'Party hat']];
export const EARRINGS = [['none', 'None'], ['stud', 'Studs'], ['hoop', 'Hoops'], ['drop', 'Drops']];
export const NECK = [['none', 'None'], ['scarf', 'Scarf'], ['necklace', 'Necklace'], ['tie', 'Tie']];
export const BAGS = [['none', 'None'], ['backpack', 'Backpack'], ['shoulder', 'Shoulder bag']];
export const SHOES = [['sneakers', 'Sneakers'], ['boots', 'Boots'], ['flats', 'Flats'], ['heels', 'Heels']];
export const BOTTOMS = [['pants', 'Pants'], ['shorts', 'Shorts'], ['skirt', 'Skirt'], ['joggers', 'Joggers']];
export const SLEEVES = [['long', 'Long'], ['short', 'Short'], ['none', 'Sleeveless']];
export const OUTFIT_LIST = [['casual', 'Jacket and tee'], ['hoodie', 'Hoodie'], ['dress', 'Dress'], ['suit', 'Suit'], ['uniform', 'Uniform'], ['coat', 'Lab coat'], ['scrubs', 'Scrubs'], ['apron', 'Apron'], ['overall', 'Hi-vis vest'], ['student', 'Student'], ['senior', 'Cardigan'], ['kid', 'Kid']];
export const BODIES = [['0.9,0.88', 'Petite'], ['0.96,0.94', 'Slim'], ['1,1', 'Average'], ['1.05,1.14', 'Sturdy'], ['1.1,1.28', 'Broad'], ['1.08,1.22,1', 'Muscular'], ['0.98,1.3', 'Heavy']];

// A complete default look; the customiser edits a copy.
export function defaultLook() {
  return { faceShape: 'round', eyeShape: 'round', brows: 'thin', nose: 'dot', mouth: 'smile', freckles: false, mole: false, scar: false, blush: true, lip: null, shadow: null,
    beard: 'none', beardCol: null, glasses: 'none', hat: 'none', hatCol: '#e0525a', ear: 'none', neck: 'none', neckCol: '#e0525a', bag: 'none', outfit: 'casual',
    jacket: '#8a6b3a', shirt: '#fcf3df', pants: '#2a1a21', shoeStyle: 'sneakers', shoeCol: '#fcf3df', bottom: 'pants', sleeve: 'long', hair: 'bun', hairCol: '#2a1a21', skin: '#c68a62', eyes: '#6b3a1a', h: 1, wide: 1, muscle: 0 };
}
const pk = (rng, a) => a[Math.floor(rng.next() * a.length)];
const ids = list => list.map(x => x[0]);
// Random but plausible look for an NPC (sex and age steer a few choices).
export function randomLook(rng, sex, age) {
  const f = sex === 'f', L = defaultLook(), kid = age < 13, teen = age < 18;
  L.skin = pk(rng, SKINS); L.hairCol = age > 62 ? pk(rng, ['#e8e4dc', '#a8a8b0', '#e8e4dc', '#6b4226']) : pk(rng, HAIR_COLS); L.eyes = pk(rng, EYE_COLS);
  const male = ['short', 'crop', 'buzz', 'spiky', 'flattop', 'slick', 'curtains', 'messy', 'undercut', 'mullet', 'afro', 'curls', 'mohawk', 'bald', 'dreads'];
  const fem = ['bob', 'long', 'xlong', 'wavy', 'pony', 'hpony', 'twin', 'pigtail', 'bun', 'topknot', 'dbuns', 'pixie', 'afro', 'curls', 'headband', 'short', 'messy'];
  L.hair = kid ? pk(rng, ['short', 'messy', 'pigtail', 'twin', 'pony', 'curls']) : pk(rng, f ? fem : male); if (age > 70 && rng.chance(0.4)) L.hair = f ? 'bun' : 'bald';
  L.faceShape = pk(rng, ids(FACE_SHAPES)); L.eyeShape = pk(rng, ids(EYE_SHAPES)); L.brows = pk(rng, ids(BROWS).filter(b => b !== 'none')); L.nose = pk(rng, ids(NOSES)); L.mouth = pk(rng, ['smile', 'smile', 'grin', 'neutral', 'smirk', 'open', 'pout']);
  L.freckles = rng.chance(0.18); L.mole = rng.chance(0.1); L.scar = rng.chance(0.04); L.blush = rng.chance(0.6); L.lip = f && rng.chance(0.4) ? pk(rng, ['#d9402a', '#c0392b', '#e8788a', '#8a3b4e']) : null;
  L.beard = !f && age > 18 && rng.chance(0.38) ? pk(rng, ids(FACIAL).filter(b => b !== 'none')) : 'none'; L.beardCol = null;
  L.glasses = rng.chance(0.2) ? pk(rng, ['round', 'square', 'half', 'cat', 'shades']) : 'none';
  L.hat = rng.chance(0.12) ? pk(rng, ['beanie', 'cap', 'beret', 'bandana']) : 'none'; L.hatCol = pk(rng, CLOTH_COLS);
  L.ear = f ? pk(rng, ['none', 'stud', 'hoop', 'drop', 'none']) : rng.chance(0.1) ? 'stud' : 'none';
  L.neck = rng.chance(0.18) ? pk(rng, ['scarf', 'necklace']) : 'none'; L.neckCol = pk(rng, CLOTH_COLS);
  L.bag = teen && rng.chance(0.6) ? 'backpack' : rng.chance(0.12) ? pk(rng, ['backpack', 'shoulder']) : 'none';
  L.jacket = pk(rng, CLOTH_COLS); L.shirt = pk(rng, ['#fcf3df', '#fcf3df', '#e8788a', '#f6c91c', '#3fa59a', '#a8c8f0']); L.pants = pk(rng, ['#2a1a21', '#392424', '#4e3041', '#2f3a48', '#574d4b', '#1f2a2e', '#3a78c8', '#8a5a2a']);
  L.shoeStyle = pk(rng, ['sneakers', 'sneakers', 'boots', 'flats']); L.shoeCol = pk(rng, ['#fcf3df', '#2a1a21', '#8a5a2a', '#e0525a']);
  L.bottom = f && rng.chance(0.2) ? 'skirt' : kid && rng.chance(0.5) ? 'shorts' : 'pants'; L.sleeve = rng.chance(0.2) ? 'short' : 'long';
  L.h = kid ? rng.range(0.68, 0.78) : teen ? rng.range(0.86, 0.96) : rng.range(0.9, 1.1); L.wide = kid ? 0.9 : rng.range(0.9, 1.15);
  return L;
}
