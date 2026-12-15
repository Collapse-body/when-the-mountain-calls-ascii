// World building: a seeded pass of nine connected regions, one quest, one true
// clue, gear placed where the clue says, and the changed pass on the way back.

import { COLS, ROWS, REGION_COUNT } from './config.js';
import { makeRng, seedLabel } from './rng.js';

export const GEAR = {
  boots: { name: 'iron-shod boots', short: 'Boots', use: 'kick foes down scree; retreat unwounded' },
  bell: { name: 'bronze bell', short: 'Bell', use: 'ring: beasts flee, no wound taken' },
  rope: { name: 'climbing rope', short: 'Rope', use: 'snare a foe; wade flooded streams safely' },
  oil: { name: 'oil flask', short: 'Oil', use: 'burn a foe for 4 (2 charges)' },
  lantern: { name: 'storm lantern', short: 'Lantern', use: 'blind a foe: it skips its intent' },
  axe: { name: 'ice axe', short: 'Axe', use: 'heavy strike +2, but you take the intent' },
};

export const QUESTS = {
  relic: {
    title: 'Recover the Sun Relic',
    goal: 'Take the Sun Relic (&) in Region 9, then walk home to Region 1.',
    needGear: 'rope',
    needRegion: 7,
    clue: (r) => `Cairn (true): the relic shrine in Region 9 sits past a flooded cut. The climbing rope in Region ${r} gets you over and back.`,
  },
  curse: {
    title: 'Break the Pass Curse',
    goal: 'Shatter the curse stone (O) in Region 9, then walk home to Region 1.',
    needGear: 'lantern',
    needRegion: 4,
    clue: (r) => `Cairn (true): the curse stone in Region 9 blinds the unlit. Carry the storm lantern from Region ${r} or bleed for every step.`,
  },
  beast: {
    title: 'Drive Out the Pass Beast',
    goal: 'Drive out the beast (B) in Region 9, then walk home to Region 1.',
    needGear: 'bell',
    needRegion: 6,
    clue: (r) => `Cairn (true): the beast in Region 9 cannot abide bronze. The bell in Region ${r} ends that fight without a wound.`,
  },
};

const REGION_NAMES = [
  'Gate Meadow', 'Pine Steps', 'Scree Shelf', 'Lantern Hollow', 'Twin Streams',
  'Bell Terrace', 'Rope Crags', 'Ashen Notch', 'Summit Shrine',
];
const REGION_THEMES = ['meadow', 'pines', 'scree', 'hollow', 'streams', 'terrace', 'crags', 'ash', 'summit'];

export const ENEMY_KINDS = {
  wolf: { glyph: 'w', name: 'pass wolf', hp: 4, intent: 'Lunge', dmg: 2, wants: 'salt', note: 'fast; hates the bell' },
  goat: { glyph: 'g', name: 'horned goat', hp: 5, intent: 'Headbutt', dmg: 2, wants: 'herb', note: 'guards high scree' },
  bandit: { glyph: 'b', name: 'toll bandit', hp: 6, intent: 'Club swing', dmg: 3, wants: 'salt', note: 'would rather be paid' },
  wraith: { glyph: 'W', name: 'mist wraith', hp: 5, intent: 'Cold touch', dmg: 3, wants: 'herb', note: 'lantern light scatters it' },
  beast: { glyph: 'B', name: 'the Pass Beast', hp: 9, intent: 'Maul', dmg: 4, wants: 'salt', note: 'cannot abide bronze' },
};

function blankGrid(fill) {
  return Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => fill));
}

function carvePath(grid, rng) {
  // A winding west->east path guarantees every region is crossable.
  let y = rng.int(6, ROWS - 7);
  const path = [];
  for (let x = 1; x < COLS - 1; x += 1) {
    grid[y][x] = '.';
    path.push([x, y]);
    if (rng.chance(0.45)) {
      y = Math.max(2, Math.min(ROWS - 3, y + rng.pick([-1, 1])));
      grid[y][x] = '.';
      path.push([x, y]);
    }
  }
  return path;
}

