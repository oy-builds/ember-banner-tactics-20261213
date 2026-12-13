// Ember Banner Tactics — game flow and input: selection, movement,
// attacks and abilities, the enemy phase sequencer, keyboard + mouse,
// buttons, and the animation loop. Rules live in rules.js, drawing in
// render.js, enemy planning in ai.js.

import { CLASSES } from './config.js';
import { activateEnemy, enemyOrder } from './ai.js';
import { sfx, wakeAudio } from './audio.js';
import { PX, PW, render, tileAtPixel } from './render.js';
import {
  canHitFrom, checkEnd, key, moveRange, resolveAttack, resolveHeal,
  resolveShieldwall, ventBurns,
} from './rules.js';
import { shotBattle } from './shots.js';
import { alive, beginPhase, logLine, newBattle, selected, unitAt } from './state.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
let state = params.has('shot') ? shotBattle(params.get('shot')) : newBattle(0);
if (!params.has('shot')) state.phase = 'title';

function announce() {
  const sel = selected(state);
  statusEl.textContent = `${state.enc.name}. Turn ${state.turn}, ${state.phase} phase.` +
    (sel ? ` ${sel.name} selected, ${sel.hp} HP.` : '') +
    ` ${alive(state, 'enemy').length} enemies remain.`;
}

function banner(text, sub) {
  state.banner = { text, sub, t: 0 };
}

function autoSelect() {
  const next = alive(state, 'player').find((u) => !u.hasActed);
  state.selectedId = next ? next.id : null;
  state.mode = 'select';
  if (next) state.cursor = { col: next.col, row: next.row };
}

function afterAction(unit) {
  unit.hasActed = true;
  state.undo = null;
  state.mode = 'select';
  if (checkEnd(state)) {
    if (state.phase === 'lost') sfx.lose(); else sfx.win();
    announce();
    return;
  }
  if (unit.side === 'player') autoSelect();
  announce();
}

function selectUnit(unit) {
  state.selectedId = unit.id;
  state.mode = 'select';
  state.cursor = { col: unit.col, row: unit.row };
  sfx.select();
  announce();
}

function moveSelectedTo(col, row) {
  const sel = selected(state);
  if (!sel || sel.hasMoved || sel.hasActed) return false;
  const stop = moveRange(state, sel).get(key(col, row));
  if (!stop) return false;
  state.undo = { id: sel.id, col: sel.col, row: sel.row };
  sel.moved = Math.abs(col - sel.col) + Math.abs(row - sel.row);
  sel.col = col; sel.row = row;
  sel.hasMoved = true;
  state.cursor = { col, row };
  sfx.move();
  logLine(state, `${sel.name} moves to ${'ABCDEFGHIJKL'[col]}${row + 1}. Now attack, use ${CLASSES[sel.classKey].ability}, or wait.`);
  // If a target is already in reach, arm attack mode for one-click strikes.
  const targetInReach = alive(state, 'enemy').some((e) => canHitFrom(state, sel, e));
  if (targetInReach) state.mode = 'attack';
  announce();
  return true;
}

function undoMove() {
  const sel = selected(state);
  if (!sel || !state.undo || state.undo.id !== sel.id || sel.hasActed) return;
  sel.col = state.undo.col; sel.row = state.undo.row;
  sel.hasMoved = false; sel.moved = 0;
  state.undo = null;
  state.mode = 'select';
  logLine(state, `${sel.name} steps back. Move undone.`);
  sfx.select();
}

