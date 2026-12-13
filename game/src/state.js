// Ember Banner Tactics — battle state: unit creation, encounter setup,
// turn bookkeeping, and the seeded random source every roll draws from.

import { CLASSES, ENCOUNTERS } from './config.js';

let nextId = 1;

export function makeUnit(classKey, name, side, col, row) {
  const c = CLASSES[classKey];
  return {
    id: nextId++,
    classKey, name, side, col, row,
    px: col, py: row, // render position, slides toward col/row
    hp: c.hp, maxHp: c.hp,
    moved: 0,          // tiles travelled this turn (feeds Charge)
    hasMoved: false, hasActed: false,
    cooldown: 0,       // ability cooldown remaining
    shield: 0,         // bonus DEF from Shieldwall, turns left
    withered: 0,       // −3 ATK turns left
    flash: 0,          // hit-flash timer for the renderer
    dead: false,
  };
}

// A tiny deterministic RNG (mulberry32) so a battle can be replayed from
// its seed and screenshots stage the same rolls every time.
export function makeRng(seed) {
  let a = seed >>> 0 || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function newBattle(encounterIndex, seed = 20261213) {
  const enc = ENCOUNTERS[encounterIndex];
  const units = [];
  for (const [cls, name, col, row] of enc.squad) units.push(makeUnit(cls, name, 'player', col, row));
  for (const [cls, name, col, row] of enc.enemies) units.push(makeUnit(cls, name, 'enemy', col, row));
  return {
    encounterIndex,
    enc,
    map: enc.map.map((row) => row.split('')),
    units,
    turn: 1,
    phase: 'player', // 'player' | 'enemy' | 'won' | 'lost' | 'campaign'
    selectedId: null,
    mode: 'select',  // 'select' | 'attack' | 'ability'
    cursor: { col: 1, row: 4 },
    hover: null,
    log: [`${enc.name} — ${enc.objective}.`, enc.brief],
    floaters: [],    // rising damage / heal numbers
    shots: [],       // projectile streaks
    particles: [],
    banner: null,    // { text, sub, t } phase announcement
    kills: 0,
    rng: makeRng(seed + encounterIndex * 7919),
    undo: null,      // snapshot for undoing a move before acting
    enemyQueue: [],
    enemyTimer: 0,
    shake: 0,
  };
}

export const alive = (s, side) => s.units.filter((u) => !u.dead && (!side || u.side === side));
export const unitAt = (s, col, row) => s.units.find((u) => !u.dead && u.col === col && u.row === row) || null;
export const byId = (s, id) => s.units.find((u) => u.id === id) || null;
export const selected = (s) => (s.selectedId == null ? null : byId(s, s.selectedId));

export function logLine(s, text) {
  s.log.push(text);
  if (s.log.length > 40) s.log.splice(0, s.log.length - 40);
}

export function addFloater(s, col, row, text, color) {
  s.floaters.push({ col, row, text, color, t: 0 });
}

export function burst(s, col, row, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = s.rng() * Math.PI * 2;
    const v = 0.6 + s.rng() * 1.8;
    s.particles.push({
      x: col + 0.5, y: row + 0.5,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.8,
      t: 0, life: 0.45 + s.rng() * 0.4, color,
    });
  }
}

// Start-of-phase upkeep for one side: refresh actions, tick cooldowns and
// status effects, and burn anyone standing on an ember vent.
export function beginPhase(s, side) {
  for (const u of alive(s, side)) {
    u.hasMoved = false;
    u.hasActed = false;
    u.moved = 0;
    u.flash = 0;
    if (u.cooldown > 0) u.cooldown -= 1;
    if (u.shield > 0) u.shield -= 1;
    if (u.withered > 0) u.withered -= 1;
  }
}
