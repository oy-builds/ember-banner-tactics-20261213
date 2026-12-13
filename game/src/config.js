// Ember Banner Tactics — static data: terrain, unit classes, and the three
// encounters of the campaign. No logic lives here; rules.js reads these tables.

export const COLS = 12;
export const ROWS = 9;

// Terrain keyed by the map character. cost = movement points to enter,
// cover = hit-chance penalty for attackers shooting into the tile,
// guard = flat damage reduction for a defender standing there.
export const TERRAIN = {
  '.': { name: 'Emberfield', cost: 1, cover: 0, guard: 0, blurb: 'Open ash-grass. No cover.' },
  '=': { name: 'Old Road', cost: 1, cover: 0, guard: 0, blurb: 'Fast ground, no cover.' },
  'f': { name: 'Cinderwood', cost: 2, cover: 25, guard: 1, blurb: 'Cost 2 · +25 cover · −1 damage taken.' },
  'h': { name: 'Signal Hill', cost: 2, cover: 10, guard: 0, high: true, blurb: 'Cost 2 · high ground: +1 range, +2 damage, +10 cover.' },
  'r': { name: 'Broken Ruin', cost: 2, cover: 20, guard: 2, blurb: 'Cost 2 · +20 cover · −2 damage taken.' },
  'w': { name: 'Ashwater', cost: 99, cover: 0, guard: 0, blurb: 'Impassable.' },
  'v': { name: 'Ember Vent', cost: 1, cover: 0, guard: 0, hazard: 3, blurb: 'Burns for 3 at the end of your turn.' },
  'B': { name: 'Banner Stone', cost: 1, cover: 10, guard: 1, blurb: 'The old standard. Hold it for +10 cover, −1 damage.' },
};

// Unit classes. range is [min, max] in Manhattan tiles. ability is the
// once-per-turn special action described on the unit card.
export const CLASSES = {
  knight: {
    title: 'Banner Knight', glyph: 'K', hp: 30, move: 4, atk: 9, def: 3, range: [1, 1], hit: 90,
    weapon: 'Oathblade', ability: 'Shieldwall', cooldown: 3,
    abilityText: 'Raise the banner: self and adjacent allies gain +3 DEF until your next turn.',
    blurb: 'Armoured anchor. Holds the line so others can shoot.',
  },
  ranger: {
    title: 'Longbow Ranger', glyph: 'R', hp: 20, move: 5, atk: 8, def: 1, range: [2, 4], hit: 85,
    weapon: 'Yew Longbow', ability: 'Piercing Shot', cooldown: 2,
    abilityText: 'A shot that ignores cover and guard. Range 2–5.',
    blurb: 'Kites at range. Useless up close — keep enemies two tiles away.',
  },
  mage: {
    title: 'Ember Mage', glyph: 'M', hp: 18, move: 4, atk: 10, def: 0, range: [1, 3], hit: 80,
    weapon: 'Cinder Staff', ability: 'Ember Nova', cooldown: 3,
    abilityText: 'Blast an enemy: full damage to the target, half to every neighbour.',
    blurb: 'Fragile artillery. Splash punishes clustered enemies.',
  },
  medic: {
    title: 'Field Medic', glyph: '✚', hp: 21, move: 5, atk: 5, def: 1, range: [1, 2], hit: 85,
    weapon: 'Sling', ability: 'Mend', cooldown: 1,
    abilityText: 'Restore 10 HP to an ally within 3 tiles (or yourself).',
    blurb: 'Keeps the banner standing. Mend every turn, sling when idle.',
  },
  rider: {
    title: 'Spear Rider', glyph: 'S', hp: 24, move: 7, atk: 8, def: 2, range: [1, 1], hit: 88,
    weapon: 'Ash Spear', ability: 'Charge', cooldown: 2,
    abilityText: 'Strike after moving 3+ tiles: +5 damage and the target is pushed back.',
    blurb: 'Fastest unit on the field. Long approaches hit hardest.',
  },
  brute: {
    title: 'Ash Brute', glyph: 'B', hp: 34, move: 4, atk: 11, def: 2, range: [1, 1], hit: 82,
    weapon: 'Slag Maul', ability: 'Thick Hide', cooldown: 0,
    abilityText: 'Enemy heavy with 34 HP. Slow, enormous, hits like a falling chimney.',
    blurb: 'Do not trade blows fairly. Kite it or burst it down.',
  },
  archer: {
    title: 'Cinder Archer', glyph: 'A', hp: 19, move: 5, atk: 7, def: 1, range: [2, 4], hit: 84,
    weapon: 'Charwood Bow', ability: 'Soft-Target Hunter', cooldown: 0,
    abilityText: 'Enemy skirmisher. Its AI hunts your medic and mage first.',
    blurb: 'Break its line with ruins and woods, then close in.',
  },
  acolyte: {
    title: 'Hex Acolyte', glyph: 'H', hp: 20, move: 4, atk: 9, def: 1, range: [1, 3], hit: 82,
    weapon: 'Hex Brand', ability: 'Wither', cooldown: 2,
    abilityText: 'Drains life and withers: −3 ATK for two turns.',
    blurb: 'Heals off your front line. Kill it before it snowballs.',
  },
  raider: {
    title: 'Ember Raider', glyph: 'E', hp: 23, move: 6, atk: 8, def: 1, range: [1, 1], hit: 88,
    weapon: 'Hook Blade', ability: 'Wide Runner', cooldown: 0,
    abilityText: 'Enemy runner, move 6. Circles wide to reach your back line.',
    blurb: 'Fast and fragile. A rider charge ends it.',
  },
};