function strike(target, ability) {
  const sel = selected(state);
  if (!sel || sel.hasActed) return;
  if (ability && sel.cooldown > 0) {
    logLine(state, `${CLASSES[sel.classKey].ability} is not ready (${sel.cooldown} turn${sel.cooldown > 1 ? 's' : ''}).`);
    return;
  }
  if (ability && sel.classKey === 'medic') {
    if (target.side !== 'player' || !canHitFrom(state, sel, target, sel.col, sel.row, true)) return;
    if (target.hp >= target.maxHp) { logLine(state, `${target.name} is already at full health.`); return; }
    resolveHeal(state, sel, target);
    sel.cooldown = CLASSES.medic.cooldown;
    sfx.heal();
    afterAction(sel);
    return;
  }
  if (target.side !== 'enemy') return;
  if (!canHitFrom(state, sel, target, sel.col, sel.row, ability)) {
    logLine(state, `${target.name} is out of ${sel.name}'s range from here.`);
    return;
  }
  const opts = {};
  if (ability && sel.classKey === 'ranger') { opts.piercing = true; opts.verb = 'Piercing Shot'; }
  if (ability && sel.classKey === 'mage') { opts.splash = true; opts.verb = 'Ember Nova'; }
  if (ability && sel.classKey === 'rider') {
    opts.verb = 'Charge';
    if (sel.moved >= 3) { opts.charge = true; opts.push = true; }
    else logLine(state, 'Charge needs a 3+ tile approach for its bonus — striking anyway.');
  }
  const result = resolveAttack(state, sel, target, opts);
  if (ability) sel.cooldown = CLASSES[sel.classKey].cooldown;
  if (opts.splash) sfx.nova(); else if (result === 'hit') sfx.hit(); else sfx.miss();
  afterAction(sel);
}

function useAbilityButton() {
  const sel = selected(state);
  if (!sel || sel.hasActed || state.phase !== 'player') return;
  if (sel.cooldown > 0) {
    logLine(state, `${CLASSES[sel.classKey].ability} is not ready (${sel.cooldown}).`);
    return;
  }
  if (sel.classKey === 'knight') {
    resolveShieldwall(state, sel);
    sel.cooldown = CLASSES.knight.cooldown;
    sfx.heal();
    afterAction(sel);
    return;
  }
  state.mode = state.mode === 'ability' ? 'select' : 'ability';
  sfx.select();
}

function waitSelected() {
  const sel = selected(state);
  if (!sel || sel.hasActed) return;
  logLine(state, `${sel.name} waits, watching the ash drift.`);
  afterAction(sel);
}

function endPlayerTurn() {
  if (state.phase !== 'player') return;
  ventBurns(state, 'player');
  if (checkEnd(state)) { sfx.lose(); announce(); return; }
  state.phase = 'enemy';
  state.selectedId = null;
  state.mode = 'select';
  state.undo = null;
  beginPhase(state, 'enemy');
  state.enemyQueue = enemyOrder(state).map((u) => u.id);
  state.enemyTimer = 0.9;
  banner('ENEMY TURN', 'The ash-host moves — terrain is your armour');
  logLine(state, `— Enemy turn ${state.turn} —`);
  sfx.turn();
  announce();
}

function finishEnemyTurn() {
  ventBurns(state, 'enemy');
  if (checkEnd(state)) { sfx.win(); announce(); return; }
  state.turn += 1;
  state.phase = 'player';
  beginPhase(state, 'player');
  banner('YOUR TURN', `${state.enc.objective} · turn ${state.turn}`);
  logLine(state, `— Your turn ${state.turn} —`);
  autoSelect();
  sfx.turn();
  announce();
}

function startEncounter(index) {
  state = newBattle(index);
  banner(state.enc.name.toUpperCase(), state.enc.objective);
  autoSelect();
  announce();
}