function scatter(grid, rng, theme) {
  const density = { meadow: 0.10, pines: 0.24, scree: 0.16, hollow: 0.18, streams: 0.12, terrace: 0.14, crags: 0.22, ash: 0.16, summit: 0.18 }[theme];
  for (let y = 1; y < ROWS - 1; y += 1) {
    for (let x = 1; x < COLS - 1; x += 1) {
      if (grid[y][x] !== ' ') continue;
      const roll = rng.next();
      if (roll < density) grid[y][x] = theme === 'pines' || theme === 'meadow' ? 'T' : '#';
      else if (roll < density + 0.07) grid[y][x] = '^';
      else if (roll < density + 0.10) grid[y][x] = ',';
      else grid[y][x] = '.';
    }
  }
  // Scree shelf and crags get a band of high ground across the middle.
  if (theme === 'scree' || theme === 'crags' || theme === 'terrace') {
    for (let x = 6; x < COLS - 6; x += 1) {
      const y = 4 + Math.floor(Math.sin(x / 5) * 2) + (theme === 'terrace' ? 6 : 0);
      if (grid[y][x] === '.' || grid[y][x] === ',') grid[y][x] = '^';
    }
  }
  // Twin Streams (and the summit cut) get a stream with one bridge.
  if (theme === 'streams' || theme === 'summit') {
    const sx = theme === 'streams' ? rng.int(16, 22) : rng.int(24, 28);
    let bridgeY = -1;
    for (let y = 1; y < ROWS - 1; y += 1) if (grid[y][sx] === '.') bridgeY = y;
    for (let y = 1; y < ROWS - 1; y += 1) grid[y][sx] = y === bridgeY ? '=' : '~';
    if (theme === 'streams') {
      const sx2 = sx + rng.int(8, 11);
      let b2 = -1;
      for (let y = 1; y < ROWS - 1; y += 1) if (grid[y][sx2] === '.') b2 = y;
      for (let y = 1; y < ROWS - 1; y += 1) grid[y][sx2] = y === b2 ? '=' : '~';
    }
  }
}

function freeTiles(grid, rng, count, avoid) {
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard < 400) {
    guard += 1;
    const x = rng.int(3, COLS - 4);
    const y = rng.int(2, ROWS - 3);
    if (!['.', ',', '^'].includes(grid[y][x])) continue;
    if (avoid.some(([ax, ay]) => Math.abs(ax - x) + Math.abs(ay - y) < 4)) continue;
    if (spots.some(([sx, sy]) => sx === x && sy === y)) continue;
    spots.push([x, y]);
  }
  return spots;
}

function buildRegion(index, rng, quest) {
  const grid = blankGrid(' ');
  for (let x = 0; x < COLS; x += 1) { grid[0][x] = '#'; grid[ROWS - 1][x] = '#'; }
  for (let y = 0; y < ROWS; y += 1) { grid[y][0] = '#'; grid[y][COLS - 1] = '#'; }
  const path = carvePath(grid, rng);
  scatter(grid, rng, REGION_THEMES[index]);
  const midY = path[Math.floor(path.length / 2)][1];
  const westY = path[0][1];
  const eastY = path[path.length - 1][1];
  grid[westY][1] = index === 0 ? '.' : '<';
  if (index < REGION_COUNT - 1) grid[eastY][COLS - 2] = '>';
  // Keep gate approaches open.
  grid[westY][2] = '.'; grid[eastY][COLS - 3] = '.';

  const region = {
    index, name: REGION_NAMES[index], theme: REGION_THEMES[index],
    grid, enemies: [], gearAt: {}, westY, eastY, midY, changed: false,
  };

  // Loot: salt is bargain coin, herbs heal.
  for (const [x, y] of freeTiles(grid, rng, rng.int(2, 3), [[2, westY]])) grid[y][x] = '$';
  for (const [x, y] of freeTiles(grid, rng, rng.int(1, 2), [[2, westY]])) grid[y][x] = '+';

  // Gear placement is fixed by region so the clue can point at it truthfully.
  const gearPlan = { 1: 'boots', 3: 'lantern', 4: 'oil', 5: 'bell', 6: 'rope', 7: 'axe' };
  if (gearPlan[index]) {
    const spot = freeTiles(grid, rng, 1, [[2, westY], [COLS - 3, eastY]])[0];
    if (spot) { grid[spot[1]][spot[0]] = '*'; region.gearAt[`${spot[0]},${spot[1]}`] = gearPlan[index]; }
  }
  if (index === 0) {
    const spot = freeTiles(grid, rng, 1, [[2, westY]])[0];
    if (spot) grid[spot[1]][spot[0]] = '!';
  }
  if (index === REGION_COUNT - 1) {
    const tx = COLS - 6; const ty = midY;
    for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) grid[ty + dy][tx + dx] = '.';
    grid[ty][tx] = quest === 'relic' ? '&' : quest === 'curse' ? 'O' : '.';
    region.questAt = { x: tx, y: ty };
    if (quest === 'beast') {
      region.enemies.push(makeEnemy('beast', tx - 2, ty));
    }
  }

  // Ordinary encounters: none in the gate meadow, more deeper in.
  const kindsByDepth = [['wolf'], ['wolf', 'goat'], ['goat', 'bandit'], ['bandit', 'wraith'], ['wolf', 'bandit'], ['goat', 'wraith'], ['bandit', 'goat'], ['wraith', 'bandit'], ['wraith']];
  const count = index === 0 ? 0 : rng.int(1, index > 5 ? 3 : 2);
  for (const [x, y] of freeTiles(grid, rng, count, [[2, westY], [COLS - 3, eastY]])) {
    region.enemies.push(makeEnemy(rng.pick(kindsByDepth[index]), x, y));
  }
  return region;
}

