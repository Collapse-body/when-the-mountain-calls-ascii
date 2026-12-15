// Main loop and turn rules: move one tile per key press, pick up gear and
// salt, cross gates between the nine regions, settle the quest in Region 9,
// then survive the changed pass home. Death ends the run.

import { GEAR, changePassForReturn, createRun, currentRegion, hasGear, tileAt } from './world.js';
import { resolveChoice, settleQuest } from './encounters.js';
import { render } from './render.js';
import { keyAction } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);

let seed = Number(params.get('seed')) || 97;
let state = createRun(seed);
let screen = 'title';
const shot = params.get('shot');
if (shot) screen = stageShot(shot, state);

function draw() {
  render(ctx, state, screen);
  const region = currentRegion(state);
  status.textContent = `Seed ${state.seedLabel}, region ${state.regionIdx + 1} of 9, ${region.name}. HP ${state.player.hp}. Quest: ${state.quest.title}.`;
}

function log(line) { state.log.push(line); }

function afterQuestSettled() {
  if (state.pendingReturnChange) {
    state.pendingReturnChange = false;
    changePassForReturn(state);
    // The home exit opens in Region 1.
    const home = state.regions[0];
    home.grid[home.westY][1] = '<';
  }
}

function checkDeath(why) {
  if (state.player.hp > 0 || state.phase === 'done') return;
  state.phase = 'done';
  state.encounter = null;
  state.outcome = {
    won: false,
    title: 'THE MOUNTAIN KEEPS YOU',
    lines: [
      `${why} in Region ${state.regionIdx + 1} (${currentRegion(state).name}), turn ${state.player.turns}.`,
      `Quest: ${state.quest.title} — ${state.questDone ? 'settled, but the way home killed you' : 'unfinished'}.`,
    ],
  };
  screen = 'over';
}

function enemyTurn() {
  const region = currentRegion(state);
  const p = state.player;
  for (const enemy of region.enemies) {
    if (enemy.snared) { enemy.snared = false; continue; }
    const dist = Math.abs(enemy.x - p.x) + Math.abs(enemy.y - p.y);
    if (dist > 7 || dist <= 1) continue;
    const dx = Math.sign(p.x - enemy.x);
    const dy = Math.sign(p.y - enemy.y);
    const tries = Math.abs(p.x - enemy.x) > Math.abs(p.y - enemy.y) ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
    for (const [mx, my] of tries) {
      if (mx === 0 && my === 0) continue;
      const nx = enemy.x + mx; const ny = enemy.y + my;
      if (['#', 'T', '~'].includes(tileAt(region, nx, ny))) continue;
      if (region.enemies.some((e) => e !== enemy && e.x === nx && e.y === ny)) continue;
      enemy.x = nx; enemy.y = ny;
      break;
    }
  }
  const adjacent = region.enemies.find((e) => Math.abs(e.x - p.x) + Math.abs(e.y - p.y) <= 1);
  if (adjacent && state.phase !== 'done') {
    state.encounter = adjacent;
    log(`The ${adjacent.name} blocks you. Intent: ${adjacent.intent}. Choose 1-4.`);
  }
}

function pickup(tile) {
  const p = state.player;
  const region = currentRegion(state);
  if (tile === '$') { p.salt += 1; log(`Salt +1 (now ${p.salt}). Salt buys bargains.`); }
  else if (tile === '+') { p.herbs += 1; log(`Herb +1 (now ${p.herbs}). Press H to heal 4.`); }
  else if (tile === '!') log(state.clue);
  else if (tile === '*') {
    const id = region.gearAt[`${p.x},${p.y}`];
    if (id && !hasGear(state, id)) {
      p.gear.push(id);
      if (id === 'oil') p.oilCharges = 2;
      log(`GEAR: ${GEAR[id].name} — ${GEAR[id].use}.`);
      delete region.gearAt[`${p.x},${p.y}`];
    }
  }
  if (['$', '+', '*'].includes(tile)) region.grid[p.y][p.x] = '.';
}

function questTile(tile) {
  if (state.questDone) return;
  const need = state.quest.needGear;
  if ((tile === '&' && state.questKey === 'relic') || (tile === 'O' && state.questKey === 'curse')) {
    if (!hasGear(state, need)) {
      log(`You cannot finish this without the ${GEAR[need].name} (Region ${state.quest.needRegion}). The clue told true — go back for it.`);
      return;
    }
    log(tile === '&' ? 'Rope over the flooded cut: the Sun Relic is yours.' : 'Lantern raised: the curse stone cracks and goes dark.');
    currentRegion(state).grid[state.player.y][state.player.x] = '.';
    settleQuest(state);
    afterQuestSettled();
  }
}

