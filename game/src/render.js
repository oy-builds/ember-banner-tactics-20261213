// Ember Banner Tactics — canvas renderer: terrain, distinct unit
// silhouettes per class, move/attack overlays that never hide the board,
// turn-order strip, unit card with damage preview, battle log, banners.

import { CLASSES, COLS, ROWS, TERRAIN } from './config.js';
import { attackTiles, canHitFrom, effectiveAtk, effectiveDef, key, moveRange, previewAttack, terrainAt } from './rules.js';
import { alive, selected, unitAt } from './state.js';

export const W = 1280, H = 800;
export const BX = 24, BY = 104, TILE = 64;
export const PX = 812, PW = 444;
export const tileCenter = (col, row) => ({ x: BX + col * TILE + TILE / 2, y: BY + row * TILE + TILE / 2 });
export function tileAtPixel(x, y) {
  const col = Math.floor((x - BX) / TILE);
  const row = Math.floor((y - BY) / TILE);
  return col >= 0 && col < COLS && row >= 0 && row < ROWS ? { col, row } : null;
}

const INK = '#f3e9d2';
const DIM = '#b8ab90';
const GOLD = '#f2c14e';
const TEAL = '#2ec4b6';
const CRIMSON = '#e4572e';

// Stable per-tile decoration hash (no flicker between frames).
const hash = (col, row, salt = 0) => {
  let n = (col * 374761393 + row * 668265263 + salt * 2246822519) >>> 0;
  n = (n ^ (n >> 13)) >>> 0;
  return ((n * 1274126177) >>> 0) / 4294967296;
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = 'rgba(24,20,32,0.92)') {
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = INK, weight = 600, align = 'left') {
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxWidth, size, color = DIM, lineHeight = 19) {
  ctx.font = `500 ${size}px Georgia, serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, yy, size, color, 500);
      line = word; yy += lineHeight;
    } else line = trial;
  }
  if (line) text(ctx, line, x, yy, size, color, 500);
  return yy + lineHeight;
}

// ---------------------------------------------------------------- terrain
function drawTerrain(ctx, s, time) {
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const x = BX + col * TILE, y = BY + row * TILE;
      const ch = s.map[row][col];
      const checker = (col + row) % 2 === 0;
      let base = checker ? '#4a4238' : '#443c33';
      if (ch === 'w') base = checker ? '#274b5c' : '#224355';
      if (ch === '=') base = checker ? '#6b5b45' : '#63543f';
      if (ch === 'f') base = checker ? '#3d4a34' : '#37452f';
      if (ch === 'h') base = checker ? '#5c5142' : '#554a3c';
      if (ch === 'r') base = checker ? '#55505c' : '#4e4a56';
      if (ch === 'v') base = checker ? '#4c3428' : '#462f24';
      ctx.fillStyle = base;
      ctx.fillRect(x, y, TILE, TILE);
      // Ash speckle.
      ctx.fillStyle = 'rgba(243,233,210,0.10)';
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(x + 6 + hash(col, row, i) * 50, y + 6 + hash(row, col, i + 9) * 50, 2.5, 2.5);
      }
      if (ch === '=') {
        ctx.fillStyle = 'rgba(60,48,34,0.55)';
        ctx.fillRect(x, y + TILE / 2 - 13, TILE, 26);
        ctx.fillStyle = 'rgba(243,233,210,0.35)';
        for (let i = 0; i < 3; i++) ctx.fillRect(x + 8 + i * 20, y + TILE / 2 - 1.5, 11, 3);
      } else if (ch === 'w') {
        ctx.strokeStyle = 'rgba(159,216,255,0.5)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 2; i++) {
          const wy = y + 18 + i * 26 + Math.sin(time * 1.6 + col + i * 2) * 2;
          ctx.beginPath();
          ctx.moveTo(x + 8, wy);
          ctx.quadraticCurveTo(x + 22, wy - 6, x + 34, wy);
          ctx.quadraticCurveTo(x + 46, wy + 6, x + 56, wy);
          ctx.stroke();
        }
      } else if (ch === 'f') {
        for (const [ox, oy, sc] of [[18, 40, 1], [42, 34, 0.8], [30, 50, 0.65]]) {
          ctx.fillStyle = '#2c3a26';
          ctx.beginPath();
          ctx.moveTo(x + ox, y + oy - 26 * sc);
          ctx.lineTo(x + ox - 11 * sc, y + oy);
          ctx.lineTo(x + ox + 11 * sc, y + oy);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(242,140,60,0.75)';
          ctx.beginPath();
          ctx.arc(x + ox, y + oy - 24 * sc, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (ch === 'h') {
        ctx.strokeStyle = 'rgba(243,233,210,0.4)';
        ctx.lineWidth = 2;
        for (const r of [22, 14]) {
          ctx.beginPath();
          ctx.ellipse(x + 32, y + 36, r + 6, r * 0.55, 0, Math.PI, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = GOLD;
        ctx.beginPath();
        ctx.moveTo(x + 32, y + 12); ctx.lineTo(x + 44, y + 18); ctx.lineTo(x + 32, y + 24);
        ctx.closePath(); ctx.fill();
        ctx.fillRect(x + 30.5, y + 12, 3, 22);
      } else if (ch === 'r') {
        ctx.fillStyle = '#6d6878';
        ctx.fillRect(x + 10, y + 30, 16, 22);
        ctx.fillRect(x + 36, y + 20, 14, 32);
        ctx.fillStyle = '#7e788c';
        ctx.fillRect(x + 10, y + 30, 16, 5);
        ctx.fillRect(x + 36, y + 20, 14, 5);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(x + 16, y + 40, 4, 12);
        ctx.fillRect(x + 41, y + 32, 4, 20);
      } else if (ch === 'v') {
        const glow = 0.55 + Math.sin(time * 3 + col * 1.7 + row) * 0.25;
        ctx.strokeStyle = `rgba(255,122,40,${glow})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + 10, y + 46); ctx.lineTo(x + 26, y + 34); ctx.lineTo(x + 36, y + 42); ctx.lineTo(x + 54, y + 26);
        ctx.moveTo(x + 26, y + 34); ctx.lineTo(x + 30, y + 18);
        ctx.stroke();
        ctx.fillStyle = `rgba(255,170,60,${glow})`;
        ctx.beginPath(); ctx.arc(x + 32, y + 38, 5, 0, Math.PI * 2); ctx.fill();
      } else if (ch === 'B') {
        ctx.fillStyle = '#6d6878';
        ctx.fillRect(x + 18, y + 44, 28, 10);
        ctx.fillStyle = '#7e788c';
        ctx.fillRect(x + 24, y + 36, 16, 9);
        ctx.fillStyle = '#3a2e22';
        ctx.fillRect(x + 30.5, y + 8, 3.5, 34);
        ctx.fillStyle = TEAL;
        ctx.beginPath();
        ctx.moveTo(x + 34, y + 9); ctx.lineTo(x + 54, y + 15); ctx.lineTo(x + 34, y + 23);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = GOLD;
        ctx.beginPath(); ctx.arc(x + 41, y + 16, 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(16,12,20,0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
    }
  }
  roundRect(ctx, BX - 3, BY - 3, COLS * TILE + 6, ROWS * TILE + 6, 10);
  ctx.strokeStyle = 'rgba(242,193,78,0.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

// ------------------------------------------------------------------ units
function drawUnit(ctx, s, u, time) {
  const cx = BX + u.px * TILE + TILE / 2;
  const bob = u.dead ? 0 : Math.sin(time * 2.4 + u.id * 1.3) * 1.6;
  const cy = BY + u.py * TILE + TILE / 2 + bob;
  const cls = CLASSES[u.classKey];
  const ally = u.side === 'player';
  const main = ally ? TEAL : CRIMSON;
  const dark = ally ? '#17685e' : '#8c2f16';
  const spent = ally && u.hasActed && s.phase === 'player';

  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 22, 17, 6, 0, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  if (spent) ctx.globalAlpha = 0.55;
  if (u.flash > 0) { ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 18; }

  // Cloak / body base shared by all, silhouette details per class on top.
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(cx - 13, cy + 20);
  ctx.quadraticCurveTo(cx - 15, cy - 6, cx - 7, cy - 12);
  ctx.lineTo(cx + 7, cy - 12);
  ctx.quadraticCurveTo(cx + 15, cy - 6, cx + 13, cy + 20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.moveTo(cx - 9, cy + 20);
  ctx.quadraticCurveTo(cx - 10, cy - 4, cx - 5, cy - 10);
  ctx.lineTo(cx + 5, cy - 10);
  ctx.quadraticCurveTo(cx + 10, cy - 4, cx + 9, cy + 20);
  ctx.closePath(); ctx.fill();

  // Sash and belt break up the cloak silhouette.
  ctx.fillStyle = GOLD;
  ctx.fillRect(cx - 9, cy + 6, 18, 3.4);
  ctx.strokeStyle = 'rgba(20,16,12,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx - 8, cy - 8); ctx.lineTo(cx + 8, cy + 6); ctx.stroke();
  // Shoulder guards.
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.arc(cx - 10, cy - 8, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 10, cy - 8, 5.5, 0, Math.PI * 2); ctx.fill();

  // Head.
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath(); ctx.arc(cx, cy - 16, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath(); ctx.arc(cx - 2.6, cy - 16.5, 1.15, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 2.6, cy - 16.5, 1.15, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = '#2b2118';
  ctx.fillStyle = '#2b2118';
  switch (u.classKey) {
    case 'knight': // helm plume + tower shield with banner mark
      ctx.fillStyle = GOLD;
      ctx.beginPath(); ctx.ellipse(cx, cy - 25, 3, 7, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c9ced6';
      roundRect(ctx, cx - 4, cy - 24, 9, 9, 3); ctx.fill();
      ctx.fillStyle = ally ? '#1d7a6e' : '#a03a1c';
      roundRect(ctx, cx + 6, cy - 6, 15, 24, 4); ctx.fill();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = GOLD;
      ctx.beginPath(); ctx.arc(cx + 13.5, cy + 4, 3.4, 0, Math.PI * 2); ctx.fill();
      break;
    case 'ranger': case 'archer': // hood + bow arc
      ctx.fillStyle = u.classKey === 'ranger' ? '#2f5d3a' : '#5c2e1e';
      ctx.beginPath(); ctx.arc(cx, cy - 17, 9, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx + 13, cy + 2, 15, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = 'rgba(243,233,210,0.8)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx + 13 + Math.cos(-1.25) * 15, cy + 2 + Math.sin(-1.25) * 15);
      ctx.lineTo(cx + 13 + Math.cos(1.25) * 15, cy + 2 + Math.sin(1.25) * 15);
      ctx.stroke();
      break;
    case 'mage': // tall hat + glowing staff orb
      ctx.fillStyle = '#4b2e6b';
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy - 20); ctx.lineTo(cx + 3, cy - 38); ctx.lineTo(cx + 9, cy - 20);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(cx - 11, cy - 21, 22, 3.5);
      ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx + 14, cy + 18); ctx.lineTo(cx + 14, cy - 16); ctx.stroke();
      ctx.fillStyle = '#ff9d3c';
      ctx.shadowColor = '#ff9d3c'; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(cx + 14, cy - 19, 5, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      break;
    case 'medic': // white cap + red cross satchel
      ctx.fillStyle = '#f3e9d2';
      ctx.beginPath(); ctx.arc(cx, cy - 18, 8.5, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f3e9d2';
      roundRect(ctx, cx + 5, cy + 2, 15, 15, 3); ctx.fill();
      ctx.fillStyle = '#d63a2e';
      ctx.fillRect(cx + 11, cy + 5, 3.4, 9);
      ctx.fillRect(cx + 8.2, cy + 7.8, 9, 3.4);
      break;
    case 'rider': // horse head + couched spear
      ctx.fillStyle = '#6b4a2f';
      ctx.beginPath();
      ctx.ellipse(cx - 2, cy + 14, 19, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + 12, cy + 12); ctx.lineTo(cx + 22, cy - 4); ctx.lineTo(cx + 27, cy + 2); ctx.lineTo(cx + 17, cy + 14);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3a2a1a';
      ctx.fillRect(cx - 16, cy + 18, 4, 8); ctx.fillRect(cx + 8, cy + 18, 4, 8);
      ctx.strokeStyle = '#c9ced6'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - 8, cy - 12); ctx.lineTo(cx + 24, cy - 20); ctx.stroke();
      break;
    case 'brute': // horned helm + slag maul, drawn big
      ctx.fillStyle = '#3c3c44';
      ctx.beginPath(); ctx.arc(cx, cy - 17, 9.5, Math.PI, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d8cdb4'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(cx - 8, cy - 20); ctx.quadraticCurveTo(cx - 17, cy - 26, cx - 16, cy - 14); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 8, cy - 20); ctx.quadraticCurveTo(cx + 17, cy - 26, cx + 16, cy - 14); ctx.stroke();
      ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx + 10, cy + 14); ctx.lineTo(cx + 20, cy - 12); ctx.stroke();
      ctx.fillStyle = '#55555f';
      roundRect(ctx, cx + 13, cy - 24, 15, 13, 3); ctx.fill();
      ctx.fillStyle = '#ff7a28';
      ctx.beginPath(); ctx.arc(cx + 20, cy - 17, 3, 0, Math.PI * 2); ctx.fill();
      break;
    case 'acolyte': // mask + hex brand
      ctx.fillStyle = '#e8e2d4';
      ctx.beginPath(); ctx.ellipse(cx, cy - 16, 6.5, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#241a30';
      ctx.beginPath(); ctx.arc(cx - 2.6, cy - 17, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 2.6, cy - 17, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx + 13, cy + 16); ctx.lineTo(cx + 13, cy - 12); ctx.stroke();
      ctx.fillStyle = '#b07fe8';
      ctx.shadowColor = '#b07fe8'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(cx + 13, cy - 15, 4.4, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      break;
    default: // raider: crest + hook blade
      ctx.fillStyle = CRIMSON;
      ctx.beginPath(); ctx.ellipse(cx, cy - 24, 8, 3.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c9ced6'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx + 14, cy + 2, 9, -1.4, 1.1); ctx.stroke();
  }
  ctx.restore();

  // Side ring + class badge.
  ctx.strokeStyle = ally ? TEAL : CRIMSON;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(cx, cy + 21, 16, 6, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = ally ? '#12463f' : '#5c1f0e';
  ctx.beginPath(); ctx.arc(cx - 19, cy - 20, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.4; ctx.stroke();
  text(ctx, cls.glyph, cx - 19, cy - 19.5, 11, INK, 700, 'center');

  // HP bar with numbers.
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(10,8,14,0.75)';
  roundRect(ctx, cx - 21, cy + 27, 42, 9, 4); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#7ed957' : frac > 0.25 ? '#f2c14e' : '#e4572e';
  if (frac > 0) { roundRect(ctx, cx - 20, cy + 28, 40 * frac, 7, 3); ctx.fill(); }
  text(ctx, `${u.hp}`, cx, cy + 31.5, 8.5, '#14100c', 800, 'center');

  if (u.shield > 0) text(ctx, '⛨', cx + 20, cy - 20, 15, '#9fd8ff', 700, 'center');
  if (u.withered > 0) text(ctx, '☠', cx + 20, cy - 4, 13, '#b07fe8', 700, 'center');
  if (spent) text(ctx, '✓', cx + 19, cy + 16, 15, '#8be28b', 800, 'center');
}

// --------------------------------------------------------------- overlays
function drawOverlays(ctx, s, time) {
  const sel = selected(s);
  if (sel && s.phase === 'player' && !sel.hasActed) {
    if (s.mode === 'select' && !sel.hasMoved) {
      for (const stop of moveRange(s, sel).values()) {
        const x = BX + stop.col * TILE, y = BY + stop.row * TILE;
        ctx.fillStyle = 'rgba(64,156,255,0.21)';
        ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = 'rgba(140,200,255,0.85)';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(x + 3, y + 3, TILE - 6, TILE - 6);
        if (stop.cost > 0) text(ctx, `${stop.cost}`, x + TILE - 10, y + 11, 11, '#d6ecff', 700, 'center');
      }
      // Threat ring from the hovered destination: where you could strike.
      const hov = s.hover;
      if (hov && moveRange(s, sel).has(key(hov.col, hov.row))) {
        for (const t of attackTiles(s, sel, hov.col, hov.row)) {
          if (unitAt(s, t.col, t.row)?.side === 'enemy') {
            const x = BX + t.col * TILE, y = BY + t.row * TILE;
            ctx.strokeStyle = 'rgba(255,90,60,0.95)';
            ctx.lineWidth = 3;
            ctx.strokeRect(x + 4, y + 4, TILE - 8, TILE - 8);
          }
        }
      }
    }
    if (s.mode === 'attack' || s.mode === 'ability') {
      const ability = s.mode === 'ability';
      const color = ability
        ? (sel.classKey === 'medic' ? 'rgba(90,220,130,' : 'rgba(190,120,255,')
        : 'rgba(255,90,60,';
      for (const t of attackTiles(s, sel, sel.col, sel.row, ability)) {
        const x = BX + t.col * TILE, y = BY + t.row * TILE;
        ctx.fillStyle = color + '0.20)';
        ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = color + '0.75)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(x + 3, y + 3, TILE - 6, TILE - 6);
      }
      // Valid targets get a pulsing corner bracket.
      const pulse = 3 + Math.sin(time * 5) * 1.6;
      for (const u of alive(s)) {
        const valid = ability && sel.classKey === 'medic'
          ? u.side === 'player' && canHitFrom(s, sel, u, sel.col, sel.row, true)
          : u.side === 'enemy' && canHitFrom(s, sel, u, sel.col, sel.row, ability);
        if (!valid) continue;
        const x = BX + u.col * TILE, y = BY + u.row * TILE;
        ctx.strokeStyle = ability && sel.classKey === 'medic' ? '#5adc82' : '#ff5a3c';
        ctx.lineWidth = 3.4;
        for (const [cx, cy, dx, dy] of [[x + pulse, y + pulse, 1, 1], [x + TILE - pulse, y + pulse, -1, 1], [x + pulse, y + TILE - pulse, 1, -1], [x + TILE - pulse, y + TILE - pulse, -1, -1]]) {
          ctx.beginPath();
          ctx.moveTo(cx + dx * 13, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * 13);
          ctx.stroke();
        }
      }
      // Ember Nova splash preview around the hovered tile.
      if (ability && sel.classKey === 'mage' && s.hover) {
        for (const [dc, dr] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const col = s.hover.col + dc, row = s.hover.row + dr;
          if (col < 0 || col >= COLS || row < 0 || row >= ROWS) continue;
          ctx.fillStyle = dc === 0 && dr === 0 ? 'rgba(255,150,40,0.5)' : 'rgba(255,150,40,0.3)';
          ctx.fillRect(BX + col * TILE + 2, BY + row * TILE + 2, TILE - 4, TILE - 4);
        }
      }
    }
    const { x, y } = tileCenter(sel.col, sel.row);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y + 21, 20 + Math.sin(time * 4) * 2, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (s.hover && s.phase === 'player') {
    ctx.strokeStyle = 'rgba(243,233,210,0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(BX + s.hover.col * TILE + 1.5, BY + s.hover.row * TILE + 1.5, TILE - 3, TILE - 3);
  }
  // Keyboard cursor.
  ctx.strokeStyle = 'rgba(242,193,78,0.55)';
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 1.6;
  ctx.strokeRect(BX + s.cursor.col * TILE + 5, BY + s.cursor.row * TILE + 5, TILE - 10, TILE - 10);
  ctx.setLineDash([]);
}

// ------------------------------------------------------------------- HUD
function drawTopBar(ctx, s) {
  panel(ctx, 24, 16, 1232, 76, 'rgba(20,16,28,0.95)');
  text(ctx, '⚑ EMBER BANNER TACTICS', 44, 42, 27, GOLD, 800);
  text(ctx, `${s.enc.name} — ${s.enc.objective}`, 44, 70, 15.5, DIM, 500);
  const phaseLabel = {
    player: 'YOUR TURN', enemy: 'ENEMY TURN', won: 'VICTORY', lost: 'DEFEAT',
    campaign: 'CAMPAIGN WON', title: 'CAMPAIGN',
  }[s.phase];
  const phaseColor = s.phase === 'player' ? TEAL : s.phase === 'enemy' ? CRIMSON : GOLD;
  roundRect(ctx, 796, 30, 176, 34, 17);
  ctx.fillStyle = phaseColor; ctx.fill();
  text(ctx, phaseLabel, 884, 47.5, 15.5, '#14100c', 800, 'center');
  text(ctx, `TURN ${s.turn}`, 1032, 47, 19, INK, 800, 'center');
  const foes = alive(s, 'enemy').length;
  const squad = alive(s, 'player').length;
  text(ctx, `⚑ ${squad}  vs  ☠ ${foes}`, 1152, 47, 17, INK, 700, 'center');
  text(ctx, 'click unit → blue tile moves · red tile strikes · E ends turn', 1236, 76, 12.5, DIM, 500, 'right');
}

function drawTurnOrder(ctx, s) {
  panel(ctx, PX, BY, PW, 92);
  text(ctx, 'TURN ORDER', PX + 16, BY + 18, 13, GOLD, 800);
  const orderNote = s.phase === 'player' ? 'your squad acts, then the ash-host'
    : s.phase === 'enemy' ? 'the ash-host is moving…'
    : s.phase === 'lost' ? 'the banner has fallen' : 'the field is yours';
  text(ctx, orderNote, PX + PW - 16, BY + 18, 12, DIM, 500, 'right');
  const order = [...alive(s, 'player'), ...alive(s, 'enemy')];
  order.forEach((u, i) => {
    const x = PX + 16 + (i % 8) * 53;
    const y = BY + 34 + Math.floor(i / 8) * 30;
    const done = u.side === 'player' ? u.hasActed : s.phase === 'player';
    ctx.fillStyle = u.side === 'player' ? 'rgba(46,196,182,0.25)' : 'rgba(228,87,46,0.25)';
    roundRect(ctx, x, y, 47, 25, 7); ctx.fill();
    ctx.strokeStyle = selected(s)?.id === u.id ? GOLD : (u.side === 'player' ? TEAL : CRIMSON);
    ctx.lineWidth = selected(s)?.id === u.id ? 2.6 : 1.2;
    ctx.stroke();
    text(ctx, CLASSES[u.classKey].glyph, x + 13, y + 13, 13, INK, 800, 'center');
    text(ctx, `${u.hp}`, x + 33, y + 13, 12, done ? DIM : INK, 700, 'center');
    if (done && u.side === 'player') text(ctx, '✓', x + 42, y + 6, 11, '#8be28b', 800, 'center');
  });
}

function statChip(ctx, x, y, label, value, color = INK) {
  roundRect(ctx, x, y, 98, 40, 8);
  ctx.fillStyle = 'rgba(243,233,210,0.07)'; ctx.fill();
  text(ctx, label, x + 49, y + 11, 10.5, DIM, 700, 'center');
  text(ctx, value, x + 49, y + 28, 16, color, 800, 'center');
}

function drawUnitCard(ctx, s) {
  const y0 = BY + 104;
  panel(ctx, PX, y0, PW, 300);
  const sel = selected(s);
  const hovUnit = s.hover ? unitAt(s, s.hover.col, s.hover.row) : null;
  const u = sel || hovUnit;
  if (!u) {
    text(ctx, 'Select a unit', PX + 20, y0 + 34, 21, INK, 800);
    wrap(ctx, 'Blue tiles are movement (number = terrain cost). Red brackets are strike targets. Woods, ruins and hills change hit chance and damage — hover any enemy for the exact preview before you commit.', PX + 20, y0 + 66, PW - 40, 15, DIM, 22);
    wrap(ctx, 'Each unit moves once and acts once per turn: attack, use its ability, or wait. Ending a turn on an ember vent burns for 3.', PX + 20, y0 + 168, PW - 40, 15, DIM, 22);
    return;
  }
  const cls = CLASSES[u.classKey];
  const ally = u.side === 'player';
  ctx.fillStyle = ally ? TEAL : CRIMSON;
  ctx.beginPath(); ctx.arc(PX + 38, y0 + 38, 21, 0, Math.PI * 2); ctx.fill();
  text(ctx, cls.glyph, PX + 38, y0 + 39, 20, '#14100c', 800, 'center');
  text(ctx, u.name, PX + 70, y0 + 30, 23, INK, 800);
  text(ctx, `${cls.title} · ${cls.weapon}`, PX + 70, y0 + 54, 14.5, ally ? TEAL : '#ff9d7a', 600);
  // HP bar.
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(243,233,210,0.12)';
  roundRect(ctx, PX + 20, y0 + 72, PW - 40, 16, 8); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#7ed957' : frac > 0.25 ? GOLD : CRIMSON;
  if (frac > 0) { roundRect(ctx, PX + 20, y0 + 72, (PW - 40) * frac, 16, 8); ctx.fill(); }
  text(ctx, `HP ${u.hp} / ${u.maxHp}`, PX + PW / 2, y0 + 80.5, 13, '#14100c', 800, 'center');
  const range = cls.range[0] === cls.range[1] ? `${cls.range[0]}` : `${cls.range[0]}–${cls.range[1]}`;
  statChip(ctx, PX + 20, y0 + 98, 'MOVE', `${cls.move}`);
  statChip(ctx, PX + 126, y0 + 98, 'ATK', `${effectiveAtk(u)}${u.withered > 0 ? ' ☠' : ''}`);
  statChip(ctx, PX + 232, y0 + 98, 'DEF', `${effectiveDef(u)}${u.shield > 0 ? ' ⛨' : ''}`);
  statChip(ctx, PX + 338, y0 + 98, 'RANGE', range);
  text(ctx, `✦ ${cls.ability}${u.cooldown > 0 ? `  (ready in ${u.cooldown})` : ''}`, PX + 20, y0 + 158, 16.5, GOLD, 800);
  let yy = wrap(ctx, cls.abilityText, PX + 20, y0 + 180, PW - 40, 14, DIM, 20);
  yy = wrap(ctx, cls.blurb, PX + 20, yy + 2, PW - 40, 13.5, 'rgba(184,171,144,0.8)', 19);

  // Damage preview against the hovered enemy (or heal preview).
  if (sel && hovUnit && hovUnit.id !== sel.id && s.phase === 'player') {
    const py = y0 + 232;
    roundRect(ctx, PX + 16, py, PW - 32, 56, 9);
    ctx.fillStyle = 'rgba(228,87,46,0.14)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,122,92,0.6)'; ctx.lineWidth = 1.4; ctx.stroke();
    if (hovUnit.side === 'enemy' && canHitFrom(s, sel, hovUnit, sel.col, sel.row, s.mode === 'ability')) {
      const opts = s.mode === 'ability' && sel.classKey === 'ranger' ? { piercing: true }
        : s.mode === 'ability' && sel.classKey === 'rider' && sel.moved >= 3 ? { charge: true } : {};
      const p = previewAttack(s, sel, hovUnit, opts);
      text(ctx, `⚔ ${sel.name} → ${hovUnit.name}:  ${p.dmg} dmg · ${p.hit}% hit${p.lethal ? ' · LETHAL' : ''}`,
        PX + 30, py + 16, 15.5, p.lethal ? GOLD : INK, 800);
      const counter = p.counter ? `counter ${p.counter.dmg} dmg @ ${p.counter.hit}%` : 'no counter';
      text(ctx, `${p.notes.join(' · ') || 'clean shot'}  ·  ${counter}`, PX + 30, py + 38, 13, DIM, 500);
    } else if (hovUnit.side === 'player' && sel.classKey === 'medic') {
      text(ctx, `✚ Mend ${hovUnit.name}: +${Math.min(10, hovUnit.maxHp - hovUnit.hp)} HP`, PX + 30, py + 28, 16, '#8be28b', 800);
    } else {
      text(ctx, `${hovUnit.name} — out of ${sel.name}'s range from here`, PX + 30, py + 28, 14.5, DIM, 600);
    }
  } else if (s.hover) {
    const t = terrainAt(s, s.hover.col, s.hover.row);
    text(ctx, `${t.name} — ${t.blurb}`, PX + 20, y0 + 262, 13.5, DIM, 500);
  }
}

function drawButtons(ctx, ui) {
  for (const b of ui.buttons) {
    roundRect(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fillStyle = !b.enabled ? 'rgba(60,54,72,0.7)'
      : b.hot ? GOLD : b.primary ? TEAL : 'rgba(243,233,210,0.12)';
    ctx.fill();
    ctx.strokeStyle = b.hot ? '#fff3cf' : 'rgba(242,193,78,0.45)';
    ctx.lineWidth = b.hot ? 2.4 : 1.4;
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 0.5, b.size || 15,
      !b.enabled ? 'rgba(184,171,144,0.6)' : (b.hot || b.primary) ? '#14100c' : INK, 800, 'center');
  }
}

function drawLog(ctx, s) {
  panel(ctx, 24, 692, 1232, 92, 'rgba(20,16,28,0.95)');
  text(ctx, 'BATTLE LOG', 44, 712, 12.5, GOLD, 800);
  const lines = s.log.slice(-3);
  lines.forEach((line, i) => {
    text(ctx, line.length > 118 ? line.slice(0, 117) + '…' : line, 44, 734 + i * 19, 14.5,
      i === lines.length - 1 ? INK : DIM, i === lines.length - 1 ? 700 : 500);
  });
  text(ctx, 'Tab cycle · arrows+Enter · 1 attack · 2 ability · U undo · E end turn · R restart',
    1236, 712, 12.5, DIM, 500, 'right');
}

function drawFx(ctx, s) {
  for (const shot of s.shots) {
    const t = Math.min(1, shot.t / 0.32);
    const x = BX + (shot.x1 + (shot.x2 - shot.x1) * t) * TILE;
    const y = BY + (shot.y1 + (shot.y2 - shot.y1) * t) * TILE - Math.sin(t * Math.PI) * 26;
    ctx.strokeStyle = shot.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - (shot.x2 - shot.x1) * 7, y - (shot.y2 - shot.y1) * 7 + 4);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = shot.color;
    ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  for (const p of s.particles) {
    const a = 1 - p.t / p.life;
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, a);
    ctx.beginPath();
    ctx.arc(BX + p.x * TILE, BY + p.y * TILE, 3.2 * a + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of s.floaters) {
    const { x, y } = tileCenter(f.col, f.row);
    const rise = f.t * 44;
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.15);
    ctx.font = '800 21px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(10,8,14,0.85)';
    ctx.strokeText(f.text, x, y - 34 - rise);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, x, y - 34 - rise);
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, s) {
  if (!s.banner) return;
  const a = Math.min(1, s.banner.t / 0.22, Math.max(0, (2.3 - s.banner.t) / 0.45));
  ctx.globalAlpha = Math.max(0, a);
  ctx.fillStyle = 'rgba(12,9,18,0.55)';
  ctx.fillRect(BX, BY + 218, COLS * TILE, 118);
  ctx.fillStyle = GOLD;
  ctx.fillRect(BX, BY + 218, COLS * TILE, 2.5);
  ctx.fillRect(BX, BY + 333, COLS * TILE, 2.5);
  text(ctx, s.banner.text, BX + COLS * TILE / 2, BY + 262, 44, INK, 800, 'center');
  text(ctx, s.banner.sub, BX + COLS * TILE / 2, BY + 302, 17, DIM, 500, 'center');
  ctx.globalAlpha = 1;
}

function drawEndOverlay(ctx, s) {
  if (!['won', 'lost', 'campaign'].includes(s.phase)) return;
  ctx.fillStyle = 'rgba(10,8,16,0.42)';
  ctx.fillRect(BX, BY, COLS * TILE, ROWS * TILE);
  const title = s.phase === 'lost' ? 'THE BANNER FALLS' : s.phase === 'campaign' ? '⚑ THE BANNER RISES' : 'VICTORY';
  const sub = s.phase === 'lost'
    ? `Your squad was wiped out on turn ${s.turn}. Terrain is armour — try again.`
    : s.phase === 'campaign'
      ? `All three encounters cleared · ${s.kills} foes felled in the final battle · turn ${s.turn}.`
      : `${s.enc.name} cleared on turn ${s.turn} with ${alive(s, 'player').length} standing. The squad mends and marches on.`;
  panel(ctx, BX + 84, BY + 196, COLS * TILE - 168, 176, 'rgba(24,20,32,0.97)');
  text(ctx, title, BX + COLS * TILE / 2, BY + 248, 40, s.phase === 'lost' ? CRIMSON : GOLD, 800, 'center');
  wrap(ctx, sub, BX + 130, BY + 292, COLS * TILE - 260, 16, DIM, 23);
}

function drawTitle(ctx, s, time) {
  ctx.fillStyle = 'rgba(10,8,16,0.58)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 290, 150, 700, 470, 'rgba(24,20,32,0.97)');
  text(ctx, '⚑', 640, 216, 54, TEAL, 800, 'center');
  text(ctx, 'EMBER BANNER', 640, 272, 58, GOLD, 800, 'center');
  text(ctx, 'T A C T I C S', 640, 316, 30, INK, 700, 'center');
  wrap(ctx, 'Lead five banner-sworn fighters through three battles against the ash-host. Every tile matters: woods break arrows, hills lengthen bows, ember vents burn the careless, and every strike previews its damage, hit chance, and counter before you commit.',
    360, 362, 560, 16.5, DIM, 24);
  const rows = [
    ['K', 'Banner Knight — Shieldwall'], ['R', 'Longbow Ranger — Piercing Shot'],
    ['M', 'Ember Mage — Ember Nova'], ['✚', 'Field Medic — Mend'], ['S', 'Spear Rider — Charge'],
  ];
  rows.forEach(([g, label], i) => {
    const x = 390 + (i % 2) * 280;
    const y = 452 + Math.floor(i / 2) * 36;
    ctx.fillStyle = TEAL;
    ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
    text(ctx, g, x, y + 0.5, 12, '#14100c', 800, 'center');
    text(ctx, label, x + 20, y, 14.5, INK, 600);
  });
  text(ctx, 'Mouse or keyboard · no network · three encounters, one banner', 640, 596 + Math.sin(time * 2) * 1.5, 13.5, DIM, 500, 'center');
}

export function render(ctx, s, ui, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#241c2e');
  grad.addColorStop(0.55, '#1b1524');
  grad.addColorStop(1, '#140f1c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Drifting embers behind everything.
  for (let i = 0; i < 42; i++) {
    const ex = (hash(i, 7) * W + time * (6 + hash(i, 3) * 14)) % W;
    const ey = H - ((hash(i, 11) * H + time * (10 + hash(i, 5) * 22)) % H);
    ctx.fillStyle = `rgba(255,${140 + Math.floor(hash(i, 2) * 70)},60,${0.14 + hash(i, 4) * 0.3})`;
    ctx.beginPath(); ctx.arc(ex, ey, 1.4 + hash(i, 6) * 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save();
  if (s.shake > 0) {
    ctx.translate((Math.random() - 0.5) * s.shake * 22, (Math.random() - 0.5) * s.shake * 22);
  }
  drawTerrain(ctx, s, time);
  drawOverlays(ctx, s, time);
  const sorted = [...alive(s)].sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, s, u, time);
  drawFx(ctx, s);
  ctx.restore();
  drawTopBar(ctx, s);
  drawTurnOrder(ctx, s);
  drawUnitCard(ctx, s);
  drawButtons(ctx, ui);
  drawLog(ctx, s);
  drawBanner(ctx, s);
  drawEndOverlay(ctx, s);
  if (s.phase === 'title') drawTitle(ctx, s, time);
}