// ---------------------------------------------------------------- buttons
function buttons() {
  const list = [];
  if (state.phase === 'title') {
    list.push({ id: 'start', label: '⚑  BEGIN THE CAMPAIGN', x: 465, y: 640, w: 350, h: 54, enabled: true, primary: true, size: 18 });
    return list;
  }
  const sel = selected(state);
  const canAct = state.phase === 'player' && sel && !sel.hasActed;
  const y = 520;
  list.push(
    { id: 'attack', label: '⚔ Attack [1]', x: PX, y, w: 140, h: 46, enabled: !!canAct, hot: state.mode === 'attack' },
    { id: 'ability', label: sel ? `✦ ${CLASSES[sel.classKey].ability} [2]` : '✦ Ability [2]', x: PX + 152, y, w: 180, h: 46, enabled: !!canAct && sel.cooldown === 0, hot: state.mode === 'ability', size: 14 },
    { id: 'wait', label: 'Wait', x: PX + 344, y, w: 100, h: 46, enabled: !!canAct },
    { id: 'undo', label: '↩ Undo move [U]', x: PX, y: y + 56, w: 180, h: 46, enabled: !!canAct && !!state.undo },
    { id: 'end', label: 'END TURN [E] ▸', x: PX + 192, y: y + 56, w: PW - 192, h: 46, enabled: state.phase === 'player', primary: state.phase === 'player', size: 16 },
  );
  if (state.phase === 'won') {
    list.push({ id: 'next', label: 'MARCH TO THE NEXT BATTLE ▸', x: PX, y: y + 112, w: PW, h: 50, enabled: true, primary: true, size: 16 });
  } else if (state.phase === 'lost') {
    list.push({ id: 'retry', label: '↻ RETRY THIS BATTLE', x: PX, y: y + 112, w: PW, h: 50, enabled: true, primary: true, size: 16 });
  } else if (state.phase === 'campaign') {
    list.push({ id: 'again', label: '⚑ PLAY THE CAMPAIGN AGAIN', x: PX, y: y + 112, w: PW, h: 50, enabled: true, primary: true, size: 16 });
  } else {
    list.push({ id: 'restart', label: '↻ Restart battle [R]', x: PX, y: y + 112, w: 210, h: 40, enabled: true, size: 13.5 });
    list.push({ id: 'title', label: 'Title screen', x: PX + 222, y: y + 112, w: PW - 222, h: 40, enabled: true, size: 13.5 });
  }
  return list;
}

function pressButton(id) {
  wakeAudio();
  const sel = selected(state);
  switch (id) {
    case 'start': startEncounter(0); break;
    case 'attack': if (sel) { state.mode = state.mode === 'attack' ? 'select' : 'attack'; sfx.select(); } break;
    case 'ability': useAbilityButton(); break;
    case 'wait': waitSelected(); break;
    case 'undo': undoMove(); break;
    case 'end': endPlayerTurn(); break;
    case 'next': startEncounter(state.encounterIndex + 1); break;
    case 'retry': startEncounter(state.encounterIndex); break;
    case 'again': startEncounter(0); break;
    case 'restart': startEncounter(state.encounterIndex); break;
    case 'title': state = newBattle(0); state.phase = 'title'; break;
  }
  announce();
}

// ------------------------------------------------------------------ input
function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

canvas.addEventListener('mousemove', (event) => {
  const { x, y } = canvasPos(event);
  state.hover = tileAtPixel(x, y);
});

canvas.addEventListener('click', (event) => {
  wakeAudio();
  const { x, y } = canvasPos(event);
  for (const b of buttons()) {
    if (b.enabled && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      pressButton(b.id);
      return;
    }
  }
  if (state.phase !== 'player') return;
  const tile = tileAtPixel(x, y);
  if (!tile) return;
  state.cursor = tile;
  const clicked = unitAt(state, tile.col, tile.row);
  const sel = selected(state);

  if (sel && !sel.hasActed && (state.mode === 'attack' || state.mode === 'ability') && clicked) {
    strike(clicked, state.mode === 'ability');
    return;
  }
  if (clicked && clicked.side === 'player' && !clicked.hasActed) {
    selectUnit(clicked);
    return;
  }
  if (sel && !sel.hasActed && clicked && clicked.side === 'enemy' &&
      canHitFrom(state, sel, clicked)) {
    strike(clicked, false);
    return;
  }
  if (sel && !sel.hasActed && !sel.hasMoved && moveSelectedTo(tile.col, tile.row)) return;
  if (clicked) {
    // Inspect any unit (even spent or enemy) in the card.
    state.selectedId = clicked.side === 'player' ? clicked.id : state.selectedId;
    state.hover = tile;
    announce();
  }
});