export function makeEnemy(kind, x, y) {
  const def = ENEMY_KINDS[kind];
  return { kind, x, y, hp: def.hp, maxHp: def.hp, name: def.name, glyph: def.glyph, intent: def.intent, dmg: def.dmg, wants: def.wants, note: def.note, fled: false };
}

/** Build a fresh run. Same numeric seed -> same quest, clue, pass and gear. */
export function createRun(seed) {
  const rng = makeRng(seed);
  const questKey = rng.pick(Object.keys(QUESTS));
  const quest = QUESTS[questKey];
  const regions = [];
  for (let i = 0; i < REGION_COUNT; i += 1) regions.push(buildRegion(i, rng, questKey));
  const start = regions[0];
  return {
    seed, seedLabel: seedLabel(seed), questKey, quest,
    clue: quest.clue(quest.needRegion),
    regions, regionIdx: 0,
    player: {
      x: 2, y: start.westY, hp: 14, maxHp: 14, salt: 2, herbs: 1,
      gear: [], oilCharges: 0, turns: 0, kills: 0, bargains: 0,
    },
    phase: 'outbound', // outbound -> return -> done
    questDone: false,
    encounter: null,
    outcome: null,
    log: [
      `Seed ${seedLabel(seed)}: ${quest.title}.`,
      'Read the clue cairn (!), gather gear (*), cross 9 regions east.',
      'Arrows/WASD move one turn. Bump a foe to face its choices.',
    ],
  };
}

export function currentRegion(state) { return state.regions[state.regionIdx]; }
export function tileAt(region, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return '#';
  return region.grid[y][x];
}
export function hasGear(state, id) { return state.player.gear.includes(id); }

/**
 * The pass changes behind you: once the quest is settled, meltwater floods the
 * streams and breaks bridges, scree slides onto paths, pines burn to ash, and
 * wolves den in regions you already cleared. The way home is a new problem.
 */
export function changePassForReturn(state) {
  const rng = makeRng(state.seed ^ 0x9e37);
  for (const region of state.regions) {
    region.changed = true;
    for (let y = 1; y < ROWS - 1; y += 1) {
      for (let x = 1; x < COLS - 1; x += 1) {
        const t = region.grid[y][x];
        if (t === '=') region.grid[y][x] = '~'; // bridges wash out
        else if (t === '.' && (tileAt(region, x + 1, y) === '~' || tileAt(region, x - 1, y) === '~') && rng.chance(0.55)) region.grid[y][x] = '~'; // banks flood
        else if (t === 'T' && rng.chance(0.45)) region.grid[y][x] = '%'; // pines burn to ash
        else if (t === '.' && rng.chance(0.06)) region.grid[y][x] = '^'; // scree slides
      }
    }
    // Fresh wolves den in cleared regions; keep gates and quest tiles clear.
    if (region.index > 0 && region.index < REGION_COUNT - 1) {
      const spots = freeTiles(region.grid, rng, 1, [[2, region.westY], [COLS - 3, region.eastY]]);
      if (spots[0]) region.enemies.push(makeEnemy('wolf', spots[0][0], spots[0][1]));
    }
  }
  state.phase = 'return';
  state.log.push('THE PASS CHANGES: bridges washed out, streams flooded, pines burned, wolves denning. Walk home west to Region 1.');
}
