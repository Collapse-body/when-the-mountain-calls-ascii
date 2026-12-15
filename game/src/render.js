// Canvas rendering: big monospace ASCII map, a side panel that always names
// seed / region / quest / clue / gear, and a bottom box that is either the log
// or the encounter choices with their costs. Built to stay readable shrunk.

import { COLS, ROWS, COLORS, GLYPH_COLORS } from './config.js';
import { GEAR, currentRegion, tileAt } from './world.js';
import { encounterOptions, intentDamage } from './encounters.js';

const W = 1280; const H = 720;
const MAP_X = 16; const MAP_Y = 66; const CELL_W = 20; const CELL_H = 25;
const PANEL_X = 832; const PANEL_W = 432;
const BOX_Y = 578; const BOX_H = 126;

function wrap(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

function text(ctx, str, x, y, { size = 17, color = COLORS.ink, bold = false, align = 'left' } = {}) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function wrapped(ctx, str, x, y, maxWidth, opts = {}) {
  const size = opts.size ?? 17;
  ctx.font = `${opts.bold ? 'bold ' : ''}${size}px ui-monospace, Menlo, Consolas, monospace`;
  const lines = wrap(ctx, str, maxWidth);
  lines.forEach((line, i) => text(ctx, line, x, y + i * (size + 5), opts));
  return y + lines.length * (size + 5);
}

function drawMap(ctx, state) {
  const region = currentRegion(state);
  ctx.fillStyle = '#10151f';
  ctx.fillRect(MAP_X - 4, MAP_Y - 4, COLS * CELL_W + 8, ROWS * CELL_H + 8);
  ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 2;
  ctx.strokeRect(MAP_X - 4, MAP_Y - 4, COLS * CELL_W + 8, ROWS * CELL_H + 8);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const glyph = tileAt(region, x, y);
      const px = MAP_X + x * CELL_W; const py = MAP_Y + y * CELL_H;
      if ((x + y) % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.025)'; ctx.fillRect(px, py, CELL_W, CELL_H); }
      if (glyph === '~') { ctx.fillStyle = 'rgba(88,199,243,0.16)'; ctx.fillRect(px, py, CELL_W, CELL_H); }
      if (glyph === '^') { ctx.fillStyle = 'rgba(232,192,125,0.13)'; ctx.fillRect(px, py, CELL_W, CELL_H); }
      if (glyph === '%') { ctx.fillStyle = 'rgba(255,158,100,0.14)'; ctx.fillRect(px, py, CELL_W, CELL_H); }
      ctx.font = `bold ${glyph === '.' || glyph === ',' ? 15 : 21}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.fillStyle = GLYPH_COLORS[glyph] ?? '#c9d4e3';
      ctx.fillText(glyph, px + CELL_W / 2, py + CELL_H / 2 + 1);
    }
  }
  for (const enemy of region.enemies) {
    const px = MAP_X + enemy.x * CELL_W; const py = MAP_Y + enemy.y * CELL_H;
    ctx.fillStyle = 'rgba(255,80,70,0.22)'; ctx.fillRect(px, py, CELL_W, CELL_H);
    ctx.font = 'bold 21px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillStyle = enemy.kind === 'beast' ? '#ff5040' : '#ffb0a0';
    ctx.fillText(enemy.glyph, px + CELL_W / 2, py + CELL_H / 2 + 1);
  }
  const p = state.player;
  const px = MAP_X + p.x * CELL_W; const py = MAP_Y + p.y * CELL_H;
  ctx.fillStyle = COLORS.accent; ctx.fillRect(px - 1, py - 1, CELL_W + 2, CELL_H + 2);
  ctx.font = 'bold 22px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillStyle = '#14100a';
  ctx.fillText('@', px + CELL_W / 2, py + CELL_H / 2 + 1);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}

function drawPanel(ctx, state) {
  const p = state.player;
  const region = currentRegion(state);
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(PANEL_X, MAP_Y - 4, PANEL_W, ROWS * CELL_H + 8);
  ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 2;
  ctx.strokeRect(PANEL_X, MAP_Y - 4, PANEL_W, ROWS * CELL_H + 8);
  const x = PANEL_X + 16; const w = PANEL_W - 32;
  let y = MAP_Y + 24;
  text(ctx, `SEED ${state.seedLabel}`, x, y, { size: 19, bold: true, color: COLORS.accent });
  text(ctx, `Turn ${p.turns}`, PANEL_X + PANEL_W - 16, y, { size: 16, color: COLORS.dim, align: 'right' });
  y += 24;
  const phase = state.phase === 'done' ? 'run complete' : state.phase === 'return' ? 'RETURN — pass changed!' : 'outbound east';
  text(ctx, `REGION ${state.regionIdx + 1}/9 · ${region.name}`, x, y, { size: 19, bold: true });
  y += 21;
  text(ctx, phase, x, y, { size: 16, color: state.phase === 'return' ? COLORS.warn : COLORS.dim });
  y += 9;
  // Pass strip: home, nine regions, quest at the far end.
  for (let i = 0; i < 9; i += 1) {
    const bx = x + i * 44;
    ctx.fillStyle = i === state.regionIdx ? COLORS.accent : '#232c3d';
    ctx.fillRect(bx, y, 38, 26);
    text(ctx, i === state.regionIdx ? '@' : String(i + 1), bx + 19, y + 18, { size: 17, bold: true, color: i === state.regionIdx ? '#14100a' : COLORS.dim, align: 'center' });
  }
  y += 34;
  text(ctx, 'home=1 · quest=9 · then walk back', x, y, { size: 14, color: COLORS.dim });
  y += 20;
  text(ctx, 'QUEST', x, y, { size: 15, bold: true, color: COLORS.accent }); y += 19;
  y = wrapped(ctx, `${state.quest.title}${state.questDone ? ' ✓ SETTLED' : ''}`, x, y, w, { size: 18, bold: true });
  y = wrapped(ctx, state.questDone ? 'Walk home west to Region 1 and step out.' : state.quest.goal, x, y, w, { size: 15, color: COLORS.dim });
  y += 6;
  text(ctx, 'TRUE CLUE', x, y, { size: 15, bold: true, color: COLORS.good }); y += 19;
  y = wrapped(ctx, state.clue, x, y, w, { size: 15, color: '#cdeacb' });
  y += 4;
  // HP bar + resources.
  text(ctx, `HP ${Math.max(0, p.hp)}/${p.maxHp}`, x, y, { size: 18, bold: true, color: p.hp <= 4 ? COLORS.bad : COLORS.ink });
  text(ctx, `salt $ ${p.salt} · herbs + ${p.herbs}`, PANEL_X + PANEL_W - 16, y, { size: 16, align: 'right' });
  y += 10;
  ctx.fillStyle = '#232c3d'; ctx.fillRect(x, y, w, 12);
  ctx.fillStyle = p.hp <= 4 ? COLORS.bad : COLORS.good;
  ctx.fillRect(x, y, Math.max(0, w * p.hp / p.maxHp), 12);
  y += 26;
  text(ctx, 'GEAR (shapes your choices)', x, y, { size: 15, bold: true, color: COLORS.accent }); y += 19;
  if (p.gear.length === 0) { text(ctx, 'none yet — find * in the pass', x, y, { size: 16, color: COLORS.dim }); y += 22; }
  const GEAR_SHORT = { boots: 'kick down scree, free retreat', bell: 'ring: beasts flee, no wound', rope: 'snare foes, wade floods safe', oil: 'burn foe for 4, no wound', lantern: 'blind foe, skip its intent', axe: 'heavy strike +2' };
  for (const id of p.gear) {
    const extra = id === 'oil' ? ` x${p.oilCharges}` : '';
    text(ctx, `* ${GEAR[id].short}${extra} — ${GEAR_SHORT[id]}`, x, y, { size: 15 });
    y += 19;
  }
  y += 4;
  text(ctx, 'LEGEND', x, y, { size: 14, bold: true, color: COLORS.dim }); y += 18;
  text(ctx, '@ you  # rock  T pine  ^ high scree  ~ stream', x, y, { size: 14, color: COLORS.dim }); y += 17;
  text(ctx, '= bridge  * gear  ! clue  $ salt  + herb  % ash', x, y, { size: 14, color: COLORS.dim }); y += 17;
  if (p.gear.length <= 3) text(ctx, '> east  < west/home  w/g/b/W foes', x, y, { size: 14, color: COLORS.dim });
  text(ctx, 'Art: original ASCII glyphs in code; no external assets.', x, MAP_Y + ROWS * CELL_H - 8, { size: 13, color: COLORS.dim });
}

function drawBottom(ctx, state) {
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(16, BOX_Y, W - 32, BOX_H);
  ctx.strokeStyle = state.encounter ? COLORS.bad : COLORS.panelEdge; ctx.lineWidth = 2;
  ctx.strokeRect(16, BOX_Y, W - 32, BOX_H);
  if (state.encounter) {
    const enemy = state.encounter;
    text(ctx, `ENCOUNTER: ${enemy.name}  HP ${enemy.hp}/${enemy.maxHp}   ·   INTENT: ${enemy.intent} for ${intentDamage(state, enemy)} if it lands   ·   ${enemy.note}`, 32, BOX_Y + 28, { size: 19, bold: true, color: COLORS.warn });
    const options = encounterOptions(state, enemy);
    options.forEach((opt, i) => {
      const colX = 32 + (i % 2) * 624;
      const rowY = BOX_Y + 54 + Math.floor(i / 2) * 38;
      const color = opt.enabled ? COLORS.ink : '#6b7686';
      text(ctx, `[${opt.key}] ${opt.label}`, colX, rowY, { size: 19, bold: true, color: opt.enabled ? COLORS.accent : color });
      text(ctx, opt.detail.length > 66 ? `${opt.detail.slice(0, 65)}…` : opt.detail, colX, rowY + 19, { size: 14, color });
    });
    return;
  }
  const lines = state.log.slice(-4);
  lines.forEach((line, i) => {
    text(ctx, line.length > 118 ? `${line.slice(0, 117)}…` : line, 32, BOX_Y + 30 + i * 24, { size: 17, color: i === lines.length - 1 ? COLORS.ink : COLORS.dim });
  });
  text(ctx, 'Move: arrows / WASD (one turn) · H herb · . wait · R restart seed · N new seed', W - 32, BOX_Y + BOX_H - 12, { size: 15, color: COLORS.dim, align: 'right' });
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(8,10,14,0.62)';
  ctx.fillRect(0, 0, W, H);
  const bw = 940;
  ctx.font = '19px ui-monospace, Menlo, Consolas, monospace';
  const wrappedLines = lines.flatMap((line) => wrap(ctx, line, bw - 80));
  const bh = 92 + wrappedLines.length * 30;
  const bx = (W - bw) / 2; const by = (H - bh) / 2;
  ctx.fillStyle = '#141b28'; ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.strokeRect(bx, by, bw, bh);
  text(ctx, title, W / 2, by + 52, { size: 34, bold: true, color: accent, align: 'center' });
  wrappedLines.forEach((line, i) => {
    text(ctx, line, W / 2, by + 96 + i * 30, { size: 19, color: COLORS.ink, align: 'center' });
  });
}

export function render(ctx, state, screen) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'WHEN THE MOUNTAIN CALLS', 16, 38, { size: 28, bold: true, color: COLORS.ink });
  text(ctx, 'an ASCII roguelike · nine regions · one @ · gear decides', 16, 58, { size: 15, color: COLORS.dim });
  text(ctx, `Seed ${state.seedLabel} · Region ${state.regionIdx + 1}/9`, W - 16, 38, { size: 19, bold: true, color: COLORS.accent, align: 'right' });
  drawMap(ctx, state);
  drawPanel(ctx, state);
  drawBottom(ctx, state);
  if (screen === 'title') {
    overlay(ctx, 'WHEN THE MOUNTAIN CALLS', [
      `Seed ${state.seedLabel} — Quest: ${state.quest.title}`,
      state.clue,
      'Cross 9 regions east. Bump a foe: read its intent,',
      'then strike, use gear, bargain, or retreat — costs shown.',
      'Settle the quest, then survive the changed pass home.',
      'Death ends the run.  Press any move key to begin.',
      'Art: original ASCII glyphs drawn in code; no external assets.',
    ], COLORS.accent);
  } else if (screen === 'over' && state.outcome) {
    const p = state.player;
    overlay(ctx, state.outcome.title, [
      ...state.outcome.lines,
      `Turns ${p.turns} · foes felled ${p.kills} · bargains ${p.bargains} · HP left ${Math.max(0, p.hp)}/${p.maxHp}`,
      `Gear carried: ${p.gear.length ? p.gear.map((id) => GEAR[id].short).join(', ') : 'none'}`,
      `Seed ${state.seedLabel} · Quest: ${state.quest.title}`,
      'Press R to retry this seed, N for a new mountain.',
      'Art: original ASCII glyphs drawn in code; no external assets.',
    ], state.outcome.won ? COLORS.good : COLORS.bad);
  }
}