window.addEventListener('keydown', (event) => {
  wakeAudio();
  const k = event.key.toLowerCase();
  if (state.phase === 'title' && (k === 'enter' || k === ' ')) { pressButton('start'); return; }
  if (k === 'tab') {
    event.preventDefault();
    const ready = alive(state, 'player').filter((u) => !u.hasActed);
    if (!ready.length) return;
    const sel = selected(state);
    const idx = ready.findIndex((u) => sel && u.id === sel.id);
    selectUnit(ready[(idx + 1) % ready.length]);
    return;
  }
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k] && state.phase === 'player') {
    event.preventDefault();
    const [dc, dr] = moves[k];
    state.cursor = {
      col: Math.max(0, Math.min(11, state.cursor.col + dc)),
      row: Math.max(0, Math.min(8, state.cursor.row + dr)),
    };
    state.hover = { ...state.cursor };
    return;
  }
  if (k === 'enter' && state.phase === 'player') {
    const { col, row } = state.cursor;
    const clicked = unitAt(state, col, row);
    const sel = selected(state);
    if (sel && !sel.hasActed && (state.mode === 'attack' || state.mode === 'ability') && clicked) strike(clicked, state.mode === 'ability');
    else if (clicked && clicked.side === 'player' && !clicked.hasActed) selectUnit(clicked);
    else if (sel && !sel.hasActed && clicked && clicked.side === 'enemy' && canHitFrom(state, sel, clicked)) strike(clicked, false);
    else if (sel && !sel.hasActed && !sel.hasMoved) moveSelectedTo(col, row);
    return;
  }
  if (k === '1') pressButton('attack');
  else if (k === '2') pressButton('ability');
  else if (k === 'e') pressButton('end');
  else if (k === 'u') pressButton('undo');
  else if (k === 'r' && state.phase !== 'title') pressButton('restart');
  else if (k === 'escape') { state.mode = 'select'; }
});

// ------------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const s = state;
  for (const u of s.units) {
    const speed = 7 * dt;
    u.px += Math.max(-speed, Math.min(speed, u.col - u.px));
    u.py += Math.max(-speed, Math.min(speed, u.row - u.py));
    if (u.flash > 0) u.flash -= dt;
  }
  for (const f of s.floaters) f.t += dt;
  s.floaters = s.floaters.filter((f) => f.t < 1.15);
  for (const shot of s.shots) shot.t += dt;
  s.shots = s.shots.filter((shot) => shot.t < 0.34);
  for (const p of s.particles) {
    p.t += dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 2.4 * dt;
  }
  s.particles = s.particles.filter((p) => p.t < p.life);
  if (s.banner) {
    s.banner.t += dt;
    if (s.banner.t > 2.3) s.banner = null;
  }
  if (s.shake > 0) s.shake = Math.max(0, s.shake - dt);
  if (s.phase === 'enemy' && !params.has('shot')) {
    s.enemyTimer -= dt;
    if (s.enemyTimer <= 0) {
      const nextId = s.enemyQueue.shift();
      const enemy = s.units.find((u) => u.id === nextId && !u.dead);
      if (enemy) {
        activateEnemy(s, enemy);
        sfx.hit();
        if (checkEnd(s)) { sfx.lose(); announce(); }
        s.enemyTimer = 0.85;
      } else if (s.enemyQueue.length === 0) {
        finishEnemyTurn();
      } else {
        s.enemyTimer = 0.05;
      }
      announce();
    }
  }
  render(ctx, s, { buttons: buttons() }, now / 1000);
  requestAnimationFrame(frame);
}

announce();
requestAnimationFrame(frame);

// Play-test / screenshot hook: read-only view of the live battle.
window.EMBER_BANNER = { get state() { return state; }, pressButton, startEncounter };
