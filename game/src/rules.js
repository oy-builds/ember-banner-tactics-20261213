// Ember Banner Tactics — the rules engine: movement ranges (Dijkstra over
// terrain costs), attack ranges, hit/damage previews with the reason for
// every modifier, abilities, counterattacks, and win/lose checks.

import { CLASSES, COLS, ROWS, TERRAIN } from './config.js';
import { addFloater, alive, burst, logLine, unitAt } from './state.js';

export const inBounds = (col, row) => col >= 0 && col < COLS && row >= 0 && row < ROWS;
export const terrainAt = (s, col, row) => TERRAIN[s.map[row][col]];
export const dist = (a, b) => Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
export const key = (col, row) => col + ',' + row;

// Every tile a unit can end its move on, with the cheapest path cost.
// Enemies block passage; allies can be passed through but not stopped on.
export function moveRange(s, unit) {
  const budget = CLASSES[unit.classKey].move;
  const best = new Map([[key(unit.col, unit.row), 0]]);
  const queue = [{ col: unit.col, row: unit.row, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > best.get(key(cur.col, cur.row))) continue;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const col = cur.col + dc, row = cur.row + dr;
      if (!inBounds(col, row)) continue;
      const t = terrainAt(s, col, row);
      if (t.cost >= 99) continue;
      const occupant = unitAt(s, col, row);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > budget) continue;
      if (cost < (best.get(key(col, row)) ?? Infinity)) {
        best.set(key(col, row), cost);
        queue.push({ col, row, cost });
      }
    }
  }
  // Stopping tiles: unoccupied (or the unit's own start).
  const stops = new Map();
  for (const [k, cost] of best) {
    const [col, row] = k.split(',').map(Number);
    const occupant = unitAt(s, col, row);
    if (!occupant || occupant.id === unit.id) stops.set(k, { col, row, cost });
  }
  return stops;
}

// Attack reach from a tile: Manhattan ring, widened by high ground.
export function attackTiles(s, unit, fromCol = unit.col, fromRow = unit.row, ability = false) {
  let [min, max] = CLASSES[unit.classKey].range;
  if (ability && unit.classKey === 'ranger') { min = 2; max = 5; }
  if (ability && unit.classKey === 'medic') { min = 0; max = 3; }
  if (terrainAt(s, fromCol, fromRow).high && max > 1) max += 1;
  const tiles = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const d = Math.abs(col - fromCol) + Math.abs(row - fromRow);
      if (d >= min && d <= max) tiles.push({ col, row });
    }
  }
  return tiles;
}

export function canHitFrom(s, unit, target, fromCol = unit.col, fromRow = unit.row, ability = false) {
  let [min, max] = CLASSES[unit.classKey].range;
  if (ability && unit.classKey === 'ranger') { min = 2; max = 5; }
  if (ability && unit.classKey === 'medic') { min = 0; max = 3; }
  if (terrainAt(s, fromCol, fromRow).high && max > 1) max += 1;
  const d = Math.abs(target.col - fromCol) + Math.abs(target.row - fromRow);
  return d >= min && d <= max;
}

export const effectiveAtk = (u) => CLASSES[u.classKey].atk - (u.withered > 0 ? 3 : 0);
export const effectiveDef = (u) => CLASSES[u.classKey].def + (u.shield > 0 ? 3 : 0);

// The full preview the UI shows before you commit: hit chance, damage,
// and every modifier named, so a miss is never a mystery.
export function previewAttack(s, attacker, target, opts = {}) {
  const cls = CLASSES[attacker.classKey];
  const ground = terrainAt(s, target.col, target.row);
  const notes = [];
  let hit = cls.hit;
  let dmg = effectiveAtk(attacker);
  if (attacker.withered > 0) notes.push('withered −3 ATK');
  if (terrainAt(s, attacker.col, attacker.row).high && cls.range[1] > 1) {
    dmg += 2; notes.push('high ground +2');
  }
  if (opts.piercing) {
    notes.push('piercing: cover ignored');
  } else {
    if (ground.cover) { hit -= ground.cover; notes.push(`${ground.name} cover −${ground.cover}%`); }
    if (ground.guard) { dmg -= ground.guard; notes.push(`${ground.name} guard −${ground.guard}`); }
  }
  if (opts.charge) { dmg += 5; notes.push('charge +5'); }
  dmg -= effectiveDef(target);
  if (target.shield > 0) notes.push('shieldwall +3 DEF');
  hit = Math.max(5, Math.min(100, hit));
  dmg = Math.max(1, dmg);
  // Counterattack: defender strikes back if the attacker is in its range.
  let counter = null;
  if (!target.dead && canHitFrom(s, target, attacker)) {
    const cGround = terrainAt(s, attacker.col, attacker.row);
    counter = {
      hit: Math.max(5, Math.min(100, CLASSES[target.classKey].hit - cGround.cover)),
      dmg: Math.max(1, effectiveAtk(target) - cGround.guard - effectiveDef(attacker)),
    };
  }
  return { hit, dmg, notes, counter, lethal: dmg >= target.hp };
}

