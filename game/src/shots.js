// Screenshot scenes (?shot=start|encounter|return|end): each stages a real run
// state — same world builder, same encounter rules — so the frame is what play
// really looks like, and the same seed always gives the same frame.

import { COLS, ROWS } from './config.js';
import { changePassForReturn, currentRegion, makeEnemy, tileAt } from './world.js';

function findTile(region, wanted, nearX = COLS / 2) {
  let best = null;
  for (let y = 2; y < ROWS - 2; y += 1) {
    for (let x = 3; x < COLS - 3; x += 1) {
      if (!wanted.includes(tileAt(region, x, y))) continue;
      if (!best || Math.abs(x - nearX) < Math.abs(best[0] - nearX)) best = [x, y];
    }
  }
  return best;
}

function giveGear(state, ids) {
  state.player.gear = [...ids];
  state.player.oilCharges = ids.includes('oil') ? 2 : 0;
}

export function stageShot(name, state) {
  const p = state.player;
  if (name === 'encounter') {
    // Region 5, Twin Streams: you hold high scree, a toll bandit blocks the
    // bridge path, and every choice costs something different.
    state.regionIdx = 4;
    const region = currentRegion(state);
    giveGear(state, ['boots', 'lantern', 'oil']);
    p.hp = 11; p.salt = 3; p.herbs = 2; p.turns = 87;
    const spot = findTile(region, ['^'], 14) ?? [12, region.midY];
    region.grid[spot[1]][spot[0]] = '^';
    p.x = spot[0]; p.y = spot[1];
    const bandit = makeEnemy('bandit', spot[0] + 1, spot[1]);
    region.grid[bandit.y][bandit.x] = '.';
    region.enemies = region.enemies.filter((e) => Math.abs(e.x - p.x) + Math.abs(e.y - p.y) > 6);
    region.enemies.push(bandit);
    state.encounter = bandit;
    state.log = [
      'The toll bandit steps onto the bridge path, club raised.',
      'You hold the high scree (^). Read its intent, then choose.',
    ];
    return 'play';
  }
  if (name === 'return') {
    // Quest settled; the pass has changed behind you. Region 5 again, but the
    // bridges are gone and the streams have flooded their banks.
    state.questDone = true;
    changePassForReturn(state);
    state.regionIdx = 4;
    const region = currentRegion(state);
    giveGear(state, ['boots', 'lantern', 'oil', 'bell', 'rope']);
    p.hp = 9; p.salt = 2; p.herbs = 1; p.turns = 164; p.kills = 5; p.bargains = 2;
    const spot = findTile(region, ['.', ','], 10) ?? [8, region.midY];
    p.x = spot[0]; p.y = spot[1];
    state.log = [
      'RETURN: bridges washed out (~), banks flooded, pines burned to ash (%).',
      'Your rope makes flooded streams safe to wade. Wolves den behind you.',
      'Walk west through all 9 changed regions to get home.',
    ];
    return 'play';
  }
  if (name === 'end') {
    state.questDone = true;
    changePassForReturn(state);
    state.regionIdx = 0;
    const region = currentRegion(state);
    giveGear(state, ['boots', 'lantern', 'bell', 'rope']);
    p.hp = 6; p.salt = 1; p.herbs = 0; p.turns = 231; p.kills = 7; p.bargains = 3;
    p.x = 3; p.y = region.westY;
    state.phase = 'done';
    state.outcome = {
      won: true,
      title: 'YOU CAME HOME',
      lines: [
        `${state.quest.title} — settled, and the changed pass crossed back.`,
        'Nine regions out, nine changed regions home. The mountain lets you go.',
      ],
    };
    state.log = ['Home. The pass closes behind you.'];
    return 'over';
  }
  // start: title over the gate meadow, clue cairn and first gear in view.
  state.regionIdx = 0;
  p.x = 4; p.y = currentRegion(state).westY; p.turns = 0;
  return 'title';
}
