// Shared constants: board size, palette and the glyph legend the panel prints.

export const COLS = 40;
export const ROWS = 20;
export const REGION_COUNT = 9;

export const COLORS = {
  bg: '#0d1117',
  panel: '#161c26',
  panelEdge: '#3a465c',
  ink: '#f2ead8',
  dim: '#a8b2c1',
  accent: '#ffb454',
  good: '#7ee787',
  bad: '#ff7b72',
  water: '#58c7f3',
  warn: '#ffd866',
};

export const GLYPH_COLORS = {
  '@': '#ffffff',
  '#': '#8b98ab',
  '.': '#4a5568',
  ',': '#5d6b52',
  T: '#3fb96b',
  '^': '#e8c07d',
  '~': '#58c7f3',
  '=': '#c98f4e',
  '%': '#ff9e64',
  '*': '#ffd866',
  '!': '#7ee787',
  '>': '#ffb454',
  '<': '#ffb454',
  $: '#ffe9a8',
  '+': '#7ee787',
  '&': '#ff7bcd',
  O: '#c792ea',
  B: '#ff7b72',
};

export const LEGEND = [
  ['@', 'you'],
  ['#', 'rock'],
  ['T', 'pine'],
  ['^', 'high scree: +1 strike, exposed'],
  ['~', 'stream: wading hurts w/o rope'],
  ['=', 'bridge'],
  ['*', 'gear'],
  ['!', 'true clue cairn'],
  ['$', 'salt (bargain coin)'],
  ['+', 'herb (H heals 4)'],
  ['>', 'east gate'],
  ['<', 'west gate'],
];