function move(dx, dy) {
  const p = state.player;
  const region = currentRegion(state);
  const nx = p.x + dx; const ny = p.y + dy;
  const foe = region.enemies.find((e) => e.x === nx && e.y === ny);
  if (foe) {
    state.encounter = foe;
    log(`The ${foe.name} blocks you. Intent: ${foe.intent}. Choose 1-4.`);
    return;
  }
  const tile = tileAt(region, nx, ny);
  if (['#', 'T'].includes(tile)) { log(tile === '#' ? 'Rock. No way through.' : 'Pine thicket. No way through.'); return; }
  p.x = nx; p.y = ny; p.turns += 1;
  if (tile === '>' && state.regionIdx < 8) {
    state.regionIdx += 1;
    const next = currentRegion(state);
    p.x = 2; p.y = next.westY;
    log(`Region ${state.regionIdx + 1}/9: ${next.name}.${state.phase === 'return' ? ' Changed since you passed.' : ''}`);
    return;
  }
  if (tile === '<') {
    if (state.regionIdx === 0) {
      if (state.phase === 'return' && state.questDone) {
        state.phase = 'done';
        state.outcome = {
          won: true, title: 'YOU CAME HOME',
          lines: [`${state.quest.title} — settled, and the changed pass crossed back.`, 'Nine regions out, nine changed regions home.'],
        };
        screen = 'over';
      } else log('The gate home. Not yet — the quest waits east.');
      return;
    }
    state.regionIdx -= 1;
    const prev = currentRegion(state);
    p.x = 37; p.y = prev.eastY;
    log(`Region ${state.regionIdx + 1}/9: ${prev.name}.${state.phase === 'return' ? ' Changed since you passed.' : ''}`);
    return;
  }
  if (tile === '~' && !hasGear(state, 'rope')) {
    p.hp -= 1;
    log(`Icy water, no rope: 1 wound wading. HP ${Math.max(0, p.hp)}/${p.maxHp}.`);
    checkDeath('Drowned in the meltwater');
    if (state.phase === 'done') return;
  }
  if (tile === '^') log(hasGear(state, 'boots') ? 'High scree. Boots grip: strike +1 here, kick foes down.' : 'High scree: strike +1, but you are exposed without boots.');
  pickup(tile);
  questTile(tile);
  enemyTurn();
}

function act(action) {
  if (!action) return;
  if (action.type === 'restart') { state = createRun(seed); screen = 'play'; draw(); return; }
  if (action.type === 'newSeed') { seed = Math.floor(Math.random() * 90000) + 1; state = createRun(seed); screen = 'play'; draw(); return; }
  if (screen === 'title') screen = 'play';
  if (state.phase === 'done') { draw(); return; }
  const p = state.player;
  if (state.encounter) {
    if (action.type === 'choice') {
      const ids = ['strike', 'gear', 'bargain', 'retreat'];
      const result = resolveChoice(state, state.encounter, ids[action.n - 1]);
      if (result === 'closed') state.encounter = null;
      afterQuestSettled();
      checkDeath('Slain');
      if (state.phase === 'done') screen = 'over';
    } else {
      log('A foe blocks you — choose 1 strike, 2 gear, 3 bargain, 4 retreat.');
    }
    draw();
    return;
  }
  if (action.type === 'move') move(action.dx, action.dy);
  else if (action.type === 'herb') {
    if (p.herbs > 0 && p.hp < p.maxHp) {
      p.herbs -= 1; p.hp = Math.min(p.maxHp, p.hp + 4); p.turns += 1;
      log(`Herb eaten: HP ${p.hp}/${p.maxHp}.`);
      enemyTurn();
    } else log(p.herbs === 0 ? 'No herbs. Find +.' : 'Already at full HP.');
  } else if (action.type === 'wait') { p.turns += 1; log('You wait, watching the pass.'); enemyTurn(); }
  draw();
}

window.addEventListener('keydown', (event) => {
  const action = keyAction(event);
  if (action) { event.preventDefault(); act(action); }
});

draw();
