// Ember Banner Tactics — the ash-host AI. Each enemy scores every tile it
// can reach against every target it could strike from there, weighing
// expected damage, kills, cover for itself, and a taste for soft targets
// (medic and mage first), then moves and attacks with the best plan.

import { CLASSES } from './config.js';
import { canHitFrom, moveRange, previewAttack, resolveAttack, terrainAt } from './rules.js';
import { alive, logLine } from './state.js';

const SOFT = { medic: 6, mage: 5, ranger: 3, rider: 1, knight: 0 };

function planFor(s, enemy) {
  const stops = [...moveRange(s, enemy).values()];
  const targets = alive(s, 'player');
  let best = null;
  for (const stop of stops) {
    const ground = terrainAt(s, stop.col, stop.row);
    const shelter = ground.cover * 0.08 + ground.guard * 1.2 - (ground.hazard ? 9 : 0);
    for (const target of targets) {
      if (!canHitFrom(s, enemy, target, stop.col, stop.row)) continue;
      // Preview as if already standing on the stop tile.
      const saved = { col: enemy.col, row: enemy.row };
      enemy.col = stop.col; enemy.row = stop.row;
      const p = previewAttack(s, enemy, target, enemy.classKey === 'acolyte' ? { drain: true } : {});
      enemy.col = saved.col; enemy.row = saved.row;
      let score = (p.dmg * p.hit) / 10 + shelter + (SOFT[target.classKey] || 0);
      if (p.lethal) score += 40;
      if (p.counter) score -= (p.counter.dmg * p.counter.hit) / 22;
      if (enemy.classKey === 'acolyte') score += 4; // drain + wither value
      score -= stop.cost * 0.05; // deterministic tie-break: prefer less travel
      if (!best || score > best.score) best = { stop, target, score };
    }
  }
  if (best) return best;
  // No strike available: advance on the nearest soft target, preferring
  // covered ground and staying out of vent tiles.
  let fallback = null;
  for (const stop of stops) {
    const ground = terrainAt(s, stop.col, stop.row);
    const nearest = Math.min(...targets.map((t) => Math.abs(t.col - stop.col) + Math.abs(t.row - stop.row)));
    const score = -nearest * 3 + ground.cover * 0.06 + ground.guard - (ground.hazard ? 12 : 0);
    if (!fallback || score > fallback.score) fallback = { stop, target: null, score };
  }
  return fallback;
}

// Execute one enemy's whole activation. Returns true if it acted.
export function activateEnemy(s, enemy) {
  if (enemy.dead) return false;
  const plan = planFor(s, enemy);
  if (!plan) return false;
  const from = { col: enemy.col, row: enemy.row };
  enemy.col = plan.stop.col;
  enemy.row = plan.stop.row;
  enemy.moved = Math.abs(enemy.col - from.col) + Math.abs(enemy.row - from.row);
  enemy.hasMoved = true;
  if (plan.target && !plan.target.dead) {
    const opts = enemy.classKey === 'acolyte'
      ? { drain: true, wither: true, verb: 'Wither' }
      : {};
    resolveAttack(s, enemy, plan.target, opts);
  } else {
    logLine(s, `${enemy.name} advances through the ${terrainAt(s, enemy.col, enemy.row).name.toLowerCase()}.`);
  }
  enemy.hasActed = true;
  return true;
}

export const enemyOrder = (s) =>
  alive(s, 'enemy').sort((a, b) => CLASSES[b.classKey].move - CLASSES[a.classKey].move);