// The campaign: three maps, each one a complete battle that ends.
// squad/enemies are [classKey, name, col, row].
export const ENCOUNTERS = [
  {
    name: 'I · The Ember Ford',
    objective: 'Rout the ash-host holding the ford',
    brief: 'Ashwater splits the field. The road bridge is fast — and exposed. Woods and ruins are your armour.',
    map: [
      '....ff...h..',
      '..f....ww...',
      '....r.ww..f.',
      '.==..=ww....',
      '=====B=====.',
      '.==..=ww..r.',
      '....f.ww....',
      '..h...ww..f.',
      '....ff...h..',
    ],
    squad: [
      ['knight', 'Ser Branna', 1, 4],
      ['ranger', 'Tilo', 0, 2],
      ['mage', 'Ondine', 0, 6],
      ['medic', 'Pell', 1, 6],
      ['rider', 'Sef', 1, 2],
    ],
    enemies: [
      ['raider', 'Raider Vex', 9, 3],
      ['archer', 'Archer Mu', 10, 1],
      ['brute', 'Brute Ghor', 9, 5],
      ['acolyte', 'Acolyte Senn', 10, 7],
      ['raider', 'Raider Ilo', 8, 6],
    ],
  },
  {
    name: 'II · The Ashen Orchard',
    objective: 'Clear the orchard — vents burn the careless',
    brief: 'Rows of cinderwood break every sightline. Ember vents scorch anyone who ends a turn on them — bait brutes onto them.',
    map: [
      '.f..f....f..',
      '..f...vv..h.',
      '.f..r....f..',
      '....f..f....',
      '.h...B...r..',
      '....f..f....',
      '.f..r....f..',
      '..f...vv..h.',
      '.f..f....f..',
    ],
    squad: [
      ['knight', 'Ser Branna', 1, 4],
      ['ranger', 'Tilo', 0, 1],
      ['mage', 'Ondine', 0, 7],
      ['medic', 'Pell', 1, 6],
      ['rider', 'Sef', 1, 2],
    ],
    enemies: [
      ['brute', 'Brute Ghor', 8, 4],
      ['archer', 'Archer Mu', 10, 2],
      ['archer', 'Archer Da', 10, 6],
      ['acolyte', 'Acolyte Senn', 9, 4],
      ['raider', 'Raider Vex', 8, 1],
      ['raider', 'Raider Ilo', 8, 7],
    ],
  },
  {
    name: 'III · Bannerfall Keep',
    objective: 'Break the keep guard and raise the banner',
    brief: 'Ruins for cover, hills for your archers, and the Banner Stone at the gate. Their captain holds the centre.',
    map: [
      '..h..rr..h..',
      '.r...rr...r.',
      '....f..f....',
      '..v......v..',
      '.f...BB...f.',
      '..v......v..',
      '....f..f....',
      '.r...rr...r.',
      '..h..rr..h..',
    ],
    squad: [
      ['knight', 'Ser Branna', 1, 4],
      ['ranger', 'Tilo', 0, 2],
      ['mage', 'Ondine', 0, 6],
      ['medic', 'Pell', 1, 6],
      ['rider', 'Sef', 1, 2],
    ],
    enemies: [
      ['brute', 'Captain Rho', 8, 4],
      ['acolyte', 'Acolyte Senn', 9, 3],
      ['acolyte', 'Acolyte Wren', 9, 5],
      ['archer', 'Archer Mu', 10, 1],
      ['archer', 'Archer Da', 10, 7],
      ['raider', 'Raider Vex', 8, 2],
      ['raider', 'Raider Ilo', 8, 6],
    ],
  },
];