function applyDamage(s, target, amount, sourceName) {
  target.hp -= amount;
  target.flash = 0.35;
  addFloater(s, target.col, target.row, `−${amount}`, target.side === 'player' ? '#ff9d7a' : '#ffd76a');
  burst(s, target.col, target.row, target.side === 'player' ? '#e4572e' : '#f2c14e', 10);
  if (target.hp <= 0 && !target.dead) {
    target.hp = 0;
    target.dead = true;
    burst(s, target.col, target.row, '#ffffff', 22);
    logLine(s, `${target.name} falls${sourceName ? ` to ${sourceName}` : ''}.`);
    if (target.side === 'enemy') s.kills += 1;
  }
}

// Resolve one attack (or ability strike). Returns a short result string.
export function resolveAttack(s, attacker, target, opts = {}) {
  const p = previewAttack(s, attacker, target, opts);
  const verb = opts.verb || CLASSES[attacker.classKey].weapon;
  s.shots.push({ x1: attacker.col + 0.5, y1: attacker.row + 0.5, x2: target.col + 0.5, y2: target.row + 0.5, t: 0, color: attacker.side === 'player' ? '#ffd76a' : '#ff7a5c' });
  const roll = Math.floor(s.rng() * 100) + 1;
  if (roll > p.hit) {
    addFloater(s, target.col, target.row, 'MISS', '#cfd8e3');
    const why = p.notes.find((n) => n.includes('cover')) || 'the shot goes wide';
    logLine(s, `${attacker.name}'s ${verb} misses ${target.name} (${roll} vs ${p.hit}% — ${why}).`);
    return 'miss';
  }
  logLine(s, `${attacker.name}'s ${verb} hits ${target.name} for ${p.dmg} (${roll} vs ${p.hit}%).`);
  applyDamage(s, target, p.dmg, attacker.name);
  if (opts.splash) {
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const near = unitAt(s, target.col + dc, target.row + dr);
      if (near && near.side !== attacker.side) {
        const splash = Math.max(1, Math.floor(p.dmg / 2));
        logLine(s, `Ember splash scorches ${near.name} for ${splash}.`);
        applyDamage(s, near, splash, attacker.name);
      }
    }
    s.shake = Math.max(s.shake, 0.25);
  }
  if (opts.push && !target.dead) {
    const dc = Math.sign(target.col - attacker.col);
    const dr = Math.sign(target.row - attacker.row);
    const nc = target.col + dc, nr = target.row + dr;
    if (inBounds(nc, nr) && !unitAt(s, nc, nr) && terrainAt(s, nc, nr).cost < 99) {
      target.col = nc; target.row = nr;
      logLine(s, `${target.name} is driven back!`);
    }
  }
  if (opts.drain) {
    const healed = Math.min(attacker.maxHp - attacker.hp, Math.ceil(p.dmg / 2));
    if (healed > 0) {
      attacker.hp += healed;
      addFloater(s, attacker.col, attacker.row, `+${healed}`, '#8be28b');
      logLine(s, `${attacker.name} drains ${healed} HP.`);
    }
  }
  if (opts.wither && !target.dead) {
    target.withered = 2;
    logLine(s, `${target.name} is withered (−3 ATK, 2 turns).`);
  }
  // Counterattack, if the defender survived and can reach.
  if (!target.dead && p.counter && !opts.noCounter) {
    const cRoll = Math.floor(s.rng() * 100) + 1;
    if (cRoll <= p.counter.hit) {
      logLine(s, `${target.name} counters for ${p.counter.dmg}.`);
      applyDamage(s, attacker, p.counter.dmg, target.name);
    } else {
      addFloater(s, attacker.col, attacker.row, 'MISS', '#cfd8e3');
      logLine(s, `${target.name}'s counter misses (${cRoll} vs ${p.counter.hit}%).`);
    }
  }
  return 'hit';
}

export function resolveHeal(s, medic, target) {
  const amount = Math.min(10, target.maxHp - target.hp);
  target.hp += amount;
  addFloater(s, target.col, target.row, `+${amount}`, '#8be28b');
  burst(s, target.col, target.row, '#8be28b', 12);
  logLine(s, `${medic.name} mends ${target.name} for ${amount} HP.`);
  return amount;
}

export function resolveShieldwall(s, knight) {
  const covered = [knight, ...alive(s, 'player').filter((u) => u.id !== knight.id && dist(u, knight) === 1)];
  for (const u of covered) {
    u.shield = 2;
    addFloater(s, u.col, u.row, 'SHIELD', '#9fd8ff');
  }
  logLine(s, `${knight.name} raises Shieldwall over ${covered.map((u) => u.name).join(', ')} (+3 DEF).`);
}

// End-of-turn hazard: ember vents burn whoever is standing on them.
export function ventBurns(s, side) {
  for (const u of alive(s, side)) {
    const t = terrainAt(s, u.col, u.row);
    if (t.hazard) {
      logLine(s, `The ember vent scorches ${u.name} for ${t.hazard}.`);
      applyDamage(s, u, t.hazard, 'the vent');
    }
  }
}

// Returns 'won' | 'lost' | null and stamps the phase when the map ends.
export function checkEnd(s) {
  if (alive(s, 'enemy').length === 0) {
    s.phase = s.encounterIndex >= 2 ? 'campaign' : 'won';
    logLine(s, s.phase === 'campaign' ? 'The banner rises over Bannerfall Keep. Campaign won!' : 'Encounter won — the field is yours.');
    return 'won';
  }
  if (alive(s, 'player').length === 0) {
    s.phase = 'lost';
    logLine(s, 'The banner falls. Defeat.');
    return 'lost';
  }
  return null;
}
