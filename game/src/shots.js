// Ember Banner Tactics — staged scenes for screenshots (?shot=cover etc).
// Each preset drives the real battle state into a representative moment:
// a mid-battle decision, an ability target, the enemy phase, and victory.

import { newBattle } from './state.js';

function place(s, name, col, row, hp) {
  const u = s.units.find((x) => x.name === name);
  if (!u) return null;
  u.col = col; u.row = row; u.px = col; u.py = row;
  if (hp != null) u.hp = hp;
  return u;
}

function select(s, name, mode = 'select') {
  const u = s.units.find((x) => x.name === name);
  s.selectedId = u ? u.id : null;
  s.mode = mode;
  if (u) s.cursor = { col: u.col, row: u.row };
  return u;
}

export function shotBattle(name) {
  if (name === 'ability') {
    const s = newBattle(1);
    s.turn = 4;
    place(s, 'Ser Branna', 6, 4, 24).shield = 2;
    place(s, 'Tilo', 3, 2, 17);
    place(s, 'Ondine', 5, 4, 18);
    place(s, 'Pell', 4, 6, 21);
    place(s, 'Sef', 6, 6, 19);
    place(s, 'Brute Ghor', 7, 4, 26);
    place(s, 'Acolyte Senn', 7, 3, 15);
    place(s, 'Raider Vex', 8, 4, 12);
    place(s, 'Archer Mu', 10, 2, 19);
    place(s, 'Archer Da', 10, 6, 14);
    place(s, 'Raider Ilo', 9, 7, 23);
    select(s, 'Ondine', 'ability');
    s.hover = { col: 7, row: 4 };
    s.log = [
      'II · The Ashen Orchard — clear the orchard.',
      "Sef's Ash Spear hits Raider Vex for 7 (54 vs 88%).",
      'Ser Branna raises Shieldwall over Ser Branna, Ondine (+3 DEF).',
      'Ondine readies Ember Nova — splash will catch Senn and Vex.',
    ];
    return s;
  }
  if (name === 'enemy') {
    const s = newBattle(2);
    s.turn = 5;
    s.phase = 'enemy';
    place(s, 'Ser Branna', 6, 4, 19).shield = 1;
    place(s, 'Tilo', 2, 1, 14);
    place(s, 'Ondine', 3, 6, 11);
    place(s, 'Pell', 4, 5, 16);
    place(s, 'Sef', 6, 2, 17);
    place(s, 'Captain Rho', 7, 4, 22);
    place(s, 'Acolyte Senn', 8, 3, 13);
    place(s, 'Acolyte Wren', 8, 5, 20);
    place(s, 'Archer Mu', 10, 1, 12);
    place(s, 'Archer Da', 10, 7, 19);
    place(s, 'Raider Vex', 7, 6, 9);
    for (const u of s.units) if (u.name === 'Raider Ilo') { u.dead = true; u.hp = 0; }
    s.kills = 1;
    s.hover = { col: 7, row: 4 };
    s.banner = { text: 'ENEMY TURN', sub: 'The keep guard answers — hold the ruins and woods', t: 0.15 };
    s.log = [
      "Tilo's Yew Longbow hits Archer Mu for 7 (31 vs 75% — Broken Ruin cover −20%).",
      "Captain Rho's Slag Maul hits Ser Branna for 5 (shieldwall +3 DEF).",
      "Acolyte Senn's Wither hits Ondine for 6 — Ondine is withered (−3 ATK).",
      'Raider Vex circles wide toward Pell…',
    ];
    return s;
  }
  if (name === 'victory') {
    const s = newBattle(2);
    s.turn = 7;
    s.phase = 'campaign';
    s.kills = 7;
    place(s, 'Ser Branna', 5, 4, 21);
    place(s, 'Tilo', 4, 2, 15);
    place(s, 'Ondine', 4, 6, 12);
    place(s, 'Pell', 5, 6, 18);
    place(s, 'Sef', 6, 4, 16);
    for (const u of s.units) if (u.side === 'enemy') { u.dead = true; u.hp = 0; }
    s.log = [
      "Sef's Charge hits Captain Rho for 13 (18 vs 88%) — Captain Rho falls to Sef.",
      'The keep guard breaks. The ash-host scatters into the cinderwood.',
      'Ser Branna raises the ember banner over Bannerfall Keep.',
      'Campaign won in 7 turns — all five banner-sworn standing.',
    ];
    return s;
  }
  // cover (default): mid-battle at the ford, ranger deciding a shot.
  const s = newBattle(0);
  s.turn = 3;
  place(s, 'Ser Branna', 5, 4, 26).shield = 2;
  place(s, 'Tilo', 5, 3, 20);
  place(s, 'Ondine', 3, 6, 18);
  place(s, 'Pell', 4, 5, 19);
  place(s, 'Sef', 6, 4, 22);
  place(s, 'Brute Ghor', 8, 4, 21);
  place(s, 'Raider Vex', 8, 3, 14);
  place(s, 'Archer Mu', 10, 2, 19);
  place(s, 'Acolyte Senn', 9, 6, 20);
  place(s, 'Raider Ilo', 9, 5, 17);
  const ondine = s.units.find((u) => u.name === 'Ondine');
  ondine.hasActed = true; ondine.hasMoved = true;
  select(s, 'Tilo');
  s.hover = { col: 8, row: 4 };
  s.log = [
    'I · The Ember Ford — rout the ash-host holding the ford.',
    "Ondine's Cinder Staff hits Raider Vex for 8 (42 vs 80%).",
    'Ser Branna raises Shieldwall over Ser Branna, Tilo, Sef (+3 DEF).',
    'Tilo lines up Brute Ghor across the bridge — blue tiles move, preview prices the shot.',
  ];
  return s;
}
